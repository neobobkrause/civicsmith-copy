/* Fix round 9 (G118b; K4853) at the module's interface: R104 the fleet's versions are asked at most once a minute for the whole copy,
   not once a minute per isolate. A Worker is served from many isolates, so two different environments stand for two isolates here, over
   one object (one storage, one clock). The bindings count their calls across both. The walker's case (re-walk 8 A, G118): six of ten
   `op=bootstrap` calls 2.5 s apart paid the fleet's ask (`fleet;dur` 423-662 ms), the other four were kept: the calls that missed reached
   an isolate that held no entry. The log (R-LOG): `isolate` states which isolate answered. */
import test from "node:test";
import assert from "node:assert/strict";
import { boot, stubOver, io, read } from "./fixture.mjs";
import { bootstrapReport, PARTS_KEPT_MS, BOOTSTRAP_FACT_KEYS } from "../../../src/setup.mjs";
/** @import { RoomStub, BootstrapEnv, BootstrapCaller, TimingSink } from "../../../src/setup.mjs" */

/** A fleet binding this stand-in counts the calls of. @typedef {"AGENT_WORKER" | "FILE_SCANNER"} FleetBinding */
/** What a test adds to `bootstrapReport`'s options beside the stub and the door's functions.
 *  @typedef {{caller?: BootstrapCaller | null, stateTiming?: TimingSink, now?: () => number}} AskExtra */
/** One timing the sink was handed. @typedef {{name: string, ms: number, desc: string | undefined}} TimingSeen */

const SECOND = 1000;
const storeAnswer = { claimed: false, rearmed: false, consumedAt: null, storeVersion: "s-1" };
const PARTS = ["part_signin", "part_scanner", "part_safe_view"];

/* The fleet as bindings: each counts its calls, whichever isolate's environment asked; `hang` makes an environment's bindings never answer. */
function fleet() {
  const calls = { AGENT_WORKER: 0, FILE_SCANNER: 0 };
  /** @param {FleetBinding} binding @param {string} name @param {{readonly [key: string]: unknown}} [extra] @param {boolean} [hang] */
  const member = (binding, name, extra = {}, hang = false) => ({
    async fetch() {
      calls[binding] += 1;
      if (hang) await new Promise(() => {});
      return Response.json({ name, version: "1.0.0", ...extra });
    },
  });
  /* each call is a new isolate's environment: its own object, its own bindings, the shared counters */
  return { calls, env: (/** @type {{hang?: boolean}} */ { hang = false } = {}) => ({ VERSION: "plane-9",
    AGENT_WORKER: member("AGENT_WORKER", "agent-worker", { runner: true }, hang), FILE_SCANNER: member("FILE_SCANNER", "file-scanner", {}, hang) }) };
}
/** A clock at `start` that a test advances. @param {number} start */
const clockAt = (start) => { let t = start; const now = () => t; now.advance = (/** @type {number} */ ms) => { t += ms; }; return now; };

/* One object, answering through this module's own frame; every path the Worker visits is recorded with its method. */
/** @param {() => number} now @param {{readonly [dep: string]: unknown}} [more] @param {string[]} [silent] */
async function theObject(now, more = {}, silent = []) {
  const w = await boot({ env: { INSTANCE_NAME: "river-town" }, now, more });
  /** @type {string[]} */
  const paths = [];
  const inner = stubOver(w.m, { bootstrap: () => storeAnswer }, { silent });
  /** @type {RoomStub} */
  const stub = { fetch: async (input, init) => { const req = input instanceof Request ? input : new Request(input, init);
    paths.push(new URL(req.url).pathname.slice(1) + (req.method === "POST" ? " POST" : "")); return inner.fetch(req, init); } };
  return { w, stub, paths };
}
/** The body of a bootstrap answer. @param {BootstrapEnv} env @param {RoomStub} stub @param {AskExtra} [extra] */
const ask = async (env, stub, extra = {}) => (await read(await bootstrapReport(env, "fp", { stub, ...io, ...extra }))).body;
/** An answer's fields. @param {unknown} v @returns {v is {readonly [field: string]: unknown}} */
const isFields = (v) => typeof v === "object" && v !== null;
/** The body of a bootstrap answer whose fields a test reads (each such answer is an object of them).
 *  @param {BootstrapEnv} env @param {RoomStub} stub @param {AskExtra} [extra] @returns {Promise<{readonly [field: string]: unknown}>} */
const askFields = async (env, stub, extra = {}) => {
  const body = await ask(env, stub, extra);
  assert.ok(isFields(body));
  return body;
};
/** The door's `result`, from an envelope that carries one: each route read here answers an object.
 *  @param {Response} res @returns {Promise<object>} */
const resultOf = async (res) => {
  const j = (await read(res)).body;
  assert.ok(j && typeof j === "object" && "result" in j && j.result && typeof j.result === "object");
  return j.result;
};

test("R104 two different environments (two isolates) over one object within a minute ask each fleet binding once in all; past the minute, once more", async () => {
  const now = clockAt(Date.parse("2026-10-24T10:00:00Z"));
  const { stub } = await theObject(now);
  const f = fleet();
  const member = { caller: { viewer: "ada" } };
  const first = await askFields(f.env(), stub, { now, ...member });
  now.advance(2.5 * SECOND);
  const second = await askFields(f.env(), stub, { now, ...member });
  assert.deepEqual(f.calls, { AGENT_WORKER: 1, FILE_SCANNER: 1 }, "red before the fix: 2 each, one ask for each isolate");
  assert.deepEqual([first.part_signin, first.part_scanner, first.part_safe_view], [true, true, true]);
  for (const k of PARTS) assert.equal(second[k], first[k], `${k}: the second isolate states the first's`);
  /* a third and a fourth isolate, still inside the minute counted from the ask, ask nothing */
  now.advance(50 * SECOND);
  await ask(f.env(), stub, { now, ...member });
  assert.deepEqual(f.calls, { AGENT_WORKER: 1, FILE_SCANNER: 1 }, "52.5 s after the ask");
  now.advance(10 * SECOND);
  await ask(f.env(), stub, { now, ...member });
  assert.deepEqual(f.calls, { AGENT_WORKER: 2, FILE_SCANNER: 2 }, "past 60 s after the ask: once more, in all");
  now.advance(5 * SECOND);
  await ask(f.env(), stub, { now, ...member });
  assert.deepEqual(f.calls, { AGENT_WORKER: 2, FILE_SCANNER: 2 }, "and the new ask is kept for the next isolate");
  assert.equal(PARTS_KEPT_MS, 60_000);
});

test("R104 an isolate that finds the object's keep does not wait for the fleet (its bindings never answer), states fleet;dur 0, and reads it in the visit a signed-in caller already makes", async () => {
  const now = clockAt(Date.parse("2026-10-24T10:00:00Z"));
  const { stub, paths } = await theObject(now);
  const f = fleet();
  await ask(f.env(), stub, { now, caller: { cls: "admin" } });
  paths.length = 0;
  /** @type {[string, number][]} */
  const entries = [];
  const t0 = Date.now();
  const second = await Promise.race([
    ask(f.env({ hang: true }), stub, { now, caller: { cls: "admin" }, stateTiming: (name, ms) => entries.push([name, ms]) }),
    new Promise((r) => setTimeout(() => r("waited"), 1500)),
  ]);
  assert.notEqual(second, "waited", "the second isolate waited for a fleet that never answers");
  assert.ok(Date.now() - t0 < 1000);
  assert.equal(second.part_scanner, true);
  const fleetEntry = entries.find(([n]) => n === "fleet");
  assert.ok(fleetEntry);
  assert.equal(fleetEntry[1], 0, "kept: fleet;dur is 0");
  /* the hop count of a signed-in caller does not grow: /bootstrap and one /bootstrapfacts, no write */
  assert.deepEqual(paths.slice().sort(), ["bootstrap", "bootstrapfacts"]);
  for (const k of BOOTSTRAP_FACT_KEYS) assert.ok(k in second, k);
});

test("R104 the object keeps three flat values with the object's own time: refused if anything else; past the minute by the object's clock it keeps none; the route answers the parts alone when asked", async () => {
  const now = clockAt(Date.parse("2026-10-24T10:00:00Z"));
  const w = await boot({ now });
  assert.equal(w.m.keptFleetParts(), null, "none kept yet");
  assert.deepEqual(w.m.keepFleetParts({ part_signin: true, part_scanner: false, part_safe_view: null }), { ok: true });
  now.advance(7 * SECOND);
  assert.deepEqual(w.m.keptFleetParts(), { part_signin: true, part_scanner: false, part_safe_view: null, age_ms: 7000 });
  for (const bad of [null, "x", [], {}, { part_signin: true }, { part_signin: "yes", part_scanner: true, part_safe_view: true },
    { part_signin: { a: 1 }, part_scanner: true, part_safe_view: true }]) {
    assert.equal(w.m.keepFleetParts(bad).ok, false, JSON.stringify(bad));
  }
  const keptStill = w.m.keptFleetParts();
  assert.ok(keptStill);
  assert.equal(keptStill.age_ms, 7000, "a refused keep changes nothing");
  /* extra keys are not kept */
  assert.deepEqual(w.m.keepFleetParts({ part_signin: false, part_scanner: false, part_safe_view: false, secret: "x" }), { ok: true });
  const keptNow = w.m.keptFleetParts();
  assert.ok(keptNow);
  assert.deepEqual(Object.keys(keptNow).sort(), [...PARTS, "age_ms"].sort());
  now.advance(PARTS_KEPT_MS);
  assert.equal(w.m.keptFleetParts(), null, "past the minute");
  /* the route: the default answer is unchanged; the parts are asked for, and then none of the seven is answered */
  w.m.keepFleetParts({ part_signin: true, part_scanner: true, part_safe_view: true });
  const stub = stubOver(w.m, { bootstrap: () => storeAnswer });
  const plain = await resultOf(await stub.fetch("http://do/bootstrapfacts"));
  assert.equal("kept_parts" in plain, false);
  assert.deepEqual(Object.keys(plain).sort(), [...BOOTSTRAP_FACT_KEYS].sort());
  const only = await resultOf(await stub.fetch("http://do/bootstrapfacts?facts=0&parts=1"));
  assert.deepEqual(Object.keys(only), ["kept_parts"]);
  assert.ok("kept_parts" in only);
  assert.deepEqual(only.kept_parts, { part_signin: true, part_scanner: true, part_safe_view: true, age_ms: 0 });
  /* a write that is no keep is read as the facts: a body with no `keep` writes nothing */
  const post = await stub.fetch(new Request("http://do/bootstrapfacts?facts=0&parts=1", { method: "POST", body: JSON.stringify({ keep: { part_signin: "x" } }) }));
  const notKept = await resultOf(post);
  assert.ok("ok" in notKept);
  assert.equal(notKept.ok, false);
});

test("R104 (K4870) a stranger keeps per isolate and makes no visit to the object for it, told none of the seven; a fleet bound to nothing is not told to the object; an object that does not answer the keep costs only a later ask", async () => {
  const now = clockAt(Date.parse("2026-10-24T10:00:00Z"));
  const { stub, paths } = await theObject(now);
  const f = fleet();
  const member = { caller: { viewer: "ada" } };
  await ask(f.env(), stub, { now, ...member });
  paths.length = 0;
  const stranger = await askFields(f.env(), stub, { now });
  for (const k of BOOTSTRAP_FACT_KEYS) assert.equal(k in stranger, false, k);
  assert.deepEqual(paths, ["bootstrap"], "a stranger's one visit is the one the call always made");
  assert.deepEqual(f.calls, { AGENT_WORKER: 2, FILE_SCANNER: 2 }, "a stranger's isolate asks for itself, and tells the object nothing");
  /* no member bound: the ask is answered at once, UNBOUND, and the object is not written */
  const bare = await theObject(now);
  const none = await askFields({ VERSION: "plane-9" }, bare.stub, { now, ...member });
  assert.deepEqual([none.part_signin, none.part_scanner, none.part_safe_view], [false, false, false]);
  assert.equal(bare.paths.some((p) => p.endsWith("POST")), false, "nothing to keep");
  /* an object that does not answer the keep: the answer is whole, and the next isolate asks again */
  const deaf = await theObject(now, {}, []);
  /** @type {RoomStub} */
  const dumbStub = { fetch: (input, init) => { const req = input instanceof Request ? input : new Request(input, init);
    return req.method === "POST" ? Promise.resolve(new Response("boom", { status: 500 })) : deaf.stub.fetch(req); } };
  const g = fleet();
  const a = await askFields(g.env(), dumbStub, { now, ...member });
  assert.equal(a.part_scanner, true);
  const b = await askFields(g.env(), dumbStub, { now, ...member });
  assert.equal(b.part_scanner, true);
  assert.deepEqual(g.calls, { AGENT_WORKER: 2, FILE_SCANNER: 2 }, "the keep was not written, so the second isolate asked");
});

test("R104 the same environment keeps its first look: ten calls 2.5 s apart on one isolate ask once and tell the object once", async () => {
  const now = clockAt(Date.parse("2026-10-24T10:00:00Z"));
  const { stub, paths } = await theObject(now);
  const f = fleet();
  const env = f.env();
  for (let i = 0; i < 10; i += 1) { await ask(env, stub, { now, caller: { viewer: "ada" } }); now.advance(2.5 * SECOND); }
  assert.deepEqual(f.calls, { AGENT_WORKER: 1, FILE_SCANNER: 1 });
  assert.equal(paths.filter((p) => p === "bootstrapfacts").length, 10, "a signed-in call's one visit for the viewer's keys, as before: the keep adds no read of its own");
  assert.equal(paths.filter((p) => p === "bootstrapfacts POST").length, 1, "and written once");
});

test("R104 R-LOG the isolate entry: an id made once per isolate, present on every answer including a store that does not answer, stable across environments of one isolate, with the isolate's age", async () => {
  const now = clockAt(Date.parse("2026-10-24T10:00:00Z"));
  const { stub } = await theObject(now);
  const f = fleet();
  /** @type {TimingSeen[]} */
  const seen = [];
  /** @param {string} name @param {number} ms @param {string} [desc] */
  const stateTiming = (name, ms, desc) => seen.push({ name, ms, desc });
  await ask(f.env(), stub, { now, stateTiming });
  const iso = seen.filter((e) => e.name === "isolate");
  assert.equal(iso.length, 1, "one isolate entry");
  const first = iso[0];
  assert.ok(first);
  assert.ok(typeof first.desc === "string");
  assert.match(first.desc, /^[0-9a-f]{8}$/);
  assert.ok(Number.isInteger(first.ms) && first.ms >= 0);
  assert.equal(seen.some((e) => e.name.startsWith("isolate-")), false, "one entry for it, not one named for each isolate (K4870)");
  /* a later answer, on another environment of the same isolate, states the same id and a larger age */
  now.advance(30 * SECOND);
  seen.length = 0;
  await ask(f.env(), stub, { now, stateTiming });
  const again = seen.find((e) => e.name === "isolate");
  assert.ok(again);
  assert.equal(again.desc, first.desc, "one id for the isolate's life");
  assert.ok(again.ms >= first.ms + 30_000 - 1);
  /* a store that does not answer still states it */
  seen.length = 0;
  const silent = { fetch: async () => new Response("boom", { status: 500 }) };
  const r = await bootstrapReport(f.env(), "fp", { stub: silent, ...io, stateTiming, now });
  assert.equal(r.status, 502);
  const silentIsolate = seen.find((e) => e.name === "isolate");
  assert.ok(silentIsolate);
  assert.equal(silentIsolate.desc, first.desc);
  /* a sink that takes two arguments, or throws, never fails the report */
  assert.equal((await askFields(f.env(), stub, { now, stateTiming: (n, m) => { void n; void m; } })).ok, true);
  assert.equal((await askFields(f.env(), stub, { now, stateTiming: () => { throw new Error("sink"); } })).ok, true);
});
