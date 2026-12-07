/* ai-runs R45 (N293): the ceiling on a run's `state` refused at the open and at the tick (the figure and its pure check are
   run-rules' R10, tested there). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, OPEN, INQ, PROJ, ORG } from "./world.mjs";
import { AI_RUNS_CHECKS } from "../../../src/run-rules/index.mjs";
/** @import { WorldBody } from "./world.mjs" */

/** The members of a refusal `tooLarge` reads. @typedef {{readonly code?: unknown, readonly check?: unknown, readonly translation?: unknown, readonly bytes?: unknown, readonly limit?: unknown}} TooLarge */
/** What a run-opened listener is told, the member these tests read. @typedef {{readonly run: unknown}} Opened */

const LIMIT = 262144;
const ROW = AI_RUNS_CHECKS.AI_RUN_STATE_TOO_LARGE;
/** @param {unknown} state @returns {number} */
const bytesOf = (state) => Buffer.byteLength(JSON.stringify(state), "utf8");
/** A state whose JSON is exactly `n` bytes: `{"s":"…"}` is eight bytes around the string. */
/** @param {number} n */
const sized = (n) => ({ s: "x".repeat(n - 8) });
/** A state whose JSON is `n` bytes of which most are three-byte characters, so its UTF-16 length is about a third. */
/** @param {number} n */
const wide = (n) => { const k = Math.floor((n - 8) / 3); return { s: "€".repeat(k) + "x".repeat(n - 8 - 3 * k) }; };

/** @param {TooLarge} r @param {unknown} state */
function tooLarge(r, state) {
  assert.deepEqual([r.code, r.check, r.translation], ["AI_RUN_STATE_TOO_LARGE", "C-22.18", ROW.translation], JSON.stringify(r).slice(0, 200));
  assert.deepEqual([r.bytes, r.limit], [bytesOf(state), LIMIT]);
}

test("R45: the open refuses a state over the ceiling after R3 over the bounds and before the id is asked, with nothing written; a state at the ceiling opens and is stored whole", async () => {
  const w = world();
  await w.group("ann");
  w.bundle(INQ);
  /** @type {unknown[]} */
  const heard = [];
  w.runs.onRunOpened("scheduler", /** @param {Opened} e */ (e) => heard.push(e.run));
  const before = w.dump();
  const big = wide(LIMIT + 1);
  const r = await w.runs.open(OPEN({ state: big, bounds: [{ bound: "fetches", allowed: 2 }] }));
  assert.equal(r.started, false);
  tooLarge(r, big);
  assert.equal(typeof r.note, "string");
  /* R3 over the bounds is asked first; R8 before both */
  assert.equal((await w.runs.open(OPEN({ state: big, bounds: [{ bound: "fetches", allowed: -1 }] }))).code, "AI_RUN_CONSUME_INVALID");
  assert.equal((await w.runs.open(OPEN({ state: big, skillVersion: "3" }))).code, "AI_RUN_SKILL_VERSION_UNNAMED");
  assert.equal(w.dump(), before, "no run, no bound, no log row");
  assert.deepEqual(heard, [], "no listener heard a refused open");
  /* at the ceiling: opened, stored whole */
  const edge = sized(LIMIT);
  assert.equal((await w.runs.open(OPEN({ state: edge }))).started, true);
  const stored = w.row(`SELECT state FROM ai_runs WHERE run = 'R1'`);
  assert.ok(stored && typeof stored.state === "string");
  assert.equal(Buffer.byteLength(stored.state, "utf8"), LIMIT);
  /* before the id is asked: a held id with a state over the ceiling is the state's refusal, and so is a re-run of itself */
  tooLarge(await w.runs.open(OPEN({ state: big })), big);
  tooLarge(await w.runs.open(OPEN({ run: "R2", state: big, rerunOf: "R2" })), big);
  assert.equal(w.count("ai_runs"), 1);
});

test("R45: the tick refuses a state over the ceiling after R3 over consume, writing nothing — no entry, no figure, no lease, no tick; an absent or null state is not measured and the held state stands; a state at the ceiling replaces it", async () => {
  const w = world();
  await w.group("ann", "bob", "dan");
  w.bundle(INQ);
  w.project(PROJ, "ann", { joined: ["bob"] });
  await w.runs.open(OPEN({ state: { todo: [1] }, bounds: [{ bound: "fetches", allowed: 5 }] }));
  await w.runs.open(OPEN({ run: "RP", contextType: "project", contextId: PROJ, actor: "bob", viewer: "member:bob", principalPlane: "member:bob" }));
  const look = { level: "document", subject: "https://example.org/a", state: "LOOKED_ABSENT", detail: "none there" };
  /** @param {WorldBody} [o] */
  const tick = (o = {}) => w.runs.tick({ run: "R1", viewer: "admin", caller: ORG, at: "2026-07-01T00:05:00Z", ...o });
  const big = wide(LIMIT + 1);
  const before = w.dump();
  const r = await tick({ state: big, log: [look], consume: { fetches: 1 }, leaseMs: 60000 });
  assert.deepEqual([r.ticked, r.found, r.status], [false, true, "running"]);
  tooLarge(r, big);
  assert.equal(typeof r.detail, "string");
  assert.equal(w.dump(), before, "nothing appended, spent, extended or counted");
  /* the order: sight, R5, R6 and R3 over consume are asked first */
  assert.equal((await w.runs.tick({ run: "RP", viewer: "member:dan", caller: "member:dan", state: big })).found, false);
  assert.equal((await tick({ caller: "class:ai/other", state: big })).code, "AI_RUN_NOT_PRINCIPAL");
  w.membership.projectLeave({ projectId: PROJ, by: "bob", comment: "done" });
  assert.equal((await w.runs.tick({ run: "RP", actor: "bob", viewer: "member:bob", caller: "member:bob", state: big })).code,
    "AI_RUN_NOT_PROJECT_MEMBER");
  assert.equal((await tick({ state: big, consume: { fetches: -1 } })).code, "AI_RUN_CONSUME_INVALID");
  assert.equal(w.dump(), before);
  /* absent or null: not measured, the held state stands; at the ceiling: replaced */
  for (const state of [undefined, null]) {
    const t = await tick({ state, log: [look] });
    assert.equal(t.ticked, true);
    const held = w.row(`SELECT state FROM ai_runs WHERE run = 'R1'`);
    assert.ok(held);
    assert.equal(held.state, '{"todo":[1]}');
  }
  const edge = wide(LIMIT);
  assert.equal((await tick({ state: edge })).ticked, true);
  const replaced = w.row(`SELECT state FROM ai_runs WHERE run = 'R1'`);
  assert.ok(replaced && typeof replaced.state === "string");
  assert.deepEqual(JSON.parse(replaced.state), edge);
  const session = (await w.runs.read({ run: "R1", viewer: "admin" })).session;
  assert.ok(session);
  assert.deepEqual(session.state, edge, "the run reads its state back whole");
  /* an ended run's tick stays its stated no-op, whatever the state */
  await w.runs.close({ run: "R1", bound: "completed", viewer: "admin", caller: ORG });
  const ended = await tick({ state: big });
  assert.deepEqual([ended.ticked, ended.found, ended.status, ended.bound, ended.code], [false, true, "finished", "completed", undefined]);
});
