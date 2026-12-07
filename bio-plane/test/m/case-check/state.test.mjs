/* case-check R2: caseCheckOf, one check's state computed at the read; its fence; its op. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { standard, args, V, P, P2, F1, F2, NOW, made, seen, voided, refused } from "./fixture.mjs";
/** @import { World, LapseKind } from "./fixture.mjs" */
/** @import { CaseCheckAnswer, CheckStateAnswer, VoidCause } from "../../../src/case-check/index.mjs" */
import { caseCheckOps, noSuchCase, CASE_CHECK_CHECKS } from "../../../src/case-check/index.mjs";

const CASE = "CASE-2026-0001";
/** @param {World} w @param {string[]} [targets] */
function held(w, targets = [F1, F2]) {
  const r = made(w.c.checkAndHold(args(targets)));
  assert.equal(r.ok, true, JSON.stringify(r));
  return r;
}
/** @param {CaseCheckAnswer} a @param {VoidCause[]} why */
function voidWith(a, why) {
  assert.deepEqual(a.ok && a.state === "void" ? [a.ok, a.state, a.why, a.key, a.keys] : [a.ok, a.ok ? a.state : a.reason],
    [true, "void", why, `case.check.void.${why[0]}`, why.map((x) => `case.check.void.${x}`)], JSON.stringify(a));
}

/** What a state answers of the check's instant and author, where it answers them. @param {CheckStateAnswer} a */
const atBy = (a) => ("checked_at" in a ? [a.checked_at, a.by] : [undefined, undefined]);

test("R2: an untouched check reads held, with checked_at and by; it is found by the check, by the edition, and by the case's latest prepared edition alike", () => {
  const w = standard();
  const r = held(w);
  const want = { ok: true, check: r.check, case: CASE, edition: 1, checked_at: NOW, by: "ann", state: "held", key: "case.check.held" };
  assert.deepEqual(w.c.caseCheckOf({ case: CASE }), want);
  assert.deepEqual(w.c.caseCheckOf({ case: CASE, edition: 1 }), want);
  assert.deepEqual(w.c.caseCheckOf({ check: r.check }), want);
  assert.deepEqual(w.c.caseCheckOf({ case: CASE, check: r.check }), want);
});

test("R2: void document_replaced when the stored preparation of that case edition is no longer at doc_sha: a re-authored acknowledgement list (case-authoring R20) voids it, and so does a new preparation (control: held before)", () => {
  const w = standard();
  held(w);
  assert.equal(seen(w.c.caseCheckOf({ case: CASE })).state, "held");
  w.reauthor(CASE, 1);
  voidWith(w.c.caseCheckOf({ case: CASE }), ["document_replaced"]);
  const w2 = standard();
  const r2 = held(w2);
  w2.caseAuthoring.publishCase(args([F1, F2]), undefined);
  const asked = w2.calls.sources.length;
  voidWith(w2.c.caseCheckOf({ check: r2.check }), ["document_replaced"]);
  assert.equal(w2.calls.sources.length, asked, "the lapse reads are not asked of a replaced text");
});

test("R2: void member_moved names each member whose current bundle_sha is not the one pinned (control: the other member, unmoved, is not named)", () => {
  const w = standard();
  const r = held(w);
  w.move(F2, "sha-new");
  const a = w.c.caseCheckOf({ case: CASE });
  voidWith(a, ["member_moved"]);
  assert.deepEqual(voided(a).moved, [{ bundle_id: F2, pinned: r.members[1]?.version_sha, current: "sha-new" }]);
});

test("R2: void source_lapsed, accepted_work_lapsed and marks_lapsed, each when case-carriage answers a row over the checked text, from the check's checked_at (its R21, R19 read as the check's by, R20); several causes are each named, in R2's order", () => {
  const w = standard();
  held(w);
  w.clock.now = "2026-10-20T08:00:00Z";
  w.cc.sources = [{ capture: "c1" }];
  voidWith(w.c.caseCheckOf({ case: CASE }), ["source_lapsed"]);
  const asked = w.calls.sources.at(-1);
  assert.match(String(asked?.text), /case_id: CASE-2026-0001/, "the checked text itself");
  assert.equal(asked?.since, NOW, "over the interval from the check's checked_at, never from the read");
  w.cc.sources = [];
  w.cc.accepted = { withdrawn: [{ ref: "imported:x", edition: 1 }], undisclosed: [] };
  voidWith(w.c.caseCheckOf({ case: CASE }), ["accepted_work_lapsed"]);
  assert.equal(w.calls.accepted.at(-1)?.signer, "ann", "read as the check's by");
  assert.equal(w.calls.accepted.at(-1)?.fm["case_id"], CASE);
  assert.equal(w.calls.accepted.at(-1)?.since, NOW);
  assert.equal(w.calls.marks.at(-1)?.since, NOW);
  w.cc.accepted = null;
  w.cc.marks = [{ ref: "p", sha: "s", kind: "photo", why: "w" }];
  voidWith(w.c.caseCheckOf({ case: CASE }), ["marks_lapsed"]);
  w.cc.sources = [{ capture: "c1" }];
  w.cc.accepted = { withdrawn: [], undisclosed: [{ flag: "f" }] };
  w.move(F1);
  voidWith(w.c.caseCheckOf({ case: CASE }), ["member_moved", "source_lapsed", "accepted_work_lapsed", "marks_lapsed"]);
  w.cc.sources = []; w.cc.accepted = null; w.cc.marks = [];
  voidWith(w.c.caseCheckOf({ case: CASE }), ["member_moved"]);
});

test("R2: member_moved is latched: a member moved and moved back to the pinned sha (a reverted bundle.md) still reads moved, by its commit count (control: untouched, held)", () => {
  const w = standard();
  const r = held(w);
  assert.equal(seen(w.c.caseCheckOf({ case: CASE })).state, "held");
  const pinned = r.members[0]?.version_sha ?? null;
  w.move(F1);
  w.move(F1, pinned);
  assert.equal(w.head(F1), pinned);
  const a = w.c.caseCheckOf({ case: CASE });
  voidWith(a, ["member_moved"]);
  assert.deepEqual(voided(a).moved, [{ bundle_id: F1, pinned, current: pinned }]);
  w.st.sql.exec(`DELETE FROM bundles WHERE bundle_id=?`, F2);
  assert.deepEqual(voided(w.c.caseCheckOf({ case: CASE })).moved?.map((m) => [m.bundle_id, m.current]), [[F1, pinned], [F2, null]], "a member gone is moved");
});

test("R2: a void check stays void when its cause is undone (a preparation stored again is a new one; a finding's new version is a new sha): re-running R1 makes a new check, which reads held", () => {
  const w = standard();
  const r = held(w);
  w.reauthor(CASE, 1);
  w.move(F1);
  const fresh = held(w);
  assert.notEqual(fresh.check, r.check);
  voidWith(w.c.caseCheckOf({ check: r.check }), ["document_replaced", "member_moved"]);
  assert.equal(seen(w.c.caseCheckOf({ case: CASE })).state, "held");
});

/** @type {[LapseKind, VoidCause, unknown][]} */
const LAPSES = [["sources", "source_lapsed", { capture: "c1" }],
                ["accepted", "accepted_work_lapsed", { ref: "imported:x", edition: 1 }],
                ["marks", "marks_lapsed", { ref: "p", sha: "s", kind: "photo", why: "the copy changed since" }]];

test("R2 (T46; N907, K2833): each lapse cause is latched: a lapse made after the check and undone before the read reads void with that why (control: nothing lapsed since the check reads held)", () => {
  for (const [k, why, row] of LAPSES) {
    const w = standard();
    const r = held(w);
    w.clock.now = "2026-10-12T09:00:00Z";
    assert.equal(seen(w.c.caseCheckOf({ check: r.check })).state, "held", `control ${k}: nothing lapsed since the check`);
    w.lapse(k, row);
    w.clock.now = "2026-10-13T09:00:00Z";
    w.undo(k);
    w.clock.now = "2026-10-14T09:00:00Z";
    const a = w.c.caseCheckOf({ check: r.check });
    voidWith(a, [why]);
    const v = voided(a);
    assert.deepEqual([v.checked_at, v.by], [NOW, "ann"], k);
    voidWith(w.c.caseCheckOf({ case: CASE }), [why]);
    /* a new check, made after the lapse was undone, reads held: re-running R1 is the way back */
    const fresh = made(w.c.checkAndHold(args([F1, F2], { statement: `Again, ${k}.` })));
    assert.equal(fresh.ok, true, JSON.stringify(fresh));
    assert.equal(seen(w.c.caseCheckOf({ check: fresh.check })).state, "held", `a new check ${k}`);
    voidWith(w.c.caseCheckOf({ check: r.check }), ["document_replaced"]);
  }
});

test("R2 (T46): a lapse undone before the check was made does not void it, and a lapse still standing does (controls for the latch)", () => {
  for (const [k, why, row] of LAPSES) {
    const w = standard();
    w.clock.now = "2026-10-01T00:00:00Z";
    w.lapse(k, row);
    w.clock.now = "2026-10-02T00:00:00Z";
    w.undo(k);
    w.clock.now = NOW;
    const r = held(w);
    w.clock.now = "2026-10-14T09:00:00Z";
    assert.equal(seen(w.c.caseCheckOf({ check: r.check })).state, "held", `${k}: undone before the check`);
    w.lapse(k, row);
    voidWith(w.c.caseCheckOf({ check: r.check }), [why]);
  }
});

test("R2 (T46): a replaced preparation or a moved member stays void when undone, beside the lapse causes", () => {
  const w = standard();
  const r = held(w);
  w.move(F1, "elsewhere"); w.move(F1, r.members[0]?.version_sha ?? null);
  voidWith(w.c.caseCheckOf({ check: r.check }), ["member_moved"]);
});

test("R2: undetermined when any read fails (each lapse read throwing or answering outside its shape, the checked text unreadable): it fails closed, never held, and never throws (control: the same check reads held)", () => {
  const boom = () => { throw new Error("unreadable"); };
  /** @type {[LapseKind, (() => never) | string | null][]} */
  const cases = [["sources", boom], ["sources", "not a list"], ["accepted", boom], ["accepted", "yes"],
                 ["marks", boom], ["marks", null]];
  /* a case-carriage without the interval reads (R19–R21) is a failed read too, never one answered at the instant */
  /** @type {("sourcesLapsedSince" | "acceptedWorkLapsedSince" | "marksLapsedSince")[]} */
  const READS = ["sourcesLapsedSince", "acceptedWorkLapsedSince", "marksLapsedSince"];
  for (const read of READS) {
    const w = standard();
    held(w);
    const kept = w.caseCarriage[read];
    Object.assign(w.caseCarriage, { [read]: undefined });
    assert.equal(seen(w.c.caseCheckOf({ case: CASE })).state, "undetermined", read);
    Object.assign(w.caseCarriage, { [read]: kept });
    assert.equal(seen(w.c.caseCheckOf({ case: CASE })).state, "held", `control ${read}`);
  }
  for (const [k, v] of cases) {
    const w = standard();
    const r = held(w);
    w.cc[k] = v;
    const a = seen(w.c.caseCheckOf({ case: CASE }));
    assert.deepEqual([a.ok, a.state, a.key, a.check, ...atBy(a)], [true, "undetermined", "case.check.undetermined", r.check, NOW, "ann"], `${k}`);
    w.cc[k] = k === "accepted" ? null : [];
    assert.equal(seen(w.c.caseCheckOf({ case: CASE })).state, "held", `control ${k}`);
  }
  /* a read that fails before any check is found: undetermined, never thrown */
  const w = standard();
  held(w);
  w.st.db.exec(`DROP TABLE case_documents`);
  const a = seen(w.c.caseCheckOf({ case: CASE }));
  assert.deepEqual([a.ok, a.state, a.key], [true, "undetermined", "case.check.undetermined"]);
});

test("R2: published, with the edition, once that edition is ratified (publication R40's published_cases)", () => {
  const w = standard();
  const r = held(w);
  w.ratify(CASE, 1);
  const a = seen(w.c.caseCheckOf({ case: CASE }));
  assert.deepEqual(a.state === "published" ? [a.state, a.published_edition, a.check, a.checked_at, a.by, a.key] : [a.state], ["published", 1, r.check, NOW, "ann", null]);
  w.move(F1);
  assert.equal(seen(w.c.caseCheckOf({ check: r.check })).state, "published", "a ratified edition answers published whatever moved");
});

test("R2: none when there is no check: a case prepared and never checked, an edition with none, a check not of that case; checked_at and by are not answered", () => {
  const w = standard();
  w.caseAuthoring.publishCase(args([F1]), undefined);
  assert.deepEqual(w.c.caseCheckOf({ case: CASE }), { ok: true, state: "none", case: CASE, edition: 1, check: null, key: null });
  const r = held(w);
  assert.equal(seen(w.c.caseCheckOf({ case: CASE, edition: 2 })).state, "none");
  assert.equal(seen(w.c.caseCheckOf({ case: "CASE-2026-0099", check: r.check })).state, "none");
  assert.equal(seen(w.c.caseCheckOf({ check: "CHK-2026-0000" })).state, "none");
  assert.equal(seen(w.c.caseCheckOf({ case: CASE })).state, "held", "control");
});

test("R2: with viewer it is fenced as publication R1 is: no standing in the case's project answers NO_SUCH_CASE (C-148.1), byte-identical to an absent case; a participant reads the state; without viewer it is read as the plane", () => {
  const w = standard();
  const r = held(w);
  const outsider = w.c.caseCheckOf({ case: CASE, viewer: V("out") });
  const quinn = w.c.caseCheckOf({ check: r.check, viewer: V("quinn") });
  const absent = refused(w.c.caseCheckOf({ case: "CASE-2026-0404", viewer: V("ann") }));
  const absentCheck = w.c.caseCheckOf({ check: "CHK-2026-0404", viewer: V("ann") });
  const nobody = w.c.caseCheckOf({ case: CASE, viewer: "" });
  for (const a of [outsider, quinn, absentCheck, nobody]) assert.equal(JSON.stringify(a), JSON.stringify(absent));
  assert.deepEqual([absent.ok, absent.reason, absent.code, absent.check, absent.translation],
                   [false, "NO_SUCH_CASE", "NO_SUCH_CASE", "C-148.1", CASE_CHECK_CHECKS.NO_SUCH_CASE.translation]);
  assert.deepEqual(absent, noSuchCase());
  assert.equal(seen(w.c.caseCheckOf({ case: CASE, viewer: V("ed") })).state, "held", "control: a participant");
  assert.equal(seen(w.c.caseCheckOf({ case: CASE, viewer: V("ann") })).state, "held");
  assert.equal(seen(w.c.caseCheckOf({ case: CASE })).state, "held", "the plane");
  assert.ok(w.calls.standing.some((s) => s.doc.case_id === CASE && s.viewer === V("out")), "asked through hasCaseStanding");
  /* a check whose preparation is gone is fenced by the project it recorded, never opened */
  w.st.sql.exec(`DELETE FROM case_documents`);
  assert.equal(JSON.stringify(w.c.caseCheckOf({ check: r.check, viewer: V("out") })), JSON.stringify(absent));
  const kept = voided(w.c.caseCheckOf({ check: r.check, viewer: V("ed") }));
  assert.deepEqual([kept.state, kept.why], ["void", ["document_replaced"]]);
});

test("R2: it writes nothing, and op=casecheck reads its viewer from the query, a call with no stamp fenced as no one", () => {
  const w = standard();
  const r = held(w);
  w.cc.sources = [{ capture: "c" }];
  const before = w.snapshot();
  for (const viewer of [undefined, V("ann"), V("out")]) w.c.caseCheckOf({ case: CASE, viewer });
  w.cc.sources = () => { throw new Error("x"); };
  w.c.caseCheckOf({ case: CASE });
  assert.deepEqual(w.snapshot(), before);
  /** @param {string} qs @param {unknown} [body] */
  const op = (qs, body = {}) => caseCheckOps(w.c, new URL(`http://do/casecheck?${qs}`), body).casecheck();
  w.cc.sources = [];
  assert.equal(seen(op(`case=${CASE}&viewer=${encodeURIComponent(V("ann"))}`)).state, "held");
  assert.equal(seen(op(`check=${r.check}&viewer=${encodeURIComponent(V("ann"))}`, { viewer: V("out") })).state, "held");
  assert.equal(refused(op(`case=${CASE}&viewer=${encodeURIComponent(V("out"))}`, { viewer: V("ann") })).reason, "NO_SUCH_CASE");
  assert.equal(refused(op(`case=${CASE}`)).reason, "NO_SUCH_CASE", "no stamp: fenced, never the plane");
  assert.equal(seen(op(`case=${CASE}&edition=1&viewer=${encodeURIComponent(V("ed"))}`)).state, "held");
  void P; void P2;
});
