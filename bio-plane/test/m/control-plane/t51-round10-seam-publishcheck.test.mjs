/* control-plane R17, R29 (fix round 10; K5157; WALK-FINAL-11 L266, diag2-11 §1, case-check R1): the walker's case through the real door. The project's owner prepares a case edition with the
   ceremony's `publish`, then asks `publishcheck` for the same case: the check is held. Before the fix the door stamped `publishcheck`'s `author` with the positional identity
   (`member:<id>`), the form the declaration lists, where `op=publish` and `publishpreflight` stamp the bare member id case-authoring asks `isProjectOwner` of: the owner was
   refused NOT_THE_PROJECT_OWNER by her own check. Run against the Miniflare plane (the seam kit), the stamp the one the door makes. */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { PARTS } from "../../../src/screens-publish/parts.mjs";
import { makeKit, BIAS } from "./r8-kit.mjs";

/** A value the plane's door answered, read as a record by member (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} the plane's own JSON answer */ (v);
/** A member of an answer by its path, read as `v.a.b` reads it (a member of a missing value throws as it did).
 * @param {unknown} v
 * @param {...string} path
 * @returns {unknown}
 */
const at = (v, ...path) => path.reduce((o, k) => rec(o)[k], v);
/** A member read as `v?.k` reads it: undefined when the value is missing.
 * @param {unknown} v
 * @param {string} k
 * @returns {unknown}
 */
const maybe = (v, k) => (v === null || v === undefined ? undefined : rec(v)[k]);

const kit = makeKit({ tag: "r10pubchk" });
after(() => kit.mf.dispose());
const R = kit.R;

test("R17, R29 (case-check R1): the project's owner asks `publishcheck` for the case she prepared and is not refused NOT_THE_PROJECT_OWNER: the check is held (control: the same call by a member who owns no project is refused as the pre-flight refuses her)", { timeout: 900000 }, async () => {
  const e = await kit.preparedEdition("r10pubchk-owner", "r10pubchk", { vouch: true, prepare: false });
  /* her signing key, registered as the ceremony's Sign step asks (otherwise the check is held false for NO_ATTESTING_KEY, a blocker the owner test comes before) */
  const key = await kit.newKey();
  const reg = R(await e.cs.call("signerregisterown", { body: { keyB64: key.keyB64 } }));
  assert.equal(at(reg, "ok"), true, JSON.stringify(reg).slice(0, 300));
  const copy = R(await e.cs.call("reviewcopy", { query: { draft: e.draft } }));
  /** @type {{draft: unknown, project: unknown}} what screens-publish's `caseArgs` answers: the draft and its project */
  const args = PARTS.caseArgs(copy, e.draft);
  const body = { draft: args.draft, project: args.project, biasAcknowledgement: BIAS, tieAttested: true };
  const pre = await kit.post(e.auth, "publishpreflight", body);
  const check = await kit.post(e.auth, "publishcheck", body);
  assert.notEqual(at(R(check.body), "reason"), "NOT_THE_PROJECT_OWNER", kit.gateLine(check));
  assert.equal(at(R(check.body), "reason"), at(R(pre.body), "reason"), `the check refuses or admits as the pre-flight does: ${kit.gateLine(check)} / ${kit.gateLine(pre)}`);
  assert.equal(at(R(check.body), "ok"), true, kit.gateLine(check));
  assert.equal(at(R(check.body), "held"), true, kit.gateLine(check));
  /* control: a member who owns no project of this case is refused by the owner test, the pre-flight's answer */
  const other = await kit.person("r10pubchk-other", "member", ["contribute", "publish"]);
  const refused = await kit.post(other, "publishcheck", body);
  const refusedPre = await kit.post(other, "publishpreflight", body);
  assert.equal(at(R(refused.body), "held"), false, kit.gateLine(refused));
  assert.equal(at(R(refused.body), "reason"), maybe(at(R(refusedPre.body), "first"), "reason"), `the member who sees no such project is refused as the pre-flight refuses her: ${kit.gateLine(refused)} / ${kit.gateLine(refusedPre)}`);
});
