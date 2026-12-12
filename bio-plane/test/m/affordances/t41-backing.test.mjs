/* affordances: R19's backing for every op op-grades' `t41.mjs` grades `reasoned` (its R30; K2560, K2569, K2570), each
   driven at its owning module's own interface over that module's own fixture, as t36-backing.test.mjs drives T36's: called
   well-formed but without its authored reason, it is refused with its owner's code, which is in JUSTIFICATION_REFUSALS;
   called with it, it is accepted. The last test holds the list driven here to the ops `t41.mjs` grades `reasoned`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { JUSTIFICATION_REFUSALS, RUNGS } from "../../../src/op-grades/index.mjs";
import { T41_RUNGS } from "../../../src/op-grades/t41.mjs";
/* Every op t41.mjs grades, written out so each of its rungs is read by a name the checker reads (S3); the list test
   holds it to t41.mjs's own keys. */
/** @type {Array<keyof typeof T41_RUNGS>} */
const T41_OPS = ["projectaikeepaway", "milestoneremove", "milestoneitemremove", "projectclosewithgaps",
  "hypothesissetaside", "guidereview", "guideretire", "stepaccept", "stepcreate", "stepstart", "stepend", "stepwait",
  "stepwaitremove", "stepcostadd", "stepcostremove", "questionfollow", "stepsrunai", "milestoneset",
  "milestonerevise", "hypothesistakeup", "noteshare", "noteunshare", "approvalruleset", "actionseekspropose",
  "stepoutcome", "stepbywhen", "guidepropose"];

/* Each op driven below, by its owner, is recorded as it is driven; the last test holds the set to t41.mjs. */
/** @type {Set<string>} */
const DRIVEN = new Set();

/** What an owner's answer carries under `ok`, `code` and `reason`, each as a plain read of it gives it.
 *  @param {object} a */
const readOf = (a) => ({ ok: "ok" in a ? a.ok : undefined, code: "code" in a ? a.code : undefined,
                         reason: "reason" in a ? a.reason : undefined });

/* The backing of one op: graded `reasoned`; without its reason refused with `code`, in the family; with it accepted. */
/** @param {string} op the op driven, written out at each call @param {string} code its owner's refusal
 *  @param {object} refused the owner's answer without the reason @param {object} accepted its answer with it */
function backed(op, code, refused, accepted) {
  DRIVEN.add(op);
  assert.equal(RUNGS[op], "reasoned", op);
  const no = readOf(refused);
  const got = no.code ?? no.reason;
  assert.notEqual(no.ok, true, `${op}: accepted without its reason: ${JSON.stringify(refused).slice(0, 300)}`);
  assert.equal(got, code, `${op}: ${JSON.stringify(refused).slice(0, 300)}`);
  assert.ok(JUSTIFICATION_REFUSALS.includes(got), `${op}: ${got} is not in JUSTIFICATION_REFUSALS`);
  assert.equal(readOf(accepted).ok, true, `${op}: refused with its reason: ${JSON.stringify(accepted).slice(0, 300)}`);
}

/* ---- ai-accounts (its R20, R22; was credentials R57: the account ops moved with the split, N996) ---- */
import * as aaFix from "../ai-accounts/fixture.mjs";

test("R19: ai-accounts' projectaikeepaway, graded `reasoned` (op-grades R30), is refused when turned on without its reason with AI_KEEP_AWAY_NO_REASON (ai-accounts R22, R20's rule), in JUSTIFICATION_REFUSALS, and accepted with it", async () => {
  const w = await aaFix.world().group("ann", "bob");
  w.project("P", "ann");
  /** @param {string} reason the reason as the member gave it */
  const set = (reason) => w.a.projectAiKeepAwaySet({ project: "P", on: true, by: "ann", reason });
  backed("projectaikeepaway", "AI_KEEP_AWAY_NO_REASON", set("  "), set("The case's papers are sealed."));
});

/* ---- investigation (R1, R18) ---- */
import * as invFix from "../investigation/fixture.mjs";

test("R19: investigation's milestoneremove and milestoneitemremove, graded `reasoned` (op-grades R30), are refused without their reason with INVESTIGATION_NO_REASON (investigation R1), in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const w = invFix.world();
  const { ANN, P1, Q1 } = invFix;
  const set = w.inv.milestoneSet({ project: P1, name: "Council vote", date: "2026-11-14", waitsOn: [Q1], by: ANN });
  if (set.ok !== true) assert.fail(JSON.stringify(set).slice(0, 300));
  const { milestone } = set;
  /** @param {string} reason the reason as the member gave it */
  const item = (reason) => w.inv.milestoneItemRemove({ milestone, item: Q1, by: ANN, reason });
  backed("milestoneitemremove", "INVESTIGATION_NO_REASON", item(""), item("We set this question aside."));
  /** @param {string} reason the reason as the member gave it */
  const remove = (reason) => w.inv.milestoneRemove({ milestone, by: ANN, reason });
  backed("milestoneremove", "INVESTIGATION_NO_REASON", remove(" "), remove("The meeting moved."));
});

test("R19: investigation's projectclosewithgaps, graded `reasoned` (op-grades R30), is refused without its enumerated reason with CLOSE_BAD_REASON (investigation R18), in JUSTIFICATION_REFUSALS, and accepted with one", () => {
  const { ANN, P1, Q1, projectMd } = invFix;
  const w = invFix.world();
  w.end(w.step());
  w.progress.set(P1, { ok: true, project: P1, objective: "Know whether the award was proper", computable: true,
                       condition: { progression: "PRG-1", required: { grade: "B" }, satisfied: { share: 100 } }, satisfied: false,
                       matched: 2, meeting: 1, short: [], undetermined: [] });
  /* a project the record holds, so its close is a revision through promotion (investigation's own quiet.test.mjs) */
  const made = w.promotion.promote({ base: null, snapKey: "k-close", author: ANN, meta: { object_type: "project" },
    files: [{ path: "bundle.md", text: projectMd(null, "The Closing Project").split("\n").filter((l) => !l.startsWith("id:")).join("\n") }] });
  assert.equal(made.ok, true, JSON.stringify(made).slice(0, 300));
  const P = made.bundleId;
  w.participant(P, "ann", { owner: true });
  w.drawn.set(P, [{ inquiry: Q1 }]);
  w.gapsOf.set(P, []);
  /** @param {{reason: string, note: string}} [account] the enumerated reason and its note as the member gave them, or none */
  const close = (account) => (account === undefined ? w.inv.projectCloseWithGaps({ project: P, by: ANN }) : w.inv.projectCloseWithGaps({ project: P, by: ANN, reason: account.reason, note: account.note }));
  backed("projectclosewithgaps", "CLOSE_BAD_REASON", close(), close({ reason: "abandoned", note: "Nothing is left to try." }));
});

/* ---- hypotheses (R18) ---- */
import * as hyFix from "../hypotheses/fixture.mjs";

test("R19: hypotheses' hypothesissetaside, graded `reasoned` (op-grades R30), is refused without the member's reason with PROPOSAL_NO_REASON (hypotheses R18), in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const w = hyFix.world();
  w.bundle(hyFix.INQ);
  const p = w.h.hypothesisPropose({ inquiry: hyFix.INQ, kind: "relation", statement: "E1 and E2 share an officer.",
    about: { from: hyFix.E1, to: hyFix.E2 }, how: "Two filings name the same treasurer.", false_alarm_rate: 0.12, run: "RUN-7" });
  assert.equal(p.ok, true, JSON.stringify(p).slice(0, 300));
  /** @param {string} reason the reason as the member gave it */
  const aside = (reason) => w.h.hypothesisSetAside({ proposal: p.proposal, by: hyFix.ANN, reason });
  backed("hypothesissetaside", "PROPOSAL_NO_REASON", aside(""), aside("The treasurer is a different person."));
});

/* ---- reading-guides (R3, R7) ---- */
import * as rgFix from "../reading-guides/fixture.mjs";

test("R19: reading-guides' guidereview and guideretire, graded `reasoned` (op-grades R30), are refused without their reason with GUIDE_REASON_MISSING (reading-guides R3, R7), in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const w = rgFix.world();
  const id = w.draft();
  /** @param {string} [reason] the reason as the member gave it, or none */
  const review = (reason) => (reason === undefined ? w.g.guideReview({ guide: id, verdict: "refuse", by: rgFix.BOB }) : w.g.guideReview({ guide: id, verdict: "refuse", by: rgFix.BOB, reason }));
  backed("guidereview", "GUIDE_REASON_MISSING", review(), review("The second item is too vague."));
  const grp = w.groupGuide();
  /** @param {string} reason the reason as the member gave it */
  const retire = (reason) => w.g.guideRetire({ guide: grp, by: rgFix.BOB, reason });
  backed("guideretire", "GUIDE_REASON_MISSING", retire(""), retire("No longer read."));
});

/* ---- steps (R24) ---- */
import * as stepsFix from "../steps/fixture.mjs";

test("R19: steps' stepaccept, graded `reasoned` (op-grades R30), is refused when a proposal is set aside for the member's own step without her reason with STEP_BAD_TEXT (steps R24, triage's shape), in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const w = stepsFix.world();
  w.runs();
  const proposed = w.s.stepPropose({ place: { questions: [stepsFix.Q] }, work: "Call the vendor", why: "y", run: "RUN-1",
                                     by: stepsFix.AI });
  if (!("proposal" in proposed)) assert.fail(JSON.stringify(proposed).slice(0, 300));
  const proposal = proposed.proposal;
  /** @param {string} [reason] the reason as the member gave it, or none */
  const own = (reason) => (reason === undefined ? w.s.stepAccept({ proposal, form: "own_instead", work: "Visit the office", by: stepsFix.ANN }) : w.s.stepAccept({ proposal, form: "own_instead", work: "Visit the office", by: stepsFix.ANN, reason }));
  backed("stepaccept", "STEP_BAD_TEXT", own(), own("A call will not get the file."));
});

/* ---- the list ---- */
test("R19: every op op-grades' t41.mjs grades `reasoned` is driven here", () => {
  assert.deepEqual(T41_OPS, Object.keys(T41_RUNGS), "every op t41.mjs grades is named here");
  const graded = T41_OPS.filter((op) => T41_RUNGS[op] === "reasoned").sort();
  assert.ok(graded.length > 0);
  assert.deepEqual([...DRIVEN].sort(), graded);
});
