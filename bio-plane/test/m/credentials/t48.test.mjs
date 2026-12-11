/* T48 (T48-11; N996, N1045; K3101, K3150): the reset link's member read from the query when the body names none
   (R71 (6)), the transitional delegates to `ai-accounts` (R72) and the `onAccountCleared` registration (R73). Each test
   drives the module at its interface. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, PASSWORD, sha } from "./fixture.mjs";

/* an answer's member, where the answer has it */
/** @param {object} r */
const memberOf = (r) => ("member" in r ? r.member : undefined);
/** @param {object} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** @param {object} r */
const codeOf = (r) => ("code" in r ? r.code : undefined);

test("R71 (6) passwordresetlink takes member from the body, or, when the body names none, from the query; by is the stamp, never the body's; control: neither names one, RESET_LINK_MEMBER_NOT_ACTIVE", async () => {
  const w = await world().group("ann", "bob");
  assert.equal(memberOf(w.ops("by=second&member=ann").passwordresetlink()), "ann", "no body: the query's");
  assert.equal(memberOf(w.ops("by=second&member=ann", {}).passwordresetlink()), "ann", "a body naming none: the query's");
  assert.equal(memberOf(w.ops("by=second&member=ann", { member: 7 }).passwordresetlink()), "ann", "a body member not a string names none");
  assert.equal(memberOf(w.ops("by=second&member=ann", { member: "bob" }).passwordresetlink()), "bob", "the body's wins");
  assert.equal(reasonOf(w.ops("by=ann&member=bob", { by: "second" }).passwordresetlink()), "NOT_AN_ADMIN", "by never from the body");
  assert.equal(reasonOf(w.ops("member=bob", { member: "bob", by: "second" }).passwordresetlink()), "NOT_AN_ADMIN", "nor from member");
  assert.equal(codeOf(w.ops("by=second").passwordresetlink()), "RESET_LINK_MEMBER_NOT_ACTIVE", "control: no member named");
});

/* ===== R72: the transitional delegates to ai-accounts ===== */

const A = await import("../../../src/ai-accounts/index.mjs");
const C = await import("../../../src/credentials/index.mjs");
const CHECKS = await import("../../../src/credentials/checks.mjs");

/* Every service of ai-accounts' R1–R23: the public methods of its class, less the seams credentials itself calls (its
   R24–R26) and the lifecycle (`start`, `migrate`, `declareTables`). */
const SEAMS = ["sealText", "unsealText", "accountActBar", "accountServing", "servingAccountOf", "notYourAccount", "noAccount",
  "accountMemberNotActive", "onAccountCleared"];
/** @type {readonly string[]} the delegates' names, each a string */
const MOVED_NAMES = C.MOVED_TO_AI_ACCOUNTS;
const MOVED = Object.getOwnPropertyNames(A.AiAccounts.prototype)
  .filter((n) => n !== "constructor" && !["start", "migrate", "declareTables"].includes(n) && !SEAMS.includes(n)).sort();

test("R72 one delegate per moved service: every service of ai-accounts' R1–R23 is answered by credentials, passing its arguments unchanged and answering ai-accounts' own answer, the same object (a promise included); control: a seam or a lifecycle call is not delegated", async () => {
  assert.equal(MOVED.length, 36);
  assert.deepEqual([...C.MOVED_TO_AI_ACCOUNTS].sort(), MOVED, "the delegates are exactly ai-accounts' moved services");
  assert.ok(Object.isFrozen(C.MOVED_TO_AI_ACCOUNTS));
  const w = await world().group("ann");
  for (const name of MOVED) {
    /** @type {unknown[][]} */
    const seen = [];
    const answer = { sentinel: name };
    const real = w.c.accounts[name];
    w.c.accounts[name] = /** @param {...unknown} a */ (...a) => { seen.push(a); return answer; };
    try {
      const args = [{ member: "ann", by: "ann", n: name }, "second", 3];
      assert.equal(w.c[name](...args), answer, `${name}: ai-accounts' own answer`);
      assert.equal(seen.length, 1, `${name}: asked once`);
      assert.deepEqual(seen[0], args, `${name}: its arguments unchanged`);
      assert.equal(seen[0]?.[0], args[0], `${name}: the same object`);
    } finally { w.c.accounts[name] = real; }
  }
  for (const name of [...SEAMS, "start", "migrate"])
    assert.ok(!MOVED_NAMES.includes(name), `${name} is not a delegate`);
  /* real calls: each answers as ai-accounts answers, byte for byte */
  await w.c.accountReferenceSet({ member: "ann", kind: "apikey", secret: "sk-r72", by: "ann" });
  /* each name with the argument it is asked with (none for the two that take none) */
  assert.deepEqual(await w.c.accountReferenceState({ member: "ann", viewer: "member:ann" }),
    await w.c.accounts.accountReferenceState({ member: "ann", viewer: "member:ann" }), "accountReferenceState");
  assert.deepEqual(await w.c.aiKeepAwayState(), await w.c.accounts.aiKeepAwayState(), "aiKeepAwayState");
  assert.deepEqual(await w.c.groupKeySwitches(), await w.c.accounts.groupKeySwitches(), "groupKeySwitches");
  assert.deepEqual(await w.c.accountUsesOf({ owner: "member:ann" }), await w.c.accounts.accountUsesOf({ owner: "member:ann" }),
    "accountUsesOf");
  assert.deepEqual(await w.c.aiKeptAway({}), await w.c.accounts.aiKeptAway({}), "aiKeptAway");
  assert.deepEqual(await w.c.groupKeyState({ viewer: "member:second" }), await w.c.accounts.groupKeyState({ viewer: "member:second" }),
    "groupKeyState");
  assert.deepEqual(await w.c.projectsKeptAway({ use: "ask" }), await w.c.accounts.projectsKeptAway({ use: "ask" }), "projectsKeptAway");
  assert.deepEqual(await w.c.accountFor({ member: "ann", act: { kind: "ask", member: "ann" } }),
    await w.c.accounts.accountFor({ member: "ann", act: { kind: "ask", member: "ann" } }));
});

test("R72 USE_KINDS and a frozen ACCOUNT_CHECKS view are re-exported from index.mjs only: the view is ai-accounts' AI_ACCOUNT_CHECKS with this module's own C-29 rows, each row the holder's own object; checks.mjs holds only its own; control: no other moved constant is answered", () => {
  assert.equal(C.USE_KINDS, A.USE_KINDS, "ai-accounts' own, the same frozen list");
  const own = CHECKS.ACCOUNT_CHECKS;
  assert.ok(Object.isFrozen(C.ACCOUNT_CHECKS));
  assert.deepEqual(Object.keys(C.ACCOUNT_CHECKS).sort(), [...Object.keys(A.AI_ACCOUNT_CHECKS), ...Object.keys(own)].sort());
  const view = new Map(Object.entries(C.ACCOUNT_CHECKS));
  for (const [code, r] of Object.entries(A.AI_ACCOUNT_CHECKS)) assert.equal(view.get(code), r, code);
  for (const [code, r] of Object.entries(own)) assert.equal(view.get(code), r, code);
  assert.ok(Object.keys(own).every((k) => !(k in A.AI_ACCOUNT_CHECKS)), "no code in both");
  assert.notEqual(CHECKS.ACCOUNT_CHECKS, C.ACCOUNT_CHECKS, "checks.mjs answers its own rows, never the view");
  assert.ok(!("NOT_YOUR_ACCOUNT" in CHECKS.ACCOUNT_CHECKS) && "NOT_YOUR_ACCOUNT" in C.ACCOUNT_CHECKS);
  for (const k of ["ACCOUNT_KINDS", "ACCOUNT_SWITCHES", "EXPLORE_VALUES", "USE_SWITCHES", "KEEP_AWAY_REASON", "SIGNIN_TOKEN_LENGTH",
                   "AI_WORDS", "CREDENTIALS_PROJECT_TABLES", "CREDENTIALS_HISTORY_TABLE"])
    assert.ok(!(k in C) && !(k in CHECKS), `${k} is not answered here`);
});

test("R72 credentialsOps answers the 24 moved op names through the delegates, each as ai-accounts' own route map answers it, its own ops after them and none sharing a name; control: an own op is credentials'", async () => {
  const w = await world().group("ann");
  /** @param {string} q */
  const url = (q) => new URL(`http://x/?${q}`);
  const movedOps = Object.keys(A.aiAccountsOps(w.c.accounts, url(""), null, {}));
  assert.equal(movedOps.length, 24);
  const ops = Object.keys(w.ops());
  for (const op of movedOps) assert.ok(ops.includes(op), op);
  assert.equal(ops.length, 53, "the 24 moved and the 29 own (R83 adds signerknown)");
  /* each moved op calls the delegate, which answers ai-accounts' own: a sentinel through both maps, the same arguments */
  for (const op of movedOps) {
    /** @type {Array<[string, unknown[]]>} */
    const calls = [];
    /** @type {Map<string, unknown>} each service as it was, put back after */
    const saved = new Map();
    for (const name of MOVED_NAMES) {
      saved.set(name, w.c.accounts[name]);
      w.c.accounts[name] = /** @param {...unknown} a */ (...a) => { calls.push([name, a]); return { sentinel: op }; };
    }
    try {
      const q = "by=ann&viewer=member:ann&member=ann&owner=member:ann&project=P&limit=5";
      const body = { member: "ann", secret: "sk-x", on: true, project: "P" };
      const viaCred = w.ops(q, body)[op]();
      const viaThem = A.aiAccountsOps(w.c.accounts, url(q), body, {})[op]();
      assert.deepEqual(viaCred, { sentinel: op }, op);
      assert.deepEqual(viaThem, viaCred, op);
      assert.equal(calls.length, 2, op);
      assert.deepEqual(calls[0], calls[1], `${op}: the same service, the same arguments`);
    } finally { for (const [name, real] of saved) w.c.accounts[name] = real; }
  }
  /* control: an own op of credentials' is answered by its own code */
  assert.equal(memberOf(w.ops("by=second&member=ann").passwordresetlink()), "ann");
});

test("R72 credentialsOf makes ai-accounts on the same storage with the seal secret it is given, and migrate runs ai-accounts' migrate first; control: a world with no seal secret seals nothing", async () => {
  const w = world();
  assert.equal(w.c.accounts, A.aiAccountsOf(w.ctx), "the storage's one ai-accounts");
  assert.equal(w.c.accounts.membership, w.m, "over the same membership");
  assert.equal((await w.c.accounts.sealText({ owner: "group:x", kind: "key", text: "t" })).ok, true, "the seal secret was passed");
  const bare = world({ sealSecret: null });
  const bareSeal = await bare.c.accounts.sealText({ owner: "group:x", kind: "key", text: "t" });
  assert.ok(bareSeal.ok === false);
  assert.equal(bareSeal.code, "ACCOUNT_SEAL_UNAVAILABLE");
  /* ai-accounts' tables exist and are declared after credentials' migrate; its migrate ran first */
  /** @type {string[]} */
  const order = [];
  const real = w.c.accounts.migrate.bind(w.c.accounts);
  const own = w.c.declareTables.bind(w.c);
  w.c.accounts.migrate = () => { order.push("ai-accounts"); return real(); };
  w.c.declareTables = () => { order.push("credentials"); return own(); };
  w.c.migrate();
  assert.deepEqual(order, ["ai-accounts", "credentials"]);
  for (const t of ["account_references", "group_key", "subscription_connections", "project_accounts", "account_changes"])
    assert.ok(w.row(`SELECT name FROM sqlite_master WHERE type='table' AND name=?`, t), t);
});

/* ===== R73: the onAccountCleared registration ===== */

test("R73 at start credentials registers once with ai-accounts.onAccountCleared; a second start is refused LISTENER_DECLARED and changes nothing", async () => {
  const w = world();
  const again = w.c.start();
  assert.deepEqual([again.cleared.ok, "reason" in again.cleared ? again.cleared.reason : undefined, again.cleared.module], [false, "LISTENER_DECLARED", "credentials"]);
});

test("R73 a sign-in cleared by her disconnection revokes the member's live run credentials, inside the act, and no one else's; control: another member's run credential and her own R12 credential stay live", async () => {
  const w = await world().group("ann", "bob");
  await w.signin("ann");
  const a = w.c.aiRunCredentialMint({ member: "ann", run: "RUN-A", writes: ["airuntick"] });
  const b = w.c.aiRunCredentialMint({ member: "bob", run: "RUN-B", writes: ["airuntick"] });
  assert.ok(a !== null && "token" in a);
  assert.ok(b !== null && "token" in b);
  const own = w.c.aiCredentialMint({ who: "ann", tokenId: "ann-own", secretSha: "c".repeat(64), principalKind: "member" });
  assert.equal(own.ok, true);
  /** @param {string} t */
  const look = (t) => w.c.aiCredentialLook({ secretSha: sha(t) }).credential;
  assert.equal(look(a.token)?.revoked, false);
  const disconnected = w.c.subscriptionDisconnect({ member: "ann", by: "ann" });
  assert.ok("disconnected" in disconnected);
  assert.equal(disconnected.disconnected, true);
  assert.deepEqual([look(a.token)?.revoked, look(a.token)?.revokedBy], [true, "ann"], "revoked in the act, by its actor");
  assert.equal(look(b.token)?.revoked, false, "control: bob's");
  assert.equal(w.c.aiCredentialLook({ secretSha: "c".repeat(64) }).credential?.revoked, false, "control: her R12 credential");
});

test("R73 a reference removed ends her standing grants, and a sign-in cleared while no reference is held ends them too; control: a sign-in cleared while her reference is held leaves her standing grant, and her ask grant is never ended by it", async () => {
  const w = await world().group("ann", "bob");
  /** @param {unknown} t */
  const held = async (t) => (await w.c.aiGrantHeld({ token: t })).ok === true;
  /* a reference removed */
  await w.c.accountReferenceSet({ member: "ann", kind: "apikey", secret: "sk-ann", by: "ann" });
  w.c.accountUsesSet({ owner: "member:ann", switch: "standing", on: true, by: "ann" });
  const signedIn = await w.c.login({ handle: "ann", password: PASSWORD("ann") });
  const s = "token" in signedIn ? signedIn.token : undefined;
  const ask = await w.c.aiGrantMint({ member: "ann", by: "ann", session: s });
  const g1 = await w.c.aiGrantMintStanding({ member: "ann", question: "q" });
  assert.ok("token" in ask);
  assert.ok("token" in g1);
  assert.equal(await held(g1.token), true);
  /* control: her sign-in cleared while the reference is held leaves the standing grant */
  await w.signin("ann");
  const disconnected = w.c.subscriptionDisconnect({ member: "ann", by: "ann" });
  assert.ok("disconnected" in disconnected);
  assert.equal(disconnected.disconnected, true);
  assert.equal(await held(g1.token), true, "reference_held: the grant stands");
  w.c.accountReferenceRemove({ member: "ann", by: "ann" });
  assert.equal(await held(g1.token), false, "the reference removed ends it");
  assert.equal(await held(ask.token), true, "control: an ask's grant is not a standing one");
  /* a sign-in cleared while no reference is held */
  await w.signin("bob");
  w.c.accountUsesSet({ owner: "member:bob", switch: "standing", on: true, by: "bob" });
  const g2 = await w.c.aiGrantMintStanding({ member: "bob", question: "q" });
  assert.ok("token" in g2);
  assert.equal(await held(g2.token), true);
  w.c.subscriptionDisconnect({ member: "bob", by: "bob" });
  assert.equal(await held(g2.token), false, "her sign-in served it: ended");
});

test("R73 the notice is told inside ai-accounts' act, credentials' listener first, and a later listener that throws leaves the act and credentials' work standing; control: a reference removed revokes no run credential", async () => {
  const w = await world().group("ann");
  await w.c.accountReferenceSet({ member: "ann", kind: "apikey", secret: "sk-ann", by: "ann" });
  w.c.accountUsesSet({ owner: "member:ann", switch: "standing", on: true, by: "ann" });
  const g = await w.c.aiGrantMintStanding({ member: "ann", question: "q" });
  const run = w.c.aiRunCredentialMint({ member: "ann", run: "RUN-X", writes: ["airuntick"] });
  assert.ok("token" in g);
  assert.ok(run !== null && "token" in run);
  /* a second module's listener, registered after credentials', that throws */
  /** @type {Array<{member?: unknown, account?: unknown, reference_held?: unknown}>} */
  const notices = [];
  w.c.accounts.onAccountCleared("zz-probe", /** @param {{member?: unknown, account?: unknown, reference_held?: unknown}} n */ (n) => { notices.push(n); throw new Error("a listener that throws"); });
  assert.equal(w.c.accountReferenceRemove({ member: "ann", by: "ann" }).ok, true, "the act stands");
  assert.deepEqual(notices.map((n) => [n.member, n.account, n.reference_held]), [["ann", "reference", false]]);
  assert.equal((await w.c.aiGrantHeld({ token: g.token })).ok, false, "credentials' listener ran before the throwing one");
  assert.equal(w.c.aiCredentialLook({ secretSha: sha(run.token) }).credential?.revoked, false, "a reference removed revokes no run credential");
});
