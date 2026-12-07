/* intent's amount filter (T33-58): R31 (a condition's `filter.amount` over the money facts of each matched instance's
   entity, totalled in exact decimals) and R4 (the keys the record evaluates, `entity_kind` and `amount`), over the
   real `money` module (its R9 `moneyOf`, R10 `summable`), with R2's shape, R5's same counts for every reader and R19's
   total never stored. */
import test from "node:test";
import assert from "node:assert/strict";
import { amountShape, AMOUNT_FACTS_MAX } from "../../../src/intent/index.mjs";
import { seeded, V, ZONE } from "./fixture.mjs";
/** @import { ProgressAnswer, ProgressComputed, MatchedInstance, ShortInstance, UndeterminedInstance, AmountAnswer, AmountShape, AmountFilter } from "../../../src/intent/index.mjs" */
/** @import { Figure } from "../../../src/calc-grammar/decimal.mjs" */
/** @import { FrontMap, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { World, Seeded } from "./fixture.mjs" */
/** A seeded world with `set`, a condition set by bob and progress read back. @typedef {Seeded & {set: (c: unknown) => ProgressComputed}} Measured */
/** One instance progress lists, of any of its three lists. @typedef {MatchedInstance | ShortInstance | UndeterminedInstance} Listed */

const PERIOD = { from: "2025-07-01", to: "2026-06-30", precision: "day", zone: ZONE };
/** @param {unknown} amount @param {{[key: string]: unknown}} [extra] */
const condOf = (amount, extra = {}) => ({ progression: "proc", entity: "ENT-1", relation: "member_of",
  filter: { amount }, required: { grade: null, stages: ["need"] }, satisfied: { share: 50 }, ...extra });
/** Progress computed, as each read here expects. @param {ProgressAnswer} r @returns {ProgressComputed} */
const computed = (r) => { assert.ok(r.ok && r.computable === true, JSON.stringify(r)); return r; };
/** A front-matter value that is a map. @param {FrontValue | undefined} v @returns {FrontMap} */
const asMap = (v) => { assert.ok(v && typeof v === "object" && !Array.isArray(v), JSON.stringify(v)); return v; };
/** @param {World} w @param {string} id @returns {FrontMap} */
const fmOf = (w, id) => { const m = w.fm(id); assert.ok(m, id); return m; };
/** @param {World} w @param {string} id @returns {string} */
const textOf = (w, id) => { const t = w.text(id); assert.ok(t !== null, id); return t; };

/* ENT-1 the condition's entity; ENT-2 … ENT-4 stand in member_of to it; each a contract (a kind a money fact may concern,
   money R1) with its `need` placed. */
/** @returns {Promise<Measured>} */
async function measured() {
  const w = seeded();
  for (const id of ["ENT-1", "ENT-2", "ENT-3", "ENT-4"]) w.entity(id, "contract");
  for (const id of ["ENT-2", "ENT-3", "ENT-4"]) w.relate(id, "ENT-1", "member_of");
  w.define();
  for (const id of ["ENT-1", "ENT-2", "ENT-3", "ENT-4"]) await w.thread(id, { need: "A" });
  /** @param {unknown} c @returns {ProgressComputed} */
  const set = (c) => {
    const r = w.i.setCondition({ reason: "Measured by the money.", project: w.P, condition: c, author: V("bob"), viewer: V("bob") });
    assert.equal(r.ok, true, JSON.stringify(r));
    return computed(w.i.progress({ project: w.P, viewer: V("bob") }));
  };
  return Object.assign(w, { set });
}
/** @param {Listed[]} xs */
const ids = (xs) => xs.map((x) => x.entity_id).sort();
/** @param {ProgressAnswer} r @returns {Listed[]} */
const all = (r) => { const c = computed(r); return [...c.instances.meeting, ...c.short, ...c.undetermined]; };
/** @param {ProgressAnswer} r @param {string} id @returns {Listed} */
const row = (r, id) => { const x = all(r).find((x) => x.entity_id === id); assert.ok(x, id); return x; };
/** The amount answered beside an instance. @param {ProgressAnswer} r @param {string} id @returns {AmountAnswer} */
const amountOf = (r, id) => { const a = row(r, id).amount; assert.ok(a, id); return a; };
/** The total answered beside an instance, as each read of its value expects. @param {AmountAnswer} a @returns {Figure} */
const totalOf = (a) => { assert.ok(a.total, JSON.stringify(a)); return a.total; };
/** The filter `amountShape` reads, as each read here expects. @param {AmountShape} s @returns {AmountFilter} */
const filterOf = (s) => { assert.ok(s.ok, JSON.stringify(s)); return s.amount; };
/** Why an instance is undetermined. @param {ProgressAnswer} r @param {string} id @returns {string} */
const whyOf = (r, id) => { const x = row(r, id); assert.ok("why" in x && typeof x.why === "string", id); return x.why; };

test("R31 R4 the amount filter passes an instance whose money facts total within the bounds, inclusive, and excludes one whose total lies outside; the total is answered beside the instance with the facts it rests on", async () => {
  const w = await measured();
  const f1 = w.fact("ENT-1", "400.00"), f2 = w.fact("ENT-1", "600.00");   // 1000.00
  w.fact("ENT-2", "1000.01");                                              // above
  w.fact("ENT-3", "999.99");                                               // below the min of 1000
  w.fact("ENT-4", "1000");                                                 // the bound itself
  const r = w.set(condOf({ min: "1000", max: "1000.00", currency: "USD" }));
  assert.equal(r.matched, 2, "ENT-2 and ENT-3 lie outside the bounds and are excluded, as an entity_kind miss is");
  assert.deepEqual(ids(r.instances.meeting), ["ENT-1", "ENT-4"]);
  assert.equal(r.satisfied, true);
  const a = amountOf(r, "ENT-1");
  assert.equal(a.passes, true);
  assert.deepEqual(a.total, { value: "1000.00", sign: "+", precision: "exact", currency: "USD" });
  assert.deepEqual(a.facts, [f1, f2].sort(), "the facts the total rests on, in moneyOf's order (period, then id)");
  /* a bound alone: max only, min only */
  assert.deepEqual(ids(w.set(condOf({ max: "1000", currency: "USD" })).instances.meeting), ["ENT-1", "ENT-3", "ENT-4"]);
  assert.deepEqual(ids(w.set(condOf({ min: "1000.005", currency: "USD" })).instances.meeting), ["ENT-2"]);
  /* a negative total, signed facts netted */
  w.fact("ENT-2", "2000.02", { sign: "-" });
  assert.equal(totalOf(amountOf(w.set(condOf({ max: "-1000", currency: "USD" })), "ENT-2")).value, "1000.01");
  assert.equal(totalOf(amountOf(w.set(condOf({ max: "-1000", currency: "USD" })), "ENT-2")).sign, "-");
});

test("R31 the total is taken in exact decimals, never floating point: 0.1 and 0.2 total 0.3, which a bound of 0.3 holds", async () => {
  const w = await measured();
  w.fact("ENT-1", "0.1"); w.fact("ENT-1", "0.2");
  assert.notEqual(0.1 + 0.2, 0.3, "floating point would put it above the bound");
  const r = w.set(condOf({ min: "0.3", max: "0.3", currency: "USD" }, { relation: null }));
  assert.equal(r.matched, 1);
  assert.equal(r.meeting, 1);
  assert.equal(totalOf(amountOf(r, "ENT-1")).value, "0.3");
  /* large figures stay exact */
  w.fact("ENT-1", "9007199254740993.01");
  const big = w.set(condOf({ min: "9007199254740993.31", max: "9007199254740993.31", currency: "USD" }, { relation: null }));
  assert.equal(big.meeting, 1);
});

test("R31 the facts read are those moneyOf answers for the instance's entity in the named kinds, phases and period", async () => {
  const w = await measured();
  w.fact("ENT-1", "100");
  w.fact("ENT-1", "5000", { kind: "expenditure" });
  w.fact("ENT-1", "7000", { phase: "adopted", stage: undefined });
  w.fact("ENT-1", "9000", { period: { from: "2024-07-01", to: "2025-06-30", precision: "day", zone: ZONE } });
  /** @param {{[key: string]: unknown}} amount */
  const only = (amount) => amountOf(w.set(condOf({ max: "100000", currency: "USD", ...amount }, { relation: null })), "ENT-1");
  const narrowed = only({ kinds: ["payment"], phases: ["actual"], period: PERIOD });
  assert.equal(narrowed.passes, true);
  assert.equal(totalOf(narrowed).value, "100");
  assert.equal(narrowed.facts.length, 1);
  assert.equal(totalOf(only({ kinds: ["expenditure"] })).value, "5000");
  assert.equal(totalOf(only({ phases: ["adopted"] })).value, "7000");
  assert.equal(only({ kinds: ["payment"], phases: ["actual"] }).facts.length, 2, "both payments, the period not named");
  /* a fiscal key, mapped by money through civil-time from the profile's fiscal year (April to March here) */
  const w2 = await measured();
  w2.fact("ENT-1", "300", { period: { fiscal: "FY2025-26" } });
  w2.fact("ENT-1", "50", { period: { fiscal: "FY2023-24" } });
  const fy = amountOf(w2.set(condOf({ max: "1000", currency: "USD", period: { fiscal: "FY2025-26" } }, { relation: null })), "ENT-1");
  assert.equal(totalOf(fy).value, "300");
  assert.equal(fy.facts.length, 1);
});

test("R31 R4 a total summable refuses, a fact whose period is undetermined, a read moneyOf cuts or refuses, a currency other than the filter's, an approximate total, a reading across a bound or no fact held makes the instance undetermined with why: never excluded, never counted as zero", async () => {
  const w = await measured();
  w.fact("ENT-1", "10"); w.fact("ENT-1", "10", { kind: "expenditure" });                        // mixed kind
  w.fact("ENT-2", "10"); w.fact("ENT-2", "10", { period: { from: "2025-07-01", precision: "day", zone: ZONE } }); // no end
  w.fact("ENT-3", "10", { currency: "CAD" });                                                   // another currency
  /* ENT-4 holds no fact */
  const r = w.set(condOf({ max: "1000", currency: "USD", period: PERIOD }));
  assert.equal(r.matched, 4, "nothing is excluded");
  assert.equal(r.meeting, 0);
  assert.equal(r.short.length, 0);
  assert.deepEqual(ids(r.undetermined), ["ENT-1", "ENT-2", "ENT-3", "ENT-4"]);
  assert.equal(r.satisfied, null, "0 meet, but all four could");
  /** @param {string} id */
  const why = (id) => whyOf(r, id);
  assert.match(why("ENT-1"), /SUM_MIXED_KIND/);
  assert.equal(amountOf(r, "ENT-1").code, "SUM_MIXED_KIND");
  assert.match(why("ENT-2"), /period with no end/);
  assert.match(why("ENT-3"), /CAD/);
  assert.match(why("ENT-4"), /holds no money fact.*never taken as zero/);
  for (const id of ["ENT-1", "ENT-2", "ENT-3", "ENT-4"]) {
    assert.equal(amountOf(r, id).passes, null);
    assert.match(why(id), /^the amount filter is undetermined: /);
  }
  assert.equal(amountOf(r, "ENT-4").total, null, "no total, not zero");
  /* a period money cannot read: its refusal, carried */
  const bad = w.set(condOf({ max: "1000", currency: "USD", period: { from: "the spring", zone: ZONE } }, { relation: null }));
  assert.equal(bad.undetermined.length, 1);
  assert.equal(amountOf(bad, "ENT-1").code, "MONEY_BAD_PERIOD", "money's own period refusal (money R29)");
});

test("R31 an approximate figure settles nothing; a rounded one or a range is read across its width, settled only when it lies wholly within or wholly outside a bound", async () => {
  const w = await measured();
  w.fact("ENT-1", "500", { precision: "approximate", as_read: "about $500" });
  w.fact("ENT-2", { low: "100", high: "200" }, { precision: "range", as_read: "$100 to $200" });
  w.fact("ENT-3", { low: "100", high: "300" }, { precision: "range", as_read: "$100 to $300" });
  w.fact("ENT-4", "4200000", { precision: "rounded", as_read: "$4.2 million" });
  const r = w.set(condOf({ min: "100", max: "250", currency: "USD" }));
  assert.match(whyOf(r, "ENT-1"), /approximate/);
  assert.equal(amountOf(r, "ENT-2").passes, true, "[100, 200] lies within [100, 250]");
  assert.deepEqual(amountOf(r, "ENT-2").total, { low: "100", high: "200", sign: "+", precision: "range", currency: "USD" });
  assert.match(whyOf(r, "ENT-3"), /across a bound/, "[100, 300] straddles 250");
  assert.ok(!all(r).some((x) => x.entity_id === "ENT-4"), "4.2 million lies wholly above 250: excluded");
  /* 4.2 million stands for 4,150,000 to 4,250,000: a max inside that width settles nothing */
  const near = w.set(condOf({ max: "4200000", currency: "USD" }, { entity: "ENT-4", relation: null }));
  assert.match(whyOf(near, "ENT-4"), /across a bound/);
  assert.equal(w.set(condOf({ max: "4250000", currency: "USD" }, { entity: "ENT-4", relation: null })).meeting, 1);
});

test("R31 a read moneyOf cuts at its bound makes the instance undetermined, never a total of the facts it did answer", async () => {
  const w = await measured();
  for (let n = 0; n <= AMOUNT_FACTS_MAX; n++) w.fact("ENT-1", "1");
  const r = w.set(condOf({ max: "1000000", currency: "USD" }, { relation: null }));
  assert.equal(r.undetermined.length, 1);
  assert.match(whyOf(r, "ENT-1"), new RegExp(`more than ${AMOUNT_FACTS_MAX} money facts`));
  assert.equal(amountOf(r, "ENT-1").total, null);
});

test("R31 R19 R5 the total is derived on read and never stored: the condition holds the filter only, a read writes nothing, and a new fact moves the answer; every reader's counts are the same, a fact the viewer may not see listed as null (D54: an administrator sees a hidden project's fact only when invited or joined)", async () => {
  const w = await measured();
  w.fact("ENT-1", "10");
  /* a hidden project alice, an administrator, is invited to (D54: neither invited nor joined, she would see it at
     existence only, and could not write a fact sourced in it) */
  const hidden = w.project("Sealed ledger", "carol");
  w.join(hidden, "alice", "invited");
  const sealed = w.fact("ENT-1", "15", {}, { bundle: hidden });
  w.join(w.P, "dave");
  const r = w.set(condOf({ max: "20", currency: "USD" }, { relation: null }));
  const oc = asMap(fmOf(w, w.P).objective_condition);
  assert.deepEqual(Object.keys(oc).filter((k) => k.startsWith("amount_")).sort(), ["amount_currency", "amount_max"]);
  assert.ok(!JSON.stringify(oc).includes("25"), "no total is written");
  const bob = computed(w.i.progress({ project: w.P, viewer: V("bob") }));
  const alice = computed(w.i.progress({ project: w.P, viewer: V("alice") }));
  /** @type {("matched" | "meeting" | "satisfied")[]} */
  const counts = ["matched", "meeting", "satisfied"];
  for (const k of counts) assert.equal(bob[k], alice[k], k);
  assert.equal(r.matched, 0, "10 and 15 total 25, above 20, for every reader");
  const snap = w.snapshot();
  w.i.progress({ project: w.P, viewer: V("bob") });
  assert.deepEqual(w.snapshot(), snap, "a read writes nothing");
  w.money.withdrawFact({ factId: sealed, reason: "a misreading", by: V("carol") });
  const after = w.set(condOf({ max: "20", currency: "USD" }, { relation: null }));
  assert.equal(after.meeting, 1, "the record moved, and the answer with it");
  /* a fact the viewer may not see is null beside the instance */
  const third = w.fact("ENT-1", "5", {}, { bundle: hidden });
  /** @param {string} who */
  const seen = (who) => amountOf(w.i.progress({ project: w.P, viewer: V(who) }), "ENT-1").facts;
  assert.equal(seen("alice").length, 2);
  assert.ok(seen("alice").includes(third));
  assert.deepEqual(seen("bob").filter((x) => x === null).length, 1);
  assert.ok(!seen("bob").includes(third));
  /* D54: the same administrator, neither invited nor joined, sees the hidden project's fact as null, as bob does; the
     counts are unchanged */
  w.st.sql.exec(`DELETE FROM project_participants WHERE project_id=? AND member_id='alice'`, hidden);
  assert.equal(seen("alice").filter((x) => x === null).length, 1, "an administrator not added may not see it");
  assert.equal(computed(w.i.progress({ project: w.P, viewer: V("alice") })).meeting, computed(w.i.progress({ project: w.P, viewer: V("bob") })).meeting);
  /* negative control: the project made discoverable, she sees it again (D54 is hidden projects only) */
  assert.equal(w.membership.projectVisibilitySet({ projectId: hidden, setting: "discoverable", by: "carol", viewer: V("carol") }).ok, true);
  assert.ok(seen("alice").includes(third), "a discoverable project: unchanged");
});

test("R2 R31 the amount filter's shape: at least one bound, each an exact decimal, min no higher than max, a currency, money's own kinds and phases and period fields; anything else is CONDITION_UNREADABLE and writes nothing; a set filter reads back unchanged, a raw promotion is held to it", async () => {
  const w = await measured();
  /** @param {unknown} amount */
  const set = (amount) => w.i.setCondition({ reason: "Measured by the money.", project: w.P, condition: condOf(amount), author: V("bob"), viewer: V("bob") });
  for (const bad of [null, "1000", [], { currency: "USD" }, { max: "10" }, { max: 10.5, currency: "USD" }, { max: "1e3", currency: "USD" },
                     { max: "$10", currency: "USD" }, { min: "5", max: "4", currency: "USD" }, { max: "1", currency: "" },
                     { max: "1", currency: "USD", kinds: ["wages"] }, { max: "1", currency: "USD", kinds: "payment" },
                     { max: "1", currency: "USD", phases: ["final"] }, { max: "1", currency: "USD", period: "FY2025" },
                     { max: "1", currency: "USD", period: { start: "2025" } }, { max: "1", currency: "USD", period: { from: 'a"b' } },
                     { max: "1", currency: "USD", total: "5" }]) {
    const r = set(bad);
    assert.equal(r.reason, "CONDITION_UNREADABLE", JSON.stringify(bad));
    if (r.ok) assert.fail(JSON.stringify(r));
    assert.ok(r.check && r.translation);
  }
  assert.equal(fmOf(w, w.P).objective_condition, undefined, "no refusal wrote anything");
  assert.equal(filterOf(amountShape({ max: 12, currency: "USD" })).max, "12", "a safe integer is exact");
  const full = { min: "-5.50", max: "1000000.00", currency: "USD", kinds: ["payment", "fee charged"], phases: ["actual"], period: PERIOD };
  const r = set(full);
  assert.equal(r.ok, true);
  if (!r.ok) assert.fail(JSON.stringify(r));
  const written = r.condition;
  assert.ok(written?.filter, JSON.stringify(r));
  assert.deepEqual(written.filter.amount, full);
  const readBack = computed(w.i.progress({ project: w.P, viewer: V("bob") })).condition.filter;
  assert.ok(readBack, "a filter is read back");
  assert.deepEqual(readBack.amount, full, "read back unchanged");
  /* an unchanged revision passes; a raw one writing an unreadable amount is refused at the write */
  assert.equal(w.revise(w.P, textOf(w, w.P).replace("current_state: forming", "current_state: forming"), V("bob")).ok, true);
  const raw = textOf(w, w.P).replace(/  amount_min: .*\n/, "").replace(/  amount_max: .*\n/, "");
  assert.equal(w.revise(w.P, raw, V("bob")).reason, "CONDITION_UNREADABLE");
  /* another filter key beside it keeps R4's reading: kept, the instance undetermined */
  w.fact("ENT-1", "10");
  const both = w.i.setCondition({ reason: "Measured by the money.", project: w.P, author: V("bob"), viewer: V("bob"),
    condition: condOf({ max: "20", currency: "USD" }, { relation: null, filter: { amount: { max: "20", currency: "USD" }, contract_value: "big" } }) });
  assert.equal(both.ok, true);
  const p = computed(w.i.progress({ project: w.P, viewer: V("bob") }));
  assert.equal(p.undetermined.length, 1);
  const [u] = p.undetermined;
  assert.ok(u?.amount, JSON.stringify(p.undetermined));
  assert.match(u.why, /cannot evaluate the filter 'contract_value'/);
  assert.equal(u.amount.passes, true, "the amount is still answered beside it");
});
