/* screens-action T51 fix round 2, the causes of wave 1 (cause-action-t51): C62 (Start and send step 2 names its project), C63 (a plan's checks name an
   option or a phase by its place, never by its id), C65 (the screen's template act sends the scope the rule accepts), C66 (a reply's words and quote
   shown back; "Show the routes" says when none). Behaviour at the interface only; every sentence is read by its key (R19). */
import test from "node:test";
import assert from "node:assert/strict";
import { open, main, crumbs, text, ok, W, D, DATA_PLANE, PLAN, PLAN_ID, ACTION, ACTION_ID, ROUTES, PROJECT, DET } from "./page.mjs";
/** @import { Page } from "../interface-shell/harness.mjs" */
/** @import { Element } from "../interface-shell/dom.mjs" */
/** @import { WordVars } from "../../../src/setup-words/index.mjs" */

/** Asserts the page draws the word `key` (with `vars`). @param {Page} p @param {string} key @param {WordVars} [vars] */
const said = (p, key, vars) => assert.ok(text(p).includes(W(key, vars)), key);
/** Asserts the page does not draw the word `key` (with `vars`). @param {Page} p @param {string} key @param {WordVars} [vars] */
const unsaid = (p, key, vars) => assert.ok(!text(p).includes(W(key, vars)), key);
/** A plane whose plan is the fixture's with the members `o` in place of its own. @param {Readonly<{[member: string]: unknown}>} o */
const withPlan = (o) => ({ ...DATA_PLANE, plan: ok({ ...PLAN, ...o }) });

test("R2, R3 (C62): Start and send step 2 names its project in the path, as step 1 does; control: an action in no project names none", async () => {
  const step2 = await open(`/app/start-send/${ACTION_ID}`, DATA_PLANE);
  assert.deepEqual(crumbs(step2).slice(1, 2), ["Pothole repairs"], "step 2 names the action's project by its title");
  const step1 = await open(`/app/start-send/${PLAN_ID}~opt-1`, DATA_PLANE);
  assert.deepEqual(crumbs(step1).slice(1, 2), ["Pothole repairs"]);
  const bare = await open(`/app/start-send/${ACTION_ID}`, { ...DATA_PLANE, action: ok({ ...DATA_PLANE.action.json.result, project: null }) });
  assert.ok(!crumbs(bare).includes("Pothole repairs"), "no project: no project step");
});

test("R1 (C63): a plan's checks name the option or the phase by its place in the list, never by its id ('opt-1', 'p1'); control: a check the data cannot name keeps the plan's own sentence", async () => {
  const checks = [
    { check: "date_past", option: "opt-1", date: "2026-11-30", says: "opt-1's regulated date 2026-11-30 has passed (law)" },
    { check: "outward_on_hypothesis", option: "opt-2", says: "opt-2 addresses someone outside the team" },
    { check: "no_hostile_branch", scenario: 1, phase: "p1", says: "phase p1 addresses someone outside the team" },
    { check: "unbranched", scenario: 1, phase: "p1", outcomes: ["not_met"], says: "phase p1's checkpoint leads nowhere when judged not_met" },
    { check: "date_before_phase", scenario: 1, phase: "p1", option: "opt-1", date: "2026-11-30", says: "opt-1's regulated date falls before phase p1 can start (2026-12-01)" },
  ];
  const p = await open("/app" + `/plan/${PLAN_ID}`, withPlan({ checks }));
  const strip = text(p, main(p).querySelector(".mk-checks2"));
  // re-walk 10: the hostile-response check is the design's own sentence (`action-plans.says.phase_addresses_someone`), never the plane's, which spells a code
  const own = W("action-plans.says.phase_addresses_someone", { id: "Phase 1" });
  for (const raw of ["opt-1", "opt-2", "p1", "not_met"]) assert.ok(!strip.includes(raw), `${raw} is not drawn`);
  const [first, second] = PLAN.options;
  assert.ok(first && second, "the plan holds two options");
  const name = first.summary;
  assert.ok(strip.includes(W("action-plans.says.regulated_date_passed", { id: name, date: D("2026-11-30"), basis: "law" })));
  assert.ok(strip.includes(W("action-plans.says.addresses_someone_outside", { id: second.summary })));
  assert.ok(strip.includes(own), "the phase by its place");
  assert.ok(strip.includes(W("action-plans.says.phase_checkpoint_leads", { id: "Phase 1", miss: W("screen.plan.judged.not_met") })));
  // R56 (walk E K-words): the check whose sentence needs the day the phase can start, which this data does not carry, is drawn in the plan's own words with the
  // option and the phase called by name and its days as dates, never ids or ISO days
  assert.ok(strip.includes(`${name}'s regulated date falls before phase Phase 1 can start (${D("2026-12-01")})`));
});

/** The section of the main region headed by the word `headingKey`, if drawn. @param {Page} p @param {string} headingKey */
const sectionOf = (p, headingKey) => main(p).querySelectorAll("section.cs-section").find((/** @type {Element} */ s) => text(p, s.querySelector("h2")) === W(headingKey));

test("R5, R38 (C66): a reply's recorded words, kind, decision, exemptions, answer-by date and quoted fee are shown back beside it; control: an entry that carries none shows none", async () => {
  const corr = ACTION.correspondence.map((c) => (c.ord === 2 ? { ...c, account: "They will send the logs in two parts.", stage: "fee_estimate", outcome: "partial",
    exemptions: "Gov. Code 7927.705", due_by: "2026-11-20", due_cite: "Gov. Code § 7922.535(b)", quote_amount: "1083.00", quote_currency: "USD", quote_basis: "copying" } : c));
  const p = await open(ROUTES.action, { ...DATA_PLANE, action: ok({ ...ACTION, correspondence: corr }) });
  const row = main(p).querySelectorAll(".cs-row").map((/** @type {Element} */ r) => text(p, r)).find((/** @type {string} */ t) => t.includes(W("screen.action.received")));
  for (const s of ["They will send the logs in two parts.", W("screen.action.reply.stage.fee_estimate"), W("screen.action.reply.outcome.partial"), "Gov. Code 7927.705",
    D("2026-11-20"), "Gov. Code § 7922.535(b)", "1083.00 USD", "copying"]) assert.ok(row.includes(s), s);
  for (const k of ["screen.action.reply.account", "screen.action.what.kind.of.reply", "screen.action.what.the.office.decided", "screen.action.the.amount.quoted"]) assert.ok(row.includes(W(k)), k);
  // control: the plain fixture's reply carries none of it
  const q = await open(ROUTES.action, DATA_PLANE);
  assert.equal(main(q).querySelectorAll("[data-recorded]").length, 0);
});

test("R31 (C66): 'Show the routes' says when the kind holds none; control: a kind with routes lists them and says no such thing", async () => {
  const none = await open(ROUTES.action, { ...DATA_PLANE, procedureguides: ok({ ok: true, kind: "records_request", guides: [], withheld: [], label: {} }) });
  const sec = sectionOf(none, "screen.action.guide.heading");
  assert.ok(sec, "the section is drawn");
  assert.ok(sec.querySelector('.cs-state[data-state="empty"]'), "and says there is nothing");
  const some = await open(ROUTES.action, DATA_PLANE);
  assert.ok(!sectionOf(some, "screen.action.guide.heading").querySelector('.cs-state[data-state="empty"]'));
  assert.ok(text(some, sectionOf(some, "screen.action.guide.heading")).includes("Ask in writing, naming the records"));
});
