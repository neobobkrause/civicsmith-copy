/* plane R6 (K2011, K2146; publication R73, F1): the public hook hands publication's door the request's body, so a review
   grant's secret travels in the body and reaches the store only as its digest, in the store request's body, never in an
   address; a secret in the address is not read at all (admission's gate refuses it before the door, its R20), and no
   answer carries a `deprecated` key. Driven through `publicOp`, the hook R6's `makeFetch` takes, with a stub of the store
   recording each request it is sent, address and body. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import "./fixture.mjs";   /* answers `cloudflare:workers` */
const { publicOp } = await import("../../../src/plane/door.mjs");

const SECRET = "a-review-grant-secret";
const SHA = createHash("sha256").update(SECRET).digest("hex");
const OTHER = "an-address-secret";
const OTHER_SHA = createHash("sha256").update(OTHER).digest("hex");

/** A value read by member: the door's own answer, read by member (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isThere(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** A value the code below reads a member of: absent, it throws the `TypeError` reading a member of undefined threw.
 *  @template T @param {T | undefined} v @param {string} what @returns {T} */
const must = (v, what) => { if (v === undefined) throw new TypeError(`Cannot read properties of undefined (${what})`); return v; };

/** What the store's stub was sent: the address and the body's text. @typedef {{url: string, body: string}} Sent */
/** @param {{query?: string, body?: unknown}} [asked] the address's added query, and the body sent (none: a GET) */
async function ask({ query = "", body } = {}) {
  /** @type {Sent[]} */
  const seen = [];
  const stub = { fetch: async (/** @type {unknown} */ u, /** @type {{readonly body?: unknown} | undefined} */ init) => {
    seen.push({ url: String(u instanceof Request ? u.url : u), body: init && typeof init.body === "string" ? init.body : "" });
    return new Response(JSON.stringify({ ok: true, result: { sha: "x" } }), { headers: { "content-type": "application/json" } }); } };
  const env = { STORE: { idFromName: (/** @type {string} */ n) => n, get: () => stub } };
  const url = new URL(`http://x/api/?op=casedocument&case=CASE-2026-0001&edition=1${query}`);
  const req = body === undefined ? new Request(url, { method: "GET" }) : new Request(url, { method: "POST", body: JSON.stringify(body) });
  const res = await publicOp({ req, url, env, op: "casedocument", stub, fp: "f", presentedAi: { cred: null } });
  return { seen, answer: await res.json(), req };
}
/** @param {Sent} s */
const sent = (s) => s.url + "\n" + s.body;

test("R6 (K2011, K2146; publication R73): the review grant's secret in the request body reaches the store as its SHA-256 in the store request's body, never in its address, with no deprecation, and the request stays readable after", async () => {
  const { seen, answer, req } = await ask({ body: { secret: SECRET } });
  assert.equal(seen.length, 1);
  assert.deepEqual(JSON.parse(must(seen[0], "seen[0]").body), { secretSha: SHA }, "the body's secret, as its digest, in the store request's body");
  assert.ok(!must(seen[0], "seen[0]").url.includes(SHA) && !must(seen[0], "seen[0]").url.includes("secret"), "neither the secret nor its digest in the address");
  assert.ok(!sent(must(seen[0], "seen[0]")).includes(SECRET), "never the secret itself");
  assert.equal(at(answer, "deprecated"), undefined);
  assert.deepEqual(await req.json(), { secret: SECRET }, "the door read a copy: the body is still the request's");
});

test("R6 (K2146; publication R73): a secret in the address is not read, hashed or sent, beside a body secret or alone, and no answer is named deprecated; no secret sends none", async () => {
  const both = await ask({ query: `&secret=${OTHER}`, body: { secret: SECRET } });
  assert.deepEqual(JSON.parse(must(both.seen[0], "both.seen[0]").body), { secretSha: SHA }, "the body's secret only");
  assert.ok(!sent(must(both.seen[0], "both.seen[0]")).includes(OTHER) && !sent(must(both.seen[0], "both.seen[0]")).includes(OTHER_SHA), "the address secret is not passed on, nor its digest");
  const addr = await ask({ query: `&secret=${OTHER}` });
  assert.ok(!sent(must(addr.seen[0], "addr.seen[0]")).includes("secretSha") && !sent(must(addr.seen[0], "addr.seen[0]")).includes(OTHER_SHA) && !sent(must(addr.seen[0], "addr.seen[0]")).includes(OTHER),
    "an address secret alone admits nothing: no digest is sent");
  assert.equal(at(addr.answer, "deprecated"), undefined, "no `deprecated` key");
  const none = await ask({});
  assert.ok(!sent(must(none.seen[0], "none.seen[0]")).includes("secretSha"));
});

test("R6, R37 (K2062; doorbell R20): the public hook hands doorbell's knock the country the door read, so the store is told it beside the source; with none, none is sent", async () => {
  const knock = async (/** @type {string | null} */ country) => {
    /** @type {string[]} */
    const seen = [];
    const stub = { fetch: async (/** @type {unknown} */ r) => { seen.push(String(r instanceof Request ? r.url : r));
      return new Response(JSON.stringify({ ok: true, result: { ok: true, knockId: "k" } }), { headers: { "content-type": "application/json" } }); } };
    const env = { STORE: { idFromName: (/** @type {string} */ n) => n, get: () => stub } };
    const url = new URL("http://x/api/?op=knock");
    const req = new Request(url, { method: "POST", body: JSON.stringify({ contentText: "a tip" }) });
    await publicOp({ req, url, env, op: "knock", stub, fp: "f", presentedAi: { cred: null }, credential: null, country });
    return seen.find((u) => u.startsWith("http://do/knock?")) ?? null;
  };
  assert.match(String(await knock("US")), /[?&]country=US(&|$)/);   /* none sent would fail the match, as before */
  const none = await knock(null);
  assert.ok(none && !none.includes("country="), none ?? undefined);   /* `assert.ok` reads a null message as none */

});
