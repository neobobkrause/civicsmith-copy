/* The rule services (R7–R12), at the interface, over the real owners: standards, the active profile, civil-time,
   events, entities, lines, people, duties and calculations. Each answer is labelled (R6), recorded in the read log of
   the grant it was asked under, and writes nothing. They are built switched off (K1505 (14), K1603). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { answersWorld, V, R } from "./fixture.mjs";
import { RULE_SERVICE_NAMES, ANSWERS_CHECKS, answersOps } from "../../../src/answers/index.mjs";
import { combine } from "../../../../jurisdictions/index.mjs";
/** @import { RuleService } from "../../../src/answers/rules.mjs" */
/** @import { View } from "../../../../jurisdictions/types.mjs" */

/** A member read down a path as the test's own `a.b.c` reads it (the answer states these members unknown): a step from
 *  null or undefined throws as that read would. @param {unknown} v @param {...(string | number)} path @returns {unknown} */
function dig(v, ...path) {
  let at = v;
  for (const k of path) {
    if (at === null || at === undefined) throw new TypeError(`Cannot read properties of ${at} (reading '${k}')`);
    at = typeof at === "object" ? /** @type {{readonly [k: string]: unknown}} a record or a list, read by member */ (at)[k] : undefined;
  }
  return at;
}
/** A value the test reads as a string; any other fails the test here. @param {unknown} v @returns {string} */
function str(v) {
  if (typeof v !== "string") throw new TypeError(`not a string: ${JSON.stringify(v)}`);
  return v;
}
/** A value the test asks `in` of; any other than a record fails the test here, as `in` would. @param {unknown} v @returns {object} */
function rec(v) {
  if (typeof v !== "object" || v === null) throw new TypeError(`Cannot use 'in' operator to search in ${v}`);
  return v;
}
/** An arm of the ops map, by name; one the map lacks fails the call here, as calling it would.
 *  @param {{[op: string]: () => unknown}} ops @param {string} name */
const arm = (ops, name) => { const f = ops[name]; if (!f) throw new TypeError(`ops.${name} is not a function`); return f; };

const BOB = V("bob");
const T = { statement: "I attended the swearing-in" };
/** @param {unknown} r */
const keys = (r) => { if (r === null || r === undefined) throw new TypeError(`Cannot convert ${r} to object`); return Object.keys(r).sort(); };

test("R7 ruleAnswer answers {ok, service, value, basis, grade, status, label, as_of} or {ok, not_held: {level, reason, act}}; recorded in the grant's read log; non-mutating; never throws", async () => {
  const w = answersWorld();
  const id = w.standard({ from: "2020-01-01", to: null });
  const before = w.snapshot();
  const r = await w.a.ruleAnswer({ service: "standard", args: { id }, viewer: BOB, at: "2026-05-01T00:00:00Z" });
  for (const k of ["ok", "service", "value", "basis", "grade", "status", "label", "as_of"]) assert.ok(k in r, k);
  assert.equal(dig(r, "as_of"), "2026-05-01T00:00:00Z");
  const none = await w.a.ruleAnswer({ service: "standard", args: { id: "STD-2026-0999-none" }, viewer: BOB });
  assert.deepEqual(keys(none), ["not_held", "ok", "service"]);
  assert.deepEqual(keys(dig(none, "not_held")), ["act", "level", "reason"]);
  assert.equal(dig(none, "not_held", "level"), "document"); assert.equal(dig(none, "not_held", "act"), "standardpropose");
  const unknown = await w.a.ruleAnswer({ service: "astrology", args: {}, viewer: BOB });
  assert.equal(dig(unknown, "code"), "RULE_SERVICE_UNKNOWN"); assert.equal(dig(unknown, "check"), ANSWERS_CHECKS.RULE_SERVICE_UNKNOWN.check);
  assert.equal(dig(await w.a.ruleAnswer({ service: "toString", viewer: BOB }), "code"), "RULE_SERVICE_UNKNOWN");
  /* now when `at` is absent */
  assert.equal(dig(await w.a.ruleAnswer({ service: "standard", args: { id }, viewer: BOB }), "as_of"), w.clock.now);
  /* a service that throws answers not_held with its reason */
  w.a.registerRuleService("thrower", () => { throw new Error("the register is down"); });
  const t = await w.a.ruleAnswer({ service: "thrower", args: {}, viewer: BOB });
  assert.equal(t.ok, true); assert.match(str(dig(t, "not_held", "reason")), /the register is down/);
  assert.deepEqual(w.snapshot(), before, "a rule answer writes nothing");
  /* recorded in the read log of the grant it was asked under, under a rule_id */
  const g = await w.a.ruleAnswer({ service: "standard", args: { id }, viewer: BOB, grant: "g1" });
  assert.match(str(dig(g, "rule_id")), /^rule:\d+$/);
  assert.deepEqual(w.a.readLog("g1").rule(dig(g, "rule_id")), g);
  assert.equal(w.a.readLog("g2").rule(dig(g, "rule_id")), null);
});

test("R7 the rule services are built switched off (K1505 (14)): while off every service refuses RULE_SERVICES_OFF; only an administrator switches them", async () => {
  const w = answersWorld({ rules: false });
  const off = await w.a.ruleAnswer({ service: "profiles", args: { section: "time_zone" }, viewer: BOB });
  assert.equal(dig(off, "code"), "RULE_SERVICES_OFF"); assert.equal(dig(off, "translation"), ANSWERS_CHECKS.RULE_SERVICES_OFF.translation);
  assert.equal(dig(w.a.ruleServicesSwitch({ on: true, by: BOB }), "reason"), "NOT_AN_ADMIN");
  assert.equal(w.a.ruleServicesSwitch({ on: true, by: V("alice") }).ok, true);
  assert.equal((await w.a.ruleAnswer({ service: "profiles", args: { section: "time_zone" }, viewer: BOB })).ok, true);
});

test("R8 law: a held standard with its captured text, version and portion (legal_information, its limits); in force at a date; a profile fact with citation and status, a venue's standard of proof included; an unsourced rule is not held", async () => {
  const w = answersWorld();
  const id = w.standard({ from: "2020-01-01", to: "2025-12-31" });
  const s = await w.a.ruleAnswer({ service: "standard", args: { id }, viewer: BOB });
  assert.equal(dig(s, "label"), "legal_information");
  assert.equal(dig(s, "value", "id"), id); assert.ok(dig(s, "value", "texts", "length") && dig(s, "value", "texts", 0, "text"));
  assert.ok("version" in rec(dig(s, "value")) && "portion" in rec(dig(s, "value")));
  assert.equal(dig(s, "limits", "reading_of"), "held_text"); assert.equal(dig(s, "quote_only"), false);
  const inF = await w.a.ruleAnswer({ service: "standardinforce", args: { standard: id, date: "2024-06-01" }, viewer: BOB });
  assert.equal(dig(inF, "value", "state"), "in_force"); assert.equal(dig(inF, "label"), "computed_fact");
  const out = await w.a.ruleAnswer({ service: "standardinforce", args: { standard: id, date: "2026-06-01" }, viewer: BOB });
  assert.equal(dig(out, "value", "state"), "not_in_force"); assert.ok(dig(out, "value", "why"));
  const dl = await w.a.ruleAnswer({ service: "profiles", args: { section: "deadlines", key: "records_answer" }, viewer: BOB });
  assert.equal(dig(dl, "label"), "procedural_fact"); assert.equal(dig(dl, "value", "citation"), "Test Stat. § 1.140"); assert.equal(dig(dl, "status"), "researched");
  assert.ok("horizon" in rec(dig(dl, "value")));
  const proof = await w.a.ruleAnswer({ service: "profiles", args: { section: "action_kinds", key: "commitment_claim" }, viewer: BOB });
  assert.match(str(dig(proof, "value", "standard_of_proof", "standard")), /Rule 9\.02/);
  assert.equal(dig(await w.a.ruleAnswer({ service: "profiles", args: { section: "deadlines", key: "nothing" }, viewer: BOB }), "not_held", "level"), "meaning");
  /* K1445: a rule without a primary source, or UNMEASURED, is not held */
  const view = combine(["test-port-ellery"]).view;
  if (!view || !view.deadlines) throw new TypeError("Cannot read properties of undefined (reading 'deadlines')");
  const [first, second] = view.deadlines;
  if (!first || !second) throw new TypeError("Cannot read properties of undefined (reading 'rule')");
  /* the profile is malformed on purpose: a rule whose citation is present and undefined, which View's optional citation
     does not state under exactOptionalPropertyTypes; the cast lets the test hand answers that profile */
  const bare = /** @type {View} */ ({ ...view, deadlines: [{ ...first, citation: undefined }, { ...second, basis: "UNMEASURED" }],
                 counterparties: [{ role: "clerk", body: "the town", level: "city", elected: false, basis: "UNMEASURED" }] });
  const u = answersWorld({ deps: { combine: () => ({ ok: true, view: bare }) } });
  for (const args of [{ section: "deadlines", key: first.rule }, { section: "deadlines", key: second.rule },
                      { section: "counterparties", key: "clerk" }]) {
    const r = await u.a.ruleAnswer({ service: "profiles", args, viewer: BOB });
    assert.match(str(dig(r, "not_held", "reason")), /primary source/, JSON.stringify(args));
  }
  assert.match(str(dig(await u.a.ruleAnswer({ service: "deadlinecompute", args: { rule: first.rule, start: "2026-03-02" }, viewer: BOB }),
    "not_held", "reason")), /primary source/);
});

test("R9 time: a due date from the profile rule over the start event's date, by civil-time; an uncertain date answers both candidates, the group's own deadline the earliest and a body overdue only after the latest", async () => {
  const w = answersWorld();
  const ev = w.event("meeting", "2026-03-02");
  const d = await w.a.ruleAnswer({ service: "deadlinecompute", args: { rule: "records_answer", start: ev.eventId }, viewer: BOB });
  assert.equal(dig(d, "label"), "computed_fact");
  assert.equal(dig(d, "value", "citation"), "Test Stat. § 1.140");
  assert.ok(dig(d, "value", "due") && dig(d, "value", "due", "value"), JSON.stringify(dig(d, "value")));
  assert.equal(dig(d, "value", "due", "zone"), "America/Halifax");
  assert.ok(dig(d, "value", "trace"));
  /* a month period landing on a day the target month lacks (K1504 (4)) */
  const u = await w.a.ruleAnswer({ service: "deadlinecompute", viewer: BOB,
    args: { rule: "appeal_window", start: { value: "2025-12-31", precision: "day", zone: "America/Halifax" } } });
  const c = dig(u, "value", "due", "candidates");
  assert.equal(dig(c, "length"), 2);
  assert.deepEqual(dig(u, "value", "group_deadline"), dig(c, 0)); assert.deepEqual(dig(u, "value", "body_overdue_after"), dig(c, 1));
  /* a start event with no date: undetermined with why, never a default */
  assert.equal(dig(await w.a.ruleAnswer({ service: "deadlinecompute", args: { rule: "records_answer", start: "EVT-2026-zzzzzzzzzzzzzzzz" }, viewer: BOB }), "not_held", "level"), "meaning");
  /* derived on each ask, never stored */
  const before = w.snapshot();
  await w.a.ruleAnswer({ service: "deadlinecompute", args: { rule: "records_answer", start: ev.eventId }, viewer: BOB });
  assert.deepEqual(w.snapshot(), before);
});

test("R10 organisations and people answer as their owners answer, with grade and basis; a holder is never inferred from a line its owner does not hold", async () => {
  const w = answersWorld();
  const office = w.entity("The Town Clerk", "office");
  const pat = w.person("Pat Example");
  const e = await w.a.ruleAnswer({ service: "entities", args: { id: office }, viewer: BOB });
  /* the third read is reached only where `entity` is held (the first throws otherwise), so it reads `entity.id` as `?.` would there */
  assert.equal(dig(e, "value", "entity", "entity_id") ?? dig(e, "value", "entity_id") ?? dig(e, "value", "entity", "id"), office, JSON.stringify(dig(e, "value")).slice(0, 200));
  assert.equal(dig(await w.a.ruleAnswer({ service: "entities", args: { alias: "The Town Clerk" }, viewer: BOB }), "value", "count"), 1);
  assert.ok(dig(await w.a.ruleAnswer({ service: "entities", args: { id: "ENT-2026-9999" }, viewer: BOB }), "not_held"));
  /* no line held: undetermined as lines answers it, never a holder by default */
  const none = await w.a.ruleAnswer({ service: "holderAt", args: { office, at: "2024-06-01" }, viewer: BOB });
  assert.equal(dig(none, "value", "holder") ?? null, null); assert.equal(dig(none, "status"), "undetermined");
  const l = w.lines.recordLine({ kind: "holds", from: pat, to: office, capacity: "elected",
                                 valid: { from: "2020-01-01", to: "2024-12-31" }, basis: T, by: BOB });
  assert.equal(dig(l, "ok"), true, JSON.stringify(l));
  const h = await w.a.ruleAnswer({ service: "holderAt", args: { office, at: "2024-06-01" }, viewer: BOB });
  assert.equal(dig(h, "value", "holder"), pat); assert.equal(dig(h, "grade"), "D"); assert.equal(dig(h, "basis", "statement"), T.statement); assert.equal(dig(h, "label"), "computed_fact");
  const ln = await w.a.ruleAnswer({ service: "lines", args: { entity: office }, viewer: BOB });
  assert.equal(dig(ln, "value", "lines", "length"), 1);
  const career = await w.a.ruleAnswer({ service: "careerOf", args: { entity: pat }, viewer: BOB });
  assert.equal(career.ok, true); assert.ok(JSON.stringify(dig(career, "value")).includes(office));
  const duty = w.duty({ obligor: office });
  const ds = await w.a.ruleAnswer({ service: "duties", args: { entity: office }, viewer: BOB });
  assert.ok(JSON.stringify(dig(ds, "value")).includes(duty.dutyId));
  const occ = await w.a.ruleAnswer({ service: "occurrences", args: { duty: duty.dutyId, asOf: "2026-06-01T00:00:00Z" }, viewer: BOB });
  assert.equal(dig(occ, "value", "occurrences", 0, "key"), duty.key);
});

test("R11 figures: evaluate runs a recipe through calculations without persisting it, its result with its denominator, computed_fact; a compare is never worded as a breach", async () => {
  const w = answersWorld();
  const before = w.snapshot();
  const ratio = await w.a.ruleAnswer({ service: "evaluate", viewer: BOB, args: {
    inputs: [{ name: "a", value: "300" }, { name: "b", value: "1,200" }],
    recipe: R([{ op: "ratio", numerator: "a", denominator: "b", as: "r" }], "r", [{ name: "a", kind: "figure" }, { name: "b", kind: "figure" }]) } });
  assert.equal(dig(ratio, "label"), "computed_fact");
  assert.equal(dig(ratio, "value", "results", "output", "denominator", "value"), "1200", JSON.stringify(dig(ratio, "value")).slice(0, 300));
  const cmp = await w.a.ruleAnswer({ service: "evaluate", viewer: BOB, args: {
    inputs: [{ name: "a", value: "300" }, { name: "b", value: "250" }],
    recipe: R([{ op: "compare", a: "a", b: "b", as: "c" }], "c", [{ name: "a", kind: "figure" }, { name: "b", kind: "figure" }]) } });
  assert.equal(dig(cmp, "value", "results", "output", "relation"), "higher");
  assert.doesNotMatch(JSON.stringify(cmp), /breach|violation/i);
  assert.deepEqual(w.snapshot(), before, "nothing persisted");
});

test("R12 registerRuleService takes a later module's service once per name; a name held or built in is refused RULE_SERVICE_EXISTS and the first stays; it answers through R7", async () => {
  const w = answersWorld();
  /** @type {RuleService} */
  const fn = ({ parcel }) => ({ value: { parcel, zoned: "residential" }, basis: "the zoning map", grade: "B", status: "held", label: "procedural_fact" });
  assert.deepEqual(w.a.registerRuleService("zoning", fn), { ok: true, service: "zoning" });
  const again = w.a.registerRuleService("zoning", () => ({ value: "other" }));
  assert.equal(dig(again, "code"), "RULE_SERVICE_EXISTS"); assert.equal(dig(again, "check"), ANSWERS_CHECKS.RULE_SERVICE_EXISTS.check);
  for (const name of RULE_SERVICE_NAMES) assert.equal(dig(w.a.registerRuleService(name, fn), "code"), "RULE_SERVICE_EXISTS", name);
  assert.equal(dig(w.a.registerRuleService("bad", "not a function"), "reason"), "LISTENER_MALFORMED");
  const r = await w.a.ruleAnswer({ service: "zoning", args: { parcel: "P-1" }, viewer: BOB, grant: "g" });
  assert.deepEqual(dig(r, "value"), { parcel: "P-1", zoned: "residential" });
  assert.equal(dig(r, "label"), "procedural_fact");
  assert.ok(w.a.readLog("g").rule(dig(r, "rule_id")));
  assert.deepEqual(RULE_SERVICE_NAMES, ["standard", "standardinforce", "profiles", "deadlinecompute", "entities", "lines", "holderAt",
                                        "careerOf", "duties", "occurrences", "evaluate"]);
});

test("R7 ruleservicesstate answers {ok: true, on} to any signed-in member: off on a fresh record (K1505 (14)), on after the administrator's switch, off again when switched off; writes nothing", () => {
  const w = answersWorld({ rules: false });
  const url = (/** @type {string} */ viewer) => new URL(`https://plane.test/?${new URLSearchParams({ viewer })}`);
  const before = w.snapshot();
  assert.deepEqual(arm(answersOps(w.a, url(BOB), {}), "ruleservicesstate")(), { ok: true, on: false });
  assert.deepEqual(arm(answersOps(w.a, url(V("alice")), {}), "ruleservicesstate")(), { ok: true, on: false });
  assert.deepEqual(w.snapshot(), before, "the state read writes nothing");
  /* a member's switch is refused and the state stays off; the administrator's turns it on */
  assert.equal(dig(arm(answersOps(w.a, url(BOB), { on: true }), "ruleservicesswitch")(), "reason"), "NOT_AN_ADMIN");
  assert.deepEqual(arm(answersOps(w.a, url(BOB), {}), "ruleservicesstate")(), { ok: true, on: false });
  assert.equal(dig(arm(answersOps(w.a, url(V("alice")), { on: true }), "ruleservicesswitch")(), "ok"), true);
  assert.deepEqual(arm(answersOps(w.a, url(BOB), {}), "ruleservicesstate")(), { ok: true, on: true });
  assert.equal(dig(arm(answersOps(w.a, url(V("alice")), { on: false }), "ruleservicesswitch")(), "ok"), true);
  assert.deepEqual(arm(answersOps(w.a, url(BOB), {}), "ruleservicesstate")(), { ok: true, on: false });
});
