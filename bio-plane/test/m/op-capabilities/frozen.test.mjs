/* op-capabilities: frozen data, no import, no I/O, no place (R2). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { needsRows } from "../../../src/op-capabilities/index.mjs";
/** @import { Capability } from "../../../src/op-capabilities/index.mjs" */

const SRC = new URL("../../../src/op-capabilities/index.mjs", import.meta.url);

test("R2: the answer is frozen data — frozen, a plain object, refusing a write, and a second independent load answers byte-identical rows", async () => {
  const rows = needsRows();
  assert.ok(Object.isFrozen(rows));
  assert.equal(Reflect.getPrototypeOf(rows), Object.prototype);
  /** @type {{ [op: string]: Capability | null }} a writable view, to show the frozen answer refuses a write */
  const writable = rows;
  assert.throws(() => { writable.promote = null; }, TypeError);
  assert.throws(() => { writable.newop = "contribute"; }, TypeError);
  /** @type {typeof import("../../../src/op-capabilities/index.mjs")} a second, independent load */
  const again = await import("../../../src/op-capabilities/index.mjs?second");
  assert.notEqual(again.needsRows(), rows);
  assert.equal(JSON.stringify(again.needsRows()), JSON.stringify(rows));
});

test("R2: the module imports nothing", () => {
  const text = readFileSync(SRC, "utf8");
  assert.doesNotMatch(text, /^\s*import\b/m);
  assert.doesNotMatch(text, /\bimport\s*\(/);
  assert.doesNotMatch(text, /\brequire\s*\(/);
});

test("R2: importing it and calling needsRows touches no network, clock, randomness, timer or environment", async () => {
  /** @type {string[]} */
  const touched = [];
  const saved = { fetch: globalThis.fetch, now: Date.now, random: Math.random, setTimeout: globalThis.setTimeout,
                  setInterval: globalThis.setInterval, getRandomValues: crypto.getRandomValues, env: process.env };
  const trap = (/** @type {string} */ name) => () => { touched.push(name); throw new Error(`R2: ${name}`); };
  const RealDate = Date;
  try {
    globalThis.fetch = trap("fetch");
    globalThis.setTimeout = trap("setTimeout");
    globalThis.setInterval = trap("setInterval");
    Math.random = trap("Math.random");
    crypto.getRandomValues = trap("getRandomValues");
    Date.now = trap("Date.now");
    globalThis.Date = new Proxy(RealDate, { construct() { touched.push("new Date"); throw new Error("R2"); },
                                            apply() { touched.push("Date()"); throw new Error("R2"); } });
    const runtimeOwn = (/** @type {string} */ k) => k === "WATCH_REPORT_DEPENDENCIES" || k.startsWith("NODE_");
    process.env = new Proxy({}, { get(_, k) { if (typeof k === "string" && !runtimeOwn(k)) touched.push(`env.${k}`); return undefined; } });
    /** @type {typeof import("../../../src/op-capabilities/index.mjs")} a fresh load, evaluated under the traps */
    const m = await import("../../../src/op-capabilities/index.mjs?r2");
    m.needsRows(); m.needsRows();
  } finally {
    globalThis.fetch = saved.fetch; Math.random = saved.random; globalThis.setTimeout = saved.setTimeout;
    globalThis.setInterval = saved.setInterval; crypto.getRandomValues = saved.getRandomValues;
    process.env = saved.env; globalThis.Date = RealDate; RealDate.now = saved.now;
  }
  assert.deepEqual(touched, []);
});

test("R2: no place is named in a row or a comment", () => {
  const PLACE = /\b(oakland|alameda|california|berkeley|san francisco|bay area|city of|county of|state of)\b/i;
  for (const [op, cap] of Object.entries(needsRows())) assert.doesNotMatch(`${op} ${cap}`, PLACE);
  const text = readFileSync(SRC, "utf8");
  for (const line of text.split("\n")) assert.doesNotMatch(line, PLACE, line.slice(0, 120));
});
