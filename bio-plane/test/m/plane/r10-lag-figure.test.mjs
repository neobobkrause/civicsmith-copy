/* plane R28b (fix round 10, G5; walk D4: the lag meter is blind where it matters; K5057; `store-assembly` R78, was R105; the code is the plane's until Wave B), the platform check L: A TIMER-FREE WORK FIGURE.
   `openInstruments`' 10 ms timer cannot fire inside a stretch that never yields, so a pass that held the thread answered `max_stretch_ms` NULL (live: 65 of 69 zero-time rows), and `noteLast` kept only the last run
   of a row, so the finishing pass overwrote the one that mattered. Beside the lag meter the object states `max_run_statements`, the most statements a reading's run ran between two turns of the event loop. On workerd
   under Miniflare, the plane's own Worker and `Store` with the REAL alarm (`r8-headofline-entry.mjs`): a 7.9 MB text is uploaded through the real door, filed, and read by the object's alarm, tick by tick; the
   administrator's `owedwork&sha=` is read after each pass and at the end. The row states `max_run_statements`, non-NULL, above 256 and at most 1,000 for the pass that wrote a tick's units (extraction R111 gives the turn back every 256 units; above 1,000 means a pass held the object); it is the maximum over the row's runs,
   so it is still there, and never lower, after the finishing pass; control: a pass that only waits (`NO_HOME`, the capture not yet filed) states its few statements. The figure is printed beside the DO analytics'
   alarm CPU for the platform check P (a 12 MB text read after the fix: the figure and the analytics agree in order of magnitude). Counts only (R-CLOCK). Heavy: run alone. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { textBytes } from "./r8-wave-kit.mjs";

/** A value a member is read off, as the language reads it: anything but undefined and null. Here: the plane's own entry's and door's answers, and what the plane posts the scanner, read by member (R2).
 *  @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isMembers(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** A list a value holds, its elements read member by member. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** A list the code below calls a list method on; anything else throws a `TypeError`, as calling it did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what}: its list method is not a function`); return v; };
/** A stub's answer, read as the member used. @typedef {{json(): Promise<unknown>}} StubAnswer */
/** @typedef {{fetch(url: string, init?: {method: string, body: string}): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => v !== null && typeof v === "object" && "get" in v && typeof v.get === "function" && "idFromName" in v && typeof v.idFromName === "function";
/** Miniflare's namespace, read as the few members used; anything else throws the `TypeError` calling its `idFromName` threw.
 *  @param {unknown} v @param {string} what @returns {Namespace} */
const namespace = (v, what) => { if (!isNamespace(v)) throw new TypeError(`${what}.idFromName is not a function`); return v; };

const ENTRY = fileURLToPath(new URL("./r8-headofline-entry.mjs", import.meta.url));
const ADMIN = "adm-r10-lag";
const clean = (/** @type {unknown} */ sha) => ({ capture_sha: sha, tool: "clamav", engine: "clamav", engine_version: "1.0", signatures: { main: 62, daily: 27000, bytecode: 335, published: "2026-10-08T00:00:00Z" },
  scanned_at: new Date().toISOString(), result: "clean", findings: [], latency_ms: 1 });
/** @type {Miniflare[]} */
const live = [];
after(() => Promise.all(live.map((m) => m.dispose().catch(() => {}))));

function world() {
  const mf = new Miniflare({
    modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
    modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Headline", useSQLite: true } },
    r2Buckets: ["CAPTURES", "PUBLISHED"],
    bindings: { INSTANCE_NAME: "town", VERSION: "test", ADMIN_TOKEN: ADMIN, DAEMON_TOKEN: "dmn-r10", PROBE_TOKEN: "prb-r10" },
    durableObjectsPersist: mkdtempSync(join(tmpdir(), "plane-r10-lag-")),
    serviceBindings: { FILE_SCANNER: async (/** @type {Request} */ req) => {
      const u = new URL(req.url);
      /** @type {unknown} what the plane posted the scanner */
      const body = req.method === "POST" ? await req.json() : null;
      if (u.pathname === "/scan") return new Response(JSON.stringify({ ok: true, verdicts: list(at(body, "targets"), "body.targets").map((t) => clean(at(t, "capture_sha"))) }), { headers: { "content-type": "application/json" } });
      return new Response(JSON.stringify({ ok: true, name: "file-scanner", version: "1.0.0" }), { headers: { "content-type": "application/json" } });
    } },
  });
  live.push(mf);
  const bind = async () => { const ns = namespace(await mf.getDurableObjectNamespace("STORE"), "ns"); return ns.get(ns.idFromName("bio")); };
  return { mf, bind };
}
/** @param {Stub} stub @param {string} [as] */
const sessionOf = async (stub, as = "member") => at(await (await stub.fetch(`http://do/r8/session?as=${as}`)).json(), "token");
/** @param {Miniflare} mf @param {Stub} stub @param {number} bytes @returns {Promise<unknown>} the upload's answer */
async function upload(mf, stub, bytes) {
  const token = await sessionOf(stub);
  const r = await mf.dispatchFetch(`http://plane/api?op=captureupload&statement=${encodeURIComponent("the clerk's minutes")}&name=minutes.txt&type=text%2Fplain`,
    { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/octet-stream" }, body: textBytes(bytes) });
  const j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j).slice(0, 300));
  const up = at(j, "result") ?? j; assert.ok(at(up, "ok") !== false, JSON.stringify(up).slice(0, 300));
  return up;
}
/** @param {Stub} stub @param {unknown} up */
const file = async (stub, up) => {   /* what the capture screen does after an upload: the document is filed, so the reading has a home */
  const filed = await (await stub.fetch("http://do/r8/file", { method: "POST", body: JSON.stringify({ document: at(up, "document"), sha: at(up, "capture", "sha256"), bytes: at(up, "capture", "bytes") }) })).json();
  assert.equal(at(filed, "ok"), true, JSON.stringify(filed).slice(0, 300));
};
/** @param {Miniflare} mf @param {unknown} token @param {unknown} sha */
const reading = async (mf, token, sha) => {
  const r = await mf.dispatchFetch(`http://plane/api/?op=owedwork&sha=${sha}`, { headers: { authorization: `Bearer ${token}` } });
  const j = await r.json(), body = at(j, "result") ?? j;
  return { owed: list(at(body, "owed") || [], "(body.owed || [])").filter((e) => at(e, "kind") === "reading"), last: list(at(body, "last") || [], "(body.last || [])").find((l) => at(l, "kind") === "reading") || null };
};
/** @param {number} ms @returns {Promise<void>} */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("R78 R28b L (control): a pass that only waits, the capture not yet filed (NO_HOME), states its few statements, never NULL and never a thousand", { timeout: 300_000 }, async () => {
  const w = world(), stub = await w.bind();
  const up = await upload(w.mf, stub, 1_000_060);
  const sha = at(up, "capture", "sha256"), founder = await sessionOf(stub, "founder");
  /** @type {unknown} the reading's run the polls caught */
  let seen = null;
  for (let i = 0; i < 240 && !seen; i++) { const r = await reading(w.mf, founder, sha); if (r.last) seen = r.last; else await sleep(250); }
  assert.ok(seen, "the alarm ran a pass of the unfiled capture");
  console.log(`# R28b control (a waiting pass): ${JSON.stringify(seen)}`);
  assert.ok(Number.isInteger(at(seen, "max_run_statements")) && Number(at(seen, "max_run_statements")) >= 1, `a pass that ran statements states them: ${at(seen, "max_run_statements")}`);
  assert.ok(Number(at(seen, "max_run_statements")) < 1_000, `a pass that only waits ran few statements: ${at(seen, "max_run_statements")}`);
});

test("R78 R28b L (HEAVY: run alone): a 7.9 MB text read by the real alarm states max_run_statements above 256 and at most 1,000 for the pass that wrote a tick's units, and keeps the maximum over its runs after the finishing pass", { timeout: 900_000 }, async () => {
  const w = world(), stub = await w.bind();
  const up = await upload(w.mf, stub, 7_900_060);
  await file(stub, up);
  const sha = at(up, "capture", "sha256"), founder = await sessionOf(stub, "founder");
  /** @type {unknown[]} one entry for each distinct run (its `at`) the polls caught */
  const seen = [];
  /** @type {unknown} the finishing run */
  let end = null;
  for (let i = 0; i < 2_400 && !end; i++) {
    const r = await reading(w.mf, founder, sha);
    if (r.last && !seen.some((s) => at(s, "at") === at(r.last, "at"))) seen.push(r.last);
    if (r.last && at(r.last, "outcome") === "finished") end = r.last;
    else await sleep(250);
  }
  assert.ok(end, "the reading ran to its end");
  console.log(`# R28b 7.9 MB: ${seen.length} runs seen; ${JSON.stringify(seen.map((s) => [at(s, "outcome"), at(s, "units"), at(s, "rows_written"), at(s, "max_stretch_ms"), at(s, "max_run_statements")]))}`);
  const figures = seen.map((s) => at(s, "max_run_statements"));
  assert.ok(figures.every((f) => Number.isInteger(f) && Number(f) >= 1), `every run that ran a statement states one: ${JSON.stringify(figures)}`);
  /* a tick's units are rows (`rows_written`, the platform's cursor count; `units` is stated only by owners that state them) */
  const wrote = seen.filter((s) => (Number.isFinite(at(s, "units")) && Number(at(s, "units")) >= 1_000) || (Number.isFinite(at(s, "rows_written")) && Number(at(s, "rows_written")) >= 1_000));
  assert.ok(wrote.length >= 1, `a pass that wrote a tick's units was seen: ${JSON.stringify(seen.map((s) => [at(s, "units"), at(s, "rows_written")]))}`);
  /* each figure below is an integer: the assertion over every figure above holds before these are read */
  for (const s of wrote) assert.ok(Number(at(s, "max_run_statements")) > 256 && Number(at(s, "max_run_statements")) <= 1_000, `the pass that wrote ${at(s, "units") ?? at(s, "rows_written")} ran ${at(s, "max_run_statements")} statements between yields (above 256, at most 1,000: a stretch over 1,000 held the object)`);
  assert.deepEqual(figures.map((f, i) => (i === 0 ? true : Number(f) >= Number(figures[i - 1]))), figures.map(() => true), `the row never lowers its figure: ${JSON.stringify(figures)}`);
  assert.ok(Number(at(end, "max_run_statements")) > 256 && Number(at(end, "max_run_statements")) <= 1_000, `after the finishing pass the row still states the maximum over its runs (${at(end, "max_run_statements")}); the finishing pass wrote ${at(end, "rows_written")} rows`);
  assert.equal(at(end, "max_run_statements"), Math.max(...figures.map((f) => Number(f))), "the figure at the end is the largest seen");
});
