/* screens-action's T51 fix round (FR-31) on `actionnew`: L20's screen half (K4195): a refused act whose answer carries `findings[]` draws
   each finding's `detail`, not only the code's generic sentence. */
import test from "node:test";
import assert from "node:assert/strict";
import { actionWorld, question, answerOf, openIn } from "./world-C.mjs";
import { open, main, text, press, last, ok, beside, choose, W, DATA_PLANE, ROUTES, ACTION_ID, QUESTION, AFFORDANCES, OFFICES, refusedIn } from "./page.mjs";

const PLANE = { ...DATA_PLANE, addresseesuggest: ok(OFFICES) };
/** What a test's refusal carries beside its code: the findings, each with what it holds of its check, its detail and its code.
    @typedef {{findings?: readonly {check?: string, detail?: string, code?: string}[]}} RefusalExtra */
/** `actioncreate` refused ACTION_BASIS_REFUSED in its result, with `extra`. @param {RefusalExtra} extra */
const WITH = (extra) => ({ status: 200, json: { ok: true, result: { ok: false, reason: "ACTION_BASIS_REFUSED", code: "ACTION_BASIS_REFUSED", ...extra } } });
/** The fields a member fills for a request for comment with an advancing leg. @type {{[id: string]: string}} */
const VALUES = { "an-ask": "Comment on the draft standard", "an-who": "City Administrator", "an-leg": QUESTION, "an-legk": "advances", "an-due-text": "Comments close",
  "an-due-date": "2026-10-30", "an-due-because": "the notice of the draft standard" };

/** The fields `base` with `more` filled over them. @param {{[id: string]: string}} base @param {{[id: string]: string}} more @returns {{[id: string]: string}} */
const filled = (base, more) => ({ ...base, ...more });
/** The page after `actioncreate` was pressed and refused with `extra`, and the button pressed. @param {RefusalExtra} extra */
async function refusedWith(extra) {
  const p = await open(ROUTES.actionnew, { ...PLANE, actioncreate: WITH(extra), affordances: ok(AFFORDANCES) });
  await choose(p, "an-kind", "request_for_comment");
  const b = await press(p, "actioncreate", { values: VALUES, reason: "x" });
  assert.equal(p.byOp("actioncreate").length, 1, "the act was sent");
  return { p, b };
}

test("R24, L20 (K4195): a refusal with findings draws each finding's detail after the code's sentence; control: one with no findings draws the code's sentence alone", async () => {
  /* the owner's own refusal: a leg that names an action is refused ACTION_BASIS_REFUSED with the findings `actions` gives; the page draws what the owner answered */
  const { world, me, project, action } = await actionWorld();
  await question(world, me, project);
  const real = await openIn(world, me, ROUTES.actionnew.replace(/[^/]+$/, project));
  await choose(real, "an-kind", "request_for_comment");
  const rb = await press(real, "actioncreate", { values: filled(VALUES, { "an-leg": action }), reason: "x" });
  const owner = await answerOf(world, me, "actioncreate", { body: last(real, "actioncreate").body });
  assert.equal(owner.result.reason, "ACTION_BASIS_REFUSED", "the owner refuses a leg onto an action");
  const details = owner.result.findings.map((f) => f.detail).filter(Boolean);
  assert.ok(details.length > 0, "and says why");
  for (const d of details) assert.ok(beside(real, rb).includes(d), "the owner's own detail is drawn: " + d);
  assert.ok(beside(real, rb).includes(W("screen.action.basis.refused.head")), "R59 (DEC-439 N7): the owner's reasons sit under the design's head");
  assert.ok(!beside(real, rb).includes(W("refusal.ACTION_BASIS_REFUSED")), "the code's sentence, which ends 'leave it out', does not head the owner's reasons (re-walk 10 N7)");
  /* the shapes the owner does not give (several details, none, an empty list, markup in a detail) are answered by the table below */
  const { p, b } = await refusedWith({ findings: [{ check: "C-2.10", detail: "The leg names an action, not a question of this project." }] });
  const at = beside(p, b);
  assert.ok(!at.includes(W("refusal.ACTION_BASIS_REFUSED")), "not the code's sentence (re-walk 10 N7)");
  assert.ok(at.includes("The leg names an action, not a question of this project."), "the finding's own detail");
  const two = await refusedWith({ findings: [{ detail: "first reason" }, { detail: "second reason" }, { code: "X" }] });
  assert.ok(beside(two.p, two.b).includes("first reason") && beside(two.p, two.b).includes("second reason"), "each finding with a detail");
  const plain = await refusedWith({});
  const text2 = beside(plain.p, plain.b);
  assert.ok(text2.includes(W("refusal.ACTION_BASIS_REFUSED")));
  assert.equal(main(plain.p).querySelector('[data-findings="refusal"]'), null, "no findings, none drawn");
  const empty = await refusedWith({ findings: [] });
  assert.equal(main(empty.p).querySelector('[data-findings="refusal"]'), null);
  // a finding's detail is the record's own text: drawn escaped, never as markup
  const hostile = await refusedWith({ findings: [{ detail: "<b>x</b>" }] });
  assert.ok(beside(hostile.p, hostile.b).includes("<b>x</b>"), "escaped text, read back as the characters");
  assert.equal(main(hostile.p).querySelector("[data-findings] b"), null);
});
