/* control-plane: the plane's limits (N336; installer R20, K649 (6)). The door states them in code, equal to the `limits`
   of the plane's own configuration, so the bundle a release signs carries what the installer sends. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { M } from "./harness.mjs";

/** The plane's own configuration, read as a record by member (its own file, read by its own tests).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} the plane's own configuration */ (v);
/** @param {string} t @returns {unknown} */
const jsonc = (t) => JSON.parse(t.replace(/("(?:[^"\\]|\\.)*")|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (/** @type {string} */ m, /** @type {string | undefined} */ str) => str ?? "")
                                 .replace(/,(\s*[}\]])/g, "$1"));
/** A `key=value` of the statement as a pair, as `Object.fromEntries` reads `[k, Number(v)]`. @param {string[]} kv @returns {[string, number]} */
const pairOf = ([k, v]) => [String(k), Number(v)];

test("installer R20 (N336): PLANE_LIMITS equals wrangler.jsonc's limits exactly, is frozen, and is carried on the door makeFetch makes, with PLANE_LIMITS_STATEMENT, its one-line statement", () => {
  const config = rec(jsonc(readFileSync(new URL("../../../wrangler.jsonc", import.meta.url), "utf8")));
  assert.ok(config.limits && typeof config.limits === "object", "the configuration states limits");
  const limits = rec(config.limits);
  assert.deepEqual({ ...M.PLANE_LIMITS }, limits);
  assert.ok(Object.isFrozen(M.PLANE_LIMITS));
  assert.equal(M.makeFetch({}).limits, M.PLANE_LIMITS);
  /* the statement (K723, K724): the tag, then key=<positive integer> per key of the configuration's limits, sorted */
  const keys = Object.keys(limits).sort();
  assert.ok(keys.every((k) => { const v = limits[k]; return typeof v === "number" && Number.isInteger(v) && v > 0; }));
  assert.equal(M.PLANE_LIMITS_STATEMENT, ["bio-plane-limits/1", ...keys.map((k) => `${k}=${limits[k]}`)].join(" "));
  assert.match(M.PLANE_LIMITS_STATEMENT, /^bio-plane-limits\/1( [a-z_]+=[1-9][0-9]*)+$/);
  assert.equal(M.makeFetch({}).limitsStatement, M.PLANE_LIMITS_STATEMENT);
  /* its parsed form is PLANE_LIMITS */
  assert.deepEqual(Object.fromEntries(M.PLANE_LIMITS_STATEMENT.split(" ").slice(1).map((kv) => kv.split("=")).map(pairOf)),
                   { ...M.PLANE_LIMITS });
  /* negative control: a configuration stating another value is not equal */
  /* every limit was asserted a positive integer above, so `Number` reads `subrequests` as the sum did */
  assert.notDeepEqual({ ...M.PLANE_LIMITS }, { ...limits, subrequests: Number(limits.subrequests) + 1 });
});
