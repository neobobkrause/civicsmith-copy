/* file-safety R58 (fix round 10, cause 39a; K5055): the scanner's bounds are readable by an administrator. At the module's interface,
   over the scripted scanner binding (fixture.mjs), whose /version answers the real `BOUNDS` of file-scanner. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { filedWorld as world } from "./fixture.mjs";
import { BOUNDS } from "../../../../file-scanner/src/limits.mjs";
/** @import { Fields } from "../../../src/file-safety/index.mjs" */

/** Whether a value has members to read. @param {unknown} x @returns {x is Fields} */
const isFields = (x) => typeof x === "object" && x !== null;
/** A value's members, failing the test when it has none to read (where reading one would throw or miss).
 *  @param {unknown} v @returns {Fields} */
const fieldsOf = (v) => { assert.ok(isFields(v), "a value with members"); return v; };
/** The bounds one side of `scanStatus` states (undefined when it states none). @param {{readonly bound: boolean, readonly bounds?: unknown}} side @returns {unknown} */
const boundsOf = (side) => side.bounds;
/** file-scanner's BOUNDS read by name (its stated kind names only the fixed figures, not the read bounds). @type {Fields} */
const STATED = BOUNDS;

test("R58: `scanStatus` states, for the scanner and for the renderer, the `bounds` each reports from its own /version, the real BOUNDS; an administrator reads them", async () => {
  const w = world({ scan: { bounds: BOUNDS } });
  const s = await w.fs.scanStatus({ viewer: "member:boss" });
  assert.equal(s.ok, true);
  if (!s.ok) assert.fail("expected ok");
  assert.deepEqual(boundsOf(s.scanner), JSON.parse(JSON.stringify(BOUNDS)));
  assert.deepEqual(boundsOf(s.renderer), JSON.parse(JSON.stringify(BOUNDS)));
  assert.equal(fieldsOf(fieldsOf(boundsOf(s.scanner)).SAFE_VIEW_PAGES_MAX).value, fieldsOf(STATED.SAFE_VIEW_PAGES_MAX).value);
  assert.equal(fieldsOf(fieldsOf(boundsOf(s.renderer)).SCAN_MAX_BYTES).source, fieldsOf(STATED.SCAN_MAX_BYTES).source);
});

test("R58: control: a member and a machine credential are refused as for the rest of the answer, with no bounds; with no scanner bound or an unreachable one, no bounds are stated (null)", async () => {
  const w = world({ scan: { bounds: BOUNDS } });
  for (const v of ["member:m1", "class:admin", "", undefined]) {
    const r = await w.fs.scanStatus({ viewer: v });
    assert.ok("code" in r, String(v));
    assert.equal(r.code, "NOT_AN_ADMIN", String(v));
    assert.equal(JSON.stringify(r).includes("SCAN_MAX_BYTES"), false, "a refusal states no bound");
  }
  const none = await world({ bound: false }).fs.scanStatus({ viewer: "member:boss" });
  if (!none.ok) assert.fail("expected ok");
  assert.deepEqual([boundsOf(none.scanner) ?? null, boundsOf(none.renderer) ?? null], [null, null]);
  const down = await world({ scan: { throwOn: new Set(["version"]) } }).fs.scanStatus({ viewer: "member:boss" });
  if (!down.ok) assert.fail("expected ok");
  assert.deepEqual([boundsOf(down.scanner) ?? null, boundsOf(down.renderer) ?? null], [null, null]);
});
