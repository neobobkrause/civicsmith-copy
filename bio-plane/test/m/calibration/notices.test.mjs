/* calibration: the post-write notices (R18, R19), requirement-named tests at the module's interface
   (build/requirements/calibration.md). Each test names the requirement ids it checks in its title. The module runs
   over `storage.mjs` with record-core's real instance and the module's clock injected; a fresh storage per test. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { listenerRefusal, MODULE_ORDER } from "../../../src/membership/index.mjs";
import { calibrationOf, calibrationOps } from "../../../src/calibration/index.mjs";
import { storage, dump } from "./storage.mjs";

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 8, 1);
const WHO = { principal: "member:m1" };
const probe = (over = {}) => ({ engine: "pdfjs", version: "4.0", at: "2026-09-01T00:00:00Z", cap: "B",
  probe_id: "P-1", probe_inputs: { corpus: "c1" }, scores: { cer: 0.02 }, ...over });

/** @param {CalibrationDeps} [deps] */
function fresh(deps = {}) {
  const s = storage();
  const clock = { t: T0 };
  const c = calibrationOf({ storage: s }, { now: () => clock.t, ...deps });
  return { s, c, clock };
}

/* The two notices, by the service that registers a listener and the act after which it is told. */
/** @import { CalibrationStore, StoreRefusal, SubjectRegistered, SignalRecorded, SubjectNotice, SignalNotice } from "../../../src/calibration/index.mjs" */
/** @import { ListenerRefused } from "../../../src/member-roster/index.mjs" */
/** @import { CalibrationDeps } from "../../../src/calibration/index.mjs" */
/** An act's answer: refused, or the subject registered or the signal recorded. @typedef {StoreRefusal | SubjectRegistered | SignalRecorded} Answer */
/** A registration's answer. @typedef {ListenerRefused | {ok: true, module: string}} Registered */
/**
 * One notice's slot: its service's name, how a listener is registered in it, the act after which it is told, a body
 * that act accepts, and the notice the act's answer tells.
 * @typedef {Object} Slot
 * @property {string} on
 * @property {(c: CalibrationStore, module: unknown, fn: unknown) => Registered} register
 * @property {(c: CalibrationStore, body: unknown) => Promise<Answer>} act
 * @property {{[field: string]: string}} good
 * @property {(r: Answer) => SubjectNotice | SignalNotice} notice
 */
/** @type {Slot} */
const R18 = { on: "onSubjectRegistered", register: (c, m, f) => c.onSubjectRegistered(m, f),
              act: (c, body) => c.calibrationSubjectRegister(body),
              good: { engine: "pdfjs", probe_id: "P-1" },
              notice: (r) => { assert.ok(r.ok && "probe_id" in r); return { engine: r.engine, probe_id: r.probe_id, next_probe: r.next_probe }; } };
/** @type {Slot} */
const R19 = { on: "onSignalRecorded", register: (c, m, f) => c.onSignalRecorded(m, f),
              act: (c, body) => c.calibrationSignalRecord(body),
              good: { engine: "pdfjs", source: "notes" },
              notice: (r) => { assert.ok(r.ok && "signal_id" in r); return { engine: r.engine, next_probe: r.next_probe }; } };
/** Every slot a module registers in, by its service's name. @type {[string, (c: CalibrationStore, module: unknown, fn: unknown) => Registered][]} */
const ALL = [["onSubjectRegistered", (c, m, f) => c.onSubjectRegistered(m, f)],
             ["onSignalRecorded", (c, m, f) => c.onSignalRecorded(m, f)],
             ["onCalibration", (c, m, f) => c.onCalibration(m, f)]];

/** @param {"R18" | "R19"} id @param {Slot} slot */
async function registersOnce(id, slot) {
  const { c } = fresh();
  assert.deepEqual(slot.register(c, "scheduler", () => {}), { ok: true, module: "scheduler" });
  const again = slot.register(c, "scheduler", () => {});
  assert.equal(again.ok, false); assert.equal(again.reason, "LISTENER_DECLARED"); assert.equal(again.module, "scheduler");
  assert.deepEqual(again, listenerRefusal([{ module: "scheduler" }], "scheduler", () => {}),
                   "the refusal is membership R81's own, minted at its one site");
  for (const [m, f] of [["", () => {}], [null, () => {}], [7, () => {}], ["x", null], ["x", "fn"], [undefined, undefined]]) {
    const r = slot.register(c, m, f);
    assert.equal(r.ok, false); assert.equal(r.reason, "LISTENER_MALFORMED");
    assert.deepEqual(r, listenerRefusal([], m, f));
  }
  /* The slots are separate: the same module registers once in each. */
  for (const [other, register] of ALL.filter(([o]) => o !== slot.on))
    assert.equal(register(c, "scheduler", () => []).ok, true, other);
  let calls = 0;
  const { c: c2 } = fresh();
  slot.register(c2, "scheduler", () => { calls++; });
  slot.register(c2, "scheduler", () => { calls += 100; });
  slot.register(c2, "", () => { calls += 1000; });
  await slot.act(c2, slot.good);
  assert.equal(calls, 1, "only the accepted registration is told");
}

/* A listener that settles later than it is called. */
/** @type {() => Promise<void>} */
const pause = () => new Promise((r) => setTimeout(r, 2));

/** @param {"R18" | "R19"} id @param {Slot} slot */
async function toldInOrder(id, slot) {
  const { c } = fresh({ order: ["calibration", "extraction", "scheduler", "tasks"] });
  /** @type {string[]} */
  const seen = [];
  for (const m of ["unlisted-b", "tasks", "scheduler", "unlisted-a", "extraction"])
    slot.register(c, m, async () => { await pause(); seen.push(m); });
  await slot.act(c, slot.good);
  assert.deepEqual(seen, ["extraction", "scheduler", "tasks", "unlisted-b", "unlisted-a"],
                   "each told once, the next only after the last has settled");
  await slot.act(c, slot.good);
  assert.equal(seen.length, 10, "once per act");
}

/** @param {"R18" | "R19"} id @param {Slot} slot */
async function toldInModuleOrder(id, slot) {
  const { c } = fresh();
  /** @type {string[]} */
  const seen = [];
  const late = MODULE_ORDER.filter((m) => MODULE_ORDER.indexOf(m) > MODULE_ORDER.indexOf("calibration")).reverse();
  for (const m of ["unlisted", ...late]) slot.register(c, m, () => { seen.push(m); });
  await slot.act(c, slot.good);
  assert.deepEqual(seen, [...late.slice().reverse(), "unlisted"]);
}

/** @param {"R18" | "R19"} id @param {Slot} slot */
async function isolated(id, slot) {
  const plain = fresh();
  const want = await slot.act(plain.c, slot.good);
  const hostile = fresh();
  /** @type {unknown[]} */
  const told = [];
  /** @typedef {SubjectNotice | SignalNotice} Told */
  slot.register(hostile.c, "extraction", (/** @type {Told} */ n) => { told.push(structuredClone(n)); n.engine = "other"; if (n.next_probe) n.next_probe.at = -1; throw new Error("boom"); });
  slot.register(hostile.c, "content", async (/** @type {Told} */ n) => { told.push(structuredClone(n)); throw new Error("rejected"); });
  slot.register(hostile.c, "scheduler", (/** @type {Told} */ n) => { told.push(structuredClone(n)); return { ok: false, refuse: true }; });
  slot.register(hostile.c, "tasks", (/** @type {Told} */ n) => { told.push(structuredClone(n)); return Promise.reject(new Error("late")); });
  const got = await slot.act(hostile.c, slot.good);
  assert.deepEqual(got, want, "the answer is the one no listener would have changed");
  assert.deepEqual(dump(hostile.s), dump(plain.s), "the write is the same");
  assert.equal(told.length, 4, "a throwing listener stops no later one");
  for (const n of told) assert.deepEqual(n, slot.notice(want), "each told the notice as written, not as another changed it");
}

/** @param {"R18" | "R19"} id @param {Slot} slot */
async function refusedTellsNone(id, slot) {
  const { c } = fresh();
  let calls = 0;
  slot.register(c, "scheduler", () => { calls++; });
  const bad = id === "R18"
    ? [{}, { engine: "pdfjs" }, { engine: " ", probe_id: "P" }, null]
    : [{}, { engine: "pdfjs" }, null, { engine: "pdfjs", source: "n", cap: "A" }, { engine: "pdfjs", source: "n", scores: {} }];
  for (const b of bad) assert.equal((await slot.act(c, b)).ok, false, JSON.stringify(b));
  assert.equal(calls, 0);
}

test("R18: onSubjectRegistered registers a later module once; a second by the same module is LISTENER_DECLARED and a malformed one LISTENER_MALFORMED, both membership's listenerRefusal", () => registersOnce("R18", R18));
test("R18: every registered listener is told once, in the modules' total order, unknown modules last in registration order", () => toldInOrder("R18", R18));
test("R18: with no order given, listeners run in membership's MODULE_ORDER", () => toldInModuleOrder("R18", R18));
test("R18: a listener that throws, rejects, answers or changes its notice never changes the write, its answer or another listener's notice", () => isolated("R18", R18));
test("R18: a refused act tells no listener", () => refusedTellsNone("R18", R18));
test("R19: onSignalRecorded registers a later module once; a second by the same module is LISTENER_DECLARED and a malformed one LISTENER_MALFORMED, both membership's listenerRefusal", () => registersOnce("R19", R19));
test("R19: every registered listener is told once, in the modules' total order, unknown modules last in registration order", () => toldInOrder("R19", R19));
test("R19: with no order given, listeners run in membership's MODULE_ORDER", () => toldInModuleOrder("R19", R19));
test("R19: a listener that throws, rejects, answers or changes its notice never changes the write, its answer or another listener's notice", () => isolated("R19", R19));
test("R19: a refused act tells no listener", () => refusedTellsNone("R19", R19));

test("R18 R8: the notice is {engine, probe_id, next_probe}, the registered subject's own, for every successful registration", async () => {
  const { c, clock } = fresh();
  /** @type {SubjectNotice[]} */
  const told = [];
  c.onSubjectRegistered("scheduler", (/** @type {SubjectNotice} */ n) => { told.push(n); });
  const a = await c.calibrationSubjectRegister({ engine: " pdfjs ", probe_id: " P-1 ", version: "4.0" });
  assert.ok(a.ok);
  assert.deepEqual(told, [{ engine: "pdfjs", probe_id: "P-1", next_probe: a.next_probe }]);
  assert.equal(told[0]?.next_probe.at, 0, "a never-probed subject is due at once");
  assert.equal(told[0]?.next_probe.from, "never-probed");
  await c.calibrationRecord(probe(), WHO);
  clock.t = T0 + DAY;
  const b = await c.calibrationSubjectRegister({ engine: "pdfjs", probe_id: "P-2" });
  assert.ok(b.ok);
  assert.deepEqual(told[1], { engine: "pdfjs", probe_id: "P-2", next_probe: b.next_probe });
  assert.equal(told[1]?.next_probe.from, "cadence");
  const off = await c.calibrationSubjectRegister({ engine: "ocr", probe_id: "P-3", enabled: false });
  assert.ok(off.ok === true);
  assert.deepEqual(told[2], { engine: "ocr", probe_id: "P-3", next_probe: off.next_probe }, "a disabled registration succeeds too");
  assert.deepEqual(Object.keys(told[0] ?? {}).sort(), ["engine", "next_probe", "probe_id"]);
});

test("R19 R7: the notice is {engine, next_probe}, the answer's next probe, null with no subject for the engine", async () => {
  const { c, clock } = fresh();
  /** @type {SignalNotice[]} */
  const told = [];
  /* The same list, read where an assertion above has narrowed `told` to its first notice's kind. */
  /** @type {SignalNotice[]} */
  const heard = told;
  c.onSignalRecorded("scheduler", (/** @type {SignalNotice} */ n) => { told.push(n); });
  const none = await c.calibrationSignalRecord({ engine: "pdfjs", source: "notes" });
  assert.deepEqual(told, [{ engine: "pdfjs", next_probe: null }]);
  assert.ok(none.ok);
  assert.equal(none.next_probe, null);
  await c.calibrationRecord(probe(), WHO);
  clock.t = T0 + DAY;
  const r = await c.calibrationSignalRecord({ engine: "pdfjs", source: "changelog", probe_by_ms: T0 + 3 * DAY });
  assert.ok(r.ok);
  assert.deepEqual(told[1], { engine: "pdfjs", next_probe: r.next_probe });
  assert.equal(heard[1]?.next_probe?.at, T0 + 3 * DAY); assert.equal(heard[1]?.next_probe?.from, "signal");
  assert.deepEqual(Object.keys(heard[1] ?? {}).sort(), ["engine", "next_probe"]);
  assert.equal(told.length, 2, "once per recorded signal");
});

test("R18 R19: the ops op=calibrationsubject and op=calibrationsignal tell the listeners too", async () => {
  const { c } = fresh();
  /** @type {[string, string][]} */
  const told = [];
  c.onSubjectRegistered("scheduler", (/** @type {SubjectNotice} */ n) => { told.push(["subject", n.engine]); });
  c.onSignalRecorded("scheduler", (/** @type {SignalNotice} */ n) => { told.push(["signal", n.engine]); });
  const url = new URL("http://x/?identity=member:m1");
  assert.equal((await calibrationOps(c, url, { engine: "pdfjs", probe_id: "P" }).calibrationsubject()).ok, true);
  assert.equal((await calibrationOps(c, url, { engine: "pdfjs", source: "notes" }).calibrationsignal()).ok, true);
  assert.deepEqual(told, [["subject", "pdfjs"], ["signal", "pdfjs"]]);
});
