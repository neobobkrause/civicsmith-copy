/* screens-entry, interface-shell R21 ("self-contained"): the page holds each screen function as its own text, so no function a screen
   serves may name a value the module declares at its own scope (S-1, re-walk 11: `setup`'s zone step named `ZONE_PATH`, the page threw
   a `ReferenceError` that the shell's read loop swallowed, and every part after the claim stayed "Still loading").
   Two checks over EVERY screen of `SCREENS`: (1) a probe runs each served function, and each function it is handed, where no name
   but the platform's own is in scope, and lists every other name it looks up; (2) every screen is drawn in each of its states from the
   served source and equals what the module's own functions draw. */
import test from "node:test";
import assert from "node:assert/strict";
import { toSource } from "../../../src/interface-shell/index.mjs";
import { SCREENS, scenes } from "./kit.mjs";

/** A function the probe found or was handed, made callable: the language knows a value found to be a function only as
 *  `Function`, whose call answers `any`, so the signature it is called with is stated here (a cast, R16: nothing else can be
 *  written). @param {Function} f @returns {(...args: unknown[]) => unknown} */
const callable = (f) => /** @type {(...args: unknown[]) => unknown} */ (f);
const ran = new WeakSet();
/** A value that answers anything: called, read, awaited, iterated or built, it gives itself back, and a function it is handed it runs
 *  (once: a timer that sets itself again is not run again).
 *  @returns {() => void} */
function ghost() {
  /** @type {() => void} */
  const g = new Proxy(function () {}, {
    get: (t, k) => (k === "then" || k === "catch" ? undefined : k === Symbol.toPrimitive ? /** @param {string} hint */ (hint) => (hint === "number" ? 0 : "") : k === Symbol.iterator ? function* () {} : g),
    apply: /** @param {() => void} t @param {unknown} self @param {unknown[]} args */ (t, self, args) => { for (const a of args) if (typeof a === "function" && !ran.has(a)) { ran.add(a); try { callable(a)(g, g, g); } catch {} } return g; },
    construct: () => g,
    has: () => true,
  });
  return g;
}
/** The names `fn` looks up that are neither its own nor the platform's (`globalThis`'s).
 *  @param {Function} fn @returns {Promise<string[]>} */
async function freeNames(fn) {
  /** @type {Set<string>} */
  const names = new Set();
  const scope = new Proxy({}, {
    has: (t, k) => { if (typeof k === "symbol" || k in globalThis) return false; names.add(k); return true; },
    get: (t, k) => (k === Symbol.unscopables ? undefined : ghost()),
  });
  // the function is made inside the scope object, as a script's function sees only the page's globals
  const made = callable(new Function("scope", "with (scope) { return (" + toSource(fn) + "); }"))(scope);
  // a bare ghost leaves a function at its first guard (`me.rootOfTrust !== true`): also run it where a signed founder with a handle stands
  const founder = { me: { session: true, member: "m1", handle: "rivera", rootOfTrust: true, administer: true }, data: {}, ui: {}, fragment: {}, session: {}, parts: {} };
  for (const args of [[ghost(), ghost(), ghost()], [founder, ghost(), ghost()], [ghost(), founder, ghost()]]) {
    try { if (typeof made !== "function") throw new TypeError("made is not a function"); await callable(made)(...args); } catch {}
  }
  return [...names];
}
/** Every function a screen serves, with where it sits.
 *  @param {unknown} v @param {string} at @returns {Generator<[string, Function], void, undefined>} */
function* functions(v, at) {
  if (typeof v === "function") yield [at, v];
  else if (Array.isArray(v)) {
    /** @type {readonly unknown[]} */
    const list = v;
    for (let i = 0; i < list.length; i++) yield* functions(list[i], at + "[" + i + "]");
  } else if (v && typeof v === "object") {
    /** @type {[string, unknown][]} */
    const pairs = Object.entries(v);
    for (const [k, x] of pairs) yield* functions(x, at + "." + k);
  }
}

test("interface-shell R21 control: the probe lists a module-scope name a served function looks up, and not its own names or the platform's", async () => {
  const MODULE_LEVEL = "@team/time_zone";
  assert.deepEqual(await freeNames(/** @param {{n?: unknown}} view */ function (view) { return { path: MODULE_LEVEL, n: Math.max(1, Number(view.n)), own: [1].map((x) => x) }; }), ["MODULE_LEVEL"]);
  assert.deepEqual(await freeNames({ f(/** @type {unknown} */ view) { const local = "x"; return String(local) + JSON.stringify(view); } }.f), []);
  assert.deepEqual(await freeNames(/** @param {unknown} a @param {unknown} b @param {unknown} c */ async function (a, b, c) { await a; return (() => MODULE_LEVEL)(); }), ["MODULE_LEVEL"], "inside a nested function too");
});

for (const screen of SCREENS) {
  test(`interface-shell R21 ${screen.id}: no function the screen serves names a value of the module's own scope (S-1)`, async () => {
    const found = [...functions(screen, screen.id)];
    assert.ok(found.length >= 2, "the screen serves reads and render at least");
    /** @type {[string, string[]][]} */
    const leaks = [];
    for (const [at, fn] of found) { const names = await freeNames(fn); if (names.length) leaks.push([at, names]); }
    assert.deepEqual(leaks, []);
  });
}

/* what is drawn once and differs in each world: the ten recovery codes and an invitation's link */
/** @param {string} html @returns {string} */
const drawn = (html) => String(html).replace(/\b[A-Z0-9]{5}(-[A-Z0-9]{5}){3}\b/g, "CODE").replace(/#invite=[^<"]*/g, "#invite=LINK");

test("interface-shell R21 R34: every screen drawn in each of its states from the served source equals what the module's own functions draw", async () => {
  for (const full of [true, false]) {
    const own = await scenes(full), page = await scenes(full, true);
    /** @type {("pages" | "acted")[]} */
    const kinds = ["pages", "acted"];
    for (const kind of kinds) {
      assert.equal(page[kind].length, own[kind].length);
      page[kind].forEach((p, i) => { const o = own[kind][i]; if (!o) return assert.fail(`${p.label}: no own drawing`); assert.equal(drawn(p.o.html), drawn(o.o.html), `${p.label} (${full ? "set up" : "bare"})`); });
    }
  }
});
