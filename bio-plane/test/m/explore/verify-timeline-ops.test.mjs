/* explore at its interface: re-deriving a derived connection (R12), the timeline over a set (R13), the ops map (R14). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { exploreOf, exploreOps, INPUT_NOT_READ } from "../../../src/explore/index.mjs";
import { derivedId } from "../../../src/connection-grammar/index.mjs";
import { AT, INQUIRY, ent, conn, world, byOwner, makeStore } from "./fixtures/owners.mjs";
import { seeded, ANN } from "../money/fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { NO_EVENTS_RECORD } from "../../../src/explore/timeline.mjs";
import { timelineAnswer } from "../events/fixtures.mjs";
import { membersOf, listOf } from "../../../src/explore/answer.mjs";
/** @import { Refusal } from '../../../src/explore/index.mjs' */
/** @import { Rederived, NoMatch, ChainAnswer } from '../../../src/explore/index.mjs' */
/** @import { FixtureConnection } from './fixtures/owners.mjs' */
/** @import { JsonValue } from '../../../src/record-grammar/bundle.mjs' */

/** The answer itself, failing the test when it is a refusal. @template {object} T @param {T | Refusal} r @returns {T} */
const answered = (r) => { if ("refused" in r) return assert.fail(`refused: ${JSON.stringify(r)}`); return r; };
/** The value found, failing the test when there is none (as reading a member of it would). @template T @param {T | null | undefined} v @returns {T} */
const found = (v) => { if (v === undefined || v === null) return assert.fail("nothing found"); return v; };
/** A list's first entry, failing the test when the list is empty (as reading a member of it would). @template T @param {readonly T[]} list @returns {T} */
const first = (list) => found(list[0]);
/** A re-derivation's answer, with the hops it rests on, failing the test when it is a refusal, a chain's or one without them. @param {Rederived | NoMatch | ChainAnswer | Refusal} a @returns {Rederived} */
const rederived = (a) => { if (!("rests_on" in a)) return assert.fail(`not a re-derivation: ${JSON.stringify(a)}`); return a; };

const V = "alice";
const A = ent(1), B = ent(2), C = ent(3);

test("R12 rederive recomputes a derived connection through its owner and answers whether its derived id equals the id, with the hops it rests on and whether any is declared or a hunch; it never guesses and writes nothing", () => {
  const declared = conn("member_of", A, C, { id: "decl-1" });
  const tie = conn("line:part_of", A, B, { id: "tie-1" });
  const d = conn("mentioned_together", A, B, { as_of: "2026-02-01", method: "co-mention", inputs: ["tie-1", "decl-1", { source: "INFO-2026-0001-a-source" }] });
  const store = makeStore();
  const { registry } = world(byOwner([declared, tie, d]), { store });
  const x = exploreOf(null, { registry });
  const before = store.snapshot();
  const args = { kind: "mentioned_together", from: A, to: B, as_of: "2026-02-01", method: "co-mention", viewer: V };
  const ok = rederived(x.rederive({ ...args, id: d.id }));
  assert.equal(ok.matches, true);
  assert.equal(ok.recomputed_id, derivedId({ kind: args.kind, from: A, to: B, as_of: args.as_of, method: args.method }));
  assert.deepEqual(ok.derivation, d.derived);
  assert.deepEqual(ok.rests_on.map((r) => [r.input, r.class]), [["tie-1", "evidentiary"], ["decl-1", "declared"], [{ source: "INFO-2026-0001-a-source" }, null]]);
  assert.equal(ok.declared_or_hunch, true);
  // A tampered id.
  const bad = x.rederive({ ...args, id: "0".repeat(64) });
  assert.equal(membersOf(bad).matches, false);
  assert.equal(membersOf(bad).why, word("explore.text.id_asked_id"));
  // Parameters that do not recompute: matches false with the reason, never a guess.
  /** @param {string} method @param {string} as_of */
  const holdsNo = (method, as_of) => word("explore.no.holds_between", { owner: String(found(registry.kindOf("mentioned_together")).owner), kind: "mentioned_together", from: String(A), to: String(B), method, as_of });
  /** @type {[{[member: string]: string | undefined}, string][]} */
  const cases = [[{ method: "other-method" }, holdsNo("other-method", "2026-02-01")], [{ as_of: "2025-01-01" }, holdsNo("co-mention", "2025-01-01")],
    [{ kind: "line:part_of" }, word("explore.no.class_derived_kind", { kind: "line:part_of", class: String(found(registry.kindOf("line:part_of")).class) })],
    [{ kind: "nope" }, word("explore.no.owner_registered_kind", { kind: "nope" })], [{ method: undefined }, word("explore.no.stated_derivation_recomputed", { f: "method" })]];
  for (const [extra, why] of cases) {
    const r = x.rederive({ ...args, id: d.id, ...extra });
    assert.equal(membersOf(r).matches, false, JSON.stringify(extra));
    assert.equal(membersOf(r).why, why);
  }
  assert.equal(membersOf(x.rederive({ ...args, id: d.id, viewer: undefined })).refused, "VIEWER_MISSING");
  assert.equal(membersOf(x.rederive({ ...args, id: d.id, to: "x" })).refused, "BAD_NODE");
  assert.equal(store.snapshot(), before, "nothing written");
});

test("R13 timelineOver composes the real events.timeline over the set with the payers and payees of the real money facts concerning its events, each cited, lanes kept apart as events answers them; it reads no project or inquiry", () => {
  const s = seeded();
  const award = s.event("award", [s.contract]);
  const meeting = s.event("meeting", [s.contract]);
  const paid = s.rec({ concerns: [award] });
  const viewer = ANN;
  // The defaults: events and money are the host's own instances.
  const x = exploreOf(s.host, { events: s.ev, money: s.m });
  const r = membersOf(x.timelineOver({ set: [s.contract], viewer }));
  assert.equal(r.ok, true);
  const direct = s.ev.timeline({ set: [s.contract], from: null, to: null, viewer });
  assert.deepEqual(r.timeline, direct, "the lanes exactly as events answers them, never interleaved");
  const world = [...listOf(membersOf(membersOf(r.timeline).world).items), ...listOf(membersOf(membersOf(r.timeline).world).placed_nowhere)];
  assert.deepEqual(world.map((i) => membersOf(i).event_id).sort(), [award, meeting].sort(), "events with no date are placed nowhere, still the world's");
  assert.ok(membersOf(r.timeline).ours, "what we did stays its own lane");
  assert.equal(listOf(r.money).length, 1, "only the award has money concerning it");
  const read = s.m.readFact({ factId: paid, viewer });
  const fact = found("fact" in read ? read.fact : null);
  assert.deepEqual(listOf(r.money)[0], { event: award, facts: [{ fact_id: paid, payer: fact.from, payee: fact.to, kind: fact.kind, phase: fact.phase, stage: fact.stage,
    source: fact.source, citation: fact.citation, grade: fact.grade }] });
  assert.match(String(membersOf(listOf(membersOf(listOf(r.money)[0]).facts)[0]).citation), /capture/, "each fact cited");
  // The host's defaults reach the same instances.
  const viaHost = membersOf(exploreOf(s.host).timelineOver({ set: [s.contract], viewer }));
  assert.deepEqual(viaHost.timeline, direct);
  assert.equal(membersOf(listOf(membersOf(listOf(viaHost.money)[0]).facts)[0]).fact_id, paid);
  // Refusals: the set is the caller's; an inquiry is not a set.
  assert.equal(membersOf(x.timelineOver({ set: [], viewer })).refused, "NO_SET");
  assert.equal(membersOf(x.timelineOver({ set: [s.contract] })).refused, "VIEWER_MISSING");
  assert.equal(membersOf(x.timelineOver({ inquiry: "INQ-2026-0001-a-question", viewer })).refused, "NO_SET");
  assert.equal(membersOf(exploreOf(null, {}).timelineOver({ set: [s.contract], viewer })).refused, "NOT_AVAILABLE");
  assert.equal(membersOf(exploreOf(null, { events: s.ev }).timelineOver({ set: [s.contract], viewer })).money_note, word("explore.money_note"));
  // events' own refusal is answered as it is.
  assert.equal(membersOf(x.timelineOver({ set: [s.contract], from: "not a date", viewer })).reason, "BAD_DATE");
});

test("R14 exploreOps publishes route arms for explore, explorepreset, exploreverify, exploretimeline and exploregraph (T48), reads only, the viewer from the query string and never the body", () => {
  const { registry } = world(byOwner([conn("line:part_of", A, B, { id: "h" }), conn("line:seat_on", A, C), conn("line:seat_on", B, C)]));
  const x = exploreOf(null, { registry, events: { timeline: () => timelineAnswer() } });
  const url = new URL(`https://instance.example/?viewer=${V}`);
  const ops = exploreOps(x, url, { from: A, at: AT, viewer: "mallory" });
  assert.deepEqual(Object.keys(ops).sort(), ["explore", "exploregraph", "explorepreset", "exploretimeline", "exploreverify"]);
  const e = ops.explore();
  const direct = x.explore({ from: A, at: AT, viewer: V });
  assert.deepEqual({ ...e, elapsed_ms: 0 }, { ...direct, elapsed_ms: 0 }, "the arm is explore with the stamped viewer");
  assert.ok(answered(e).paths.some((p) => first(p.hops).id === "h"));
  assert.equal(membersOf(exploreOps(x, new URL("https://instance.example/"), { from: A, at: AT, viewer: V }).explore()).refused, "VIEWER_MISSING", "a body's viewer is never read");
  assert.equal(membersOf(exploreOps(x, url, { preset: "chain", from: A, at: AT }).explorepreset()).preset, "chain");
  assert.equal(listOf(exploreOps(x, url, { preset: "presets" }).explorepreset()).length, 5);
  assert.equal(membersOf(listOf(membersOf(exploreOps(x, url, { preset: "overlaps", a: A, b: B, at: AT }).explorepreset()).overlaps)[0]).node, C);
  assert.equal(membersOf(exploreOps(x, url, { preset: "rank" }).explorepreset()).refused, "UNKNOWN_PRESET");
  assert.equal(membersOf(exploreOps(x, url, { kind: "nope", from: A, to: B, as_of: "2026-01-01", method: "m", id: "x" }).exploreverify()).matches, false);
  assert.equal(membersOf(exploreOps(x, url, { set: [A] }).exploretimeline()).ok, true);
});

test("R19 rederive reads the derivation's ends and the hops its inputs name with the leg's inquiry as scope: a hunch of that inquiry the viewer may see is reported as a hunch (a lead); an input it cannot read is undetermined with one reason that reveals nothing, and the answer is then matches false, never true", () => {
  const D = ent(4), E = ent(5);
  const hunch = conn("hunch_tie", A, C, { id: "HYP-2026-0001-a-hunch" });
  const fenced = conn("line:part_of", A, D, { id: "LIN-2026-0000000000fence1", seen_by: ["bob"] });
  const tie = conn("line:part_of", A, B, { id: "tie-1" });
  /** @param {JsonValue[]} inputs @param {string} method */
  const mk = (inputs, method) => conn("mentioned_together", A, B, { method, inputs });
  const onHunch = mk(["tie-1", "HYP-2026-0001-a-hunch"], "on-hunch");
  const onFenced = mk(["LIN-2026-0000000000fence1"], "on-fenced");
  const onAbsent = mk([{ connection: "f".repeat(64) }], "on-absent");
  // Inputs that name no hop: the ends, a record object, a value the method names (duties' occurrence key).
  const onValues = mk([A, B, { entity: E }, { end: B, capture: "a".repeat(64) }, "2026-05-01#3"], "on-values");
  const store = makeStore();
  const { registry } = world(byOwner([hunch, fenced, tie, onHunch, onFenced, onAbsent, onValues]), { store });
  const x = exploreOf(null, { registry });
  const before = store.snapshot();
  /** @param {FixtureConnection} d @param {{[member: string]: unknown}} [extra] */
  const ask = (d, extra = {}) => x.rederive({ kind: "mentioned_together", from: A, to: B, as_of: found(d.derived).as_of, method: found(d.derived).method, id: d.id, viewer: V, ...extra });

  // Within the leg's inquiry the hunch is read and reported as a hunch: the connection rests on a lead.
  const inScope = rederived(ask(onHunch, { scope: { inquiry: INQUIRY } }));
  assert.equal(inScope.matches, true);
  assert.equal(inScope.undetermined, undefined);
  assert.deepEqual(inScope.scope, { inquiry: INQUIRY });
  assert.deepEqual(inScope.rests_on.map((r) => [r.input, r.class]), [["tie-1", "evidentiary"], ["HYP-2026-0001-a-hunch", "hunch"]]);
  assert.equal(inScope.declared_or_hunch, true);
  // Without scope, or in another inquiry, the hunch is not read: undetermined, matches false.
  for (const extra of [{}, { scope: null }, { scope: { inquiry: "INQ-2026-0002-another" } }]) {
    const r = rederived(ask(onHunch, extra));
    assert.equal(r.ok, true);
    assert.equal(r.matches, false, JSON.stringify(extra));
    assert.equal(r.undetermined, true);
    assert.deepEqual(r.rests_on[1], { input: "HYP-2026-0001-a-hunch", class: null, undetermined: true, why: INPUT_NOT_READ });
    assert.equal(r.why, word("explore.text.hops_rests_read", { undetermined: "1", are: "is" }));
  }
  // A hop withheld from the viewer and one no owner holds answer the same, naming nothing the viewer may not see.
  const withheld = rederived(ask(onFenced, { scope: { inquiry: INQUIRY } })), absent = rederived(ask(onAbsent, { scope: { inquiry: INQUIRY } }));
  for (const r of [withheld, absent]) {
    assert.equal(r.matches, false);
    assert.equal(r.undetermined, true);
    assert.equal(first(r.rests_on).why, INPUT_NOT_READ);
    assert.equal(first(r.rests_on).connection, undefined);
    assert.ok(!JSON.stringify(r).includes(D), "the withheld hop's far end is not named");
  }
  assert.equal(membersOf(ask(onFenced, { viewer: "bob" })).matches, true, "the viewer who may see it reads it");
  // Ends, records and values are not hops: nothing undetermined.
  const values = rederived(ask(onValues));
  assert.equal(values.matches, true);
  assert.ok(values.rests_on.every((r) => !r.undetermined));
  // A tampered id stays not a match even when every input is read.
  assert.equal(membersOf(ask(onHunch, { scope: { inquiry: INQUIRY }, id: "0".repeat(64) })).matches, false);
  // A malformed scope is refused.
  for (const scope of ["INQ-2026-0001-a-question", { inquiry: "" }, []]) assert.equal(membersOf(ask(onHunch, { scope })).refused, "BAD_SCOPE");
  assert.equal(store.snapshot(), before, "nothing written");
});

test("DEC-149 (T34-78) the timeline's member-facing refusal and note call the group's Civicsmith by name, never the instance", () => {
  const none = membersOf(exploreOf(null, {}).timelineOver({ set: [A], viewer: V }));
  assert.equal(none.refused, "NOT_AVAILABLE");
  assert.equal(none.why, NO_EVENTS_RECORD);
  const noMoney = membersOf(exploreOf(null, { events: { timeline: () => timelineAnswer() } }).timelineOver({ set: [A], viewer: V }));
  assert.equal(noMoney.money_note, word("explore.money_note"));
  for (const t of [none.why, noMoney.money_note]) assert.doesNotMatch(t, /\b(this instance|the instance|copy|plane|server)\b/);
});
