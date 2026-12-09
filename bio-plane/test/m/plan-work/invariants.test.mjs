/* plan-work R12: a machine writes nothing here but R10's marks (through action-plans' planMark) and labelled
   assemblies; every table append-only and declared to purge; no field holds a cost, hours, assignee or score; nothing
   reachable from publication or any public read; no place named in the module's outward text. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { world, code, V, MACHINE, option } from "./fixture.mjs";
import { PLAN_WORK_CHECKS, PLAN_WORK_TABLES, DRAFT_LABEL, planWorkOps, planWorkOwns } from "../../../src/plan-work/index.mjs";
/** @import { DeclaredTable } from '../../../src/record-core/index.mjs' */
/** @import { PlanWork, OutcomeArgs, RhythmArgs, ReviewArgs, PrepArgs, CommentArgs, ReportArgs, TakeUpArgs } from '../../../src/plan-work/index.mjs' */

/* A test world (`world()`): its kind left unstated, as the fixture hands it back (it carries action-plans' part). */
/** An act's arguments, stamped by `author` and `viewer`. @template A @typedef {(author: string | undefined, viewer: string) => A} Stamped */
/** Each act of the module, with its arguments.
 *  @typedef {{matterOutcomeSet: Stamped<OutcomeArgs>, planReviewRhythm: Stamped<RhythmArgs>, planReviewRecord: Stamped<ReviewArgs>,
 *    prepItemAdd: Stamped<PrepArgs>, prepItemTakeUp: Stamped<PrepArgs>, prepItemDone: Stamped<PrepArgs>, planComment: Stamped<CommentArgs>,
 *    statusReportSave: Stamped<ReportArgs>, itemTakeUp: Stamped<TakeUpArgs>}} Acts */
/** What an act answers, as these tests read it: whether it landed, and a refusal's code or reason.
 *  @typedef {{readonly ok?: boolean, readonly code?: string, readonly reason?: string}} Answer */
/** An act of the module. @typedef {"matterOutcomeSet" | "planReviewRhythm" | "planReviewRecord" | "prepItemAdd" | "prepItemTakeUp"
 *  | "prepItemDone" | "planComment" | "statusReportSave" | "itemTakeUp"} ActName */
/** An act that could take a key of its own. @typedef {"prepItemAdd" | "prepItemTakeUp" | "itemTakeUp"} KeyedActName */
/** A read of the module. @typedef {"matters" | "planTimeline" | "planReviewOpen" | "planReviews" | "prepItems" | "planComments"
 *  | "whereItStands" | "statusReportDraft" | "statusReports" | "reexaminations"} ReadName */
/** The acts, in the order `acts` gives them. @type {ReadonlyArray<ActName>} */
const ACT_NAMES = ["matterOutcomeSet", "planReviewRhythm", "planReviewRecord", "prepItemAdd", "prepItemTakeUp", "prepItemDone",
  "planComment", "statusReportSave", "itemTakeUp"];

/** Act `name` with the arguments `acts` gave it, stamped by `author` and `viewer`.
 *  @param {PlanWork} pw @param {Acts} all @param {ActName} name @param {string | undefined} author @param {string} viewer
 *  @returns {Answer} */
function act(pw, all, name, author, viewer) {
  switch (name) {
    case "matterOutcomeSet": return pw.matterOutcomeSet(all.matterOutcomeSet(author, viewer));
    case "planReviewRhythm": return pw.planReviewRhythm(all.planReviewRhythm(author, viewer));
    case "planReviewRecord": return pw.planReviewRecord(all.planReviewRecord(author, viewer));
    case "prepItemAdd": return pw.prepItemAdd(all.prepItemAdd(author, viewer));
    case "prepItemTakeUp": return pw.prepItemTakeUp(all.prepItemTakeUp(author, viewer));
    case "prepItemDone": return pw.prepItemDone(all.prepItemDone(author, viewer));
    case "planComment": return pw.planComment(all.planComment(author, viewer));
    case "statusReportSave": return pw.statusReportSave(all.statusReportSave(author, viewer));
    case "itemTakeUp": return pw.itemTakeUp(all.itemTakeUp(author, viewer));
    default: return assert.fail(`no act ${name}`);
  }
}

/** Act `name` by bob with the arguments `acts` gave it and the key `k` set to 1.
 *  @param {PlanWork} pw @param {Acts} all @param {KeyedActName} name @param {string} k @returns {Answer} */
function actWithKey(pw, all, name, k) {
  switch (name) {
    case "prepItemAdd": return pw.prepItemAdd({ ...all.prepItemAdd(V("bob"), V("bob")), [k]: 1 });
    case "prepItemTakeUp": return pw.prepItemTakeUp({ ...all.prepItemTakeUp(V("bob"), V("bob")), [k]: 1 });
    case "itemTakeUp": return pw.itemTakeUp({ ...all.itemTakeUp(V("bob"), V("bob")), [k]: 1 });
    default: return assert.fail(`no act ${name}`);
  }
}

/** Read `name` of the plan as `viewer`. @param {PlanWork} pw @param {ReadName} name @param {unknown} plan @param {string} viewer */
function readOf(pw, name, plan, viewer) {
  switch (name) {
    case "matters": return pw.matters({ plan, viewer });
    case "planTimeline": return pw.planTimeline({ plan, viewer });
    case "planReviewOpen": return pw.planReviewOpen({ plan, viewer });
    case "planReviews": return pw.planReviews({ plan, viewer });
    case "prepItems": return pw.prepItems({ plan, viewer });
    case "planComments": return pw.planComments({ plan, viewer });
    case "whereItStands": return pw.whereItStands({ plan, viewer });
    case "statusReportDraft": return pw.statusReportDraft({ plan, viewer });
    case "statusReports": return pw.statusReports({ plan, viewer });
    case "reexaminations": return pw.reexaminations({ plan, viewer });
    default: return assert.fail(`no read ${name}`);
  }
}

/* Every act of the module, with arguments that land for bob, each stamped as it is called. */
/** @returns {Acts} */
function acts(w) {
  const s = w.started({ subjects: [w.S1], dates: [{ date: "2026-11-01", basis: "statute" }] });
  const o = option(w, { summary: "Ask again" });
  const item = w.pw.prepItemAdd({ plan: w.PL, option: o, text: "Find the contract", author: V("bob"), viewer: V("bob") }).item;
  return {
    matterOutcomeSet: (author, viewer) => ({ plan: w.PL, subject: w.S1, text: "Lights fixed", author, viewer }),
    planReviewRhythm: (author, viewer) => ({ plan: w.PL, recurrence: { rrule: "FREQ=WEEKLY", dtstart: "2026-10-05", zone: "UTC" }, author, viewer }),
    planReviewRecord: (author, viewer) => ({ plan: w.PL, decided: "Wait.", author, viewer }),
    prepItemAdd: (author, viewer) => ({ plan: w.PL, option: o, text: "Find the minutes", author, viewer }),
    prepItemTakeUp: (author, viewer) => ({ plan: w.PL, item, author, viewer }),
    prepItemDone: (author, viewer) => ({ plan: w.PL, item, author, viewer }),
    planComment: (author, viewer) => ({ plan: w.PL, on: { option: o }, text: "Fine.", author, viewer }),
    statusReportSave: (author, viewer) => ({ plan: w.PL, text: "Report.", author, viewer }),
    itemTakeUp: (author, viewer) => ({ item: { kind: "clock", action: s.action, entry: 0 }, author, viewer }),
  };
}

test("R12: a machine or unstamped author writes nothing here: every act refuses it first, and lands for a member", () => {
  const w = world();
  const all = acts(w);
  const rows = w.snapshot();
  for (const name of ACT_NAMES) {
    /* the stamps given on purpose to show the refusal, a missing one among them: left unstated, so not held to `act`'s author */
    for (const author of /** @type {*[]} */ ([MACHINE, "class:ai/tok-1", "", null])) {
      const r = act(w.pw, all, name, author, author || V("bob"));
      assert.equal(code(r), "MACHINE_CANNOT_PLAN", `${name} by ${author}`);
    }
  }
  assert.deepEqual(w.snapshot(), rows, "no machine act wrote anything");
  for (const name of ACT_NAMES) assert.equal(act(w.pw, all, name, V("bob"), V("bob")).ok, true, name);
  /* the assemblies the machine makes are labelled */
  assert.equal(w.pw.statusReportDraft({ plan: w.PL, viewer: V("bob") }).label, DRAFT_LABEL);
});

test("R12: every table is append-only (a later statement adds a row; the earlier stays) and declared to purge, keyed so a plan's purge clears its rows", () => {
  const w = world();
  const all = acts(w);
  for (const name of ACT_NAMES) act(w.pw, all, name, V("bob"), V("bob"));
  const tables = PLAN_WORK_TABLES.map((t) => t.name);
  const before = Object.fromEntries(tables.map((t) => [t, w.rows(`SELECT * FROM ${t}`)]));
  for (const name of ACT_NAMES) if (name !== "prepItemDone" && name !== "prepItemTakeUp") act(w.pw, all, name, V("alice"), V("alice"));
  for (const t of tables) {
    const now = w.rows(`SELECT * FROM ${t}`);
    for (const r of before[t] ?? assert.fail(`no rows read of ${t}`)) assert.ok(now.some((x) => JSON.stringify(x) === JSON.stringify(r)), `${t}: an earlier row stays as written`);
  }
  /** @type {DeclaredTable[]} record-core's declarations (its R21) */
  const declared = w.record.declaredTables().filter((/** @type {DeclaredTable} */ d) => d.module === "plan-work");
  assert.deepEqual(declared.map((d) => d.name).sort(), [...tables].sort());
  for (const d of declared) assert.equal(d.purge, "clear", d.name);
  assert.ok(tables.every((t) => planWorkOwns(t)));
  /* a single-bundle purge of the plan clears its rows here */
  w.record.purge({ bundleId: w.PL });
  for (const t of tables.filter((x) => x !== "pw_takeups")) assert.equal(w.count(t), 0, t);
});

test("R12: no field holds a cost, hours, assignee or score; such a key is refused at every act that could take one", () => {
  const w = world();
  for (const t of PLAN_WORK_TABLES) {
    const cols = w.rows(`PRAGMA table_info(${t.name})`).map((c) => c.name);
    assert.equal(cols.some((c) => /cost|budget|hours|assignee|score|priority|significance/i.test(c)), false, t.name);
  }
  const all = acts(w);
  /** @type {ReadonlyArray<KeyedActName>} */
  const keyed = ["prepItemAdd", "prepItemTakeUp", "itemTakeUp"];
  for (const name of keyed)
    for (const k of ["assignee", "hours", "cost", "score"])
      assert.equal(code(actWithKey(w.pw, all, name, k)), "OPTION_KEY_REFUSED", `${name} ${k}`);
});

test("R12: nothing is reachable from publication or any public read: the only registrations are the two at start, and an outsider reads every read as no plan", () => {
  const w = world();
  acts(w);
  assert.deepEqual(Object.keys(w.pw.registered ?? {}).sort(), ["close_snapshot", "response_listener"]);
  /** @type {ReadonlyArray<ReadName>} */
  const reads = ["matters", "planTimeline", "planReviewOpen", "planReviews", "prepItems", "planComments", "whereItStands",
                 "statusReportDraft", "statusReports", "reexaminations"];
  for (const read of reads)
    assert.equal(code(readOf(w.pw, read, w.PL, V("dave"))), "NO_SUCH_PLAN", read);
  /* the op map holds no public read: every op takes the control plane's viewer stamp */
  const url = new URL(`https://x/?op=whereitstands&plan=${w.PL}`);
  /* the op's answer, of a kind its op leaves unknown: left unstated, so not held to `code`'s stated answer */
  assert.equal(code(/** @type {*} */ (planWorkOps(w.pw, url, {}).whereitstands())), "NO_SUCH_PLAN", "no viewer stamped, nothing answered");
});

test("R12: no place is named in the module's outward text", () => {
  const text = JSON.stringify(PLAN_WORK_CHECKS) + JSON.stringify(DRAFT_LABEL);
  assert.doesNotMatch(text, /Oakland|Alameda|California|Port Ellery|Berkeley/i);
  for (const r of Object.values(PLAN_WORK_CHECKS)) assert.match(r.check, /^C-151\.\d+$/);
});
