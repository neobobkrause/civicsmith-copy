/* control-plane R129 (fix round 8, G106; K4428, K4817; R-LOG, R-CLOCK, R-NOLOAD; amends R121): EACH ACQUIRE AND UPLOAD IS LOGGED WHOLE, AND A FIRST CAPTURE IS TIMED WITH NO TICK RUNNING.
   Cause unknown (the walker's first web capture was answered after 42.8 s and nothing reproduces it): the door names what it can see. `acquire`'s answer's
   `timings.door` carries `cold: {isolate_ms, object_ms}` (the ages of this Worker isolate and of the object at the request), and the door writes, for every
   `acquire` and `captureupload`, a `request_start` line BEFORE it asks the object (Workers Logs lost the tail of a long firing's lines, so the line that says a request
   began must already be out) and a `request_done` line AFTER: `{event, op, total_ms, stages, door, queued_ms, isolate_ms, object_ms}`, `queued_ms` the object route's
   `do-` less its `in-`. A line is counts and instants; it holds no credential, member, address or name. The object states its age in a module-stated
   `server-timing: object-age;dur=<ms>` (R128); until it does, `object_ms` is null. The second half runs the first web capture of a host never seen, on a fresh
   object with no tick, through the real plane, timed by the test's own clock outside the object (R-CLOCK). */
import "../../sandbox.mjs";
import { test, after, mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { M, world, call, defaultHooks } from "./harness.mjs";
/** @import { RequestInit, Response as MfResponse } from "miniflare" */

/** A value the plane's door answered or logged, read as a record by member (the plane's own, read back by its own tests).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} the plane's own JSON */ (v);
/** A member of an answer by its path, read as `v.a.b` reads it (a member of a missing value throws as it did).
 * @param {unknown} v
 * @param {...string} path
 * @returns {unknown}
 */
const at = (v, ...path) => path.reduce((o, k) => rec(o)[k], v);
/** The store's stub the door hands a gated op's hook, as the hooks here ask it: its `fetch`.
 * @typedef {{fetch(url: string, init: {method: string, body: string}): Promise<unknown>}} Stub
 */
/** @param {unknown} v @returns {v is Stub} */
const isStub = (v) => typeof rec(v).fetch === "function";
/** The stub of a hook's context, `ctx.stub`; a context with none, or one whose stub has no `fetch`, throws a TypeError, as calling it did.
 * @param {unknown} ctx
 * @returns {Stub}
 */
const stubOf = (ctx) => {
  const stub = at(ctx, "stub");
  if (!isStub(stub)) throw new TypeError("ctx.stub.fetch is not a function");
  return stub;
};

const SHA = "d".repeat(64);
/** @param {number} ms @returns {Promise<void>} */
const later = (ms) => new Promise((r) => setTimeout(r, ms));
/** @type {unknown[]} the events of the lines under test */
const EVENTS = ["request_start", "request_done", "marker"];

/* the structured lines `console.log` receives while `run` goes, in order; anything else printed is left to the real console */
/** @param {() => Promise<unknown>} run @returns {Promise<unknown[]>} */
async function logged(run) {
  const real = console.log;
  /** @type {unknown[]} */
  const lines = [];
  /* the one member this file replaces, put back by `restoreAll` */
  mock.method(console, "log", (/** @type {unknown[]} */ ...a) => {
    /** @type {unknown} the door's own structured line */
    let o = null;
    try { o = a.length === 1 && typeof a[0] === "string" ? JSON.parse(a[0]) : null; } catch { o = null; }
    if (o && EVENTS.includes(at(o, "event"))) lines.push(o); else real(...a);
  });
  try { await run(); } finally { mock.restoreAll(); }
  return lines;
}
/** @param {number | null} age @param {number} [ms] */
const stating = (age, ms = 40) => new Response(JSON.stringify({ ok: true, result: { ok: true, document: { capture: { sha256: SHA } } } }),
  { headers: { "server-timing": `object;dur=${ms}${age === null ? "" : `, object-age;dur=${age}`}`, "content-type": "application/json" } });
/* control-plane's harness hands its answerer the store request it recorded, of no kind it states: read by member */
/** @param {(c: unknown) => Response | null} [inner] */
const marked = (inner) => (/** @type {unknown} */ c) => { if (at(c, "route") === "acquire" || at(c, "route") === "captureupload") console.log(JSON.stringify({ event: "marker", route: at(c, "route") })); return inner ? inner(c) : null; };
/** @param {number} [bound] */
const hooksFor = (bound) => ({ ...defaultHooks(), ...(bound ? { acquireBoundMs: bound } : {}), async gatedOp(/** @type {unknown} control-plane's hook context, of no kind it states */ ctx) {
  if (at(ctx, "op") !== "acquire") return undefined;
  await stubOf(ctx).fetch("http://x/acquire", { method: "POST", body: "{}" });
  await later(10);
  // fixtures-own: synthetic a gated op's body, only the door's phase timing is under test, not what the answer says
  return M.json({ ok: true, result: { ok: true, done: true } });
} });

test("R129 (G106): an `acquire` writes `request_start` before the object is asked and `request_done` after, each with its fields, and the line holds no credential, member or address", async () => {
  const w = world({ answer: marked((c) => (at(c, "route") === "acquire" ? stating(300000) : null)) });
  const lines = await logged(async () => {
    const r = await call(w.env, { op: "acquire", token: w.S.ann, method: "POST", hooks: hooksFor(), body: { locator: "https://example.org/secret-path?k=zzz" } });
    assert.equal(r.status, 200, r.text);
  });
  assert.deepEqual(lines.map((l) => at(l, "event")), ["request_start", "marker", "request_done"], "the start line is out before the object is reached");
  const [start, , done] = lines;
  assert.equal(at(start, "op"), "acquire");
  assert.ok(Number.isFinite(at(start, "isolate_ms")) && Number(at(start, "isolate_ms")) >= 0, `isolate_ms: ${at(start, "isolate_ms")}`);
  assert.equal(at(start, "object_ms"), null, "nothing has yet stated the object's age at the start");
  assert.equal(at(done, "op"), "acquire");
  for (const k of ["total_ms", "queued_ms", "isolate_ms"]) assert.ok(Number.isFinite(at(done, k)) && Number(at(done, k)) >= 0, `${k}: ${at(done, k)}`);
  assert.equal(at(done, "object_ms"), 300000, "the age the object stated");
  assert.equal(typeof at(done, "stages"), "object");
  assert.deepEqual(Object.keys(rec(at(done, "door"))).sort(), ["acquire", "cold", "promote", "reading"]);
  assert.deepEqual(Object.keys(rec(at(done, "door", "cold"))).sort(), ["isolate_ms", "object_ms"]);
  assert.ok(at(done, "door", "acquire") && Number(at(done, "door", "acquire", "elapsed_ms")) >= 0, "the phase the object was asked in");
  for (const l of lines) {
    const text = JSON.stringify(l);
    assert.equal(text.includes(w.S.ann), false, "no credential");
    assert.equal(/example\.org|secret-path|zzz|ann/.test(text), false, `no address or name: ${text}`);
  }
});

test("R129 (G106): `captureupload` writes the same two lines, the start before the object is asked", async () => {
  const w = world({ answer: marked() });
  const lines = await logged(async () => {
    const r = await call(w.env, { op: "captureupload", token: w.S.ann, method: "POST", params: { statement: "s", name: "n" }, body: "bytes" });
    assert.equal(r.status, 200, r.text);
  });
  assert.deepEqual(lines.map((l) => at(l, "event")), ["request_start", "marker", "request_done"]);
  assert.equal(at(lines[2], "op"), "captureupload");
  assert.equal(at(lines[2], "object_ms"), null, "the object stated no age");
  assert.ok(Number.isFinite(at(lines[2], "queued_ms")) || at(lines[2], "queued_ms") === null);
});

test("R129 (G106): a stopped `acquire` carries `timings.door.cold` with both ages (the object's null when it states none); an answer in time carries no timings", async () => {
  const stuck = { ...defaultHooks(), acquireBoundMs: 120, async gatedOp(/** @type {unknown} control-plane's hook context, of no kind it states */ ctx) {
    if (at(ctx, "op") !== "acquire") return undefined;
    await stubOf(ctx).fetch("http://x/acquire", { method: "POST", body: "{}" });
    await later(1000);
    return M.json({ ok: true, result: { ok: true } });
  } };
  /** @type {[number | null, number | null][]} the object's stated age, and the age the answer carries */
  const ages = [[7000, 7000], [null, null]];
  for (const [age, expected] of ages) {
    const w = world({ answer: (/** @type {unknown} */ c) => (at(c, "route") === "acquire" ? stating(age) : at(c, "route") === "acquiretimings" ? new Response(JSON.stringify({ ok: true, result: { ok: true, stageTimes: null } })) : null) });
    const late = await call(w.env, { op: "acquire", token: w.S.ann, method: "POST", hooks: stuck, body: { locator: "https://example.org/x" } });
    assert.equal(late.status, 504, late.text);
    const cold = at(late.json, "timings", "door", "cold");
    assert.ok(cold, "cold is there");
    assert.ok(Number.isFinite(at(cold, "isolate_ms")) && Number(at(cold, "isolate_ms")) >= 0, `the isolate's age: ${at(cold, "isolate_ms")}`);
    assert.equal(at(cold, "object_ms"), expected);
  }
  const w = world({ answer: (/** @type {unknown} */ c) => (at(c, "route") === "acquire" ? stating(1) : null) });
  const quick = await call(w.env, { op: "acquire", token: w.S.ann, method: "POST", hooks: hooksFor(2000), body: { locator: "https://example.org/small" } });
  assert.equal(quick.status, 200, quick.text);
  assert.equal(at(quick.json, "timings"), undefined, "an answer in time carries no timings (R121)");
});

test("R129 control (G106): no other op writes a request line, and a refused `acquire` (no session) writes none for the object it never reached", async () => {
  const w = world();
  const lines = await logged(async () => {
    await call(w.env, { op: "projectlist", token: w.S.ann });
    await call(w.env, { op: "whoami", token: w.S.ann });
    await call(w.env, { path: "/version" });
  });
  assert.equal(lines.length, 0, JSON.stringify(lines));
  const refused = await logged(async () => { await call(w.env, { op: "acquire", method: "POST", body: { locator: "https://example.org/x" } }); });
  assert.equal(refused.filter((l) => at(l, "event") === "request_start").length, 0, "the object was not asked, so no request began");
});

/* ---- the first web capture of a host never seen, on a fresh object, with no tick (review2 G5): the test's own clock ---- */

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ADM = "adm-r8phase-0123456789abcdef", PASSWORD = "the founder's long password, round eight", ORIGIN = "https://group.example";
const PAGE = new TextEncoder().encode("<!doctype html><html><head><title>A scripted page</title></head><body><p>The clerk stamped the contract before the vote.</p></body></html>");
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-r8phase-0123456789abcdef", PROBE_TOKEN: "prb-r8phase-0123456789abcdef", VERSION: "4.7.8",
              INSTANCE_NAME: "r8phase-town", GOVERNOR_APPETITE_PER_MIN: "600000", GOVERNOR_SUBRESOURCE_STAGGER_MS: "0" },
  outboundService: () => new Response(PAGE, { headers: { "content-type": "text/html", "content-length": String(PAGE.length) } }),
});
after(() => mf.dispose());
/** @param {string} url @param {RequestInit<{}>} [init] */
const plane = (url, init = {}) => mf.dispatchFetch(new URL(url, ORIGIN).href, init);
/* each metric of the answer's Server-Timing by name, its parameters by name (a split answers one part at least, so the defaults never apply) */
/** @param {MfResponse} res */
const metrics = (res) => Object.fromEntries((res.headers.get("server-timing") || "").split(",").map((m) => m.trim()).filter(Boolean).map((m) => {
  const [name = "", ...ps] = m.split(";");
  /** @type {[string, string | undefined][]} */
  const params = ps.map((p) => { const [k = "", v] = p.split("="); return [k, v]; });
  /* the parameters by name, as `Object.fromEntries(params)` gathers them */
  /** @type {{[param: string]: string | undefined}} */
  const byName = {};
  for (const [k, v] of params) byName[k] = v;
  /** @type {[string, {[param: string]: string | undefined}]} */
  const metric = [name, byName];
  return metric;
}));

test("R129 (G106, review2 G5): the first web capture of a host never seen, on a fresh object with no tick, is answered within the 15 s bar by the test's own clock; the object's wait (`do-acquire` less `in-acquire`) is reported, not bounded", { timeout: 300000 }, async () => {
  await (await plane("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) })).arrayBuffer();
  const signed = await (await plane("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(at(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  const auth = { authorization: `Bearer ${at(signed, "result", "token")}`, "content-type": "application/json" };
  const t0 = Date.now();
  const res = await plane("/api/?op=acquire", { method: "POST", headers: { authorization: auth.authorization, "content-type": auth["content-type"] }, body: JSON.stringify({ locator: "https://first-seen-host.example/walk?rw=r8" }) });
  const wall = Date.now() - t0;
  const body = await res.json();
  assert.equal(res.status, 200, JSON.stringify(body).slice(0, 500));
  assert.ok(wall < 15000, `answered in ${wall} ms by the test's own clock (K4354's bar)`);
  const m = metrics(res);
  const queued = m["do-acquire"] && m["in-acquire"] ? Number(m["do-acquire"].dur) - Number(m["in-acquire"].dur) : null;
  console.log(`G106: first capture of a never-seen host: wall ${wall} ms; do-acquire ${m["do-acquire"]?.dur ?? "-"} less in-acquire ${m["in-acquire"]?.dur ?? "-"} = ${queued} ms (reported, not asserted)`);
  assert.ok(m.acquire && Number.isFinite(Number(m.acquire.dur)), "the door states its own time for the op");
  /* a second capture of another path of the same host on the now-warm object is answered too (the walker's later presses took 5-7 s) */
  const t1 = Date.now();
  const again = await plane("/api/?op=acquire", { method: "POST", headers: { authorization: auth.authorization, "content-type": auth["content-type"] }, body: JSON.stringify({ locator: "https://first-seen-host.example/walk?rw=r8b" }) });
  await again.arrayBuffer();
  assert.equal(again.status, 200);
  console.log(`G106: the next capture on the warm object: wall ${Date.now() - t1} ms`);
});
