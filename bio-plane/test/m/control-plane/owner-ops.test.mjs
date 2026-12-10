/* R71, R72 (K2560, K2569, K2570, K2458): THE DOOR'S OWN MAP (`owner-ops.mjs`), driven at its interface with recording
   owners: each op calls its owner's service by name, with the fields the act names and the door's stamps read after the
   body, so a body's `by`, `viewer` or `principal` never wins (R29). Negative controls throughout (K874). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { ownerOps as controlPlaneOwnerOps } from "../../../src/store-assembly/owner-ops.mjs";

/** @import { SendObject, Named } from "./harness.mjs" */
/** What an arm hands its owner's service, as the recording owner keeps it, field by field. @typedef {{readonly [field: string]: unknown}} Args */
/** One call a recording owner saw: the service's name and what it was handed. @typedef {{method: string | symbol, args: Args}} Logged */
/** A test's own answers, by service, in place of the recorder's. @typedef {{readonly [method: string]: (args: Args) => unknown}} Answers */
/** What `serve` is given: the address's query, the parsed body and the owner's answers. @typedef {{query?: Named, body?: unknown, answers?: Answers}} Served */

const FORGED = "member:forged-by-caller";
/* A stand-in handed where store-services states the getters of each owner's instance (`OwnerGetters`), though a recording
   owner stands for every one: left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"); it waits
   on store-services. */
/** @param v */
const unstated = (v) => v;
/** The first of a list, which the test relies on there being. @template T @param {readonly T[]} list @returns {T} */
function first(list) {
  const x = list[0];
  assert.ok(x !== undefined, "the list has a first");
  return x;
}
/** The second of a list, which the test relies on there being. @template T @param {readonly T[]} list @returns {T} */
function second(list) {
  const x = list[1];
  assert.ok(x !== undefined, "the list has a second");
  return x;
}
/** An arm's answer's `ok`, read as a plain read gives it (the recording owner's own answer, handed back as the arm answers it).
 *  @param {unknown} v @returns {unknown} */
const okOf = (v) => (typeof v === "object" && v !== null && "ok" in v ? v.ok : undefined);
/** An arm's answer's `reason`, read as `okOf` reads `ok`. @param {unknown} v @returns {unknown} */
const reasonOf = (v) => (typeof v === "object" && v !== null && "reason" in v ? v.reason : undefined);
/* A recording owner: every method answers `{ok: true, method, args}` and is logged. */
/** @param {Answers} [answers] @returns {{log: Logged[], owner: object}} */
function recorder(answers = {}) {
  /** @type {Logged[]} */
  const log = [];
  return { log, owner: new Proxy({}, { get: (_, method) => (/** @type {Args} */ args) => {
    log.push({ method, args });
    const own = typeof method === "string" && Object.hasOwn(answers, method) ? answers[method] : undefined;
    return own ? own(args) : { ok: true, method, args };
  } }) };
}
/* Each getter of `of` answers one shared recorder, and each asking is logged by the getter's name in `asked`, so a test
   sees which owner an op reached. `caseAuthoring` is offered too, so a route through it would be seen (R71, K2656). */
const GETTERS = ["aiUse", "aiRuns", "caseAccount", "caseAuthoring", "review", "legEarning", "capture", "steps",
                 "investigation", "questionExplorer", "actionClocks", "filings", "actionPlans"];
/** @param {Answers | undefined} answers @returns {{of: {readonly [getter: string]: () => object}, log: Logged[], asked: string[]}} */
function owners(answers) {
  const r = recorder(answers);
  /** @type {string[]} */
  const asked = [];
  const of = Object.fromEntries(GETTERS.map((k) => [k, () => { asked.push(k); return r.owner; }]));
  return { of, log: r.log, asked };
}
/** @param {string} op @param {Served} [served] @returns {{out: unknown, log: Logged[], asked: string[]}} */
const serve = (op, { query = {}, body, answers } = {}) => {
  const { of, log, asked } = owners(answers);
  const url = new URL("http://do/" + op);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  /* the arm that serves `op`, which the test relies on there being */
  const arm = Object.entries(controlPlaneOwnerOps(unstated(of), url, body)).find(([k]) => k === op);
  assert.ok(arm, `${op} is an arm of the door's own map`);
  /** @type {unknown} */
  const out = arm[1]();
  return { out, log, asked };
};

/* op → [service, fields the act names, the stamp the service takes and its expected value for `by: member:ann`] */
/** @type {{readonly [op: string]: [string, SendObject]}} */
const ACTS = {
  stepcreate: ["stepCreate", { place: { project: "PRJ-1" }, work: "ask the clerk", byWhen: null, project: "PRJ-1" }],
  stepstart: ["stepStart", { step: "STP-1" }], stepend: ["stepEnd", { step: "STP-1", end: "ended", outcomes: { "INQ-1": "helped" } }],
  stepdelete: ["stepDelete", { step: "STP-1", question: "INQ-1" }], steprefer: ["stepRefer", { step: "STP-1", question: "INQ-1" }],
  stepproduct: ["stepProduct", { step: "STP-1", record: "INFO-1" }], stepwait: ["stepWait", { step: "STP-1", on: { date: "2026-11-02" } }],
  stepwaitremove: ["stepWaitRemove", { wait: 3 }], stepreminder: ["stepReminder", { step: "STP-1", at: "2026-11-02" }],
  stepcostadd: ["stepCostAdd", { step: "STP-1", kind: "fee", amount: "12.50", currency: "USD", what: "copies" }],
  stepcostremove: ["stepCostRemove", { cost: 2 }], costmessage: ["costMessage", { step: "STP-1", text: "split it?" }],
  questionfollow: ["questionFollow", { question: "INQ-1", on: true }],
  stepaccept: ["stepAccept", { proposal: 4, form: "as_proposed" }],
  stepoutcome: ["stepOutcome", { step: "STP-1", question: "INQ-1", outcome: "dead_end" }],
  steplearn: ["stepLearn", { step: "STP-1", text: "the office is closed Fridays" }],
  stepbywhen: ["stepByWhen", { step: "STP-1", byWhen: { date: "2026-12-01", basis: "own" } }],
  milestoneset: ["milestoneSet", { project: "PRJ-1", name: "Hearing", date: "2026-12-01", waitsOn: ["INQ-1"] }],
  milestonerevise: ["milestoneRevise", { milestone: 1, name: "Hearing (moved)" }],
  milestoneremove: ["milestoneRemove", { milestone: 1, reason: "cancelled" }],
  milestoneitemremove: ["milestoneItemRemove", { milestone: 1, item: "INQ-1", reason: "answered" }],
  milestonereminder: ["milestoneReminder", { milestone: 1, at: "2026-11-30" }],
  reportkeep: ["reportKeep", { project: "PRJ-1", text: "where we are" }],
  interviewkeep: ["interviewKeep", { project: "PRJ-1", answers: ["a", "b", "c", "d", "e", "f"] }],
  narrativeclaim: ["narrativeClaim", { project: "PRJ-1", source: { own: true }, text: "the permit lapsed" }],
  claimfindstep: ["claimFindStep", { claim: 1, question: "INQ-1" }],
  claimfound: ["claimFound", { claim: 1, record: "INFO-1", step: "STP-1" }],
  planaccept: ["planAccept", { proposal: 2, form: "as_proposed" }], projectwatch: ["projectWatch", { project: "PRJ-1" }],
  projectclosewithgaps: ["projectCloseWithGaps", { project: "PRJ-1", reason: "abandoned", note: "no one left" }],
  findaccept: ["findAccept", { find: "F-1", question: "INQ-1", form: "as_proposed" }],
  findmute: ["findMute", { find: "F-1", question: "INQ-1" }],
};

test("R71 (K2560, K2570): each act of steps, investigation and question-explorer calls its owner's service by name with the fields the act names and `by` the door's, never the body's; a machine arm's `run` and a caller's `at` or `viewer` do not cross (negative control: the founder's `admin` is handed as `member:admin`)", () => {
  for (const [op, [method, fields]] of Object.entries(ACTS)) {
    const { out, log } = serve(op, { query: { by: "member:ann", viewer: FORGED },
                                     body: { ...fields, by: FORGED, viewer: FORGED, run: "RUN-forged", ...(fields.at ? {} : { at: "1999-01-01" }) } });
    assert.equal(okOf(out), true, op);
    assert.deepEqual(log, [{ method, args: { ...fields, by: "member:ann" } }], op);
  }
  const { log } = serve("stepstart", { query: { by: "admin" }, body: { step: "STP-1" } });
  assert.equal(first(log).args.by, "member:admin");
  const machine = serve("stepstart", { query: { by: "class:ai/agent-1" }, body: { step: "STP-1" } });
  assert.equal(first(machine.log).args.by, "class:ai/agent-1", "a machine stamp is handed as it is, for the owner to refuse");
});

/** @type {{readonly [op: string]: [string, Named]}} */
const READS = {
  stepslike: ["stepsLike", { work: "ask the clerk" }], stepproposals: ["stepProposals", { after: "5", limit: "10" }],
  costmessages: ["costMessages", {}], questionfollowstate: ["following", { question: "INQ-1" }],
  stepproducts: ["productsOf", { step: "STP-1" }], recordsteps: ["stepsOf", { record: "INFO-1" }],
  milestones: ["milestonesOf", { project: "PRJ-1" }], reportdraft: ["reportDraft", { project: "PRJ-1", question: "INQ-1" }],
  reports: ["reportsOf", { project: "PRJ-1" }], interview: ["interviewOf", { project: "PRJ-1" }],
  interviewform: ["interviewForm", { project: "PRJ-1" }], claims: ["claimsOf", { project: "PRJ-1" }],
  investigationproposals: ["planProposals", { project: "PRJ-1" }], quietstate: ["quietState", { project: "PRJ-1" }],
  projectstanding: ["projectStanding", { project: "PRJ-1" }],
};

test("R71 (K2560, K2570): each read calls its owner's service by name with the fields from the address and `viewer` the door's, never the caller's (negative control: a body's `viewer` loses to the stamp)", () => {
  for (const [op, [method, fields]] of Object.entries(READS)) {
    const { log } = serve(op, { query: { ...fields, viewer: "member:ann" }, body: { viewer: FORGED } });
    assert.deepEqual(log, [{ method, args: { ...fields, viewer: "member:ann" } }], op);
  }
});

test("R71: `steps` reads one step by its id, else a question's, a project's or the group's steps, by the viewer's sight (negative control: no caller's viewer)", () => {
  /** @type {Array<[Named, string]>} */
  const cases = [[{ step: "STP-1" }, "step"], [{ question: "INQ-1" }, "stepsOn"], [{ project: "PRJ-1" }, "stepsIn"], [{}, "stepsOfGroup"]];
  for (const [query, method] of cases) {
    const { log } = serve("steps", { query: { ...query, viewer: "member:ann" }, body: { viewer: FORGED } });
    assert.equal(first(log).method, method);
    assert.equal(first(log).args.viewer, "member:ann");
  }
});

test("R71 (K2570): `finddoors` answers the find's doors to the member it was offered to, and a find not offered to her as absent, in question-explorer's own words, writing nothing (negative control: an offered find's doors are answered)", () => {
  const offered = serve("finddoors", { query: { find: "F-1", question: "INQ-1", viewer: "member:ann" },
                                       answers: { findDoors: () => ({ find: "F-1", question: "INQ-1", doors: ["accept"] }) } });
  assert.deepEqual(offered.out, { find: "F-1", question: "INQ-1", doors: ["accept"] });
  const absent = serve("finddoors", { query: { find: "F-9", question: "INQ-1", viewer: "member:ann" },
                                      answers: { findDoors: () => null, findMute: (a) => ({ ok: false, reason: "EXPLORE_NO_SUCH_FIND", args: a }) } });
  assert.equal(reasonOf(absent.out), "EXPLORE_NO_SUCH_FIND");
  assert.equal(second(absent.log).args.by, null, "asked as no one, so nothing is muted");
});

test("R71 (K2569): the ops whose owners export no arm call their services by name, stamps read after the body (`by` bare where the owner compares a member id; `viewer`, `principal` and `actor` the door's) (negative controls: the body's forged stamps lose)", () => {
  const q = { by: "member:ann", viewer: "member:ann", principal: "member:ann" };
  const forged = { by: FORGED, viewer: FORGED, proposedBy: FORGED, principalPlane: FORGED, actor: FORGED };
  /** @type {{readonly [op: string]: [string, SendObject]}} */
  const want = {
    aiestimate: ["estimate", { owner: "member:ann", use: "run", count: 2, viewer: "member:ann" }],
    aiactual: ["actualOf", { run: "RUN-1", viewer: "member:ann" }],
    grouptestresults: ["groupTestResults", { part: "explore", viewer: "member:ann" }],
    accountdrafts: ["accountDrafts", { case: "CASE-1", viewer: "member:ann" }],
    approvalruleset: ["approvalRuleSet", { approvers: ["bea"], by: "ann" }],
    caseapprove: ["caseApprove", { case: "CASE-1", edition: "1", docSha: "d", reason: "fine", by: "ann" }],
    projectsshownon: ["projectsShownOn", { id: "INQ-1", viewer: "member:ann" }],
  };
  for (const [op, [method, args]] of Object.entries(want)) {
    const { log } = serve(op, { query: q, body: { ...args, ...forged } });
    assert.equal(first(log).method, method, op);
    for (const [k, v] of Object.entries(args)) assert.deepEqual(first(log).args[k], v, `${op}.${k}`);
  }
  let { log } = serve("stepsrunai", { query: q, body: { steps: ["STP-1"], mode: "investigate", ...forged } });
  assert.deepEqual([first(log).method, first(log).args.principalPlane, first(log).args.actor, first(log).args.viewer, first(log).args.steps],
                   ["openMany", "member:ann", "member:ann", "member:ann", ["STP-1"]]);
  ({ log } = serve("grouptestset", { query: q, body: { part: "explore", matter: "m", answers: "a", ...forged } }));
  assert.deepEqual([first(log).method, first(log).args.by, first(log).args.part], ["groupTestSet", "member:ann", "explore"]);
  ({ log } = serve("accountpropose", { query: q, body: { case: "CASE-1", framing: "f", text: "t", ...forged } }));
  assert.deepEqual([first(log).method, first(log).args.proposedBy, first(log).args.viewer, first(log).args.case], ["accountPropose", "ann", "member:ann", "CASE-1"]);
  ({ log } = serve("reviewcomments", { query: { ...q, case: "CASE-1", edition: "2" }, body: { viewer: FORGED } }));
  assert.deepEqual([first(log).method, first(log).args.viewer, first(log).args.draft], ["reviewCommentsFor", "member:ann", null], "`draft` optional");
  ({ log } = serve("reviewcomments", { query: { ...q, case: "CASE-1", draft: "DRAFT-1" } }));
  assert.equal(first(log).args.draft, "DRAFT-1");
});

test("R72 (capture R86; T42, K2631, K2656): `captureupload` hands the request's raw body to capture's `uploadCapture` as `bytes`, unread, its words from the address and `by` the door's, and passes no `within` — one in the address reaches nothing (negative controls: nothing but the bytes is taken from the body; the other words of the same address do cross)", () => {
  const stream = new ReadableStream();
  const { log, asked } = serve("captureupload", { query: { by: "ann", statement: "she gave it to me", name: "a.pdf", within: "PRJ-1" }, body: stream });
  assert.deepEqual([log.length, first(log).method, asked], [1, "uploadCapture", ["capture"]]);
  assert.equal(first(log).args.bytes, stream);
  assert.deepEqual(Object.keys(first(log).args).sort(), ["by", "bytes", "ledger", "name", "statement"], "exactly the four fields capture R86 takes from a request");
  assert.deepEqual([first(log).args.by, first(log).args.statement, first(log).args.name], ["ann", "she gave it to me", "a.pdf"]);
  assert.equal("within" in first(log).args, false, "a `within` in the address reaches nothing");
  /* without a `within` in the address the call is the same: the address never decides it */
  const plain = serve("captureupload", { query: { by: "ann", statement: "s", name: "a.pdf" }, body: stream });
  assert.deepEqual(Object.keys(first(plain.log).args).sort(), Object.keys(first(log).args).sort());
});

test("R71 (T42; N839, K2656; case-account R1, R3): `accountpropose` and `accountdrafts` are asked of `case-account` itself through `of.caseAccount()`, never through `case-authoring`'s pass-through; `proposedBy` the door's bare `by` and `viewer` the door's, the body's forged copies losing (negative control: the getters' log shows `caseAuthoring` never asked, and a neighbouring op still reaches its own owner)", () => {
  const forged = { by: FORGED, viewer: FORGED, proposedBy: FORGED };
  const p = serve("accountpropose", { query: { by: "member:ann", viewer: "member:ann" }, body: { case: "CASE-1", framing: "time_order", text: "t", ...forged } });
  assert.deepEqual([p.asked, p.log.map((l) => l.method)], [["caseAccount"], ["accountPropose"]]);
  assert.deepEqual([first(p.log).args.proposedBy, first(p.log).args.viewer, first(p.log).args.case, first(p.log).args.framing], ["ann", "member:ann", "CASE-1", "time_order"]);
  const d = serve("accountdrafts", { query: { case: "CASE-1", viewer: "member:ann" }, body: forged });
  assert.deepEqual([d.asked, d.log.map((l) => l.method), first(d.log).args], [["caseAccount"], ["accountDrafts"], { case: "CASE-1", viewer: "member:ann" }]);
  /* negative control: an op of another owner reaches that owner's getter, so the log above names the owner truly */
  assert.deepEqual(serve("caseapprove", { query: { by: "member:ann", case: "CASE-1" } }).asked, ["review"]);
});

test("R71 (steps R9): the store-internal `capturestepproduct` ties a landed capture to a step the member may see through `recordProduct`, and a step she may not see ties nothing, answered as steps answers it (negative control)", () => {
  const sha = "b".repeat(64);
  const seen = serve("capturestepproduct", { query: { viewer: "member:ann", by: "member:ann" }, body: { step: "STP-1", capture: sha } });
  assert.deepEqual(seen.log.map((l) => l.method), ["step", "recordProduct"]);
  assert.deepEqual(second(seen.log).args, { step: "STP-1", record: { kind: "capture", id: sha }, by: "member:ann" });
  const unseen = serve("capturestepproduct", { query: { viewer: "member:bea", by: "member:bea" }, body: { step: "STP-1", capture: sha },
                                               answers: { step: () => ({ ok: false, reason: "NO_SUCH_STEP" }) } });
  assert.deepEqual([reasonOf(unseen.out), unseen.log.map((l) => l.method)], ["NO_SUCH_STEP", ["step"]]);
});

test("R79 (T47; K3145; action-clocks R2): `clockpropose` calls action-clocks' `clockPropose` by name, through `of.actionClocks()`, with the body's or the address's `target` and `rule`, `proposer` and `viewer` the door's stamps, never the body's (negative control: a forged body proposer and viewer lose; no other owner is asked)", () => {
  /** @type {Array<[Named, SendObject]>} */
  const asks = [[{ target: "ACT-1", rule: "r-30" }, {}], [{}, { target: "ACT-1", rule: "r-30" }]];
  for (const [query, body] of asks) {
    const { log, asked } = serve("clockpropose", { query: { ...query, proposer: "ann", viewer: "member:ann" },
                                                   body: { ...body, proposer: FORGED, viewer: FORGED } });
    assert.deepEqual(asked, ["actionClocks"]);
    assert.deepEqual(log, [{ method: "clockPropose", args: { target: "ACT-1", rule: "r-30", proposer: "ann", viewer: "member:ann" } }]);
  }
});

test("R110 (T51; K4073; screens-action R30): `approvedunsent` calls filings' `approvedUnsent` with the door's `viewer`, and `checkpointsdue` action-plans' `checkpointsDue` with only a `limit`, never an instant the caller sends (controls: a body's `viewer` loses; a `nowMs`, `at` or `now` in the address or body reaches nothing; no limit passes none)", () => {
  const a = serve("approvedunsent", { query: { viewer: "member:ann" }, body: { viewer: FORGED } });
  assert.deepEqual(a.asked, ["filings"]);
  assert.deepEqual(a.log, [{ method: "approvedUnsent", args: { viewer: "member:ann" } }]);
  const c = serve("checkpointsdue", { query: { limit: "5", nowMs: "1", at: "2020-01-01", now: "1" }, body: { nowMs: 1, limit: 7 } });
  assert.deepEqual(c.asked, ["actionPlans"]);
  assert.deepEqual(c.log, [{ method: "checkpointsDue", args: { limit: 7 } }]);
  assert.deepEqual(serve("checkpointsdue").log, [{ method: "checkpointsDue", args: {} }]);
});
