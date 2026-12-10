/* money sets and the change notice at money's interface: R12, R13, R23, R32. */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, sha, MACHINE, ANN, BOB, OUTSIDER } from "./fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { Money, Notice } from "../../../src/money/index.mjs" */

/** The set a viewer reads, the test failing where money answers none (R12).
 *  @param {Money} m @param {unknown} setId @param {unknown} viewer */
const setOf = (m, setId, viewer) => {
  const r = m.readSet({ setId, viewer });
  assert.ok("inclusions" in r && r.inclusions);
  return r;
};
/** The reason an answer names, where it names one. @param {object} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** The set id an answer names, where it names one. @param {object} r */
const setIdOf = (r) => ("set_id" in r ? r.set_id : undefined);

test("R12 createSet refuses an unknown purpose, no label, and an attribution set concerning no contract; it allocates MSR-<year>-NNNN", () => {
  const s = seeded();
  assert.equal(reasonOf(s.m.createSet({ purpose: "ledger", label: "x", by: ANN })), "UNKNOWN_PURPOSE");
  assert.equal(reasonOf(s.m.createSet({ purpose: "trail", label: " ", by: ANN })), "NO_LABEL");
  assert.equal(reasonOf(s.m.createSet({ purpose: "attribution", label: "x", by: ANN })), "NO_CONTRACT");
  assert.equal(reasonOf(s.m.createSet({ purpose: "attribution", label: "x", concerns: s.city, by: ANN })), "NO_CONTRACT");
  const t = s.m.createSet({ purpose: "trail", label: "harbour money trail", by: ANN });
  assert.ok("set_id" in t && t.set_id !== undefined);
  assert.match(t.set_id, /^MSR-2026-\d{4}$/);
  assert.equal(s.m.createSet({ purpose: "attribution", label: "x", concerns: s.contract, by: ANN }).ok, true);
});

test("R12 include and exclude are a member's act, each with a reason, recorded with who, when and why; the latest act governs and every earlier one is kept", () => {
  const s = seeded();
  const set = setIdOf(s.m.createSet({ purpose: "trail", label: "t", by: ANN }));
  const f = s.rec();
  assert.equal(reasonOf(s.m.include({ setId: set, factId: f, reason: "r", by: MACHINE })), "MEMBER_ACT_ONLY");
  assert.equal(reasonOf(s.m.include({ setId: set, factId: f, by: ANN })), "NO_REASON");
  assert.equal(reasonOf(s.m.include({ setId: "MSR-2026-9999", factId: f, reason: "r", by: ANN })), "NO_SUCH_SET");
  assert.equal(reasonOf(s.m.exclude({ setId: set, factId: "MNY-2026-aaaaaaaaaaaaaaaa", reason: "r", by: ANN })), "NO_SUCH_FACT");
  assert.equal(s.m.include({ setId: set, factId: f, reason: "follows the transfer", by: ANN }).ok, true);
  assert.equal(s.m.exclude({ setId: set, factId: f, reason: "a different project", by: BOB }).ok, true);
  const r = setOf(s.m, set, ANN);
  assert.deepEqual(r.inclusions, []);
  assert.equal(r.exclusions.length, 1);
  assert.deepEqual([r.exclusions[0]?.by, r.exclusions[0]?.reason], [BOB, "a different project"]);
  assert.deepEqual(r.exclusions[0]?.history?.map((h) => [h.act, h.by, h.reason]),
    [["include", ANN, "follows the transfer"], ["exclude", BOB, "a different project"]]);
});

test("R13 a machine's proposal is held apart, labelled with its method, and includes nothing until a member adopts it", () => {
  const s = seeded();
  const set = setIdOf(s.m.createSet({ purpose: "trail", label: "t", by: ANN }));
  const f = s.rec();
  assert.equal(reasonOf(s.m.proposeInclusion({ setId: set, factId: f, by: MACHINE })), "NO_METHOD");
  const p = s.m.proposeInclusion({ setId: set, factId: f, method: "same fund code and period", by: MACHINE });
  assert.equal(p.ok, true);
  let r = setOf(s.m, set, ANN);
  assert.deepEqual(r.inclusions, []);
  assert.deepEqual([r.proposals.length, r.proposals[0]?.method, r.proposals[0]?.by], [1, "same fund code and period", MACHINE]);
  assert.equal(r.proposals[0]?.label, word("screen.money.proposed"));
  const inc = s.m.include({ setId: set, factId: f, reason: "checked the fund code", by: ANN });
  assert.equal("adopted_proposal" in inc ? inc.adopted_proposal : undefined, "proposal_id" in p ? p.proposal_id : undefined);
  r = setOf(s.m, set, ANN);
  assert.deepEqual([r.inclusions.length, r.proposals.length], [1, 0]);
  assert.equal(reasonOf(s.m.readSet({ setId: "", viewer: ANN })), "NO_SET");
  const unheld = s.m.readSet({ setId: "MSR-2026-9999", viewer: ANN });
  assert.equal("found" in unheld ? unheld.found : undefined, false);
});

test("R32 R12 R13 exclude closes a figure's open proposal exactly as include does: after either act readSet lists the figure once, never also under proposals; control: include still closes one", () => {
  const s = seeded();
  const set = setIdOf(s.m.createSet({ purpose: "trail", label: "t", by: ANN }));
  const f = s.rec();
  const p = s.m.proposeInclusion({ setId: set, factId: f, method: "same fund code and period", by: MACHINE });
  const ex = s.m.exclude({ setId: set, factId: f, reason: "a different project", by: ANN });
  assert.equal(ex.ok, true);
  assert.equal("adopted_proposal" in ex ? ex.adopted_proposal : undefined, "proposal_id" in p ? p.proposal_id : undefined);
  let r = setOf(s.m, set, ANN);
  assert.deepEqual([r.inclusions.length, r.proposals.length, r.exclusions.length], [0, 0, 1]);
  assert.deepEqual([r.exclusions[0]?.by, r.exclusions[0]?.reason], [ANN, "a different project"]);
  /* control: include closes an open proposal as before */
  const g = s.rec();
  const q = s.m.proposeInclusion({ setId: set, factId: g, method: "same fund code and period", by: MACHINE });
  const inc = s.m.include({ setId: set, factId: g, reason: "checked the fund code", by: ANN });
  assert.equal("adopted_proposal" in inc ? inc.adopted_proposal : undefined, "proposal_id" in q ? q.proposal_id : undefined);
  r = setOf(s.m, set, ANN);
  assert.deepEqual([r.inclusions.length, r.proposals.length], [1, 0]);
});

test("R33 a machine's proposal of a figure the set already includes or excludes holds no proposal: the member's latest act stands; control: a figure with no member act is held as a proposal", () => {
  const s = seeded();
  const set = setIdOf(s.m.createSet({ purpose: "trail", label: "t", by: ANN }));
  const f = s.rec();
  const g = s.rec();
  const h = s.rec();
  s.m.exclude({ setId: set, factId: f, reason: "a different project", by: ANN });
  const after = s.m.proposeInclusion({ setId: set, factId: f, method: "same fund code and period", by: MACHINE });
  assert.deepEqual([after.ok, "already" in after ? after.already : undefined], [true, "excluded"]);
  let r = setOf(s.m, set, ANN);
  assert.deepEqual([r.inclusions.length, r.proposals.length, r.exclusions.length], [0, 0, 1]);
  s.m.include({ setId: set, factId: g, reason: "checked the fund code", by: ANN });
  const again = s.m.proposeInclusion({ setId: set, factId: g, method: "same fund code and period", by: MACHINE });
  assert.deepEqual([again.ok, "already" in again ? again.already : undefined], [true, "included"]);
  r = setOf(s.m, set, ANN);
  assert.deepEqual([r.inclusions.length, r.proposals.length, r.exclusions.length], [1, 0, 1]);
  /* control: no member act, so the machine's proposal is held apart as before */
  const held = s.m.proposeInclusion({ setId: set, factId: h, method: "same fund code and period", by: MACHINE });
  assert.equal("already" in held ? held.already : undefined, undefined);
  r = setOf(s.m, set, ANN);
  assert.deepEqual([r.inclusions.length, r.proposals.length, r.exclusions.length], [1, 1, 1]);
});

test("R13 readSet answers only the facts the viewer may see", () => {
  const s = seeded();
  s.project("PROJ-1", "bob");
  const hidden = s.held("INFO-H", sha("hidden"), { project: "PROJ-1" });
  const set = setIdOf(s.m.createSet({ purpose: "trail", label: "t", by: BOB }));
  const h = s.rec({ source: { capture_sha: hidden }, by: BOB });
  s.m.include({ setId: set, factId: h, reason: "r", by: BOB });
  assert.equal(setOf(s.m, set, BOB).inclusions.length, 1);
  assert.equal(setOf(s.m, set, OUTSIDER).inclusions.length, 0);
});

test("R23 onFactChanged: one registration per module, refused through membership's listenerRefusal; listeners run in MODULE_ORDER inside the write", () => {
  const s = seeded();
  /** @type {[string, Notice][]} */
  const heard = [];
  assert.equal(s.m.onFactChanged("calculations", (n) => heard.push(["calculations", n])).ok, true);
  assert.equal(s.m.onFactChanged("money-checks", (n) => heard.push(["money-checks", n])).ok, true);
  assert.equal(reasonOf(s.m.onFactChanged("calculations", () => {})), "LISTENER_DECLARED");
  assert.equal(reasonOf(s.m.onFactChanged("x", "not a function")), "LISTENER_MALFORMED");
  const a = s.rec();
  assert.deepEqual(heard.map(([m, n]) => [m, n.factId, n.change]), [["money-checks", a, "added"], ["calculations", a, "added"]]);
  heard.length = 0;
  const adj = s.rec({ phase: "adjusted", stage: null, adjusts: a });
  assert.deepEqual(heard.filter(([m]) => m === "calculations").map(([, n]) => [n.factId, n.change]), [[adj, "added"], [a, "adjusted"]]);
  heard.length = 0;
  s.m.withdrawFact({ factId: a, reason: "dup", by: ANN });
  assert.deepEqual(heard.filter(([m]) => m === "calculations").map(([, n]) => [n.factId, n.change]), [[a, "withdrawn"]]);
  heard.length = 0;
  const set = setIdOf(s.m.createSet({ purpose: "trail", label: "t", by: ANN }));
  s.m.include({ setId: set, factId: adj, reason: "r", by: ANN });
  assert.deepEqual(heard.filter(([m]) => m === "calculations").map(([, n]) => [n.factId, n.change, n.setId]), [[adj, "set_changed", set]]);
});

test("R23 a listener that throws fails the write, and nothing is written", () => {
  const s = seeded();
  s.m.onFactChanged("calculations", () => { throw new Error("recompute failed"); });
  const r = s.m.recordFact(s.fact());
  assert.deepEqual([r.ok, "reason" in r ? r.reason : undefined], [false, "LISTENER_FAILED"]);
  assert.equal(s.one(`SELECT count(*) AS n FROM money_facts`)?.n, 0);
});
