/* scheduler: the invariants (R14, R18–R20). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as scheduler from "../../../src/scheduler/index.mjs";
import { world, consumer, NOW } from "./fixture.mjs";

/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const field = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isThere(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** A list as the code iterates it: a value that is none throws a `TypeError`. @param {unknown} v @param {string} what
 *  @returns {readonly unknown[]} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what} is not iterable`); return v; };

/* the plane's own deployed configuration, its own file (R2) read as JSON with its comments and trailing commas removed */
/** @returns {unknown} */
const config = () => JSON.parse(readFileSync(fileURLToPath(new URL("../../../wrangler.jsonc", import.meta.url)), "utf8")
  .replace(/"(?:[^"\\]|\\.)*"|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m) => (m[0] === '"' ? m : "")).replace(/,\s*([}\]])/g, "$1"));

test("R14: the deployed configuration declares at most one cron trigger, the watchdog's every five minutes; the Durable Object's alarm is the one periodic mechanism", () => {
  const c = config();
  const crons = list((field(c, "triggers") && field(c, "triggers", "crons")) || [], "crons");
  assert.ok(crons.length <= 1, "one cron at most: the plane's watchdog (K4566)");
  for (const cron of crons) assert.equal(cron, "*/5 * * * *", "the watchdog's cycle is five minutes (R28, R29)");
  const objects = field(c, "durable_objects");
  const bindings = objects === undefined || objects === null ? undefined : field(objects, "bindings");
  assert.ok(isList(bindings) && bindings.some((b) => field(b, "class_name") === "Store"),
    "the plane runs in the Durable Object whose alarm this is");
  /* the configuration's environments, each read by its name as `Object.values` reads them */
  const envs = field(c, "env") || {};
  for (const env of Object.keys(envs).map((name) => field(envs, name)))
    assert.ok(list((field(env, "triggers") && field(env, "triggers", "crons")) || [], "crons").length <= 1);
});

test("R14: no consumer sets an alarm of its own: each firing and each arm sets the one alarm at most once, to the earliest wake", async () => {
  const { s, st } = world({ "ai-run-reap": { due: 1, wake: NOW + 30 }, "notice-sweep": { due: NOW, wake: NOW + 20 } });
  s.register("m", consumer("c", { key: "c", due: (n) => n, wake: NOW + 10 }));
  for (const act of [() => s.onAlarm(NOW), () => s.arm(NOW), () => s.start(NOW)]) {
    st.alarm = null; st.log.splice(0);
    await act();
    const sets = st.log.filter(([m]) => m === "setAlarm");
    assert.deepEqual(sets, [["setAlarm", NOW + 10]]);
  }
});

test("R18: it keeps no table and carries no check: it runs over a storage with no SQL, writing only the alarm and the probe value", async () => {
  const { s, st } = world({ "bias-debt": { due: NOW, wake: NOW + 5 } }, { SCHED_PROBE: JSON.stringify([{ name: "p", period: 9, fires: 1 }]) });
  assert.equal("sql" in st, false);
  await s.probeArm(NOW); await s.onAlarm(NOW); await s.arm(NOW); await s.start(NOW);
  const touched = new Set(st.log.map(([m, k]) => (k === undefined || typeof k === "number" ? m : `${m}:${k}`)));
  for (const x of touched) assert.ok(/^(getAlarm|setAlarm|deleteAlarm|get:sched_probe|put:sched_probe)$/.test(x), x);
  for (const name of Object.keys(scheduler))
    assert.doesNotMatch(name, /SCHEMA|CHECKS|TABLES|PURGE|migrate/i, `${name}: the module exports no schema, table or check`);
});

test("R19: it raises no queue item and holds no notification kind of its own: nothing it answers or exports is a kind", async () => {
  const { s } = world({ "ai-run-reap": { due: 1, tick: { reaped: [] } } });
  const r = await s.onAlarm(NOW);
  assert.equal(JSON.stringify(r).includes("\"kind\""), false);
  for (const [name, v] of Object.entries(scheduler))
    assert.doesNotMatch(`${name} ${typeof v === "object" ? JSON.stringify(v) : ""}`, /KIND|notification|queue item/i, name);
});

test("R20: no place is named in this module's behaviour or outward text; a consumer named after one is scheduled like any other", async () => {
  const places = /oakland|alameda|california|\bbay area\b|san francisco|berkeley|\bCA\b/i;
  /** @type {string[]} */
  const said = [];
  const { s } = world({ "ai-run-reap": { due: 1, throws: "tick" } }, { SCHED_PROBE: "[{\"name\":\"p\",\"period\":1,\"fires\":1}]" });
  said.push(JSON.stringify(await s.probeArm(NOW)), JSON.stringify(await s.onAlarm(NOW + 1)));
  said.push(JSON.stringify(s.register("m", null)), JSON.stringify(s.register("m", consumer("x", { key: "swept" }))));
  said.push(JSON.stringify(Object.entries(scheduler).map(([k, v]) => [k, typeof v === "function" ? "" : v])));
  for (const x of said) assert.doesNotMatch(x, places, x);
  const w = world();
  w.s.register("m", consumer("oakland-clock", { key: "oaklandclock", due: (n) => n, wake: NOW + 1, tick: { oaklandclock: 1 } }));
  w.s.register("m", consumer("springfield-clock", { key: "springfieldclock", due: (n) => n, wake: NOW + 1, tick: { springfieldclock: 1 } }));
  const r = await w.s.onAlarm(NOW);
  assert.deepEqual([r.oaklandclock, r.springfieldclock, r.nextAt], [1, 1, NOW + 1]);
});
