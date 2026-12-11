/* Sign-in and sessions (R1–R5), at the interface: copied from membership's R1–R3, R72 and R73 tests at the split
   (K637), against this module's services. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, PASSWORD, FOUNDER_PASSWORD, sha, FOUNDER_HANDLE } from "./fixture.mjs";
import { Credentials } from "../../../src/credentials/index.mjs";
import { Membership } from "../../../src/membership/index.mjs";
/** @import { JsonValue } from '../../../src/credentials/index.mjs' */

test("R1 claim sets the founder's password once; too short refused; a replaced bootstrap credential re-arms", async () => {
  const w = world();
  assert.deepEqual(await w.c.claim({ password: "short", handle: FOUNDER_HANDLE, tokenFp: "fp-1" }), { ok: false, reason: "PASSWORD_TOO_SHORT", minimum: 12 });
  const eleven = await w.c.claim({ password: "x".repeat(11), handle: FOUNDER_HANDLE, tokenFp: "fp-1" });
  assert.ok(eleven.ok === false);
  assert.equal(eleven.reason, "PASSWORD_TOO_SHORT");
  const none = await w.c.claim({ tokenFp: "fp-1" });
  assert.ok(none.ok === false);
  assert.equal(none.reason, "PASSWORD_TOO_SHORT");
  assert.equal(w.row(`SELECT COUNT(*) AS n FROM credentials`)?.n, 0);
  const ok = await w.c.claim({ password: "x".repeat(12), handle: FOUNDER_HANDLE, tokenFp: "fp-1" });
  assert.ok(ok.ok === true);
  assert.deepEqual([ok.ok, ok.role], [true, "admin"]);
  assert.match(ok.consumedAt, /^\d{4}-\d\d-\d\dT/);
  const again = await w.c.claim({ password: "y".repeat(12), handle: FOUNDER_HANDLE, tokenFp: "fp-1" });
  assert.deepEqual(again, { ok: false, reason: "ALREADY_CLAIMED", consumedAt: ok.consumedAt });
  const unfingered = await w.c.claim({ password: "y".repeat(12), handle: FOUNDER_HANDLE });
  assert.ok(unfingered.ok === false, "no fingerprint never re-arms (R77)");
  assert.equal(unfingered.reason, "ALREADY_CLAIMED", "no fingerprint never re-arms (R77)");
  assert.equal((await w.c.login({ handle: FOUNDER_HANDLE, password: "x".repeat(12) })).ok, true);
  assert.equal((await w.c.login({ handle: FOUNDER_HANDLE, password: "y".repeat(12) })).ok, false);
  const rearmed = await w.c.claim({ password: "z".repeat(12), handle: FOUNDER_HANDLE, tokenFp: "fp-2" });
  assert.equal(rearmed.ok, true);
  assert.equal((await w.c.login({ handle: FOUNDER_HANDLE, password: "z".repeat(12) })).ok, true);
  assert.equal((await w.c.login({ handle: FOUNDER_HANDLE, password: "x".repeat(12) })).ok, false, "the re-armed claim replaced it");
  const spent = await w.c.claim({ password: "w".repeat(12), handle: FOUNDER_HANDLE, tokenFp: "fp-2" });
  assert.ok(spent.ok === false);
  assert.equal(spent.reason, "ALREADY_CLAIMED");
});

test("R2 bootstrapState: claimed, re-armed by a different fingerprint, the claim instant, nobody named", async () => {
  const w = world();
  assert.deepEqual(w.c.bootstrapState("fp-1"), { claimed: false, rearmed: false, consumedAt: null });
  assert.deepEqual(w.c.bootstrapState(), { claimed: false, rearmed: false, consumedAt: null });
  const c = await w.c.claim({ password: "x".repeat(12), handle: FOUNDER_HANDLE, tokenFp: "fp-1" });
  assert.ok(c.ok === true);
  assert.deepEqual(w.c.bootstrapState("fp-1"), { claimed: true, rearmed: false, consumedAt: c.consumedAt });
  assert.deepEqual(w.c.bootstrapState(null), { claimed: true, rearmed: false, consumedAt: c.consumedAt });
  assert.deepEqual(w.c.bootstrapState("fp-2"), { claimed: false, rearmed: true, consumedAt: null });
  await w.enrol("second", "admin");
  for (const fp of ["fp-1", "fp-2", null]) {
    const s = w.c.bootstrapState(fp);
    assert.deepEqual(Object.keys(s).sort(), ["claimed", "consumedAt", "rearmed"], "it names nobody and returns no secret");
    assert.doesNotMatch(JSON.stringify(s), /admin|second|x{12}|[0-9a-f]{32}/);
  }
});

test("R3 setPassword stores a salted derived hash, replacing any earlier one, never the password", async () => {
  const w = await world().group("xena");
  const before = w.rows(`SELECT role FROM credentials ORDER BY role`).length;
  assert.deepEqual(await w.c.setPassword({ role: "member:xena", password: "first-password-1" }), { ok: true, role: "member:xena" });
  const a = w.row(`SELECT * FROM credentials WHERE role='member:xena'`);
  await w.c.setPassword({ role: "member:xena", password: "second-password-2" });
  const b = w.row(`SELECT * FROM credentials WHERE role='member:xena'`);
  assert.equal(w.rows(`SELECT role FROM credentials`).length, before, "replaced, never a second row");
  assert.notEqual(a?.salt, b?.salt);
  assert.notEqual(a?.hash, b?.hash);
  const hash = b?.hash;
  if (typeof hash !== "string") assert.fail("a hash stored");
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(JSON.stringify(w.rows(`SELECT * FROM credentials`)), /password/);
  assert.equal((await w.c.login({ handle: "xena", password: "first-password-1" })).ok, false);
  assert.equal((await w.c.login({ handle: "xena", password: "second-password-2" })).ok, true);
});

test("R4 login: one refusal for every failing case, same detail, same cost; success returns token and expiry", async () => {
  const w = await world().group("ann", "bob", "dee");
  const ok = await w.c.login({ handle: "ann", password: PASSWORD("ann"), ttlSeconds: 60 });
  assert.deepEqual(Object.keys(ok).sort(), ["device", "expires", "ok", "role", "token"]);   /* (T47) R65's device */
  if (!("token" in ok)) assert.fail("signed in");
  assert.deepEqual([ok.ok, ok.role], [true, "member:ann"]);
  assert.match(ok.token, /^[0-9a-f]{64}$/);
  assert.ok(ok.expires > Date.now() && ok.expires <= Date.now() + 60_000);
  assert.equal(w.row(`SELECT role FROM sessions WHERE token_sha=?`, sha(ok.token))?.role, "member:ann");
  assert.equal((await w.c.login({ handle: FOUNDER_HANDLE, password: FOUNDER_PASSWORD })).ok, true);
  w.m.memberSet({ memberId: "bob", status: "revoked", by: "admin" });
  /* an invited member who never enrolled, with a password set for the role: inactive, refused */
  assert.equal((await w.m.memberAdd({ memberId: "cal", cover: "c", by: "admin" })).ok, true);
  await w.c.setPassword({ role: "member:cal", password: PASSWORD("cal") });
  /* a member row that is gone (no row) though a credential exists */
  await w.c.setPassword({ role: "member:ghost", password: PASSWORD("ghost") });
  const before = w.snapshot();
  /* each from its own source, so R38's window (its own test) does not pause them */
  let n = 0;
  const src = () => `fp-${n++}`;
  /** @type {Array<{handle: string, password?: string}>} */
  const cases = [
    { handle: "nobody", password: "whatever-password" },          // no credential
    { handle: "bob", password: PASSWORD("bob") },                    // revoked member, right password
    { handle: "cal", password: PASSWORD("cal") },                    // invited, never enrolled (no handle), right password
    { handle: "ghost", password: PASSWORD("ghost") },                // no member row, right password
    { handle: "ann", password: "wrong-password-1" },                 // wrong password
    { handle: FOUNDER_HANDLE, password: "wrong-password-1" },        // the founder, wrong password
    { handle: "admin", password: FOUNDER_PASSWORD },                   // (T49, R75) `admin`, the founder's right password
    { handle: "never-registered", password: "whatever-password" },
    { handle: "ann" },                                                 // no password
  ];
  const answers = [];
  for (const c of cases) answers.push(await w.c.login({ handle: c.handle, password: c.password, source: src() }));
  for (const a of answers)
    assert.deepEqual(a, { ok: false, reason: "SIGN_IN_REFUSED", detail: Credentials.LOGIN_REFUSAL_DETAIL.SIGN_IN_REFUSED });
  /* a refusal issues no session and writes nothing but its counts (R38's window, R44's tally) */
  const COUNTS = ["signin_window", "security_counts", "security_pending", "security_key", "sqlite_sequence"];
  /** @param {string} snap a snapshot of the test world's tables, as its `snapshot` writes them: a list of `[name, rows]` */
  const unCounted = (snap) => {
    const tables = /** @type {JsonValue} */ (JSON.parse(snap));
    if (!Array.isArray(tables)) assert.fail("a snapshot is a list");
    return JSON.stringify(tables.filter((entry) => {
      const t = Array.isArray(entry) ? entry[0] : undefined;
      return !(typeof t === "string" && COUNTS.includes(t));
    }));
  };
  assert.equal(unCounted(w.snapshot()), unCounted(before), "a refusal issues no session and writes nothing else");
  assert.equal(w.row(`SELECT SUM(count) AS n FROM security_counts WHERE kind='signin'`)?.n, cases.length);
  /* the same cost: every refusal derives a PBKDF2 key, so none answers in a fraction of the others' time */
  /** @param {{handle: string, password?: string}} c */
  const time = async (c) => {
    const t0 = performance.now(); await w.c.login({ handle: c.handle, password: c.password, source: src() }); return performance.now() - t0;
  };
  /** @type {number[]} */
  const t = [];
  for (const c of cases) t.push(await time(c));
  assert.ok(Math.min(...t) > Math.max(...t) / 5, `refusal times differ too much: ${t.map((x) => x.toFixed(1))}`);
  /* a reactivated member signs in again */
  w.m.memberSet({ memberId: "bob", status: "active", by: "admin" });
  assert.equal((await w.c.login({ handle: "bob", password: PASSWORD("bob") })).ok, true);
});

test("R4 login sweeps expired sessions as it issues one", async () => {
  const w = await world().group("ann");
  w.sql.exec(`INSERT INTO sessions (token_sha, role, expires, created) VALUES (?, 'member:ann', ?, 'x')`, sha("stale"), Date.now() - 1);
  assert.equal((await w.c.login({ handle: "ann", password: PASSWORD("ann") })).ok, true);
  assert.equal(w.row(`SELECT COUNT(*) AS n FROM sessions WHERE token_sha=?`, sha("stale"))?.n, 0);
});

test("R5 session resolves rights at each call through membership's sessionRights: founder, administrator, member, revoked, unknown, expired", async () => {
  const w = await world().group("ann");
  /** @param {string} handle @param {string} password */
  const tok = async (handle, password) => {
    const r = await w.c.login({ handle, password });
    return "token" in r ? r.token : undefined;
  };
  assert.equal(w.c.session(null), null);
  assert.equal(w.c.session(""), null);
  assert.equal(w.c.session("no-such-token"), null);
  const fTok = await tok(FOUNDER_HANDLE, FOUNDER_PASSWORD);
  const f = w.c.session(fTok);
  assert.deepEqual({ ...f, expires: 0 }, { role: "admin", expires: 0, capabilities: [...Membership.CAPABILITIES],
    administer: true, member: "admin", handle: FOUNDER_HANDLE, rootOfTrust: true, device: "shared", locked: false, reauthUntil: null });
  /* (T47) beside membership's R92, R65's device and lock and R66's window */
  /** @param {{device?: unknown, locked?: unknown, reauthUntil?: unknown} | null} session a session's answer */
  const own = (session) => {
    if (session === null) assert.fail("a session");
    const { device, locked, reauthUntil, ...rest } = session;
    return rest;
  };
  assert.deepEqual({ ...own(f), role: undefined, expires: undefined },
    { role: undefined, expires: undefined, ...w.m.sessionRights("admin") }, "exactly membership's R92");
  const sTok = await tok("second", PASSWORD("second"));
  const s = w.c.session(sTok);
  assert.deepEqual([s?.capabilities, s?.administer, s?.member, s?.handle, s?.rootOfTrust],
    [[...Membership.CAPABILITIES], true, "second", "second", false]);
  const aTok = await tok("ann", PASSWORD("ann"));
  assert.deepEqual(w.c.session(aTok)?.capabilities, ["contribute"]);
  w.m.memberCaps({ memberId: "ann", capabilities: ["contribute", "publish"], by: "admin" });
  assert.deepEqual(w.c.session(aTok)?.capabilities, ["contribute", "publish"], "a change takes effect at the next call");
  assert.equal(w.c.session(aTok)?.administer, false);
  for (const t of [fTok, sTok, aTok]) {
    const r = w.c.session(t);
    if (r === null) assert.fail("a session");
    assert.deepEqual({ ...own(r), role: undefined, expires: undefined },
      { role: undefined, expires: undefined, ...w.m.sessionRights(r.role) }, r.role);
  }
  /* an inactive member holds none (the row flipped without the session delete: the race R5 covers) */
  w.sql.exec(`UPDATE members SET status='revoked' WHERE member_id='ann'`);
  const r = w.c.session(aTok);
  assert.deepEqual([r?.role, r?.capabilities, r?.administer, r?.rootOfTrust], ["member:ann", [], false, false]);
  /* an unrecognised role holds none */
  w.sql.exec(`INSERT INTO sessions (token_sha, role, expires, created, last_active) VALUES (?, 'class:probe', ?, 'x', ?)`, sha("odd"), Date.now() + 1e6, Date.now());
  assert.deepEqual([w.c.session("odd")?.capabilities, w.c.session("odd")?.administer], [[], false]);
  /* expired: null, and the row is removed */
  w.sql.exec(`INSERT INTO sessions (token_sha, role, expires, created) VALUES (?, 'admin', ?, 'x')`, sha("old"), Date.now() - 1);
  assert.equal(w.c.session("old"), null);
  assert.equal(w.row(`SELECT COUNT(*) AS n FROM sessions WHERE token_sha=?`, sha("old"))?.n, 0);
});
