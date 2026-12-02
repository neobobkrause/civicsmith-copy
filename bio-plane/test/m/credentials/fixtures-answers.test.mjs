/* credentials R9 (T51 fix round 10; K4990, K4993, K4995): each answer this module publishes in fixtures.mjs is asserted to be
   the real answer of its code, over the world the fixture builds on each call. A user's test takes these values, so each
   is held here against the module's own registration and refusal. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { signerregisterown, signerregisterownHeld, signout, SIGNER_KEY } from "./fixtures.mjs";
import { sha } from "./fixture.mjs";

test("R9: the published signerregisterown answer is a member's own key, registered active and self-origin, in the world it wrote", async () => {
  const { w, answer } = await signerregisterown();
  assert.equal(answer.ok, true);
  assert.equal("keyB64" in answer ? answer.keyB64 : undefined, SIGNER_KEY);
  assert.equal("memberId" in answer ? answer.memberId : undefined, "ann");
  assert.equal("status" in answer ? answer.status : undefined, "active");
  assert.equal("origin" in answer ? answer.origin : undefined, "self");
  assert.equal("existed" in answer ? answer.existed : undefined, false);
  assert.deepEqual({ ...w.row("SELECT member_id, status, origin FROM signers WHERE key_b64=?", SIGNER_KEY) },
    { member_id: "ann", status: "active", origin: "self" });
});

test("R9: the published signerregisterownHeld answer refuses a key another member holds, and writes nothing for ann", async () => {
  const { w, first, answer } = await signerregisterownHeld();
  assert.equal(first.ok, true);
  assert.equal(answer.ok, false);
  assert.equal(answer.reason, "SIGNER_KEY_HELD_BY_ANOTHER");
  assert.equal(w.row("SELECT member_id FROM signers WHERE key_b64=?", SIGNER_KEY)?.member_id, "bob");
});

test("R39: the published signout answer ends the live session it names, and the store no longer holds that session", async () => {
  const { w, token, answer } = await signout();
  assert.deepEqual(answer, { ok: true, ended: 1 });
  assert.equal(w.row("SELECT token_sha FROM sessions WHERE token_sha=?", sha(token)), null);
});
