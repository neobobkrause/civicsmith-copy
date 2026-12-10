/* plan-work's ops (R1 `op=matteroutcomeset`, R11 `op=itemtakeup`, and the reads): the control plane's stamps govern,
   read from the query and set after the body, so a caller's own copy never wins. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { planWorkOps } from "../../../src/plan-work/index.mjs";
/** @import { PlanWorkOps } from "../../../src/plan-work/index.mjs" */

/** The op named, run on the ops as the door builds them. @param {PlanWorkOps} ops @param {string} name @returns {unknown} */
const run = (ops, name) => {
  switch (name) {
    case "matteroutcomeset": return ops.matteroutcomeset();
    case "itemtakeup": return ops.itemtakeup();
    case "matters": return ops.matters();
    case "plantimeline": return ops.plantimeline();
    case "planreviewopen": return ops.planreviewopen();
    case "planreviews": return ops.planreviews();
    case "prepitems": return ops.prepitems();
    case "plancomments": return ops.plancomments();
    case "whereitstands": return ops.whereitstands();
    case "statusreportdraft": return ops.statusreportdraft();
    case "statusreportassist": return ops.statusreportassist();
    case "statusreports": return ops.statusreports();
    default: return assert.fail(`no op ${name} in this module's ops`);
  }
};
/** What an op's answer says: whether it is ok, its author, its code and its reason; none of a value that is no object.
 *  @param {unknown} v */
const said = (v) => {
  if (v === null || typeof v !== "object") return { ok: undefined, author: undefined, code: undefined, reason: undefined };
  return { ok: "ok" in v ? v.ok : undefined, author: "author" in v ? v.author : undefined,
    code: "code" in v ? v.code : undefined, reason: "reason" in v ? v.reason : undefined };
};
/** A refusal's code (its reason where it carries none), as the fixture's `code` reads it. @param {unknown} v */
const code = (v) => said(v).code ?? said(v).reason;

/** The op named, asked of plan-work's ops over the world `w` (its kind left unstated, as the fixture hands it back).
 *  @param {string} name @param {{readonly [stamp: string]: string}} query @param {unknown} [body] */
const op = (w, name, query, body = {}) => {
  const url = new URL(`https://x/?op=${name}&${new URLSearchParams(query)}`);
  return run(planWorkOps(w.pw, url, body), name);
};

test("R1 R11: op=matteroutcomeset and op=itemtakeup act as the stamped author; a body's author never wins", () => {
  const w = world();
  const s = w.started({ subjects: [w.S1] });
  const r = op(w, "matteroutcomeset", { plan: w.PL, author: V("bob"), viewer: V("bob") }, { subject: w.S1, text: "Fixed", author: V("alice") });
  assert.equal(said(r).ok, true, JSON.stringify(r)); assert.equal(said(r).author, V("bob"));
  assert.equal(code(op(w, "matteroutcomeset", { plan: w.PL }, { subject: w.S1, text: "Fixed", author: V("alice"), viewer: V("alice") })),
    "MACHINE_CANNOT_PLAN", "no stamp: an unstamped author");
  const t = op(w, "itemtakeup", { author: V("alice"), viewer: V("alice") }, { item: { kind: "clock", action: s.action, entry: 0 } });
  assert.equal(said(t).code ?? "ok", "NO_SUCH_ITEM", "the started option states no dates, so it has no clock entry");
  const u = w.started({ subjects: [w.S1], dates: [{ date: "2026-11-01", basis: "b" }], summary: "Dated" });
  assert.equal(said(op(w, "itemtakeup", { author: V("alice"), viewer: V("alice") }, { item: { kind: "clock", action: u.action, entry: 0 } })).ok, true);
});

test("R3 R7 R8 R14: the read ops answer as the stamped viewer", () => {
  const w = world();
  for (const name of ["matters", "plantimeline", "planreviewopen", "planreviews", "prepitems", "plancomments", "whereitstands",
                      "statusreportdraft", "statusreportassist", "statusreports"]) {
    assert.equal(said(op(w, name, { plan: w.PL, viewer: V("bob") })).ok, true, name);
    assert.equal(code(op(w, name, { plan: w.PL, viewer: V("dave") })), "NO_SUCH_PLAN", name);
  }
});
