/* plane R24 (b2) (fix round 10, G5; K5050), the platform check L: A FILED 7.9 MB TEXT MUST NOT STALL THE OBJECT'S NEXT REQUESTS. With the reading owner's `readHeld` STUBBED to answer at once (`r10-entry.mjs`, so the
   reading is not the stall), the first firings of the object's alarm after a filing stalled a probing `whoami` 267 ms (0.5 MB), 476 ms (3 MB) and 627-697 ms (7.9 MB): size-proportional, so work on the
   document's bytes in the firing's other consumers. On workerd under Miniflare, the plane's own Worker and `Store` with the REAL alarm: a 7.9 MB text is uploaded through the real door (`POST /api?op=captureupload`)
   and filed, then a member's `whoami` is asked every 20 ms for 2 s; the longest answer (the test's own clock, outside the object, R-CLOCK) is under 150 ms. A control: the same probes before anything is filed. RED BY NAME
   until the module the profile names is fixed (see the job record). Heavy: run alone. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { textBytes } from "./r8-wave-kit.mjs";
import { firstOfThree } from "./three-measurements.mjs";
/** @import { Request as MfRequest } from "miniflare" */

/** A value a member is read off, as the language reads it: anything but undefined and null. Here: the plane's own answer, read by member (R2).
 *  @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== undefined && v !== null;
/** A member of an answer by its path, read as `v.a.b` reads it: of undefined or null it throws a `TypeError`, as reading a
 *  member of either did (the plane's own answer, read back by its own tests, R2). @param {unknown} v @param {...string} path @returns {unknown} */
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
/** A list the code below calls a list's method on; anything else throws a `TypeError`, as that call did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what} is not a function`); return v; };
/* The few members of Miniflare this file uses past its door (the tool's description of `miniflare` leaves the namespace's
   kind unresolved): a Durable Object namespace by its binding, a stub by an id from a name, and the stub's fetch, whose
   answer's JSON is read here. */
/** @typedef {{json(): Promise<unknown>}} StubAnswer */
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
/** One probe: its time by the test's clock, its status, and when it was asked. @typedef {{ms: number, status: number, at: number}} Probe */

const ENTRY = fileURLToPath(new URL("./r10-entry.mjs", import.meta.url));
const TEXT_BYTES = 7_900_060, BAR_MS = 150, PROBE_EVERY_MS = 20, PROBE_FOR_MS = Number(process.env.R10_PROBE_FOR_MS || 2_000);
/** @param {unknown} sha */
const clean = (sha) => ({ capture_sha: sha, tool: "clamav", engine: "clamav", engine_version: "1.0", signatures: { main: 62, daily: 27000, bytecode: 335, published: "2026-10-08T00:00:00Z" },
  scanned_at: new Date().toISOString(), result: "clean", findings: [], latency_ms: 1 });

const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Stalled", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { INSTANCE_NAME: "town", VERSION: "test", ADMIN_TOKEN: "adm-r10", DAEMON_TOKEN: "dmn-r10", PROBE_TOKEN: "prb-r10" },
  durableObjectsPersist: mkdtempSync(join(tmpdir(), "plane-r10-stall-")),
  serviceBindings: { FILE_SCANNER: async (/** @type {MfRequest<{}>} */ req) => {   /* answers at once: the scan is not the stall either */
    const u = new URL(req.url);
    /** @type {unknown} the plane's own request to the scanner, read back by its own test (R2) */
    const body = req.method === "POST" ? await req.json() : null;
    if (u.pathname === "/scan") return new Response(JSON.stringify({ ok: true, verdicts: list(at(body, "targets"), "body.targets.map").map((t) => clean(at(t, "capture_sha"))) }), { headers: { "content-type": "application/json" } });
    return new Response(JSON.stringify({ ok: true, name: "file-scanner", version: "1.0.0" }), { headers: { "content-type": "application/json" } });
  } },
});
after(() => mf.dispose());
const stub = async () => { const ns = await storeNamespace(mf); return ns.get(ns.idFromName("bio")); };
/** @param {Stub} s */
const tokenOf = async (s) => at(await (await s.fetch("http://do/r8/session?as=member")).json(), "token");

/** `whoami` asked every PROBE_EVERY_MS for PROBE_FOR_MS: the answers' durations by the test's own clock, and their statuses */
/** @param {unknown} token @returns {Promise<Probe[]>} */
async function probe(token) {
  /** @type {Probe[]} */
  const out = [];
  const began = Date.now(), end = began + PROBE_FOR_MS;
  while (Date.now() < end) {
    const t0 = Date.now(), r = await mf.dispatchFetch("http://plane/api/?op=whoami", { headers: { authorization: `Bearer ${token}` } });
    await r.arrayBuffer();
    out.push({ ms: Date.now() - t0, status: r.status, at: t0 - began });
    await pause(PROBE_EVERY_MS);
  }
  return out;
}
/** The text of one measurement: the same 7.9 MB text each time, the last byte of its trailing blanks written as the measurement's digit from the second
 *  on, so each is a document the plane has not filed yet (`three-measurements.mjs`). @param {number} nth 0, 1 or 2 @returns {Buffer} */
const textOf = (nth) => { const b = textBytes(TEXT_BYTES); if (nth > 0) b[b.length - 1] = 0x30 + nth; return b; };
/** @param {Probe[]} ps */
const longest = (ps) => Math.max(...ps.map((p) => p.ms));

test("R24 b2 L (control): before anything is filed, a member's whoami asked every 20 ms for 2 s answers 200 each time and none waits as long as the bar", { timeout: 300_000 }, async () => {
  const s = await stub();
  await s.fetch("http://do/r10/stub?mode=read");
  const token = await tokenOf(s);
  await firstOfThree(async (nth) => {
    const ps = await probe(token);
    console.log(`# R24 b2 control, measurement ${nth + 1}: ${ps.length} probes, longest ${longest(ps)} ms`);
    assert.ok(ps.every((p) => p.status === 200), JSON.stringify(ps.filter((p) => p.status !== 200)));
    return ps;
  }, (ps) => longest(ps) < BAR_MS ? null : `the longest idle whoami was ${longest(ps)} ms`);
});

test("R24 b2 L (HEAVY: run alone): with the reading stubbed to answer at once, a 7.9 MB text uploaded and filed stalls no whoami asked every 20 ms for 2 s beyond 150 ms", { timeout: 600_000 }, async () => {
  const s = await stub();
  await s.fetch("http://do/r10/stub?mode=read");
  const token = await tokenOf(s);
  await firstOfThree(async (nth) => {
    const r = await mf.dispatchFetch(`http://plane/api?op=captureupload&statement=${encodeURIComponent("the clerk's minutes")}&name=minutes.txt&type=text%2Fplain`,
      { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/octet-stream" }, body: textOf(nth) });
    const j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j).slice(0, 300));
    const up = at(j, "result") ?? j;
    assert.ok(at(up, "ok") !== false, JSON.stringify(up).slice(0, 300));
    const filed = await (await s.fetch("http://do/r8/file", { method: "POST", body: JSON.stringify({ document: at(up, "document"), sha: at(up, "capture", "sha256"), bytes: at(up, "capture", "bytes") }) })).json();
    assert.equal(at(filed, "ok"), true, JSON.stringify(filed).slice(0, 300));
    const ps = await probe(token);
    console.log(`# R24 b2 the copy of the filed text: ${JSON.stringify(await (await s.fetch(`http://do/r10/copy?sha=${at(up, "capture", "sha256")}`)).json())}`);
    const slow = ps.filter((p) => p.ms >= BAR_MS);
    console.log(`# R24 b2 7.9 MB, measurement ${nth + 1}: ${ps.length} probes, longest ${longest(ps)} ms, over the bar ${slow.length}: ${JSON.stringify(slow.slice(0, 6))}`);
    assert.ok(ps.every((p) => p.status === 200), JSON.stringify(ps.filter((p) => p.status !== 200)));
    return ps;
  }, (ps) => longest(ps) < BAR_MS ? null : `the longest whoami after the filing was ${longest(ps)} ms (the bar is ${BAR_MS} ms)`);
});
