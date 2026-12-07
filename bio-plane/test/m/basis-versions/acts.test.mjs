/* basis-versions: the six acts (R12–R15), the machine fence (R30) and one team never moving another's stance (R31). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, block, version, merge, inqMd, V, MACHINE } from "./fixture.mjs";
import { VERSION_ACT_TO, basisVersionsOps } from "../../../src/basis-versions/index.mjs";
/** @import { World, BlockRow } from "./fixture.mjs" */
/** @import { VersionAct, VersionActArgs, VersionActAnswer, BasisVersionsRefusal, RelayedRefusal } from "../../../src/basis-versions/index.mjs" */

const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b", Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-r";
const T = "2026-09-27T00:00:00Z";
const ALICE = "member:alice";

/** @param {BlockRow} [extra] */
function setup(extra = {}) {
  const w = world();
  w.doc(DOC); w.doc(DOC2);
  w.member("alice"); w.member("bo");
  assert.equal(w.inquiry(Q2, block({})).ok, true);
  const r = w.inquiry(Q, block(merge(version("first", [DOC], extra), version("inq-leg", [Q2]))));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  return w;
}
/** Each act's entry, `version` and the act's name capitalised. */
/** @type {{accept: "versionAccept", reject: "versionReject", consider: "versionConsider", revert: "versionRevert",
 *          current: "versionCurrent", hide: "versionHide"}} */
const ENTRY = { accept: "versionAccept", reject: "versionReject", consider: "versionConsider", revert: "versionRevert",
                current: "versionCurrent", hide: "versionHide" };
/** @param {World} w @param {VersionAct} a @param {VersionActArgs} [o] @returns {VersionActAnswer} */
const act = (w, a, o = {}) => w.bv[ENTRY[a]]({ target: Q, version: "first", author: ALICE, viewer: V("alice"), ...o });
/** The act's refusal: an answer that is not one fails here, as each check of its refusal's members would.
 *  @param {VersionActAnswer} r @returns {BasisVersionsRefusal | RelayedRefusal} */
const refused = (r) => { if (r.ok) assert.fail(JSON.stringify(r).slice(0, 300)); return r; };
/** The `check` an answer carries, or undefined where it carries none, as reading it off the answer gives.
 *  @param {object} r @returns {unknown} */
const checkOf = (r) => ("check" in r ? r.check : undefined);
/** The `reason` an answer carries, or undefined where it carries none, as reading it off the answer gives.
 *  @param {object} r @returns {unknown} */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);

test("R12: refusals in order — no inquiry, not an inquiry, no version, a machine, no such version (invisible alike), unwritable, published, no reason, a malformed reason, an illegal edge, a basis cycle, an incomplete affirmation", () => {
  const w = setup();
  /** @param {VersionActArgs} o */
  const code = (o) => w.bv.versionAccept({ author: ALICE, viewer: V("alice"), ...o });
  /** @param {VersionActAnswer} r */
  const c = (r) => [r.reason, checkOf(r)];
  assert.deepEqual(c(code({ version: "first" })), ["VERSION_ACT_NO_INQUIRY", "C-25.20"]);
  assert.deepEqual(c(code({ target: DOC, version: "first" })), ["VERSION_ACT_NOT_AN_INQUIRY", "C-25.21"]);
  assert.deepEqual(c(code({ target: Q })), ["VERSION_ACT_NO_VERSION", "C-25.22"]);
  assert.deepEqual(c(code({ target: Q, version: "first", author: "" })), ["MACHINE_CANNOT_MOVE_VERSION", "C-25.24"]);
  assert.deepEqual(c(code({ target: Q, version: "first", author: MACHINE })), ["MACHINE_CANNOT_MOVE_VERSION", "C-25.24"]);
  assert.deepEqual(c(code({ target: Q, version: "nope" })), ["VERSION_ACT_NO_SUCH_VERSION", "C-25.23"]);
  assert.equal(code({ target: Q, version: "first", viewer: "nobody" }).reason, "VERSION_ACT_NO_SUCH_VERSION");
  assert.deepEqual(c(code({ target: "INQ-2026-0077-z", version: "first" })), ["VERSION_ACT_NO_SUCH_VERSION", "C-25.23"]);
  w.facts.caseMember.add(Q);
  assert.deepEqual(c(code({ target: Q, version: "first" })), ["PUBLISHED_CANNOT_MOVE_VERSION", "C-25.34"]);
  assert.equal(act(w, "hide", { hidden: "true" }).ok, true, "hide moves no state and is not fenced");
  w.facts.caseMember.delete(Q);
  assert.deepEqual(c(act(w, "reject")), ["VERSION_NO_REASON", "C-25.26"]);
  assert.deepEqual(c(act(w, "consider", { reason: 'a "quoted" reason' })), ["VERSION_REASON_MALFORMED", "C-25.32"]);
  assert.deepEqual(c(act(w, "accept", { reason: "x".repeat(501) })), ["VERSION_REASON_MALFORMED", "C-25.32"]);
  assert.deepEqual(c(act(w, "revert")), ["VERSION_ILLEGAL_TRANSITION", "C-25.25"], "suggested -> suggested is no edge");
  w.inq.cycles[Q2] = true;
  const cyc = refused(w.bv.versionAccept({ target: Q, version: "inq-leg", author: ALICE, viewer: V("alice") }));
  assert.deepEqual([cyc.reason, cyc.check, cyc.path], ["VERSION_BASIS_CYCLE", "C-25.27", [Q, Q2, Q]]);
  /* several separately sufficient parts: every one affirmed */
  const w2 = world(); w2.doc(DOC); w2.doc(DOC2);
  assert.equal(w2.inquiry(Q, block({ versions: [{ name: "two", description: "two separate parts", relationship: "or", state: "suggested", hidden: false }],
    grounds: [{ version: "two", ground: "a", asserted_by: ALICE, at: T }, { version: "two", ground: "b", asserted_by: ALICE, at: T }],
    legs: [{ version: "two", target: DOC, role: "supports", ground: "a" }, { version: "two", target: DOC2, role: "supports", ground: "b" }] })).ok, true);
  /** @param {unknown} affirmed */
  const two = (affirmed) => w2.bv.versionAccept({ target: Q, version: "two", author: ALICE, viewer: V("alice"), affirmed });
  const inc = refused(two("a"));
  assert.deepEqual([inc.reason, inc.check, inc.missing, inc.unknown], ["VERSION_AFFIRMATION_INCOMPLETE", "C-25.33", ["b"], []]);
  assert.deepEqual(refused(two(["a", "b", "c"])).unknown, ["c"]);
  const ok = two("b, a");
  assert.deepEqual([ok.ok, ok.affirmed], [true, ["a", "b"]], "in the record's own order");
  for (const r of [inc, cyc]) assert.ok(r.translation && r.act === "accept");
});

test("R12 (N204): a state move whose case-member fact has no provider is refused with promotion's own FACT_UNAVAILABLE, relayed unchanged, and writes nothing; hide and current ask no such fact", () => {
  const w = world({ caseMemberFact: false });
  w.doc(DOC); w.member("alice");
  assert.equal(w.inquiry(Q, block(version("first", [DOC]))).ok, true);
  const before = w.sha(Q);
  const own = w.promotion.fact("caseMember", Q);
  const r = refused(act(w, "accept"));
  assert.deepEqual(r, { ...own, act: "accept", target: Q, version: "first" });
  assert.deepEqual([r.reason, r.fact, typeof r.check, typeof r.translation], ["FACT_UNAVAILABLE", "caseMember", "string", "string"]);
  assert.equal(w.sha(Q), before, "nothing written");
  assert.equal(act(w, "hide").ok, true);
});

test("R13: current requires the version accepted, a project, one the viewer sees that cites the inquiry by a live edge, and the actor joined", () => {
  const w = setup();
  /** @param {VersionActArgs} o */
  const cur = (o) => act(w, "current", o);
  assert.deepEqual([cur({ project: "x" }).reason, checkOf(cur({}))], ["VERSION_NOT_ACCEPTED", "C-25.28"]);
  assert.equal(act(w, "accept").ok, true);
  assert.deepEqual([cur({}).reason, checkOf(cur({}))], ["VERSION_CURRENT_NO_PROJECT", "C-25.29"]);
  const other = w.project("Other", "alice", [Q2]);
  const severed = w.project("Severed", "alice", [], { severed: [Q] });
  const mine = w.project("Mine", "alice", [Q]);
  const bos = w.project("Bo's", "bo", [Q]);
  for (const p of [other, severed, "PROJ-2026-0404-none"])
    assert.deepEqual([cur({ project: p }).reason, checkOf(cur({ project: p }))], ["VERSION_CURRENT_UNRELATED", "C-25.30"], p);
  assert.equal(cur({ project: bos, viewer: V("alice") }).reason, "VERSION_CURRENT_UNRELATED", "a project the viewer may not see");
  const denied = cur({ project: bos, viewer: "class:admin", identity: ALICE });
  assert.equal(denied.reason, "PROJECT_ACT_NOT_A_PARTICIPANT", "seen, but not joined");
  const done = cur({ project: mine, identity: ALICE, reason: "we stand on it" });
  assert.deepEqual([done.ok, done.project, done.moves_state, done.to], [true, mine, false, "accepted"]);
});

test("R14: preview runs every refusal and writes nothing; accept, reject, consider and revert write state, state_by, state_at, state_reason and the affirmed parts with a Session Log entry; hide sets or clears hidden and never deletes", () => {
  const w = setup();
  const before = w.sha(Q);
  const pv = act(w, "reject", { reason: "does not hold up", preview: "1" });
  assert.deepEqual([pv.ok, pv.preview, pv.wrote, pv.would, pv.from, pv.to], [true, true, false, "reject", "suggested", "rejected"]);
  assert.equal(w.sha(Q), before, "nothing written");
  assert.equal(act(w, "reject", { preview: "1" }).reason, "VERSION_NO_REASON", "preview refuses as the act does");
  const rej = act(w, "reject", { reason: "does not hold up" });
  assert.deepEqual([rej.ok, rej.from, rej.to, rej.author, rej.reason], [true, "suggested", "rejected", ALICE, "does not hold up"]);
  const row = w.row(`SELECT state, state_by, state_at, state_reason, affirmed_parts FROM inquiry_basis_versions WHERE bundle_id=? AND name='first'`, Q);
  assert.deepEqual(row, { state: "rejected", state_by: ALICE, state_at: "2026-09-28T01:00:00Z", state_reason: "does not hold up", affirmed_parts: null });
  const qText = w.text(Q);
  assert.ok(qText !== null, "the question is held");
  assert.match(qText, /### Session 2026-09-28T01:00:00Z \| Version reject \| member:alice\nTrigger: op=versionreject on INQ-2026-0001-q\nChanges: reading 'first' suggested to rejected.\nReason: does not hold up\n/);
  assert.equal(act(w, "consider", { reason: "worth another look" }).to, "considering");
  assert.equal(act(w, "revert").to, "suggested");
  assert.equal(w.row(`SELECT state_reason FROM inquiry_basis_versions WHERE name='first'`)?.state_reason, "", "a move clears an earlier reason");
  assert.equal(act(w, "accept").to, "accepted");
  const hide = act(w, "hide");
  assert.deepEqual([hide.ok, hide.hidden, hide.moves_state], [true, true, false]);
  assert.equal(w.row(`SELECT hidden, state FROM inquiry_basis_versions WHERE name='first'`)?.hidden, 1);
  assert.equal(act(w, "hide", { hidden: "false" }).hidden, false);
  assert.equal(w.count("inquiry_basis_versions"), 2, "hiding never deletes");
  assert.deepEqual(Object.keys(VERSION_ACT_TO), ["accept", "reject", "consider", "revert", "current", "hide"]);
});

test("R15: current writes only the project — its current_versions row, last_updated and a Session Log entry with the reason; the inquiry's bytes do not change", () => {
  const w = setup();
  act(w, "accept");
  const p = w.project("Mine", "alice", [Q]);
  const qSha = w.sha(Q), pSha = w.sha(p);
  const qText = w.text(Q);
  const r = act(w, "current", { project: p, identity: ALICE, reason: "the team agreed" });
  assert.equal(r.ok, true);
  assert.equal(w.sha(Q), qSha, "the question's bundle_sha does not move");
  assert.equal(w.text(Q), qText);
  assert.notEqual(w.sha(p), pSha);
  const t = w.text(p);
  assert.ok(t !== null, "the project is held");
  assert.match(t, new RegExp(`current_versions:\\n  - inquiry: "${Q}"\\n    version: "first"\\n    at: "2026-09-28T01:00:00Z"\\n    by: "member:alice"`));
  assert.match(t, /last_updated: "2026-09-28T01:00:00Z"/);
  assert.match(t, /\| Stands on \| member:alice\nTrigger: op=versioncurrent on INQ-2026-0001-q\nChanges: this project now stands on reading 'first' of INQ-2026-0001-q.\nReason: the team agreed\n/);
  assert.deepEqual(w.bv.currentOf(p, Q, V("alice")), { project: p, version: "first", at: "2026-09-28T01:00:00Z", by: ALICE });
});

test("R30: a machine credential holds no act that moves, hides or makes current a version, concludes or narrows", () => {
  const w = setup();
  /** @type {VersionAct[]} */
  const acts = ["accept", "reject", "consider", "revert", "current", "hide"];
  for (const a of acts)
    assert.equal(act(w, a, { author: MACHINE, reason: "because" }).reason, "MACHINE_CANNOT_MOVE_VERSION", a);
  assert.equal(reasonOf(w.bv.conclude({ target: Q, author: "class:ai", conclusion: "x", falsifier: "y", version: "first" })), "MACHINE_CANNOT_CONCLUDE");
  assert.equal(reasonOf(w.bv.conclude({ target: Q, author: "class:ai", withdraw: true, project: "p", reason: "r" })), "MACHINE_CANNOT_CONCLUDE");
  assert.equal(reasonOf(w.bv.narrow({ target: Q, version: "first", ord: 0, author: MACHINE, viewer: V("alice") })), "NARROW_NOT_A_MEMBER");
  assert.equal(w.count("inquiry_basis_versions"), 2);
});

test("R31: one team's act never moves another's stance — CURRENT is written on the acting project only, never on the shared question", () => {
  const w = setup();
  act(w, "accept");
  const a = w.project("A", "alice", [Q]), b = w.project("B", "alice", [Q]);
  act(w, "current", { project: a, identity: ALICE });
  const bBefore = w.sha(b);
  const two = w.revise(Q, inqMd(Q, block(merge(version("first", [DOC], { state: "accepted", state_by: ALICE, state_at: "2026-09-28T01:00:00Z", state_reason: "" }),
    version("inq-leg", [Q2]), version("second", [DOC2], { state: "accepted", state_by: ALICE, state_at: T, state_reason: "" })))));
  assert.equal(two.ok, true, JSON.stringify(two).slice(0, 300));
  const aBefore = w.sha(a);
  act(w, "current", { project: b, identity: ALICE, version: "second" });
  assert.equal(w.sha(a), aBefore, "B's act leaves A's bytes alone");
  assert.deepEqual([w.bv.currentOf(a, Q, V("alice"))?.version, w.bv.currentOf(b, Q, V("alice"))?.version], ["first", "second"]);
  assert.notEqual(w.sha(b), bBefore);
  assert.equal(w.text(Q)?.includes("current_versions"), false, "never on the shared question");
});

test("R12–R15 through the ops: the six dispatch entries read the stamps from the query string only; the op map holds R50's projectquestions beside them", () => {
  const w = setup();
  const url = new URL(`https://x/?target=${Q}&version=first&author=${encodeURIComponent(ALICE)}&viewer=${encodeURIComponent(V("alice"))}`);
  const ops = basisVersionsOps(w.bv, url, { author: "member:mallory", reason: "moved by body" });
  const r = ops.versionreject();
  assert.deepEqual([r.ok, r.author, r.reason], [true, ALICE, "moved by body"]);
  /* the six acts are VERSION_ACT_TO's own; the module's other ops are named one by one (K3268) */
  /* the op map's own entries, each read by its name as indexing the map reads it */
  const table = new Map(Object.entries(ops));
  for (const act of Object.keys(VERSION_ACT_TO)) assert.equal(typeof table.get(`version${act}`), "function", act);
  for (const op of ["basisversions", "versioncompare", "projectquestions"]) assert.equal(typeof table.get(op), "function", op);
  for (const op of ["narrow", "narrowcandidates", "conclude", "withdrawconclusion"]) assert.equal(typeof table.get(op), "function", op);
  assert.equal(Object.keys(ops).length, 13, "no op beyond these");
});
