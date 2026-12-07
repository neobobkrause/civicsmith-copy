/* reevaluation: the obligation, derived on read (R1–R6), §5.4's cascade events and a recorded re-evaluation (R16), a
   weaker derivation under a published edition (R17), and the invariants that bind them (R18–R21). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, inquiryMd, V, MACHINE } from "./fixture.mjs";
import { REEVALUATION_ACT_CHECKS, CAUSE_SOURCES } from "../../../src/reevaluation/index.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
/** @import { World, WorldOptions, InquiryOptions, EarnedOverride } from "./fixture.mjs" */
/** @import { ReevaluationsAnswer, FindingChange, Obligation, ActRefusal, RecordAnswer } from "../../../src/reevaluation/index.mjs" */
/** @import { StrengthAnswer } from "../../../src/strength/index.mjs" */

const DOC = "INFO-2026-0001-doc", T = "INQ-2026-0001-target", DEP = "INQ-2026-0002-dep", DEP2 = "INQ-2026-0003-dep2";
const ADMIN = "class:admin";
const C1 = "INQ-2026-0004-child", C2 = "INQ-2026-0005-sib";

/** `v`, failing the test when it is undefined. @template T @param {T | undefined} v @returns {T} */
const present = (v) => { assert.ok(v !== undefined, "a value is present"); return v; };
/** A read that answered, as every read here but a refused one does. @param {ReevaluationsAnswer} a */
const owed = (a) => { assert.ok(a.ok, "the read answered"); return a; };
/** A read refused. @param {ReevaluationsAnswer} a */
const unfound = (a) => { assert.ok(!a.ok, "the read is refused"); return a; };
/** A finding `changesOf` names that the record holds. @param {FindingChange | undefined} f */
const held = (f) => { assert.ok(f !== undefined && !("absent" in f), "the finding is held"); return f; };
/** A recorded re-evaluation refused. @param {ActRefusal | RecordAnswer} a */
const actRefused = (a) => { assert.ok(!a.ok, "the act is refused"); return a; };
/** A recorded re-evaluation written. @param {ActRefusal | RecordAnswer} a */
const recorded = (a) => { assert.ok(a.ok, "the act is recorded"); return a; };
/** A dependent's strength pair, answered. @param {StrengthAnswer} s */
const paired = (s) => { assert.ok(s.ok, "the pair is answered"); return s; };

/** A target question, a dependent resting on it, and a document the dependent also rests on.
 *  @param {WorldOptions & {dep?: InquiryOptions}} [opts] */
function base(opts = {}) {
  const w = world(opts);
  w.doc(DOC);
  w.inquiry(T, {});
  w.inquiry(DEP, { legs: [{ target: T }, { target: DOC }], ...(opts.dep || {}) });
  return w;
}
/** @param {World} w @param {string} id @param {InquiryOptions} [opts] */
const move = (w, id, opts) => w.promote(id, inquiryMd(id, opts));

test("R1 R18: a read writes nothing; an absent or unseen target is NO_SUCH_BUNDLE; with no target every basis target is asked", () => {
  const w = base();
  const before = w.snapshot();
  const r = owed(w.r.reevaluations({ viewer: ADMIN }));
  assert.deepEqual([r.ok, r.count, r.obligations], [true, 0, []], "nothing moved, nothing owed");
  assert.deepEqual(w.r.reevaluations({ target: "INQ-2026-0099-none", viewer: ADMIN }),
    { ok: false, reason: "NO_SUCH_BUNDLE", target: "INQ-2026-0099-none" });
  assert.equal(unfound(w.r.reevaluations({ target: T, viewer: null })).reason, "NO_SUCH_BUNDLE", "an absent viewer sees nothing");
  move(w, T, { state: "deferred", disposition: '"set down"' });
  const mid = w.snapshot();
  const all = owed(w.r.reevaluations({ viewer: ADMIN }));
  assert.equal(all.count, 1);
  assert.deepEqual(owed(w.r.reevaluations({ target: T, viewer: ADMIN })).obligations, all.obligations);
  assert.deepEqual(w.snapshot(), mid, "the obligation is a query: no read writes");
  assert.notDeepEqual(before, mid);
});

test("R2: supersession, deferred, dismissed and reopened are facts of the target's own row; a dependent with no cause is not listed", () => {
  {
    const w = base();
    move(w, T, { state: "deferred", disposition: '"set down"' });
    const o = present(owed(w.r.reevaluations({ viewer: ADMIN })).obligations[0]);
    assert.deepEqual([o.bundle_id, o.target, o.target_state, o.causes.map((c) => c.source)], [DEP, T, "deferred", ["deferred"]]);
    assert.equal(present(o.causes[0]).since, "2026-09-27T00:00:00Z");
    assert.match(present(o.causes[0]).detail, /set down/);
  }
  {
    const w = base();
    move(w, T, { state: "dismissed", disposition: '"abandoned"' });
    assert.deepEqual(owed(w.r.reevaluations({ viewer: ADMIN })).obligations.map((o) => present(o.causes[0]).source), ["dismissed"]);
  }
  {
    const w = base();
    move(w, T, { state: "open", prior: "deferred" });
    const o = present(owed(w.r.reevaluations({ viewer: ADMIN })).obligations[0]);
    assert.equal(present(o.causes[0]).source, "reopened");
    assert.match(present(o.causes[0]).detail, /picked back up from deferred/);
  }
  {
    const w = base();
    move(w, T, { state: "open", prior: "concluded" });
    assert.equal(present(present(owed(w.r.reevaluations({ viewer: ADMIN })).obligations[0]).causes[0]).source, "reopened", "concluded -> open is a reopening (DEC-72)");
  }
  {
    /* supersession: a real division of the target, a published dependent resting on it (a frozen leg does not refuse) */
    const w = world({ caseMembers: new Set([DEP]) });
    const DOC2 = "INFO-2026-0002-doc";
    w.doc(DOC); w.doc(DOC2);
    w.inquiry(T, { legs: [{ target: DOC }, { target: DOC2 }] });
    w.inquiry(DEP, { legs: [{ target: T }] });
    const d = w.k.divide({ target: T, reason: "two questions", viewer: "admin", author: V("alice"),
      children: [{ id: C1, question: "First half?", legs: [0] }, { id: C2, question: "Second half?", legs: [1] }] });
    assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
    const o = present(owed(w.r.reevaluations({ viewer: ADMIN })).obligations[0]);
    assert.deepEqual([o.bundle_id, present(o.causes[0]).source, [...present(o.superseded_by)].sort()], [DEP, "supersession", [C1, C2]]);
    assert.match(present(o.causes[0]).detail, /nothing here re-points it for you/);
  }
  {
    /* no cause: the target open with no prior disposition */
    const w = base();
    move(w, T, { state: "open", prior: "null" });
    assert.equal(owed(w.r.reevaluations({ viewer: ADMIN })).count, 0);
  }
});

test("R2: the edition arm is per leg: a leg naming an earlier edition, or none, of a target at a later edition", () => {
  const w = world();
  w.inquiry(T, {});
  w.inquiry(DEP, { legs: [{ target: T, target_edition: 1 }] });
  w.inquiry(DEP2, { legs: [{ target: T }] });
  w.inquiry("INQ-2026-0006-current", { legs: [{ target: T, target_edition: 2 }] });
  w.publish(T, 1); w.publish(T, 2);
  const r = owed(w.r.reevaluations({ viewer: ADMIN }));
  assert.deepEqual(r.obligations.map((o) => o.bundle_id), [DEP, DEP2], "a leg at the latest edition owes nothing");
  const c1 = present(present(r.obligations[0]).causes[0]);
  assert.deepEqual([c1.source, c1.ord, c1.cited_edition, c1.latest_edition, c1.latest_ratified_edition], ["edition", 0, 1, 2, 2]);
  assert.match(c1.detail, /rests on edition 1 of .* now stands at edition 2/);
  assert.deepEqual([present(present(r.obligations[1]).causes[0]).cited_edition], [null]);
  assert.match(present(present(r.obligations[1]).causes[0]).detail, /names no edition/);
  assert.equal(present(present(r.obligations[0]).legs[0]).target_edition, 1);
});

test("R3 R20: a dependent the viewer may not see is withheld whole and uncounted; a severed leg is listed, marked and worded", () => {
  const w = base();
  w.member("ann");
  /* a severed leg: the dependent's reference to the target is recorded severed */
  w.inquiry(DEP2, { legs: [{ target: T }], refs: [{ target: T, rel: "cites", status: "severed" }] });
  move(w, T, { state: "deferred", disposition: '"set down"' });
  const all = owed(w.r.reevaluations({ viewer: ADMIN }));
  const sev = present(all.obligations.find((o) => o.bundle_id === DEP2));
  assert.deepEqual(sev.legs.map((l) => l.status), ["severed"]);
  assert.deepEqual(present(all.obligations.find((o) => o.bundle_id === DEP)).legs.map((l) => l.status), ["confirmed"]);
  for (const o of all.obligations) for (const l of o.legs) assert.ok(["severed", "confirmed"].includes(l.status));
  /* the edition wording for a severed leg */
  w.publish(T, 1); w.publish(T, 2);
  const e = present(present(owed(w.r.reevaluations({ viewer: ADMIN })).obligations.find((o) => o.bundle_id === DEP2)).causes.find((c) => c.source === "edition"));
  assert.match(e.detail, /WITHDRAWN \(severed\).*supports nothing.*DEC-70/s);
  /* a member sees the same facts; an unrecognised viewer sees nothing, and no count says so */
  const asMember = owed(w.r.reevaluations({ viewer: V("ann") }));
  assert.deepEqual(asMember.obligations.map((o) => o.bundle_id), all.obligations.map((o) => o.bundle_id).filter(Boolean));
  const none = owed(w.r.reevaluations({ viewer: "nobody" }));
  assert.deepEqual([none.count, Object.keys(none).filter((k) => /withheld|hidden/.test(k))], [0, []]);
  assert.equal(none.out_of_view, undefined, "the untargeted listing states nothing");
});

/* R20: a bundle filed in a project `owen` owns, which a member outside it (`ann`) may not see (membership R43, through
   its viewerPredicate). This module gates through that function, never a membership instance, so the record fact a
   real hiding rests on is laid down: the bundle's `project` column (record-core R37). */
/** @type {WeakMap<World, string>} */
const outOfView = new WeakMap();
/** @param {World} w @param {...string} ids */
function hide(w, ...ids) {
  if (!outOfView.has(w)) outOfView.set(w, w.project("Out of view", "owen"));
  const P = outOfView.get(w);
  for (const id of ids) w.st.sql.exec(`UPDATE bundles SET project=? WHERE bundle_id=?`, P, id);
}

/** A division of T into C1 and C2, with DEP (published) resting on T: DEP's obligation names both superseders. */
function divided() {
  const w = world({ caseMembers: new Set([DEP]) });
  const DOC2 = "INFO-2026-0002-doc";
  w.doc(DOC); w.doc(DOC2);
  w.inquiry(T, { legs: [{ target: DOC }, { target: DOC2 }] });
  w.inquiry(DEP, { legs: [{ target: T }] });
  const d = w.k.divide({ target: T, reason: "two questions", viewer: "admin", author: V("alice"),
    children: [{ id: C1, question: "First half?", legs: [0] }, { id: C2, question: "Second half?", legs: [1] }] });
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  return w;
}

test("R2 R9 R20: a superseder the viewer may not see is withheld from superseded_by, never a null; none left, the key is absent; the cause stands and out_of_view says so", () => {
  const w = divided();
  const asAdmin = () => JSON.stringify([w.r.reevaluations({ viewer: ADMIN }), w.r.reevaluations({ target: T, viewer: ADMIN }),
                                        w.r.changesOf({ findings: [T], viewer: ADMIN })]);
  const before = asAdmin();
  /* one hidden */
  hide(w, C1);
  for (const r of [owed(w.r.reevaluations({ viewer: V("ann") })), owed(w.r.reevaluations({ target: T, viewer: V("ann") }))]) {
    const o = present(r.obligations[0]);
    assert.deepEqual([o.bundle_id, present(o.causes[0]).source, o.superseded_by, o.out_of_view], [DEP, "supersession", [C2], true]);
    assert.ok(!JSON.stringify(r).includes(C1), "no id of the hidden superseder, anywhere");
  }
  assert.equal(owed(w.r.reevaluations({ viewer: V("ann") })).out_of_view, undefined, "a listing states nothing at its top");
  assert.equal(owed(w.r.reevaluations({ target: T, viewer: V("ann") })).out_of_view, true, "a read about one target states it");
  const f = held(w.r.changesOf({ findings: [T], viewer: V("ann") }).findings[0]);
  assert.deepEqual([f.superseded_by, f.out_of_view, f.causes.map((c) => c.source)], [[C2], true, ["supersession"]]);
  /* both hidden: the key is left out, never [] or [null], and the cause and its since stand */
  hide(w, C2);
  const t = owed(w.r.reevaluations({ target: T, viewer: V("ann") }));
  const o = present(t.obligations[0]);
  assert.deepEqual(["superseded_by" in o, o.out_of_view, t.out_of_view, present(o.causes[0]).source, typeof present(o.causes[0]).since],
    [false, true, true, "supersession", "string"]);
  const g = held(w.r.changesOf({ findings: [T], viewer: V("ann") }).findings[0]);
  assert.deepEqual(["superseded_by" in g, g.out_of_view, g.causes.map((c) => c.source)], [false, true, ["supersession"]]);
  assert.ok(![C1, C2].some((id) => JSON.stringify([t, g]).includes(id)));
  /* negative control: an administrator's answers are byte for byte what they were, with no out_of_view key */
  assert.equal(asAdmin(), before);
  assert.ok(!before.includes("out_of_view"));
  /* and the owner, who sees both, is given both, with no key */
  const owen = owed(w.r.reevaluations({ target: T, viewer: V("owen") }));
  assert.deepEqual([[...present(present(owen.obligations[0]).superseded_by)].sort(), owen.out_of_view, present(owen.obligations[0]).out_of_view],
    [[C1, C2], undefined, undefined]);
});

test("R3 R20: a targeted read by a viewer who sees the target and not a dependent: the dependent is absent and uncounted, and out_of_view says only that", () => {
  const w = base();
  w.inquiry(DEP2, { legs: [{ target: T }] });
  move(w, T, { state: "deferred", disposition: '"set down"' });
  const seeing = owed(w.r.reevaluations({ target: T, viewer: V("ann") }));
  assert.deepEqual([seeing.obligations.map((o) => o.bundle_id), seeing.out_of_view], [[DEP, DEP2], undefined],
    "negative control: a viewer who sees both is given no key");
  hide(w, DEP);
  const r = owed(w.r.reevaluations({ target: T, viewer: V("ann") }));
  assert.deepEqual([r.obligations.map((o) => o.bundle_id), r.count, r.out_of_view], [[DEP2], 1, true]);
  assert.ok(!JSON.stringify(r).includes(DEP + '"') && !JSON.stringify(r).includes("withheld_count"), "no id, no count");
  assert.deepEqual(Object.keys(r).filter((k) => /withheld|hidden/.test(k)), []);
  const owen = owed(w.r.reevaluations({ target: T, viewer: V("owen") }));
  assert.deepEqual([owen.obligations.map((o) => o.bundle_id), owen.out_of_view], [[DEP, DEP2], undefined]);
});

test("R20 (K905): the untargeted sweep withholds whole an obligation whose target the viewer may not see; a target the record no longer holds is no one's to see, and its deletion cause stands", () => {
  const w = base();
  move(w, T, { state: "deferred", disposition: '"set down"' });
  /* negative control: before the target is hidden, ann is given the obligation */
  assert.deepEqual(owed(w.r.reevaluations({ viewer: V("ann") })).obligations.map((o) => [o.bundle_id, o.target]), [[DEP, T]]);
  hide(w, T);
  const r = owed(w.r.reevaluations({ viewer: V("ann") }));
  assert.deepEqual([r.obligations, r.count, r.out_of_view], [[], 0, undefined], "withheld whole, uncounted, unstated");
  assert.ok(!JSON.stringify(r).includes(T));
  assert.equal(unfound(w.r.reevaluations({ target: T, viewer: V("ann") })).reason, "NO_SUCH_BUNDLE");
  for (const viewer of [ADMIN, V("owen")])
    assert.deepEqual(owed(w.r.reevaluations({ viewer })).obligations.map((o) => [o.bundle_id, o.target]), [[DEP, T]]);
  /* deletion: the leg naming a document the record no longer holds is still owed, to ann too */
  w.st.sql.exec(`DELETE FROM bundles WHERE bundle_id=?`, DOC);
  assert.deepEqual(owed(w.r.reevaluations({ viewer: V("ann") })).obligations.map((o) => [o.target, present(o.causes[0]).source]),
    [[DOC, "deletion"]]);
});

test("R4: reeval from the first cause; the dependent's stored triple beside it, never merged; its strength pair unaltered", () => {
  const w = base({ dep: { extra: ["reeval_pending:", "  flag: true", "  since: \"2026-09-20T00:00:00Z\"", "  source: annotation"] } });
  move(w, T, { state: "deferred", disposition: '"set down"' });
  const o = present(owed(w.r.reevaluations({ viewer: ADMIN })).obligations[0]);
  assert.deepEqual(o.reeval, { flag: true, since: present(o.causes[0]).since, source: "deferred" });
  assert.deepEqual(o.stored, { flag: true, since: "2026-09-20T00:00:00Z", source: "annotation" });
  const s = paired(w.strength.strengthOf(DEP));
  assert.deepEqual(o.strength, { capture: s.capture, connection: s.connection, testimony: s.testimony, depth_bound: s.depth_bound });
  const w2 = base();
  move(w2, T, { state: "deferred", disposition: '"set down"' });
  assert.deepEqual(present(owed(w2.r.reevaluations({ viewer: ADMIN })).obligations[0]).stored, { flag: null, since: null, source: null });
});

/** Every target earns at most C (a replay's capture). @type {EarnedOverride} */
const earnsC = (subject, targets) => {
  /** @type {{[target: string]: {mode: string, grade: string, why: string}}} */
  const capture = {};
  for (const t of targets) capture[t] = { mode: "ceiling", grade: "C", why: "a replay earns C" };
  return { earned: { capture } };
};

test("R5: a capture letter on a leg whose target is not an inquiry is bounded by what the target earns; both fields always present", () => {
  const w = base({
    earnedOverride: earnsC,
    dep: { legs: [{ target: T }, { target: DOC, grade: "B", grade_axis: "capture", grade_source: "capture" }] },
  });
  w.doc("INFO-2026-0002-moved");
  move(w, T, { state: "deferred", disposition: '"set down"' });
  const o = present(owed(w.r.reevaluations({ viewer: ADMIN })).obligations[0]);
  const leg = present(o.legs[0]);
  assert.deepEqual(Object.keys(leg).sort(), ["grade", "grade_authored", "grade_axis", "grade_source", "grade_why", "ord",
    "role", "status", "target_edition"].sort());
  assert.deepEqual([leg.grade, leg.grade_authored, leg.grade_why], [null, null, null], "an ungraded leg: nothing invented");
  /* the capture leg on the document, when the document is the moved target */
  const w3 = world({ earnedOverride: earnsC });
  w3.doc(DOC, null, {});
  w3.inquiry(DEP, { legs: [{ target: DOC, grade: "B", grade_axis: "capture", grade_source: "capture" }] });
  w3.redoc(DOC, ["source_status: modified"]);
  const o3 = present(owed(w3.r.reevaluations({ viewer: ADMIN })).obligations[0]);
  const leg3 = present(o3.legs[0]);
  assert.deepEqual([leg3.grade, leg3.grade_authored], ["C", "B"]);
  const why = leg3.grade_why;
  assert.ok(typeof why === "string", "the bound is worded");
  assert.match(why, /no more than C/);
});

test("R6: obligations ordered by dependent id then target; the answer carries count", () => {
  const w = world();
  const T2 = "INQ-2026-0000-first";
  w.inquiry(T, {}); w.inquiry(T2, {});
  w.inquiry(DEP2, { legs: [{ target: T }, { target: T2 }] });
  w.inquiry(DEP, { legs: [{ target: T }] });
  move(w, T, { state: "deferred", disposition: '"x"' });
  move(w, T2, { state: "deferred", disposition: '"x"' });
  const r = owed(w.r.reevaluations({ viewer: ADMIN }));
  assert.deepEqual(r.obligations.map((o) => [o.bundle_id, o.target]), [[DEP, T], [DEP2, T2], [DEP2, T]]);
  assert.equal(r.count, 3);
});

test("R16: §5.4's cascade events are causes: source_status, deletion, an annotation addressed with a substantive change", () => {
  {
    const w = base();
    w.redoc(DOC, ["source_status: removed"]);
    const o = present(owed(w.r.reevaluations({ viewer: ADMIN })).obligations[0]);
    assert.deepEqual([o.target, o.causes.map((c) => c.source)], [DOC, ["source_status"]]);
    w.redoc(DOC, ["source_status: unchanged"]);
    assert.equal(owed(w.r.reevaluations({ viewer: ADMIN })).count, 0, "an unchanged source is no cause");
  }
  {
    const w = base();
    w.redoc(DOC, [], [{ path: "annotations/ann-1.json", text: JSON.stringify({ id: "a1", state: "addressed",
      substantive: true, addressed_at: "2026-09-27T05:00:00Z" }) }]);
    const o = present(owed(w.r.reevaluations({ viewer: ADMIN })).obligations[0]);
    assert.deepEqual([present(o.causes[0]).source, present(o.causes[0]).since], ["annotation", "2026-09-27T05:00:00Z"]);
  }
  {
    const w = base();
    w.redoc(DOC, [], [{ path: "annotations/ann-2.json", text: JSON.stringify({ id: "a2", state: "addressed",
      substantive: false }) }]);
    assert.equal(owed(w.r.reevaluations({ viewer: ADMIN })).count, 0, "an annotation addressed with no substantive change is none");
  }
  {
    /* deletion: a leg naming what the record no longer holds */
    const w = base();
    w.st.sql.exec(`DELETE FROM bundles WHERE bundle_id=?`, DOC);
    const o = present(owed(w.r.reevaluations({ viewer: ADMIN })).obligations[0]);
    assert.deepEqual([o.target, o.target_state, present(o.causes[0]).source, present(o.causes[0]).since], [DOC, null, "deletion", null]);
  }
  assert.ok(CAUSE_SOURCES.includes("wp_retraction") && CAUSE_SOURCES.includes("weakened"));
});

test("R16: a member's recorded re-evaluation closes one cause for one dependent until the target moves again; a machine is refused", () => {
  const w = base();
  move(w, T, { state: "deferred", disposition: '"set down"' });
  const m = actRefused(w.r.recordReevaluation({ dependent: DEP, target: T, source: "deferred", note: "looked", author: MACHINE, viewer: ADMIN }));
  assert.deepEqual([m.ok, m.code, m.check, m.translation], [false, "MACHINE_CANNOT_RECORD_REEVALUATION", "C-110.6",
    REEVALUATION_ACT_CHECKS.MACHINE_CANNOT_RECORD_REEVALUATION.translation]);
  assert.equal(actRefused(w.r.recordReevaluation({ dependent: DEP, target: T, source: "deferred", note: "", author: "alice", viewer: ADMIN })).code,
    "REEVALUATION_NOTE_MALFORMED");
  assert.equal(actRefused(w.r.recordReevaluation({ dependent: DEP, target: T, source: "deferred", note: 'a "quote"', author: "alice", viewer: ADMIN })).code,
    "REEVALUATION_NOTE_MALFORMED");
  assert.equal(actRefused(w.r.recordReevaluation({ dependent: DEP, target: T, source: "supersession", note: "x", author: "alice", viewer: ADMIN })).code,
    "REEVALUATION_NO_SUCH_CAUSE", "no such cause standing");
  assert.equal(actRefused(w.r.recordReevaluation({ dependent: DEP, target: T, source: "deferred", since: "2026-01-01T00:00:00Z",
    note: "x", author: "alice", viewer: ADMIN })).code, "REEVALUATION_NO_SUCH_CAUSE", "a since that is not the standing one");
  assert.equal(actRefused(w.r.recordReevaluation({ dependent: DEP, target: T, source: "deferred", note: "x", author: "alice", viewer: "nobody" })).code,
    "REEVALUATION_NO_SUCH_CAUSE", "unseen answers as none");
  assert.equal(w.count("reevaluation_records"), 0, "each refusal writes nothing");
  const ok = recorded(w.r.recordReevaluation({ dependent: DEP, target: T, source: "deferred", note: "still stands", author: "alice", viewer: ADMIN }));
  assert.deepEqual([ok.ok, ok.since, ok.closed, ok.author], [true, "2026-09-27T00:00:00Z", true, "alice"]);
  const r = owed(w.r.reevaluations({ viewer: ADMIN }));
  assert.deepEqual([r.count, r.closed.length], [0, 1]);
  const closed = present(r.closed[0]);
  assert.deepEqual([closed.bundle_id, present(closed.causes[0]).closed_by, present(closed.causes[0]).note],
    [DEP, "alice", "still stands"]);
  /* the target moves again: a later since opens it again */
  move(w, T, { state: "open", prior: "deferred", extra: [] });
  w.promote(T, inquiryMd(T, { state: "deferred", disposition: '"again"' }).replace(/last_updated: "[^"]+"/, 'last_updated: "2026-09-28T00:00:00Z"'));
  const again = owed(w.r.reevaluations({ viewer: ADMIN }));
  assert.equal(again.count, 1);
  assert.equal(present(present(again.obligations[0]).causes[0]).since, "2026-09-28T00:00:00Z");
});

test("R17: a dependent at a published edition whose derived pair reads weaker than the edition froze carries `weakened`, both pairs named, neither altered", () => {
  const w = world();
  w.doc(DOC);
  w.inquiry(DEP, { legs: [{ target: DOC }] });
  /* the derived pair is unrated (no graded leg); the frozen pair graded: not a comparison of two letters */
  w.publish(DEP, 1, { capture: { state: "graded", grade: "B" }, connection: { state: "graded", grade: "C" } });
  assert.equal(owed(w.r.reevaluations({ viewer: ADMIN })).count, 0, "an ungraded derived axis is not compared");
  /* a derived letter below the frozen one */
  const w2 = world();
  w2.doc(DOC);
  w2.inquiry(DEP, { legs: [{ target: DOC, grade: "B", grade_axis: "capture", grade_source: "capture" }] });
  const derived = paired(w2.strength.strengthOf(DEP)).capture;
  assert.equal(derived.state, "graded");
  w2.publish(DEP, 2, { capture: { state: "graded", grade: "A" } });
  const r = owed(w2.r.reevaluations({ viewer: ADMIN }));
  assert.equal(r.count, 1);
  const o = present(r.obligations[0]);
  const cause = present(o.causes[0]);
  assert.deepEqual([o.bundle_id, o.target, o.legs, cause.source, cause.edition], [DEP, DEP, [], "weakened", 2]);
  assert.deepEqual(cause.axes, [{ axis: "capture", frozen: { state: "graded", grade: "A" },
                                  derived: { state: "graded", grade: derived.grade } }]);
  assert.equal(cause.since, "2026-09-27T12:00:00Z");
  assert.deepEqual(owed(w2.r.reevaluations({ target: DEP, viewer: ADMIN })).obligations, r.obligations, "asked of the finding itself");
  assert.deepEqual(paired(w2.strength.strengthOf(DEP)).capture, derived, "the derived pair is not altered");
  /* equal or stronger: no cause */
  const letter = derived.grade;
  assert.ok(typeof letter === "string", "a graded axis names its letter");
  w2.publish(DEP, 3, { capture: { state: "graded", grade: letter } });
  assert.equal(owed(w2.r.reevaluations({ viewer: ADMIN })).count, 0);
});

test("R18 R19: the only rows written are a recorded re-evaluation's; nothing alters a strength, re-points a reference or moves a leg", () => {
  const w = base();
  move(w, T, { state: "deferred", disposition: '"set down"' });
  const legs = JSON.stringify(w.rows(`SELECT * FROM inquiry_basis ORDER BY bundle_id, ord`));
  const text = w.text(DEP), pair = JSON.stringify(w.strength.strengthOf(DEP));
  w.r.reevaluations({ viewer: ADMIN });
  w.r.recordReevaluation({ dependent: DEP, target: T, source: "deferred", note: "ok", author: "alice", viewer: ADMIN });
  assert.equal(JSON.stringify(w.rows(`SELECT * FROM inquiry_basis ORDER BY bundle_id, ord`)), legs);
  assert.equal(w.text(DEP), text);
  assert.equal(JSON.stringify(w.strength.strengthOf(DEP)), pair);
});

test("R21: silence is earned: no published registry means no edition was read, and the answer says so", () => {
  const w = world();
  w.inquiry(T, {});
  w.inquiry(DEP, { legs: [{ target: T, target_edition: 1 }] });
  w.publish(T, 2);
  assert.equal(owed(w.r.reevaluations({ viewer: ADMIN })).editions_read, true, "a registry answered is read");
  const w2 = world();
  w2.inquiry(T, {});
  w2.inquiry(DEP, { legs: [{ target: T }] });
  /* a registry that cannot be read (the fact provider throws) */
  w2.published.value = new Proxy({}, { get() { throw new Error("unreadable"); } });
  const r2 = owed(w2.r.reevaluations({ viewer: ADMIN }));
  assert.deepEqual([r2.ok, r2.editions_read], [true, false]);
  assert.match(present(r2.editions_why), /not the same as none/);
});

/* Converted from the old `reevaluation` suite (T18; its source-reading arms, blocks 7–9, restated at the interface). */
test("R3 (converts reevaluation block 9): only a positively recorded `severed` narrows a leg; the severed leg's edition facts equal a confirmed leg's; the confirmed wording is byte-for-byte", () => {
  const w = world();
  const ODD = "INQ-2026-0007-odd";
  w.inquiry(T, {});
  w.inquiry(DEP, { legs: [{ target: T, target_edition: 1 }] });
  w.inquiry(DEP2, { legs: [{ target: T, target_edition: 1 }], refs: [{ target: T, rel: "cites", status: "severed" }] });
  w.inquiry(ODD, { legs: [{ target: T, target_edition: 1 }], refs: [{ target: T, rel: "cites", status: "Severed" }] });
  w.publish(T, 1); w.publish(T, 2);
  const r = owed(w.r.reevaluations({ target: T, viewer: ADMIN }));
  /** @param {string} id */
  const of = (id) => present(r.obligations.find((o) => o.bundle_id === id));
  /** The first cause's cited, latest and latest ratified editions. @param {Obligation} o */
  const facts = (o) => { const c = present(o.causes[0]); return [c.cited_edition, c.latest_edition, c.latest_ratified_edition]; };
  assert.deepEqual(r.obligations.map((o) => [o.bundle_id, o.legs.map((l) => l.status)]),
    [[DEP, ["confirmed"]], [DEP2, ["severed"]], [ODD, ["confirmed"]]], "the severed dependent still receives the obligation");
  assert.deepEqual([facts(of(DEP2)), facts(of(ODD))], [facts(of(DEP)), facts(of(DEP))]);
  const confirmed = localize("reevaluation.index.this_leg_rests_on_edition", "this leg rests on edition {cited} of {t}, which now stands at edition {latest}. Edition {cited_2} keeps answering with its own signature and its own frozen strength; nothing here follows the case forward on your behalf (DEC-12).", { cited: "1", t: T, latest: "2", cited_2: "1" });
  assert.equal(present(of(DEP).causes[0]).detail, confirmed);
  assert.equal(present(of(ODD).causes[0]).detail, confirmed, "an unrecognised spelling is not a withdrawal");
  assert.match(present(of(DEP2).causes[0]).detail, /^this leg was WITHDRAWN \(severed\) and named edition 1 of /);
  assert.doesNotMatch(present(of(DEP2).causes[0]).detail, /\brest(s|ing)? on\b/i, "a withdrawn leg is never said to rest on its target");
});

test("R4 R18 R19 (converts reevaluation blocks 2, 5, 8): the strength is two or more axis objects and no composed scalar; no read or raise writes a row", () => {
  const w = base();
  move(w, T, { state: "deferred", disposition: '"set down"' });
  const snap = w.snapshot();
  const o = present(owed(w.r.reevaluations({ viewer: ADMIN })).obligations[0]);
  w.r.raise({ target: T, source: "deferred", since: "s", viewer: ADMIN });
  w.r.changesOf({ findings: [T, DEP], viewer: ADMIN });
  const strength = o.strength;
  assert.ok(strength !== null, "the strength is answered");
  assert.equal("grade" in strength, false, "no scalar");
  assert.ok([strength.capture, strength.connection, strength.testimony].every((a) => a && typeof a === "object"));
  assert.deepEqual(w.snapshot(), snap, "the obligation, the raise and the recovery read write nothing, in any table");
  assert.deepEqual(o.stored, { flag: null, since: null, source: null }, "the stored triple is the document's own, unmerged");
});
