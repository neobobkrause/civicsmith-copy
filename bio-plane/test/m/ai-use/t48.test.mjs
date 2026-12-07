/* ai-use T48 (T48-29): R14, an account's use over thirty days and per period against each limit, summed and naming no
   member (N1026; DEC-215 (1); K3138, K1450, K3198), and the re-point to `ai-accounts` (N996 §5): R6's keep-away read
   failing closed with `KEPT_AWAY_UNREADABLE` (ai-accounts R34). At the interface, each with a negative control (K874). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { standard } from "./fixture.mjs";
import { AiUse, aiUseOps } from "../../../src/ai-use/index.mjs";
import { KEPT_AWAY_UNREADABLE } from "../../../src/ai-accounts/index.mjs";
/** @import { AiAccounts } from "../../../src/ai-accounts/index.mjs" */

/** @import { World } from "./fixture.mjs" */
/** @import { Barred, UseRefusal, UseOverTime, ExploreGate, PeriodUse, UseSums } from "../../../src/ai-use/index.mjs" */
/** @typedef {{day: string, calls: number, dollars: number}} DayUse one day of R14's thirty */

const AT = "2026-10-20T12:00:00Z";
/** @param {World} w @param {string} owner @param {string | null} [viewer] @param {string} [at] */
const over = (w, owner, viewer = "ann", at = AT) => w.u.accountUseOverTime({ owner, viewer, at });
/** @param {number} a @param {number} b */
const near = (a, b) => Math.abs(a - b) < 1e-9;
/* an answer the test reads as done, or as refused; a value the test reads as there */
/** @template {{ok: true}} T @param {Barred | T} r @returns {T} */
const answered = (r) => { assert.equal(r.ok, true); return r; };
/** @param {Barred | {ok: true}} r @returns {Barred} */
const barred = (r) => { assert.equal(r.ok, false); return r; };
/** @param {UseRefusal | null} r @returns {UseRefusal} */
const refusal = (r) => { assert.ok(r); return r; };
/** @param {ExploreGate | {ok: false} | null} r @returns {ExploreGate} */
const gate = (r) => { assert.ok(r); assert.equal(r.ok, true); return r; };
/** @template T @param {T | undefined} x @returns {T} */
const there = (x) => { assert.ok(x !== undefined); return x; };
/* R14's days and periods of an answer read as done (a refusal has neither; `unreadable` answers them null) */
/** @param {UseOverTime | Barred} r @returns {DayUse[]} */
const daysOf = (r) => { const a = answered(r); assert.ok(a.days); return a.days; };
/** @param {UseOverTime | Barred} r @returns {PeriodUse[]} */
const periodsOf = (r) => { const a = answered(r); assert.ok(a.periods); return a.periods; };

/* ===== R14: days ===== */

test("R14 two members' uses on three days are answered as day totals of calls and dollars, naming neither member", async () => {
  const w = await standard();
  w.count("project:P", "ann", "ask", { calls: 1, cost: 0.1, at: "2026-10-18T09:00:00Z" });
  w.count("project:P", "bob", "run", { calls: 2, cost: 0.25, at: "2026-10-18T15:00:00Z" });
  w.count("project:P", "bob", "ask", { calls: 3, cost: 0.5, at: "2026-10-19T10:00:00Z" });
  w.count("project:P", "ann", "draft", { calls: 4, cost: 1, at: "2026-10-20T08:00:00Z" });
  w.count("project:P", "bob", "draft", { calls: 1, cost: null, at: "2026-10-20T09:00:00Z" });
  w.count("group", "bob", "ask", { calls: 9, cost: 9, at: "2026-10-19T10:00:00Z" });
  const r = over(w, "project:P");
  assert.equal(r.ok, true);
  const last3 = daysOf(r).slice(-3);
  assert.deepEqual(last3.map((/** @type {DayUse} */ d) => [d.day, d.calls]), [["2026-10-18", 3], ["2026-10-19", 3], ["2026-10-20", 5]]);
  assert.ok(near(there(last3[0]).dollars, 0.35) && near(there(last3[1]).dollars, 0.5) && near(there(last3[2]).dollars, 1), JSON.stringify(last3));
  assert.doesNotMatch(JSON.stringify(r), /ann|bob|member/, "names no member");
  /* negative control: the group's use is the group account's, not the project's */
  assert.equal(there(daysOf(over(w, "group", "admin")).find((/** @type {DayUse} */ d) => d.day === "2026-10-19")).calls, 9);
});

test("R14 days are the thirty local days ending with the day of at, oldest first; a day with no use is answered with zeros; a use outside them is not answered", async () => {
  const w = await standard({ zone: "America/Los_Angeles" });
  w.count("member:ann", "ann", "ask", { calls: 2, cost: 0.2, at: "2026-10-21T03:00:00Z" });
  w.count("member:ann", "ann", "ask", { calls: 7, cost: 0.7, at: "2026-09-20T12:00:00Z" });
  w.count("member:ann", "ann", "ask", { calls: 8, cost: 0.8, at: "2026-10-22T12:00:00Z" });
  const r = over(w, "member:ann", "ann", "2026-10-21T06:00:00Z");
  const days = daysOf(r);
  assert.equal(days.length, 30);
  assert.equal(there(days[0]).day, "2026-09-21");
  assert.equal(there(days[29]).day, "2026-10-20", "the day of at in Los Angeles");
  for (let i = 1; i < 30; i++) assert.ok(there(days[i - 1]).day < there(days[i]).day, "oldest first, each day once");
  assert.deepEqual(days[29], { day: "2026-10-20", calls: 2, dollars: 0.2 }, "03:00Z is the 20th in Los Angeles");
  assert.deepEqual(days[10], { day: "2026-10-01", calls: 0, dollars: 0 }, "a day with no use: zeros");
  assert.equal(days.reduce((/** @type {number} */ s, /** @type {DayUse} */ d) => s + d.calls, 0), 2, "the 20th of September and the 22nd of October lie outside");
  /* the thirty days cross a clock change (1 November in Los Angeles) without skipping or repeating one */
  const dst = daysOf(over(w, "member:ann", "ann", "2026-11-15T12:00:00Z")).map((/** @type {DayUse} */ d) => d.day);
  assert.deepEqual([dst[0], dst[29], new Set(dst).size], ["2026-10-17", "2026-11-15", 30]);
});

test("R14 the days of a month sum to that month's total as R4's aiUsage answers it, in calls and dollars", async () => {
  const w = await standard();
  /** @type {[string, string, number, number | null, string][]} member, use, calls, cost, day */
  const uses = [["ann", "ask", 1, 0.13, "2026-10-01"], ["bob", "run", 2, 0.27, "2026-10-05"], ["bob", "ask", 3, 1.11, "2026-10-12"],
    ["ann", "draft", 4, 0.05, "2026-10-20"], ["bob", "explore", 1, null, "2026-10-20"], ["ann", "ask", 5, 0.4, "2026-09-25"]];
  for (const [member, use, calls, cost, day] of uses) w.count("project:P", member, use, { calls, cost, at: `${day}T12:00:00Z` });
  const days = daysOf(over(w, "project:P")).filter((/** @type {DayUse} */ d) => d.day.startsWith("2026-10"));
  const month = answered(w.u.aiUsage({ owner: "project:P", viewer: "ann", month: "2026-10", at: AT }));
  /** @template T @param {T[]} xs @param {(x: T) => number} f @returns {number} */
  const sum = (xs, f) => xs.reduce((/** @type {number} */ s, /** @type {T} */ x) => s + f(x), 0);
  assert.equal(sum(days, (/** @type {DayUse} */ d) => d.calls), sum(month.uses, (/** @type {UseSums} */ u) => u.calls));
  assert.ok(near(sum(days, (/** @type {DayUse} */ d) => d.dollars), sum(month.uses, (/** @type {UseSums} */ u) => there(u.total_cost_usd))));
  assert.equal(sum(days, (/** @type {DayUse} */ d) => d.calls), 11, "September's use is September's");
});

/* ===== R14: periods ===== */

test("R14 a day limit and a month limit are each answered with the use counted against it in its current period up to at, and the limit in its unit", async () => {
  const w = await standard();
  w.u.aiLimitSet({ owner: "project:P", scope: "ask", unit: "calls", period: "day", amount: 10, by: "ann" });
  w.u.aiLimitSet({ owner: "project:P", scope: "overall", unit: "usd", period: "month", amount: 5, by: "ann" });
  w.count("project:P", "ann", "ask", { calls: 2, cost: 0.5, at: "2026-10-20T08:00:00Z" });
  w.count("project:P", "bob", "ask", { calls: 3, cost: 0.25, at: "2026-10-20T09:00:00Z" });
  w.count("project:P", "bob", "ask", { calls: 4, cost: 1, at: "2026-10-19T09:00:00Z" });
  w.count("project:P", "bob", "run", { calls: 1, cost: 2, at: "2026-10-02T09:00:00Z" });
  w.count("project:P", "bob", "run", { calls: 1, cost: 3, at: "2026-10-21T09:00:00Z" });
  /** @param {PeriodUse} p @returns {[string, PeriodUse]} */
  const keyed = (p) => [`${p.scope}/${p.period}`, p];
  const by = Object.fromEntries(periodsOf(over(w, "project:P")).map(keyed));
  assert.deepEqual(by["ask/day"], { scope: "ask", unit: "calls", period: "day", period_start: "2026-10-20", used: 5, limit: 10 });
  assert.deepEqual(by["overall/month"], { scope: "overall", unit: "usd", period: "month", period_start: "2026-10-01", used: 3.75, limit: 5 },
    "the month up to the 20th, the 21st's use not yet counted");
  assert.equal(Object.keys(by).length, 2);
});

test("R14 a per_member limit's used is the most any one member used, naming none; an overall limit counts the uses that are not exclusive, as R3 judges them", async () => {
  const w = await standard();
  w.u.aiLimitSet({ owner: "group", scope: "per_member", unit: "calls", period: "day", amount: 6, by: "admin" });
  w.u.aiLimitSet({ owner: "group", scope: "overall", unit: "calls", period: "day", amount: 20, by: "admin" });
  w.u.aiLimitSet({ owner: "group", scope: "run", unit: "calls", period: "day", amount: 9, inclusive: false, by: "admin" });
  w.count("group", "ann", "ask", { calls: 2, at: AT });
  w.count("group", "bob", "ask", { calls: 4, at: AT });
  w.count("group", "bob", "run", { calls: 5, at: AT });
  const r = over(w, "group", "second");
  /** @param {PeriodUse} p @returns {[string, number]} */
  const used = (p) => [p.scope, p.used];
  const by = Object.fromEntries(periodsOf(r).map(used));
  assert.deepEqual(by, { per_member: 9, overall: 6, run: 5 });
  assert.doesNotMatch(JSON.stringify(r), /ann|bob/);
  /* control: what useCheck judges agrees: bob has reached his per-member share, ann has not */
  assert.equal(refusal(w.u.useCheck({ owner: "group", member: "bob", use: "ask", at: AT })).scope, "per_member");
  assert.equal(w.u.useCheck({ owner: "group", member: "ann", use: "ask", at: AT }), null);
});

test("R14 with no limit set, periods is one entry for the month with limit null, its use the month's dollars to the day of at; a limit set replaces it (control)", async () => {
  const w = await standard();
  w.count("member:ann", "ann", "ask", { calls: 2, cost: 0.4, at: "2026-10-03T12:00:00Z" });
  w.count("member:ann", "ann", "ask", { calls: 1, cost: 0.35, at: "2026-10-20T12:00:00Z" });
  w.count("member:ann", "ann", "ask", { calls: 1, cost: 0.6, at: "2026-09-30T12:00:00Z" });
  const [only, ...rest] = periodsOf(over(w, "member:ann"));
  assert.deepEqual(rest, []);
  assert.ok(only);
  assert.deepEqual({ ...only, used: Math.round(only.used * 100) / 100 },
    { scope: "overall", unit: "usd", period: "month", period_start: "2026-10-01", used: 0.75, limit: null });
  w.u.aiLimitSet({ owner: "member:ann", scope: "overall", unit: "calls", period: "month", amount: 50, by: "ann" });
  assert.deepEqual(periodsOf(over(w, "member:ann")).map((/** @type {PeriodUse} */ p) => [p.unit, p.used, p.limit]), [["calls", 3, 50]]);
});

/* ===== R14: who reads it ===== */

test("R14 anyone but the account's owners is refused as R12 refuses them (ai-accounts R15's refusals), writing nothing; each owner reads it (control)", async () => {
  const w = await standard();
  w.count("project:P", "bob", "ask", { at: AT });
  const before = w.snapshot();
  /** @type {[string, string | null][]} owner, viewer */
  const strangers = [["member:ann", "bob"], ["member:ann", "admin"], ["project:P", "bob"], ["project:P", "cy"],
                     ["project:P", "admin"], ["group", "ann"], ["group", null], ["group", "machine:agent"]];
  for (const [owner, viewer] of strangers) {
    const r = over(w, owner, viewer);
    const r12 = w.u.aiLimits({ owner, viewer });
    const own = w.a.accountUses({ owner, viewer });
    assert.equal(r.ok, false, `${owner} ${viewer}`);
    assert.equal(r12.ok, false, `${owner} ${viewer}: as R12`);
    assert.deepEqual([r.code, r.check], [r12.code, r12.check], `${owner} ${viewer}: as R12`);
    assert.equal(own.ok, false, `${owner} ${viewer}: as ai-accounts R15`);
    assert.deepEqual([r.code, r.check], [own.code, own.check], `${owner} ${viewer}: as ai-accounts R15`);
    assert.equal("days" in r ? r.days : undefined, undefined);
  }
  assert.equal(barred(over(w, "nobody", "ann")).code, "AI_LIMIT_INVALID", "an owner not spelled as the Terms spell it");
  assert.equal(w.snapshot(), before);
  /** @type {[string, string][]} owner, viewer */
  const owners = [["member:ann", "ann"], ["project:P", "ann"], ["group", "admin"], ["group", "second"]];
  for (const [owner, viewer] of owners)
    assert.equal(over(w, owner, viewer).ok, true, `${owner} ${viewer}`);
});

test("R14 the op aiuseovertime answers the account named, its viewer the control plane's stamp, never the body's", async () => {
  const w = await standard();
  w.count("project:P", "bob", "ask");
  /** @param {string} q @param {unknown} [body] */
  const ops = (q, body = null) => aiUseOps(w.u, new URL(`http://x/?${q}`), body);
  const r = answered(ops("owner=project:P&viewer=ann").aiuseovertime());
  assert.deepEqual([r.ok, r.owner, daysOf(r).length], [true, "project:P", 30]);
  assert.equal(ops("owner=project:P&viewer=bob", { viewer: "ann" }).aiuseovertime().ok, false, "the body's viewer is not believed");
  const viaBody = ops("viewer=ann", { owner: "project:P" }).aiuseovertime();
  assert.equal("owner" in viaBody ? viaBody.owner : undefined, "project:P");
});

/* ===== R14: unreadable ===== */

test("R14 it writes nothing and never throws; control: the counter made unreadable answers unreadable: true, never zeros", async () => {
  const w = await standard();
  w.u.aiLimitSet({ owner: "member:ann", scope: "overall", unit: "calls", period: "day", amount: 5, by: "ann" });
  w.count("member:ann", "ann", "ask", { at: AT });
  const before = w.snapshot();
  for (const a of [{}, { owner: "member:ann" }, { owner: "member:ann", viewer: "ann", at: "not a time" }, { owner: 3, viewer: "ann" }])
    assert.doesNotThrow(() => w.u.accountUseOverTime(a), JSON.stringify(a));
  assert.equal(w.snapshot(), before);
  assert.equal(daysOf(over(w, "member:ann")).some((/** @type {DayUse} */ d) => d.calls > 0), true, "readable: the use is answered");
  w.db.exec(`ALTER TABLE ai_usage RENAME TO ai_usage_away`);
  const r = answered(over(w, "member:ann"));
  assert.deepEqual([r.ok, r.unreadable, r.days, r.periods], [true, true, null, null]);
  w.db.exec(`ALTER TABLE ai_usage_away RENAME TO ai_usage`);
  const readable = over(w, "member:ann");
  assert.equal("unreadable" in readable ? readable.unreadable : undefined, undefined);
});

/* ===== R6: the keep-away read through ai-accounts, failing closed ===== */

test("R6 (T48) the keep-away is read from ai-accounts: when its aiKeptAway or projectsKeptAway throws, exploreAllowed answers KEPT_AWAY_UNREADABLE as given, never passing; read as usual, it passes (control)", async () => {
  const w = await standard();
  w.bundle("INQ-1", "inquiry");
  w.cite("P", "INQ-1");
  w.a.accountUsesSet({ owner: "group", switch: "explore", on: "yes", by: "admin" });
  w.a.accountUsesSet({ owner: "project:P", switch: "explore", on: "yes", by: "ann" });
  /** @param {string | null} broken the ai-accounts method made to throw, or none */
  const make = (broken) => new AiUse(w.ctx, { record: w.rc, membership: w.m, zone: "UTC",
    connections: { citesInto: (/** @type {string} */ id) => ({ confirmed: id === "INQ-1" ? ["P"] : [], severed: [] }) },
    accounts: new Proxy(w.a, { get(/** @type {AiAccounts} */ t, /** @type {string | symbol} */ name) {
      /** @type {unknown} the member as the target answers it, whatever its name */
      const v = Reflect.get(t, name);
      if (name === broken) return () => { throw new Error("down"); };
      return typeof v === "function" ? v.bind(t) : v;
    } }) });
  /** @type {[string, string][]} the method broken, the owner asked for */
  const breaks = [["aiKeptAway", "group"], ["aiKeptAway", "project:P"], ["projectsKeptAway", "group"]];
  for (const [broken, owner] of breaks) {
    const r = make(broken).exploreAllowed({ owner, question: "INQ-1", at: AT });
    assert.deepEqual(r, KEPT_AWAY_UNREADABLE, `${broken} ${owner}`);
    assert.equal(r.code, "AI_KEPT_AWAY");
  }
  for (const owner of ["group", "project:P"])
    assert.equal(gate(make(null).exploreAllowed({ owner, question: "INQ-1", at: AT })).ask, false, `control: ${owner}`);
});
