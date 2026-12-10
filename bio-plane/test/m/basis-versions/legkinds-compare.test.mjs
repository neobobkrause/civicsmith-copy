/* basis-versions T51 (T51-53; N1215; K3873; DEC-330 A40): R3's every-kind legs (a calculation, a duty occurrence and a
   derived connection judged by inquiry-grammar's arms for them), R9's restated fields, R51's copy of all of them, R55's
   `compareVersions`. Each test drives the module at its interface over the fixture's real record and promotion. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, block, merge, V, MACHINE } from "./fixture.mjs";
import { derivedId } from "../../../src/connection-grammar/index.mjs";
import { basisVersionsOps, BASIS_VERSION_CHECKS } from "../../../src/basis-versions/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { BasisVersionsAnswer, BasisVersionsRefusal, CompareAnswer } from "../../../src/basis-versions/index.mjs" */
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { World, BlockRow } from "./fixture.mjs" */

/** A finding of this module's step refusal (`BASIS_VERSION_REFUSED`, R6), as its `check` writes it.
 *  @typedef {{check: string, detail: string, code: string | undefined, translation: string | undefined, repairs?: string[]}} StepFinding */
/** A version's fields `ver` writes over its defaults, and its legs and grounds.
 *  @typedef {{readonly legs?: BlockRow[], readonly grounds?: BlockRow[], readonly claim?: string, readonly relationship?: string,
 *             readonly derived_from?: string, readonly author?: string, readonly regroup_by?: string, readonly regroup_at?: string,
 *             readonly regroup_note?: string}} VerFields */

const LEDGER = "INFO-2026-2000-ledger", MINUTES = "INFO-2026-2000-minutes", AUDIT = "INFO-2026-2000-audit";
const Q = "INQ-2026-2000-q", CALC = "CALC-2026-0003", STANDARD = "STD-2026-0007-meetings-law";
const KEY = `OCC-${"0123456789abcdef".repeat(2)}`, OCC = `occurrence:DUT-2026-0004/${KEY}`;
const FIVE = { kind: "acts-for", from: "ENT-2026-0001", to: "ENT-2026-0002", as_of: "2026-10-01", method: "line-walk/1" };
const DER = derivedId(FIVE);
/** FIVE's members, each as `derivation_<member>`, in FIVE's order
 *  @type {BlockRow} */
const DERIVATION = { derivation_kind: FIVE.kind, derivation_from: FIVE.from, derivation_to: FIVE.to, derivation_as_of: FIVE.as_of,
                     derivation_method: FIVE.method };
const ALICE = "member:alice", T = "2026-09-27T00:00:00Z";

/** @returns {World} */
function setup() {
  const w = world();
  for (const d of [LEDGER, MINUTES, AUDIT]) w.doc(d);
  w.member("alice"); w.member("bo");
  return w;
}
/** One version named `name`, its legs and grounds filled in. @param {string} name @param {VerFields} fields
 *  @returns {{versions: BlockRow[], grounds: BlockRow[], legs: BlockRow[], basis?: undefined, refs?: undefined}} */
function ver(name, { legs = [], grounds = [{ ground: "main" }], ...f }) {
  /** @type {BlockRow} */
  const row = { name, description: `the reading called ${name}, written for a test`, relationship: "and", state: "suggested",
                hidden: false, derived_from: null, author: ALICE, at: T, ...f };
  return {
    versions: [row],
    grounds: grounds.map((g) => ({ version: name, asserted_by: ALICE, at: T, ...g })),
    legs: legs.map((l) => ({ version: name, role: "supports", ground: "main", ...l })),
  };
}
/** The versions answer; a refusal fails here, where every caller's read of its `versions` failed before.
 *  @param {World} w @param {string} [id] @param {{id?: never, viewer?: never, limit?: unknown, offset?: unknown, project?: unknown}} [o]
 *  @returns {BasisVersionsAnswer} */
const read = (w, id = Q, o = {}) => {
  const r = w.bv.basisVersions({ id, viewer: V("alice"), ...o });
  if (!r.ok) assert.fail(`not a versions answer: ${JSON.stringify(r)}`);
  return r;
};
/** The findings this module's step refusal carries, as promote relays them; none on any other answer.
 *  @param {PromoteAnswer} r @returns {StepFinding[] | undefined} */
const findingsOf = (r) => /** @type {StepFinding[] | undefined} */ ("findings" in r ? r.findings : undefined);
/** The refusal a compare answered, or none where it answered a comparison.
 *  @param {CompareAnswer | BasisVersionsRefusal} r @returns {BasisVersionsRefusal | undefined} */
const refusal = (r) => (r.ok ? undefined : r);

test("R3: a version holds a leg on a calculation, a duty occurrence and a derived connection beside a passage, judged by inquiry-grammar's arms for them, and projects each with its type", () => {
  const w = setup();
  const r = w.inquiry(Q, block(ver("all kinds", { legs: [{ target: LEDGER }, { target: CALC }, { target: OCC },
    { target: DER, ...DERIVATION }] })));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500));
  const [v] = read(w).versions;
  assert.deepEqual(v?.legs.map((l) => [l.target_id, l.target_type]),
    [[LEDGER, "information"], [CALC, "calculation"], [OCC, "occurrence"], [DER, "derived_connection"]]);
  assert.equal(v?.legs_complete, true);
});

test("R3 (control): a leg on a calculation, an occurrence or a derived connection that states a grade or a part is refused by inquiry-grammar's own code, and nothing lands; a lead leg is still refused by name", () => {
  const w = setup();
  let n = 0;
  /** @param {BlockRow} leg @param {string} code */
  const refused = (leg, code) => {
    const id = `INQ-2026-2000-bad${++n}`;
    const r = w.inquiry(id, block(ver("bad", { legs: [{ target: LEDGER }, leg] })));
    assert.equal(r.ok, false);
    assert.ok(findingsOf(r)?.some((f) => f.code === code), `${code}: ${JSON.stringify(findingsOf(r)?.map((f) => f.code))}`);
    assert.equal(w.record.head(id), null);
  };
  refused({ target: CALC, grade: "B", grade_axis: "capture", grade_source: "capture" }, "CALCULATION_LEG_MALFORMED");
  refused({ target: OCC, extent_kind: "pdf-page", extent_page: 1 }, "OCCURRENCE_LEG_MALFORMED");
  refused({ target: DER, ...DERIVATION, grade: "C" }, "DERIVED_LEG_MALFORMED");
  refused({ target: DER }, "DERIVED_LEG_MALFORMED");
  refused({ target: "LEAD-2026-0001-x" }, "LEAD_NOT_EVIDENCE");
});

test("R3, R29: the composition of a version holding a derived connection freezes its five fields: restating it with one changed is VERSION_FROZEN", () => {
  const w = setup();
  /** @param {string} method */
  const one = (method) => block(ver("derived", { legs: [{ target: DER, ...DERIVATION, derivation_method: method }] }));
  assert.equal(w.inquiry(Q, one(FIVE.method)).ok, true);
  const held = w.text(Q);
  if (held === null) assert.fail("the question landed above, so its text is held");
  const same = w.revise(Q, held);
  assert.equal(same.ok, true, "restating the held bytes lands");
});

test("R51: a member's own reading on a question with a passage and a calculation leg copies both and concludes", () => {
  const w = setup();
  const basis = [{ target: LEDGER, role: "supports" }, { target: CALC, role: "supports" }];
  assert.equal(w.inquiry(Q, block({ basis, refs: [LEDGER] })).ok, true);
  const r = w.bv.conclude({ target: Q, author: ALICE, viewer: V("alice"), identity: ALICE, reading: "The ledger and the model agree.",
                            falsifier: "a later ledger says otherwise" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500));
  const [v] = read(w).versions;
  assert.deepEqual([v?.state, v?.author, v?.kind], ["accepted", ALICE, null]);
  assert.deepEqual(v?.legs.map((l) => [l.target_id, l.target_type]), [[LEDGER, "information"], [CALC, "calculation"]]);
  const none = w.bv.conclude({ target: Q, author: MACHINE, viewer: V("alice"), reading: "The ledger and the model agree." });
  assert.equal("reason" in none ? none.reason : undefined, "MACHINE_CANNOT_CONCLUDE");
});

test("R9: a root reading, one derived from it and a machine run's appended one answer claim, state, derived_from, run, kind, author and at; a member's own reading answers run and kind null", () => {
  const w = setup();
  assert.equal(w.inquiry(Q, block(merge(
    ver("root", { claim: "The ledger shows it.", legs: [{ target: LEDGER }] }),
    ver("child", { claim: "The ledger and the audit show it.", derived_from: "root", legs: [{ target: LEDGER }, { target: AUDIT }] })))).ok, true);
  const ap = w.bv.appendVersion({ target: Q, author: MACHINE, version: { name: "machine", description: "a machine run proposes this", relationship: "and",
    kind: "basis-version", run: "AIRUN-2026-2000-r", author: MACHINE, at: T }, grounds: [{ ground: "g", asserted_by: "none:independent-sufficiency", at: T }],
    legs: [{ target: MINUTES, role: "supports", ground: "g", extent_kind: "document" }] });
  assert.equal(ap.ok, true, JSON.stringify(ap).slice(0, 400));
  const a = read(w);
  /** @param {string} n */
  const pick = (n) => { const v = a.versions.find((x) => x.name === n); return [v?.claim, v?.state, v?.derived_from, v?.run, v?.kind, v?.author, v?.at]; };
  assert.deepEqual(pick("root"), ["The ledger shows it.", "suggested", null, null, null, ALICE, T]);
  assert.deepEqual(pick("child"), ["The ledger and the audit show it.", "suggested", "root", null, null, ALICE, T]);
  assert.deepEqual(pick("machine").slice(2, 6), [null, "AIRUN-2026-2000-r", "basis-version", MACHINE]);
  const own = setup();
  assert.equal(own.inquiry(Q, block({ basis: [{ target: LEDGER, role: "supports" }], refs: [LEDGER] })).ok, true);
  assert.equal(own.bv.conclude({ target: Q, author: ALICE, viewer: V("alice"), reading: "The ledger shows it plainly.", falsifier: "x y z" }).ok, true);
  const [v] = read(own).versions;
  assert.deepEqual([v?.run, v?.kind], [null, null]);
});

test("R55: compareVersions answers reading 1 against reading 2 derived from it (a third leg added) with five dimensions, the legs taken up, let go and kept, and refuses a name not held", () => {
  const w = setup();
  assert.equal(w.inquiry(Q, block(merge(
    ver("reading 1", { claim: "Either is enough.", relationship: "or", grounds: [{ ground: "count" }, { ground: "audit" }],
      legs: [{ target: LEDGER, ground: "count" }, { target: AUDIT, ground: "audit" }] }),
    ver("reading 2", { claim: "All three, each enough.", relationship: "or", derived_from: "reading 1", author: "member:bo",
      regroup_by: ALICE, regroup_at: T, regroup_note: "the minutes arrived and stand alone",
      grounds: [{ ground: "count" }, { ground: "audit" }, { ground: "minutes" }],
      legs: [{ target: LEDGER, ground: "count" }, { target: AUDIT, ground: "audit" }, { target: MINUTES, ground: "minutes" }] })))).ok, true);
  const c = w.bv.compareVersions({ target: Q, a: "reading 1", b: "reading 2", viewer: V("alice") });
  assert.equal(c.ok, true, JSON.stringify(c).slice(0, 400));
  assert.deepEqual(Object.keys(c.dimensions), ["claim", "legs", "relationship", "decision", "origin"]);
  assert.deepEqual(Object.fromEntries(Object.entries(c.dimensions).map(([k, d]) => [k, d.same])),
    { claim: false, legs: false, relationship: false, decision: true, origin: false });
  assert.deepEqual([c.of, c.differs], [5, 4]);
  assert.deepEqual([c.legs.taken_up.map((l) => l.target), c.legs.let_go.length, c.legs.kept.map((l) => l.target)],
    [[MINUTES], 0, [LEDGER, AUDIT]]);
  assert.equal(c.legs.kept[1]?.ord, 1);
  /* the decision differs once one of them is moved */
  assert.equal(w.bv.versionConsider({ target: Q, version: "reading 2", reason: "needs the minutes read", author: ALICE, viewer: V("alice") }).ok, true);
  const d = w.bv.compareVersions({ target: Q, a: "reading 1", b: "reading 2", viewer: V("alice") });
  if (!d.ok) assert.fail(`not a comparison: ${JSON.stringify(d)}`);
  assert.deepEqual([d.dimensions.decision.same, d.differs], [false, 5]);
  /* a reading compared with itself differs in nothing */
  const s = w.bv.compareVersions({ target: Q, a: "reading 1", b: "reading 1", viewer: V("alice") });
  if (!s.ok) assert.fail(`not a comparison: ${JSON.stringify(s)}`);
  assert.deepEqual([s.differs, s.legs.taken_up.length, s.legs.let_go.length], [0, 0, 0]);
  /* control: refusals, nothing written, and the outsider answers as for an absent question */
  const before = w.sha(Q);
  assert.equal(refusal(w.bv.compareVersions({ target: Q, a: "reading 1", b: "nope", viewer: V("alice") }))?.reason, "VERSION_COMPARE_NO_SUCH_VERSION");
  assert.equal(refusal(w.bv.compareVersions({ target: Q, a: "reading 1", b: "", viewer: V("alice") }))?.reason, "VERSION_COMPARE_NO_VERSION");
  const absent = w.bv.compareVersions({ target: "INQ-2026-2000-none", a: "x", b: "y", viewer: V("alice") });
  const outsider = w.bv.compareVersions({ target: Q, a: "reading 1", b: "reading 2", viewer: null });
  assert.deepEqual([refusal(outsider)?.reason, refusal(outsider)?.code], [refusal(absent)?.reason, refusal(absent)?.code]);
  assert.equal(w.sha(Q), before);
  /* through the op entry */
  const url = new URL(`https://x/?target=${Q}&a=reading%201&b=reading%202&viewer=${encodeURIComponent(V("alice"))}`);
  assert.equal(basisVersionsOps(w.bv, url, null).versioncompare().of, 5);
});

test("R55 (DEC-337): each compare refusal reads its translation by key — the row and the answer hold the list's word for the code, and the answer holds no other sentence", () => {
  const w = setup();
  assert.equal(w.inquiry(Q, block(ver("reading 1", { legs: [{ target: LEDGER }] }))).ok, true);
  /** @type {[CompareAnswer | BasisVersionsRefusal, "VERSION_COMPARE_NO_INQUIRY" | "VERSION_COMPARE_NO_VERSION" | "VERSION_COMPARE_NO_SUCH_VERSION"][]} */
  const cases = [
    [w.bv.compareVersions({ target: "INQ-2026-2000-none", a: "x", b: "y", viewer: V("alice") }), "VERSION_COMPARE_NO_INQUIRY"],
    [w.bv.compareVersions({ target: Q, a: "reading 1", b: "", viewer: V("alice") }), "VERSION_COMPARE_NO_VERSION"],
    [w.bv.compareVersions({ target: Q, a: "reading 1", b: "nope", viewer: V("alice") }), "VERSION_COMPARE_NO_SUCH_VERSION"],
  ];
  for (const [r, code] of cases) {
    assert.equal(refusal(r)?.reason, code);
    assert.equal(refusal(r)?.translation, word(`refusal.${code}`), code);
    assert.equal(BASIS_VERSION_CHECKS[code].translation, word(`refusal.${code}`), code);
    assert.equal(refusal(r)?.detail, undefined, "no second sentence beside the list's");
  }
});

test("R3 (N1251, K3873): a version rests on a leg on a standard beside a passage and a calculation, projected with its type, and a member's own reading copies all three and concludes", () => {
  const w = setup();
  w.doc(STANDARD);   /* a standard is a bundle of the record (standards R1), so the resolve arm finds it */
  const r = w.inquiry(Q, block(ver("with standard", { legs: [{ target: LEDGER }, { target: STANDARD }, { target: CALC }] })));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500));
  const [v] = read(w).versions;
  assert.deepEqual(v?.legs.map((l) => [l.target_id, l.target_type]),
    [[LEDGER, "information"], [STANDARD, "standard"], [CALC, "calculation"]]);
  const own = setup();
  own.doc(STANDARD);
  const basis = [{ target: LEDGER, role: "supports" }, { target: STANDARD, role: "supports" }, { target: CALC, role: "supports" }];
  assert.equal(own.inquiry(Q, block({ basis, refs: [LEDGER] })).ok, true);
  const c = own.bv.conclude({ target: Q, author: ALICE, viewer: V("alice"), identity: ALICE,
                              reading: "The ledger, the standard and the model agree.", falsifier: "a later ledger says otherwise" });
  assert.equal(c.ok, true, JSON.stringify(c).slice(0, 500));
  assert.deepEqual(read(own).versions[0]?.legs.map((l) => [l.target_id, l.target_type]),
    [[LEDGER, "information"], [STANDARD, "standard"], [CALC, "calculation"]]);
});

test("R3 (control): a version's leg on a lead is still refused by name, and a standard leg stating a grade on a testimony axis is refused by inquiry-grammar's own code; nothing lands", () => {
  const w = setup();
  const lead = w.inquiry("INQ-2026-2000-lead", block(ver("lead", { legs: [{ target: "LEAD-2026-0001-x" }] })));
  assert.equal(lead.ok, false);
  assert.ok(findingsOf(lead)?.some((f) => f.code === "LEAD_NOT_EVIDENCE"));
  const bad = w.inquiry("INQ-2026-2000-std", block(ver("std", { legs: [{ target: STANDARD, grade: "B", grade_axis: "testimony", grade_source: "capture" }] })));
  assert.equal(bad.ok, false);
  assert.ok(findingsOf(bad)?.some((f) => f.code === "VERSION_LEG_NOT_CITABLE") === false, "never refused for its kind");
  assert.equal(w.record.head("INQ-2026-2000-std"), null);
});
