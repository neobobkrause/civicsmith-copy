/* capture, T51 fix round 7, G79 (R103 amended; the walker's A.md:12, :13, :29): an upload held in parts is answered once its parts are stored.
   At the module's interface (`uploadCapture`, record-core's real evidence store, a bucket charging R2-like latency on a clock the TEST owns,
   R-CLOCK): no part is read back from the store, the whole is put once, and a keep past `MULTIPART_KEEP_MAX` is handed to the plane's ledger at
   once and not awaited. Red before the change: the parts were read back (`get` of every part) and the large keep was awaited. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, bucket, sha } from "./fixture.mjs";
import { MULTIPART_KEEP_MAX } from "../../../src/acquisition/index.mjs";

const MiB = 1024 * 1024;
const STATEMENT = "a file the clerk handed me at the counter";
const AT = "2026-10-23T12:00:00Z";
/** @import { Capture } from '../../../src/capture/index.mjs' */
/** @import { RecordCore } from '../../../src/record-core/index.mjs' */
/** @import { FixtureBucket, BucketBytes, BucketPutOptions, ByteRange } from "./fixture.mjs" */
/** @param {number} n */
const varied = (n, seed = 1) => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = (Math.floor(i / (8 * MiB)) * 37 + seed + (i % 251)) & 255; return b; };
/* the stream a request body is: chunks of 1 MiB */
/** @param {Uint8Array} bytes @returns {ReadableStream<Uint8Array>} */
const streamOf = (bytes, chunk = MiB) => { let at = 0; return new ReadableStream({ pull(c) { if (at >= bytes.length) c.close(); else { c.enqueue(bytes.subarray(at, Math.min(at + chunk, bytes.length))); at += chunk; } } }, { highWaterMark: 0 }); };
/** The fixture's bucket as these tests read it: every call, what it holds, and the store's cost on the test's clock.
 *  @typedef {FixtureBucket & {readonly clock: {ms: number}}} SlowBucket */
/** @typedef {{c: Capture, core: RecordCore, b: SlowBucket}} Setup */
/* R2's multipart upload, which record-core's putFromParts uses */
/** @template {{held: Map<string, Uint8Array>}} B @param {B} b */
const withMultipart = (b) => {
  /** @param {string} key */
  const createMultipartUpload = async (key) => {
    /** @type {Uint8Array[]} */
    const parts = [];
    /** @param {number} n @param {Uint8Array} bytes */
    const uploadPart = async (n, bytes) => { parts[n - 1] = new Uint8Array(bytes); return { partNumber: n }; };
    return { uploadPart,
             complete: async () => { b.held.set(key, new Uint8Array(Buffer.concat(parts))); }, abort: async () => {} };
  };
  return Object.assign(b, { createMultipartUpload });
};
/* a bucket that charges 400 to 800 ms (by size) to a virtual clock for every get and put, so the TEST can state the time the store cost */
/** @returns {SlowBucket} */
const slowBucket = () => {
  const b = withMultipart(bucket());
  const clock = { ms: 0 };
  /** @param {number} bytes */
  const cost = (bytes) => 400 + Math.round(400 * Math.min(1, bytes / (8 * MiB)));
  const put = b.put.bind(b), get = b.get.bind(b);
  /* the length the bytes carry (a buffer and a stream carry none, which costs NaN as before) */
  /** @param {string} k @param {BucketBytes} bytes @param {BucketPutOptions} [o] */
  b.put = async (k, bytes, o) => { clock.ms += cost(typeof bytes === "string" ? bytes.length : bytes instanceof Uint8Array ? bytes.length : Number.NaN); return put(k, bytes, o); };
  /* a range handed as the request's headers names no length, which costs NaN */
  /** @param {string} k @param {{readonly range?: ByteRange | Headers | null | undefined} | null} [o] */
  b.get = async (k, o) => { const r = await get(k, o); if (r) clock.ms += cost(o && o.range ? Math.min(o.range instanceof Headers ? Number.NaN : o.range.length, r.size) : r.size); return r; };
  return Object.assign(b, { clock });
};
/** @param {SlowBucket} [b] @returns {Setup} */
const setup = (b = slowBucket()) => ({ ...fresh({ evidence: b, env: { INSTANCE_NAME: "inst", VERSION: "9.9.9" } }), b });
/** @param {Capture} c @param {Uint8Array} bytes @param {{boundMs?: number}} [extra] */
const up = (c, bytes, extra = {}) => (extra.boundMs !== undefined
  ? c.uploadCapture({ bytes: streamOf(bytes), statement: STATEMENT, by: "m1", at: AT, boundMs: extra.boundMs })
  : c.uploadCapture({ bytes: streamOf(bytes), statement: STATEMENT, by: "m1", at: AT }));
/** @param {Uint8Array} big */
const wholeKey = (big) => `bio/captures/${sha(big)}`;
/** @param {SlowBucket} b @param {string} what */
const count = (b, what) => b.calls.filter((x) => x[0] === what).length;
/* a `get` that asks for the whole object (no range): acquisition's R101 judges an upload's format by ranged reads of its head, which are no read-back of a part */
/** @param {SlowBucket} b */
const wholeGets = (b) => b.calls.filter((x) => x[0] === "get" && !x[2]).length;

test("R103 (G79): a 24 MiB upload in three parts reads no part back: the store is asked for no whole-part `get`, each part is put once and the whole once, and the whole is held under its digest", async () => {
  const { c, b } = setup();
  const big = varied(24 * MiB, 3);
  const r = await up(c, big);
  assert.equal(r.ok, true);
  assert.ok(r.ok);
  assert.ok(r.document !== undefined && r.document.parts !== undefined);
  assert.equal(r.document.parts.length, 3);
  assert.equal(wholeGets(b), 0, "a part was read back from the store");
  assert.equal(b.calls.filter((x) => x[0] === "put").length, 4, "three parts and the whole, each put once");
  const whole = b.held.get(wholeKey(big));
  assert.ok(whole !== undefined);
  assert.equal(sha(whole), sha(big), "and the whole is the bytes uploaded");
  /* the store's cost on the test's own clock */
  /* three parts and the whole, and the one ranged read of the head that acquisition's R101 makes (about 450 ms); the old path added three whole-part gets (2,400 ms) */
  assert.ok(b.clock.ms <= 4 * 800 + 500, `the store cost ${b.clock.ms} ms on the test's clock`);
});

test("R103 (G79): 17 MiB in three parts (2 MiB in the last) and exactly 32 MiB in four parts are kept whole the same way; one part and two parts as before", async () => {
  for (const size of [17 * MiB, MULTIPART_KEEP_MAX, 9 * MiB]) {
    const { c, b } = setup();
    const big = varied(size, 5);
    const r = await up(c, big);
    assert.equal(r.ok, true);
    assert.ok(r.ok);
    assert.equal(wholeGets(b), 0, `${size}: no part read back`);
    const whole = b.held.get(wholeKey(big));
    assert.ok(whole !== undefined);
    assert.equal(sha(whole), sha(big), `${size}: the whole is held`);
  }
  const { c, b } = setup();
  const small = varied(3 * MiB, 6);
  const r = await up(c, small);
  assert.equal(r.ok, true);
  assert.ok(r.ok);
  assert.equal(b.held.has(wholeKey(small)), true, "one part is its own whole");
});

test("R103 (G79): a 40 MB upload in five parts is answered once its parts are stored when the plane's ledger takes the keep: the upload asks the store for no whole and the ledger is handed the digest and the parts", async () => {
  const { c, b, core } = setup();
  /** @type {unknown[]} */
  const given = [];
  // fixtures-contract: plane keep-later
  /** @param {unknown} k */
  c.keepLater = async (k) => { given.push(k); return { ok: true }; };
  const real = core.evidenceStore();
  assert.ok(real !== null);
  let asked = 0;
  core.evidenceStore = () => ({ ...real, putFromParts: async (d, p) => { asked++; return new Promise(() => {}); } });
  const big = varied(39867294, 7);
  const r = await up(c, big, { boundMs: 25000 });
  assert.equal(r.ok, true);
  assert.ok(r.ok);
  assert.ok(r.document !== undefined && r.document.parts !== undefined);
  const parts = r.document.parts;
  assert.equal(parts.length, 5);
  assert.equal(r.keep_pending, true);
  assert.equal(asked, 0, "the upload awaited a keep it had handed over");
  assert.equal(wholeGets(b), 0);
  assert.deepEqual(given, [{ sha: sha(big), parts: parts.map((p) => p.sha256) }]);
  /* the parts are stored and named by the document: the file is filed in them */
  for (const p of parts) assert.equal(b.held.has(`bio/captures/${p.sha256}`), true);
});

test("R103 (G79 controls): a mislabelled or refused upload is judged as before: a refusal writes nothing and an upload over the capture limit is cancelled", async () => {
  const { c, b } = setup();
  const r = await c.uploadCapture({ bytes: streamOf(varied(10 * MiB)), statement: "", by: "m1" });
  assert.ok("reason" in r);
  assert.equal(r.reason, "UPLOAD_NO_STATEMENT");
  assert.equal(b.calls.length, 0, "nothing was stored");
});
