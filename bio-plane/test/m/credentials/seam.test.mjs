/* The seam with membership (K637): R16's revocation listener, R17's claim fact, R18's purge exemption; and the start
   that registers them, at the interface. */
import { tableDeclarationRefusals } from "../record-core/fixtures.mjs";
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { world, realWorld, PASSWORD, FOUNDER_HANDLE } from "./fixture.mjs";
import { credentialsOf, CREDENTIALS_EXEMPT_TABLES, CREDENTIALS_TABLES } from "../../../src/credentials/index.mjs";
import { AI_ACCOUNTS_TABLES, AI_ACCOUNTS_PROJECT_TABLES, AI_ACCOUNTS_HISTORY_TABLE } from "../../../src/ai-accounts/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { listenerRefusals } from "../member-roster/fixtures.mjs";
/** @import { TestBinding, TestRow } from './fixture.mjs' */

/** @typedef {{rows: (q: string, ...a: TestBinding[]) => TestRow[]}} RowsOf a test world's reading of every row */

/** @param {RowsOf} w @param {string} id */
const sessionsOf = (w, id) => w.rows(`SELECT token_sha FROM sessions WHERE role=?`, `member:${id}`).length;
/** @param {RowsOf} w @param {string} id */
const keysOf = (w, id) => w.rows(`SELECT key_b64, status, status_by FROM signers WHERE member_id=? ORDER BY key_b64`, id);

async function revocationWorld() {
  const w = await world().group("ann", "bob");
  for (const id of ["ann", "bob"]) {
    for (let i = 0; i < 2; i++) assert.equal((await w.c.login({ handle: `${id}`, password: PASSWORD(id) })).ok, true);
    w.c.signerAdd({ keyB64: `AAAA${id}1`, memberId: id, by: "admin" });
    w.c.signerRegisterOwn({ keyB64: `AAAA${id}2`, by: id });
  }
  return w;
}

test("R16 a revocation (membership R20) ends every session of the member and revokes every key registered to them, in the same act, named for its actor; no one else's", async () => {
  const w = await revocationWorld();
  const annIn = await w.c.login({ handle: "ann", password: PASSWORD("ann") });
  const annTok = "token" in annIn ? annIn.token : undefined;
  assert.equal(sessionsOf(w, "ann"), 3);
  const r = w.m.memberSet({ memberId: "ann", status: "revoked", by: "second" });
  assert.equal(r.ok, true);
  /* in the same act: by the time the revoking call returns, the sessions are gone and the keys revoked */
  assert.equal(sessionsOf(w, "ann"), 0);
  assert.equal(w.c.session(annTok), null);
  assert.deepEqual(keysOf(w, "ann"), [{ key_b64: "AAAAann1", status: "revoked", status_by: "second" },
                                      { key_b64: "AAAAann2", status: "revoked", status_by: "second" }]);
  assert.deepEqual(w.c.attestingKeys().map((k) => k.member_id), ["bob", "bob"]);
  /* nobody else's */
  assert.equal(sessionsOf(w, "bob"), 2);
  assert.deepEqual(keysOf(w, "bob").map((k) => k.status), ["active", "active"]);
  /* a reactivation restores nothing: sessions are not reissued and keys are re-activated only by R7 */
  w.m.memberSet({ memberId: "ann", status: "active", by: "admin" });
  assert.deepEqual([sessionsOf(w, "ann"), keysOf(w, "ann").map((k) => k.status)], [0, ["revoked", "revoked"]]);
});

test("R16 a carried administrator removal (membership R8) ends the target's sessions and revokes their keys, named for the completing voter", async () => {
  const w = await world().group("ann");
  for (const id of ["third", "fourth"]) {
    const p = await w.m.memberAdd({ memberId: id, cover: `c ${id}`, role: "admin", by: "admin" });
    assert.equal(p.reason, "CONSENSUS_REQUIRED");
    let e = null;
    for (const by of w.m.activeAdmins()) e = await w.m.adminEndorse({ memberId: id, by });
    const endorsed = e;
    assert.equal(endorsed?.ok, true);
    if (endorsed === null || !("invite" in endorsed)) assert.fail("endorsed, with an invite");
    assert.equal((await w.m.enroll({ invite: endorsed.invite, handle: id, password: PASSWORD(id) })).ok, true);
    await w.c.setPassword({ role: `member:${id}`, password: PASSWORD(id) });
  }
  assert.equal((await w.c.login({ handle: "fourth", password: PASSWORD("fourth") })).ok, true);
  w.c.signerAdd({ keyB64: "AAAAfourth", memberId: "fourth", by: "admin" });
  /* five administrators: three votes carry it; a vote short of it changes nothing here */
  assert.equal(w.m.adminRemove({ memberId: "fourth", by: "admin", reason: "r1" }).reason, "VOTES_SHORT");
  assert.equal(w.m.adminRemove({ memberId: "fourth", by: "second", reason: "r2" }).reason, "VOTES_SHORT");
  assert.deepEqual([sessionsOf(w, "fourth"), keysOf(w, "fourth")[0]?.status], [1, "active"]);
  const carried = w.m.adminRemove({ memberId: "fourth", by: "third", reason: "r3" });
  assert.equal(carried.ok, true);
  assert.deepEqual([sessionsOf(w, "fourth"), keysOf(w, "fourth")], [0, [{ key_b64: "AAAAfourth", status: "revoked", status_by: "third" }]]);
});

test("R16 R17 start registers the listener and the claim fact once; a second start is refused by membership's R81 and changes nothing", async () => {
  const w = await world().group("ann");
  const again = w.c.start();
  assert.deepEqual([again.revoked.ok, again.revoked.reason, again.revoked.module], [false, "LISTENER_DECLARED", "credentials"]);
  assert.deepEqual([again.claimed.ok, again.claimed.reason, again.claimed.module], [false, "LISTENER_DECLARED", "credentials"]);
  assert.equal(credentialsOf(w.ctx), w.c, "one instance per storage: credentialsOf starts it once");
  /* the registration still stands and fires once: one revocation, one cascade */
  assert.equal((await w.c.login({ handle: "ann", password: PASSWORD("ann") })).ok, true);
  w.m.memberSet({ memberId: "ann", status: "revoked", by: "admin" });
  assert.equal(sessionsOf(w, "ann"), 0);
  assert.equal(w.m.isAdministrator("admin"), true);
});

test("R17 claimed() is true exactly when the founder's credential is held; membership reads the founder through it; it writes nothing and never throws", async () => {
  const w = world();
  assert.equal(w.c.claimed(), false);
  assert.deepEqual([w.m.isAdministrator("admin"), w.m.activeAdmins()], [false, []], "membership R64, R86: not claimed");
  await w.c.setPassword({ role: "member:x", password: PASSWORD("x") });
  assert.equal(w.c.claimed(), false, "another role's credential is not the founder's");
  const before = w.snapshot();
  assert.equal(w.c.claimed(), false);
  assert.equal(w.snapshot(), before, "writes nothing");
  assert.equal((await w.c.claim({ password: "x".repeat(12), handle: FOUNDER_HANDLE, tokenFp: "fp-1" })).ok, true);
  assert.equal(w.c.claimed(), true);
  assert.deepEqual([w.m.isAdministrator("admin"), w.m.activeAdmins()], [true, ["admin"]], "membership R64, R86: claimed");
  /* a re-armed claim replaces the credential and the fact holds through it */
  assert.equal((await w.c.claim({ password: "y".repeat(12), handle: FOUNDER_HANDLE, tokenFp: "fp-2" })).ok, true);
  assert.equal(w.c.claimed(), true);
  /* never throws: a store it cannot read answers not claimed */
  const beside = world();   /* a real record-core and membership, over a store of their own */
  const broken = credentialsOf({ storage: { sql: { exec() { throw new Error("no store"); } } } },
    { record: beside.core, membership: beside.m });
  assert.equal(broken.claimed(), false);
});

test("R18 R30 every credentials table is declared exempt from purge, and a whole-store purge clears none of them (through the real record-core), T35's tables included", async () => {
  const w = realWorld();
  await w.c.claim({ password: "x".repeat(12), handle: FOUNDER_HANDLE, tokenFp: "fp-1" });
  const a = await w.m.memberAdd({ memberId: "second", cover: "c", role: "admin", by: "admin" });
  await w.m.enroll({ invite: a.invite, handle: "second", password: PASSWORD("second") });
  await w.c.setPassword({ role: "member:second", password: PASSWORD("second") });
  /* T35's tables: recovery codes and a recovery (R46, R47), a refused sign-in's window, tally, waiting place and key
     (R38, R44); (T48) the AI accounts' tables are ai-accounts' (its R28, R29), and a reference is set only so the
     grant is minted */
  const issued = w.c.recoveryCodesIssue({ by: "second" });
  if (!("codes" in issued)) assert.fail("codes issued");
  const codes = issued.codes;
  assert.equal((await w.c.recover({ handle: "second", code: codes[0], password: "recovered-passphrase", source: "fp-a" })).ok, true);
  assert.equal((await w.c.login({ handle: "nobody", password: "wrong-passphrase", source: "fp-b", country: "US" })).ok, false);
  const signedIn = await w.c.login({ handle: "second", password: "recovered-passphrase" });
  const sess = "token" in signedIn ? signedIn.token : undefined;
  assert.equal(typeof sess, "string");
  w.c.signerAdd({ keyB64: "AAAAsecond", memberId: "second", by: "admin" });
  w.c.aiCredentialMint({ tokenId: "t1", secretSha: "a".repeat(64), principalKind: "member", who: "second" });
  assert.equal((await w.c.accountReferenceSet({ member: "second", kind: "apikey", secret: "sk-test", by: "second" })).ok, true);
  const keyed = await w.c.keyedServiceSet({ service: "courtlistener", key: "cl-key", by: "second" });
  assert.ok(keyed !== null);
  assert.equal(keyed.ok, true);
  assert.equal((await w.c.aiGrantMint({ member: "second", by: "second", session: sess })).ok, true);
  const link = w.c.passwordResetLinkMake({ member: "second", by: "admin" });
  assert.ok(link !== null);
  assert.equal(link.ok, true);   /* T47: R69's table */
  const count = () => Object.fromEntries(CREDENTIALS_EXEMPT_TABLES.map((t) => [t, w.row(`SELECT COUNT(*) AS n FROM ${t}`)?.n]));
  const before = count();
  assert.deepEqual(before, { credentials: 2, sessions: 1, bootstrap: 1, signers: 1, ai_credentials: 1,
    keyed_services: 1, ai_grants: 1, signin_window: 2, security_counts: 1, security_pending: 1, security_key: 1,
    recovery_codes: 10, recoveries: 1, password_reset_links: 1 });
  assert.equal(w.rc.purge({}).ok, true);
  assert.deepEqual(count(), before, "a whole-store purge clears none of them");
  assert.equal(w.rc.purge({ bundleId: "second" }).ok, true);
  assert.deepEqual(count(), before);
  assert.equal((await w.c.login({ handle: "second", password: "recovered-passphrase" })).ok, true);
});

test("R18 R30 the declaration: (T48) its own fourteen tables declared once by credentials through declareTable, with their classes; the eleven AI-account tables declared by ai-accounts alone, never by this module; any refusal is thrown", () => {
  const w = world();
  const mine = [...w.core.declared.entries()].filter(([, d]) => d.module === "credentials");
  assert.deepEqual(mine.map(([n]) => n).sort(), [...CREDENTIALS_EXEMPT_TABLES].sort(), "every table this module owns, and only those");
  assert.deepEqual(CREDENTIALS_EXEMPT_TABLES.slice().sort(), ["ai_credentials", "ai_grants", "bootstrap", "credentials", "keyed_services",
    "password_reset_links", "recoveries", "recovery_codes", "security_counts", "security_key", "security_pending", "sessions",
    "signers", "signin_window"], "R30's fourteen");
  const theirs = [...AI_ACCOUNTS_TABLES, ...AI_ACCOUNTS_PROJECT_TABLES, AI_ACCOUNTS_HISTORY_TABLE].map((t) => t.name);
  assert.equal(theirs.length, 11);
  for (const t of theirs) assert.equal(w.core.declared.get(t)?.module, "ai-accounts", `${t} is declared, once, by ai-accounts`);
  const cls = Object.fromEntries(mine.map(([n, d]) => [n, d.classes]));
  for (const t of CREDENTIALS_EXEMPT_TABLES) {
    const c = cls[t];
    if (c === undefined) assert.fail(`${t} declared`);
    assert.deepEqual([c.purge, c.expunge, c.derive, c.version_chain], ["exempt", "none", "stored", false], t);
  }
  /* R30: keyed-service keys, password hashes, sessions, AI credentials and the ask grants never exported */
  for (const t of ["keyed_services", "credentials", "sessions", "ai_credentials", "ai_grants"]) {
    const c = cls[t];
    if (c === undefined) assert.fail(`${t} declared`);
    assert.equal(c.export, "never", t);
  }
  assert.deepEqual(CREDENTIALS_TABLES.map((t) => t.name), CREDENTIALS_EXEMPT_TABLES);
  /* once */
  assert.equal(w.c.declareTables(), false, "once");
  /* a refusal is a fault: thrown, never silently left purgeable or exportable */
  const sqlStub = { exec() { return []; } };
  const membership = { onRevoked() { return { ok: true }; }, registerClaimed() { return { ok: true }; } };
  const refusals = tableDeclarationRefusals("signers", { by: "membership" });
  const held = { declareTable() { return refusals.declaredAgainByTable; } };
  assert.throws(() => credentialsOf({ storage: { sql: sqlStub } }, { record: held, membership }).declareTables(),
    /refused its table declaration: TABLE_DECLARED \(signers\)/);
  const bad = { declareTable() { return refusals.unknownClass; } };
  assert.throws(() => credentialsOf({ storage: { sql: sqlStub } }, { record: bad, membership }).declareTables(), /TABLE_CLASS_UNKNOWN/);
});

test("R16 R17 credentialsOf over a ctx reaches membership's own instance on that ctx, so the listener and the fact are that membership's", () => {
  const w = realWorld();
  assert.equal(w.c.membership, membershipOf(w.ctx));
  assert.equal(credentialsOf(w.ctx), w.c);
  assert.equal(w.m.isAdministrator("admin"), false);
});

test("R20 start registers setPassword as membership's password setter (its R95): the setter sets the member's password as R3 does, once; a second registration is membership's refusal", async () => {
  /* membership's R95 as worded: one registration, held; a second refused by R81 */
  /** @type {Array<(asked: {role: string, password: string}) => Promise<unknown>>} the setters registered */
  const held = [];
  const beside = world();
  const membership = beside.m;
  /* member-roster's published R81 answers: the real registered, declared and malformed refusals of the setter's slot */
  const refusals = listenerRefusals();
  /* membership's own R95 slot, held here so the setter registered can be read back: one registration, a second refused */
  mock.method(membership, "registerPasswordSetter",
    /** @param {(asked: {role: string, password: string}) => Promise<unknown>} fn the setter credentials registers */
    (fn) => {
      if (typeof fn !== "function") return refusals.malformed;
      if (held.length) return refusals.declared;
      held.push(fn); return refusals.registered;
    });
  const w = world();
  const c = credentialsOf({ storage: { sql: w.sql } }, { record: beside.core, membership });
  assert.equal(held.length, 1, "held once, from the first start");
  assert.equal(c.start().password, refusals.declared, "a second start is membership's refusal");
  /* the setter is R3's: a salted derived hash for the role, the password never stored, the answer {ok, role} */
  const setter = held[0];
  if (setter === undefined) assert.fail("a setter held");
  const r = await setter({ role: "member:ann", password: "ann-passphrase-x" });
  assert.deepEqual(r, { ok: true, role: "member:ann" });
  const row = w.row(`SELECT * FROM credentials WHERE role='member:ann'`);
  const hash = row?.hash;
  if (typeof hash !== "string") assert.fail("a hash stored");
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(JSON.stringify(row), /ann-passphrase-x/);
  await setter({ role: "member:ann", password: "ann-passphrase-y" });
  assert.equal(w.rows(`SELECT role FROM credentials WHERE role='member:ann'`).length, 1, "replaced, never a second row");
  /* through the real membership, once its R95 exists: enrol sets the password in the one act, and the member signs in */
  const real = world();
  if (typeof real.m.registerPasswordSetter === "function") {
    await real.claim();
    const a = await real.m.memberAdd({ memberId: "second", cover: "c", role: "admin", by: "admin" });
    assert.equal((await real.m.enroll({ invite: a.invite, handle: "second", password: "second-passphrase-z" })).ok, true);
    assert.equal((await real.c.login({ handle: "second", password: "second-passphrase-z" })).ok, true);
  }
});
