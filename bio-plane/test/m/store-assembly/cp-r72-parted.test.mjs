/* store-assembly's copy, the owner map's arms only, of control-plane's r72-parted.test.mjs. R87 (capture R86, R111, R113; K4891, K4899): THE UPLOAD'S ARMS. `captureupload` hands capture the request's declared length
   (`declared`, from the address the door sets from Content-Length) and a byte ledger; the four parted-upload arms (`captureuploadbegin`,
   `captureuploadpart`, `captureuploadcomplete`, `captureuploadabort`) call capture's methods by name, `by` the door's, the part's raw
   body as `bytes`. Driven at the owner map over capture's real instance (the fixtures capture's own suite uses). Negative controls throughout (K874). */
import "../../sandbox.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, bucket, sha } from "../capture/fixture.mjs";
import { store } from "./fixture.mjs";
import { pendingOf } from "../../../src/store-assembly/pending.mjs";
import { ownerOps } from "../../../src/store-assembly/owner-ops.mjs";
import { PARTED_PART_BYTES } from "../../../src/capture/index.mjs";
/** @import { OwnerGetters } from "../../../src/store-assembly/owner-ops.mjs" */
/** @import { FixtureProvenance } from "../capture/fixture.mjs" */

const MiB = 1024 * 1024;
const OVER = 104857601;
const MEMBER = "member:ann";
const FORGED = "member:forged-by-caller";
const STATEMENT = "a file the clerk handed me";
/** An answer, read member by member. @typedef {{readonly [field: string]: unknown}} Answer */
/** @param {unknown} v @returns {v is Answer} */
const isAnswer = (v) => v !== null && typeof v === "object";
/** The value at `path` in an answer, member by member; undefined where a step is no object.
 *  @param {unknown} v @param {...(string | number)} path @returns {unknown} */
const at = (v, ...path) => {
  let cur = v;
  for (const k of path) cur = isAnswer(cur) ? cur[k] : undefined;
  return cur;
};
/** a value the test reads on; absent, it throws a TypeError, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;
/** A request's address parameters, as the door sets them (an absent one left off).
 *  @typedef {{readonly [key: string]: unknown}} Query */
/** An upload of the stand-in's multipart store: its key, its parts by number, and its state.
 *  @typedef {{key: string, parts: Map<number, Uint8Array>, state: string}} Upload */

/** @param {number} n @param {number} [seed] */
const varied = (n, seed = 1) => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = (seed + (i % 251) + Math.floor(i / 997)) & 255; return b; };
/** @param {string} op @param {Query} query */
const url = (op, query) => {
  const u = new URL(`http://do/${op}`);
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null) u.searchParams.set(k, String(v));
  return u;
};

/* R2's multipart upload, as much of it as the arms reach: this test's own bucket, capture's stand-in's members (what it
   holds is the stand-in's own map) with the multipart members and the note of each upload made, completed and aborted */
function r2() {
  /** @type {Array<[string, Upload]>} none at first */
  const none = [];
  const b = bucket(), ups = new Map(none); let seq = 0;
  /** @type {Array<[number, Uint8Array]>} */
  const noPart = [];
  /** @type {{created: string[], completed: string[], aborted: string[]}} the uploads' ids, as each was made, completed and aborted */
  const mp = { created: [], completed: [], aborted: [] };
  /** @param {string} id */
  const handle = (id) => { const u = ups.get(id);
    if (u === undefined) throw new TypeError(`no upload ${id}`);
    /** @param {number} n */
    const part = (n) => { const bytes = u.parts.get(n); if (bytes === undefined) throw new TypeError(`no part ${n}`); return bytes; };
    return { key: u.key, uploadId: id,
      /** @param {number} n @param {Uint8Array | ArrayBuffer} v */
      async uploadPart(n, v) { u.parts.set(n, new Uint8Array(v)); return { partNumber: n, etag: `e-${id}-${n}` }; },
      /** @param {ReadonlyArray<{readonly partNumber: number}>} list */
      async complete(list) { b.held.set(u.key, new Uint8Array(Buffer.concat(list.map((p) => part(p.partNumber))))); u.state = "done"; mp.completed.push(id); },
      async abort() { u.state = "aborted"; mp.aborted.push(id); } }; };
  return { ...b, mp,
    createMultipartUpload: async (/** @type {string} */ key) => { const id = `u${++seq}`; ups.set(id, { key, parts: new Map(noPart), state: "open" }); mp.created.push(id); return handle(id); },
    resumeMultipartUpload: (/** @type {string} */ key, /** @type {string} */ id) => handle(id) };
}
/* the job registrar is this module's own: the assembled store's real one (`pendingOf(ctx).registerJob`), on the store's own storage */
const setup = async () => {
  const b = r2();
  const w = fresh({ evidence: b, env: { INSTANCE_NAME: "inst", VERSION: "9.9.9" } });
  w.c.evidenceKey = (/** @type {string} */ d) => `bio/captures/${d}`;
  const x = await store({});
  const j = pendingOf(x.ctx);
  w.c.registerJob = j.registerJob; w.c.armJobs = j.armJobs;
  const real = w.core.transact.bind(w.core);
  /* the test's own `transact`, over the store's transaction: a refusal answered inside it rolls the store's rows back and is
     handed back in place of the answer, which record-core's `transact` (the function's own answer, always) does not state: unstated */
  w.core.transact = unstated((/** @type {() => unknown} */ fn) => {
    try { return real(() => x.ctx.storage.transactionSync(() => { const out = fn(); if (out && typeof out === "object" && at(out, "ok") === false) throw Object.assign(new Error("refused"), { refused: out }); return out; })); }
    catch (e) { const refused = e instanceof Error ? at(e, "refused") : undefined; if (refused) return refused; throw e; }
  });
  /* the owner map's getters, capture's alone: no whole `OwnerGetters`, so handed unstated */
  return { ...w, b, j, of: unstated({ capture: () => w.c }) };
};
/** The arm `op` of the owner map over `w`'s capture, run; its answer read member by member.
 *  @param {{readonly of: OwnerGetters}} w @param {string} op @param {Query} query @param {unknown} body @returns {unknown} */
const arm = (w, op, query, body) => {
  const f = new Map(Object.entries(ownerOps(w.of, url(op, query), body))).get(op);
  assert.ok(f, `the owner map holds ${op}`);
  return f();
};
/** The receipts capture recorded with its register, the fixture's stand-in (`prov`, the one the capture was given).
 *  @param {{readonly prov: FixtureProvenance | null}} w */
const receiptsOf = (w) => must(w.prov, "the capture's register stand-in").receipts;
/** @param {{readonly prov: FixtureProvenance | null}} w */
const captures = (w) => receiptsOf(w).length;

test("R87 (the upload's declared length): an upload declaring 104,857,601 bytes in the address is refused 413 with {size, bound} before a byte is read, and nothing is written (controls: a declared length equal to the real size lands, none declared lands as before, a garbled one is not a declaration)", async () => {
  const w = await setup();
  let pulled = 0;
  const tiny = new ReadableStream({ pull(c) { pulled++; c.enqueue(new TextEncoder().encode("tiny")); c.close(); } }, { highWaterMark: 0 });
  const r = await arm(w, "captureupload", { by: MEMBER, statement: STATEMENT, name: "big.bin", declared: String(OVER) }, tiny);
  assert.deepEqual([at(r, "ok"), at(r, "reason"), at(r, "status"), at(r, "size"), at(r, "bound")], [false, "TOO_LARGE", 413, OVER, 104857600]);
  assert.equal(pulled, 0, "no byte was read");
  assert.deepEqual([captures(w), w.b.held.size, w.j.list().length], [0, 0, 0], "nothing written");
  const bytes = new TextEncoder().encode("a page of notes " + Date.now());
  const sized = await arm(w, "captureupload", { by: MEMBER, statement: STATEMENT, declared: String(bytes.length) }, bytes);
  assert.equal(at(sized, "ok"), true, JSON.stringify(sized).slice(0, 200));
  const none = await arm(w, "captureupload", { by: MEMBER, statement: STATEMENT }, new TextEncoder().encode("another page " + Date.now()));
  assert.equal(at(none, "ok"), true);
  for (const bad of ["12x", "-5", "1e9", "", "0x10"]) {
    const g = await arm(w, "captureupload", { by: MEMBER, statement: STATEMENT, declared: bad }, new TextEncoder().encode("garbled " + bad + Date.now()));
    assert.equal(at(g, "ok"), true, `declared=${bad} is no declaration`);
  }
});

test("R87 (the upload's ledger): `uploadCapture` is handed a byte ledger per request, and the declared length arrives as a number only when it is a whole number", () => {
  /** @type {unknown[]} */
  const calls = [];
  const of = unstated({ capture: () => ({ uploadCapture: (/** @type {unknown} */ a) => { calls.push(a); return { ok: true }; } }) });
  const run = (/** @type {Query} */ query) => ownerOps(of, url("captureupload", query), new ReadableStream()).captureupload();
  run({ by: MEMBER, statement: "s", declared: "104857601" });
  run({ by: MEMBER, statement: "s" });
  run({ by: MEMBER, statement: "s", declared: "abc" });
  const [c0, c1, c2] = calls;
  assert.ok(isAnswer(c0) && isAnswer(c1) && isAnswer(c2), "each request handed capture its arguments");
  assert.equal(c0.declared, 104857601);
  assert.equal(typeof at(c0, "ledger", "hold"), "function");
  assert.equal(typeof at(c0, "ledger", "release"), "function");
  assert.equal("declared" in c1, false);
  assert.equal("declared" in c2, false);
  assert.notEqual(c0.ledger, c1.ledger, "one ledger for each request");
});

test("R87 (parted upload): begin, part, part, complete lands ONE capture under the whole digest with ONE job row; the ledger is back to nothing held", async () => {
  const w = await setup();
  const file = varied(PARTED_PART_BYTES + 1000, 5), whole = sha(file);
  const q = { by: MEMBER };
  const b = await arm(w, "captureuploadbegin", q, { sha256: whole, bytes: file.length, statement: STATEMENT, name: "big.bin", by: FORGED });
  assert.deepEqual([at(b, "ok"), at(b, "parts"), at(b, "part_bytes"), at(b, "next"), at(b, "held")], [true, 2, PARTED_PART_BYTES, 0, false], JSON.stringify(b).slice(0, 300));
  const ps = [file.subarray(0, PARTED_PART_BYTES), file.subarray(PARTED_PART_BYTES)];
  /** @type {unknown[][]} */
  const seen = [];
  for (const [i, p] of ps.entries()) {
    const r = await arm(w, "captureuploadpart", { ...q, upload: at(b, "upload"), index: String(i), sha256: sha(p), declared: String(p.length) }, p);
    seen.push([at(r, "ok"), at(r, "existed"), at(r, "next")]);
  }
  assert.deepEqual(seen, [[true, false, 1], [true, false, 2]]);
  const done = await arm(w, "captureuploadcomplete", q, { upload: at(b, "upload"), parts: ps.map(sha), by: FORGED });
  assert.equal(at(done, "ok"), true, JSON.stringify(done).slice(0, 300));
  assert.equal(at(done, "capture", "sha256"), whole);
  assert.deepEqual(receiptsOf(w).map((r) => r.captureSha), [whole], "one capture");
  assert.deepEqual(w.j.list().map((/** @type {unknown} */ r) => [at(r, "kind"), at(r, "sha")]), [["reading", whole]], "one job row");
  assert.deepEqual(w.c.captureAccountsOf(whole).actors.map((a) => at(a, "actor")), ["member:ann"], "by the door's stamp, never the body's");
});

test("R87 (parted upload, abort): abort removes the session and the R2 upload, answered {ok, aborted}; a second abort is idempotent; nothing is held", async () => {
  const w = await setup();
  const file = varied(PARTED_PART_BYTES + 10, 7);
  const b = await arm(w, "captureuploadbegin", { by: MEMBER }, { sha256: sha(file), bytes: file.length, statement: STATEMENT });
  const first = file.subarray(0, PARTED_PART_BYTES);
  await arm(w, "captureuploadpart", { by: MEMBER, upload: at(b, "upload"), index: "0", sha256: sha(first) }, first);
  const a = await arm(w, "captureuploadabort", { by: MEMBER }, { upload: at(b, "upload") });
  assert.deepEqual([at(a, "ok"), at(a, "aborted")], [true, true]);
  assert.deepEqual([w.b.mp.aborted.length, w.b.held.size, captures(w)], [1, 0, 0]);
  const again = await arm(w, "captureuploadabort", { by: MEMBER }, { upload: at(b, "upload") });
  assert.equal(at(again, "ok"), true, "idempotent");
  const late = await arm(w, "captureuploadpart", { by: MEMBER, upload: at(b, "upload"), index: "1", sha256: sha(first) }, first);
  assert.equal(at(late, "ok"), false, "a part for an aborted upload is refused");
});

test("R87 (parted upload, who): a caller's `by` in the body names nobody; another member cannot use a member's upload; a machine stamp and an ai stamp are refused by capture's member-session fence (controls: the owner's own stamp is served)", async () => {
  const w = await setup();
  const file = varied(PARTED_PART_BYTES + 10, 9);
  const begin = { sha256: sha(file), bytes: file.length, statement: STATEMENT };
  for (const by of ["class:ai", "class:probe", undefined]) {
    const r = await arm(w, "captureuploadbegin", { by }, { ...begin, by: MEMBER });
    assert.deepEqual([at(r, "ok"), at(r, "reason"), at(r, "status")], [false, "MEMBER_SESSION_REQUIRED", 403], String(by));
  }
  const b = await arm(w, "captureuploadbegin", { by: MEMBER }, { ...begin, by: "member:bea" });
  assert.equal(at(b, "ok"), true);
  const first = file.subarray(0, PARTED_PART_BYTES);
  const other = await arm(w, "captureuploadpart", { by: "member:bea", upload: at(b, "upload"), index: "0", sha256: sha(first) }, first);
  assert.deepEqual([at(other, "ok"), at(other, "reason"), at(other, "status")], [false, "UPLOAD_UNKNOWN", 404]);
  const abortOther = await arm(w, "captureuploadabort", { by: "member:bea" }, { upload: at(b, "upload") });
  assert.equal(w.b.mp.aborted.length, 0, "bea's abort left ann's upload standing");
  const mine = await arm(w, "captureuploadpart", { by: MEMBER, upload: at(b, "upload"), index: "0", sha256: sha(first) }, first);
  assert.equal(at(mine, "ok"), true);
  assert.ok(abortOther);
});

test("R87 (parted upload, part bound): a part whose declared length is over the part size is refused as capture refuses, {size, bound} relayed, nothing stored, its body read and discarded so the client reads the answer (capture R113, G176) (control: a part of exactly the part size is accepted)", async () => {
  const w = await setup();
  const file = varied(PARTED_PART_BYTES + 10, 11);
  const b = await arm(w, "captureuploadbegin", { by: MEMBER }, { sha256: sha(file), bytes: file.length, statement: STATEMENT });
  let pulled = 0;
  const body = new ReadableStream({ pull(c) { pulled++; c.enqueue(new Uint8Array(4)); c.close(); } }, { highWaterMark: 0 });
  const r = await arm(w, "captureuploadpart", { by: MEMBER, upload: at(b, "upload"), index: "0", sha256: "a".repeat(64), declared: String(PARTED_PART_BYTES + 1) }, body);
  assert.deepEqual([at(r, "ok"), at(r, "reason")], [false, "PART_SIZE"]);
  const status = at(r, "status");
  assert.ok(typeof status === "number" && [400, 413].includes(status));
  assert.equal(at(r, "size"), PARTED_PART_BYTES + 1);
  assert.equal(at(r, "bound"), PARTED_PART_BYTES);
  assert.equal(pulled, 1);   /* capture R113 (G176): the body is drained, never left unread */
  const first = file.subarray(0, PARTED_PART_BYTES);
  const ok = await arm(w, "captureuploadpart", { by: MEMBER, upload: at(b, "upload"), index: "0", sha256: sha(first), declared: String(first.length) }, first);
  assert.equal(at(ok, "ok"), true);
});

test("R87 (parted upload, the arms' hand to capture): each arm passes its fields by name, `by` from the address alone, `bytes` the part's raw body unread, `declared` only when the length is a whole number, and a ledger on the part", () => {
  /** @type {Array<[string, unknown]>} */
  const log = [];
  const rec = (/** @type {string} */ m) => (/** @type {unknown} */ a) => { log.push([m, a]); return { ok: true }; };
  const of = unstated({ capture: () => ({ beginPartedUpload: rec("begin"), putUploadPart: rec("part"), completePartedUpload: rec("complete"), abortPartedUpload: rec("abort") }) });
  const stream = new ReadableStream();
  /** @param {string} op @param {Query} query @param {unknown} body */
  const run = (op, query, body) => {
    const f = new Map(Object.entries(ownerOps(of, url(op, query), body))).get(op);
    assert.ok(f, `the owner map holds ${op}`);
    return f();
  };
  run("captureuploadbegin", { by: MEMBER }, { sha256: "a".repeat(64), bytes: 5, statement: "s", name: "n", type: "text/plain", by: FORGED });
  run("captureuploadpart", { by: MEMBER, upload: "U1", index: "3", sha256: "b".repeat(64), declared: "77" }, stream);
  run("captureuploadpart", { by: MEMBER, upload: "U1", index: "3", sha256: "b".repeat(64), declared: "x7" }, stream);
  run("captureuploadcomplete", { by: MEMBER }, { upload: "U1", parts: ["p"], by: FORGED });
  run("captureuploadabort", { by: MEMBER }, { upload: "U1", by: FORGED });
  const [begin, part, bad, complete, abort] = log.map((l) => l[1]);
  assert.deepEqual([at(begin, "by"), at(begin, "sha256"), at(begin, "bytes"), at(begin, "statement"), at(begin, "name"), at(begin, "type")], [MEMBER, "a".repeat(64), 5, "s", "n", "text/plain"]);
  assert.deepEqual([at(part, "by"), at(part, "upload"), at(part, "index"), at(part, "sha256"), at(part, "declared"), at(part, "bytes") === stream], [MEMBER, "U1", 3, "b".repeat(64), 77, true]);
  assert.equal(typeof at(part, "ledger", "hold"), "function");
  assert.ok(isAnswer(bad), "the part was handed its arguments");
  assert.equal("declared" in bad, false);
  assert.deepEqual([at(complete, "by"), at(complete, "upload"), at(complete, "parts")], [MEMBER, "U1", ["p"]]);
  assert.deepEqual([at(abort, "by"), at(abort, "upload")], [MEMBER, "U1"]);
  assert.equal(at(begin, "by") === FORGED || at(complete, "by") === FORGED, false);
});
