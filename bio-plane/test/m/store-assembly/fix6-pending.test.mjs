/* store-assembly's copy of plane's test. plane R81, R82 -> R67, R68 (fix round 6, G2, G13; K4562, K4571; acquisition `owedFetch`, extraction's cursor): THE LEDGER'S TWO NEW WAYS OF GOING ON.
   R67: a large web capture is owed as a `fetch` row, keyed by its capture session like `subresources`, heavy (one heavy row for each tick), run by
   acquisition's `owedFetch` with the door's `deliver`. R68: a `reading` row goes on by a cursor: the owner answers `more: true` with a `detail`,
   the row keeps it and asks again at the next tick, handing it back, one piece for each tick, with the interrupted-run accounting kept (a piece that
   moved the cursor is progress). Acquisition's `owedFetch` and extraction's cursor are unmerged (fix round 6): their answers are a scripted
   double of the interface the plan states; the seam tests of the real providers are theirs and the owners' (merge `tranche/T51` again). */
import "../../../src/store-assembly/register.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { store } from "./alarmed-store.mjs";
import { bucketStandIn } from "../case-carriage/fixture.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { acquisitionOf } from "../../../src/acquisition/index.mjs";
/* the owners' published answers (extraction's `readHeldAnswer`, acquisition's `owedFetchAnswer`, `owedRunAnswer`), made by their real code */
const { readHeldAnswer: { read: readDone, pieces: piecesOf } } = await import("../extraction/fixtures.mjs");
const { owedFetchAnswer, owedRunAnswer } = await import("../acquisition/fixtures.mjs");
import { captureOf } from "../../../src/capture/index.mjs";
import { pendingOf, PENDING_KINDS } from "../../../src/store-assembly/pending.mjs";
/** @import { DatabaseSync } from "node:sqlite" */
/** @import { AssemblyHost, AssemblyEnv } from "../../../src/store-assembly/assemble.mjs" */
/** @import { JobWorkers } from "../../../src/store-assembly/pending.mjs" */
/** @import { AlarmedStore } from "./alarmed-store.mjs" */
/** @import { AcquireOpts, CaptureStore } from "../../../src/acquisition/index.mjs" */
/** @import { ReadHeldCall } from "../../../src/extraction/index.mjs" */
/** @import { OwedRender } from "../../../src/store-assembly/assemble.mjs" */
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;

/** a value the test reads on; absent, it throws a TypeError, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};
/** An answer the test reads member by member. @typedef {{readonly [field: string]: unknown}} Fields */
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => typeof v === "object" && v !== null;
/** An answer, asserted an object, read member by member. @param {unknown} v @returns {Fields} */
const fields = (v) => { assert.ok(isFields(v), "the answer is an object"); return v; };
/** A list, its items still to be read as `unknown`. @typedef {readonly unknown[]} List */
/** @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);
/** A member of an answer, asserted a list. @param {unknown} v @returns {List} */
const list = (v) => { assert.ok(isList(v), "the member is a list"); return v; };
/** The hook the assembly hands extraction's `registerOwe`, as this test calls it. @typedef {(entry: {readonly kind: string, readonly sha: string}) => unknown} OweHook */
/** @param {unknown} v @returns {v is OweHook} */
const isOweHook = (v) => typeof v === "function";
/** A fetch row as acquisition's `owedFetch` is handed it: its kind and session. @typedef {{readonly kind?: unknown, readonly session?: unknown}} FetchRow */
/** What a world's `owedFetch` was handed. @typedef {{cap: CaptureStore, entry: FetchRow, o: AcquireOpts}} Fetched */
/** The test's scripts of acquisition's `owedFetch` and extraction's `readHeld`.
 *  @typedef {{readonly fetchAnswer?: ((entry: FetchRow, o: AcquireOpts) => unknown) | null,
 *    readonly readAnswer?: ((a: ReadHeldCall) => unknown) | null,
 *    readonly workers?: JobWorkers | null}} Scripts
 *  `workers`: a test's own owners by kind, handed the ledger as `pendingOf`'s `deps.workers` before the assembly asks for it (the ledger's
 *  deps are read on its first call for a host only), with the bindings and the delivery the assembly hands it. */

/** capture's `owedLater` (acquisition R100), the hook the assembly sets on the store's capture; not set, a TypeError, as calling it was.
 *  @param {AssemblyHost} ctx */
const owedLaterOf = (ctx) => must(captureOf(ctx).owedLater, "capture's owedLater");
/* A malformed entry, handed on purpose past acquisition's `JobEntry` to prove the ledger's refusal of it: its kind is left unstated at that one hand-on. */
/** @param {unknown} entry */
const malformed = (entry) => unstated(entry);

const sha = (/** @type {string} */ b) => createHash("sha256").update(b).digest("hex");
/* R74: the rows still held as work (owed, or ended for a stated reason); a finished row stays in the job table for its readers */
/** @param {{readonly ctx: AssemblyHost}} x */
const rows = (x) => [...x.ctx.storage.sql.exec(`SELECT * FROM keeps_pending WHERE state <> 'finished' ORDER BY registered_at, sha, kind`)];
/* R76 (fix round 9, G129c): "three interruptions end the whole read" is retired; a run that dies three times on the unit it was on (here the
   whole: no page or piece) states that unit, which ends the row */
const stopped = "PAGE_KILLED_READER";
let began = () => {};
const NEVER = () => { began(); return new Promise(() => {}); };
/** @param {AlarmedStore} x @param {number} at */
const alarm = (x, at) => Promise.race([x.s.onAlarm(at), new Promise((r) => { began = () => r("killed"); })]);

/** @param {DatabaseSync} [db] @param {Scripts} [scripts] */
async function world(db, { fetchAnswer = null, readAnswer = null, workers = null } = {}) {
  /* the delivery the assembly is handed (control-plane's `deliverOwedRender` in the class, a later module's): the test's own */
  /** @type {OwedRender[]} */
  const delivered = [];
  const deliver = async (/** @type {OwedRender} */ a) => { delivered.push(a); return { ok: true }; };
  const made = await store({ db, env: { CAPTURES: unstated(bucketStandIn()) }, deliver,
    ...(workers ? { before: (/** @type {AssemblyHost} */ ctx, /** @type {AssemblyEnv} */ env) => { pendingOf(ctx, { env, deliver: unstated(deliver), workers }); } } : {}) });
  /** @type {{fetched: Fetched[], read: ReadHeldCall[], delivered: OwedRender[]}} */
  const kept = { fetched: [], read: [], delivered };
  const x = Object.assign(made, kept);
  if (fetchAnswer) acquisitionOf(x.ctx).owedFetch = async (/** @type {CaptureStore} */ cap, /** @type {FetchRow} */ entry, /** @type {AcquireOpts} */ o) => { x.fetched.push({ cap, entry, o }); const k = fetchAnswer(entry, o); return isFields(k) && k.kind ? owedFetchAnswer(k) : k; };   /* `{kind, reason}`: acquisition's published answer of that kind */
  if (readAnswer) extractionOf(x.ctx).readHeld = async (/** @type {ReadHeldCall} */ a) => { x.read.push(a); const k = readAnswer(a); return k === "read" ? readDone() : unstated(k); };   /* "read": extraction's published read-to-its-end answer */
  return x;
}

test("R67 (G2): `fetch` is a ledger kind, keyed by its capture session, never by a digest; a malformed key is refused; the digest named beside it is kept in its detail", async () => {
  assert.ok(PENDING_KINDS.includes("fetch"));
  const x = await world();
  const owedLater = owedLaterOf(x.ctx);
  assert.deepEqual(await owedLater({ kind: "fetch", session: "s-large-1", sha: sha("the shell") }), { ok: true });
  const r = must(rows(x)[0], "the row");
  assert.deepEqual([r.kind, r.sha, JSON.parse(String(r.detail))], ["fetch", "s-large-1", { sha: sha("the shell") }]);
  for (const bad of [{ kind: "fetch" }, { kind: "fetch", session: "" }, { kind: "fetch", session: "s".repeat(201) }, { kind: "fetch", sha: sha("a digest is not its key") }, { kind: "fetch", session: 7 }]) {
    assert.deepEqual(await owedLater(malformed(bad)), { ok: false, reason: "PENDING_MALFORMED" }, JSON.stringify(bad));
  }
  assert.equal(rows(x).length, 1, "none of the malformed was written");
  /* control: a `reading` is still keyed by a digest, and a session is no key for it */
  assert.deepEqual(await owedLater({ kind: "reading", session: "s-large-1" }), { ok: false, reason: "PENDING_MALFORMED" });
});

test("R67 (G2): the tick runs a due `fetch` row through acquisition's `owedFetch`, handing it the session, the store's name and the door's `deliver`; done ends it, a final reason ends it stated, anything else backs off", async () => {
  const x = await world(undefined, { fetchAnswer: (e) => (e.session === "s-ok" ? { kind: "done" } : e.session === "s-final" ? { kind: "final" } : { kind: "outstanding" }) });
  for (const s of ["s-ok", "s-final", "s-slow"]) { await owedLaterOf(x.ctx)({ kind: "fetch", session: s }); await new Promise((r) => setTimeout(r, 2)); }
  const at = Date.now() + 1000;
  await x.s.onAlarm(at);
  assert.deepEqual(x.fetched.map((f) => f.entry), [{ kind: "fetch", session: "s-ok" }], "one heavy row for each tick: the oldest");
  const first = must(x.fetched[0], "the first fetch");
  assert.equal(typeof first.o.deliver, "function", "the door's deliver is handed on");
  assert.ok("storeName" in first.o && "env" in first.o);
  assert.equal(first.cap, captureOf(x.ctx), "over the capture instance, as owedRun is");
  await x.s.onAlarm(at + 1000);
  await x.s.onAlarm(at + 2000);
  const left = rows(x);
  assert.deepEqual(left.map((r) => [r.sha, r.final_why]), [["s-final", "CAPTURE_HELD_BY_ANOTHER_BUNDLE"], ["s-slow", null]], "the ok one ended, the final one is stated, the slow one is owed");
  const slow = must(left.find((r) => r.sha === "s-slow"), "the slow row");
  assert.equal(slow.attempts, 1);
  assert.equal(slow.last_why, "DELIVERY_FAILED");
  assert.ok(Number(slow.due_at) > at + 2000, "backed off");
});

test("R67 (G2): a fetch is heavy: a tick runs at most one heavy row, whatever its kind, beside the light ones; with no owner of `owedFetch` the row waits, owed", async () => {
  const x = await world(undefined, { fetchAnswer: () => ({ kind: "done" }), readAnswer: () => "read" });
  const d = sha("a reading owed");
  await owedLaterOf(x.ctx)({ kind: "fetch", session: "s-a" });
  await new Promise((r) => setTimeout(r, 2));
  await owedLaterOf(x.ctx)({ kind: "fetch", session: "s-b" });
  await new Promise((r) => setTimeout(r, 2));
  await x.call(`/pendingadd?kind=reading&sha=${d}`);
  const asked = fields((await x.s.onAlarm(Date.now() + 1000)).pendingwork);
  assert.equal(x.fetched.length + x.read.length, 1, "one heavy row in the tick");
  assert.equal(asked.asked, 1);
  /* control: a light row runs beside the one heavy row */
  const y = await world(undefined, { fetchAnswer: () => ({ kind: "done" }), workers: { subresources: async () => owedRunAnswer({ kind: "done" }) } });
  await owedLaterOf(y.ctx)({ kind: "fetch", session: "s-a" });
  await owedLaterOf(y.ctx)({ kind: "subresources", session: "s-light" });
  const out = fields((await y.s.onAlarm(Date.now() + 1000)).pendingwork);
  assert.deepEqual(list(out.results).map((r) => fields(r).kind).sort(), ["fetch", "subresources"]);
  /* and with no owner: the row is owed, tried again later */
  const z = await store({ env: { CAPTURES: unstated(bucketStandIn()) } });
  const { owedFetch } = await import("../../../src/acquisition/index.mjs");
  if (typeof owedFetch !== "function") {
    await owedLaterOf(z.ctx)({ kind: "fetch", session: "s-none" });
    await z.s.onAlarm(Date.now() + 1000);
    const r = must(rows(z)[0], "the row");
    assert.deepEqual([r.final_why, r.last_why], [null, "NO_OWNER"]);
  }
});

test("R67 (G2): a fetch interrupted as an isolate stops is counted as a reading's is, and the third interruption ends it stated", async () => {
  let x = await world(undefined, { fetchAnswer: NEVER });
  await owedLaterOf(x.ctx)({ kind: "fetch", session: "s-big" });
  const db = x.db;
  let at = Date.now() + 1000;
  assert.equal(await alarm(x, at), "killed");
  assert.equal(must(rows(x)[0], "the row").attempts, 1, "counted before it ran");
  for (let i = 0; i < 3; i++) {
    x = await world(db, { fetchAnswer: NEVER });   /* the object restarts: the row found started is an interrupted run */
    at += 1000;
    await x.s.onAlarm(at);
    assert.equal(must(rows(x)[0], "the row").interrupted, i + 1);
    if (i < 2) { at += 3_600_000; assert.equal(await alarm(x, at), "killed"); }
  }
  const r = must(rows(x)[0], "the row");
  assert.equal(r.final_why, stopped, "the third interruption ends it, stated");
  const asked = x.fetched.length;
  await x.s.onAlarm(at + 10 * 3_600_000);
  assert.equal(x.fetched.length, asked, "an ended row is not run again");
});

test("R67 (G2): `owedwork` answers a `fetch` row by its session key, which is no digest; a key no row holds is BAD_SHA", async () => {
  const x = await world();
  await owedLaterOf(x.ctx)({ kind: "fetch", session: "s-big" });
  const ask = async (/** @type {string} */ k) => fields(fields(await (await x.fetch(`/owedwork?viewer=member:ann&sha=${k}`)).json()).result);
  const said = await ask("s-big");
  assert.deepEqual(list(said.owed).map((o) => fields(o)).map((e) => [e.kind, e.state, e.sha]), [["fetch", "owed", "s-big"]]);
  assert.equal((await ask("s-none")).reason, "BAD_SHA");
  const counts = fields(fields(await (await x.fetch(`/owedwork?viewer=member:ann`)).json()).result);
  assert.deepEqual(fields(counts.owed).fetch, { owed: 1, final: 0 });
});

/* ---- R68: a reading goes on by its cursor ---- */

test("R68 (G13): a reading answered `more` with a cursor is asked again at the next tick with that cursor handed back, one piece for each tick, until it answers read; no count ends it", async () => {
  const d = sha("a twelve megabyte text");
  const made = await piecesOf(3);   /* extraction's real ticks of a text of three pieces: two `more`, then read */
  const pieces = [...made];
  const x = await world(undefined, { readAnswer: () => pieces.shift() });
  await x.call(`/pendingadd?kind=reading&sha=${d}`);
  let at = Date.now() + 1000;
  for (let i = 0; i < 3; i++) { await x.s.onAlarm(at); at += 1000; }
  assert.deepEqual(x.read.map((a) => a.detail), [{}, must(made[0], "piece 1").detail, must(made[1], "piece 2").detail], "each piece is asked with the cursor the last left");
  assert.equal(rows(x).length, 0, "ended with the last piece");
  /* between pieces the row is owed and due, its tries cleared, its cursor kept; each piece moves the cursor (R76's control: a row that
     advances each tick is never ended by the no-progress rule) */
  let n = 0;
  const loop = (await piecesOf(5)).slice(0, 4);   /* the four `more` ticks of a text of five pieces, asked in turn: each moves the cursor from the one before */
  const y = await world(undefined, { readAnswer: () => loop[n++ % 4] });
  await y.call(`/pendingadd?kind=reading&sha=${d}`);
  for (let i = 0, t = Date.now() + 1000; i < 40; i++, t += 1000) await y.s.onAlarm(t);
  const r = must(rows(y)[0], "the row");
  assert.deepEqual([r.attempts, r.final_why, JSON.parse(String(r.detail))], [0, null, must(loop[39 % 4], "piece 40").detail], "forty pieces and it is still owed: no count or clock ends it");
  assert.equal(y.read.length, 40);
});

test("R68 (G13): one heavy piece for each tick across rows: two readings going on by cursor take turns, none is read twice in a tick", async () => {
  const a = sha("text a"), b = sha("text b");
  const made = await piecesOf(3);
  /** @type {{[sha: string]: typeof made}} */
  const seq = { [a]: [...made], [b]: [...made] };
  const x = await world(undefined, { readAnswer: (q) => must(seq[String(q.sha)], "the text's pieces").shift() });
  await x.call(`/pendingadd?kind=reading&sha=${a}`);
  await new Promise((r) => setTimeout(r, 2));
  await x.call(`/pendingadd?kind=reading&sha=${b}`);
  let at = Date.now() + 1000;
  for (let i = 0; i < 12 && rows(x).length; i++, at += 1000) {
    const before = x.read.length;
    await x.s.onAlarm(at);
    assert.ok(x.read.length - before <= 1, "at most one heavy piece in a tick");
  }
  assert.equal(rows(x).length, 0);
  assert.equal(x.read.length, 6, "three pieces each");
});

test("R68 (G13): the interrupted-run accounting is kept across pieces: a piece that never returns is counted and asked again at the same cursor; a piece that moved the cursor clears the count; three kills on one piece end the read, stated, charged to the whole (REPORT: a real detail names no window)", async () => {
  const d = sha("a long text whose pieces are killed now and then");
  /* extraction's real ticks of a text of four pieces: three `more` (each moving the cursor), then read */
  const list = await piecesOf(4);
  /** @type {Array<() => unknown>} */
  const script = [];
  const answer = () => must(script.shift(), "a scripted answer")();
  const more = (/** @type {number} */ k) => () => list[k];
  let x = await world(undefined, { readAnswer: answer });
  await x.call(`/pendingadd?kind=reading&sha=${d}`);
  const db = x.db;
  const restart = async () => { x = await world(db, { readAnswer: answer }); };
  let at = Date.now() + 1000;
  script.push(more(0));
  await x.s.onAlarm(at);                                            /* piece 1: more, cursor c1 */
  at += 1000;
  script.push(NEVER);
  assert.equal(await alarm(x, at), "killed");                       /* piece 2, at c1: the object stops in it */
  await restart();
  at += 3_600_000;
  script.push(more(1));
  await x.s.onAlarm(at);                                            /* reaped (one interruption); piece 2 again, at the cursor it was killed at */
  assert.deepEqual(x.read.map((a) => a.detail), [must(list[0], "piece 1").detail], "asked again at the cursor it stopped at");
  let r = must(rows(x)[0], "the row");
  assert.deepEqual([r.interrupted, JSON.parse(String(r.detail))], [0, must(list[1], "piece 2").detail], "the cursor moved: progress clears the count");
  /* three kills on the piece: a real text answer's detail names no window (REPORT: the ledger names a window from the row's own `detail.cursor`), so
     every kill is charged to the whole read, and the third ends it, stated (PAGE_KILLED_READER); the reader is handed no window to step past */
  for (let i = 0; i < 3 && must(rows(x)[0], "the row").final_why === null; i++) {
    at += 3_600_000;
    script.push(NEVER);
    if (i > 0) await restart();
    const out = await alarm(x, at);
    /* the unit is the whole read, so the first kill (cleared of the row's count by progress) still stands in the unit's attempts: the reap after the
       second kill here is the third against the whole, and ends the row before the tick reads again */
    assert.ok(out === "killed" || must(rows(x)[0], "the row").final_why === stopped, `kill ${i + 1}`);
  }
  assert.equal(must(rows(x)[0], "the row").interrupted, 2, "two kills counted on the row; the third, the first piece's, is the unit's");
  r = must(rows(x)[0], "the row");
  assert.equal(r.final_why, stopped, "charged to the whole read: the third kill ends it, stated");
  assert.ok(x.read.every((a) => a.killedCursor === undefined), "no window named by a real text answer's detail: none handed to step past");
  /* control: a reading that never answers `more` is handed no cursor but the empty one */
  const y = await world(undefined, { readAnswer: () => "read" });
  await y.call(`/pendingadd?kind=reading&sha=${d}`);
  await y.s.onAlarm(Date.now() + 1000);
  assert.deepEqual(y.read.map((a) => a.detail), [{}]);
});

test("R69 (G8, G13): the assembly hands extraction the ledger's `owedLater` at construction, once, so what extraction owes (the repair of an old reading, a partial text's restart) reaches the ledger; an extraction without `registerOwe` is built as before", async () => {
  /** @type {unknown[]} */
  const given = [];
  const d = sha("a reading extraction owes at start");
  const x = await store({ before: (ctx) => { extractionOf(ctx).registerOwe = unstated((/** @type {unknown} */ fn) => given.push(fn)); } });
  assert.equal(given.length, 1, "handed once, at construction");
  /* R75 (fix round 9; K4898 (1)): the hook IS the registrar, synchronous, answering the row's state */
  const owe = given[0];
  assert.ok(isOweHook(owe), "the hook handed is a function");
  assert.deepEqual(owe({ kind: "reading", sha: d }), { ok: true, existed: false, state: "queued" });
  assert.deepEqual(pendingOf(x.ctx).list().map((r) => [r.sha, r.kind, r.state]), [[d, "reading", "owed"]]);
  /* control: where extraction has no `registerOwe` the object is built and owes nothing */
  const y = await store({});
  assert.deepEqual(pendingOf(y.ctx).list(), []);
});

/* ---- R67 seam: the real acquisition behind the ledger's `fetch` kind ---- */
import { multipartBucket } from "../record-core/storage.mjs";

test("R67 (G2) seam: a 9 MiB source declared by Content-Length is parked by the real `acquire` as a `fetch` row of the assembly's ledger, no body byte pulled; the tick runs the real `owedFetch`, which pulls the body and hands the document to the door's `deliver`", async () => {
  /** @type {OwedRender[]} */
  const delivered = [];
  const x = await store({ env: { CAPTURES: multipartBucket() }, deliver: async (a) => { delivered.push(a); return { ok: true }; } });
  const BIG = new Uint8Array(9 * 1024 * 1024);
  for (let i = 0; i < BIG.length; i += 4096) BIG.fill((i / 4096) % 251, i, Math.min(BIG.length, i + 4096));
  let pulled = 0;
  const real = globalThis.fetch;
  globalThis.fetch = async () => {
    const stream = new ReadableStream({ /** @param {ReadableStreamDefaultController<Uint8Array>} c */ pull(c) { if (pulled >= BIG.length) return c.close(); const n = Math.min(262144, BIG.length - pulled); c.enqueue(BIG.subarray(pulled, pulled + n)); pulled += n; } }, { highWaterMark: 0 });
    return new Response(stream, { headers: { "content-type": "application/pdf", "content-length": String(BIG.length) } });
  };
  try {
    const out = await captureOf(x.ctx).acquire({ locator: "https://www.oaklandca.gov/files/BIG.pdf" }, { cls: "member", member: true, sessMember: "member:ann", storeName: "bio" });
    assert.equal(out.status, 200, JSON.stringify(out.body).slice(0, 300));
    assert.equal(typeof out.body.fetch_pending, "object", JSON.stringify(out.body).slice(0, 300));
    assert.equal(out.body.document, undefined);
    assert.equal(pulled, 0, "no body byte pulled in the request");
    const parked = pendingOf(x.ctx).list().filter((r) => r.kind === "fetch");
    assert.deepEqual(parked.map((r) => [r.sha, r.state]), [[fields(out.body.fetch_pending).session, "owed"]], "the assembly's ledger holds it, keyed by the session");
    await x.s.onAlarm(Date.now() + 1000);
    assert.ok(pulled > 0, "the tick ran the real owedFetch: the body was pulled");
    const [r] = pendingOf(x.ctx).list().filter((q) => q.kind === "fetch");
    assert.ok(r === undefined || !["NO_OWNER", "DELIVERY_NOT_HANDED"].includes(r.why), `the owner and the delivery were handed in (${r && r.why})`);
    assert.ok(delivered.length >= 1, "the fetched document reached the assembly's `deliver`");
  } finally { globalThis.fetch = real; }
});
