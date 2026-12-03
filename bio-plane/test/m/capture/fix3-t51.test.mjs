/* capture, T51 fix round 2, wave 3 (SCREENS-INQUIRY #18 REPORT, K4337): at the module's interface, over the capture store (fixture.mjs). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, H } from "./fixture.mjs";
/** @import { CaptureOps } from "../../../src/capture/index.mjs" */

/** What `v.<path…>` reads, as a plain read gives it; reading through null or undefined fails the test, as the plain read throws.
 *  @param {unknown} v @param {...string} path @returns {unknown} */
const pick = (v, ...path) => path.reduce((/** @type {unknown} */ o, k) => {
  if (o === null || o === undefined) return assert.fail(`cannot read ${k} of ${String(o)}`);
  return Reflect.get(Object(o), k);
}, v);
/** The arm `name` of an ops map, run; a missing arm fails the test, as calling it would throw.
 *  @param {CaptureOps} ops @param {string} name */
const run = (ops, name) => { const arm = ops[name]; if (!arm) return assert.fail(`no ${name} arm`); return arm(); };
/** A row of the held list as a picker row and a full row both state it (capture R77). @typedef {{bundle_id: string, title: string | null, project: string | null, capture: {sha256: string} | null, format: string | null, whole: boolean | null, actor: string | null, also_here?: {home: string | null}}} HeldListRow */
/** The rows of a page of the held list; a refusal (no rows) fails the test, as reading its rows would.
 *  @param {{ok: boolean, held?: HeldListRow[]}} r @returns {HeldListRow[]} */
const rowsOf = (r) => r.held ?? assert.fail("a page of the held list, not a refusal");
/** `v` as a list; anything else fails the test, as reading it as one would.
 *  @param {unknown} v @returns {unknown[]} */
const listOf = (v) => { if (!Array.isArray(v)) return assert.fail("a list"); return v; };

const NOW = "2026-03-11T00:00:00Z";

/* a world of held documents whose register documents (acquisition R17) profile their captures as a pdf, as no format,
   as a profile naming none, and with no register document at all */
function formatWorld() {
  const f = fresh();
  const s = f.s;
  /** @param {number} i */
  const doc = (i) => s.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
                                 VALUES (?, 'information', 'g', ?, 'collected', ?, ?, 'x', 1)`, `INFO-${i}`, `title ${i}`, `2026-01-0${i}T00:00:00Z`, `2026-01-0${i}T00:00:00Z`);
  /** @param {number} i */
  const reg = (i) => s.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, registered, bytes) VALUES (?, ?, 'x', '2026-01-01T00:00:00.000Z', 10)`, H(String(i)), `INFO-${i}`);
  /** @param {number} i @param {{format: {format?: string}} | null} profile */
  const profiled = (i, profile) => s.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?, 'data/provenance.json', ?, NULL, 1, 'x')`,
                                              `INFO-${i}`, JSON.stringify({ documents: [{ capture: { sha256: H(String(i)) }, ...(profile ? { profile } : {}) }] }));
  for (const i of [1, 2, 3, 4]) { doc(i); reg(i); }
  profiled(1, { format: { format: "pdf" } });      // a registered format
  profiled(2, { format: {} });                      // a profile naming no format id
  profiled(3, null);                                // a register document that profiles nothing
  return f;                                         // INFO-4: no register document at all
}

test("R77 (K4337; DEC-394 (3a)): the full held row carries the register's format id as the register holds it, null where it holds none; the picker row names it too (fix round 6, G12a)", async () => {
  const { c } = formatWorld();
  const full = { held: rowsOf(await c.heldCaptures({ viewer: "class:admin", now: NOW, })) };
  assert.deepEqual(full.held.map((r) => [r.bundle_id, r.format]).sort(), [["INFO-1", "pdf"], ["INFO-2", null], ["INFO-3", null], ["INFO-4", null]]);
  /* control: the other fields of the full row are what they were, and the picker row names the same format, however it is asked (fix round 6, G12a) */
  assert.ok(full.held.every((r) => "format" in r && r.capture && r.capture.sha256 && "whole" in r && "actor" in r));
  for (const state of [undefined, "held_and_vouched"]) {
    const picker = { held: rowsOf(await c.heldCaptures({ viewer: "class:admin", now: NOW, fields: "picker", state })) };
    assert.equal(picker.held.length, 4);
    assert.deepEqual(picker.held.map((r) => [r.bundle_id, r.format]).sort(), full.held.map((r) => [r.bundle_id, r.format]).sort(), String(state));
  }
});

import { DECLARED_OPS, captureOps } from "../../../src/capture/index.mjs";

test("R97 (K4334): heldcaptures declares `fields` and `state` among what it accepts, and the arm reads both as declared: `fields: picker` answers picker rows, `state` the lists; control: a value outside either is refused naming it", async () => {
  const { c } = formatWorld();
  assert.ok(["fields", "state"].every((f) => DECLARED_OPS.heldcaptures.fields.accepts.includes(f)));
  /** @param {string} query */
  const ask = (query) => run(captureOps(c, new URL(`http://x/?op=heldcaptures&viewer=class:admin&${query}`), {}, c.env), "heldcaptures");
  const picker = await ask("fields=picker&state=held_and_vouched");
  assert.equal(pick(picker, "held", "length"), 4);
  assert.ok(listOf(pick(picker, "held")).every((r) => Object(r) === r && "format" in Object(r) && pick(r, "standing") === "collected"));
  assert.ok(pick(await ask("state=set_aside"), "held", "length") === 0);
  for (const bad of ["fields=heavy", "state=everything"]) {
    const r = await ask(bad);
    assert.deepEqual([pick(r, "ok"), pick(r, "reason"), pick(r, "argument")], [false, "REQUIRED_ARGUMENT_MISSING", bad.split("=")[0]], bad);
  }
});
