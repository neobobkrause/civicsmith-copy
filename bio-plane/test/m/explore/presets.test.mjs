/* explore at its interface: the presets as kind sets of the one walk (R10, R15) and overlaps between two persons (R11). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { exploreOf, OVERLAP_SENTENCE, HUB_WORDS } from "../../../src/explore/index.mjs";
import { othersWords } from "../../../src/explore/presets.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { createRegistry } from "../../../src/connection-grammar/index.mjs";
import { AT, ZONE, valid, ent, evt, conn, world, byOwner, OWNER_KINDS, makeStore, makeOwner } from "./fixtures/owners.mjs";
import { membersOf } from "../../../src/explore/answer.mjs";
/** @import { Refusal } from "../../../src/explore/answer.mjs" */
/** @import { FixtureConnection } from "./fixtures/owners.mjs" */

const V = "alice";
/** @param {FixtureConnection[]} conns */
const make = (conns) => { const w = world(byOwner(conns)); return { ...w, x: exploreOf(null, { registry: w.registry }) }; };
/** @param {{hops: readonly {id: string}[]}} p */
const ids = (p) => p.hops.map((h) => h.id).join(">");
/** @param {unknown} r */
const strip = (r) => { const { preset, preset_note, elapsed_ms, owner_calls, ...rest } = membersOf(r); return rest; };
/** The answer itself, failing the test when it is a refusal. @template {object} T @param {T | Refusal} r @returns {T} */
const answered = (r) => { if ("refused" in r) throw new Error(`refused: ${r.refused} ${r.why}`); return r; };
/** A refusal's code; undefined for an answer. @param {object} r @returns {unknown} */
const refusedOf = (r) => membersOf(r).refused;
/** The value itself, failing the test when it is missing. @template T @param {T | undefined} v @returns {T} */
const present = (v) => { if (v === undefined) throw new TypeError("missing"); return v; };
/** @template V @param {string} k @param {V} v @returns {[string, V]} */
const entry = (k, v) => [k, v];

test("R10 presets() answers each preset by name with its kind set as registered; a kind registered later joins with no change here", () => {
  const { x, registry } = make([]);
  const p = Object.fromEntries(x.presets().map((e) => entry(e.name, e)));
  assert.deepEqual(Object.keys(p), ["chain", "flowsFrom", "relationsOf", "pathBetween", "overlaps"]);
  assert.deepEqual(present(p.chain).kinds, ["line:part_of", "line:reports_to", "line:oversees", "line:appoints", "line:funds", "holds_power"]);
  assert.deepEqual(present(p.flowsFrom).kinds, ["contribution", "payment"]);
  assert.deepEqual(present(p.relationsOf).kinds, ["event_authorises", "event_answers", "event_amends", "event_reverses", "event_stated_cause", "event_within"]);
  const every = Object.values(OWNER_KINDS).flat().map((k) => k.kind);
  assert.deepEqual(present(p.pathBetween).kinds, every);
  // A money kind registered later by another registry's money owner joins flowsFrom; on an empty registry each set is empty.
  const late = createRegistry();
  late.registerOwner({ owner: "money", kinds: [{ kind: "transfer", word: "moved money to", class: "evidentiary" }], neighbours: () => ({ items: [] }) });
  const lx = exploreOf(null, { registry: late });
  assert.deepEqual(present(lx.presets().find((e) => e.name === "flowsFrom")).kinds, ["transfer"]);
  assert.deepEqual(exploreOf(null, { registry: createRegistry() }).presets().map((e) => e.kinds), [[], [], [], [], []]);
  assert.ok(registry.owners().length);
});

test("R10 R15 each preset is the one walk over its set: chain, flowsFrom (payer to payee), relationsOf and pathBetween answer what explore answers over the same kinds", () => {
  const A = ent(1), B = ent(2), C = ent(3), D = ent(4), E1 = evt(1), E2 = evt(2);
  const conns = [
    conn("line:part_of", A, B, { id: "org" }), conn("holds_power", B, "DUT-2026-0001", { id: "power" }), conn("line:seat_on", A, C, { id: "seat" }),
    conn("contribution", D, A, { id: "gift" }), conn("payment", A, C, { id: "pay" }), conn("payment", C, B, { id: "pay2" }),
    conn("event_authorises", E1, E2, { id: "auth" }), conn("event_voted", A, E1, { id: "vote" }),
  ];
  const { x } = make(conns);
  /** @param {string} name */
  const kindsOf = (name) => present(x.presets().find((p) => p.name === name)).kinds;
  const c = answered(x.chain({ from: A, at: AT, viewer: V }));
  assert.equal(c.preset, "chain");
  assert.deepEqual(c.paths.map(ids), ["org", "org>power"]);
  assert.deepEqual(strip(c), strip(x.explore({ from: A, at: AT, viewer: V, kinds: kindsOf("chain") })));
  const f = answered(x.flowsFrom({ from: A, at: AT, viewer: V }));
  assert.deepEqual(f.paths.map(ids), ["pay", "pay>pay2"], "money follows payer to payee: the gift into A is not a flow from A");
  const fp = answered(x.flowsFrom({ from: A, at: AT, period: { value: "2020/2030", precision: "edtf", zone: ZONE }, viewer: V }));
  assert.deepEqual(fp.at, { value: "2020/2030", precision: "edtf", zone: ZONE }, "a period is the walk's date");
  const r = answered(x.relationsOf({ event: E1, at: AT, viewer: V }));
  assert.deepEqual(r.paths.map(ids), ["auth"]);
  assert.deepEqual(strip(r), strip(x.explore({ from: E1, at: AT, viewer: V, kinds: kindsOf("relationsOf") })));
  const pb = answered(x.pathBetween({ from: D, to: B, at: AT, viewer: V }));
  assert.deepEqual(pb.paths.map(ids), ["gift>org"]);
  assert.deepEqual(strip(pb), strip(x.explore({ from: D, to: B, at: AT, viewer: V })));
  assert.equal(refusedOf(x.pathBetween({ from: D, at: AT, viewer: V })), "NO_NODE");
  assert.equal(refusedOf(x.pathBetween({ from: D, to: B, at: AT, viewer: V, depth: 11 })), "DEPTH_OVER_MAX");
  assert.equal(refusedOf(x.chain({ from: A, viewer: V })), "NO_DATE");
  assert.equal(refusedOf(x.chain({ from: A, at: AT })), "VIEWER_MISSING");
  const none = answered(exploreOf(null, { registry: createRegistry() }).chain({ from: A, at: AT, viewer: V }));
  assert.equal(none.preset_note, word("explore.preset_note", { name: "chain" }));
});

test("R11 overlaps: each record both reach in one step of the same kind whose validities meet at the date or in the period, three-valued, with both steps, the shared span and the size of the shared set; never stated as acquaintance", () => {
  const P = ent(1), Q = ent(2), BOARD = ent(10), SCHOOL = ent(11), FIRM = ent(12), OTHER = ent(13);
  const conns = [
    conn("line:seat_on", P, BOARD, { id: "p-board", valid: valid("2020-01-01", "2027-01-01") }),
    conn("line:seat_on", Q, BOARD, { id: "q-board", valid: valid("2024-06-01", "2026-12-31") }),
    conn("line:seat_on", ent(20), BOARD, { id: "r-board", valid: valid("2025-01-01", "2026-06-01") }),
    conn("line:seat_on", ent(21), BOARD, { id: "s-board", valid: valid("2010-01-01", "2012-01-01") }),
    conn("line:seat_on", ent(22), BOARD, { id: "t-board", valid: valid("2025-01-01", null) }),
    conn("line:educated_at", P, SCHOOL, { id: "p-school", valid: valid("1990-01-01", "1994-06-01") }),
    conn("line:educated_at", Q, SCHOOL, { id: "q-school", valid: valid("2001-01-01", "2005-06-01") }),
    conn("line:holds:employee", P, FIRM, { id: "p-firm", valid: valid("2025-01-01", null) }),
    conn("line:holds:employee", Q, FIRM, { id: "q-firm", valid: valid("2024-01-01", "2027-01-01") }),
    conn("line:seat_on", P, OTHER, { id: "p-other" }), conn("line:belongs_to", Q, OTHER, { id: "q-other" }),
  ];
  const { x } = make(conns);
  const r = answered(x.overlaps({ a: P, b: Q, at: AT, viewer: V }));
  assert.equal(r.ok, true);
  const by = Object.fromEntries(r.overlaps.map((o) => entry(o.node, o)));
  assert.deepEqual(Object.keys(by).sort(), [BOARD, FIRM].sort(), "a different kind to the same record is no overlap; the school years never met");
  const b = present(by[BOARD]);
  assert.deepEqual(b.hops.map((h) => h.id), ["p-board", "q-board"]);
  assert.equal(b.kind, "line:seat_on");
  assert.equal(b.intersection.holds, "in");
  assert.equal(b.intersection.from, "2024-06-01T07:00:00Z");
  assert.equal(b.intersection.to, "2027-01-01T08:00:00Z");
  assert.deepEqual([membersOf(b.others).held, membersOf(b.others).undetermined], [1, 1], "r held in the span, t not settled, s long gone");
  assert.equal(membersOf(b.others).words, othersWords(1, 1));
  assert.equal(b.sentence, OVERLAP_SENTENCE);
  assert.equal(present(by[FIRM]).intersection.holds, "undetermined", "an open end does not settle the shared span");
  // Over a period, the school years are checked against it.
  const school = answered(x.overlaps({ a: P, b: Q, period: { value: "1990/2010", precision: "edtf", zone: ZONE }, viewer: V }));
  assert.ok(!school.overlaps.some((o) => o.node === SCHOOL), "two spans in one period that never meet are no overlap");
  assert.deepEqual(membersOf(school).period, { value: "1990/2010", precision: "edtf", zone: ZONE });
  // Kinds limit what is compared.
  assert.deepEqual(answered(x.overlaps({ a: P, b: Q, at: AT, viewer: V, kinds: ["line:holds:employee"] })).overlaps.map((o) => o.node), [FIRM]);
  // Refusals.
  assert.equal(refusedOf(x.overlaps({ a: P, b: Q, at: AT })), "VIEWER_MISSING");
  assert.equal(refusedOf(x.overlaps({ a: P, at: AT, viewer: V })), "NO_NODE");
  assert.equal(refusedOf(x.overlaps({ a: P, b: "nope", at: AT, viewer: V })), "BAD_NODE");
  assert.equal(refusedOf(x.overlaps({ a: P, b: Q, viewer: V })), "NO_DATE");
  assert.equal(refusedOf(x.overlaps({ a: P, b: Q, at: { value: "x", precision: "day", zone: ZONE }, viewer: V })), "BAD_DATE");
  assert.equal(refusedOf(x.overlaps({ a: P, b: Q, at: AT, viewer: V, kinds: ["nope"] })), "UNKNOWN_KIND");
  assert.ok(!/know|acquainted with each|met each/i.test(JSON.stringify(r).replace(OVERLAP_SENTENCE, "")));
});

test("R11 R5 an overlap at a hub names the hub as too common to walk, with its set size", () => {
  const P = ent(1), Q = ent(2), BIG = ent(50);
  const conns = [conn("line:holds:employee", P, BIG, { id: "p" }), conn("line:holds:employee", Q, BIG, { id: "q" })];
  for (let i = 0; i < 1001; i++) conns.push(conn("line:holds:employee", ent(5000 + i), BIG));
  const r = answered(make(conns).x.overlaps({ a: P, b: Q, at: AT, viewer: V }));
  assert.equal(r.overlaps.length, 1);
  const o = present(r.overlaps[0]);
  assert.equal(o.node, BIG);
  assert.equal(membersOf(o.others).hub, true);
  assert.equal(membersOf(o.others).set_size, 1003);
  assert.equal(membersOf(o.others).words, word("explore.words.others_held", { set_size: "1003", words: HUB_WORDS }));
  assert.equal(present(r.hubs[0]).node, BIG);
  assert.equal(present(r.hubs[0]).words, HUB_WORDS);
});

test("R11 R7 an overlap through a step the viewer may not see is not answered or counted", () => {
  const P = ent(1), Q = ent(2), BOARD = ent(10);
  const conns = [conn("line:seat_on", P, BOARD), conn("line:seat_on", Q, BOARD, { seen_by: ["carol"] }), conn("line:seat_on", ent(3), BOARD, { seen_by: ["carol"] }), conn("line:seat_on", ent(4), BOARD)];
  const { x } = make(conns);
  assert.deepEqual(answered(x.overlaps({ a: P, b: Q, at: AT, viewer: V })).overlaps, []);
  const carol = answered(x.overlaps({ a: P, b: Q, at: AT, viewer: "carol" }));
  assert.equal(membersOf(present(carol.overlaps[0]).others).held, 2);
  // alice reaching the board from P alone counts only what she may see.
  const alice = answered(x.overlaps({ a: P, b: ent(4), at: AT, viewer: V }));
  assert.equal(membersOf(present(alice.overlaps[0]).others).held, 0);
});
