/* money-checks R8, R9, R10, R13, R14: gates, and what is shown: only results of gated, switched-on detector versions,
   to a viewer who may see every input, labelled the machine's. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, shareDetector, ALICE, ADMIN_BOB, FORBIDDEN, texts, definedOf, noticedOf, reasonOf, found, fieldOf } from "./fixture.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { DetectorDefined } from "../../../src/money-checks/index.mjs" */

const P = "PROJ-2026-0001-alpha";
function seeded() {
  const w = world();
  w.project(P, ["alice", "bob"]);
  w.entityAs("ENT-2026-0010", "institution");
  w.entityAs("ENT-2026-0011", "institution");
  w.factAs("MNY-2026-f1", { to: "ENT-2026-0010", amount: "800" });
  w.factAs("MNY-2026-f2", { to: "ENT-2026-0011", amount: "200" });
  const d = definedOf(w.c.defineDetector(shareDetector()));
  w.switchOn(d.detector_id, P);
  w.c.runDetectors({ budgetMs: 10_000 });
  return { w, d };
}
/** @param {World} w @param {DetectorDefined} d @param {unknown} rate @param {string} [by] */
const gate = (w, d, rate, by = ADMIN_BOB) => w.c.recordGate({ detectorId: d.detector_id, version: d.version, goldSet: "desk gold set 1", falseAlarmRate: rate, by });

test("R8: recordGate records a version's rate with who and when; refusals", () => {
  const { w, d } = seeded();
  assert.equal(reasonOf(w.c.recordGate({ detectorId: d.detector_id, version: 1, goldSet: "g", falseAlarmRate: 0.1, by: ALICE })), "NOT_AN_ADMIN");
  assert.equal(reasonOf(w.c.recordGate({ detectorId: d.detector_id, version: 9, goldSet: "g", falseAlarmRate: 0.1, by: ADMIN_BOB })), "NO_SUCH_DETECTOR");
  assert.equal(reasonOf(gate(w, { ...d, detector_id: "" }, 0.1)), "NO_SUCH_DETECTOR");
  assert.equal(reasonOf(w.c.recordGate({ detectorId: d.detector_id, version: 1, goldSet: " ", falseAlarmRate: 0.1, by: ADMIN_BOB })), "NO_GOLD_SET");
  for (const bad of [1.5, -0.1, "x", "1e-3", null]) assert.equal(reasonOf(gate(w, d, bad)), "BAD_RATE", String(bad));
  assert.equal(w.count("money_detector_gates"), 0);
  for (const ok of [0, 1, "0.2"]) assert.equal(gate(w, d, ok).ok, true);
  const g = found(found(w.c.detectors({ viewer: ALICE }).detectors.find((x) => x.detector_id === d.detector_id), "the detector").versions[0],
                  "its first version");
  assert.equal(g.gates.length, 3);
  assert.equal(g.gate?.false_alarm_rate, "0.2");
  assert.equal(g.gate?.by, ADMIN_BOB);
  assert.equal(g.gate?.shown, true);
});

test("R9: nothing is shown before a rate is recorded, or above 20%; at or under 20% the result is shown, labelled the machine's", () => {
  const { w, d } = seeded();
  assert.deepEqual(noticedOf(w.c.noticed({ project: P, viewer: ALICE })).items, []);
  gate(w, d, "0.21");
  assert.deepEqual(noticedOf(w.c.noticed({ project: P, viewer: ALICE })).items, []);
  gate(w, d, "0.20");
  const r = noticedOf(w.c.noticed({ project: P, viewer: ALICE }));
  assert.equal(r.items.length, 1);
  const it = found(r.items[0], "the item");
  assert.equal(it.label, "Noticed");
  assert.equal(it.by, "the machine");
  assert.equal(it.kind, "signal");
  assert.equal(it.layer, "hypothesis");
  assert.equal(fieldOf(it.derivation, "method"), "bio-calc/1");
  assert.equal(fieldOf(it.numerator, "value"), "800");
  assert.equal(fieldOf(it.denominator, "value"), "1000");
  assert.equal(it.gate.false_alarm_rate, "0.20");
  /* a new version is ungated until its own rate is recorded */
  w.c.defineDetector(shareDetector({ detectorId: d.detector_id }));
  w.c.runDetectors({ budgetMs: 10_000 });
  assert.deepEqual(noticedOf(w.c.noticed({ project: P, viewer: ALICE })).items, []);
});

test("R9 R5: a detector switched off for the project, or never switched on there, shows nothing there", () => {
  const { w, d } = seeded();
  gate(w, d, 0.1);
  w.project("PROJ-2026-0003-beta", ["alice"]);
  assert.deepEqual(noticedOf(w.c.noticed({ project: "PROJ-2026-0003-beta", viewer: ALICE })).items, []);
  w.c.switchDetector({ detectorId: d.detector_id, project: P, on: false, by: ALICE });
  assert.deepEqual(noticedOf(w.c.noticed({ project: P, viewer: ALICE })).items, []);
  w.c.switchDetector({ detectorId: d.detector_id, project: P, on: true, by: ALICE });
  assert.equal(noticedOf(w.c.noticed({ project: P, viewer: ALICE })).items.length, 1);
});

test("R9: bounded 1–500 with truncated; refusals", () => {
  const w = world();
  w.project(P, ["alice"]);
  for (let i = 0; i < 4; i++) { w.entityAs(`ENT-2026-002${i}`, "institution"); w.factAs(`MNY-2026-g${i}`, { to: `ENT-2026-002${i}`, amount: "100" }); }
  const d = definedOf(w.c.defineDetector(shareDetector({ parameters: [{ name: "share", value: "0.1", citation: "x" }] })));
  w.switchOn(d.detector_id, P);
  w.c.runDetectors({ budgetMs: 10_000 });
  gate(w, d, 0);
  const r = noticedOf(w.c.noticed({ project: P, viewer: ALICE, limit: 3 }));
  assert.equal(r.items.length, 3);
  assert.equal(r.truncated, true);
  assert.equal(noticedOf(w.c.noticed({ project: P, viewer: ALICE, limit: 4 })).truncated, false);
  assert.equal(noticedOf(w.c.noticed({ project: P, viewer: ALICE })).items.length, 4);
  for (const bad of [0, 501, "x", 2.5]) assert.equal(reasonOf(w.c.noticed({ project: P, viewer: ALICE, limit: bad })), "BAD_LIMIT");
  assert.equal(reasonOf(w.c.noticed({ project: "", viewer: ALICE })), "NO_PROJECT");
  assert.equal(reasonOf(w.c.noticed({ project: "PROJ-2026-0404-none", viewer: ALICE })), "NO_SUCH_PROJECT");
});

test("R13: a result is answered only to a viewer who may see every input; one inside a hidden project stays fenced and uncounted", () => {
  const w = world();
  w.project(P, ["alice", "carol"]);
  w.project("PROJ-2026-0002-hidden", ["bob"]);
  w.member("carol");
  w.bundle("INFO-2026-0001-secret", "information", "PROJ-2026-0002-hidden");
  w.entityAs("ENT-2026-0010", "institution");
  w.entityAs("ENT-2026-0011", "institution");
  w.factAs("MNY-2026-f1", { to: "ENT-2026-0010", amount: "800" });
  w.factAs("MNY-2026-f2", { to: "ENT-2026-0011", amount: "200", bundle: "INFO-2026-0001-secret", by: ADMIN_BOB });
  const d = definedOf(w.c.defineDetector(shareDetector()));
  w.switchOn(d.detector_id, P);
  w.c.runDetectors({ budgetMs: 10_000 });
  gate(w, d, 0.1);
  const alice = noticedOf(w.c.noticed({ project: P, viewer: ALICE }));
  assert.deepEqual(alice.items, []);
  assert.equal(alice.truncated, false);
  assert.equal(JSON.stringify(alice).includes(w.id("MNY-2026-f2")), false);
  /* D54 (membership R43, R44): an administrator neither invited nor joined to a hidden project sees none of its
     contents. Dave administers and is invited to P, but not to the hidden project: its input stays fenced and uncounted */
  w.member("dave", "admin");
  w.participate(P, "dave", "invited");
  const dave = noticedOf(w.c.noticed({ project: P, viewer: "member:dave" }));
  assert.deepEqual(dave.items, []);
  assert.equal(dave.truncated, false);
  assert.equal(JSON.stringify(dave).includes(w.id("MNY-2026-f2")), false);
  /* nor P itself, hidden, to an administrator outside it: refused, carrying no result and no input */
  for (const viewer of [ADMIN_BOB, "admin"]) {
    const outside = w.c.noticed({ project: P, viewer });
    assert.equal(outside.ok, false, viewer);
    assert.equal("items" in outside, false, viewer);
    assert.equal(JSON.stringify(outside).includes(w.id("MNY-2026-f1")), false, viewer);
  }
  /* controls, still at FULL: an administrator invited to P and joined to the hidden project sees every input */
  w.participate(P, "bob", "invited");
  assert.equal(noticedOf(w.c.noticed({ project: P, viewer: ADMIN_BOB })).items.length, 1);
  /* and once the hidden project is set discoverable, an administrator outside it sees it whole (K2409) */
  w.discoverable("PROJ-2026-0002-hidden", "bob");
  assert.equal(noticedOf(w.c.noticed({ project: P, viewer: "member:dave" })).items.length, 1);
});

test("R10 R14: a shown result is never a fact, never on a person or entity, and says no verdict", () => {
  const { w, d } = seeded();
  gate(w, d, 0.1);
  const before = w.snapshot();
  const r = noticedOf(w.c.noticed({ project: P, viewer: ALICE }));
  assert.deepEqual(w.snapshot(), before);
  const all = texts(r).join(" ");
  assert.doesNotMatch(all, FORBIDDEN);
  assert.doesNotMatch(all, /oakland/i);
  const first = found(r.items[0], "the item");
  assert.notEqual(first.kind, "fact");
  assert.equal(fieldOf(first.subject, "kind"), "pattern");
  /* every detector text too, and every refusal sentence */
  assert.doesNotMatch(texts(w.c.detectors({ viewer: ALICE })).join(" "), FORBIDDEN);
});
