/* T40 (T40-3; N812, D34, D38, K2352), at the interface: the ask grant takes `project` and asks the cascade for
   `{kind: "ask", member, project}` (R27). (T48; K3101) A project's account, the switches, the cascade and the notices are
   `ai-accounts`' (its R10–R14, R22), reached here through R72's delegates; the T40 tests of those moved there. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, PASSWORD } from "./fixture.mjs";
import { ACCOUNT_CHECKS } from "../../../src/credentials/index.mjs";
import { noSuchProject, projectViewer } from "../../../src/membership/index.mjs";

/* An answer's refusal members, each read as a plain read reads it: absent, undefined. */
/** @param {object} r an answer */
const shape = (r) => ({ ok: "ok" in r ? r.ok : undefined, reason: "reason" in r ? r.reason : undefined,
  code: "code" in r ? r.code : undefined, check: "check" in r ? r.check : undefined,
  translation: "translation" in r ? r.translation : undefined });
/** @param {"PROJECT_KEY_NOTICE_DUE" | "AI_USE_SWITCHED_OFF"} code */
const refusal = (code) => ({ ok: false, reason: code, code, check: ACCOUNT_CHECKS[code].check, translation: ACCOUNT_CHECKS[code].translation });
/* The token of an answer the test expects to carry one: a refusal fails the test here. */
/** @param {object} r an answer @returns {string} */
const tokenOf = (r) => ("token" in r && typeof r.token === "string" ? r.token : assert.fail("the answer carries no token"));
const KEY = "sk-ant-api03-PROJECT-SENTINEL-40a1";

/* ann owns P (hidden) with bob joined; cy owns S alone (hidden), connected through her subscription; dee owns D
   (discoverable) alone; eve is an active member in nothing; second an administrator; the founder claimed. */
/** @param {{sealSecret?: string | null, now?: (() => number) | null}} [opts] the world's options */
async function projectWorld(opts) {
  const w = await world(opts).group("ann", "bob", "cy", "dee", "eve");
  w.project("P", "ann");
  assert.equal(w.join("P", "ann", "bob").ok, true);
  w.project("S", "cy");
  w.project("D", "dee", "discoverable");
  await w.signin("cy");
  return w;
}


/* ===== R54: a project's AI account ===== */

/* ===== R56: the cascade, and the account used ===== */

test("R27 aiGrantMint takes `project`, asking R56 for {kind: ask, member, project}: refused PROJECT_KEY_NOTICE_DUE as GROUP_KEY_NOTICE_DUE is, and every refusal of the cascade; minted once the project's account serves", async () => {
  const w = await projectWorld();
  const s = tokenOf(await w.c.login({ handle: "bob", password: PASSWORD("bob") }));
  /** @param {string} [project] */
  const mint = (project) => w.c.aiGrantMint({ member: "bob", by: "bob", session: s, project: project ?? null });   /* none: the mint's own default */
  const none = await mint();
  assert.ok(none.ok === false);
  assert.equal(none.reason, "NO_ACCOUNT");
  await w.c.projectKeySet({ project: "P", key: KEY, by: "ann" });
  w.c.projectAccountSwitch({ project: "P", on: true, by: "ann" });
  const before = w.snapshot();
  assert.deepEqual(shape(await mint("P")), refusal("PROJECT_KEY_NOTICE_DUE"));
  assert.deepEqual(await mint("S"), noSuchProject("S"));
  const noneStill = await mint();
  assert.ok(noneStill.ok === false, "without the project, nothing serves bob");
  assert.equal(noneStill.reason, "NO_ACCOUNT", "without the project, nothing serves bob");
  w.c.accountUsesSet({ owner: "project:P", switch: "ask", on: false, by: "ann" });
  w.c.projectKeyNoticeSeen({ member: "bob", project: "P", by: "bob" });
  assert.deepEqual(shape(await mint("P")), refusal("AI_USE_SWITCHED_OFF"));
  w.c.accountUsesSet({ owner: "project:P", switch: "ask", on: true, by: "ann" });
  const g = await mint("P");
  assert.ok(g.ok === true);
  const admitted = await w.c.aiGrantAdmit({ token: g.token, op: "search" });
  assert.equal("viewer" in admitted ? admitted.viewer : undefined, projectViewer("member:bob", "P"),
    "(T50; R79) a grant minted in a project makes that project's viewer");
  assert.notEqual(before, w.snapshot());
  /* the route carries the project */
  assert.equal((await w.ops(`member=bob&by=bob&session=${s}`, { project: "P" }).aigrantmint()).ok, true);
  const noSuch = await w.ops(`member=bob&by=bob&session=${s}&project=S`).aigrantmint();
  assert.ok(noSuch.ok === false);
  assert.equal(noSuch.reason, "NO_SUCH_PROJECT");
});

/* ===== R57: material limits ===== */

/* ===== R59: suspended sign-in accounts ===== */

/* ===== R32 with R55 (K2376 (3)): T40's hold on a sign-in's standing questions is lifted at T41 (N796, K2425);
   `t41.test.mjs` tests R32 as it now stands. ===== */

/* ===== R30: the project tables ===== */

/* ===== the routes ===== */
