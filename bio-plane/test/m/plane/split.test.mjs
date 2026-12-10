/* plane R6 (N512): the Worker's `attest` arm is `attestation`'s `attestOp`, driven through the plane's door hook
   (`door.mjs`' `gatedOp`). The composition of `attestation` and `provenance-routes` is `store-assembly`'s. */
import { test } from "node:test";
import assert from "node:assert/strict";

import { store } from "./fixture.mjs";

const { gatedOp } = await import("../../../src/plane/door.mjs");   /* after the fixture: it reaches `cloudflare:workers` */
const { json } = await import("../../../src/answer-envelope/index.mjs");

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: the gated hook's arguments as
   this test hands them to the plane's `gatedOp`, which states every stamp of an authenticated caller (`GatedHookArgs`)
   where the test hands only the op, its class and the room (filling the rest would change what the door is handed). */
/** @param v */
const unstated = (v) => v;
/** An object, read by member: the plane's own answer (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** A member of an answer by its path, read as `v.a.b` reads it: of undefined or null it throws a `TypeError`, as reading a
 *  member of either did (the plane's own answer, read back by its own tests, R2). @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (x === undefined || x === null) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = isMembers(x) ? x[k] : undefined;   /* a step from a value that is no object reads undefined (none here reads a text's own member) */
  }
  return x;
};
/** The Response the hook answered, whose body the test reads: anything else throws the `TypeError` calling its `json` threw.
 *  @param {unknown} v @returns {Response} */
const answered = (v) => { if (!(v instanceof Response)) throw new TypeError("bad.json is not a function"); return v; };

test("R6 (N512): the door's `attest` arm is attestation's `attestOp`: a POST only, the evidence store required, a digest that is not 64 hex refused `BAD_SHA` with its status", async () => {
  const stamps = { op: "attest", cls: "admin", viaSession: false, storeName: "bio" };
  /** @param {unknown} captures */
  const env = (captures) => ({ STORE: { idFromName: (/** @type {string} */ n) => n, get: () => ({ fetch: async () => json({ ok: true, result: null }) }) },
                               ...(captures ? { CAPTURES: captures } : {}) });
  const bucket = { put: async () => {}, head: async () => null, get: async () => null };
  const url = new URL("http://plane/attest");
  const get = await gatedOp(unstated({ ...stamps, req: new Request(url), url, env: env(bucket) }));
  assert.equal(at(get, "status"), 405);
  const none = await gatedOp(unstated({ ...stamps, req: new Request(url, { method: "POST", body: "{}" }), url, env: env(null) }));
  assert.notEqual(at(none, "status"), 200, "no evidence storage, no attestation");
  const bad = await gatedOp(unstated({ ...stamps, req: new Request(url, { method: "POST", body: JSON.stringify({ sha256: "nope" }) }), url, env: env(bucket) }));
  assert.equal(at(bad, "status"), 400);
  /** @type {unknown} the plane's own answer (R2) */
  const body = await answered(bad).json();
  assert.equal(at(body, "reason"), "BAD_SHA");
  assert.equal(at(body, "store"), "bio");
  assert.equal(at(body, "tokenClass"), "admin");
});
