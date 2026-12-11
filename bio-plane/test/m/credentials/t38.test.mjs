/* T38 (T38-5; N785, K2200), at the interface: the ask grant mints for a member her own sign-in serves (R27), and (T41;
   N796, Bob K2425) her standing questions are governed by her sign-in's own `standing` switch, off by default (R32).
   (T48; K3101) The sign-in, its switches and the cascade are `ai-accounts`' (its R7, R14, R18, R19), reached here through
   R72's delegates; its T38 tests moved there with them. The grant ends when she disconnects through R73. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, PASSWORD } from "./fixture.mjs";
import { ACCOUNT_CHECKS } from "../../../src/credentials/index.mjs";

/* An answer's refusal members, each read as a plain read reads it: absent, undefined. */
/** @param {object} r an answer */
const shape = (r) => ({ ok: "ok" in r ? r.ok : undefined, reason: "reason" in r ? r.reason : undefined,
  code: "code" in r ? r.code : undefined, check: "check" in r ? r.check : undefined,
  translation: "translation" in r ? r.translation : undefined });
/** @param {"NOT_YOUR_ACCOUNT" | "STANDING_SWITCH_OFF" | "NO_ACCOUNT"} code */
const refusal = (code) => ({ ok: false, reason: code, code, check: ACCOUNT_CHECKS[code].check, translation: ACCOUNT_CHECKS[code].translation });
/* The token of an answer the test expects to carry one: a refusal fails the test here. */
/** @param {object} r an answer @returns {string} */
const tokenOf = (r) => ("token" in r && typeof r.token === "string" ? r.token : assert.fail("the answer carries no token"));

test("R27 R32 R73 a member served by their own sign-in is granted an ask (no notice asked, the group key on or off); refused NO_ACCOUNT once disconnected with no other account; (T41; N796) their standing questions governed by their sign-in's own standing switch, off by default, and its grant ended when the sign-in is disconnected", async () => {
  const w = await world().group("ann", "bob");
  await w.signin("ann");
  const s = tokenOf(await w.c.login({ handle: "ann", password: PASSWORD("ann") }));
  const mint = () => w.c.aiGrantMint({ member: "ann", by: "ann", session: s });
  const g = await mint();
  assert.deepEqual(Object.keys(g).sort(), ["expires", "ok", "token"]);
  assert.ok(g.ok === true);
  const admitted = await w.c.aiGrantAdmit({ token: g.token, op: "search" });
  assert.equal("viewer" in admitted ? admitted.viewer : undefined, "member:ann");
  await w.c.groupKeySet({ key: "sk-group", by: "admin" });
  w.c.groupKeySwitch({ on: true, by: "admin" });
  w.c.accountUsesSet({ owner: "group", switch: "standing", on: true, by: "admin" });
  assert.equal((await mint()).ok, true, "the group key's notice is not asked: the sign-in serves her");
  /* R22's refusals still come first */
  assert.deepEqual(shape(await w.c.aiGrantMint({ member: "ann", by: "bob", session: s })), refusal("NOT_YOUR_ACCOUNT"));
  /* R32 (T41; N796): her sign-in's own standing switch governs, off by default (the group key's on does not) */
  const before = w.snapshot();
  const st = await w.c.aiGrantMintStanding({ member: "ann", question: "what is new?" });
  assert.ok(st.ok === false && "member" in st);
  assert.deepEqual([shape(st), st.member], [refusal("STANDING_SWITCH_OFF"), "ann"]);
  assert.match(st.detail, /member's own sign-in/);
  assert.equal(w.snapshot(), before, "nothing minted or written");
  assert.equal(w.c.accountUsesSet({ owner: "member:ann", switch: "standing", on: true, by: "ann" }).ok, true, "on her sign-in");
  const sg = await w.c.aiGrantMintStanding({ member: "ann", question: "what is new?" });
  assert.ok(sg.ok === true, "a sign-in is never refused for being one");
  const held = await w.c.aiGrantHeld({ token: sg.token });
  assert.equal("member" in held ? held.member : undefined, "ann");
  /* disconnected, the group key off: no account, no grant */
  w.c.subscriptionDisconnect({ member: "ann", by: "ann" });
  const ended = await w.c.aiGrantHeld({ token: sg.token });
  assert.equal("reason" in ended ? ended.reason : undefined, "GRANT_NOT_HELD", "R32: ended when she disconnects");
  w.c.groupKeySwitch({ on: false, by: "admin" });
  assert.deepEqual(shape(await mint()), refusal("NO_ACCOUNT"));
  assert.match(ACCOUNT_CHECKS.NO_ACCOUNT.translation, /Claude subscription/);
  const none = await mint();
  assert.ok(none.ok === false);
  assert.match(none.detail, /not connected through their subscription/);
});
