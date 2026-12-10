/* plane R24 (b) (fix round 10, G5; walk D2b; `diagnosis-R10-d.md` section 3; K5057; extraction's `indexUnits`), the platform check L: A TICK THAT LANDS ITS UNITS MUST YIELD BETWEEN BATCHES. `indexUnits` landed a tick's 4,096 units (8,386 statements) in one
   synchronous stretch, and a request that arrived during it waited for all of it: a 7.9 MB text read by the real alarm kept twelve `whoami` through the real door waiting p95 279 and 298 ms, max 639 and 640 ms (two runs).
   On workerd under Miniflare, the plane's own Worker and `Store` with the REAL alarm and the real reading owner (`r8-headofline-entry.mjs`, the world of `r10-lag-figure.test.mjs`): a 7.9 MB text is uploaded through the real door and
   filed as the capture screen files it, and the object's own alarm reads it, tick by tick; twelve `whoami` through the real door are asked at a time, over and over, until the reading has ended, and each is timed by THIS TEST's
   clock outside the object (R-CLOCK). The p95 is under 100 ms and the longest under 250 ms (the figure K4770 quoted for a 12 MiB read after the yields, 85 ms and 250 ms). The CONTROL is R93's own (`r7-contention.test.mjs`: the
   owner stubbed, the plane's share under 500 ms), kept. RED BY NAME until extraction's job merges (`indexUnits` yields between batches). HEAVY: run alone. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { textBytes } from "./r8-wave-kit.mjs";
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
/** A value a member is read of: undefined throws the `TypeError` reading a member of undefined threw.
 *  @template T @param {T | undefined} v @param {string} member @returns {T} */
const must = (v, member) => { if (v === undefined) throw new TypeError(`Cannot read properties of undefined (reading '${member}')`); return v; };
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

const ENTRY = fileURLToPath(new URL("./r8-headofline-entry.mjs", import.meta.url));
const ADMIN = "adm-r10y", P95_MS = 100, MAX_MS = 250, BURST = 12;
/** @param {unknown} sha */
const clean = (sha) => ({ capture_sha: sha, tool: "clamav", engine: "clamav", engine_version: "1.0", signatures: { main: 62, daily: 27000, bytecode: 335, published: "2026-10-08T00:00:00Z" },
  scanned_at: new Date().toISOString(), result: "clean", findings: [], latency_ms: 1 });
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Headline", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { INSTANCE_NAME: "town", VERSION: "test", ADMIN_TOKEN: ADMIN, DAEMON_TOKEN: "dmn-r10y", PROBE_TOKEN: "prb-r10y" },
  durableObjectsPersist: mkdtempSync(join(tmpdir(), "plane-r10-land-")),
  serviceBindings: { FILE_SCANNER: async (/** @type {MfRequest<{}>} */ req) => {
    const u = new URL(req.url);
    /** @type {unknown} the plane's own request to the scanner, read back by its own test (R2) */
    const body = req.method === "POST" ? await req.json() : null;
    if (u.pathname === "/scan") return new Response(JSON.stringify({ ok: true, verdicts: list(at(body, "targets"), "body.targets.map").map((t) => clean(at(t, "capture_sha"))) }), { headers: { "content-type": "application/json" } });
    return new Response(JSON.stringify({ ok: true, name: "file-scanner", version: "1.0.0" }), { headers: { "content-type": "application/json" } });
  } },
});
after(() => mf.dispose());
/** @param {number[]} a @param {number} q */
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const cheap = async () => {
  const t = performance.now();
  const r = await mf.dispatchFetch("http://plane/api/?op=whoami", { headers: { authorization: `Bearer ${ADMIN}` } });
  const body = await r.json();
  assert.equal(at(body, "ok"), true);
  return performance.now() - t;
};

/** The text of one measurement: the same 7.9 MB text each time, the last byte of its trailing blanks written as the measurement's
 *  digit from the second on, so each is a document the plane has not read yet. @param {number} nth 0, 1 or 2 @returns {Buffer} */
const textOf = (nth) => { const b = textBytes(7_900_060); if (nth > 0) b[b.length - 1] = 0x30 + nth; return b; };
/** One measurement: the text uploaded and filed, then twelve whoami at a time through the real door until the object's own alarm
 *  has read it; the wait of each whoami, in ms. @param {Namespace} ns @param {unknown} id @param {number} nth @returns {Promise<number[]>} */
const measure = async (ns, id, nth) => {
  const stub = ns.get(id);
  const token = at(await (await stub.fetch("http://do/r8/session?as=member")).json(), "token");
  const r = await mf.dispatchFetch(`http://plane/api?op=captureupload&statement=${encodeURIComponent("the clerk's minutes")}&name=minutes.txt&type=text%2Fplain`,
    { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/octet-stream" }, body: textOf(nth) });
  const j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j).slice(0, 300));
  const up = at(j, "result") ?? j; assert.ok(at(up, "ok") !== false, JSON.stringify(up).slice(0, 300));
  const filed = await (await stub.fetch("http://do/r8/file", { method: "POST", body: JSON.stringify({ document: at(up, "document"), sha: at(up, "capture", "sha256"), bytes: at(up, "capture", "bytes") }) })).json();
  assert.equal(at(filed, "ok"), true, JSON.stringify(filed).slice(0, 300));
  const founder = at(await (await stub.fetch("http://do/r8/session?as=founder")).json(), "token");
  const sha = at(up, "capture", "sha256");
  /** @type {number[]} */
  const waits = [];
  const t0 = performance.now();
  for (;;) {
    waits.push(...await Promise.all(Array.from({ length: BURST }, () => cheap())));
    const r2 = await mf.dispatchFetch(`http://plane/api/?op=owedwork&sha=${sha}`, { headers: { authorization: `Bearer ${founder}` } });
    const body = (await r2.json()), b = at(body, "result") ?? body, last = list(at(b, "last") || [], "(b.last || []).find").find((l) => at(l, "kind") === "reading");
    await pause(25);
    if (last && at(last, "outcome") === "finished") break;
    assert.ok(performance.now() - t0 < 600_000, "the reading did not end in ten minutes");
  }
  return waits;
};
/* R24 b proves the plane's yielding, not the load of the machine the tests run on, and the module's run executes this file among
   the others: the measurement is taken up to three times, one after the other, and the case passes on the first that meets both
   bars as they are; it fails only when none of the three does. Each measurement's p95 and longest are printed. */
test("R24 b L (HEAVY: run alone): a 7.9 MB text read by the object's own alarm keeps twelve whoami through the real door under 100 ms at p95 and 250 ms at most", { timeout: 900_000 }, async () => {
  const ns = await storeNamespace(mf), id = ns.idFromName("bio");
  await cheap();   /* the Worker and the object warm */
  /** @type {string[]} what each measurement that missed a bar says */
  const missed = [];
  for (let nth = 0; nth < 3; nth++) {
    const waits = await measure(ns, id, nth);
    const p95 = Number(pct(waits, .95)), longest = Math.max(...waits);
    console.log(`# R24 b L: a 7.9 MB text read by the real alarm, measurement ${nth + 1}: twelve whoami at a time, n=${waits.length}, p50 ${must(pct(waits, .5), "toFixed").toFixed(0)} p95 ${p95.toFixed(0)} max ${longest.toFixed(0)} ms`);
    if (p95 < P95_MS && longest < MAX_MS) return;
    missed.push(p95 < P95_MS ? `the longest ${longest.toFixed(0)} ms (the bar is ${MAX_MS})` : `p95 ${p95.toFixed(0)} ms (the bar is ${P95_MS})`);
  }
  assert.fail(`none of three measurements met both bars: ${missed.join("; ")}`);
});
