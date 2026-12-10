/* explore over the real duties owner (K1585): `chain`'s kind set reads duties' own registered power kind, and the walk
   finds an office's power through duties' `neighbours`, through duties' own test world (real standards, events, lines,
   money and duties over node:sqlite). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { exploreOf } from "../../../src/explore/index.mjs";
import { world, E, BOB, ZONE } from "../duties/fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { membersOf } from "../../../src/explore/answer.mjs";
/** @import { Refusal } from '../../../src/explore/answer.mjs' */

/** The answer itself, failing the test when it is a refusal. @template {object} T @param {T | Refusal} r @returns {T} */
const answered = (r) => { if ("refused" in r) return assert.fail(`refused: ${JSON.stringify(r)}`); return r; };
/** The value found, failing the test when there is none (as reading a member of it would). @template T @param {T | null | undefined} v @returns {T} */
const found = (v) => { if (v === undefined || v === null) return assert.fail("nothing found"); return v; };
/** A list's first entry, failing the test when the list is empty (as reading a member of it would). @template T @param {readonly T[]} list @returns {T} */
const first = (list) => found(list[0]);

test("R10 chain reads duties' real power kind and walks an office's power through the real duties owner", () => {
  const w = world();
  /** @type {unknown} */
  const charter = w.standard({ cite: "Test Code § 502", portion: "s502" });
  const p = membersOf(w.declare({ modality: "power", obligee: null, performance: { act: "approve contracts under the limit" },
    source: { kind: "standard", standard: charter, portion: "s502" }, time: { basis: "window" } }));
  assert.equal(p.ok, true, JSON.stringify(p).slice(0, 300));
  /** @type {unknown} */
  const office = w.fields().obligor;
  const x = exploreOf(w.host, { registry: w.registry });
  const powerKind = found(found(w.registry.owners().find((o) => o.owner === "duties")).kinds.find((k) => k.word === word("duties.word.holds_power"))).kind;
  assert.equal(powerKind, "holds_power");
  const chainKinds = found(x.presets().find((s) => s.name === "chain")).kinds;
  assert.ok(chainKinds.includes(powerKind), `chain names duties' registered ${powerKind}`);
  assert.equal(found(w.registry.kindOf(powerKind)).owner, "duties");
  const r = answered(x.chain({ from: office, at: { value: "2026-03-05", precision: "day", zone: ZONE }, viewer: BOB })); // after its adoption (the fixture clock, 2026-03-02)
  assert.equal(r.ok, true);
  assert.deepEqual(r.owner_refusals, []);
  const hop = r.paths.map((q) => first(q.hops)).find((h) => h.kind === powerKind);
  assert.ok(hop, JSON.stringify(r.paths).slice(0, 400));
  assert.equal(found(hop).owner, "duties");
  assert.ok(found(hop).from === office || found(hop).to === office);
  assert.ok(membersOf(E).clerk);
});
