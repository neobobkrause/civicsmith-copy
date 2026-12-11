/* T37 (T37-6; N755, N761, N765, N776; DEC-182 (4); K231, K2101, K2129, K2130, K2175), at the interface: a member's own
   password change (R3, under R38's window and R44's tally), the one keep-away read every gate asks (R35's
   `aiKeptAway`), keep-away's reason refused under a code of this module's own (R51), and a mint's digest read from the
   body only and refused when absent (R53). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, PASSWORD, FOUNDER_PASSWORD, sha, FOUNDER_HANDLE } from "./fixture.mjs";
import { CREDENTIALS_WORDS } from "../../../src/credentials/checks.mjs";
import { SIGN_IN_CHECKS, ACCOUNT_CHECKS, AI_CREDENTIAL_CHECKS, SIGN_IN_WINDOW, SIGN_IN_STATED } from "../../../src/credentials/index.mjs";

/** @import { TestBinding, TestRow } from './fixture.mjs' */

/** @param {object} r an answer */
const shape = (r) => ({ ok: "ok" in r ? r.ok : undefined, reason: "reason" in r ? r.reason : undefined,
  code: "code" in r ? r.code : undefined, check: "check" in r ? r.check : undefined,
  translation: "translation" in r ? r.translation : undefined });
/** @param {object} r an answer @returns {unknown} its reason, if it has one */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** The refusal a table's row makes. @param {{check: unknown, translation: unknown}} entry the row @param {string} code its code */
const row = (entry, code) => ({ ok: false, reason: code, code, check: entry.check, translation: entry.translation });
/** @param {{row: (q: string, ...a: TestBinding[]) => TestRow | null}} w @param {string} kind */
const counts = (w, kind) => Number(w.row(`SELECT COALESCE(SUM(count), 0) AS n FROM security_counts WHERE kind=?`, kind)?.n);
/* every table but the window's and the tally's: what a refusal that writes "nothing but its count" leaves unchanged */
const COUNT_TABLES = ["signin_window", "security_counts", "security_pending", "security_key", "sqlite_sequence"];
/** @param {{rows: (q: string, ...a: TestBinding[]) => TestRow[]}} w */
const uncounted = (w) => JSON.stringify(w.rows(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`)
  .filter(({ name }) => !COUNT_TABLES.includes(String(name))).map(({ name }) => [name, w.rows(`SELECT * FROM "${String(name)}"`)]));
/** @template T @param {number} t @param {() => Promise<T>} fn */
async function at(t, fn) {
  const real = Date.now;
  Date.now = () => t;
  try { return await fn(); } finally { Date.now = real; }
}
const WINDOW = SIGN_IN_WINDOW.windowMs;
/** @param {number} frac */
const into = (frac) => (Math.floor(Date.now() / WINDOW) + 1) * WINDOW + Math.floor(frac * WINDOW);
const NEW = "a-new-passphrase-9";

/* ann signed in twice (one session presents the change), with an ask grant under each and a standing grant; bob signed in */
async function signedIn() {
  const base = await world().group("ann", "bob");
  await base.c.accountReferenceSet({ member: "ann", kind: "apikey", secret: "sk-ann", by: "ann" });
  base.c.accountUsesSet({ owner: "member:ann", switch: "standing", on: true, by: "ann" });
  /** @param {string} handle @param {string} password @returns {Promise<string>} the session's token */
  const login = async (handle, password) => {
    const r = await base.c.login({ handle, password });
    if (!("token" in r)) assert.fail(`${handle} signs in`);
    return r.token;
  };
  const s = { ann1: await login("ann", PASSWORD("ann")), ann2: await login("ann", PASSWORD("ann")), ann3: await login("ann", PASSWORD("ann")),
              bob: await login("bob", PASSWORD("bob")), founder: await login(FOUNDER_HANDLE, FOUNDER_PASSWORD) };
  /** @param {object} r a mint's answer @param {string} what @returns {unknown} its grant's token */
  const tokenOf = (r, what) => {
    if (!("token" in r)) assert.fail(`${what}: a grant`);
    return r.token;
  };
  const g = { ann1: tokenOf(await base.c.aiGrantMint({ member: "ann", by: "ann", session: s.ann1 }), "ann1"),
              ann2: tokenOf(await base.c.aiGrantMint({ member: "ann", by: "ann", session: s.ann2 }), "ann2"),
              standing: tokenOf(await base.c.aiGrantMintStanding({ member: "ann", question: "what is new?" }), "standing") };
  return { ...base, s, g };
}

/* ===== R3: a member's own password change ===== */

test("R3 passwordChange refuses, in order, each writing nothing but its count: MACHINE_CANNOT_SET_PASSWORD (C-96.45) for a machine credential, the operator's token or no stamp; NOT_SIGNED_IN (R39's row) for no live session; PASSWORD_TOO_SHORT under 12; CURRENT_PASSWORD_WRONG (C-96.46) for a wrong current password, the one counted", async () => {
  const w = await signedIn();
  w.sql.exec(`INSERT INTO sessions (token_sha, role, expires, created) VALUES (?, 'member:ann', ?, 'x')`, sha("stale"), Date.now() - 1);
  const before = w.snapshot();
  /* a caller with no member behind it, asked first: before its session, its password or anything else */
  for (const by of [null, undefined, "", "class:admin", "class:member", "class:ai", "token:ai", "token:member"]) {
    const r = by === undefined ? await w.c.passwordChange({ current: PASSWORD("ann"), password: NEW, session: w.s.ann1 })
      : await w.c.passwordChange({ current: PASSWORD("ann"), password: NEW, by, session: w.s.ann1 });
    assert.deepEqual(shape(r), row(SIGN_IN_CHECKS.MACHINE_CANNOT_SET_PASSWORD, "MACHINE_CANNOT_SET_PASSWORD"), String(by));
    if (!("detail" in r)) assert.fail(String(by));
    assert.match(r.detail, /Nothing was changed\.$/);
  }
  assert.equal(w.snapshot(), before, "a machine's refusal writes nothing");
  /* no live session: unknown, expired, ended, none: R39's one answer */
  w.c.signOut({ token: w.s.ann3 });
  const before2 = w.snapshot();
  const notSignedIn = w.c.signOut({ token: "never-issued" });
  for (const session of ["never-issued", "stale", w.s.ann3, "", null, undefined, sha(w.s.ann1)])
    assert.deepEqual(await w.c.passwordChange({ current: PASSWORD("ann"), password: NEW, by: "ann", session }), notSignedIn, String(session));
  assert.deepEqual(shape(notSignedIn), row(SIGN_IN_CHECKS.NOT_SIGNED_IN, "NOT_SIGNED_IN"));
  /* a new password under 12 characters, the current one right or wrong: not counted */
  for (const password of ["short", "x".repeat(11), "", null, 7, undefined])
    assert.deepEqual(await w.c.passwordChange({ current: "wrong-current-x", password, by: "ann", session: w.s.ann1 }),
      { ok: false, reason: "PASSWORD_TOO_SHORT", minimum: 12 }, String(password));
  assert.equal(w.snapshot(), before2, "nothing written, not even a count");
  /* the current password wrong: its row, counted toward the window and the tally, nothing else written */
  const untouched = uncounted(w);
  for (const current of ["wrong-current-x", "", null, PASSWORD("bob"), FOUNDER_PASSWORD]) {
    const r = await w.c.passwordChange({ current, password: NEW, by: "ann", session: w.s.ann1, source: `s-${current}` });
    assert.deepEqual(shape(r), row(SIGN_IN_CHECKS.CURRENT_PASSWORD_WRONG, "CURRENT_PASSWORD_WRONG"), String(current));
    assert.deepEqual(Object.keys(r).sort(), ["check", "code", "detail", "ok", "reason", "translation"]);
    if (!("detail" in r)) assert.fail(String(current));
    assert.match(r.detail, /Nothing was changed\.$/);
  }
  assert.equal(uncounted(w), untouched, "no password set, no session ended");
  assert.equal(counts(w, "signin"), 5, "each wrong current password counts as R44's `signin`");
  assert.equal(w.row(`SELECT SUM(count) AS n FROM signin_window WHERE kind='role'`)?.n, 5, "and toward the role's window");
  assert.equal((await w.c.login({ handle: "ann", password: PASSWORD("ann") })).ok, true, "the password unchanged");
  /* the rows: C-96's next free numbers, in R48's words */
  assert.deepEqual([SIGN_IN_CHECKS.MACHINE_CANNOT_SET_PASSWORD.check, SIGN_IN_CHECKS.CURRENT_PASSWORD_WRONG.check], ["C-96.45", "C-96.46"]);
  assert.match(SIGN_IN_CHECKS.MACHINE_CANNOT_SET_PASSWORD.translation, /Nothing was changed\./);
  /* (T49; N1075) CURRENT_PASSWORD_WRONG's words are words.json's `refusal.CURRENT_PASSWORD_WRONG`, read by key */
  assert.equal(SIGN_IN_CHECKS.CURRENT_PASSWORD_WRONG.translation, CREDENTIALS_WORDS["refusal.CURRENT_PASSWORD_WRONG"]);
});

test("R3 passwordChange on success: in one act the password is set and every other session of the session's role ends with its ask grants; the presenting session stays; another role's sessions and a standing question's grant stand; it answers {ok: true, role, ended} and never either password", async () => {
  const w = await signedIn();
  const r = await w.c.passwordChange({ current: PASSWORD("ann"), password: NEW, by: "ann", session: w.s.ann1, source: "home" });
  assert.deepEqual(r, { ok: true, role: "member:ann", ended: 2 }, "ann2 and ann3 ended");
  assert.equal(counts(w, "signin") + counts(w, "through") + counts(w, "rate"), 0, "a success is never counted");
  assert.equal(w.c.session(w.s.ann1)?.role, "member:ann", "the presenting session stays");
  assert.deepEqual([w.c.session(w.s.ann2), w.c.session(w.s.ann3)], [null, null]);
  assert.equal(reasonOf(await w.c.aiGrantHeld({ token: w.g.ann2 })), "GRANT_NOT_HELD", "an ended session's grant ends with it");
  assert.equal((await w.c.aiGrantHeld({ token: w.g.ann1 })).ok, true, "the presenting session's grant stands");
  assert.equal((await w.c.aiGrantHeld({ token: w.g.standing })).ok, true, "a standing question's grant is no session's");
  assert.deepEqual([w.c.session(w.s.bob)?.role, w.c.session(w.s.founder)?.role], ["member:bob", "admin"], "another role's stand");
  assert.equal((await w.c.login({ handle: "ann", password: PASSWORD("ann") })).ok, false, "the old password no longer signs in");
  assert.equal((await w.c.login({ handle: "ann", password: NEW })).ok, true, "the new one does");
  const cred = w.row(`SELECT salt, hash, iterations FROM credentials WHERE role='member:ann'`);
  if (!cred || typeof cred.hash !== "string") assert.fail("ann's credential row, with its hash");
  assert.match(cred.hash, /^[0-9a-f]{64}$/);
  assert.equal(cred.iterations, 100000, "set as setPassword sets it: a salted derivation");
  const dump = w.snapshot();
  for (const p of [NEW, PASSWORD("ann")]) assert.ok(!dump.includes(p) && !JSON.stringify(r).includes(p), p);
  /* the founder changes theirs as `admin`, with no other session */
  assert.deepEqual(await w.c.passwordChange({ current: FOUNDER_PASSWORD, password: "founder-new-pass-2", by: "admin", session: w.s.founder }),
    { ok: true, role: "admin", ended: 0 });
  assert.equal((await w.c.login({ handle: FOUNDER_HANDLE, password: "founder-new-pass-2" })).ok, true);
  /* `by` naming someone else changes nothing about whose password it is: the session's role is the role */
  const b = await w.c.passwordChange({ current: PASSWORD("bob"), password: "bob-new-passphrase", by: "ann", session: w.s.bob });
  assert.equal("role" in b ? b.role : undefined, "member:bob");
  assert.equal((await w.c.login({ handle: "ann", password: NEW })).ok, true, "ann's untouched");
});

test("R3 the route `setpassword`: `{current, password}` from the body; the role from the stamped session, `by`, `source` and `country` from the query; a role in the body is never read, so no op sets another's password", async () => {
  const w = await signedIn();
  const forged = await w.ops(`by=ann&session=${w.s.ann1}`, { handle: "bob", current: PASSWORD("ann"), password: NEW, by: "bob",
    session: w.s.bob }).setpassword();
  assert.deepEqual(forged, { ok: true, role: "member:ann", ended: 2 }, "the stamps, never the body's role, by or session");
  assert.equal((await w.c.login({ handle: "bob", password: PASSWORD("bob") })).ok, true, "bob's unchanged");
  assert.equal(reasonOf(await w.ops(`session=${w.s.bob}`, { current: PASSWORD("bob"), password: NEW, by: "bob" }).setpassword()),
    "MACHINE_CANNOT_SET_PASSWORD", "no stamped `by`: the body's is never read");
  assert.equal(reasonOf(await w.ops("by=bob", { current: PASSWORD("bob"), password: NEW, session: w.s.bob }).setpassword()),
    "NOT_SIGNED_IN", "no stamped session: the body's is never read");
  const wrong = await w.ops(`by=bob&session=${w.s.bob}&source=src-q&country=de`, { current: "nope-nope-nope", password: NEW,
    source: "src-body", country: "FR" }).setpassword();
  assert.equal(reasonOf(wrong), "CURRENT_PASSWORD_WRONG");
  assert.deepEqual(w.rows(`SELECT country FROM security_pending`).map((x) => x.country), ["DE"], "the query's country, never the body's");
});

/* ===== R38, R44: the change under the sign-in window and the tally ===== */

test("R38 R3 passwordChange is under the one sign-in window, its role the session's: refused sign-ins for the role pause it, and wrong current passwords pause a sign-in from the same source or for the same role; a pause is asked before the new password's length or the current one, counted as R44's `rate` and toward neither window", async () => {
  const w = await signedIn();
  await at(into(0.2), async () => {
    for (let i = 0; i < 10; i++) await w.c.login({ handle: "ann", password: "wrong-password-x", source: `s${i}` });
    const before = JSON.stringify(w.rows(`SELECT * FROM signin_window ORDER BY kind, key, win`));
    for (const a of [{ current: PASSWORD("ann"), password: NEW }, { current: PASSWORD("ann"), password: "short" }, { current: "x", password: NEW }]) {
      const p = await w.c.passwordChange({ current: a.current, password: a.password, by: "ann", session: w.s.ann1, source: "fresh" });
      assert.deepEqual(shape(p), row(SIGN_IN_CHECKS.SIGN_IN_PAUSED, "SIGN_IN_PAUSED"), JSON.stringify(a));
      assert.equal("stated" in p ? p.stated : undefined, SIGN_IN_STATED);
    }
    assert.equal(JSON.stringify(w.rows(`SELECT * FROM signin_window ORDER BY kind, key, win`)), before, "a pause counts toward neither window");
    assert.equal(counts(w, "rate"), 3, "each pause is R44's `rate`");
    assert.equal((await w.c.login({ handle: "ann", password: PASSWORD("ann"), source: "fresh" })).ok, false, "the password unchanged");
    /* bob's role is not paused: his change is judged */
    assert.equal((await w.c.passwordChange({ current: PASSWORD("bob"), password: NEW, by: "bob", session: w.s.bob, source: "fresh" })).ok, true);
  });
  /* wrong current passwords fill the source's bucket and the role's, as refused sign-ins do */
  const v = await signedIn();
  await at(into(0.3), async () => {
    for (let i = 0; i < 10; i++)
      assert.equal(reasonOf(await v.c.passwordChange({ current: "wrong-current-x", password: NEW, by: "bob", session: v.s.bob, source: "cafe" })),
        "CURRENT_PASSWORD_WRONG", String(i));
    assert.equal(reasonOf(await v.c.login({ handle: "ann", password: PASSWORD("ann"), source: "cafe" })), "SIGN_IN_PAUSED", "the source's bucket");
    assert.equal(reasonOf(await v.c.login({ handle: "bob", password: PASSWORD("bob"), source: "home" })), "SIGN_IN_PAUSED", "the role's bucket");
    assert.equal(reasonOf(await v.c.passwordChange({ current: PASSWORD("bob"), password: NEW, by: "bob", session: v.s.bob, source: "home" })),
      "SIGN_IN_PAUSED", "and the change itself");
    assert.equal((await v.c.login({ handle: "ann", password: PASSWORD("ann"), source: "home" })).ok, true, "another role, another source");
  });
});

test("R44 R3 a wrong current password is R44's `signin`, held without a place under DEC-166's rule (its country waits beside a keyed digest of the role); every other refusal of the change and its success count nothing", async () => {
  const w = await signedIn();
  const before = JSON.stringify(w.rows(`SELECT * FROM security_counts`));
  await w.c.passwordChange({ by: "class:ai", session: w.s.ann1, current: "x", password: NEW, country: "US" });
  await w.c.passwordChange({ by: "ann", session: "none", current: "x", password: NEW, country: "US" });
  await w.c.passwordChange({ by: "ann", session: w.s.ann1, current: "x", password: "short", country: "US" });
  await w.c.passwordChange({ by: "ann", session: w.s.ann1, current: PASSWORD("ann"), password: NEW, country: "US" });
  assert.equal(JSON.stringify(w.rows(`SELECT * FROM security_counts`)), before, "nothing counted");
  await w.c.passwordChange({ by: "ann", session: w.s.ann1, current: "wrong-current-x", password: NEW, country: "us" });
  assert.deepEqual(w.rows(`SELECT kind, country, count FROM security_counts`), [{ kind: "signin", country: "", count: 1 }], "held without a place");
  const waiting = w.rows(`SELECT country, role FROM security_pending`);
  assert.deepEqual(waiting.map((x) => x.country), ["US"]);
  const role = waiting[0]?.role;
  if (typeof role !== "string") assert.fail("a waiting row, its role a text");
  assert.match(role, /^[0-9a-f]{64}$/);
  assert.ok(!JSON.stringify(waiting).includes("ann"), "the role only as a keyed digest");
});

/* ===== R35: aiKeptAway, the one site of AI_KEPT_AWAY ===== */

test("R27 R32 R63 (T48) the keep-away refusal R27, R32 and R63 answer is exactly ai-accounts' one AI_KEPT_AWAY (its R7, C-29.31, its `where` in ai-accounts) with keep_away as its R21 answers it, null while the group does not keep its material away; asking it writes nothing and no route reaches it", async () => {
  const w = await signedIn();
  assert.equal(w.c.aiKeptAway(), null, "off by default");
  w.c.aiKeepAwaySet({ on: false, reason: "not now", by: "admin" });
  assert.equal(w.c.aiKeptAway(), null, "set off");
  const set = w.c.aiKeepAwaySet({ on: true, reason: "A confidentiality order.", by: "second" });
  const before = w.snapshot();
  const k = w.c.aiKeptAway();
  assert.ok(k !== null);
  assert.ok("set_at" in set);
  assert.deepEqual(shape(k), row(ACCOUNT_CHECKS.AI_KEPT_AWAY, "AI_KEPT_AWAY"));
  assert.deepEqual(Object.keys(k).sort(), ["check", "code", "detail", "keep_away", "ok", "reason", "translation"]);
  assert.deepEqual(k.keep_away, { reason: "A confidentiality order.", set_by: "second", set_at: set.set_at });
  const { on, uses, ...state } = w.c.aiKeepAwayState();
  assert.deepEqual([on, k.keep_away], [true, state]);
  assert.deepEqual(k, w.c.accounts.aiKeptAway(), "ai-accounts' own answer");
  assert.match(ACCOUNT_CHECKS.AI_KEPT_AWAY.where, /^src\/ai-accounts\/index\.mjs /);
  for (const r of [await w.c.accountFor({ member: "ann", act: { kind: "ask", member: "ann" } }),
                   await w.c.accountReferenceFor({ member: "ann", act: { kind: "run", member: "ann" } }),
                   await w.c.aiGrantMint({ member: "ann", by: "ann", session: w.s.ann1 }),
                   await w.c.aiGrantMintStanding({ member: "ann", question: "q" }),
                   w.c.aiRunCredentialMint({ member: "ann", run: "RUN-K", writes: ["airuntick"] })])
    assert.deepEqual(r, k, "the one refusal, through the one site");
  assert.equal(w.snapshot(), before, "it writes nothing");
  assert.ok(!Object.keys(w.ops()).some((op) => /keptaway/i.test(op)), "reached by no route (aikeepawaystate is R52's)");
  w.c.aiKeepAwaySet({ on: false, by: "admin" });
  assert.equal(w.c.aiKeptAway(), null, "turned off again");
});


/* ===== R53: the mint's digest, from the body only ===== */

test("R53 aiCredentialMint refuses a secretSha that is not 64 lowercase hexadecimal characters AI_CREDENTIAL_NO_SECRET (C-29.33), writing nothing; R12's refusals about the caller and the record come first", async () => {
  const w = await world().group("ann");
  const before = w.snapshot();
  for (const secretSha of [undefined, null, "", "A".repeat(64), "a".repeat(63), "a".repeat(65), "g".repeat(64), ` ${"a".repeat(64)}`,
                           7, ["a".repeat(64)], { s: "a".repeat(64) }]) {
    const r = w.c.aiCredentialMint({ who: "ann", tokenId: "t1", principalKind: "member", secretSha });
    assert.deepEqual(shape(r), row(AI_CREDENTIAL_CHECKS.AI_CREDENTIAL_NO_SECRET, "AI_CREDENTIAL_NO_SECRET"), JSON.stringify(secretSha)?.slice(0, 20));
    if (!("detail" in r)) assert.fail(JSON.stringify(secretSha));
    assert.match(r.detail, /Nothing was written\.$/);
  }
  assert.equal(w.snapshot(), before, "no refusal writes");
  assert.equal(reasonOf(w.c.aiCredentialMint({ who: "class:ai", tokenId: "t1", principalKind: "member" })), "AI_CREDENTIAL_MINT_NOT_A_MEMBER");
  assert.equal(reasonOf(w.c.aiCredentialMint({ who: "ann", tokenId: "t1", principalKind: "x" })), "AI_CREDENTIAL_PRINCIPAL_UNSTATED");
  assert.equal(reasonOf(w.c.aiCredentialMint({ who: "ann", tokenId: "t1", principalKind: "member", expiresInDays: 0 })), "AI_CREDENTIAL_BAD_EXPIRY");
  const ok = w.c.aiCredentialMint({ who: "ann", tokenId: "t1", principalKind: "member", secretSha: "0123456789abcdef".repeat(4) });
  assert.equal(ok.ok, true);
  assert.equal(w.c.aiCredentialLook({ secretSha: "0123456789abcdef".repeat(4) }).credential?.tokenId, "t1", "a lookup finds it");
});

test("R53 the ops map takes aicredentialmint's secretSha only from the body: a secretSha in the query is never read, so a mint with the digest only there is refused, and the body's wins over the query's", async () => {
  const w = await world().group("ann");
  const before = w.snapshot();
  const q = w.ops(`who=ann&secretSha=${"a".repeat(64)}&sha=${"a".repeat(64)}`, { tokenId: "t1", principalKind: "member" }).aicredentialmint();
  assert.deepEqual(shape(q), row(AI_CREDENTIAL_CHECKS.AI_CREDENTIAL_NO_SECRET, "AI_CREDENTIAL_NO_SECRET"));
  for (const body of [null, [], "x"])
    assert.equal(reasonOf(w.ops(`who=ann&secretSha=${"a".repeat(64)}&tokenId=t1&principalKind=member`, body).aicredentialmint()),
      "AI_CREDENTIAL_PRINCIPAL_UNSTATED", `no body (${JSON.stringify(body)}): nothing read from the query but the stamp`);
  assert.equal(w.snapshot(), before, "nothing written");
  const m = w.ops(`who=ann&secretSha=${"b".repeat(64)}`, { tokenId: "t1", principalKind: "member", secretSha: "c".repeat(64) }).aicredentialmint();
  assert.equal(m.ok, true);
  assert.equal(w.row(`SELECT secret_sha FROM ai_credentials`)?.secret_sha, "c".repeat(64));
  assert.equal(w.c.aiCredentialLook({ secretSha: "b".repeat(64) }).found, false, "the query's digest was never recorded");
  /* `who` stays the stamp's, after the body */
  assert.equal(reasonOf(w.ops("who=class:ai", { tokenId: "t2", principalKind: "member", who: "ann", secretSha: "d".repeat(64) }).aicredentialmint()),
    "AI_CREDENTIAL_MINT_NOT_A_MEMBER");
});
