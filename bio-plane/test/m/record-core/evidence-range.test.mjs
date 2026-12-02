/* record-core R88 (T51, fix round 4, P10 (c); K4447; amends R38): `evidenceStore().get(key, {range: {offset, length}})`
   answers only those bytes of the object, asked of the bucket as a range (R2's `range` option), never the whole;
   `get(key)` with no range answers the whole as before. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { recordOf } from "../../../src/record-core/index.mjs";
import { storage, bucket } from "./storage.mjs";
/** @import { EvidenceBytes, EvidenceObject, EvidenceStore } from "../../../src/record-core/index.mjs" */
/** @import { BucketCall, PutOptions } from "./storage.mjs" */
/**
 * A bucket stand-in that answers ranges, with the bytes each `get` transferred.
 * @typedef {Object} RangedBucket
 * @property {BucketCall[]} calls
 * @property {Map<string, EvidenceBytes>} held
 * @property {number[]} transferred
 * @property {(key: string) => Promise<{key: string, size: number | undefined} | null>} head
 * @property {(key: string, options?: {range: {offset: number, length: number}}) => Promise<{key: string, size: number, arrayBuffer: () => Promise<ArrayBuffer>} | null>} get
 * @property {(key: string, bytes: EvidenceBytes, options?: PutOptions) => Promise<{key: string}>} put
 * @property {never} [createMultipartUpload] never present: a ranged bucket has no multipart upload
 */

const MiB = 1024 * 1024;
/** @param {string | Uint8Array} b */
const sha = (b) => createHash("sha256").update(b).digest("hex");
const KEY = "bio/captures/";
/** @param {RangedBucket} b @returns {EvidenceStore} */
const store = (b) => {
  const rc = recordOf({ storage: storage() }, { evidence: b, evidencePrefix: KEY }); rc.migrate();
  const ev = rc.evidenceStore();
  assert.ok(ev, "a bound bucket gives an evidence store");
  return ev;
};

/* A bucket that answers `get(key, {range})` as R2 does: only the bytes of the range (a range past the end answers what is
   there), and a `get` with no range the whole; every `get` is recorded with the options it was given and the bytes it
   transferred. */
/** @returns {RangedBucket} */
function rangedBucket() {
  const base = bucket();
  /** @type {number[]} */
  const transferred = [];
  return {
    calls: base.calls, held: base.held, head: base.head, put: base.put,
    transferred,
    async get(k, options) {
      base.calls.push(options ? ["get", k, options] : ["get", k]);
      if (!base.held.has(k)) return null;
      const all = base.held.get(k);
      if (!(all instanceof Uint8Array)) throw new TypeError("the ranged bucket holds its objects as bytes");
      const r = options && options.range;
      const bytes = r ? all.slice(r.offset, r.offset + r.length) : all;
      transferred.push(bytes.length);
      return { key: k, size: all.length, async arrayBuffer() { return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength); } };
    },
  };
}

/** @param {RangedBucket} b @param {number} [size] */
function held(b, size = 4 * MiB) {
  const whole = new Uint8Array(size);
  for (let i = 0; i < whole.length; i++) whole[i] = (i * 31 + (i >> 11)) & 255;
  const digest = sha(whole);
  b.held.set(`${KEY}${digest}`, whole);
  return { whole, digest };
}
/** @param {EvidenceObject | null} o */
const bytesOf = async (o) => { assert.ok(o, "the object is held"); return new Uint8Array(await o.arrayBuffer()); };

test("R88: a 4 MB object read with {offset: 0, length: 1024} asks the bucket for that range and answers 1024 bytes", async () => {
  const b = rangedBucket();
  const { whole, digest } = held(b);
  const o = await store(b).get(digest, { range: { offset: 0, length: 1024 } });
  assert.deepEqual(b.calls[0], ["get", `${KEY}${digest}`, { range: { offset: 0, length: 1024 } }], "the bucket is asked for the range");
  assert.deepEqual(b.transferred, [1024], "only 1024 bytes were transferred, never the 4 MB");
  assert.deepEqual(await bytesOf(o), whole.slice(0, 1024));
});

test("R88: a range inside the object answers those bytes, and one past the object's end answers what is there", async () => {
  const b = rangedBucket();
  const { whole, digest } = held(b, 5000);
  const mid = await store(b).get(digest, { range: { offset: 100, length: 50 } });
  assert.deepEqual(await bytesOf(mid), whole.slice(100, 150));
  const tail = await store(b).get(digest, { range: { offset: 4900, length: 1024 } });
  assert.deepEqual(await bytesOf(tail), whole.slice(4900), "the 100 bytes that are there");
});

test("R88: get(key) with no range answers the whole, asking the bucket for no range (control)", async () => {
  const b = rangedBucket();
  const { whole, digest } = held(b);
  const o = await store(b).get(digest);
  const first = b.calls[0];
  assert.ok(first, "the bucket was asked");
  assert.equal(first.length === 3 ? first[2] : undefined, undefined, "the bucket is asked as before, with no options");
  assert.deepEqual(b.transferred, [4 * MiB]);
  assert.deepEqual(await bytesOf(o), whole);
  const o2 = await store(b).get(digest, {});
  assert.deepEqual(await bytesOf(o2), whole, "options naming no range read the whole too");
  assert.equal(await store(b).get(sha("not held"), { range: { offset: 0, length: 10 } }), null, "an object not held answers null, ranged or not");
});

test("R88: a range that is not a pair of whole non-negative numbers is a caller's defect, refused before the bucket is asked", async () => {
  const b = rangedBucket();
  const { digest } = held(b, 100);
  const ev = store(b);
  for (const range of [{ offset: -1, length: 10 }, { offset: 0, length: 0 }, { offset: 0.5, length: 10 }, { offset: 0 }, { length: 10 }, "0-10", null])
    assert.throws(() => ev.get(digest, { range }), TypeError, JSON.stringify(range));
  assert.deepEqual(b.calls, [], "the bucket was not asked");
});
