/* store-assembly R6, R89 (K5046 (a), K5052): THE ROUTE MAP IS PLANE'S. During the copy window (K624) `plane`'s `Store` still
   builds its own composition; `assembleStore`'s route keys over the same fixture ctx are the class's, key for key, so the
   copy answers every op the class answers and no other. Plane's class is built in a child process (`sa-plane-routes.mjs`):
   op declarations are registered once per process (op-declarations R81), so the two assemblies cannot share one. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { store } from "./fixture.mjs";

const child = fileURLToPath(new URL("./sa-plane-routes.mjs", import.meta.url));
const preload = fileURLToPath(new URL("../../platform-sqlite.mjs", import.meta.url));
/* plane's fixture, run in the child only: a path, never an import of a later module (P4) */
const planeFixture = new URL(["..", "plane", "fixture.mjs"].join("/"), import.meta.url).href;
/** a value that is a list, its items still to be read as `unknown` @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** a list of route keys, as this module's child prints them @param {unknown} v @returns {v is string[]} */
const isKeys = (v) => isList(v) && v.every((k) => typeof k === "string");
/** @param {string} path @returns {string[]} plane's route keys for `path`, as the child prints them */
const planeKeys = (path) => {
  const keys = JSON.parse(execFileSync(process.execPath, ["--import", preload, child, planeFixture, path],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024, env: { ...process.env, NODE_OPTIONS: "" } }));
  assert.ok(isKeys(keys), `${path}: the child prints a list of route keys`);
  return keys;
};

test("R6, R89: assembleStore's route keys equal plane's Store.routes over the same fixture ctx, for a plain address and for `rule`", async () => {
  const { routes } = await store();
  for (const path of ["/x", "/rule?use=draft"]) {
    const mine = Object.keys(routes(path, null)).sort();
    const theirs = planeKeys(path);
    assert.ok(mine.length > 1000, `a whole route map (${mine.length} keys)`);
    assert.deepEqual(mine.filter((k) => !theirs.includes(k)), [], `${path}: keys only the assembly has`);
    assert.deepEqual(theirs.filter((k) => !mine.includes(k)), [], `${path}: keys only plane's class has`);
    assert.deepEqual(mine, theirs);
  }
});
