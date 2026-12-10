/* plane R77 L (fix round 5, B38; K4549): TRAFFIC NEVER POSTPONES A DUE ENTRY. On workerd under Miniflare with the real alarm: an `ocr` entry due now, whose passes take 2 s
   each (three passes), while requests reach the object every 4 s as a member's page polls `op=reading`. Each pass must begin within one tick of the entry's due time (the
   previous pass's end), whatever the traffic; the times are printed. Control: the same entry with no traffic. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { firstOfThree } from "./three-measurements.mjs";

/** A value read by member: the plane's own answer, read by member (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member of an answer by its path, read as `v.a.b` reads it: of undefined or null it throws a `TypeError`, as reading a
 *  member of either did (the plane's own answer, read back by its own tests, R2). @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (x === undefined || x === null) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = isThere(x) ? x[k] : undefined;   /* past the line above there is a value, so its member is read */
  }
  return x;
};
/** A list a value holds, its elements read member by member. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** A list the code below calls a list's method on; anything else throws a `TypeError`, as that call did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what} is not a function`); return v; };
/* The few members of Miniflare this file uses past its door (the tool's description of `miniflare` leaves the namespace's
   kind unresolved): a Durable Object namespace by its binding, a stub by an id from a name, and the stub's fetch, whose
   answer's JSON is read here. */
/** @typedef {{status: number, json(): Promise<unknown>, text(): Promise<string>}} StubAnswer */
/** @typedef {{fetch(url: string, init?: {method: string, body: string}): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => typeof v === "object" && v !== null && "get" in v && typeof v.get === "function" && "idFromName" in v && typeof v.idFromName === "function";
/** The store's namespace, as Miniflare answers it; one that is none throws the `TypeError` calling it did.
 *  @param {Miniflare} mf @returns {Promise<Namespace>} */
const storeNamespace = async (mf) => {
  /** @type {unknown} Miniflare's answer, whose kind its description leaves unresolved: guarded below */
  const ns = await mf.getDurableObjectNamespace("STORE");
  if (!isNamespace(ns)) throw new TypeError("ns.idFromName is not a function");
  return ns;
};
/** @param {number} ms @returns {Promise<void>} */
const pause = (ms) => new Promise((res) => setTimeout(res, ms));
/** One run: when the entry started, each pass's start after it, what the ledger left, and the requests made.
 *  @typedef {{started: unknown, passes: number[], left: unknown, requests: number}} Ran */

const ENTRY = fileURLToPath(new URL("./l75-entry.mjs", import.meta.url));
const boot = () => new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Held", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"], bindings: { INSTANCE_NAME: "l77t", VERSION: "test" },
  durableObjectsPersist: mkdtempSync(join(tmpdir(), "plane-l77t-")),
});
/** @param {boolean} traffic @returns {Promise<Ran>} */
async function run(traffic) {
  const mf = boot();
  try {
    const ns = await storeNamespace(mf), stub = ns.get(ns.idFromName("bio"));
    /** @param {string} path @returns {Promise<unknown>} the entry's own route's answer (R2) */
    const ask = async (path) => { const r = await stub.fetch(`http://do/${path}`); return JSON.parse(await r.text()); };
    await ask("l75/state?sha=" + "0".repeat(64));   /* the object is up */
    const started = await ask(`l75/ocr?sha=${"e".repeat(64)}&ms=2000`);
    /** @type {unknown} */
    let s;
    let n = 0;
    for (let i = 0; i < 90; i++) {
      s = await ask("l75/passes");
      if (Number(at(s, "passes", "length")) >= 3 && !at(s, "pending", "length")) break;   /* `>=` with a number reads its side as a number */
      if (traffic) { await ask("owedwork?cls=member&viewer=member:ann"); n++; await pause(4000); } else await pause(500);
    }
    /* `-` reads each side as a number, as `Number` does */
    return { started: at(started, "at"), passes: list(at(s, "passes"), "s.passes.map").map((t) => Number(t) - Number(at(started, "at"))), left: at(s, "pending", "length"), requests: n };
  } finally { await mf.dispose(); }
}
test("R77 L (B38): an `ocr` entry due now is worked pass after pass within one tick of its due time while requests reach the object every 4 s; the same with none", { timeout: 400_000 }, async () => {
  /* each measurement boots its own planes (`run`), so each is the work done again; the gap between passes is the bar, the count and the end are not (`three-measurements.mjs`) */
  await firstOfThree(async (nth) => {
    const quiet = await run(false), busy = await run(true);
    console.log(`# L77 traffic, measurement ${nth + 1}: quiet ${JSON.stringify(quiet.passes)} ms; every 4 s (${busy.requests} requests) ${JSON.stringify(busy.passes)} ms`);
    /** @type {[string, Ran][]} */
    const runs = [["quiet", quiet], ["busy", busy]];
    for (const [name, r] of runs) {
      assert.equal(r.passes.length, 3, `${name}: three passes (${JSON.stringify(r.passes)})`);
      assert.equal(r.left, 0, `${name}: the entry ended`);
    }
    return runs;
  }, (runs) => {
    for (const [name, r] of runs) for (const [i, t] of r.passes.entries())
      if (i && !(t - Number(r.passes[i - 1]) < 2000 + 2500)) return `${name}: pass ${i + 1} began ${t - Number(r.passes[i - 1])} ms after the last began (a pass takes 2000)`;
    return null;
  });
});
