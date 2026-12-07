/* explore at its interface over the real owners now merged (K1580): entities, events, lines and money registered in
   the plane's default registry at load, reached through money's own test world (real record-core, membership,
   provenance, content, entities, events, lines and money over node:sqlite). R2 R3 R10 R13's walk over real hops. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { exploreOf } from "../../../src/explore/index.mjs";
import { defaultRegistry } from "../../../src/connection-grammar/index.mjs";
import { seeded, ANN, ZONE } from "../money/fixture.mjs";
import { membersOf } from "../../../src/explore/answer.mjs";
/** @import { Refusal } from '../../../src/explore/answer.mjs' */

/** The answer itself, failing the test when it is a refusal. @template {object} T @param {T | Refusal} r @returns {T} */
const answered = (r) => { if ("refused" in r) return assert.fail(`refused: ${JSON.stringify(r)}`); return r; };
/** The value found, failing the test when there is none (as reading a member of it would). @template T @param {T | null | undefined} v @returns {T} */
const found = (v) => { if (v === undefined || v === null) return assert.fail("nothing found"); return v; };
/** A list's first entry, failing the test when the list is empty (as reading a member of it would). @template T @param {readonly T[]} list @returns {T} */
const first = (list) => found(list[0]);

test("R2 R3 R10 the walk and its presets over the real registered owners: money's flows, events' links and concerns, each hop as its owner answers it", () => {
  const s = seeded();
  const award = s.event("award", [s.contract]);
  const paid = s.rec({ concerns: [award] });
  const at = { value: "2014-03-01", precision: "day", zone: ZONE };
  const x = exploreOf(s.host);
  const owners = defaultRegistry.owners().map((o) => o.owner);
  for (const o of ["entities", "events", "lines", "money"]) assert.ok(owners.includes(o), `${o} is registered`);
  // Money: the fact is one edge payer → payee, found from the city.
  const r = answered(x.explore({ from: s.city, at, viewer: ANN, depth: 2 }));
  assert.equal(r.ok, true);
  const flow = r.paths.find((p) => p.hops.length === 1 && first(p.hops).owner === "money");
  assert.ok(flow, JSON.stringify(r).slice(0, 400));
  const flowPath = found(flow);
  assert.equal(first(flowPath.hops).to, s.vendor);
  assert.equal(flowPath.label, "evidenced");
  assert.ok(membersOf(flowPath.grade).assertion, "graded by its owner");
  // flowsFrom follows payer to payee; from the vendor nothing flows out.
  const f = answered(x.flowsFrom({ from: s.city, at, viewer: ANN }));
  assert.ok(f.paths.some((p) => first(p.hops).to === s.vendor));
  assert.equal(answered(x.flowsFrom({ from: s.vendor, at, viewer: ANN })).paths.length, 0);
  // Events: the award concerns the contract; the presets name the real kinds.
  const kinds = Object.fromEntries(x.presets().map((p) => [p.name, p.kinds]));
  assert.deepEqual(kinds.relationsOf, ["event_authorises", "event_answers", "event_amends", "event_reverses", "event_stated_cause", "event_within"]);
  assert.ok(found(kinds.chain).includes("line:part_of") && found(kinds.chain).includes("line:funds"));
  assert.ok(found(kinds.flowsFrom).length >= 1 && found(kinds.flowsFrom).every((k) => found(defaultRegistry.kindOf(k)).owner === "money"));
  const c = answered(x.explore({ from: s.contract, at, viewer: ANN, depth: 1, kinds: ["event_concerns"] }));
  assert.equal(c.ok, true);
  assert.deepEqual(c.owner_refusals, []);
  assert.deepEqual(c.paths.map((p) => [first(p.hops).kind, first(p.hops).from]), [["event_concerns", award]]);
  assert.equal(first(c.paths).at_date, "undetermined", "an event with no stated when is walked, marked, never shown as holding");
  assert.equal(typeof paid, "string");
  // A missing viewer is refused before any owner is read.
  assert.equal(membersOf(x.explore({ from: s.city, at })).refused, "VIEWER_MISSING");
});

test("R25 over the real entities: the graph's nodes carry the registered label and kind, read through labelsOf; control: a viewer entities does not recognise is shown no name,", () => {
  const s = seeded();
  s.rec({});
  const at = { value: "2014-03-01", precision: "day", zone: ZONE };
  const x = exploreOf(s.host, { entities: s.e });
  const g = answered(x.neighbourhood({ centre: s.city, at, viewer: ANN, rings: 1 }));
  assert.equal(g.ok, true, JSON.stringify(g).slice(0, 300));
  const by = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
  assert.deepEqual([found(by[s.city]).label, found(by[s.city]).entity_kind], ["City of Port Ellery", "institution"]);
  assert.deepEqual([found(by[s.vendor]).label, found(by[s.vendor]).entity_kind], ["Harbour Dredging Co", "institution"]);
  const out = answered(x.neighbourhood({ centre: s.city, at, viewer: "nobody-we-know", rings: 1 }));
  assert.ok(out.nodes.every((n) => n.label === null && n.entity_kind === null));
});
