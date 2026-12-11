/* A member registers and revokes their own key (R9, R10; DEC-80 item 4, Bob's ruling K509 (2)), with rows C-96.15–.17,
   at the interface; copied from membership's R89–R91 tests at the split (K637). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, PASSWORD } from "./fixture.mjs";
import { CREDENTIALS_CHECKS, SIGNER_ENROLMENT_CHECKS } from "../../../src/credentials/index.mjs";
import { noSuchMember } from "../../../src/membership/index.mjs";

/** @import { Credentials, SqlValue } from '../../../src/credentials/index.mjs' */
/** @import { TestBinding, TestRow, TestSql } from './fixture.mjs' */

/** @param {{row: (q: string, ...a: TestBinding[]) => TestRow | null}} w @param {string} k */
const keyRow = (w, k) => w.row(`SELECT member_id, status, status_by, origin, registered_by, comment FROM signers WHERE key_b64=?`, k);
/** @param {{c: Credentials}} w @param {string} k */
const listed = (w, k) => w.c.signerList().signers.find((s) => s.key_b64 === k);
/** @param {{c: Credentials}} w @param {string | null | undefined} by @param {unknown} keyB64 @param {SqlValue} [comment] */
const reg = (w, by, keyB64, comment = null) => {
  if (by === undefined) return w.c.signerRegisterOwn({ keyB64, comment });
  return w.c.signerRegisterOwn({ keyB64, comment, by });
};
/** As `reg`, for a registration the test expects to land: its answer, or the test fails. @param {{c: Credentials}} w
    @param {string} by @param {string} keyB64 @param {SqlValue} [comment] */
const regOk = (w, by, keyB64, comment = null) => {
  const r = reg(w, by, keyB64, comment);
  if (!("timings" in r) || r.timings === undefined) assert.fail(`${by} ${keyB64}: a registration, not ${r.reason}`);
  return r;
};
const HELD = CREDENTIALS_CHECKS.SIGNER_KEY_HELD_BY_ANOTHER;
const REVOKED = CREDENTIALS_CHECKS.SIGNER_KEY_REVOKED;
const MACHINE = CREDENTIALS_CHECKS.MACHINE_CANNOT_REGISTER_KEY;
/* Every caller with no member behind it: no stamp, an empty one, every machine credential, the operator's bearer. */
const NOBODY = [null, undefined, "", ...["admin", "member", "probe", "daemon", "ai"].map((c) => `class:${c}`), "token:daemon"];

/* ann and bob active; cal invited, never enrolled; dee revoked; second an administrator; the founder claimed. */
async function keyWorld() {
  const w = await world().group("ann", "bob", "dee");
  assert.equal((await w.m.memberAdd({ memberId: "cal", cover: "c", by: "admin" })).ok, true);
  w.m.memberSet({ memberId: "dee", status: "revoked", by: "admin" });
  return w;
}

test("R9 refusals in order, each writing nothing: no member behind the caller (C-96.17); BAD_KEY as R6; the member's standing; a key another member holds (C-96.15)", async () => {
  const w = await keyWorld();
  assert.equal(w.c.signerAdd({ keyB64: "AAAAannkey", memberId: "ann", by: "admin" }).ok, true);
  const before = w.snapshot();
  /* MACHINE_CANNOT_REGISTER_KEY first, whatever the key, one answer but its `by` */
  for (const by of NOBODY)
    for (const key of ["AAAAnew", "AAAAannkey", "not a key", undefined, 7]) {
      const r = reg(w, by, key, "c");
      const label = `${String(by)} ${String(key)}`;
      assert.deepEqual(Object.keys(r).sort(), ["by", "check", "code", "detail", "ok", "reason", "translation"], label);
      if (!("by" in r)) assert.fail(label);
      assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation, r.by],
        [false, "MACHINE_CANNOT_REGISTER_KEY", "MACHINE_CANNOT_REGISTER_KEY", "C-96.17", MACHINE.translation, by || null], label);
      assert.match(r.detail, /Nothing was written\.$/, label);
    }
  assert.equal(new Set(NOBODY.map((by) => JSON.stringify({ ...reg(w, by, "AAAAannkey"), by: null }))).size, 1);
  /* BAD_KEY, R6's answer byte for byte (C-96.8), before the member's standing */
  for (const key of [undefined, null, "", "ssh-ed25519 AAAAx", "BBBBx", "AAAA x", 7])
    for (const by of ["ann", "cal", "dee", "nobody"]) {
      const r = reg(w, by, key);
      assert.deepEqual(r, w.c.signerAdd({ keyB64: key, memberId: "ann", by: "admin" }), `${by} ${String(key)}`);
      assert.deepEqual([r.reason, r.check], ["BAD_KEY", "C-96.8"]);
    }
  /* the member's standing, R6's bar, before another member's key */
  const cal = reg(w, "cal", "AAAAannkey");
  if (!("enrolled" in cal)) assert.fail("cal: the member bar's answer");
  assert.deepEqual([cal.reason, cal.check, cal.translation, cal.memberId, cal.enrolled],
    ["SIGNER_MEMBER_NOT_ENROLLED", "C-63.1", SIGNER_ENROLMENT_CHECKS.SIGNER_MEMBER_NOT_ENROLLED.translation, "cal", false]);
  const dee = reg(w, "dee", "AAAAannkey");
  if (!("enrolled" in dee)) assert.fail("dee: the member bar's answer");
  assert.deepEqual([dee.reason, dee.member_status, dee.enrolled], ["SIGNER_MEMBER_NOT_ACTIVE", "revoked", true]);
  assert.deepEqual(reg(w, "nobody", "AAAAnew"), noSuchMember("nobody"));
  /* the founder is no member before the instance is claimed (R81: after it she is, t51.test.mjs) */
  assert.deepEqual(reg(world(), "admin", "AAAAnew"), noSuchMember("admin"));
  /* SIGNER_KEY_HELD_BY_ANOTHER: exactly its fields and row, naming no one */
  const held = reg(w, "bob", "AAAAannkey", "mine now");
  assert.deepEqual(Object.keys(held).sort(), ["check", "code", "detail", "ok", "reason", "translation"]);
  assert.deepEqual([held.ok, held.reason, held.code, held.check, held.translation],
    [false, "SIGNER_KEY_HELD_BY_ANOTHER", "SIGNER_KEY_HELD_BY_ANOTHER", "C-96.15", HELD.translation]);
  if (typeof held.detail !== "string") assert.fail("held: its detail");
  for (const name of ["ann", "cover of ann", "admin"]) assert.ok(!held.detail.includes(name), name);
  assert.match(held.detail, /Nothing was written\.$/);
  assert.equal(w.snapshot(), before, "no refusal writes");
});

test("R9 a key another member holds is never rebound, whatever its state, its origin or the other's standing; one answer whoever holds it", async () => {
  const w = await keyWorld();
  w.c.signerAdd({ keyB64: "AAAAadminreg", memberId: "ann", by: "admin" });
  assert.equal(reg(w, "ann", "AAAAselfreg").ok, true);
  w.c.signerAdd({ keyB64: "AAAArevoked", memberId: "ann", by: "admin" });
  w.c.signerSet({ keyB64: "AAAArevoked", status: "revoked", by: "admin" });
  w.c.signerAdd({ keyB64: "AAAAdees", memberId: "bob", by: "admin" });
  w.sql.exec(`UPDATE signers SET member_id='dee' WHERE key_b64='AAAAdees'`);          // held by a revoked member
  const keys = ["AAAAadminreg", "AAAAselfreg", "AAAArevoked", "AAAAdees"];
  for (const key of keys) {
    const before = keyRow(w, key);
    assert.equal(reg(w, "bob", key).reason, "SIGNER_KEY_HELD_BY_ANOTHER", key);
    assert.deepEqual(keyRow(w, key), before, `${key}: unchanged`);
  }
  assert.equal(new Set(keys.map((k) => JSON.stringify(reg(w, "bob", k)))).size, 1);
});

test("R9 a registration: active, origin self, registered by the member, every administrator (membership R86) notified; it attests", async () => {
  const w = await keyWorld();
  const r = reg(w, "bob", "AAAAbobkey", "bob's laptop");
  assert.deepEqual({ ...r, detail: null, timings: null }, { ok: true, keyB64: "AAAAbobkey", memberId: "bob", status: "active", origin: "self",
    registered_by: "bob", existed: false, notified: ["admin", "second"], detail: null, timings: null });
  assert.equal(typeof r.detail, "string");
  assert.deepEqual(keyRow(w, "AAAAbobkey"), { member_id: "bob", status: "active", status_by: "bob", origin: "self",
    registered_by: "bob", comment: "bob's laptop" });
  const l = listed(w, "AAAAbobkey");
  if (!l) assert.fail("AAAAbobkey is listed");
  assert.deepEqual([l.origin, l.registered_by, l.status, l.status_by, l.attests, l.attests_why], ["self", "bob", "active", "bob", true, null]);
  assert.ok(w.c.attestingKeys().some((k) => k.key_b64 === "AAAAbobkey" && k.member_id === "bob"));
  /* notified is membership's R86 at the act: a third administrator, once active, is told too; a revoked one is not */
  const p = await w.m.memberAdd({ memberId: "third", cover: "c3", role: "admin", by: "admin" });
  assert.equal(p.reason, "CONSENSUS_REQUIRED");
  const e = await w.m.adminEndorse({ memberId: "third", by: "second" });
  await w.m.enroll({ invite: "invite" in e ? e.invite : undefined, handle: "third", password: PASSWORD("third") });
  assert.deepEqual(regOk(w, "ann", "AAAAann1").notified, ["admin", "second", "third"]);
  w.sql.exec(`UPDATE members SET status='revoked' WHERE member_id='second'`);
  assert.deepEqual(regOk(w, "ann", "AAAAann2").notified, ["admin", "third"]);
  assert.deepEqual(regOk(w, "ann", "AAAAann2").notified, w.m.activeAdmins(), "exactly membership's R86 answer");
  /* an administrator registers their own key the same way */
  assert.deepEqual([regOk(w, "third", "AAAAthird").origin, listed(w, "AAAAthird")?.registered_by], ["self", "third"]);
});

test("R9 a key the member already holds: active, existed: true and nothing rewritten; revoked, SIGNER_KEY_REVOKED (C-96.16) and it stays revoked (K535)", async () => {
  const w = await keyWorld();
  reg(w, "bob", "AAAAbobkey", "laptop");
  const before = w.snapshot();
  const again = reg(w, "bob", "AAAAbobkey", "a new comment");
  assert.deepEqual({ ...again, detail: null, timings: null }, { ok: true, keyB64: "AAAAbobkey", memberId: "bob", status: "active", origin: "self",
    registered_by: "bob", existed: true, notified: ["admin", "second"], detail: null, timings: null });
  assert.equal(w.snapshot(), before, "nothing written");
  /* one an administrator registered for them stays an administrator's registration (R8) */
  w.c.signerAdd({ keyB64: "AAAAgiven", memberId: "bob", by: "second" });
  w.c.signerAdd({ keyB64: "AAAAunstamped", memberId: "bob" });
  const given = w.snapshot();
  const g = regOk(w, "bob", "AAAAgiven");
  assert.deepEqual([g.ok, g.existed, g.origin, g.registered_by, g.notified], [true, true, "admin", "second", ["admin", "second"]]);
  assert.deepEqual([regOk(w, "bob", "AAAAunstamped").origin, regOk(w, "bob", "AAAAunstamped").registered_by], ["admin", "not recorded"]);
  assert.equal(w.snapshot(), given);
  /* revoked by an administrator (R7), by its member (R10) or by the member's revocation (R16): refused, stays revoked */
  w.c.signerSet({ keyB64: "AAAAbobkey", status: "revoked", by: "second" });
  w.c.signerRevokeOwn({ keyB64: "AAAAgiven", by: "bob" });
  reg(w, "ann", "AAAAannkey");
  w.m.memberSet({ memberId: "ann", status: "revoked", by: "admin" });
  w.m.memberSet({ memberId: "ann", status: "active", by: "admin" });
  const revoked = w.snapshot();
  /** @type {[string, string][]} each member and their revoked key */
  const revokedKeys = [["bob", "AAAAbobkey"], ["bob", "AAAAgiven"], ["ann", "AAAAannkey"]];
  for (const [by, key] of revokedKeys) {
    const r = reg(w, by, key, "again");
    assert.deepEqual(Object.keys(r).sort(), ["check", "code", "detail", "ok", "reason", "translation"], key);
    assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation],
      [false, "SIGNER_KEY_REVOKED", "SIGNER_KEY_REVOKED", "C-96.16", REVOKED.translation], key);
    if (typeof r.detail !== "string") assert.fail(`${key}: its detail`);
    assert.match(r.detail, /Nothing was written\.$/);
    assert.deepEqual([listed(w, key)?.status, listed(w, key)?.attests], ["revoked", false], key);
  }
  assert.equal(w.snapshot(), revoked, "no refusal writes");
  /* C-96.15 is asked first: a revoked key another member holds is theirs, not "revoked" */
  assert.equal(reg(w, "bob", "AAAAannkey").reason, "SIGNER_KEY_HELD_BY_ANOTHER");
  /* only an administrator re-activates it (R7); then it is the member's active key again */
  assert.equal(w.c.signerSet({ keyB64: "AAAAbobkey", status: "active", by: "second" }).ok, true);
  assert.deepEqual([regOk(w, "bob", "AAAAbobkey").existed, listed(w, "AAAAbobkey")?.attests], [true, true]);
});

test("R10 signerRevokeOwn: never refused for a key the member holds, in any state; another's key and no key are one NO_SUCH_KEY", async () => {
  const w = await keyWorld();
  reg(w, "bob", "AAAAbob1");
  w.c.signerAdd({ keyB64: "AAAAbob2", memberId: "bob", by: "admin" });
  reg(w, "ann", "AAAAann1");
  w.c.signerAdd({ keyB64: "AAAAdee1", memberId: "ann", by: "admin" });
  w.sql.exec(`UPDATE signers SET member_id='dee' WHERE key_b64='AAAAdee1'`);          // a revoked member's key left active
  for (const key of ["AAAAbob1", "AAAAbob2"]) {
    assert.deepEqual(w.c.signerRevokeOwn({ keyB64: key, by: "bob" }),
      { ok: true, keyB64: key, status: "revoked", by: "bob", already: false }, key);
    assert.deepEqual([keyRow(w, key)?.status, keyRow(w, key)?.status_by, listed(w, key)?.attests], ["revoked", "bob", false]);
    assert.deepEqual(w.c.signerRevokeOwn({ keyB64: key, by: "bob" }),
      { ok: true, keyB64: key, status: "revoked", by: "bob", already: true }, "twice: never refused, nothing rewritten");
  }
  assert.equal(w.c.signerRevokeOwn({ keyB64: "AAAAdee1", by: "dee" }).ok, true, "a revoked member revokes their own key");
  const none = w.c.signerSet({ keyB64: "AAAAnobody", status: "revoked", by: "admin" });
  assert.deepEqual(none, { ok: false, reason: "NO_SUCH_KEY" });
  const before = w.snapshot();
  for (const [key, by] of [["AAAAann1", "bob"], ["AAAAnobody", "bob"], ["AAAAann1", "second"], ["AAAAann1", "admin"],
                           ["AAAAann1", "class:admin"], ["AAAAann1", null], ["AAAAann1", ""], [null, "ann"],
                           [undefined, undefined], [7, "ann"]])
    assert.deepEqual(w.c.signerRevokeOwn({ keyB64: key, by }), none, `${String(key)} by ${String(by)}`);
  assert.equal(w.snapshot(), before, "nothing written");
  assert.equal(listed(w, "AAAAann1")?.attests, true, "another's key untouched");
  const next = regOk(w, "bob", "AAAAbob3");
  assert.deepEqual([next.ok, next.existed, listed(w, "AAAAbob3")?.attests], [true, false, true], "a replacement is a new R9");
  assert.equal(w.c.signerSet({ keyB64: "AAAAbob3", status: "revoked", by: "second" }).ok, true, "an administrator revokes any key (R7)");
  assert.equal(listed(w, "AAAAbob3")?.attests, false);
});

/* C51 (fix round 3; the walk's registration took 37.6 s): the arm answers within a bounded count of store calls and times
   its stages. The counts, not wall time, are what the test holds (K4354's bar is the whole act's, the door's included). */
/**
 * @template T
 * @param {{sql: TestSql}} w
 * @param {() => T} fn
 * @returns {[T, number]}
 */
const countCalls = (w, fn) => {
  const orig = w.sql.exec;
  let n = 0;
  w.sql.exec = (...a) => { n += 1; return orig(...a); };
  try { return [fn(), n]; } finally { w.sql.exec = orig; }
};

test("R9 C51 a registration's store calls are bounded and do not grow with the team or the keys held; a refusal is no dearer", async () => {
  const small = await keyWorld();
  const [first, nSmall] = countCalls(small, () => reg(small, "bob", "AAAAbobkey"));
  assert.equal(first.ok, true);
  const big = await world().group(...Array.from({ length: 12 }, (_, i) => `m${i}`));
  for (let i = 0; i < 60; i++) big.c.signerAdd({ keyB64: `AAAAfiller${i}`, memberId: `m${i % 12}`, by: "admin" });
  const [, nBig] = countCalls(big, () => reg(big, "m3", "AAAAnewkey"));
  assert.ok(nSmall <= 6, `${nSmall} store calls`);
  assert.equal(nBig, nSmall, "the same calls with twelve members and sixty keys");
  const [again, nAgain] = countCalls(small, () => regOk(small, "bob", "AAAAbobkey"));
  assert.equal(again.existed, true);
  assert.ok(nAgain <= nSmall, "a key already held is no dearer");
  const [held, nHeld] = countCalls(small, () => reg(small, "ann", "AAAAbobkey"));
  assert.equal(held.reason, "SIGNER_KEY_HELD_BY_ANOTHER");
  assert.ok(nHeld <= nSmall, "a refusal is no dearer");
});

test("R9 C51 a registration's answer carries timings: the total and each stage that ran, whole non-negative milliseconds; an administrator is still told", async () => {
  const w = await keyWorld();
  const r = regOk(w, "bob", "AAAAbobkey");
  assert.deepEqual(Object.keys(r.timings).sort(), ["stages", "total_ms"]);
  assert.deepEqual(Object.keys(r.timings.stages).sort(), ["lookup", "notify", "standing", "write"]);
  const parts = Object.values(r.timings.stages);
  for (const ms of [r.timings.total_ms, ...parts]) assert.ok(Number.isInteger(ms) && ms >= 0, String(ms));
  assert.ok(parts.reduce((a, b) => a + b, 0) <= r.timings.total_ms, "the stages sum to no more than the total");
  /* a key already held writes nothing, so it has no `write` stage */
  const again = regOk(w, "bob", "AAAAbobkey");
  assert.deepEqual(Object.keys(again.timings.stages).sort(), ["lookup", "notify", "standing"]);
  /* control: the timings change nothing but their own key, and every administrator is still told */
  assert.deepEqual({ ...r, timings: null, detail: null }, { ok: true, keyB64: "AAAAbobkey", memberId: "bob", status: "active",
    origin: "self", registered_by: "bob", existed: false, notified: ["admin", "second"], detail: null, timings: null });
  assert.deepEqual(r.notified, w.m.activeAdmins());
  /* a refusal carries no timings: its keys are exactly the refusal's */
  assert.ok(!("timings" in reg(w, "ann", "AAAAbobkey")));
});
