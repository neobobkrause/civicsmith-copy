/* plane R24 (d) (fix round 10, G5; K5050; R-LOG): THE WORKER LOGS EACH `captureupload` ARRIVAL. Four uploads in a walk were never answered and the Worker saw no request longer than 43 s, so they never reached it:
   the environment's route. For the redeploy (K4428) the Worker's entry states, for each request whose op is `captureupload`, one structured line with the declared size, the instant it arrived and Cloudflare's `cf-ray`,
   written before the first await so it exists even when the request is never answered, and holding no secret (no credential, no address, no statement, no name). Driven through the plane's own default export. */
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import console from "node:console";   /* the global console, as Node's own module hands it: the binding the tests below replace `log` on */
import "./fixture.mjs";   /* answers `cloudflare:workers` for the import below */

const entry = await import("../../../src/plane/index.mjs");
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
/** A value's own keys, as `Object.keys` lists them: of undefined or null it throws the `TypeError` it threw.
 *  @param {unknown} v @returns {string[]} */
const keysOf = (v) => { if (v === undefined || v === null) throw new TypeError("Cannot convert undefined or null to object"); return Object.keys(v); };
const SECRET = "tok-r10-secret-0123456789abcdef", STATEMENT = "the clerk's private statement", NAME = "private-minutes.txt";
/* the instant the mocked clock stands at while the first test's upload arrives */
const NOW = Date.UTC(2026, 9, 20, 3, 35, 0);
/** @type {Promise<never>} */
const never = new Promise(() => {});
/* a namespace whose object never answers: the door's work parks on its first await, so what was logged was logged before it */
const env = { STORE: { idFromName: (/** @type {string} */ n) => n, get: () => ({ fetch: () => never }) }, ADMIN_TOKEN: SECRET, INSTANCE_NAME: "town", VERSION: "t" };
/** A request's headers as one record: each part's members in turn, a later member over an earlier one of the same name (what a spread of the parts into one object writes).
 *  @param {...{readonly [name: string]: string}} parts */
const headersOf = (...parts) => Object.fromEntries(parts.flatMap((p) => Object.entries(p)));
/** @param {{[name: string]: string}} [extra] */
const upload = (extra = {}) => new Request(`http://plane/api?op=captureupload&statement=${encodeURIComponent(STATEMENT)}&name=${NAME}&type=text%2Fplain`,
  { method: "POST", headers: headersOf({ authorization: `Bearer ${SECRET}`, "content-type": "application/octet-stream", "content-length": "4096", "cf-ray": "8f0a1b2c3d4e5f60-SJC" }, extra), body: "x".repeat(4096) });
/* the spy's calls are handed as their argument lists, the host's own lists, so no host value is given a kind of this file's (R15) */
/** @param {unknown[][]} calls each call's arguments @returns {string[]} */
const lines = (calls) => calls.map((a) => a.map(String).join(" ")).filter((l) => l.includes("captureupload_arrival"));

test("R24 d R-LOG: a captureupload arrival is logged at once with its size, its arrival instant and its cf-ray, before the door has awaited anything, and holds no secret", async () => {
  const spy = mock.method(console, "log", () => {});
  mock.timers.enable({ apis: ["Date"], now: NOW });   /* the clock the Worker reads stands at NOW: the instant it states is checked against it */
  try {
    const before = NOW;
    const parked = entry.default.fetch(upload(), env, { waitUntil() {} });   /* not awaited: the line must already be there */
    parked.catch(() => {});
    const seen = lines(spy.mock.calls.map((c) => c.arguments));
    assert.equal(seen.length, 1, "one line, written synchronously, before the slow await");
    /** @type {unknown} the Worker's own line (R2) */
    const line = JSON.parse(String(seen[0]));   /* `JSON.parse` writes its argument as text, as `String` does */
    assert.equal(at(line, "event"), "plane.captureupload_arrival");
    assert.equal(at(line, "size"), 4096, "the declared size");
    assert.equal(at(line, "cf_ray"), "8f0a1b2c3d4e5f60-SJC");
    const arrived = Date.parse(String(at(line, "arrived_at")));   /* `Date.parse` writes its argument as text, as `String` does */
    assert.ok(Number.isFinite(arrived) && arrived >= before - 1 && arrived <= NOW + 1, `the arrival instant ${at(line, "arrived_at")}`);
    for (const secret of [SECRET, STATEMENT, encodeURIComponent(STATEMENT), NAME, "authorization", "bearer"]) assert.equal(must(seen[0], "toLowerCase").toLowerCase().includes(secret.toLowerCase()), false, `the line holds ${secret}`);
    assert.deepEqual(keysOf(line).sort(), ["arrived_at", "cf_ray", "event", "size"], "the fields and no other");
  } finally { mock.timers.reset(); spy.mock.restore(); }
});

test("R24 d R-LOG: no content-length or no cf-ray states null, never a made-up figure; every arrival gets its line; any other op gets none", async () => {
  const spy = mock.method(console, "log", () => {});
  try {
    const bare = new Request("http://plane/api?op=captureupload", { method: "POST", body: "x" });
    entry.default.fetch(bare, env, { waitUntil() {} }).catch(() => {});
    entry.default.fetch(upload(), env, { waitUntil() {} }).catch(() => {});
    entry.default.fetch(new Request("http://plane/api?op=whoami", { headers: { authorization: `Bearer ${SECRET}` } }), env, { waitUntil() {} }).catch(() => {});
    entry.default.fetch(new Request("http://plane/version"), env, { waitUntil() {} }).catch(() => {});
    /** @type {unknown[]} the Worker's own lines (R2) */
    const seen = lines(spy.mock.calls.map((c) => c.arguments)).map((l) => JSON.parse(l));
    assert.equal(seen.length, 2, "two uploads, two lines; whoami and version none");
    assert.deepEqual([at(seen[0], "size"), at(seen[0], "cf_ray")], [null, null]);
    assert.equal(at(seen[1], "size"), 4096);
  } finally { spy.mock.restore(); }
});
