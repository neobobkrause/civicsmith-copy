/* plane R87 (T51 fix round 6, G54), the platform check L (G54 (4)): on workerd under Miniflare, the plane's REAL `Store` (scheduler and the registered `casefile-sweep`), a real Durable Object, real R2 buckets and
   the real storage (`g54-l-entry.mjs`). The object's own alarm handler builds the case file of a complete edition that has none; a bucket `put` that throws, or throws only for the manifest's bytes, is
   recorded and healed by a later tick; an object killed in the middle of a sweep is restarted over the same storage and owes the edition again after its backoff; an edition whose caller disconnects after
   the commit is completed by the sweep; an edition of about 500 files and 40 MB is built at the real limits. Counts, not times (R-CLOCK). The figures are printed. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
/** @import { RequestInit } from "miniflare" */

/** A value read by member: the plane's own entry's and door's answers, read by member (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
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
/** A list the code below calls `includes` on; anything else throws a `TypeError`, as calling it did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what}.includes is not a function`); return v; };
/** A value the `in` operator searches: anything but an object throws the `TypeError` it threw.
 *  @param {unknown} v @param {string} what @returns {object} */
const searched = (v, what) => { if (v === null || (typeof v !== "object" && typeof v !== "function")) throw new TypeError(`Cannot use 'in' operator to search for a key in ${what}`); return v; };
/** The entry's own seed answer: the finding, and the rest as it came.
 *  @typedef {{readonly finding: unknown}} SeedAnswer */
/** The entry's own seed answer, its members spread as they came (R2: the module's own answer).
 *  @param {unknown} v @returns {SeedAnswer} */
const fields = (v) => /** @type {SeedAnswer} the plane's own entry's answer (R2) */ (v);
/** A seeded case: the entry's answer and the case's id. @typedef {SeedAnswer & {caseId: string}} Seeded */
/** A stub's answer, read as the members used. @typedef {{status: number, text(): Promise<string>}} StubAnswer */
/** @typedef {{fetch(url: string): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => v !== null && typeof v === "object" && "get" in v && typeof v.get === "function" && "idFromName" in v && typeof v.idFromName === "function";
/** Miniflare's namespace, read as the few members used; anything else throws the `TypeError` calling its `idFromName` threw.
 *  @param {unknown} v @param {string} what @returns {Namespace} */
const namespace = (v, what) => { if (!isNamespace(v)) throw new TypeError(`${what}.idFromName is not a function`); return v; };
/** A real pause's resolver. @typedef {(v: void) => void} Resolve */

const ENTRY = fileURLToPath(new URL("./g54-l-entry.mjs", import.meta.url));
const PERSIST = mkdtempSync(join(tmpdir(), "plane-g54-"));
const boot = () => new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "G54Plane", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"], bindings: { INSTANCE_NAME: "g54", VERSION: "test" },
  durableObjectsPersist: PERSIST, r2Persist: join(PERSIST, "r2"),
});
let mf = boot();
after(() => mf.dispose());
const stub = async () => { const ns = namespace(await mf.getDurableObjectNamespace("STORE"), "ns"); return ns.get(ns.idFromName("bio")); };
/** @param {string} path @returns {Promise<unknown>} the entry's answer */
const doAsk = async (path) => { const r = await (await stub()).fetch(`http://do/${path}`); const t = await r.text(); assert.equal(r.status, 200, t); return JSON.parse(t); };
/** @param {string} path @param {RequestInit<{}>} [init] @returns {Promise<unknown>} the entry's answer */
const workerAsk = async (path, init) => { const r = await mf.dispatchFetch(`http://plane/g54w/${path}`, init); const t = await r.text(); assert.equal(r.status, 200, t); return JSON.parse(t); };
const FAR = () => Date.now() + 30 * 86_400_000;   /* the alarm's instant, after any backoff (the ledger stamps attempts with the object's clock) */
const alarm = (at = FAR()) => doAsk(`g54p/alarm?at=${at}`);
const fin = (/** @type {unknown} */ t) => (at(t, "sweep") ? at(t, "sweep", "finished") : 0), asked = (/** @type {unknown} */ t) => (at(t, "sweep") ? at(t, "sweep", "asked") : 0);   /* the sweep is not in the answer of a tick that did not run it */
const state = (/** @type {{caseId: string}} */ s) => doAsk(`g54/state?case=${s.caseId}&edition=1`);
const hold = (/** @type {boolean} */ on) => doAsk(`g54p/hold?on=${on ? 1 : 0}`);   /* the runtime's own alarm does nothing while held: the ticks are the test's (`alarm`) */

let nth = 0;
/** @param {string} [extra] @returns {Promise<Seeded>} */
async function seeded(extra = "") {
  const caseId = `CASE-2026-${String(5100 + ++nth)}`;
  const s = fields(await doAsk(`g54/seed?case=${caseId}&edition=1${extra}`));
  return { ...s, caseId };
}
/** @param {Seeded} s @param {{disarm?: boolean}} [options] */
const completed = async (s, { disarm = false } = {}) => { await doAsk(`g54/finding?finding=${s.finding}${disarm ? "&disarm=1" : ""}`); const st = await state(s); assert.deepEqual([at(st, "complete"), at(st, "manifest_sha")], [true, null], "complete, no case file (4783's shape)"); return st; };
const drain = async () => { await doAsk("g54p/bucket?mode=none"); for (let i = 0; i < 40; i++) { const t = await alarm(); if (!asked(t)) return; } };

test("R87 G54 L: the object's own alarm handler builds the case file of each complete edition that has none, two a tick; a second and a third alarm do nothing", { timeout: 240_000 }, async () => {
  await drain();
  const a = await seeded(), b = await seeded(), c = await seeded();
  for (const e of [a, b, c]) await completed(e);
  const w = await doAsk("g54p/wake");
  assert.ok(Number.isFinite(at(w, "alarm")), `the alarm is armed for the owed editions (${at(w, "alarm")})`);
  const t1 = await alarm();
  console.log(`# G54 L alarm 1: keys ${at(t1, "keys", "length")}, sweep ${JSON.stringify(at(t1, "sweep")).slice(0, 220)}`);
  assert.ok(list(at(t1, "keys"), "t1.keys").includes("casefilesweep"), "the sweep's answer is in the tick's answer");
  assert.equal(at(t1, "sweep", "finished"), 2, "two editions a tick");
  assert.equal(at(await state(c), "manifest_sha"), null, "the third waits");
  const t2 = await alarm();
  assert.equal(at(t2, "sweep", "finished"), 1, "R27's hold did not strand the third");
  for (const e of [a, b, c]) assert.match(String(at(await state(e), "manifest_sha")), /^[0-9a-f]{64}$/);
  const t3 = await alarm();
  assert.equal(asked(t3), 0, "idempotent: nothing owed, nothing asked");
});

test("R87 G54 L: a bucket put that throws once, and one that throws only for the manifest's bytes, are recorded and healed by the tick after the backoff", { timeout: 240_000 }, async () => {
  await drain();
  for (const mode of ["put_throws_once", "manifest_put_throws_once"]) {
    const s = await seeded();
    await completed(s);
    await doAsk(`g54p/bucket?mode=${mode}`);
    const t1 = await alarm(Date.now() + 200_000);   /* just past the first-attempt grace of the edition (it was committed in 2026-10-22) */
    const st1 = await state(s);
    console.log(`# G54 L ${mode}: tick 1 ${JSON.stringify(at(t1, "sweep")).slice(0, 160)}; ledger ${JSON.stringify(at(st1, "ledger")).slice(0, 200)}; manifest_sha ${at(st1, "manifest_sha") ? "set" : "null"}`);
    assert.equal(fin(t1), 0);
    assert.equal(at(st1, "ledger", "state"), "failed");
    const soon = await alarm(Date.now());
    assert.equal(fin(soon), 0, "inside its backoff nothing is retried");
    const later = await alarm();
    assert.equal(fin(later), 1, "built once its backoff has passed");
    const st2 = await state(s);
    assert.match(String(at(st2, "manifest_sha")), /^[0-9a-f]{64}$/);
    assert.equal(at(st2, "ledger", "state"), "built");
  }
});

test("R87 G54 L: an object killed in the middle of a sweep is restarted over the same storage: the edition is `building` (counted as an attempt), owed again after its backoff, and built", { timeout: 300_000 }, async () => {
  await drain();
  const s = await seeded("&materials=3&kib=64");
  await completed(s);
  await doAsk("g54p/bucket?mode=hang_after&n=2");
  const pending = alarm(Date.now() + 200_000).catch((/** @type {unknown} */ e) => e);
  /** @type {unknown} the entry's answer */
  let st = await state(s);
  for (let i = 0; i < 200 && at(st, "ledger", "state") !== "building"; i++) { await new Promise((/** @type {Resolve} */ r) => setTimeout(r, 50)); st = await state(s); }
  assert.equal(at(st, "ledger", "state"), "building", "the sweep recorded the attempt before it began");
  assert.ok(Number(at(st, "ledger", "attempts")) >= 1);
  await mf.dispose();   /* the kill */
  await pending;
  mf = boot();
  st = await state(s);
  console.log(`# G54 L kill: after the restart the edition is ${at(st, "ledger", "state")}, attempts ${at(st, "ledger", "attempts")}, manifest_sha ${at(st, "manifest_sha") ? "set (over bytes the kill left unstored)" : "null"}`);
  assert.equal(at(st, "ledger", "state"), "building");
  assert.ok(Number(at(st, "ledger", "attempts")) >= 1, "a building left by a kill is an attempt");
  /* the manifest may already be recorded over bytes never stored (the second candidate of step 0): the edition is owed all the same */
  const w = await doAsk("g54p/wake");
  assert.ok(Number.isFinite(at(w, "alarm")), `the restart re-derived an alarm for the owed edition (${at(w, "alarm")})`);
  const t = await alarm();
  assert.equal(fin(t), 1, JSON.stringify(at(t, "sweep")));
  assert.equal(at(await state(s), "ledger", "state"), "built");
});

test("R87 G54 L: an edition whose caller disconnects after the commit is completed by the sweep if the request did not", { timeout: 240_000 }, async () => {
  await drain();
  const s = await seeded();
  const ctl = new AbortController();
  const pending = mf.dispatchFetch(`http://plane/g54w/complete?case=${s.caseId}&finding=${s.finding}&wait=2500`, { signal: ctl.signal }).catch((/** @type {unknown} */ e) => e);
  /** @type {unknown} the entry's answer */
  let st = await state(s);
  for (let i = 0; i < 100 && !at(st, "complete"); i++) { await new Promise((/** @type {Resolve} */ r) => setTimeout(r, 50)); st = await state(s); }
  assert.equal(at(st, "complete"), true, "the commit landed");
  ctl.abort();
  await pending;
  await new Promise((/** @type {Resolve} */ r) => setTimeout(r, 3500));
  const after = await state(s);
  console.log(`# G54 L disconnect: after the caller left, manifest_sha ${at(after, "manifest_sha") ? "set" : "null"}, ledger ${at(after, "ledger", "state")}`);
  await alarm();
  const done = await state(s);
  assert.match(String(at(done, "manifest_sha")), /^[0-9a-f]{64}$/, "built, by the request or by the sweep");
});

test("R87 G54 L (measure): an edition of about 500 files and 40 MB of material is built by one tick of the object's alarm at the real limits, without a memory kill; the bucket's counts are printed", { timeout: 480_000 }, async () => {
  await drain();
  const s = await seeded("&materials=250&kib=160");
  await hold(true);
  await completed(s, { disarm: true });   /* the build is the tick asked for below, not one the runtime fires beside it (a 9 s sweep of 40 MB on a slow machine meets the next request and the tick's counts are the other tick's) */
  await doAsk("g54p/bucket?mode=count");
  const t = await alarm();
  const st = await state(s);
  console.log(`# G54 L measure: tick ${JSON.stringify(at(t, "sweep")).slice(0, 300)}; the bucket was asked get ${at(t, "counts", "get")}, head ${at(t, "counts", "head")}, put ${at(t, "counts", "put")}, bytes read ${at(t, "counts", "bytes")}; ledger ${at(st, "ledger", "state")}, objects ${at(st, "objects")}`);
  assert.equal(at(t, "sweep", "finished"), 1, JSON.stringify(at(t, "sweep")));
  assert.match(String(at(st, "manifest_sha")), /^[0-9a-f]{64}$/);
  assert.equal(at(st, "ledger", "state"), "built");
  assert.ok(Number(at(t, "sweep", "files")) >= 500, `every document and every text is a file (${at(t, "sweep", "files")})`);
  await hold(false);
});

test("R87 G54 L: the reader's `publishedcase` (the Worker's public door, the object's ledger) states the case file: being_prepared before, retrying with its code after a recorded failure, built after the sweep; it never carries a step, an error or a detail", { timeout: 240_000 }, async () => {
  await drain();
  const s = await seeded();
  await hold(true);   /* the states below are those of the ticks this test asks for: the alarm the completing act arms (and any request re-arms, plane R102) would fire beside them, at once, its first-attempt grace being past, and build the case file before the injected failure is met (whole-file runs, every one) */
  await completed(s, { disarm: true });
  /** @returns {Promise<unknown>} the Worker's public answer */
  const read = async () => { const r = await mf.dispatchFetch(`http://plane/api?op=publishedcase&id=${s.caseId}`); const t = await r.text(); assert.equal(r.status, 200, t); return JSON.parse(t); };
  const cf = async () => { const j = await read(); return at(j, "result") ? at(j, "result", "case_file") ?? (at(j, "result", "verification") && at(j, "result", "verification", "case_file")) : at(j, "case_file"); };
  const before = await cf();
  console.log(`# G54 L publishedcase before: ${JSON.stringify(before)}`);
  assert.equal(before && at(before, "state"), "being_prepared");
  await doAsk("g54p/bucket?mode=put_throws_once");
  await alarm(Date.now() + 200_000);
  const failed = await cf();
  console.log(`# G54 L publishedcase after a recorded failure: ${JSON.stringify(failed)}`);
  assert.equal(at(failed, "state"), "retrying");
  assert.equal(at(failed, "code"), "BUCKET_FAILED");
  for (const k of ["step", "error", "detail", "why"]) assert.equal(k in searched(failed, "failed"), false, `${k} stays in the row and the log`);
  assert.ok(!JSON.stringify(await read()).includes("injected"), "the thrown message is not in the public answer");
  await alarm();
  const builtNow = await cf();
  console.log(`# G54 L publishedcase after the sweep: ${JSON.stringify(builtNow)}`);
  assert.equal(at(builtNow, "state"), "built");
  await hold(false);
});
