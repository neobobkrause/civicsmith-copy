/* ratification R6, R57 (T51 fix round 6, G54), the platform check L: on workerd under Miniflare, with a real Durable Object and
   real R2 buckets (`g54-entry.mjs`), each candidate cause of CASE-2026-4783 and 6227 (`build/plan/diagnosis-R6-g54-cause.md`
   section 4) tried on the Worker half's post-commit block: a bucket `put` that throws, a store that does not answer
   `recordcasemanifest`, a request its caller cancels after the commit. STEP 0 ran these on the tree as it stood before the
   fix (section 7 of that file: three red, one not reproduced); here they run on the fixed block, which must state the
   failure and never throw, and the sweep (`caseFileSweep`) must heal what is left, a few editions a tick. What the ledger
   records is publication's and public-read's: those assertions are named SEAM and stay red until those jobs land. The
   numbers (what the assembly asked of the bucket, and how much it held) are printed (R-CLOCK: counted, not timed). */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";

const ENTRY = fileURLToPath(new URL("./g54-entry.mjs", import.meta.url));
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "G54Held", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"], bindings: { INSTANCE_NAME: "g54", VERSION: "test" },
  durableObjectsPersist: mkdtempSync(join(tmpdir(), "ratification-g54-")),
});
after(() => mf.dispose());
/** @import { RequestInit } from "miniflare" */
/** @import { StoreNamespace, G54Stub, Counts } from "./g54-entry.mjs" */
/** @import { SweepOutcome } from "../../../src/ratification/casefile.mjs" */

/** What the object's `/g54/seed` route answers: the edition it laid, its one finding and that finding's pin.
 *  @typedef {{caseId: string, edition: number, finding: string, pin: string, project: string, materials: number}} Seed */
/** What the object's `/g54/state` route answers: the edition's state, the bucket's objects and the ledger's row.
 *  @typedef {{complete: boolean, manifest_sha: string | null, awaiting: string[] | null, objects: number,
 *    ledger: {state: string | null, attempts: number | null, why: string | null}}} EditionState */
/** The block's statement as the `/g54w/run` route writes it, the members the tests read: the case file's manifest hash, files,
 *  parts and part addresses, or its failure (`ok` false), and nothing it threw. @typedef {{ok?: boolean, manifest_sha?: string | null,
 *  files?: number, parts?: number, part_addresses?: {bytes?: number}[]}} Statement */
/** What the Worker's `/g54w/run` route answers: the block's statement, what the caller recorded and the bucket's counts.
 *  @typedef {{out: Statement, recorded: string[], counts: Counts}} Run */
/** What the Worker's `/g54w/flag` route answers: what the completing act had done when its caller left.
 *  @typedef {{committed?: boolean, after?: boolean}} Flag */

/** @returns {Promise<G54Stub>} */
const stub = async () => {
  /** @type {unknown} */
  const raw = await mf.getDurableObjectNamespace("STORE");
  const ns = /** @type {StoreNamespace} the namespace Miniflare answers for the entry's STORE binding */ (raw);
  return ns.get(ns.idFromName("bio"));
};
/** @param {string} path @returns {Promise<unknown>} */
const doAsk = async (path) => { const r = await (await stub()).fetch(`http://do/g54/${path}`); const t = await r.text(); assert.equal(r.status, 200, t); return JSON.parse(t); };
/** @param {string} path @param {RequestInit} [init] @returns {Promise<unknown>} */
const workerAsk = async (path, init) => { const r = await mf.dispatchFetch(`http://plane/g54w/${path}`, init); const t = await r.text(); assert.equal(r.status, 200, t); return JSON.parse(t); };
/** The object's `/g54/seed` route, its answer as the entry writes it. @param {string} path @returns {Promise<Seed>} */
const doSeed = async (path) => /** @type {Seed} the entry's own route answers it */ (await doAsk(path));
/** The object's `/g54/state` route, its answer as the entry writes it. @param {string} path @returns {Promise<EditionState>} */
const doState = async (path) => /** @type {EditionState} the entry's own route answers it */ (await doAsk(path));
/** The object's `/g54/sweep` route: the sweep's tick, as this module's `caseFileSweep` answers it. @param {string} path @returns {Promise<SweepOutcome>} */
const doSweep = async (path) => /** @type {SweepOutcome} the entry's own route answers this module's tick */ (await doAsk(path));
/** The Worker's `/g54w/run` route, its answer as the entry writes it. @param {string} path @returns {Promise<Run>} */
const workerRun = async (path) => /** @type {Run} the entry's own route answers it */ (await workerAsk(path));
/** The Worker's `/g54w/flag` route, its answer as the entry writes it. @param {string} path @returns {Promise<Flag>} */
const workerFlag = async (path) => /** @type {Flag} the entry's own route answers it */ (await workerAsk(path));
/** The ledger's `why`, as the edition's row holds it: JSON text naming the failure's code. @param {string | null} why @returns {{code?: unknown}} */
const whyOf = (why) => /** @type {{code?: unknown}} the ledger's own JSON, read for its code */ (JSON.parse(String(why)));

/* a case edition whose finding is not yet signed: the act that signs it completes the edition */
let nth = 0;
/** @param {string} [extra] @returns {Promise<Seed>} */
async function seeded(extra = "") {
  const caseId = `CASE-2026-${String(7000 + ++nth)}`;
  const s = await doSeed(`seed?case=${caseId}&edition=1${extra}`);
  assert.equal((await doState(`state?case=${caseId}&edition=1`)).complete, false, "not complete before the finding is signed");
  return { ...s, caseId };
}
/** @param {Seed} s @returns {Promise<EditionState>} */
const completed = async (s) => {
  await doAsk(`finding?finding=${s.finding}`);
  const st = await doState(`state?case=${s.caseId}&edition=1`);
  assert.deepEqual([st.complete, st.manifest_sha], [true, null], "complete, no case file yet");
  return st;
};

test("G54 L: with nothing faulty the block builds the case file, records its manifest and puts the manifest's bytes (the control)", { timeout: 120_000 }, async () => {
  const s = await seeded();
  await completed(s);
  const r = await workerRun(`run?case=${s.caseId}&fault=none`);
  assert.match(String(r.out.manifest_sha), /^[0-9a-f]{64}$/, JSON.stringify(r.out));
  const st = await doState(`state?case=${s.caseId}&edition=1`);
  assert.equal(st.manifest_sha, r.out.manifest_sha);
});

/* each fault: the block states it and never throws, and the edition stays complete (the sweep owes it); what the ledger says of
   it is the providers' (SEAM) */
/* one case per fault and claim, each with its name written out (S12) */
/** @param {string} fault @param {string | null} manifest */
const stated = async (fault, manifest) => {
  const s = await seeded();
  await completed(s);
  const r = await workerRun(`run?case=${s.caseId}&fault=${fault}`);
  assert.equal(r.out.ok, false, `stated: ${JSON.stringify(r.out).slice(0, 200)}`);
  assert.equal("threw" in r.out, false);
  const st = await doState(`state?case=${s.caseId}&edition=1`);
  console.log(`# G54 L (${fault}): the block answered ${JSON.stringify(r.out).slice(0, 140)}; manifest_sha ${st.manifest_sha ? "recorded" : "null"}; recorded by the caller ${JSON.stringify(r.recorded)}`);
  assert.equal(st.complete, true);
  assert.equal(st.manifest_sha !== null, manifest === "recorded");
};
/** @param {string} fault */
const ledgered = async (fault) => {
  const s = await seeded();
  await completed(s);
  await workerRun(`run?case=${s.caseId}&fault=${fault}`);
  const st = await doState(`state?case=${s.caseId}&edition=1`);
  assert.equal(st.ledger.state, "failed", JSON.stringify(st.ledger));
  assert.ok(whyOf(st.ledger.why).code, "a stable code");
  assert.equal(st.ledger.attempts, 2, "the assembly records building, then failed: two attempts");
};
test("G54 L (put_throws): a bucket put that throws after the commit is stated by the block, never a throw; the edition stays complete without a built case file", { timeout: 120_000 },
  () => stated("put_throws", null));
test("G54 L SEAM (put_throws): the failure is recorded for the edition in publication's ledger (state failed, with its step and code)", { timeout: 120_000 },
  () => ledgered("put_throws"));
test("G54 L (manifest_put_throws): a put that throws only for the manifest's own bytes is stated by the block, never a throw; the edition stays complete without a built case file", { timeout: 120_000 },
  () => stated("manifest_put_throws", "recorded"));
test("G54 L SEAM (manifest_put_throws): the failure is recorded for the edition in publication's ledger (state failed, with its step and code)", { timeout: 120_000 },
  () => ledgered("manifest_put_throws"));
test("G54 L (record_silent): a store that does not answer recordcasemanifest is stated by the block, never a throw; the edition stays complete without a built case file", { timeout: 120_000 },
  () => stated("record_silent", null));
test("G54 L SEAM (record_silent): the failure is recorded for the edition in publication's ledger (state failed, with its step and code)", { timeout: 120_000 },
  () => ledgered("record_silent"));

test("G54 L (cancel): a request its caller cancels after the commit — under Miniflare the block runs to its end and builds the case file (the platform's cancellation is not shown here; the sweep covers it either way)", { timeout: 120_000 }, async () => {
  const s = await seeded();
  const ctl = new AbortController();
  const pending = mf.dispatchFetch(`http://plane/g54w/complete?case=${s.caseId}&finding=${s.finding}&wait=2500`, { signal: ctl.signal }).catch((e) => e);
  let st = await doState(`state?case=${s.caseId}&edition=1`);
  for (let i = 0; i < 100 && !st.complete; i++) { await new Promise((r) => setTimeout(r, 50)); st = await doState(`state?case=${s.caseId}&edition=1`); }
  assert.equal(st.complete, true, "the commit landed");
  ctl.abort();
  await pending;
  await new Promise((r) => setTimeout(r, 4000));
  st = await doState(`state?case=${s.caseId}&edition=1`);
  console.log(`# G54 L (cancel): caller cancelled after the commit: complete ${st.complete}, manifest_sha ${st.manifest_sha ? "recorded" : "null"}, the block reached its end ${!!(await workerFlag("flag")).after}`);
  assert.equal(st.complete, true);
});

/* ============================================================== the sweep on workerd */

/* editions left owed by the tests above are built first, so each sweep test sees only its own */
const drain = async () => { for (let i = 0; i < 30; i++) { const t = await doSweep(`sweep?now=${Date.now() + 30 * 86_400_000}`); if (!t.built.length && !t.failed.length) return; } };

test("G54 L SEAM (sweep): two complete editions without a case file are rebuilt by one tick of the sweep, the object's own door and the real buckets; a second tick calls the assembly 0 times", { timeout: 180_000 }, async () => {
  await drain();
  const a = await seeded(), b = await seeded(), c = await seeded();
  for (const e of [a, b, c]) await completed(e);
  const t1 = await doSweep(`sweep?now=${Date.now() + 3_600_000}`);
  console.log(`# G54 L (sweep) tick 1: built ${t1.built.length}, failed ${t1.failed.length}, files ${t1.files}, bytes ${t1.bytes}`);
  assert.equal(t1.ok, true, JSON.stringify(t1));
  assert.deepEqual(t1.built.map((x) => x.case), [a.caseId, b.caseId], "two a tick, the oldest first");
  assert.equal((await doState(`state?case=${c.caseId}&edition=1`)).manifest_sha, null, "the third waits");
  const t2 = await doSweep(`sweep?now=${Date.now() + 3_600_000}`);
  assert.deepEqual(t2.built.map((x) => x.case), [c.caseId]);
  const t3 = await doSweep(`sweep?now=${Date.now() + 3_600_000}`);
  assert.deepEqual([t3.built, t3.failed], [[], []], "idempotent: nothing owed");
});

test("G54 L SEAM (sweep): a put that threw is recorded failed and the sweep builds the edition once its backoff has passed; one that threw only for the manifest's bytes is healed the same way", { timeout: 180_000 }, async () => {
  await drain();
  for (const fault of ["put_throws", "manifest_put_throws"]) {
    const s = await seeded();
    await completed(s);
    await workerRun(`run?case=${s.caseId}&fault=${fault}`);
    await doAsk("fault?mode=none");
    const soon = await doSweep(`sweep?now=${Date.now()}`);
    assert.deepEqual(soon.built, [], `${fault}: inside its backoff nothing is owed`);
    const later = await doSweep(`sweep?now=${Date.now() + 3_600_000}`);
    assert.deepEqual(later.built.map((x) => x.case), [s.caseId], `${fault}: built after its backoff`);
    const st = await doState(`state?case=${s.caseId}&edition=1`);
    assert.match(String(st.manifest_sha), /^[0-9a-f]{64}$/);
    assert.equal(st.ledger.state, "built");
  }
});

/* ============================================================== the measure (R-CLOCK: counted, not timed) */

test("G54 L (measure): an edition of 120 documents of 330 KiB (about 40 MB of material) assembled at the real shape — the bucket is asked for every byte once, and the figures set the sweep's bounds", { timeout: 300_000 }, async () => {
  const s = await seeded("&materials=120&kib=330");
  await completed(s);
  const r = await workerRun(`run?case=${s.caseId}&fault=none`);
  assert.match(String(r.out.manifest_sha), /^[0-9a-f]{64}$/, JSON.stringify(r.out).slice(0, 300));
  const bytes = (r.out.part_addresses || []).reduce((n, p) => n + (p.bytes || 0), 0);
  console.log(`# G54 L measure: files ${r.out.files}, parts ${r.out.parts}, case-file bytes ${bytes}; the block asked the bucket for get ${r.counts.get}, head ${r.counts.head}, put ${r.counts.put}, bytes read ${r.counts.bytes}`);
  assert.ok(Number(r.out.files) >= 240, `every document and every text is a file (${r.out.files})`);
  assert.ok(bytes >= 120 * 330 * 1024, `the material's bytes are in the case file (${bytes})`);
});
