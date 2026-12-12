/* ai-runs R73, R52 with question-explorer R3, R8, R10, R17: an exploring run's use and enabling label taken at the open,
   and a close that names how its own step ends and why; and R26, R75 on the store's clock. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, OPEN, INQ, ORG, T0 } from "./world.mjs";
import { stepsWorld } from "../steps/fixtures.mjs";
import { AiRuns } from "../../../src/ai-runs/index.mjs";
import { RUN_ENDINGS } from "../../../src/run-rules/index.mjs";
/** @import { World } from "./world.mjs" */
/** @import { CloseAnswer, StepEnd, RunsAiUse } from "../../../src/ai-runs/index.mjs" */

/** the value the test reads next, which it requires to be there @template T @param {T | undefined | null} v @returns {T} */
const present = (v) => { assert.ok(v !== undefined && v !== null, "the value read is there"); return v; };
/** what a run's ending told steps, which the test requires @param {CloseAnswer} e @returns {StepEnd} */
const stepEndOf = (e) => { assert.ok(e.terminated === true, "the run was ended"); return present(e.step_end); };
/** @param {string} run */
const SYS = (run) => AiRuns.systemOf(run);
const LABEL = { kind: "machine", enabled_by: "member:ann" };

/** A world in which an exploring run may open (check verified live, so investigate may deploy), over a stand-in of
 *  steps that records each act, and an `ai-use` stand-in that records each use it is asked to judge and count.
 *  @param {{env?: {readonly [binding: string]: unknown}}} [o] */
async function exploreWorld(o = {}) {
  const f = stepsWorld();
  /** @type {[string, string | null | undefined][]} each act asked of ai-use, and its use */
  const uses = [];
  const aiUse = {
    useCheck: (/** @type {{use?: string | null}} */ a) => { uses.push(["useCheck", a.use]); return null; },
    countUsage: (/** @type {{use?: unknown}} */ a) => { uses.push(["countUsage", typeof a.use === "string" ? a.use : null]); return { ok: true }; },
    actualOf: () => ({ ok: true, found: false }) };
  const w = world({ steps: f.steps, ...(o.env ? { env: o.env } : {}),
                    aiUse: /** @type {RunsAiUse} a stand-in of the members this test reaches */ (/** @type {unknown} */ (aiUse)) });
  await w.group("ann"); w.bundle(INQ);
  await w.runs.open(OPEN({ run: "V" }));
  w.runs.verificationRecord({ mode: "check", run: "V", evidence: ["seen live"], by: "member:ann", at: T0 });
  uses.length = 0;
  return { w, f, uses, own: { origin: "explore", place: f.place, work: "find the fee schedule" } };
}

/** @param {World} w @param {string} run */
const runRow = (w, run) => present(w.row(`SELECT run_use, enabled_by FROM ai_runs WHERE run = ?`, run));

test("question-explorer R3 (ai-use R3, R6): an exploring run that names the use `explore` and its enabling label is judged and counted under `explore`, at the open and at each tick, and records the label verbatim; controls: a member's run naming `explore` is still the use `run` with no label, a malformed label is no label, and the door hands neither", async () => {
  const { w, uses, own } = await exploreWorld();
  const x = await w.runs.open(OPEN({ run: "X", ...own, use: "explore", enabledBy: LABEL }));
  assert.ok(x.started, JSON.stringify(x));
  assert.deepEqual(runRow(w, "X"), { run_use: "explore", enabled_by: JSON.stringify(LABEL) });
  const t = await w.runs.tick({ run: "X", viewer: "admin", caller: ORG,
    usage: [{ mode: "check", model: "claude-sonnet-5-5", usage: { input_tokens: 1, output_tokens: 1 }, calls: 1 }] });
  assert.equal(t.ticked, true, JSON.stringify(t));
  assert.deepEqual(uses, [["useCheck", "explore"], ["useCheck", "explore"], ["countUsage", "explore"]]);
  /* controls */
  uses.length = 0;
  const m = await w.runs.open(OPEN({ run: "M", use: "explore", enabledBy: LABEL }));
  assert.ok(m.started, JSON.stringify(m));
  assert.deepEqual(runRow(w, "M"), { run_use: null, enabled_by: null }, "only an exploring run reads them");
  const bad = await w.runs.open(OPEN({ run: "B", ...own, work: "another look", use: "ask", enabledBy: { kind: "", enabled_by: 3 } }));
  assert.ok(bad.started, JSON.stringify(bad));
  assert.deepEqual(runRow(w, "B"), { run_use: null, enabled_by: null }, "another use is `run`; a malformed label is none");
  assert.deepEqual(uses, [["useCheck", "run"], ["useCheck", "run"]]);
  /* the door's body names neither */
  const door = await w.op("airunopen", { principal: ORG, viewer: "admin" },
                          { ...OPEN({ run: "D", ...own, work: "a third look" }), use: "explore", enabledBy: LABEL });
  assert.ok(door && typeof door === "object" && "started" in door && door.started, JSON.stringify(door));
  assert.deepEqual(runRow(w, "D"), { run_use: null, enabled_by: null });
});

test("question-explorer R8, R10, R17 (ai-runs R73): a close that names its step's end `set_aside` and a reason sets the run's own step aside with that reason, though the bound is `completed`; a close naming `ended` ends it whatever the bound; controls: a close naming neither ends it by the bound as before, a blank reason gives the bound's sentence, and the door hands neither", async () => {
  const { w, f, own } = await exploreWorld();
  /** @param {string} run @param {string} work */
  const openRun = async (run, work) => { const o = await w.runs.open(OPEN({ run, ...own, work })); assert.ok(o.started, JSON.stringify(o)); return present(o.step); };
  const cap = await openRun("C", "cap look");
  const c = await w.runs.close({ run: "C", bound: "completed", condition: null, stepEnd: "set_aside", reason: "EXPLORE_PERSON_CAP_REACHED",
                                 viewer: "admin", caller: ORG });
  assert.equal(present(stepEndOf(c)).told, true);
  assert.deepEqual(f.acts.at(-1), ["stepEnd", { step: cap, end: "set_aside", reason: "EXPLORE_PERSON_CAP_REACHED", by: SYS("C") }]);
  assert.deepEqual(w.row(`SELECT status, stopped_bound FROM ai_runs WHERE run = 'C'`), { status: "finished", stopped_bound: "completed" },
    "the reason is the step's, never the run's ending");
  const e = await openRun("E", "ended look");
  await w.runs.close({ run: "E", bound: "cancelled", stepEnd: "ended", reason: "ignored", viewer: "admin", caller: ORG });
  assert.deepEqual(f.acts.at(-1), ["stepEnd", { step: e, end: "ended", by: SYS("E") }]);
  /* controls */
  const p = await openRun("P", "plain look");
  await w.runs.close({ run: "P", bound: "completed", viewer: "admin", caller: ORG });
  assert.deepEqual(f.acts.at(-1), ["stepEnd", { step: p, end: "ended", by: SYS("P") }]);
  const k = await openRun("K", "blank look");
  await w.runs.close({ run: "K", bound: "cancelled", stepEnd: "set_aside", reason: "  ", viewer: "admin", caller: ORG });
  assert.deepEqual(f.acts.at(-1), ["stepEnd", { step: k, end: "set_aside", reason: RUN_ENDINGS.cancelled, by: SYS("K") }]);
  const d = await openRun("D", "door look");
  await w.op("airunclose", { principal: ORG, viewer: "admin" }, { run: "D", bound: "completed", stepEnd: "set_aside", reason: "from the door" });
  assert.deepEqual(f.acts.at(-1), ["stepEnd", { step: d, end: "ended", by: SYS("D") }], "the door's body names no step end");
});

test("R26, R75 (ARCH's decision 'ai-runs counts usage on the store's clock'): in a world whose clock is pinned, the surfacing row and the verification, test-bar and group test records made with no instant handed are dated on that clock; control: an instant handed answers first", async () => {
  const PIN = "2026-10-01T00:00:00Z";
  const w = world({ env: { BIO_NOW_MS: String(Date.parse(PIN)) } });
  await w.group("ann"); w.bundle(INQ);
  const o = await w.runs.open(OPEN({ at: T0, bounds: [{ bound: "surfaces", allowed: 2 }] }));
  assert.ok(o.started, JSON.stringify(o));
  const v = w.runs.verificationRecord({ mode: "check", run: "R1", evidence: ["seen live"], by: "member:ann" });
  assert.equal(v.ok, true, JSON.stringify(v));
  assert.equal(present(w.row(`SELECT at FROM ai_mode_verifications`)).at, PIN);
  const bar = { part: "explore", set: "civicsmith", set_version: 1, false_alarm_rate: 0.1, passed: true, graded_by: "harness" };
  assert.equal(w.runs.testBarRecord(bar).ok, true);
  assert.equal(w.runs.testBarRecord({ ...bar, set: "group", at: T0 }).ok, true);
  assert.deepEqual(w.rows(`SELECT at FROM ai_test_bar ORDER BY seq DESC LIMIT 2`).map((r) => r.at), [T0, PIN], "the world's own bars aside");
  assert.equal(w.runs.groupTestSet({ part: "explore", matter: "fee rise", answers: { q: "a" }, by: "member:ann" }).ok, true);
  assert.equal(present(w.row(`SELECT at FROM ai_group_tests`)).at, PIN);
  const s = w.surface("INQ-2026-0101");
  assert.equal(s.ok, true, JSON.stringify(s));
  assert.equal(Date.parse(present(w.row(`SELECT at FROM inquiry_run_surfacings`)).at), Date.parse(PIN));
});
