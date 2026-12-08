/* action-clocks' lateness index over the group's own clocks (R15; D234, K1471; T45: the entries `owed_by: group`, with
   dependencies and windows) at its interface: `lateness`, its op. Instance clock 2026-09-28T12:00Z, the test profile's
   zone America/Halifax (UTC−3). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, ALICE, CP, actionMd, determinations } from "./fixture.mjs";
import * as clocks from "../../../src/action-clocks/index.mjs";
import { localize, word } from "../../../src/setup-words/index.mjs";

const M = V("alice");
const A = "ACTN-2026-0001-a", B = "ACTN-2026-0002-b", C = "ACTN-2026-0003-c", D = "ACTN-2026-0004-d";
/* One clock entry of a basis kind, with its own keys. */
const E = /** @param {string} date @param {string} status @param {string | null} kind @param {string[]} [extra] */ (date, status, kind, extra = []) => [`  - text: "t"`, '    description: "d"', `    date: ${date}`, '    basis: "the group\'s plan"',
  `    status: ${status}`, ...(kind ? [`    basis_kind: ${kind}`] : []), ...extra];
const rests = /** @param {string} t */ (t) => ["action_basis:", `  - target: ${t}`, "    kind: rests_on"];
/** An entry of `lateness`'s answer, as read here. @typedef {{action: string, ord: number, state: string}} LateEntry */
/** An entry `lateness` names as not counted, as read here. @typedef {{action: string, ord: number, why: string}} NotCounted */
const exact = /** @param {number} v */ (v) => ({ value: String(v), sign: "+", precision: "exact", label: "computed fact" });
/** A computed fact's stated value, which the test expects there. @param {{label: string} | undefined} fact @returns {string} */
const valueOf = (fact) => {
  if (fact === undefined || !("value" in fact) || typeof fact.value !== "string") assert.fail(`no stated value: ${JSON.stringify(fact)}`);
  return fact.value;
};

function setUp() {
  const d = determinations([ALICE]);
  const w = Object.assign(world({ conformance: d.conformance }), { project: d.project });
  w.doc(d.live);
  w.action(A, ["clock:",
    ...E("2026-09-10", "met", "window", ["    met_on: 2026-09-09"]),          /* 0 on time: met the day before */
    ...E("2026-09-12", "met", "commitment", ["    owed_by: group", "    met_on: 2026-09-15"]),  /* 1 the group's own commitment: late, 3 days */
    ...E("2026-09-20", "pending", "dependency"),                              /* 2 pending past its date */
    ...E("2026-10-05", "pending", "window"),                                  /* 3 not yet due */
    ...E("2026-09-15", "pending", "rule"),                                    /* 4 a rule: never counted */
    ...E("2026-09-15", "pending", null),                                      /* 5 no kind: named, not counted */
    ...E("2026-09-18", "waived", "window"),                                   /* 6 waived */
    ...E("2026-08-01", "met", "window", ["    met_on: 2026-08-01"]),          /* 7 outside the period */
    ...E("2026-09-12", "met", "commitment", ["    owed_by: body", "    met_on: 2026-09-20"]),  /* 8 the body's commitment: never counted */
    ...E("2026-09-14", "pending", "stated", ['    stated_by: "the clerk"', '    held_in: "a letter"']),  /* 9 stated, not marked the group's */
    ...E("2026-09-16", "pending", "rule", ["    owed_by: group"]),           /* 10 a rule the group owes: pending past */
    ...E("2026-09-17", "met", "stated", ["    owed_by: group", '    stated_by: "the registry"', '    held_in: "a notice"', "    met_on: 2026-09-17"]),  /* 11 on time */
    ...rests(d.live)]);
  /* B's entry is marked met by a later revision dated 2026-09-15T02:00Z: still the 14th in the action's zone. */
  w.action(B, ["clock:", ...E("2026-09-14", "pending", "window")]);
  const textB = w.text(B);
  assert.ok(textB !== null, "B's bundle.md is held");
  const t = textB.replace("status: pending", "status: met").replace('last_updated: "2026-09-01T00:00:00Z"', 'last_updated: "2026-09-15T02:00:00Z"');
  assert.equal(w.promote(B, t).ok, true);
  /* C:1 was written met, with no met_on: its met day is its first version's `last_updated` (2026-09-01T00:00Z, the 31st
     of August in the zone). D's document dates itself no day at all, so its met day is not held. */
  w.action(C, ["clock:", ...E("2026-09-11", "met", "window", ["    met_on: 2026-09-13"]), ...E("2026-09-11", "met", "window")]);
  const D = "ACTN-2026-0004-d";
  assert.equal(w.promote(D, actionMd(D, [...CP, "action_kind: other", "clock:", ...E("2026-09-11", "met", "window")])
    .replace('last_updated: "2026-09-01T00:00:00Z"', 'last_updated: "not stated"')).ok, true);
  return w;
}

test("R15 lateness counts the group's own entries (owed_by: group, whatever their kind, and dependencies and windows) dated in the period: met on time, met late with the days late each, still pending past their date, and the denominator, each a computed fact, naming what it could not count", () => {
  const w = setUp();
  const before = w.rows(`SELECT (SELECT COUNT(*) FROM manifest) AS m, (SELECT COUNT(*) FROM action_reminders) AS r, (SELECT COUNT(*) FROM action_clock_proposals) AS p`);
  const r = w.c.lateness({ from: "2026-09-01", to: "2026-09-30", viewer: M });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  if (r.entries === undefined) assert.fail("lateness answered no entries");
  assert.deepEqual(r.counts, { owed_by: "group", kinds: ["dependency", "window"] });
  assert.deepEqual(r.on_time, exact(4), "A:0 (met the day before), A:11 (the group's own stated date), B:0 (met on its local day, the 14th) and C:1 (its first version's day)");
  assert.deepEqual([valueOf(r.late), valueOf(r.late.days_late_total)], ["2", "5"]);
  assert.deepEqual(r.late.each, [{ action: A, ord: 1, date: "2026-09-12", days_late: 3, met_on: "2026-09-15" },
                                 { action: C, ord: 0, date: "2026-09-11", days_late: 2, met_on: "2026-09-13" }]);
  assert.deepEqual(r.pending_past, exact(2), "A:2, a dependency, and A:10, a rule the group owes");
  assert.deepEqual(r.denominator, exact(9), "A:0–2, A:6, A:10, A:11, B:0, C:0, C:1: the counted entries (A:3 is dated after the period)");
  assert.deepEqual(r.entries.map((/** @type {LateEntry} */ x) => [x.action, x.ord, x.state]),
    [[A, 0, "on_time"], [A, 1, "late"], [A, 2, "pending_past"], [A, 6, "waived"], [A, 10, "pending_past"], [A, 11, "on_time"],
     [B, 0, "on_time"], [C, 0, "late"], [C, 1, "on_time"]]);
  /* T45 controls: a body's commitment (A:8) and a stated date not marked the group's (A:9) are never counted. */
  for (const ord of [4, 8, 9]) assert.ok(!r.entries.some((/** @type {LateEntry} */ x) => x.action === A && x.ord === ord), `A:${ord}`);
  assert.deepEqual(r.not_counted.map((/** @type {NotCounted} */ x) => [x.action, x.ord, x.why]), [
    [A, 5, localize("action-clocks.why.entry_names_basis", "the entry names no basis kind and no owed_by, so whether it is the team's own is not stated")],
    [D, 0, localize("action-clocks.why.met_day_met", "met, and the day it was met is not held")]]);
  /* the method is calc-grammar's: its recipe and trace answered, the counts its exact outputs. */
  assert.equal(r.method.recipe.method, "bio-calc/1");
  const trace = r.method.trace;
  assert.ok(trace !== undefined, "the method's trace is answered");
  assert.deepEqual(trace.map((s) => s.step), ["on_time_rows", "on_time", "late_rows", "late", "days_late", "pending_rows", "pending_past", "denominator"]);
  assert.deepEqual(w.rows(`SELECT (SELECT COUNT(*) FROM manifest) AS m, (SELECT COUNT(*) FROM action_reminders) AS r, (SELECT COUNT(*) FROM action_clock_proposals) AS p`), before, "writes nothing");
  /* the period bounds it, the project narrows it. */
  const sept10 = w.c.lateness({ from: "2026-09-10", to: "2026-09-12", viewer: M });
  if (sept10.entries === undefined) assert.fail("lateness answered no entries");
  assert.deepEqual(sept10.entries.map((/** @type {LateEntry} */ x) => [x.action, x.ord]), [[A, 0], [A, 1], [C, 0], [C, 1]]);
  const p1 = w.c.lateness({ from: "2026-09-01", to: "2026-09-30", project: w.project, viewer: M });
  assert.deepEqual([valueOf(p1.on_time), valueOf(p1.late), valueOf(p1.pending_past), valueOf(p1.denominator)], ["2", "1", "2", "6"]);
  /* a period reaching A:3's date counts it, not yet due. */
  const oct = w.c.lateness({ from: "2026-10-01", to: "2026-10-31", viewer: M });
  if (oct.entries === undefined) assert.fail("lateness answered no entries");
  assert.deepEqual([oct.entries.map((/** @type {LateEntry} */ x) => [x.action, x.ord, x.state]), valueOf(oct.denominator)], [[[A, 3, "not_yet_due"]], "1"]);
  /* nothing visible: zeros, each still a computed fact. */
  const none = w.c.lateness({ from: "2026-09-01", to: "2026-09-30", viewer: "nobody" });
  assert.deepEqual([none.on_time, none.denominator, none.entries], [exact(0), exact(0), []]);
});

test("R15 never a finding about government: no rule entry the group does not owe is counted, no counterparty is named, nothing is raised; a malformed period is refused", () => {
  const w = setUp();
  const r = w.c.lateness({ from: "2026-09-01", to: "2026-09-30", viewer: M });
  if (r.entries === undefined) assert.fail("lateness answered no entries");
  assert.ok(!r.entries.some((/** @type {LateEntry} */ x) => x.action === A && x.ord === 4) && !r.not_counted.some((/** @type {NotCounted} */ x) => x.ord === 4 && x.action === A), "a rule entry the group does not owe is not counted, nor listed");
  const text = JSON.stringify(r);
  for (const word of ["Town Clerk", "Port Ellery", "counterparty", "violation", "breach", "noncompli"]) assert.ok(!text.includes(word), word);
  assert.equal(r.says, word("action-clocks.says.index_group_deadlines"));
  assert.equal(w.c.remindersDue({ viewer: M }).items.length, 0, "no reminder or item minted");
  for (const [from, to] of [["2026-09-30", "2026-09-01"], ["soon", "2026-09-30"], ["2026-09-01", "2026-02-30"], [null, null]])
    assert.equal(w.c.lateness({ from, to, viewer: M }).reason, "LATENESS_REFUSED", `${from}–${to}`);
  /* through the op, the viewer the control plane's stamp. */
  const op = clocks.actionClocksOps(w.c, new URL(`https://x/?from=2026-09-01&to=2026-09-30&viewer=${M}`), null).clocklateness();
  assert.equal(valueOf(op.denominator), "9");
  assert.equal(valueOf(clocks.actionClocksOps(w.c, new URL("https://x/?from=2026-09-01&to=2026-09-30&viewer=nobody"), null).clocklateness().denominator), "0");
});
