/* action-plans R27, R28, and the module's ops and absent providers: every act is append-only history and every table
   is declared to purge; nothing is defaulted and no place is named; the ops reach the services with the control
   plane's stamps; a provider not given refuses rather than answering in part. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, world, opened, option, choose, present, V, MACHINE, AGENT, RUN_PRINCIPAL, OFFICE } from "./fixture.mjs";
import { actionPlansOps, actionPlansOwns, ACTION_PLANS_TABLES, ACTION_PLAN_CHECKS } from "../../../src/action-plans/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { ActionPlansOps } from "../../../src/action-plans/index.mjs" */

/** An answer's code: its `code`, else its `reason`, either read only where the answer has it (a read of a member it
 *  lacks is undefined).
 *  @template {object} T @param {T} r @returns {unknown} */
const code = (r) => ("code" in r ? r.code : undefined) ?? ("reason" in r ? r.reason : undefined);

test("R27: no act rewrites a row of history; the log only grows; every table is declared to purge and a purge empties it", async () => {
  const w = seeded();
  const PL = opened(w).id;
  const history = () => w.rows(`SELECT * FROM plan_history ORDER BY seq`).map((r) => JSON.stringify(r));
  const acts = [
    () => option(w, { dates: [{ date: "2026-11-01", basis: "b" }] }),
    () => w.ap.optionRevise({ plan: w.PL, option: "opt-1", summary: "Revised", reason: "better", author: V("bob"), viewer: V("bob") }),
    () => choose(w, ["opt-1"]),
    () => w.ap.planSubjectAdd({ plan: w.PL, subject: w.S2, reason: "also", author: V("bob"), viewer: V("bob") }),
    () => w.ap.scenarioSet({ plan: w.PL, scenario: 1, name: "S", phases: [{ id: "a", name: "A", options: ["opt-1"], starts: "plan_start" }], author: V("bob"), viewer: V("bob") }),
    () => w.ap.optionStart({ plan: w.PL, option: "opt-1", kind: "other", author: V("bob"), viewer: V("bob") }),
    () => w.ap.planClose({ id: w.PL, reason: "done", author: V("bob"), viewer: V("bob") }),
  ];
  let before = history();
  let log = w.text(PL);
  for (const act of acts) {
    act();
    const after = history();
    assert.deepEqual(after.slice(0, before.length), before, "earlier history rows are unchanged");
    assert.equal(after.length, before.length + 1);
    const text = w.text(PL);
    /** @param {string} t */
    const sect = (t) => t.slice(t.indexOf("## Plan Log"), t.indexOf("## Session Log"));
    assert.ok(sect(present(text, "slice")).startsWith(sect(present(log, "slice")).trimEnd()), "the log only grows");
    before = after; log = text;
  }
  /* an edit of the log through a raw promotion is refused, even dressed as an act's */
  const head = present(w.record.head(PL), "bundleSha");
  const raw = w.promotion.promote({ bundleId: w.PL, base: head.bundleSha, snapKey: "raw", author: V("bob"),
    files: [{ path: "bundle.md", text: present(w.text(PL), "replace").replace("What we do about it", "Rewritten") }], meta: { object_type: "action_plan" } });
  assert.equal(raw.ok, false);
  /* purge */
  await w.ap.optionPropose({ plan: w.PL, summary: "p", category: "other", subjects: [w.S1], why: "w", proposer: V("bob"), viewer: V("bob") });
  for (const t of ACTION_PLANS_TABLES) assert.ok(actionPlansOwns(t.name), t.name);
  assert.deepEqual(ACTION_PLANS_TABLES.map((t) => t.name).sort(),
    w.rows(`SELECT name FROM sqlite_master WHERE type='table' AND (name LIKE 'plan%')`).map((r) => r.name).sort());
  const one = w.record.purge({ bundleId: PL });
  assert.equal(one.ok, true);
  for (const t of ACTION_PLANS_TABLES) assert.equal(w.count(t.name), 0, t.name);
  opened(w, [w.SI]);
  w.record.purge();
  for (const t of ACTION_PLANS_TABLES) assert.equal(w.count(t.name), 0, t.name);
});

test("R28: a fact not supplied answers undetermined, never a default; no place is named in outward text; the test profile only", () => {
  const w = seeded({ profiles: null });
  opened(w);
  const legal = w.ap.optionAdd({ plan: w.PL, summary: "Sue", category: "legal", subjects: [w.S1], author: V("bob"), viewer: V("bob") });
  const r = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!r.ok) assert.fail("bob reads the plan");
  assert.equal(r.work_kinds.state, "undetermined");
  assert.equal(present(r.options[0], "tier").tier, "undetermined");
  if (!legal.ok) assert.fail("the legal option is added");
  assert.equal(legal.fields.addressee, null, "no addressee is defaulted");
  assert.deepEqual(legal.fields.dates, []);
  /* no place in any translation or fixed sentence the module answers */
  const texts = Object.values(ACTION_PLAN_CHECKS).map((x) => x.translation).join(" ");
  for (const place of ["Port Ellery", "Marlow", "Oakland", "California", "Alameda"]) assert.equal(texts.includes(place), false, place);
  const w2 = seeded();
  assert.deepEqual(w2.record.getSetting("jurisdiction_profiles"), ["test-port-ellery"]);
});

/** @param {{[field: string]: string}} q */
const url = (q) => new URL(`https://plane.test/?${new URLSearchParams(q)}`);

test("R1 R6 R7 R9 R11 R13 R14 R16 R18 R20 R31 R34: actionPlansOps reaches each service with the stamped author, viewer, proposer and principal, never the body's", async () => {
  const w = seeded();
  /** @param {{[field: string]: string}} q @param {unknown} body */
  const ops = (q, body) => actionPlansOps(w.ap, url(q), body);
  /** One of the ops' names. @param {string} name @returns {name is keyof ActionPlansOps} */
  const isOp = (name) => name in ops({}, {});
  const declared = Object.keys(ops({}, {})).sort();
  assert.equal(declared.length, 21);
  for (const name of declared) {
    if (!isOp(name)) assert.fail(`${name} is an op`);
    assert.equal(typeof ops({}, {})[name], "function", name);
  }
  /** @type {{[field: string]: string}} */
  const stamp = { author: V("bob"), viewer: V("bob") };
  const forged = { author: V("alice"), viewer: V("alice") };
  const o = ops({ ...stamp }, { project: w.P, subjects: [w.SI, w.S1], title: "Via op", ...forged }).planopen();
  assert.equal(o.ok, true); assert.equal(o.opened_by, V("bob"), "the body's author never wins");
  w.PL = o.id;
  const PL = o.id;
  assert.equal(code(ops({ author: MACHINE, viewer: MACHINE }, { project: w.P, subjects: [w.S2], title: "x", ...forged }).planopen()), "MACHINE_CANNOT_PLAN");
  assert.equal(ops({ author: V("bob"), viewer: V("bob"), plan: PL }, { subject: w.S2, reason: "add" }).plansubjectadd().ok, true);
  assert.equal(ops({ author: V("bob"), viewer: V("bob"), plan: PL }, { subject: w.S2, reason: "rm" }).plansubjectremove().ok, true);
  const add = ops({ author: V("bob"), viewer: V("bob"), plan: PL }, { summary: "S", category: "awareness", subjects: [w.S1], addressee: OFFICE }).optionadd();
  assert.equal(add.ok, true);
  assert.equal(ops({ author: V("bob"), viewer: V("bob"), plan: PL, option: add.option }, { reason: "better", summary: "S2" }).optionrevise().ok, true);
  const prop = await ops({ proposer: V("bob"), viewer: V("bob"), plan: PL }, { summary: "P", category: "other", subjects: [w.S1], why: "w", proposer: V("alice") }).optionpropose();
  if (!prop.ok) assert.fail("bob's proposal lands");
  assert.equal(prop.proposal.label.by, V("bob"));
  /* R11, R31 (N432): an agent's proposal reads both stamps from the query, proposer for the label, principal for the run */
  const opening = w.openRun({ plan: w.PL, project: w.P });
  if (!opening) assert.fail("the planning run opens");
  const { run } = opening;
  assert.ok(typeof run === "string", "the planning run opens");
  /** @type {{[field: string]: string}} */
  const agent = { proposer: AGENT, principal: RUN_PRINCIPAL, viewer: MACHINE, plan: PL, run };
  const body = { summary: "A", category: "other", subjects: [w.S1], why: "w", sources: [w.D] };
  const mp = await ops(agent, { ...body, proposer: V("alice"), principal: "member:dave/tok-9" }).optionpropose();
  assert.equal(mp.ok, true, JSON.stringify(mp)); assert.equal(mp.proposal.label.by, AGENT); assert.equal(mp.proposal.run, run);
  const { principal: _, ...unstamped } = agent;
  assert.equal(code(await ops(unstamped, { ...body, principal: RUN_PRINCIPAL }).optionpropose()), "AI_RUN_NOT_PRINCIPAL",
    "a principal in the body never stands in for the stamp");
  assert.equal(ops({ author: V("bob"), viewer: V("bob"), proposal: prop.proposal.id }, {}).optionadopt().ok, true);
  assert.equal(ops({ author: V("bob"), viewer: V("bob"), plan: PL, disposition: "chosen" }, { options: [add.option] }).optiondispose().ok, true);
  assert.equal(ops({ author: V("bob"), viewer: V("bob"), plan: PL, scenario: "1" }, { name: "S", phases: [{ id: "a", name: "A", options: [add.option], starts: "plan_start", checkpoint: { after_days: 1 } }] }).scenarioset().ok, true);
  w.clock.now = "2026-10-03T00:00:00Z";
  assert.equal(ops({ author: V("bob"), viewer: V("bob"), plan: PL, scenario: "1", phase: "a", judged: "met" }, {}).checkpointrecord().ok, true);
  assert.equal(present(ops({ author: V("bob"), viewer: V("bob"), plan: PL, option: add.option, kind: "other" }, { why_first: "A deadline comes first" }).optionstart(), "ok").ok, true);
  const bobRead = ops({ viewer: V("bob"), id: PL }, {}).plan();
  if (!bobRead.ok) assert.fail("bob reads the plan");
  assert.equal(bobRead.id, w.PL);
  const daveRead = ops({ viewer: V("dave"), id: PL }, {}).plan();
  if (daveRead.ok) assert.fail("dave may not read the plan");
  assert.equal(daveRead.code, "NO_SUCH_PLAN");
  const plans = ops({ viewer: V("bob") }, {}).plans();
  if (!plans.ok) assert.fail("bob's plans are listed");
  assert.equal(plans.items.length, 1);
  assert.equal(ops({ viewer: V("bob"), plan: PL }, {}).planproposals().ok, true);
  assert.equal(ops({ author: V("bob"), viewer: V("bob"), id: PL, reason: "done" }, {}).planclose().ok, true);
});

test("R6 R30: a provider this host has not been given answers PROVIDER_UNAVAILABLE, never a partial answer", () => {
  const w = seeded({ omit: ["conformance"] });
  const r = w.ap.planOpen({ project: w.P, subjects: [w.S1], title: "t", author: V("bob"), viewer: V("bob") });
  assert.equal(code(r), "PLAN_PROVIDER_UNAVAILABLE");
  if (r.ok) assert.fail("the open is refused");
  assert.equal(r.provider, "conformance");
  const w2 = seeded({ omit: ["escalation"] });
  opened(w2);
  const read = w2.ap.planRead({ id: w2.PL, viewer: V("bob") });
  assert.equal(code(read), "PLAN_PROVIDER_UNAVAILABLE");
  if (read.ok) assert.fail("the read is refused");
  assert.equal(read.provider, "escalation");
  /* with no ai-runs, nothing registers a planning-run check (ai-runs then refuses plan mode, fail closed) */
  const w3 = world({ omit: ["aiRuns"] });
  assert.equal(w3.reg.checks.length, 0);
});

test("R6 R30 (DEC-149): PLAN_PROVIDER_UNAVAILABLE's translation, C-124.57, says your team's Civicsmith; no translation calls it this instance, copy or plane", () => {
  const w = seeded({ omit: ["conformance"] });
  const r = w.ap.planOpen({ project: w.P, subjects: [w.S1], title: "t", author: V("bob"), viewer: V("bob") });
  assert.equal(code(r), "PLAN_PROVIDER_UNAVAILABLE");
  if (r.ok) assert.fail("the open is refused");
  assert.equal(r.check, "C-124.57");
  assert.equal(r.translation, word("refusal.PLAN_PROVIDER_UNAVAILABLE"));
  for (const [k, row] of Object.entries(ACTION_PLAN_CHECKS))
    assert.doesNotMatch(row.translation, /\b(this|the|your|our|its)( team's)? (instance|copy|plane)\b/i, k);
  /* negative control: a host with every provider answers the act, not the refusal */
  const full = seeded();
  assert.equal(full.ap.planOpen({ project: full.P, subjects: [full.S1], title: "t", author: V("bob"), viewer: V("bob") }).ok, true);
});
