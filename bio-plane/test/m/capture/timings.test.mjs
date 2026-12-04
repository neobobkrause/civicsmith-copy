/* capture R73 (T51; K4226; acquisition R95): the `acquire` arm hands the handler's `timings` to acquisition's act as
   `opts.timings`, so a caller that stops waiting reads the stages that ran (control-plane R105). Only when one is given:
   nothing else the arm passes changes. At the module's interface through the ops map, with `acquire` recorded. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { captureOps } from "../../../src/capture/index.mjs";
/** @import { Capture, CaptureOps, Fields } from "../../../src/capture/index.mjs" */

/** The arm `name` of an ops map, run; a missing arm fails the test, as calling it would throw.
 *  @param {CaptureOps} ops @param {string} name */
const run = (ops, name) => { const arm = ops[name]; if (!arm) return assert.fail(`no ${name} arm`); return arm(); };

/* a stand-in for the store's acquire: records the opts it is called with and answers a fixed body */
const recording = () => {
  /** @type {Array<{body: unknown, opts: Fields | undefined}>} */
  const seen = [];
  const c = /** @type {Capture} the part these tests use: its env, its held copy and its acquire */ (/** @type {unknown} */ ({ env: {}, heldCopyToCompare: () => null, acquire: (/** @type {unknown} */ body, /** @type {Fields | undefined} */ opts) => { seen.push({ body, opts }); return { status: 200, body: { ok: true } }; } }));
  return { c, seen };
};
const url = new URL("http://x/acquire?cls=member&member=1&sessMember=member%3Aann&store=bio");

test("R73 (T51; K4226): the acquire arm passes a given timings object to acquire as opts.timings, the same object", async () => {
  const { c, seen } = recording();
  const timings = { started: 1, stages: {} };
  await run(captureOps(c, url, { locator: "https://s.example/p" }, c.env, { timings }), "acquire");
  assert.equal(seen.length, 1);
  const [first] = seen;
  assert.ok(first);
  assert.equal(first.opts?.timings, timings, "the caller's object reaches acquire unchanged");
  assert.deepEqual(first.body, { locator: "https://s.example/p" });
});

test("R73 (T51; K4226): with no timings handed in, acquire receives no timings key, and the other opts are as before (control)", async () => {
  const { c, seen } = recording();
  await run(captureOps(c, url, { locator: "https://s.example/p" }, c.env), "acquire");
  await run(captureOps(c, url, { locator: "https://s.example/p" }, c.env, {}), "acquire");
  for (const { opts } of seen) {
    assert.ok(opts, "acquire is handed its opts");
    assert.equal(Object.hasOwn(opts, "timings"), false, "no timings key is passed when none is given");
    assert.deepEqual(opts, { cls: "member", member: true, sessMember: "member:ann", storeName: "bio" });
  }
});
