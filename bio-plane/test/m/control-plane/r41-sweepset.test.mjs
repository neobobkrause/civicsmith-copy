/* control-plane R17, R29 (fix round 10; K5138, K5148; WALK-FINAL-04B R41, diag2-04 §3; link-sweep R13-R15): the walker's case through the real door. A project's owner defines a sweep from the
   watching screen (`sweepset`, the body that screen sends) and ratifies it (`sweepratify`): each is stamped `author` and `viewer` by the door from her session, so link-sweep's gate sees a named member, not
   "an automated credential". Before link-sweep's rows declared their stamps the door stamped nothing and every member was refused MACHINE_CANNOT_SET_SWEEP. Control: the same call under the
   administrator's binding credential is a machine and is refused at the door. Run against the Miniflare plane (the seam kit). */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { makeKit } from "./r8-kit.mjs";

const kit = makeKit({ tag: "r41sweep" });
after(() => kit.mf.dispose());
const R = kit.R;

/** A value the plane's door answered, read as a record by member (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} the plane's own JSON answer */ (v);
/** A list the plane's door answered (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {unknown[]}
 */
const listOf = (v) => /** @type {unknown[]} the plane's own JSON answer */ (v);
/** A member of an answer by its path, read as `v.a.b` reads it (a member of a missing value throws as it did).
 * @param {unknown} v
 * @param {...string} path
 * @returns {unknown}
 */
const at = (v, ...path) => path.reduce((o, k) => rec(o)[k], v);
/** A member of an answer read as `v?.k` reads it: undefined when the value is null or undefined.
 * @param {unknown} v
 * @param {string} k
 * @returns {unknown}
 */
const maybe = (v, k) => (v === null || v === undefined ? undefined : rec(v)[k]);

/** @param {unknown} project */
const SWEEP = (project) => ({ bundle: project, title: "Council agendas", sources: ["https://www.example.org/agendas"], seeds: ["https://www.example.org/agendas/index"],
                              match: { terms: ["contract"] }, cadence: "weekly", budget: { per_run: 5, backlog: 50 } });

test("R17, R29 (link-sweep R13, R15): the owner's `sweepset` through the door is admitted and stamped: a sweep is minted and listed unratified; the instance's binding credential is a machine, refused at the door (CLASS_FORBIDDEN: the row admits a member's or the founder's session only), so nothing is stamped for it", { timeout: 300000 }, async () => {
  const own = await kit.ownerOf("r41sweep-owner");
  const project = await kit.projectOf(own.auth, "Sweep walk, WALK-FINAL-04B R41");
  const set = await kit.post(own.auth, "sweepset", SWEEP(project));
  assert.equal(at(R(set.body), "ok"), true, kit.gateLine(set));
  const sweep = at(R(set.body), "sweep");
  assert.equal(typeof sweep, "string", "a minted sweep id: " + kit.gateLine(set));
  const listed = R(await kit.get(own.auth, { op: "sweeps" }));
  const row = listOf(at(listed, "sweeps") || []).find((s) => at(s, "sweep") === sweep);
  assert.ok(row, "the sweep is listed: " + JSON.stringify(listed).slice(0, 400));
  assert.equal(at(row, "ratified"), false);
  const refused = await kit.post({ authorization: `Bearer ${kit.ADM}` }, "sweepset", SWEEP(project));
  assert.equal(at(R(refused.body), "ok"), false, kit.gateLine(refused));
  assert.equal(at(refused.body, "reason") ?? at(R(refused.body), "reason"), "CLASS_FORBIDDEN", kit.gateLine(refused));
});

/* the screen's "Ratify this sweep" (watching.mjs `sendRatify`) for a sweep the same owner defined on her project (the screen's project choice sends the project's own bundle as `bundle`) */
test("R17, R29 (link-sweep R14): the project's owner's `sweepratify` through the door ratifies the sweep she defined on her project (RED BY NAME: link-sweep's owner test reads `bundleInfo(bundle).project`, which is null for the project's own bundle, so the owner is answered SWEEP_RATIFY_NOT_AN_OWNER 'this list belongs to no project': REPORTed to BOB, link-sweep R14)", { timeout: 300000 }, async () => {
  const own = await kit.ownerOf("r41sweep-owner-b");
  const project = await kit.projectOf(own.auth, "Sweep walk, ratify");
  const set = await kit.post(own.auth, "sweepset", SWEEP(project));
  const sweep = at(R(set.body), "sweep");
  const ratified = await kit.post(own.auth, "sweepratify", { sweep, ratified: true });
  assert.equal(at(R(ratified.body), "ok"), true, kit.gateLine(ratified));
  assert.equal(at(R(ratified.body), "ratified"), true, kit.gateLine(ratified));
  assert.equal(maybe(listOf((at(R(await kit.get(own.auth, { op: "sweeps" })), "sweeps")) || []).find((x) => at(x, "sweep") === sweep), "ratified"), true);
});
