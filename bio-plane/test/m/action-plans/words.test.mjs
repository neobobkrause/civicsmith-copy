/* action-plans R36 (DEC-114): every member-facing sentence the module answers calls what a plan addresses a "matter",
   never a "subject": its refusals' translations and details, R19's checks, R32's disclosure and what R37 answers, with
   the plan's other sentences (`says`, `why`, `informs`). The internal names stay: the `subject` keys, the codes and the
   ops. Each code this module mints is driven at the interface, each of its detail's variants with it, and every answer
   is read; a refusal relayed from another module carries that module's words, not this one's. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, opened, option, choose, V, MACHINE, AGENT, RUN_PRINCIPAL, OFFICE, DAY, present } from "./fixture.mjs";
import { ACTION_PLAN_CHECKS, DISCLOSURE, actionPlansOps } from "../../../src/action-plans/index.mjs";
import { isObj, isList } from "../../../src/action-plans/values.mjs";
/** @import { Answer, PlanRead, PlanOpenArgs, PlanSubjectArgs, OptionAddArgs, OptionProposeArgs, CheckpointRecordArgs, OptionStartArgs, ScenarioActArgs, PlanPauseArgs } from "../../../src/action-plans/index.mjs" */

const SENTENCES = ["translation", "detail", "says", "why", "disclosure", "informs"];
const SUBJECT = /\bsubjects?\b/i;
/** @param {string} code */
const mine = (code) => Object.prototype.hasOwnProperty.call(ACTION_PLAN_CHECKS, code);

/* Every sentence under a member-facing key, with where it was found; a refusal another module minted is its own. */
/** @param {unknown} x @param {string} [path] @param {[string, string][]} [out] @returns {[string, string][]} */
function sentences(x, path = "", out = []) {
  if (isList(x)) x.forEach((v, i) => sentences(v, `${path}[${i}]`, out));
  else if (isObj(x)) {
    if (x.ok === false && typeof x.code === "string" && !mine(x.code)) return out;
    for (const [k, v] of Object.entries(x)) {
      if (SENTENCES.includes(k) && typeof v === "string") out.push([`${path}.${k}`, v]);
      else sentences(v, `${path}.${k}`, out);
    }
  }
  return out;
}
/** @param {readonly unknown[]} answers @returns {[string, string][]} */
const offending = (answers) => answers.flatMap((a) => sentences(a)).filter(([, s]) => SUBJECT.test(s));
/** The act's answer as it succeeded; a refusal fails here, where reading its members would.
 *  @template {{ ok: true }} T @param {Answer<T>} r @returns {T} */
const answered = (r) => { assert.ok(r.ok, "the act answers"); return r; };
/** A kept answer that is a plan's read, as the scan finds one: answered, its subjects listed, with its history.
 *  @param {unknown} r @returns {r is PlanRead} */
const isRead = (r) => isObj(r) && r.ok === true && isList(r.subjects) && !!r.history;

// fixtures-generic: SOMEONE_ELSES
test("R36: the words scan finds a sentence calling a matter a subject, and leaves codes, keys and other modules' refusals alone (negative control)", () => {
  assert.deepEqual(offending([{ ok: false, code: "SUBJECT_MALFORMED", detail: "that subject is not one the plan is about" }]),
    [[".detail", "that subject is not one the plan is about"]]);
  assert.deepEqual(offending([{ ok: false, reason: "PLAN_NO_SUBJECT", code: "PLAN_NO_SUBJECT", detail: "a plan is about 1 to 50 matters" },
    { liveness: { state: "subject_removed" }, subjects: [{ kind: "inquiry" }], check: "subjects_not_live" },
    { ok: false, code: "SOMEONE_ELSES", detail: "the subject of another module's sentence" }]), []);
});

test("R36: every translation of this module's rows says matter, never subject", () => {
  const rows = Object.entries(ACTION_PLAN_CHECKS);
  assert.ok(rows.length >= 56);
  for (const [code, row] of rows) assert.equal(SUBJECT.test(row.translation), false, `${code}: ${row.translation}`);
  assert.equal(DISCLOSURE("RUN-1", "planning@1").match(SUBJECT), null);
});

test("R36: every refusal this module mints, each detail's variants with it, and every sentence the reads, the checks, the disclosure and the preview answer, say matter, never subject; the internal names stay", async () => {
  const w = seeded();
  /** @type {unknown[]} */
  const said = [];
  /** @template T @param {T} r @returns {T} */
  const keep = (r) => { said.push(r); return r; };
  /** @param {PlanOpenArgs} [extra] */
  const o = (extra = {}) => keep(w.ap.planOpen({ project: w.P, subjects: [w.SI, w.S1], title: "Words", author: V("bob"), viewer: V("bob"), ...extra }));
  /* R1: opening */
  o({ author: MACHINE, viewer: MACHINE }); o({ title: "" }); o({ subjects: [] }); o({ subjects: [{ kind: "wish" }] }); o({ subjects: [w.SI, w.SI] });
  o({ subjects: [{ kind: "outcome", determination: w.D, standard: "STD-2026-0999-z" }] });
  o({ subjects: [{ kind: "inquiry", inquiry: "INQ-2026-0999-x" }] });
  o({ subjects: [{ kind: "inquiry", inquiry: w.inquiry([w.Q]) }] });
  w.join(w.Q, "bob");
  o({ subjects: [{ kind: "outcome", determination: w.determine({ project: w.Q, outcomes: [{ standard: "S", outcome: "noncompliant" }] }), standard: "S" }] });
  o({ subjects: [{ kind: "inquiry", inquiry: w.inquiry([w.P], "dismissed") }] });
  const old = w.determine({ project: w.P, outcomes: [{ standard: "S", outcome: "noncompliant" }] });
  w.supersede(old, w.D);
  o({ subjects: [{ kind: "outcome", determination: old, standard: "S" }] });
  const opened1 = o();
  assert.equal(opened1.ok, true);
  w.PL = opened1.id;
  o();
  /* R4: matters added and removed */
  /** @param {"add" | "remove"} kind @param {PlanSubjectArgs} extra */
  const sub = (kind, extra) => keep(w.ap[kind === "add" ? "planSubjectAdd" : "planSubjectRemove"]({ plan: w.PL, reason: "r", author: V("bob"), viewer: V("bob"), ...extra }));
  sub("add", { subject: w.S2, reason: "" }); sub("add", { subject: w.S2, author: MACHINE, viewer: MACHINE }); sub("add", { subject: w.S2, plan: "PLN-2026-0999-plan" });
  sub("add", { subject: w.S2 }); sub("remove", { subject: w.S3 }); sub("remove", { subject: w.S2 });
  /* R9–R12: options */
  /** @param {OptionAddArgs} [extra] */
  const add = (extra = {}) => keep(w.ap.optionAdd({ plan: w.PL, summary: "Write", category: "awareness", subjects: [w.S1], author: V("bob"), viewer: V("bob"), ...extra }));
  add({ author: MACHINE, viewer: MACHINE }); add({ summary: "" }); add({ detail: "x".repeat(5001) }); add({ category: "x" }); add({ subjects: [] }); add({ subjects: [w.S3] });
  add({ addressee: { state: "named", name: "A Person" } }); add({ addressee: { state: "named", kind: "press", role: "", organisation: "" } }); add({ dates: [{ date: "2026-13-01", basis: "b" }] }); add({ tier: 1 });
  add({ category: "legal", tier: 9 }); add({ lobbying: true }); add({ budget: 1 }); add({ author: V("carol"), viewer: V("carol") });
  const a = add({ subjects: [w.SI, w.S1], addressee: OFFICE, dates: [{ date: "2026-09-01", basis: "the order" }] }).option;
  const b = add({ subjects: [w.SI], addressee: OFFICE, lobbying: true, enforces: w.S1 }).option;
  keep(w.ap.optionRevise({ plan: w.PL, option: "opt-99", reason: "r", author: V("bob"), viewer: V("bob") }));
  /* R11, R31: proposals */
  /** @param {OptionProposeArgs} [extra] */
  const prop = (extra = {}) => w.ap.optionPropose({ plan: w.PL, summary: "P", category: "other", subjects: [w.S1], why: "w", author: V("bob"), viewer: V("bob"),
                                                    proposer: V("bob"), ...extra }).then((r) => keep(r));
  await prop({ proposer: undefined }); await prop({ why: "" });
  const p = await prop();
  keep(w.ap.optionAdopt({ proposal: "PLN-x/proposal/9", author: V("bob"), viewer: V("bob") }));
  keep(w.ap.optionAdopt({ proposal: answered(p).proposal.id, author: V("bob"), viewer: V("bob") }));
  keep(w.ap.optionAdopt({ proposal: answered(p).proposal.id, author: V("bob"), viewer: V("bob") }));
  /** @param {unknown} run @param {OptionProposeArgs} [extra] */
  const machine = (run, extra = {}) => prop({ proposer: AGENT, principal: RUN_PRINCIPAL, viewer: MACHINE, run, sources: [w.D], ...extra });
  const opening = w.openRun({ plan: w.PL, project: w.P, proposals: 1 });
  if (opening === null || opening === undefined) throw new TypeError(`Cannot destructure property 'run' of ${opening}`);
  const { run } = opening;
  await machine(undefined);
  /* the run opened is held under its id; an open that opened none fails here, where setting its status would */
  if (typeof run !== "string") throw new TypeError(`Cannot set properties of undefined (setting 'status'): no run ${typeof run}`);
  present(w.runs.get(run), "status").status = "stopped"; await machine(run); present(w.runs.get(run), "status").status = "running";
  const checking = w.openRun({ plan: w.PL, project: w.P, mode: "check" });
  if (checking === null || checking === undefined) throw new TypeError(`Cannot read properties of ${checking} (reading 'run')`);
  await machine(checking.run);
  await machine(run, { sources: [] }); await machine(run, { sources: ["CONF-2026-0999-x"] });
  const mp = await machine(run);
  assert.equal(mp.ok, true, JSON.stringify(mp));
  await machine(run);
  keep(w.ap.optionAdopt({ proposal: mp.proposal.id, author: V("bob"), viewer: V("bob") }));
  /* R13, R29: dispositions */
  /** bob choosing `a`, but for the members a call changes.
   *  @param {{ options?: unknown, disposition?: unknown, author?: string, viewer?: string }} extra */
  const dispose = ({ options = [a], disposition = "chosen", author = V("bob"), viewer = V("bob") }) =>
    keep(w.ap.optionDispose({ plan: w.PL, options, disposition, author, viewer }));
  dispose({ author: MACHINE, viewer: MACHINE }); dispose({ disposition: "maybe" }); dispose({ options: [] }); dispose({ options: ["opt-99"] }); dispose({ disposition: "declined" });
  dispose({});
  /* R14–R16: scenarios and checkpoints */
  /** bob setting scenario 1, "S", to `phases`, but for the members a call changes.
   *  @param {unknown} phases @param {{ scenario?: unknown, name?: unknown, author?: string, viewer?: string }} [extra] */
  const set = (phases, { scenario = 1, name = "S", author = V("bob"), viewer = V("bob") } = {}) =>
    keep(w.ap.scenarioSet({ plan: w.PL, scenario, name, phases, author, viewer }));
  /** @param {{ readonly [field: string]: unknown }} [extra] */
  const ph = (extra = {}) => ({ id: "p", name: "P", options: [a], starts: "plan_start", ...extra });
  set([ph()], { author: MACHINE, viewer: MACHINE }); set([ph()], { scenario: 0 }); set([ph()], { name: "" }); set([]);
  /** @type {{ readonly [field: string]: unknown }[]} */
  const BAD = [{ id: "" }, { name: "" }, { options: "x" }, { starts: "whenever" },
               { starts: { when_subject: { kind: "wish" }, reaches: "resolved" } },
               { starts: { when_subject: w.S1, reaches: "stage" } }, { starts: { when_subject: w.S1, reaches: "resolved", stage: 2 } },
               { checkpoint: { after_days: 0 } }, { condition: "" }, { branches: { met: "p" } }, { branches: { maybe: "p" }, checkpoint: { after_days: 1 } }];
  for (const bad of BAD)
    set([ph(bad)]);
  set([ph(), ph({ id: "p" })]);
  set([ph({ options: [b] })]);
  set([ph(), { id: "q", name: "Q", options: [], starts: { after: "nope" } }]);
  set([ph(), { id: "q", name: "Q", options: [], starts: { when_subject: w.S3, reaches: "resolved" } }]);
  set([ph(), { id: "q", name: "Q", options: [], starts: { branch_of: "p", when: "met" } }]);
  set([ph({ checkpoint: { after_days: 1 }, branches: { met: "nope" } })]);
  set([{ id: "x", name: "X", options: [], starts: { after: "y" } }, { id: "y", name: "Y", options: [], starts: { after: "x" } }]);
  set([ph({ checkpoint: { after_days: 1 }, condition: "They answered" }),
       { id: "q", name: "Q", options: [], starts: { when_subject: w.S1, reaches: "stage", stage: 5 }, checkpoint: { after_days: 1 } }]);
  /** @param {CheckpointRecordArgs} extra */
  const judge = (extra) => keep(w.ap.checkpointRecord({ plan: w.PL, scenario: 1, phase: "p", judged: "met", author: V("bob"), viewer: V("bob"), ...extra }));
  judge({ author: MACHINE, viewer: MACHINE }); judge({ scenario: 2 }); judge({ phase: "z" }); judge({ judged: "maybe" }); judge({ note: "x".repeat(501) });
  judge({}); judge({ phase: "q" });
  w.clock.now = new Date(Date.parse(w.clock.now) + 2 * DAY).toISOString().replace(/\.\d{3}Z$/, "Z");
  judge({}); judge({});
  set([ph({ checkpoint: { after_days: 1 } })], { scenario: 2 });
  /* R18, R37: starting, and its preview */
  /** @param {OptionStartArgs} extra @returns {OptionStartArgs} */
  const startArgs = (extra) => ({ plan: w.PL, option: a, kind: "other", author: V("bob"), viewer: V("bob"), why_first: "A deadline comes first", ...extra });
  /* R42: an outward step ahead of the documentation, with no reason given */
  keep(w.ap.optionStartPreview(startArgs({ why_first: undefined }))); keep(w.ap.optionStart(startArgs({ why_first: undefined })));
  /** @type {OptionStartArgs[]} */
  const starts = [{ author: MACHINE, viewer: MACHINE }, { option: "opt-99" }, { contact: "nobody" }, { kind: "summon_dragons" }, {}];
  for (const extra of starts) {
    keep(w.ap.optionStartPreview(startArgs(extra)));
    keep(w.ap.optionStart(startArgs(extra)));
  }
  keep(w.ap.optionStartPreview(startArgs({}))); keep(w.ap.optionStart(startArgs({})));
  keep(w.ap.optionStartPreview(startArgs({ option: b }))); keep(w.ap.optionStart(startArgs({ option: b })));
  /* R39, R40 (T45): scenarios set aside and restored, the plan paused and resumed */
  /** @param {"scenarioSetAside" | "scenarioRestore"} kind @param {ScenarioActArgs} extra */
  const aside = (kind, extra) => keep(w.ap[kind]({ plan: w.PL, scenario: 2, reason: "r", author: V("bob"), viewer: V("bob"), ...extra }));
  aside("scenarioSetAside", { author: MACHINE, viewer: MACHINE }); aside("scenarioSetAside", { scenario: 9 }); aside("scenarioRestore", {});
  aside("scenarioSetAside", {}); aside("scenarioSetAside", {});
  /** @param {"planPause" | "planResume"} kind @param {PlanPauseArgs} extra */
  const pause = (kind, extra) => keep(w.ap[kind]({ id: w.PL, reason: "r", author: V("bob"), viewer: V("bob"), ...extra }));
  pause("planResume", {}); pause("planPause", { look_again: "soon" }); pause("planPause", { author: MACHINE, viewer: MACHINE }); pause("planPause", {});
  pause("planPause", {}); pause("planResume", {});
  /* R41: an offer the plan does not stand ready to make */
  keep(w.ap.optionAdopt({ plan: w.PL, offer: { subject: w.S2, kind: "chance_to_fix" }, author: V("bob"), viewer: V("bob") }));
  /* R30, R34: the run check and the tray */
  const check = present(w.reg.checks.find((c) => c.mode === "plan"), "fn").fn;
  keep(check({ contextType: "project", contextId: w.Q, plan: w.PL, actor: V("bob"), viewer: V("bob") }));
  keep(w.ap.planProposals({ plan: w.PL, run: "RUN-404", viewer: V("bob") }));
  keep(w.ap.planProposals({ plan: w.PL, run, viewer: V("bob") }));
  /* R21: the project's kinds of work */
  keep(w.reviseProject(w.P, "Budget watch", ["work_kinds: [reporting, lobbying]"], V("alice")));
  keep(w.reviseProject(w.P, "Budget watch", ["work_kinds: [reporting]"], MACHINE));
  /* R27: the plan's record, written outside its acts, and one that cannot be extended in place */
  const head = present(w.record.head(w.PL), "bundleSha");
  const PL = w.PL;   /* the plan opened above, as w.PL holds it from here on */
  /** @param {string} author */
  const raw = (author) => keep(w.promotion.promote({ bundleId: w.PL, base: head.bundleSha, snapKey: `raw-${author}`, author,
    files: [{ path: "bundle.md", text: w.text(PL) + "\nedited\n" }], meta: { object_type: "action_plan" } }));
  raw(MACHINE); raw(V("bob"));
  /* R6–R8, R19, R32, R35: the reads, with checks, liveness, support and the disclosure all answering */
  w.setInquiryState(w.I, "concluded");
  w.standard("STD-2026-0001-a");
  keep(w.ap.planRead({ id: w.PL, viewer: V("bob") }));
  keep(w.ap.planRead({ id: w.PL, viewer: V("dave") }));
  keep(w.ap.plansFor({ viewer: V("bob") }));
  keep(w.ap.checkpointsDue({}));
  /* R20: closing, then every act a closed plan refuses */
  keep(w.ap.planClose({ id: w.PL, reason: "done", author: MACHINE, viewer: MACHINE }));
  keep(w.ap.planClose({ id: w.PL, reason: "done", note: "x".repeat(4001), author: V("bob"), viewer: V("bob") }));
  keep(w.ap.planClose({ id: w.PL, author: V("bob"), viewer: V("bob") }));
  keep(w.ap.planClose({ id: w.PL, reason: "done", author: V("bob"), viewer: V("bob") }));
  keep(w.ap.planClose({ id: w.PL, reason: "done", author: V("bob"), viewer: V("bob") }));
  /* the record's own refusal of an act that cannot extend the plan's document (R27): a plan whose log section is gone */
  const w2 = seeded();
  const PL2 = opened(w2).id;   /* the plan opened, as `opened` holds it in w2.PL */
  const text = present(w2.text(PL2), "replace").replace("## Plan Log", "## Not The Log");
  w2.record.transact(() => w2.record.commit({ bundleId: PL2, type: "action_plan", title: PL2, project: null, snapKey: "broken",
    kind: "promotion", base: present(w2.record.head(PL2), "bundleSha").bundleSha, author: V("bob"), writer: null, operation: null,
    files: [{ path: "bundle.md", text, sha256: "0".repeat(64), bytes: text.length }], state: "open", priorState: null,
    group: "test-group", created: w2.clock.now, lastUpdated: w2.clock.now, criticality: null, at: w2.clock.now }));
  keep(w2.ap.planSubjectAdd({ plan: PL2, subject: w2.S2, reason: "r", author: V("bob"), viewer: V("bob") }));
  /* a provider this host was not given */
  const w3 = seeded({ omit: ["conformance"] });
  keep(w3.ap.planOpen({ project: w3.P, subjects: [w3.S1], title: "t", author: V("bob"), viewer: V("bob") }));

  /* Every code this module mints was answered here, but the one no act can reach: PLAN_HISTORY_REWRITTEN guards the log
     against an act that rewrote it, and every act only appends (R27's own test). Its translation is read above. */
  const codes = new Set(said.flatMap((r) => {
    /** @type {string[]} */
    const out = [];
    /** @param {unknown} x */
    const walk = (x) => {
      if (isList(x)) x.forEach(walk);
      else if (isObj(x)) { if (x.ok === false && typeof x.code === "string") out.push(x.code); Object.values(x).forEach(walk); }
    };
    walk(r); return out; }));
  const unreached = Object.keys(ACTION_PLAN_CHECKS).filter((c) => !codes.has(c));
  assert.deepEqual(unreached, ["PLAN_HISTORY_REWRITTEN"]);
  /* the reads answered their sentences: checks, liveness, the disclosure, the preview */
  const all = sentences(said).map(([, s]) => s).join("\n");
  const SUGGESTED = present(DISCLOSURE("RUN", "planning@1").split(" in run")[0], "split");   /* a split's first piece is always there */
  for (const words of ["no longer live", "suspected matter", SUGGESTED, "a check informs", "a preview of starting",
                       "when_subject names a matter of the plan", "that matter is not one the plan is about"])
    assert.ok(all.includes(words), words);
  assert.deepEqual(offending(said), [], "no member-facing sentence calls a matter a subject");
  /* the internal names stay: keys, codes, states and ops */
  const read = present(said.find(isRead), "subjects");
  assert.ok(read.subjects.every((s) => "subject" in s));
  assert.ok(read.options.some((x) => x.subjects_liveness.some((l) => l.liveness.state !== undefined)));
  assert.ok(codes.has("PLAN_NO_SUBJECT") && codes.has("SUBJECT_MALFORMED") && codes.has("OPTION_NO_SUBJECT"));
  assert.ok(read.history.some((h) => h.kind === "subject_add") && read.history.some((h) => h.kind === "subject_remove"));
  const ops = Object.keys(actionPlansOps(w.ap, new URL("https://plane.test/"), {}));
  assert.ok(ops.includes("plansubjectadd") && ops.includes("plansubjectremove"));
});
