/* action-plans R18, R20, R21, R29: starting a chosen option as an action, its reminders, closing a plan, and the
   project's kind of work. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, opened, option, choose, present, V, MACHINE, OFFICE, ms, DAY, FIRST } from "./fixture.mjs";
import { contactNotAMember } from "../../../src/actions/index.mjs";
import { reminderRefused } from "../../../src/action-clocks/index.mjs";
/** @import { World, Seeded } from "./fixture.mjs" */
/** @import { Answer, OptionStartArgs, OptionDisposeArgs, OptionsDisposed, ProposalMade } from "../../../src/action-plans/index.mjs" */
/** @import { FrontMap, FrontList, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */

/* N427: count the writes asked of actions and action-clocks, so a refusal is shown to be answered before any write. */
/** @param {World} w */
const spy = (w) => {
  const n = { create: 0, remind: 0 };
  const create = w.actions.actionCreate.bind(w.actions), remind = w.clocks.reminderSet.bind(w.clocks);
  w.actions.actionCreate = (a) => { n.create++; return create(a); };
  w.clocks.reminderSet = (a) => { n.remind++; return remind(a); };
  return n;
};

/** An answer's code: its `code`, else its `reason`, either read only where the answer has it (a read of a member it
 *  lacks is undefined).
 *  @template {object} T @param {T} r @returns {unknown} */
const code = (r) => ("code" in r ? r.code : undefined) ?? ("reason" in r ? r.reason : undefined);
/** A member of the action's document the test expects to be a map. @param {FrontValue | undefined} v @param {string} what @returns {FrontMap} */
const mapOf = (v, what) => { assert.ok(v && typeof v === "object" && !Array.isArray(v), `${what} is a map`); return v; };
/** A member of the action's document the test expects to be a list. @param {FrontValue | undefined} v @param {string} what @returns {FrontList} */
const listOf = (v, what) => { assert.ok(Array.isArray(v), `${what} is a list`); return v; };
/* R42 is its own test's (offers.test.mjs): each start here states why it goes before the documentation. A start's
   answer is read as one (it is null only where a preview has nothing to show). */
/** @param {Seeded} w @param {unknown} opt @param {OptionStartArgs} [extra] */
const start = (w, opt, extra = {}) => present(w.ap.optionStart({ plan: w.PL, option: opt, kind: "other", author: V("bob"), viewer: V("bob"), why_first: FIRST.why_first, ...extra }), "ok");
const DATES = [{ date: "2026-11-01", basis: "the records statute, ten days" }, { date: "2026-12-01", basis: "the order of 2026" }];

test("R18: a chosen option starts an action carrying its addressee, dated clock entries with bases, legs, plan, option and contact", () => {
  const w = seeded();
  opened(w);
  const a = option(w, { subjects: [w.SI, w.S1], addressee: OFFICE, dates: DATES });
  assert.equal(code(start(w, a)), "OPTION_NOT_CHOSEN");
  assert.equal(code(start(w, a, { author: MACHINE, viewer: MACHINE })), "MACHINE_CANNOT_START");
  assert.equal(code(start(w, a, { plan: "PLN-2026-0999-plan" })), "NO_SUCH_PLAN");
  assert.equal(code(start(w, "opt-99")), "NO_SUCH_OPTION");
  choose(w, [a]);
  const calls = spy(w);
  const nobody = start(w, a, { contact: "nobody" });
  assert.deepEqual(nobody, contactNotAMember(), "answered through actions' one site (its R45)");
  assert.deepEqual(start(w, a, { contact: "member:nobody" }), contactNotAMember());
  assert.deepEqual(start(w, a, { contact: "" }), contactNotAMember(), "a stated blank contact names no member, as actions asks it");
  assert.deepEqual(calls, { create: 0, remind: 0 }, "asked before any write, never by a rolled-back write of the action");
  assert.equal(code(start(w, a, { kind: "summon_dragons" })), "ACTION_KIND_UNKNOWN", "the action's write refusal passes through");
  assert.equal(code(start(w, a, { contact: "nobody", kind: "summon_dragons" })), "CONTACT_NOT_A_MEMBER", "the contact is asked first");
  assert.equal(w.count("bundles WHERE object_type='action'"), 0, "a refused start writes no action");
  const r = start(w, a, { contact: "alice" });
  assert.equal(r.ok, true, JSON.stringify(r));
  if ("preview" in r) assert.fail("a start answers no preview");
  const fm = present(w.fm(r.action), "object_type");
  assert.equal(fm.object_type, "action"); assert.equal(fm.action_kind, "other");
  const counterparty = mapOf(fm.counterparty, "the counterparty");
  assert.equal(counterparty.role, OFFICE.role); assert.equal(counterparty.body, OFFICE.body);
  assert.deepEqual(listOf(fm.clock, "the clock").map((c) => mapOf(c, "a clock entry")).map((c) => [c.date, c.basis, c.status]),
    DATES.map((d) => [d.date, d.basis, "pending"]));
  assert.deepEqual(listOf(fm.action_basis, "the action's basis").map((l) => mapOf(l, "a leg")).map((l) => [l.target, l.kind]),
    [[w.I, "rests_on"], [w.D, "rests_on"]]);
  assert.equal(fm.plan, w.PL); assert.equal(fm.option, a); assert.equal(fm.contact, "alice");
  assert.equal(fm.breach, undefined);
  const read = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!read.ok) assert.fail("bob reads the plan");
  assert.equal(present(present(read.options[0], "action").action, "id").id, r.action);
  assert.equal(code(start(w, a)), "OPTION_STARTED");
  const again = start(w, a);
  if (again.ok) assert.fail("a started option is refused a second start");
  assert.equal(again.action, r.action);
  /* the plan never opens, advances or ends an escalation */
  assert.equal(w.count("bundles WHERE object_type='escalation'"), 0);
});

test("R18: a breach action on an inquiry-only subject is refused by actions R8, unless the member states an override, which the action discloses", () => {
  const w = seeded();
  opened(w);
  const a = option(w, { subjects: [w.SI], addressee: OFFICE });
  choose(w, [a]);
  const refused = start(w, a, { breach: true });
  assert.equal(code(refused), "ACTION_NO_DETERMINATION");
  assert.equal(w.count("bundles WHERE object_type='action'"), 0);
  const ground = { kind: "legal_deadline", citation: "the records statute, section 4", date: "2026-10-09" };
  assert.equal(code(start(w, a, { breach: true, premise_override: { reason: "The harm is ongoing" } })), "OVERRIDE_NO_GROUND",
    "actions R74: an override with no ground is refused, and passes through");
  assert.equal(w.count("bundles WHERE object_type='action'"), 0);
  const r = start(w, a, { breach: true, premise_override: { ground, reason: "The harm is ongoing and the hearing is next week" } });
  assert.equal(r.ok, true, JSON.stringify(r));
  if ("preview" in r) assert.fail("a start answers no preview");
  assert.equal(present(w.fm(r.action), "breach").breach, true);
  assert.equal(mapOf(present(w.fm(r.action), "premise_override").premise_override, "the premise override").reason,
    "The harm is ongoing and the hearing is next week");
  const action = w.actions.actionRead({ id: r.action, viewer: V("bob") });
  if (!action.ok) assert.fail("bob reads the action");
  assert.deepEqual(present(action.premise_override, "ground").ground, ground,
    "the ground is the member's, carried to the action as actions reads it");
  /* on a live noncompliant determination, a breach action needs no override */
  const b = option(w, { subjects: [w.S1], addressee: OFFICE });
  choose(w, [b]);
  assert.equal(start(w, b, { breach: true }).ok, true);
});

test("R29: choosing a dated option holds the member's reminders, set on the action R18 creates in action-clocks' table, by the chooser", () => {
  const w = seeded();
  opened(w);
  const a = option(w, { dates: DATES });
  const none = option(w, { summary: "No reminders", dates: DATES });
  /** @param {unknown} rem @param {OptionDisposeArgs} [extra] */
  const refusedChoice = (rem, extra = {}) => w.ap.optionDispose(Object.assign({ plan: w.PL, options: [a], disposition: "chosen", reminders: rem, author: V("bob"), viewer: V("bob") }, extra));
  const calls = spy(w);
  const row = reminderRefused("x", "x");
  /** @param {Answer<OptionsDisposed>} r @param {string} arm */
  const through = (r, arm) => {
    assert.equal(code(r), "REMINDER_REFUSED");
    if (r.ok) assert.fail("the choice is refused");
    assert.deepEqual([r.check, r.translation, r.arm], [row.check, row.translation, arm], "answered through action-clocks' one site (its R4)");
  };
  through(refusedChoice([{ date: "2026-11-02", on: "2026-10-30" }]), "entry");
  through(refusedChoice([{ date: "2026-11-01", on: "soon" }]), "on");
  through(refusedChoice([{ date: "2026-11-01" }]), "on");
  through(refusedChoice("tomorrow"), "entry");
  through(w.ap.optionDispose({ plan: w.PL, options: [a], disposition: "declined", reason: "r",
    reminders: [{ date: "2026-11-01", on: "2026-10-30" }], author: V("bob"), viewer: V("bob") }), "entry");
  assert.deepEqual(calls, { create: 0, remind: 0 }, "judged before any action exists, never by a rolled-back write");
  const refusedRead = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!refusedRead.ok) assert.fail("bob reads the plan");
  assert.equal(present(refusedRead.options[0], "disposition").disposition, "open", "the whole act refused with it");
  assert.equal(w.count("bundles WHERE object_type='action'"), 0, "asking action-clocks leaves no action behind");
  assert.equal(w.count("action_reminders"), 0);
  assert.equal(code(w.ap.optionDispose({ plan: w.PL, options: [a], disposition: "chosen", reminders: [{ date: "2026-11-01", on: "2026-10-30" }],
    author: MACHINE, viewer: MACHINE })), "MACHINE_CANNOT_DISPOSE", "a machine setting reminders refuses");
  const c = w.ap.optionDispose({ plan: w.PL, options: [a], disposition: "chosen",
    reminders: [{ date: "2026-11-01", on: "2026-10-25" }, { date: "2026-12-01", on: "2026-11-20" }], author: V("alice"), viewer: V("alice") });
  assert.equal(c.ok, true);
  choose(w, [none], { reminders: [] });
  const chosenRead = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!chosenRead.ok) assert.fail("bob reads the plan");
  assert.deepEqual(present(chosenRead.options[0], "reminders").reminders,
    [{ date: "2026-11-01", on: "2026-10-25" }, { date: "2026-12-01", on: "2026-11-20" }]);
  assert.equal(w.count("action_reminders"), 0, "nothing is set before the action exists");
  const s = start(w, a);
  assert.equal(s.ok, true);
  if ("preview" in s) assert.fail("a start answers no preview");
  const rows = w.rows(`SELECT bundle_id, entry, day, set_by FROM action_reminders ORDER BY entry`);
  assert.deepEqual(rows.map((r) => [r.bundle_id, r.entry, r.day, r.set_by]),
    [[s.action, 0, "2026-10-25", V("alice")], [s.action, 1, "2026-11-20", V("alice")]], "the choosing member is their author");
  assert.equal("reminders" in (w.fm(s.action) || {}), false, "never a field of the action's document");
  /* fires as asked (action-clocks R5), and nothing reminds where the member set none */
  const due = w.clocks.remindersDue({ nowMs: ms("2026-10-26T00:00:00Z"), viewer: MACHINE });
  assert.deepEqual(due.items.map((i) => [i.action, i.ord]), [[s.action, 0]]);
  const s2 = start(w, none);
  assert.equal(present(w.rows(`SELECT COUNT(*) AS n FROM action_reminders WHERE bundle_id=?`, s2.action)[0], "n").n, 0);
  /* a reminder action-clocks refuses at the start leaves neither the action nor the link */
  const w2 = seeded();
  opened(w2);
  const x = option(w2, { dates: DATES });
  choose(w2, [x], { reminders: [{ date: "2026-11-01", on: "2026-10-25" }] });
  w2.st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated) VALUES ('m2','c','h','member','active','[]','t','t')`);
  const before = w2.count("bundles WHERE object_type='action'");
  const orig = w2.clocks.reminderSet.bind(w2.clocks);
  w2.clocks.reminderSet = (a) => ({ ok: false, reason: "REMINDER_REFUSED", code: "REMINDER_REFUSED" });
  assert.equal(code(start(w2, x)), "REMINDER_REFUSED");
  assert.equal(w2.count("bundles WHERE object_type='action'"), before);
  const read2 = w2.ap.planRead({ id: w2.PL, viewer: V("bob") });
  if (!read2.ok) assert.fail("bob reads the plan");
  assert.equal(present(read2.options[0], "action").action, null);
  w2.clocks.reminderSet = orig;
  assert.equal(start(w2, x).ok, true);
});

test("R20: a member closes a plan with a reason; it stays readable; its subjects join a new plan; nothing closes it by itself", () => {
  const w = seeded();
  const PL = opened(w).id;
  const a = option(w);
  choose(w, [a]);
  const s = start(w, a);
  if (!s.ok || "preview" in s) assert.fail("the chosen option starts");
  assert.equal(code(w.ap.planClose({ id: w.PL, author: V("bob"), viewer: V("bob") })), "PLAN_NO_REASON");
  assert.equal(code(w.ap.planClose({ id: w.PL, reason: "done", author: MACHINE, viewer: MACHINE })), "MACHINE_CANNOT_CLOSE_PLAN");
  assert.equal(code(w.ap.planClose({ id: w.PL, reason: "done", author: V("carol"), viewer: V("carol") })), "PROJECT_ACT_NOT_A_PARTICIPANT");
  /* a year passes: still open */
  w.clock.now = "2027-10-02T00:00:00Z";
  const yearOn = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!yearOn.ok) assert.fail("bob reads the plan");
  assert.equal(yearOn.state, "open");
  assert.equal(w.ap.checkpointsDue({ nowMs: ms(w.clock.now) }).ok, true);
  const afterDue = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!afterDue.ok) assert.fail("bob reads the plan");
  assert.equal(afterDue.state, "open");
  const actionBefore = JSON.stringify(w.fm(s.action));
  const c = w.ap.planClose({ id: w.PL, reason: "We are done", author: V("bob"), viewer: V("bob") });
  assert.equal(c.ok, true); assert.equal(c.state, "closed");
  const r = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!r.ok) assert.fail("bob reads the closed plan");
  assert.equal(r.state, "closed"); assert.deepEqual({ ...r.closed, summary: undefined }, { by: V("bob"), at: w.clock.now, reason: "We are done", note: null, summary: undefined });
  assert.equal(present(w.record.head(PL), "currentState").currentState, "closed");
  assert.equal(JSON.stringify(w.fm(s.action)), actionBefore, "closing changes no action");
  assert.equal(code(w.ap.planClose({ id: w.PL, reason: "again", author: V("bob"), viewer: V("bob") })), "PLAN_CLOSED");
  assert.equal(w.ap.planOpen({ project: w.P, subjects: [w.SI, w.S1], title: "Second", author: V("bob"), viewer: V("bob") }).ok, true);
});

test("R21: an owner sets work_kinds; planRead shows them; an unknown kind, a machine or a non-owner is refused; they gate nothing", async () => {
  const w = seeded();
  opened(w);
  const unset = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!unset.ok) assert.fail("bob reads the plan");
  assert.deepEqual(unset.work_kinds.state, "undetermined");
  assert.equal(code(w.reviseProject(w.P, "Budget watch", ["work_kinds: [reporting, lobbying]"], V("alice"))), "WORK_KIND_UNKNOWN");
  assert.equal(code(w.reviseProject(w.P, "Budget watch", ["work_kinds: [reporting]"], MACHINE)), "MACHINE_CANNOT_SET_WORK_KIND");
  assert.equal(code(w.reviseProject(w.P, "Budget watch", ["work_kinds: [reporting]"], V("bob"))), "PROJECT_ACT_NOT_THE_OWNER");
  const p0 = await w.ap.optionPropose({ plan: w.PL, summary: "Before", category: "other", subjects: [w.S1], why: "w", proposer: V("bob"), viewer: V("bob") });
  assert.equal(w.reviseProject(w.P, "Budget watch", ["work_kinds: [reporting]"], V("alice")).ok, true);
  const stated = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!stated.ok) assert.fail("bob reads the plan");
  assert.deepEqual(stated.work_kinds, { state: "stated", kinds: ["reporting"] });
  /* an edit that leaves work_kinds as they were is not asked */
  assert.equal(w.reviseProject(w.P, "Budget watch", ["work_kinds: [reporting]"], V("bob")).ok, true);
  /* a proposal made with and without them lands identically through R11's checks */
  const p1 = await w.ap.optionPropose({ plan: w.PL, summary: "Before", category: "other", subjects: [w.S1], why: "w", proposer: V("bob"), viewer: V("bob") });
  assert.equal(p0.ok && p1.ok, true);
  if (!p0.ok || !p1.ok) assert.fail("both proposals land");
  /** @param {ProposalMade} x */
  const strip = (x) => { const { id, at, ...rest } = x.proposal; return rest; };
  assert.deepEqual(strip(p1), strip(p0));
  /* a project created stating them is its creator's */
  assert.ok(w.project("Third", "dave", ["work_kinds: [oversight]"]));
});
