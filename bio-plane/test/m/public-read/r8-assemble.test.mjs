/* public-read — R44 (fix round 8, G121; `build/plan/fix-round-8-T51.md`): the case file is assembled in groups. One
   `caseratify` of the smallest case made 38 R2 calls inside the act, one at a time: each file a `head` then a `put`, each
   material read after the last. The assembly now runs the reads of materials, and the `head` and `put` of every file, in
   groups of 8 and writes the same objects. Every case here is the real commit (`publication`), the real store and the real
   assembly (`assembleCaseContainer`); the bucket stand-in records the start and end of each call and answers after a wait,
   as R2 does, so a call issued after another has ended is seen as depth. A count of calls and of concurrency, never a time
   taken inside the object (R-CLOCK). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { world, stubOf, bucket, okOf, resultOf } from "./fixture.mjs";
import { bindPublishedPlane, assembleCaseContainer } from "../../../src/publication/worker.mjs";
import { buildCaseFile, CASEFILE_GROUP } from "../../../src/public-read/casefile.mjs";
/** @import { Bucket } from "./fixture.mjs" */
/** @import { CaseFileFacts } from "../../../src/public-read/casefile.mjs" */
/** A bucket call's kind. @typedef {"get" | "head" | "put"} CallKind */
/** The case file's manifest, read back from the bucket where this module's assembly wrote it (R2: its own bytes), the
 *  members these tests read. @typedef {{files: {sha256: string}[]}} ManifestRead */

/* what a decoded store reply's `result` reads; as reading a member of nothing, a TypeError where the reply is JSON null */
/** @param {unknown} v */
const resultIn = (v) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading 'result')`);
  return resultOf(v);
};
/** @param {object} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
bindPublishedPlane({
  json, STORE_SILENT_REASON: "STORE_DID_NOT_ANSWER", STORE_SILENT_DETAIL: "silent", PUBLISHED_STORE: "bio",
  doAnswer: async (res) => {
    /** @type {unknown} */
    let out = null;
    try { out = await (await res).json(); } catch { out = null; }
    return okOf(out) === true ? { answered: true, result: resultOf(out) } : { answered: false }; },
  storeSilent: (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502),
  requiredArgument: (op, argument, shape, error) => ({ ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, error }),
});
/** A wait of `ms` milliseconds, as R2 answers after one. @param {number} ms @returns {Promise<void>} */
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** @param {string} s */
const enc = (s) => new TextEncoder().encode(s);
/** @param {Uint8Array} b */
const hex = (b) => createHash("sha256").update(b).digest("hex");
const CASE = "CASE-2026-0001", F = "INQ-2026-0001", DOC = "INFO-2026-0001-minutes";
const MATERIALS = 10;   // with the case's own files, well over 12 files
const NONE = 0;         // the walker's one-finding case: no material but the one document
/** @param {string} ref @param {string} sha */
const row = (ref, sha) => ({ ref, kind: "document", sha, text_sha: null, origin: null, archived_copy: null, included: true,
                             rests_under: "load_bearing" });

/* A complete edition over F with MATERIALS more included materials, each held in the bucket under its own hash. */
function scene(MATERIALS = 10) {
  const w = world(), env = { PUBLISHED: bucket() };
  w.doc(DOC);
  w.member("olive");
  const proj = w.project("Parks", "olive");
  w.inquiry(F, { legs: [{ target: DOC }] });
  const pin = w.head(F);
  const sha = w.row(`SELECT capture_sha FROM register WHERE bundle_id=?`, DOC).capture_sha;
  const extra = Array.from({ length: MATERIALS }, /** @param {unknown} _ @param {number} i */ (_, i) => {
    const bytes = enc(`material number ${i} of the case`);
    env.PUBLISHED.m.set(`bio/published/${hex(bytes)}`, bytes);
    return row(`INFO-2026-01${String(i).padStart(2, "0")}-extra`, hex(bytes));
  });
  w.prepare(CASE, 1, { format: "bio-case-document/7", project: proj, roles: [{ target: F, version_sha: pin }], materials: [row(DOC, sha), ...extra] });
  assert.equal(w.signCase(CASE, 1, { project: proj, roster: [{ bundle_id: F, version_sha: pin }] }).ok, true);
  assert.equal(w.signFinding(F).ok, true);
  env.PUBLISHED.m.set(`bio/published/${pin}`, enc(w.text(F)));
  env.PUBLISHED.m.set(`bio/published/${sha}`, enc(`the text of ${DOC}`));
  return { w, env };
}

/* The bucket, instrumented: every `get`, `head` and `put` waits a few milliseconds and is recorded with the number of calls
   of its kind in flight at its start. `heldAt` is the in-flight count at the peak. */
/** @param {{PUBLISHED: Bucket}} env @param {{absent?: boolean}} [how] */
function recorded(env, { absent = false } = {}) {
  /** @type {{get: string[], head: string[], put: string[]}} */
  const log = { get: [], head: [], put: [] };
  const real = env.PUBLISHED, flight = { get: 0, head: 0, put: 0 }, peak = { get: 0, head: 0, put: 0 };
  /* `levels`: a call's level is one more than the deepest call that had ended when it started, so a call that waited for
     another to end sits below it and calls issued together share a level: the longest awaited chain of R2 calls is the top level. */
  let ended = 0, depth = 0;
  /* `call` is the bucket's own call of that kind, looked up on the bucket as each call is made */
  /** @template R @param {CallKind} kind @param {(k: string, v: unknown) => Promise<R>} call @param {((r: R) => R) | null} [answer]
   *  @returns {(k: string, v?: unknown) => Promise<R>} */
  const wrap = (kind, call, answer = null) => async (k, v) => {
    flight[kind] += 1; peak[kind] = Math.max(peak[kind], flight[kind]); log[kind].push(k);
    const level = ended + 1; depth = Math.max(depth, level);
    try { await pause(4); const r = await call(k, v); return answer ? answer(r) : r; } finally { flight[kind] -= 1; ended = Math.max(ended, level); }
  };
  /** @param {string} k */
  const get = (k) => real.get(k);
  /** @param {string} k */
  const head = (k) => real.head(k);
  /** @param {string} k @param {unknown} v */
  const put = (k, v) => real.put(k, v);
  env.PUBLISHED = { m: real.m, get: wrap("get", get), head: absent ? wrap("head", head, () => null) : wrap("head", head), put: wrap("put", put) };
  return { log, peak, depth: () => depth };
}

/* `fresh`: the bucket holds none of the files under the case's keys yet (every `head` answers absent), so every file is put; else
   the objects the commit already copied are found by their `head` and not put again. */
for (const fresh of [true, false]) test(`R44 G121 the case file's reads of materials and its head and put of every file run in groups of 8, and the same objects are written (${fresh ? "every file new" : "copied objects found by head"})`, async () => {
  const { w, env } = scene();
  const seeded = new Set(fresh ? [] : env.PUBLISHED.m.keys()), initial = new Set(env.PUBLISHED.m.keys());
  const rec = recorded(env, { absent: fresh });
  const cs = w.p.caseEditionState(CASE, 1, "parks-group");
  const out = await assembleCaseContainer({ env, stub: stubOf(w), storeName: "bio", cs, via: "test" });
  assert.equal("case_file" in out ? out.case_file : undefined, "built", JSON.stringify(out).slice(0, 300));
  const files = "files" in out ? out.files : undefined;
  assert.ok(Number(files) >= 12, `a case file of at least 12 files (${files})`);

  assert.ok(rec.peak.put >= 1, `put: the files owed are put (${rec.peak.put})`);
  assert.ok(rec.peak.get >= 6, `get: peak concurrency at least 6 (${rec.peak.get})`);
  /** @type {CallKind[]} */
  const kinds = ["head", "put", "get"];
  for (const k of kinds) assert.ok(rec.peak[k] <= CASEFILE_GROUP, `${k}: groups of ${CASEFILE_GROUP}, never more (${rec.peak[k]})`);

  /* the same objects: every file the manifest lists, once, and the manifest's own bytes; the bucket's other keys are the seeds */
  const manifestSha = "manifest_sha" in out ? out.manifest_sha : undefined;
  const manifest = /** @type {ManifestRead} */ (JSON.parse(new TextDecoder().decode(env.PUBLISHED.m.get(`bio/published/${manifestSha}`))));
  const expected = new Set([...manifest.files.map((f) => `bio/published/${f.sha256}`), `bio/published/${manifestSha}`]);
  const written = rec.log.put;
  assert.equal(new Set(written).size, written.length, "no object is put twice");
  /* an object read from the bucket at its hash is held there (G121b), whatever a `head` would say; every other small file is put
     by its hash, the bytes under a held key being the same bytes (G121b: no `head` before the put) */
  const read = new Set(rec.log.get);
  assert.deepEqual([...new Set(written)].sort(), [...expected].filter((k) => !read.has(k)).sort(), "the golden set of keys");
  assert.deepEqual([...env.PUBLISHED.m.keys()].filter((k) => !initial.has(k)).sort(), [...new Set(written)].filter((k) => !initial.has(k)).sort());
  assert.ok(manifest.files.every((f) => env.PUBLISHED.m.has(`bio/published/${f.sha256}`)), "every file the manifest lists is held");
});

/* G121b (K4850; re-walk 8 B, `assemble;dur` 1.7-2.3 s): the awaited chain of R2 calls. Counted, never timed (R-CLOCK): the
   level of a call is one more than the deepest call that had ended when it started. Today: reads in groups, then a `head`
   and a `put` of each group of files, then the manifest's `head` and `put` after it is recorded, 7 levels on this case. */
/** @type {[string, number][]} */
const CHAIN_CASES = [["the walker's one-finding case", NONE], ["a case of twelve files and more", 10]];
for (const [name, materials] of CHAIN_CASES) test(`R44 G121b the case file's awaited chain of R2 calls is what its data dependencies require, ${name}`, async () => {
  const { w, env } = scene(materials);
  const rec = recorded(env, { absent: true });
  const cs = w.p.caseEditionState(CASE, 1, "parks-group");
  const out = await assembleCaseContainer({ env, stub: stubOf(w), storeName: "bio", cs, via: "test" });
  assert.equal("case_file" in out ? out.case_file : undefined, "built", JSON.stringify(out).slice(0, 300));
  /* one level to read what the case holds, one to write what it derives and its manifest together */
  assert.ok(rec.depth() <= 3, `at most 3 levels of awaited R2 calls (${rec.depth()})`);
  const manifestSha = "manifest_sha" in out ? out.manifest_sha : undefined;
  const manifest = /** @type {ManifestRead} */ (JSON.parse(new TextDecoder().decode(env.PUBLISHED.m.get(`bio/published/${manifestSha}`))));
  assert.ok(manifest.files.every((f) => env.PUBLISHED.m.has(`bio/published/${f.sha256}`)), "every file the manifest lists is held");
  /** @type {CallKind[]} */
  const kinds = ["head", "put", "get"];
  for (const k of kinds) assert.ok(rec.peak[k] <= CASEFILE_GROUP, `${k}: never more than ${CASEFILE_GROUP} at once (${rec.peak[k]})`);
});

test("R44 G121b an object the assembly read from the bucket at its hash is neither asked after nor written again", async () => {
  const { w, env } = scene(10);
  const rec = recorded(env, { absent: true });
  const cs = w.p.caseEditionState(CASE, 1, "parks-group");
  const before = new Set(env.PUBLISHED.m.keys());
  const out = await assembleCaseContainer({ env, stub: stubOf(w), storeName: "bio", cs, via: "test" });
  assert.equal("case_file" in out ? out.case_file : undefined, "built");
  for (const k of rec.log.get) {
    assert.ok(!rec.log.put.includes(k), `${k} was read and is not written`);
    assert.ok(!rec.log.head.includes(k), `${k} was read and is not asked after`);
  }
  assert.ok(rec.log.get.length >= 11, "the materials were read");
  assert.deepEqual([...env.PUBLISHED.m.keys()].filter((k) => !before.has(k)).sort(), [...new Set(rec.log.put)].filter((k) => !before.has(k)).sort());
});

test("R44 G121b a file put that fails stops the case file before anything is recorded, at the bucket_put step; a manifest put that fails, at manifest_put, after the record", async () => {
  for (const [which, step] of [["file", "bucket_put"], ["manifest", "manifest_put"]]) {
    const { w, env } = scene(0);
    const real = env.PUBLISHED.put.bind(env.PUBLISHED);
    const cs = w.p.caseEditionState(CASE, 1, "parks-group");
    let recorded = false;
    const stub = stubOf(w), fetch = stub.fetch.bind(stub);
    stub.fetch = (req, init) => { if (String(typeof req === "string" ? req : req.url).includes("recordcasemanifest")) recorded = true; return fetch(req, init); };
    env.PUBLISHED.put = async (k, v) => {
      const text = new TextDecoder().decode(v);
      let isManifest = false;
      try {
        /** @type {unknown} its own manifest's bytes or a file's */
        const m = JSON.parse(text);
        /* as reading `files` of null throws here, and is caught: not a manifest */
        if (m === null) throw new TypeError("Cannot read properties of null (reading 'files')");
        isManifest = typeof m === "object" && "files" in m && "parts" in m && Array.isArray(m.files) && Array.isArray(m.parts);
      } catch { /* not JSON: a file */ }
      if ((which === "manifest") === !!isManifest) throw new Error("bucket write refused");
      return real(k, v);
    };
    const out = await assembleCaseContainer({ env, stub, storeName: "bio", cs, via: "test" });
    assert.equal(out.ok, false, which);
    assert.equal(out.step, step, which);
    assert.equal(out.code, "BUCKET_FAILED", which);
    if (which === "file") assert.equal(recorded, false, "nothing is recorded over files that were not put");
  }
});

test("R44 G121 buildCaseFile reads its materials in groups of 8 and answers what the one-at-a-time read answered", async () => {
  const { w, env } = scene();
  /* the module's own `casefilefacts` op, decoded as its store answers it (R2) */
  const facts = /** @type {CaseFileFacts} */ (resultIn(await (await stubOf(w).fetch(`http://do/casefilefacts?caseId=${CASE}&edition=1`)).json()));
  /** @param {string} sha */
  const plain = async (sha) => { const o = await env.PUBLISHED.get(`bio/published/${sha}`); return o ? new Uint8Array(await o.arrayBuffer()) : null; };
  let flight = 0, peak = 0, calls = 0;
  /** @param {string} sha */
  const slow = async (sha) => { calls += 1; flight += 1; peak = Math.max(peak, flight); try { await pause(4); return await plain(sha); } finally { flight -= 1; } };
  const grouped = await buildCaseFile({ facts, group: "parks-group", read: slow });
  let seq = 0; const one = /** @param {string} sha */ async (sha) => { seq += 1; return plain(sha); };
  const sequential = await buildCaseFile({ facts, group: "parks-group", read: one });
  assert.equal(grouped.ok, true);
  assert.ok(peak >= 6 && peak <= CASEFILE_GROUP, `read concurrency between 6 and ${CASEFILE_GROUP} (${peak})`);
  assert.ok(calls <= seq, `no read the one-at-a-time assembly did not make (${calls} against ${seq})`);
  assert.deepEqual("manifest" in grouped ? grouped.manifest : undefined, "manifest" in sequential ? sequential.manifest : undefined);
  assert.deepEqual("unheld" in grouped ? grouped.unheld : undefined, "unheld" in sequential ? sequential.unheld : undefined);
  /* each answer's files; as reading a member of nothing, a TypeError where it has none */
  if (!("files" in grouped) || !("files" in sequential)) throw new TypeError("Cannot read properties of undefined (reading 'map')");
  assert.deepEqual(grouped.files.map((f) => [f.path, f.sha256, f.part]), sequential.files.map((f) => [f.path, f.sha256, f.part]));
});

test("R44 G121 a read that throws still stops the assembly at the build step, as the one-at-a-time read did", async () => {
  const { w, env } = scene();
  const real = env.PUBLISHED.get.bind(env.PUBLISHED);
  const sha = hex(enc("material number 3 of the case"));
  env.PUBLISHED.get = async (k) => { if (k === `bio/published/${sha}`) throw new Error("bucket read refused"); return real(k); };
  const cs = w.p.caseEditionState(CASE, 1, "parks-group");
  const out = await assembleCaseContainer({ env, stub: stubOf(w), storeName: "bio", cs, via: "test" });
  assert.equal(out.ok, false);
  assert.equal("case_file" in out ? out.case_file : undefined, undefined);
  assert.equal(out.step, "build");
  assert.equal(out.code, "UNKNOWN");
});

test("R44 G121b a sliding window runs at most 8 at once, starts the next as one ends, answers in the items' order, and starts nothing after a failure", async () => {
  const { inWindow } = await import("../../../src/public-read/casefile.mjs");
  let flight = 0, peak = 0;
  /** @type {number[]} */
  const started = [];
  const out = await inWindow(Array.from({ length: 20 }, /** @param {unknown} _ @param {number} i */ (_, i) => i), async (i) => {
    started.push(i); flight += 1; peak = Math.max(peak, flight);
    try { await pause(i % 3 === 0 ? 8 : 2); return i * 2; } finally { flight -= 1; }
  });
  assert.equal(peak, CASEFILE_GROUP);
  assert.deepEqual(out.map((r) => ("value" in r ? r.value : undefined)), Array.from({ length: 20 }, /** @param {unknown} _ @param {number} i */ (_, i) => i * 2));
  assert.deepEqual(started, [...started].sort((a, b) => a - b), "in order of start");
  const failed = await inWindow(Array.from({ length: 30 }, /** @param {unknown} _ @param {number} i */ (_, i) => i), async (i) => { await pause(2); if (i === 3) throw new Error("no"); });
  const fourth = failed[3];
  /* as reading a member of nothing, a TypeError where the window answered no fourth call */
  if (!fourth) throw new TypeError("Cannot read properties of undefined (reading 'status')");
  assert.equal(fourth.status, "rejected");
  assert.ok(failed.filter((r) => r).length < 30, "no call is started after one failed");
});
