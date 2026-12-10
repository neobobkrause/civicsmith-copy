/* op-capabilities: built on the first call (R3). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { needsRows } from "../../../src/op-capabilities/index.mjs";

test("R3: the table is built on the first call, never at evaluation — a fresh load of the module freezes no table of a hundred entries or more, the first call builds and freezes one, and every later call answers the same object and builds nothing", async (t) => {
  const freeze = t.mock.method(Object, "freeze");
  const big = () => freeze.mock.calls.filter((c) => {
    const o = c.arguments[0];
    return typeof o === "object" && o !== null && Object.keys(o).length >= 100;
  }).length;
  /** @type {typeof import("../../../src/op-capabilities/index.mjs")} a fresh load, evaluated while freeze is counted */
  const m = await import("../../../src/op-capabilities/index.mjs?lazy");
  const atImport = big();
  const first = m.needsRows(), afterFirst = big();
  const second = m.needsRows(), third = m.needsRows(), afterAll = big();
  assert.equal(atImport, 0, "a large table is frozen when the module is evaluated");
  assert.equal(afterFirst, 1, "the first call builds one table");
  assert.equal(afterAll, afterFirst, "a later call builds again");
  assert.equal(second, first);
  assert.equal(third, first);
  assert.equal(Object.keys(first).length, 323);
  assert.ok(Object.isFrozen(first));
});

test("R3 (control): needsRows takes no argument and never throws, whatever it is given", () => {
  /** @type {(...args: unknown[]) => unknown} a caller that hands it arguments anyway */
  const loose = needsRows;
  assert.equal(loose(undefined, null, {}, 42), needsRows());
});
