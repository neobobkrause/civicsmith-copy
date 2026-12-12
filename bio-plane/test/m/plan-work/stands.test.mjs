/* plan-work R7, R8, R9: where the plan stands, the status report drafted from it and kept, and the watch reader. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, code, by, V, MACHINE, ms, OFFICE, option, choose } from "./fixture.mjs";
import { noSuchPlan, refusePlanClosed } from "../../../src/action-plans/index.mjs";
import { MEMBERSHIP_CHECKS } from "../../../src/membership/index.mjs";
import { DRAFT_LABEL, ASSIST_LABEL, ASSISTANT, planWorkOps } from "../../../src/plan-work/index.mjs";
import { proposalLabel, PROPOSAL_STATES } from "../../../src/record-grammar/index.mjs";
/** @import { PlanWork, PlanReadArgs, ReportArgs, WatchReaderFn } from "../../../src/plan-work/index.mjs" */
/** @import { JsonValue } from "../../../src/record-core/index.mjs" */

/** R7's answer, where the plan stands; a refusal fails the test (its sections were read). @param {PlanWork} pw
 *  @param {PlanReadArgs} args */
const standing = (pw, args) => { const r = pw.whereItStands(args); return r.ok ? r : assert.fail(`refused: ${JSON.stringify(r)}`); };
/** R8's kept reports; a refusal fails the test (its reports were read). @param {PlanWork} pw @param {PlanReadArgs} args */
const reportsOf = (pw, args) => { const r = pw.statusReports(args); return r.ok ? r : assert.fail(`refused: ${JSON.stringify(r)}`); };
/** The label a kept report's `from` carries; none for a member's own line or no `from`.
 *  @param {string | {readonly label: unknown} | null | undefined} from */
const labelOf = (from) => (from !== null && typeof from === "object" ? from.label : undefined);
/** What an op's answer says: whether it is ok, its items, its code and its reason; none of a value that is no object.
 *  @param {unknown} v */
const said = (v) => {
  if (v === null || typeof v !== "object") return { ok: undefined, items: undefined, code: undefined, reason: undefined };
  return { ok: "ok" in v ? v.ok : undefined, items: "items" in v ? v.items : undefined,
    code: "code" in v ? v.code : undefined, reason: "reason" in v ? v.reason : undefined };
};
/** An op's refusal code (its reason where it carries none), as the fixture's `code` reads it. @param {unknown} v */
const codeOf = (v) => said(v).code ?? said(v).reason;
/** A member of a JSON value that is a record, by its name; a value that is no record fails the test.
 *  @param {JsonValue} v @param {string} name */
const memberOf = (v, name) => (v !== null && typeof v === "object" && !Array.isArray(v) ? v[name] : assert.fail(`no record: ${JSON.stringify(v)}`));

/* A plan with: a started action awaiting a response with a pending entry; an overridden breach action; a declined
   option; a scenario set aside; an escalation; a held project and a hold due on the action. */
function setup() {
  const w = world();
  const s = w.started({ subjects: [w.S1], dates: [{ date: "2026-11-01", basis: "the records statute" }] });
  w.correspond(s.action, "sent", "2026-10-01");
  w.actions.actionMove({ target: s.action, to: "active", reason: "sent", author: V("bob"), viewer: V("bob") });
  w.actions.actionMove({ target: s.action, to: "awaiting_response", reason: "asked", author: V("bob"), viewer: V("bob") });
  /* an overridden breach action: started from the plan, then revised by a member to state the breach with its
     override's ground and reason (actions R8, R74) */
  const o = option(w, { subjects: [w.SI], addressee: OFFICE });
  choose(w, [o]);
  const begun = w.ap.optionStart({ plan: w.PL, option: o, kind: "other", ...by("bob") });
  assert.equal(begun?.ok, true, JSON.stringify(begun));
  /* a start, never a refusal or R37's preview (which alone states `would_start`) */
  const b = begun && begun.ok && !("would_start" in begun) ? begun : assert.fail(JSON.stringify(begun));
  const head = w.record.head(b.action) ?? assert.fail(`no head of ${b.action}`);
  const text = (w.text(b.action) ?? assert.fail(`no text of ${b.action}`)).replace("\ncorrespondence: []", ["", "breach: true", "premise_override:", "  ground_kind: irreversible_act",
    '  ground_what: "the hall is to be demolished"', "  ground_when: 2026-10-12T19:00",
    '  reason: "the meeting is on Monday"', "correspondence: []"].join("\n"));
  const rev = w.promotion.promote({ bundleId: b.action, base: head.bundleSha, snapKey: "ovr1", author: V("bob"),
    files: [{ path: "bundle.md", text }], meta: { object_type: "action" } });
  assert.equal(rev.ok, true, JSON.stringify(rev).slice(0, 400));
  const d = option(w, { summary: "Call the papers" });
  w.ap.optionDispose({ plan: w.PL, options: [d], disposition: "declined", reason: "too early to go public", ...by("bob") });
  w.ap.scenarioSet({ plan: w.PL, scenario: 2, name: "Loud line", phases: [{ id: "x", name: "X", options: [], starts: "plan_start" }], ...by("bob") });
  assert.equal(w.ap.scenarioSetAside({ plan: w.PL, scenario: 2, reason: "we chose the quiet line", ...by("bob") }).ok, true);
  w.escalations.set(w.D, [{ id: "ESC-2026-0001-e", state: "open", stage: 2, history: [] }]);
  /* action-holds, real: a hold in place on the project; a legal pressure mark on the action's reply, no hold yet (due) */
  assert.equal(w.holds.actionHold({ project: w.P, hold: "in_place", reason: "a letter from their lawyer", author: V("bob"), viewer: V("bob") }).ok, true);
  const reply = w.correspond(s.action, "received", "2026-10-02");
  const mark = w.holds.actionPressure({ target: s.action, ord: reply, pressure: { kind: "legal", note: "a lawyer's letter" }, author: V("bob"), viewer: V("bob") });
  assert.equal(mark.ok, true, JSON.stringify(mark));
  return { w, s, b, d, dueOrd: reply };
}

test("R7: whereItStands answers waits with their basis, next dates, holds, overrides with reasons, declined options and set-aside scenarios with reasons, escalations and watches; writes nothing", () => {
  const { w, s, b, d, dueOrd } = setup();
  /* an action outside the plan and its project, with a legal mark and no hold: never the plan's (the control below) */
  const other = w.actions.actionCreate({ document: (w.text(s.action) ?? assert.fail(`no text of ${s.action}`)).replace(/plan: .*\n/, "").replace(/option: .*\n/, "")
    .replace(/\nproject: .*\n/, "\n"), author: V("bob"), viewer: V("bob") });
  assert.equal(other.ok, true, JSON.stringify(other));
  const otherId = "id" in other ? String(other.id) : assert.fail(JSON.stringify(other));
  const o = w.correspond(otherId, "received", "2026-10-02");
  assert.equal(w.holds.actionPressure({ target: otherId, ord: o, pressure: { kind: "legal", note: "x" }, author: V("bob"), viewer: V("bob") }).ok, true);
  /* the first read reaches the modules action-holds reads (docket, publication), which create their tables */
  w.pw.whereItStands({ plan: w.PL, viewer: V("bob") });
  const rows = w.snapshot();
  const r = standing(w.pw, { plan: w.PL, nowMs: ms("2026-10-10T00:00:00Z"), viewer: V("bob") });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  const entry = r.waits.find((x) => x.action === s.action && x.entry === 0);
  assert.deepEqual([entry?.date, entry?.basis, entry?.owed_by], ["2026-11-01", "the records statute", "undetermined"]);
  const resp = r.waits.find((x) => x.action === s.action && x.waiting === "response");
  assert.equal(resp?.since, "2026-10-01"); assert.ok(resp?.basis);
  assert.deepEqual(r.next.map((x) => [x.kind, x.at]), [["clock", "2026-11-01"]]);
  assert.deepEqual(r.overrides.map((x) => [x.action, x.reason, x.by, x.ground && x.ground.kind]),
    [[b.action, "the meeting is on Monday", V("bob"), "irreversible_act"]]);
  assert.deepEqual(r.declined.map((/** @type {*} action-plans' option, unstated in R7's answer */ x) => [x.option, x.reason]), [[d, "too early to go public"]]);
  assert.deepEqual(r.set_aside.map((/** @type {*} action-plans' scenario, unstated in R7's answer */ x) => [x.scenario, x.reason]), [[2, "we chose the quiet line"]]);
  assert.deepEqual(r.escalations.map((/** @type {*} escalation's item, unstated in R7's answer */ x) => [x.escalation, x.state, x.stage]).slice(0, 1), [["ESC-2026-0001-e", "open", 2]]);
  assert.deepEqual(r.holds.project.map((/** @type {*} action-holds' hold, unstated in R7's answer */ x) => [x.project, x.held, x.recorded_by]), [[w.P, true, V("bob")]]);
  assert.deepEqual(r.holds.due.map((/** @type {*} action-holds' item, unstated in R7's answer */ x) => [x.action, x.ord]), [[s.action, dueOrd]], "the plan's actions' marks with no hold");
  assert.equal(r.watches.state, "undetermined", "no watch reader registered");
  assert.equal(r.matters.length, 3);
  /* every item names its source */
  /** One of R7's sections, by its name. @param {string} sec */
  const section = (sec) => {
    switch (sec) {
      case "matters": return r.matters; case "waits": return r.waits; case "next": return r.next; case "overrides": return r.overrides;
      case "declined": return r.declined; case "set_aside": return r.set_aside; case "escalations": return r.escalations;
      default: return assert.fail(`no section ${sec} in R7's answer`);
    }
  };
  for (const sec of ["matters", "waits", "next", "overrides", "declined", "set_aside", "escalations"])
    for (const x of section(sec)) assert.ok(x.source && x.source.module, `${sec}: ${JSON.stringify(x)}`);
  assert.deepEqual(w.snapshot(), rows, "a read writes nothing");
  assert.deepEqual(standing(w.pw, { plan: w.PL, nowMs: ms("2026-10-10T00:00:00Z"), viewer: V("bob") }).holds.due.map((/** @type {*} action-holds' item, unstated in R7's answer */ x) => x.action), [s.action]);
  assert.deepEqual(w.pw.whereItStands({ plan: w.PL, viewer: V("dave") }), noSuchPlan(w.PL));
  /* an action the viewer may not see is withheld whole */
  w.hide(V("alice"), b.action);
  assert.doesNotMatch(JSON.stringify(w.pw.whereItStands({ plan: w.PL, viewer: V("alice") })), new RegExp(b.action));
});

test("R7: at start the module registers whereItStands with action-plans as the closing summary; the close keeps its answer frozen", () => {
  const { w } = setup();
  assert.deepEqual(w.pw.registered?.close_snapshot, { ok: true, module: "plan-work" });
  /* action-plans' one registration: a second is refused */
  const second = w.ap.registerCloseSnapshot("following", () => ({}));
  assert.equal(second.ok ? undefined : second.code, "LISTENER_DECLARED");
  const now = standing(w.pw, { plan: w.PL, viewer: null });
  const c = w.ap.planClose({ id: w.PL, reason: "the hall is saved", ...by("bob") });
  assert.equal(c.ok, true, JSON.stringify(c).slice(0, 300));
  if (!c.ok) assert.fail(JSON.stringify(c));
  assert.equal(c.summary.state, "stated");
  const stated = c.summary.state === "stated" ? c.summary : assert.fail(JSON.stringify(c.summary));
  assert.equal(stated.by, "plan-work");
  assert.deepEqual(memberOf(stated.value, "declined"), now.declined);
  assert.deepEqual(memberOf(stated.value, "overrides"), now.overrides);
  assert.equal(memberOf(stated.value, "state"), "open", "read at the instant of closing, before the close landed");
  /* a later change does not alter the stored summary */
  const read = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!read.ok) assert.fail(JSON.stringify(read));
  const kept = (read.closed ?? assert.fail("the closed plan reads no close")).summary;
  assert.deepEqual(kept, c.summary);
  /* a plan the module cannot read throws, so action-plans stores the summary undetermined (its R44) */
  assert.throws(() => w.pw.closeSnapshot({ plan: "PLN-2026-0999-plan" }));
  /* holds read as undetermined when this host holds no hold reads */
  const w2 = world({ deps: { actionHolds: null } });
  assert.equal(standing(w2.pw, { plan: w2.PL, viewer: V("bob") }).holds.state, "undetermined");
});

test("R8: statusReportDraft is a sourced list assembled from R7, labelled machine work; a draft carries no sentence that is not one of R7's items", () => {
  const { w } = setup();
  const r = w.pw.statusReportDraft({ plan: w.PL, nowMs: ms("2026-10-10T00:00:00Z"), viewer: V("bob") });
  const stands = standing(w.pw, { plan: w.PL, nowMs: ms("2026-10-10T00:00:00Z"), viewer: V("bob") });
  assert.deepEqual(r.label, DRAFT_LABEL); assert.equal(r.label.machine_work, true);
  /* control: every item is one of R7's, whole, with its section */
  /** One of R7's sections, by its name. @param {string} sec */
  const section = (sec) => {
    switch (sec) {
      case "matters": return stands.matters; case "waits": return stands.waits; case "next": return stands.next;
      case "overrides": return stands.overrides; case "declined": return stands.declined; case "set_aside": return stands.set_aside;
      case "escalations": return stands.escalations; case "holds": return stands.holds; case "watches": return stands.watches;
      default: return assert.fail(`no section ${sec} in R7's answer`);
    }
  };
  /** @type {unknown[]} */
  const fromR7 = [];
  for (const sec of ["matters", "waits", "next", "overrides", "declined", "set_aside", "escalations"])
    for (const x of section(sec)) fromR7.push({ section: sec, ...x });
  for (const sec of ["holds", "watches"]) fromR7.push({ section: sec, ...section(sec) });
  assert.deepEqual(r.items, fromR7);
  const keys = new Set(Object.keys(r));
  assert.deepEqual([...keys].sort(), ["as_of", "items", "label", "ok", "plan"], "no prose beside the items and the label");
  assert.deepEqual(w.pw.statusReportDraft({ plan: w.PL, viewer: V("dave") }), noSuchPlan(w.PL));
});

test("R8: statusReportSave keeps a member's report of 1 to 8,000 characters with the plan; never required, never published", () => {
  const { w } = setup();
  const save = (/** @type {ReportArgs} */ extra = {}) => w.pw.statusReportSave({ plan: w.PL, text: "Where we are: waiting on the clerk.", author: V("alice"), viewer: V("alice"), ...extra });
  assert.equal(code(save({ author: MACHINE })), "MACHINE_CANNOT_PLAN");
  assert.deepEqual(save({ author: V("dave"), viewer: V("dave") }), noSuchPlan(w.PL));
  for (const text of ["", "x".repeat(8001)]) assert.equal(code(save({ text })), "PLAN_WORK_TEXT_REFUSED");
  assert.equal(code(save({ from: "a\nb" })), "PLAN_WORK_TEXT_REFUSED");
  assert.equal(save({ text: "x".repeat(8000) }).ok, true);
  const r = save({ text: "Para one.\n\nPara two.", from: "2026-10-01T12:00:00Z" });
  assert.equal(r.ok, true);
  assert.deepEqual(reportsOf(w.pw, { plan: w.PL, viewer: V("bob") }).reports.map((x) => [x.report, x.by, x.from]),
    [[1, V("alice"), null], [2, V("alice"), "2026-10-01T12:00:00Z"]]);
  /* never required: a plan with no report closes */
  const w2 = world();
  assert.equal(w2.ap.planClose({ id: w2.PL, reason: "done", ...by("bob") }).ok, true);
  assert.deepEqual(w2.pw.statusReportSave({ plan: w2.PL, text: "late", author: V("bob"), viewer: V("bob") }), refusePlanClosed(w2.PL));
});

test("R9: registerWatchReader takes one registration; its reader answers the plan's watches with their end dates, read by R7; a throwing reader reads undetermined", () => {
  const w = world();
  /** @type {Array<[string, string | null | undefined]>} */
  const seen = [];
  /** @type {WatchReaderFn} */
  const reader = ({ plan, viewer }) => { seen.push([plan, viewer]); return [{ watch: "WCH-1", address: "the clerk's page", ends: "2027-01-01" }]; };
  assert.deepEqual(w.pw.registerWatchReader("following", reader), { ok: true, module: "following" });
  /* control: a second registration is refused */
  const again = w.pw.registerWatchReader("monitoring", () => []);
  assert.equal(code(again), "LISTENER_DECLARED");
  assert.equal("check" in again ? again.check : undefined, (MEMBERSHIP_CHECKS.LISTENER_DECLARED ?? assert.fail("membership states no LISTENER_DECLARED row")).check);
  assert.equal(code(w.pw.registerWatchReader("following", reader)), "LISTENER_DECLARED");
  const r = standing(w.pw, { plan: w.PL, viewer: V("bob") });
  assert.deepEqual(r.watches, { state: "read", watches: [{ watch: "WCH-1", address: "the clerk's page", ends: "2027-01-01", source: { module: "following" } }] });
  assert.deepEqual(seen.at(-1), [w.PL, V("bob")]);
  const w2 = world();
  w2.pw.registerWatchReader("following", () => { throw new Error("down"); });
  assert.equal(standing(w2.pw, { plan: w2.PL, viewer: V("bob") }).watches.state, "undetermined");
  const w3 = world();
  assert.equal(code(w3.pw.registerWatchReader("", reader)), "LISTENER_MALFORMED");
  /* not a function, as a caller outside the checker could hand it: the reader's stated kind is set aside on purpose */
  const notAReader = /** @type {WatchReaderFn} */ (/** @type {unknown} */ (null));
  assert.equal(code(w3.pw.registerWatchReader("following", notAReader)), "LISTENER_MALFORMED");
});

test("R14: statusReportAssist answers exactly R8's items, each with its source, and nothing else; a plan the viewer may not see answers NO_SUCH_PLAN", () => {
  const { w, b } = setup();
  const at = ms("2026-10-10T00:00:00Z");
  const rows = w.snapshot();
  const runs = w.runs.length;
  const r = w.pw.statusReportAssist({ plan: w.PL, nowMs: at, viewer: V("bob") });
  const draft = w.pw.statusReportDraft({ plan: w.PL, nowMs: at, viewer: V("bob") });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  /* control: exactly R8's items, as statusReportDraft assembles them, every one naming its source */
  assert.deepEqual(r.items, draft.items);
  assert.ok(r.items.length > 0);
  for (const x of r.items.filter((/** @type {{section: string}} R8's item */ i) => !["holds", "watches"].includes(i.section)))
    assert.ok(x.source && x.source.module, JSON.stringify(x));
  /* nothing else: no text, label, refusal or model call of its own */
  assert.deepEqual(Object.keys(r).sort(), ["as_of", "items", "ok", "plan"]);
  assert.equal(w.runs.length, runs, "no assistant run is opened");
  assert.deepEqual(w.snapshot(), rows, "a read writes nothing");
  /* past sight: an outsider reads the plan as absent, the same answer as R8's */
  assert.deepEqual(w.pw.statusReportAssist({ plan: w.PL, nowMs: at, viewer: V("dave") }), noSuchPlan(w.PL));
  assert.deepEqual(w.pw.statusReportAssist({ plan: "PLN-2026-0999-plan", viewer: V("bob") }), noSuchPlan("PLN-2026-0999-plan"));
  /* what the viewer may not see is withheld whole, as R8 withholds it */
  w.hide(V("alice"), b.action);
  const a = w.pw.statusReportAssist({ plan: w.PL, nowMs: at, viewer: V("alice") });
  assert.deepEqual(a.items, w.pw.statusReportDraft({ plan: w.PL, nowMs: at, viewer: V("alice") }).items);
  assert.doesNotMatch(JSON.stringify(a), new RegExp(b.action));
  /* it answers no AI refusal: a host with no assistant at all answers the same items */
  const w2 = world({ deps: { aiRuns: null } });
  const r2 = w2.pw.statusReportAssist({ plan: w2.PL, viewer: V("bob") });
  assert.equal(r2.ok, true); assert.deepEqual(r2.items, w2.pw.statusReportDraft({ plan: w2.PL, viewer: V("bob") }).items);
});

test("R14: op=statusreportassist answers as the stamped viewer, and nothing without a stamp", () => {
  const w = world();
  const op = (/** @type {{readonly [stamp: string]: string}} */ query) => planWorkOps(w.pw, new URL(`https://x/?op=statusreportassist&${new URLSearchParams(query)}`), {}).statusreportassist();
  const r = op({ plan: w.PL, viewer: V("bob") });
  assert.equal(said(r).ok, true, JSON.stringify(r));
  assert.deepEqual(said(r).items, w.pw.statusReportDraft({ plan: w.PL, viewer: V("bob") }).items);
  assert.equal(codeOf(op({ plan: w.PL, viewer: V("dave") })), "NO_SUCH_PLAN");
  assert.equal(codeOf(op({ plan: w.PL })), "NO_SUCH_PLAN", "no viewer stamped, nothing answered");
});

test("R14: statusReportSave's from records that the text began as the assistant's draft, labelled machine work; the report kept is the member's", () => {
  const w = world();
  const save = (/** @type {ReportArgs} */ extra = {}) => w.pw.statusReportSave({ plan: w.PL, text: "Where we are, in my words.", author: V("alice"), viewer: V("alice"), ...extra });
  const r = save({ from: { assistant: true, as_of: "2026-10-01T12:00:00Z" } });
  assert.equal(r.ok, true, JSON.stringify(r));
  const want = { draft: "assistant", as_of: "2026-10-01T12:00:00Z", label: { ...ASSIST_LABEL } };
  assert.deepEqual(r.from, want);
  assert.deepEqual([r.author, r.text], [V("alice"), "Where we are, in my words."], "the member's report");
  /* the label is shaped as record-grammar's proposalLabel answers, its state that of a machine */
  assert.deepEqual(Object.keys(ASSIST_LABEL).sort(), Object.keys(proposalLabel(ASSISTANT, "plan_option")).sort());
  assert.deepEqual([ASSIST_LABEL.state, ASSIST_LABEL.machine_work], ["machine_proposed", true]);
  assert.doesNotMatch(ASSIST_LABEL.says, /Oakland|Alameda|California|Berkeley/i);
  assert.equal(save({ from: { assistant: true } }).from.as_of, null);
  /* read back as kept; a member's own one-line from (R8) still lands as written; none is never required */
  assert.equal(save({ from: "a note of mine" }).ok, true);
  assert.equal(save().ok, true);
  assert.deepEqual(reportsOf(w.pw, { plan: w.PL, viewer: V("bob") }).reports.map((x) => x.from),
    [want, { ...want, as_of: null }, "a note of mine", null]);
  /* controls: any other from is refused, writing nothing */
  const before = w.count("pw_reports");
  for (const from of [{ assistant: false }, { assistant: true, by: V("bob") }, { assistant: true, as_of: "yesterday" }, {}, ["x"], 7, "a\nb"])
    assert.equal(code(save({ from })), "PLAN_WORK_TEXT_REFUSED", JSON.stringify(from));
  assert.equal(code(save({ from: { assistant: true }, viewer: V("alice"), author: MACHINE })), "MACHINE_CANNOT_PLAN", "the assistant keeps nothing itself");
  assert.equal(w.count("pw_reports"), before);
});

test("R16: a report saved from the assistant's draft is labelled through record-grammar's proposalLabel(by, \"status_report\"); one written by the member alone carries no draft label", () => {
  const w = world();
  const save = (/** @type {ReportArgs} */ extra = {}) => w.pw.statusReportSave({ plan: w.PL, text: "Where we are, in my words.", author: V("alice"), viewer: V("alice"), ...extra });
  const r = save({ from: { assistant: true, as_of: "2026-10-01T12:00:00Z" } });
  assert.equal(r.ok, true, JSON.stringify(r));
  /* the label is record-grammar's, at its one site: its state and sentence the status_report subject's */
  assert.deepEqual(r.from.label, proposalLabel(ASSISTANT, "status_report"));
  assert.deepEqual(ASSIST_LABEL, proposalLabel(ASSISTANT, "status_report"));
  assert.deepEqual([r.from.label.state, r.from.label.machine_work], ["machine_proposed", true]);
  assert.equal(r.from.label.says, PROPOSAL_STATES.status_report.machine_proposed);
  const kept = reportsOf(w.pw, { plan: w.PL, viewer: V("bob") }).reports.at(-1);
  assert.deepEqual(labelOf(kept?.from), proposalLabel(ASSISTANT, "status_report"), "read back with the same label");
  assert.deepEqual([kept?.by, kept?.text], [V("alice"), "Where we are, in my words."], "the report kept stays the member's");
  /* control: a report written by the member alone, with no from or her own one-line from, carries no draft label */
  save();
  save({ from: "my notes of Monday" });
  const mine = reportsOf(w.pw, { plan: w.PL, viewer: V("bob") }).reports.slice(-2);
  assert.deepEqual(mine.map((x) => x.from), [null, "my notes of Monday"]);
  assert.doesNotMatch(JSON.stringify(mine), /machine_proposed|label/);
  /* never published: an outsider reads the plan's reports as absent */
  assert.deepEqual(w.pw.statusReports({ plan: w.PL, viewer: V("dave") }), noSuchPlan(w.PL));
});
