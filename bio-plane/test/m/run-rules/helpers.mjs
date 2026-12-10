/* run-rules tests: shared helpers. */
import assert from "node:assert/strict";
import { AI_RUN_CHECKS } from "../../../src/run-rules/index.mjs";

/** A refusal as these tests read it: `ok: false`, the code, its row's check and translation, a detail, and whatever
 *  members the site adds (`field`, `bound`, `origin`, ...), each read as any value.
 *  @typedef {{ ok: false, code: string, check: string, translation: string, detail: string,
 *              readonly [member: string]: unknown }} RefusalSeen */

/** `table`'s own enumerable keys, in its order, each typed as one of its keys (what `Object.keys` answers).
 *  @template {object} T @param {T} table @returns {(keyof T & string)[]} */
export function keysOf(table) {
  /** @type {(keyof T & string)[]} */
  const keys = [];
  for (const k in table) if (Object.prototype.hasOwnProperty.call(table, k)) keys.push(k);
  return keys;
}

/** `code`, where it is one of `table`'s own keys (never one it inherits, so `__proto__` and `toString` are none),
 *  typed as that key; undefined otherwise.
 *  @template {object} T @param {T} table @param {string} code @returns {(keyof T & string) | undefined} */
export function ownKey(table, code) {
  return keysOf(table).find((k) => k === code);
}

/** @param {unknown} r @returns {r is RefusalSeen} */
function isRefusalSeen(r) {
  return typeof r === "object" && r !== null && "ok" in r && r.ok === false && "code" in r && typeof r.code === "string"
    && "check" in r && typeof r.check === "string" && "translation" in r && typeof r.translation === "string"
    && "detail" in r && typeof r.detail === "string";
}

/** A refusal built from its row: `ok: false`, the code, its check and translation from the one map, and a detail.
 *  @param {unknown} r @param {string} code @returns {RefusalSeen} */
export function refusal(r, code) {
  assert.ok(r, `expected ${code}, got ${JSON.stringify(r)}`);
  assert.ok(typeof r === "object", `expected ${code}, got ${JSON.stringify(r)}`);
  assert.equal("ok" in r ? r.ok : undefined, false);
  assert.equal("code" in r ? r.code : undefined, code);
  const key = ownKey(AI_RUN_CHECKS, code);
  const row = key === undefined ? undefined : AI_RUN_CHECKS[key];
  if (!row) assert.fail(`the one map holds no row ${code}`);
  assert.equal("check" in r ? r.check : undefined, row.check);
  assert.equal("translation" in r ? r.translation : undefined, row.translation);
  assert.equal(typeof ("detail" in r ? r.detail : undefined), "string");
  if (!isRefusalSeen(r)) assert.fail(`expected ${code}, got ${JSON.stringify(r)}`);
  assert.ok(r.detail.length > 0);
  return r;
}
