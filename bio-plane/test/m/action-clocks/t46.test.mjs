/* action-clocks' T46 entries at its interface (T46-34): R19, a timed entry's instant and zone in `pendingClocks`' items
   (N918, for `monitoring` R34, R50), and R20, the standing proposals read before one is adopted (`clockProposalsFor`,
   `op=clockproposals`; N925, for `affordances` R51). On the test profile; instance clock 2026-09-28T12:00Z, the action's
   zone America/Halifax. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, MACHINE, CLK } from "./fixture.mjs";
import * as clocks from "../../../src/action-clocks/index.mjs";
import * as actions from "../../../src/actions/index.mjs";
import { get } from "../../../../jurisdictions/index.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
/** @import { Actions } from "../../../src/actions/index.mjs" */
/** @import { PendingItem } from "../../../src/action-clocks/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { World } from "./fixture.mjs" */

const M = V("alice"), BOB = V("bob");
const A = "ACTN-2026-0001-a", B = "ACTN-2026-0002-b";
const key = /** @param {{action: string, ord: number}} x */ (x) => `${x.action}:${x.ord}`;
/* One clock entry with its own keys. */
const E = /** @param {string} date @param {string[]} [extra] */ (date, extra = []) => [`  - text: "t"`, '    description: "d"', `    date: ${date}`, "    basis: Act s.2", "    status: pending", ...extra];
/** The clock entry at `ord` of an action's front matter, which the test expects there.
 *  @param {World} w @param {string} id @param {number} ord @returns {FrontMap} */
const entryOf = (w, id, ord) => {
  const fm = w.fm(id);
  assert.ok(fm, `${id}'s front matter is read`);
  const clock = fm.clock;
  assert.ok(Array.isArray(clock), `${id}'s clock is a list`);
  const e = clock[ord];
  assert.ok(e && typeof e === "object" && !Array.isArray(e), `${id}'s clock entry ${ord} is a map`);
  return e;
};
const sent = /** @param {{actions: Actions}} w @param {string} id @param {string} at */ (w, id, at) => assert.equal(w.actions.actionCorrespond({ target: id, direction: "sent", at, account: "sent", viewer: M, author: M }).ok, true);

test("R19 each pendingClocks item carries due_at and due_zone as R3's do: a timed entry its instant and zone (the entry's due_zone, else the action's zone); control: a date-only entry answers both null; R1's refusal, order and paging unchanged", () => {
  const w = world();
  w.action(A, ["clock:", ...E("2026-09-01"), ...E("2026-09-02", ['    due_at: "2026-09-02T17:00"', "    due_zone: America/Toronto"]),
               ...E("2026-09-03", ['    due_at: "2026-09-03T12:00"']), ...E("2026-09-04", ['    due_at: "soon"'])]);
  w.action(B, ["clock:", ...CLK("2026-09-05")]);
  const r = w.c.pendingClocks({ before: "2026-10-01", viewer: M });
  assert.equal(r.ok, true);
  assert.deepEqual(r.items, [
    { action: A, ord: 0, date: "2026-09-01", basis: "Act s.2", text: "t", past: true, due_at: null, due_zone: null },
    { action: A, ord: 1, date: "2026-09-02", basis: "Act s.2", text: "t", past: true, due_at: "2026-09-02T17:00", due_zone: "America/Toronto" },
    { action: A, ord: 2, date: "2026-09-03", basis: "Act s.2", text: "t", past: true, due_at: "2026-09-03T12:00", due_zone: "America/Halifax" },
    { action: A, ord: 3, date: "2026-09-04", basis: "Act s.2", text: "t", past: true, due_at: null, due_zone: null },
    { action: B, ord: 0, date: "2026-09-05", basis: "Act s.2", text: "t", past: true, due_at: null, due_zone: null }],
    "the entry's zone, else the action's; a time that is no time of day is none");
  /* the same instant R3 answers for the same entry. */
  const over = Object.fromEntries(w.c.overdueClocks({ viewer: M }).items.map((x) => [key(x), [x.due_at, x.due_zone]]));
  for (const x of r.items) assert.deepEqual([x.due_at, x.due_zone], over[key(x)], key(x));
  /* R1 unchanged: paging through each cursor reaches every entry in order, and the refusal is its own. */
  /** @type {PendingItem[]} */
  const seen = [];
  /** @type {string | null} */
  let after = null;
  for (;;) {
    const p = w.c.pendingClocks({ before: "2026-10-01", limit: 2, after, viewer: M });
    if (!p.ok) assert.fail(`pendingClocks refused: ${p.reason}`);
    seen.push(...p.items);
    if (!p.truncated) break;
    after = p.cursor;
  }
  assert.deepEqual(seen, r.items);
  const soon = w.c.pendingClocks({ before: "soon", viewer: M });
  if (soon.ok) assert.fail("pendingClocks answered a page for a before that is no date");
  assert.equal(soon.reason, "PENDING_CLOCKS_BAD_BEFORE");
  /* an entry whose action has no zone held: a timed entry stating none answers its time and a null zone. */
  const bare = world({ profiles: null });
  bare.action(A, ["clock:", ...E("2026-09-03", ['    due_at: "2026-09-03T12:00"'])]);
  const barePage = bare.c.pendingClocks({ before: "2026-10-01", viewer: M });
  if (!barePage.ok) assert.fail(`pendingClocks refused: ${barePage.reason}`);
  assert.deepEqual(barePage.items.map((x) => [x.due_at, x.due_zone]), [["2026-09-03T12:00", null]]);
});

test("R19 an entry a member states with a time, and one adopted from a count due at the close of business, answer their instant in pendingClocks", () => {
  /* the registry answer 3 business days, due at the Town Clerk's Friday close, 12:00 (civil-time R14). */
  const p3 = structuredClone(get("test-port-ellery"));
  assert.ok(p3, "the test profile is read");
  const deadlines = p3.deadlines;
  assert.ok(deadlines, "the test profile states deadlines");
  p3.deadlines = deadlines.map((d) => (d.rule === "registry_answer" ? { ...d, amount: 3 } : d));
  const w = world({ override: { "test-port-ellery": p3 } });
  w.action(A, ["clock:", ...CLK("2026-09-01")]);
  assert.equal(w.c.clockState({ target: A, text: "file our reply", description: "d", date: "2026-09-10", basis: "Registry rule 4",
    basis_kind: "rule", owed_by: "group", due_at: "2026-09-10T16:30", due_zone: "America/Halifax", author: M, viewer: M }).ok, true);
  const C = "ACTN-2026-0009-c";
  w.action(C, ["counterparty:", "  state: named", "  role: Town Clerk", "  body: City of Port Ellery", "action_kind: commitment_claim"]);
  sent(w, C, "2026-09-01");
  const p = w.c.clockPropose({ target: C, rule: "registry_answer", proposer: M, viewer: M });
  if (p.proposal === undefined) assert.fail("the proposal of registry_answer was refused");
  assert.equal(w.c.clockAdopt({ target: C, proposal: p.proposal.key, author: M, viewer: M }).ok, true);
  const page = w.c.pendingClocks({ before: "2026-10-01", viewer: M });
  if (!page.ok) assert.fail(`pendingClocks refused: ${page.reason}`);
  const by = Object.fromEntries(page.items.map((x) => [key(x), [x.due_at, x.due_zone]]));
  assert.deepEqual(by, { [`${A}:0`]: [null, null], [`${A}:1`]: ["2026-09-10T16:30", "America/Halifax"],
                         [`${C}:0`]: ["2026-09-04T12:00", "America/Halifax"] });
  assert.deepEqual([entryOf(w, C, 0).due_at, entryOf(w, C, 0).due_zone], ["2026-09-04T12:00", "America/Halifax"]);
});

test("R20 clockProposalsFor answers the standing proposals on a visible action, each with its key, rule, date or undetermined with why, basis, trace, label and when proposed; [] when none; control: an adopted proposal is not listed; absent or invisible is actions.noSuchAction; writes nothing", () => {
  const w = world();
  w.action(A);
  assert.deepEqual(w.c.clockProposalsFor({ action: A, viewer: M }), { ok: true, action: A, proposals: [], limit: 500, truncated: false });
  /* undetermined before anything is sent: a member's proposal, with why. */
  const u = w.c.clockPropose({ target: A, rule: "records_answer", proposer: BOB, viewer: BOB });
  if (u.proposal === undefined) assert.fail("bob's proposal of records_answer was refused");
  sent(w, A, "2026-09-01");
  const p = w.c.clockPropose({ target: A, rule: "records_answer", proposer: MACHINE, viewer: MACHINE });
  if (p.proposal === undefined) assert.fail("the machine's proposal of records_answer was refused");
  const r = w.c.clockProposalsFor({ action: A, viewer: M });
  if (!("proposals" in r) || !Array.isArray(r.proposals)) assert.fail("clockProposalsFor answered no proposals");
  assert.deepEqual([r.ok, r.action, r.limit, r.truncated], [true, A, 500, false]);
  assert.deepEqual(r.proposals.map((/** @type {{key: string}} */ x) => x.key), [`records_answer@${MACHINE}`, `records_answer@${BOB}`], "in (rule, proposer) order");
  const [mach, mine] = r.proposals;
  assert.ok(mach && mine, "two proposals stand");
  assert.deepEqual([mach.key, mach.rule, mach.date, mach.undetermined, mach.basis, mach.proposed_by, mach.proposed_at],
    [p.proposal.key, "records_answer", "2026-09-07", null, p.proposal.entry.basis, MACHINE, "2026-09-28T12:00:00Z"]);
  assert.deepEqual(mach.entry, p.proposal.entry, "the entry R2 proposed");
  assert.deepEqual(mach.trace, p.proposal.trace, "the trace R2 answered");
  const traceLine = mach.trace_line;
  assert.ok(typeof traceLine === "string", "the machine's proposal answers its trace line");
  assert.ok(traceLine.startsWith(localize("action-clocks.count.amount_unit_after_anchor", "{amount} {unit} after {anchor}", { amount: "5", unit: "business days", anchor: "2026-09-01" })));
  assert.deepEqual(mach.label, { by: MACHINE, state: "machine_proposed", machine_work: true, says: p.proposal.says });
  assert.deepEqual([mine.key, mine.date, mine.label.state, mine.label.machine_work], [u.proposal.key, null, "member_proposed", false]);
  /** @type {(string | null)[]} */
  const whys = [word("action-clocks.why.action_ledger_holds"), word("action-clocks.why.action_ledger_holds_sent")];
  assert.ok(whys.includes(mine.undetermined), "undetermined, with why");
  assert.equal(mine.undetermined, u.proposal.undetermined);
  /* the key it answers is the one clockadopt takes; once adopted, it no longer stands (control). */
  assert.equal(w.c.clockAdopt({ target: A, proposal: mach.key, author: M, viewer: M }).ok, true);
  const standing = w.c.clockProposalsFor({ action: A, viewer: M });
  if (!("proposals" in standing) || !Array.isArray(standing.proposals)) assert.fail("clockProposalsFor answered no proposals");
  assert.deepEqual(standing.proposals.map((/** @type {{key: string}} */ x) => x.key), [u.proposal.key]);
  /* a restatement stands again. */
  w.c.clockPropose({ target: A, rule: "records_answer", proposer: MACHINE, viewer: MACHINE });
  const again = w.c.clockProposalsFor({ action: A, viewer: M });
  if (!("proposals" in again) || !Array.isArray(again.proposals)) assert.fail("clockProposalsFor answered no proposals");
  assert.equal(again.proposals.length, 2);
  /* absent and invisible alike. */
  assert.deepEqual(w.c.clockProposalsFor({ action: "ACTN-2026-0404-x", viewer: M }), actions.noSuchAction("ACTN-2026-0404-x"));
  assert.deepEqual(w.c.clockProposalsFor({ action: A, viewer: "nobody" }), actions.noSuchAction(A));
  assert.deepEqual(w.c.clockProposalsFor({ viewer: M }), actions.noSuchAction(null));
  /* a read: the document and the proposals stand as they were before it. */
  const x = world();
  x.action(B);
  x.c.clockPropose({ target: B, rule: "records_answer", proposer: M, viewer: M });
  const before = [x.text(B), JSON.stringify(x.rows(`SELECT * FROM action_clock_proposals`))];
  x.c.clockProposalsFor({ action: B, viewer: M });
  assert.deepEqual([x.text(B), JSON.stringify(x.rows(`SELECT * FROM action_clock_proposals`))], before);
});

test("R20 at most 500 proposals are answered, truncated stated; the op clockproposals reads the viewer from the query", () => {
  const w = world();
  w.action(A);
  sent(w, A, "2026-09-01");
  for (let i = 0; i < 501; i++) assert.equal(w.c.clockPropose({ target: A, rule: "records_answer", proposer: V(`m${String(i).padStart(3, "0")}`), viewer: M }).ok, true);
  const r = w.c.clockProposalsFor({ action: A, viewer: M });
  if (!("proposals" in r) || !Array.isArray(r.proposals)) assert.fail("clockProposalsFor answered no proposals");
  assert.deepEqual([r.proposals.length, r.truncated, r.limit, clocks.CLOCK_PROPOSALS_MAX], [500, true, 500, 500]);
  const last = r.proposals[499];
  assert.ok(last, "a 500th proposal is answered");
  assert.equal(last.key, `records_answer@${V("m499")}`);
  const op = /** @param {string} qs @param {{viewer?: string, action?: string} | null} [body] */ (qs, body = null) => clocks.actionClocksOps(w.c, new URL(`https://x/?${qs}`), body).clockproposals();
  assert.deepEqual(op(`action=${A}`, { viewer: M }), actions.noSuchAction(A), "a viewer in the body is not the stamp");
  const o = op(`viewer=${M}`, { action: A });
  if (!("proposals" in o) || !Array.isArray(o.proposals)) assert.fail("the op answered no proposals");
  assert.deepEqual([o.ok, o.proposals.length, o.truncated], [true, 500, true]);
});
