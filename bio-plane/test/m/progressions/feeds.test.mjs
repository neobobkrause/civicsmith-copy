/* The feeds: proposalsFeed (R18) and captureProgressions (R19); a finding reports and never decides (R25). The
   junction checks (R32) are in owndates.test.mjs. */
import { test } from "node:test";
import { noSha } from "../../../src/extraction/index.mjs";
import assert from "node:assert/strict";
import { seeded, MEMBER, DAY } from "./fixture.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { PlacementArgs, Instance, Threaded, Finding, FindingDisposition, Feed, Proposal, ProposalInstance, FeedInstance, FeedDecision, Disposed, CaptureProgressions, CaptureInstance } from "../../../src/progressions/index.mjs" */
/** @import { NoShaRefusal } from "../../../src/extraction/checks.mjs" */

/** @param {World} w @param {string} entityId @param {PlacementArgs[]} placements */
const T = (w, entityId, placements) =>
  w.p.threadInstance({ progressionKey: "proc", entityId, placements, threadedBy: "member:alice", viewer: MEMBER });

/** @param {World} w */
async function three(w) {
  w.define();
  w.entity("ENT-2", "Contract two");
  w.entity("ENT-3", "Contract three");
  w.resolve("ENT-2", "s2", "INFO-B", "C");
  w.resolve("ENT-2", "s2b", "INFO-B", "A");
  w.resolve("ENT-3", "s3", "INFO-C", "A");
  w.resolve("ENT-3", "s3b", "INFO-C", "A");
  // own dates (R37) recent enough that no deadline has passed at the feeds' instants
  for (const [sha, day] of /** @type {Array<[string, string]>} */ ([["sa", "2026-08-25"], ["sb", "2026-08-26"], ["s2", "2026-08-25"], ["s2b", "2026-08-26"],
                            ["s3", "2026-08-25"], ["s3b", "2026-08-30"]])) w.fact(sha, day);
  await T(w, "ENT-1", [{ stage: "need", captureSha: "sa" }, { stage: "contract", captureSha: "sb" }]);   // award missing, grade B
  await T(w, "ENT-2", [{ stage: "need", captureSha: "s2" }, { stage: "contract", captureSha: "s2b" }]);  // award missing, grade C
  await T(w, "ENT-3", [{ stage: "need", captureSha: "s3" }, { stage: "award", captureSha: "s3b" }]);   // contract missing (usually)
}

test("R18: one walk; instances with open findings; one proposal per (progression, stage) with the weakest grade, ordered by count", async () => {
  const w = seeded();
  await three(w);
  const f = w.p.proposalsFeed(Date.parse("2026-09-01"));
  assert.deepEqual(f.instances.map((i) => [i.entity_id, i.entity_label, i.definition_version, i.findings.map((x) => x.kind + ":" + x.stage_key)]),
    [["ENT-1", "Contract one", 1, ["missing_predecessor:award"]], ["ENT-2", "Contract two", 1, ["missing_predecessor:award"]],
     ["ENT-3", "Contract three", 1, ["missing_predecessor:contract"]]]);
  assert.deepEqual(f.proposals.map((p) => [p.key, p.n, p.grade, p.grade_determined, p.surfaced_by, p.definition_version, p.overdue,
                                           p.overdue_count, /** @type {string[]} the feed's proposals state their kinds */ (p.kinds).join(","), p.prior_disposition]),
    [["proc::award", 2, "C", true, "machine", 1, false, 0, "missing_predecessor", null],
     ["proc::contract", 1, "A", true, "machine", 1, false, 0, "missing_predecessor", null]]);
  assert.deepEqual(/** @type {Proposal} */ (f.proposals[0]).instances.map((i) => [i.entity_id, i.grade]), [["ENT-1", "B"], ["ENT-2", "C"]]);
  assert.equal(f.instance_count, 3);
  assert.equal(f.proposal_count, 2);
  assert.deepEqual(f.dispositions, []);
});

test("R18: an undetermined instance makes the proposal undetermined; overdue annotates; ties ordered by key", async () => {
  const w = seeded();
  w.define();
  w.fact("sa", "2026-01-01");
  await T(w, "ENT-1", [{ stage: "need", captureSha: "sa" }]);            // one placed stage: undetermined; award overdue after Jan 31
  const f = w.p.proposalsFeed(Date.parse("2026-03-01"));
  const award = /** @type {Proposal} */ (f.proposals.find((p) => p.stage_key === "award"));
  assert.equal(award.grade, null);
  assert.equal(award.grade_determined, false);
  assert.equal(award.overdue, true);
  assert.equal(award.overdue_count, 1);
  assert.deepEqual(award.kinds, ["missing_predecessor", "overdue_successor"]);
  assert.equal(/** @type {ProposalInstance} */ (award.instances[0]).deadline, "2026-01-31");
  assert.equal(award.overdue_undetermined_count, 0);
  assert.deepEqual(/** @type {FeedInstance} */ (f.instances[0]).findings.map((x) => x.kind + ":" + x.stage_key),
    ["missing_predecessor:award", "missing_predecessor:contract", "overdue_successor:award"]);
  assert.deepEqual(f.proposals.map((p) => p.key), ["proc::award", "proc::contract"]);   // equal counts, by key
});

test("R18 R25: an applying decision takes its finding out of instances and proposals and keeps it in dispositions; an earlier-version one does not", async () => {
  const w = seeded();
  await three(w);
  const before = w.snapshot();
  w.clock.now = "2026-09-02T00:00:00.000Z";
  w.p.disposeProposal({ key: "proc::award", to: "dismissed", reason: "known", definitionVersion: 1, decidedBy: "member:alice" });
  const f = w.p.proposalsFeed(Date.parse("2026-09-03"));
  assert.deepEqual(f.proposals.map((p) => p.key), ["proc::contract"]);
  assert.deepEqual(f.instances.map((i) => i.entity_id), ["ENT-3"]);
  assert.deepEqual(f.dispositions.map((d) => [d.key, d.state, d.reason, d.decided_by, d.definition_version, d.current_definition_version,
                                              d.applies, d.applies_because]),
    [["proc::award", "dismissed", "known", "member:alice", 1, 1, true, "decided_against_current_version"]]);
  // R25: a decision ages a finding, never changes a bundle, an instance or a definition
  const after = w.snapshot();
  for (const t of ["bundles", "progression_instances", "progression_defs", "progression_stages", "progression_def_versions"])
    assert.equal(after[t], before[t], t);
  // the instance still publishes it, aged
  const inst = /** @type {Instance} */ (w.p.readInstance({ progressionKey: "proc", entityId: "ENT-1", viewer: MEMBER }));
  assert.equal(inst.finding_count, 1);
  assert.equal(inst.open_finding_count, 0);
  // a revision reopens it, with the decision as prior_disposition
  w.clock.now = "2026-09-04T00:00:00.000Z";
  w.define("proc", { contract: { within: "3 weeks" } }, { basis: "b", citation: "c" });
  const g = w.p.proposalsFeed(Date.parse("2026-09-05"));
  const award = /** @type {Proposal} */ (g.proposals.find((p) => p.key === "proc::award"));
  assert.equal(award.definition_version, 2);
  assert.deepEqual(award.prior_disposition, { state: "dismissed", reason: "known", decided_by: "member:alice", at: "2026-09-02T00:00:00.000Z",
    definition_version: 1, definition_version_state: "recorded", applies: false, applies_because: "decided_against_earlier_version" });
  assert.equal(/** @type {FeedDecision} */ (g.dispositions[0]).applies, false);
});

/* Converted from `test/d266scope.test.mjs` (progressions' share, K619): the key shape `progression::stage` names no
   project; one decision ages its stage's question under every instance at once; a re-triage replaces it (D-79 ages a
   finding and never freezes it), and every read publishes the new decision alone. */
test("R18 R22 R12: a decision keyed on (progression, stage) names no project, ages the stage under every instance at once; a re-triage replaces it and every read publishes only the new one", async () => {
  const w = seeded();
  await three(w);
  const open = w.p.proposalsFeed(Date.parse("2026-09-01"));
  assert.deepEqual(/** @type {Proposal} */ (open.proposals.find((p) => p.key === "proc::award")).instances.map((i) => i.entity_id), ["ENT-1", "ENT-2"]);
  w.clock.now = "2026-09-02T00:00:00.000Z";
  const act = w.p.disposeProposal({ key: "proc::award", to: "dismissed", reason: "the filing predates the record",
                                    definitionVersion: 1, decidedBy: "member:alice" });
  assert.deepEqual(act, { ok: true, key: "proc::award", progression_key: "proc", stage_key: "award", to: "dismissed",
                          state: "dismissed", reason: "the filing predates the record", decided_by: "member:alice",
                          at: "2026-09-02T00:00:00.000Z", bundle: null, definition_version: 1 });
  const aged = (/** @type {Feed} */ f) => {
    assert.ok(!f.proposals.some((p) => p.key === "proc::award"));
    assert.ok(!f.instances.some((i) => i.findings.some((x) => x.stage_key === "award")));
    for (const e of ["ENT-1", "ENT-2"]) {
      const inst = /** @type {Instance} */ (w.p.readInstance({ progressionKey: "proc", entityId: e, viewer: MEMBER }));
      assert.deepEqual([inst.finding_count, inst.open_finding_count], [1, 0], e);
    }
  };
  const once = w.p.proposalsFeed(Date.parse("2026-09-03"));
  aged(once);
  assert.deepEqual(once.dispositions.map((d) => [d.key, d.state, d.reason]), [["proc::award", "dismissed", "the filing predates the record"]]);
  // re-triage: dismissed to deferred, with a new reason; one row, the old reason gone from every read, the finding still aged
  w.clock.now = "2026-09-04T00:00:00.000Z";
  const again = /** @type {Disposed} */ (w.p.disposeProposal({ key: "proc::award", to: "deferred", reason: "revisit after the budget cycle",
                                      definitionVersion: 1, decidedBy: "member:bea" }));
  assert.deepEqual([again.ok, again.state, again.decided_by], [true, "deferred", "member:bea"]);
  assert.equal(w.count("proposal_dispositions"), 1);
  const twice = w.p.proposalsFeed(Date.parse("2026-09-05"));
  aged(twice);
  assert.deepEqual(twice.dispositions.map((d) => [d.key, d.state, d.reason, d.decided_by, d.at, d.applies]),
    [["proc::award", "deferred", "revisit after the budget cycle", "member:bea", "2026-09-04T00:00:00.000Z", true]]);
  const reads = JSON.stringify([twice, w.p.readInstance({ progressionKey: "proc", entityId: "ENT-1", viewer: MEMBER }),
                                w.p.captureProgressions({ captureSha: "sa", nowMs: Date.parse("2026-09-05") })]);
  assert.doesNotMatch(reads, /predates the record/);
  assert.equal(/** @type {FindingDisposition} */ (/** @type {Finding} */ (/** @type {Finding[]} */ (/** @type {Instance} */ (
    w.p.readInstance({ progressionKey: "proc", entityId: "ENT-2", viewer: MEMBER })).findings)[0]).disposition).state, "deferred");
  // negative control: the other stage's question is untouched by either decision
  assert.deepEqual(twice.proposals.map((p) => p.key), ["proc::contract"]);
});

/* Converted from `test/queue.test.mjs` (progressions' share, K619; the suite has no row): the finding `op=queue`
   aggregates. A `usually` `0..1` predecessor left unplaced under a placed `always` stage is one missing finding and
   one proposal; the placed stage is none; the feed reads the same twice and writes nothing. */
test("R11 R18 R24: an unplaced usually 0..1 predecessor under a placed always stage is one finding and one proposal; the feed reads alike twice and writes nothing", async () => {
  const w = seeded();
  w.p.defineProgression({ progressionKey: "procurement", label: "Procurement", declaredBy: "member:alice", basis: "b", stages: [
    { key: "solicitation", label: "RFP / RFQ / IFB", cardinality: "0..1", required: "usually" },
    { key: "award", label: "council resolution", after: "solicitation", cardinality: "1", required: "always" } ] });
  const r = await w.p.threadInstance({ progressionKey: "procurement", entityId: "ENT-1", placements: [{ stage: "award", captureSha: "sa" }],
                                       threadedBy: "member:alice", viewer: MEMBER });
  assert.deepEqual(/** @type {Finding[]} */ (/** @type {Threaded} */ (r).findings).map((f) => [f.kind, f.stage_key, f.stage_label, f.required, f.dischargeable]),
    [["missing_predecessor", "solicitation", "RFP / RFQ / IFB", "usually", true]]);
  const before = w.snapshot();
  const f = w.p.proposalsFeed(Date.parse("2026-09-01"));
  assert.deepEqual(f.proposals.map((p) => [p.key, p.stage_label, p.required, p.n, p.surfaced_by]),
    [["procurement::solicitation", "RFP / RFQ / IFB", "usually", 1, "machine"]]);
  assert.deepEqual([f.instance_count, f.proposal_count, f.disposition_count], [1, 1, 0]);
  assert.deepEqual(w.p.proposalsFeed(Date.parse("2026-09-01")), f);
  assert.deepEqual(w.snapshot(), before);
  // negative control: placing the predecessor leaves nothing to propose
  await w.p.threadInstance({ progressionKey: "procurement", entityId: "ENT-1", threadedBy: "member:alice", viewer: MEMBER,
                             placements: [{ stage: "solicitation", captureSha: "sb" }, { stage: "award", captureSha: "sa" }] });
  assert.deepEqual(w.p.proposalsFeed(Date.parse("2026-09-01")).proposals, []);
});

test("R18 R31: a cardinality finding is an open finding of its instance", async () => {
  const w = seeded();
  w.define();
  await T(w, "ENT-1", [{ stage: "need", captureSha: "sa" }, { stage: "need", captureSha: "sb" }, { stage: "award", captureSha: "sc" },
                       { stage: "contract", captureSha: "sd" }]);
  const f = w.p.proposalsFeed(Date.parse("2026-09-01"));
  assert.deepEqual(f.instances.map((i) => i.findings.map((x) => x.kind + ":" + x.stage_key)), [["cardinality_exceeded:need"]]);
  assert.deepEqual(f.proposals, []);
});

test("R19: NO_SHA; every placement of a capture, each instance once, findings with established, needs_confirmation, decision; open count", async () => {
  const w = seeded();
  // N285: a request naming no digest is extraction's one answer (its R63, C-51.6), whatever is missing
  for (const b of [{}, { captureSha: "" }, { captureSha: null }, { captureSha: 7 }]) {
    const r = w.p.captureProgressions(b);
    assert.deepEqual(r, noSha(/** @type {NoShaRefusal} */ (r).detail), JSON.stringify(b));
    assert.equal(r.check, "C-51.6");
    assert.match(r.detail, /capture sha256/);
  }
  w.define();
  w.entity("ENT-2");
  w.resolve("ENT-2", "sa", "INFO-A", "A");
  w.resolve("ENT-2", "sc", "INFO-C", "C");
  w.fact("sa", "2026-01-01");
  w.fact("sc", "2026-01-25");                                            // ENT-2's award, within its term; its contract overdue
  await T(w, "ENT-1", [{ stage: "need", captureSha: "sa" }, { stage: "contract", captureSha: "sa" }, { stage: "contract", captureSha: "sb" }]);
  await T(w, "ENT-2", [{ stage: "need", captureSha: "sa" }, { stage: "award", captureSha: "sc" }]);
  w.p.disposeProposal({ key: "proc::award", to: "deferred", reason: "later", definitionVersion: 1, decidedBy: "member:alice" });
  const r = /** @type {CaptureProgressions} */ (w.p.captureProgressions({ captureSha: "sa", nowMs: Date.parse("2026-03-01") }));
  assert.equal(r.capture_sha, "sa");
  assert.equal(r.count, 3);
  assert.deepEqual(r.instances.map((i) => [i.entity_id, i.stage_key, i.definition_version]),
    [["ENT-1", "contract", 1], ["ENT-1", "need", 1], ["ENT-2", "need", 1]]);
  const e1 = /** @type {CaptureInstance} */ (r.instances[0]);
  assert.deepEqual(e1.findings.map((f) => [f.kind, f.stage_key, f.grade, f.established, f.needs_confirmation, f.disposition && f.disposition.state]),
    [["missing_predecessor", "award", "A", true, false, "deferred"], ["overdue_successor", "award", "A", true, false, "deferred"]]);
  assert.equal(e1.open_finding_count, 0);
  assert.equal(e1.finding_count, 2);
  const e2 = /** @type {CaptureInstance} */ (r.instances[2]);
  assert.deepEqual(e2.findings.map((f) => [f.kind, f.stage_key, f.grade, f.established, f.needs_confirmation, f.disposition]),
    [["missing_predecessor", "contract", "C", false, true, null], ["overdue_successor", "contract", "C", false, true, null]]);
  assert.equal(e2.open_finding_count, 2);
  assert.deepEqual(w.p.captureProgressions({ captureSha: "nowhere" }), { ok: true, capture_sha: "nowhere", count: 0, instances: [] });
});

test("R25: a finding never changes a bundle, an instance or a definition, whatever is read", async () => {
  const w = seeded();
  await three(w);
  w.fact("sa", "2026-01-01");
  const before = w.snapshot();
  for (const now of [Date.parse("2026-01-02"), Date.parse("2030-01-01")]) {
    w.p.proposalsFeed(now);
    w.p.overdueScan(now);
    w.p.captureProgressions({ captureSha: "sa", nowMs: now });
    w.p.readInstance({ progressionKey: "proc", entityId: "ENT-1", viewer: MEMBER });
  }
  assert.deepEqual(w.snapshot(), before);
  assert.equal(DAY, 86400000);
});
