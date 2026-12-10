/* inquiry's grammar where it meets the case (LEGACY-TESTS, T18): the inquiry shares of four old suites, converted.
   - publish.test.mjs block 7 (old 1144-1204): C-21.2 per axis, the four probes and the edge cases (no edition, an
     edition never published, a leg authoring its own grade on a published case, the inert ungraded leg, an unrated
     axis) — inquiry R7.
   - multifinding.test.mjs block 4 (old 1050-1089): C-21.2 per FINDING and per axis, two findings frozen differently
     — inquiry R7; and blocks 2b/3 (old 814-833, 1015-1033): a finding's bytes naming case keys, C-2.8 per key — inquiry
     R2 (and R38, C-2.8 as the grammar uses it).
   - caseproduction.test.mjs block 8 (old 1021-1076): the case_project, case_roles and all-eight-keys adversaries —
     inquiry R2's C-2.8 arm, each key named.
   - grounds.test.mjs blocks 3(a) and 4 (old 420-453, 488-559): the grounds gate — inquiry R8: the agent,
     token:member, class:member and TOKEN:member spellings, an undated, doubled, empty or ill-labelled ground, a
     grounds block over no basis, the half-labelled basis and the label with no grounds[] block.
   The old suites drove these through op=promote/op=ratify on the whole plane; here they are driven at inquiry's
   interface: the pure `checkInquiryEntry` / `checkInquiryBasis`, the instance's `checkEntry` and `ground`, and the
   write through `promotion.promote` (the fixture's `w.promote`), where inquiry's check (R11) judges the basis with
   the published registry the test controls (`world({ published })`). What the case gate does with these bytes at
   op=ratify is ratification's and is not asserted here. */
import test from "node:test";
import assert from "node:assert/strict";
import { checkInquiryEntry, checkInquiryBasis } from "../../../src/inquiry/index.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
import { world, inquiryMd, V } from "./fixture.mjs";
/** @import { Finding, FrontValue, FrontMap, FrontList } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { ActRefusal } from "../../../src/inquiry/index.mjs" */

/** the value the test reads next, which it requires to be there @template T @param {T | undefined | null} v @returns {T} */
const present = (v) => { assert.ok(v !== undefined && v !== null, "the value read is there"); return v; };
/** A front-matter value the test requires to be a list. @param {FrontValue | undefined} v @returns {FrontList} */
const list = (v) => { if (!Array.isArray(v)) return assert.fail(`not a list: ${JSON.stringify(v)}`); return v; };
/** A front-matter value the test requires to be a map. @param {FrontValue | undefined} v @returns {FrontMap} */
const map = (v) => {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return assert.fail(`not a map: ${JSON.stringify(v)}`);
  return v;
};
/** An answer as these helpers read it: its outcome, its reason and the findings a refusal carries.
 *  @typedef {{ok: unknown, reason?: unknown, findings?: unknown}} Answer */
/** One of this module's own findings (its R11 check's) as a refusal carries it. @typedef {{check: string, detail: string, repairs?: string[]}} RefusalFinding */
/** This module's own findings on a refusal promotion hands back, read for their codes and words (ARCH: unknown values a
 *  module reads from its own channel, case 2); none on an answer that carries none. @param {Answer} r @returns {RefusalFinding[]} */
const findingsOf = (r) => (r.findings ? findingsIn(r) : []);
/** The same findings, which the test requires the answer to carry. @param {Answer} r @returns {RefusalFinding[]} */
const findingsIn = (r) => /** @type {RefusalFinding[]} */ (present(r.findings));

/** @param {(f: Finding[]) => void} fn */
const errs = (fn) => {
  /** @type {Finding[]} */
  const f = [];
  fn(f); return f.filter((x) => x.severity === "error");
};
/** An act's answer the test requires to be refused: its refusal, or the test fails here.
 *  @template {{ok: true}} T @param {T | ActRefusal} r @returns {ActRefusal} */
const actRefused = (r) => { if (r.ok) assert.fail(`expected a refusal: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** An answer's `reason`, read as it is (none on an answer that carries none). @param {object} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** A finding as the entry check answers it, the members the test reads. @typedef {{check: string, severity: string, message: string, repairs?: unknown}} Judged */
const checksOf = (/** @type {Answer} */ r) => findingsOf(r).map((f) => f.check).sort();
const detailsOf = (/** @type {Answer} */ r) => findingsOf(r).map((f) => f.detail).join("\n");
/** A leg as the tests write it. @typedef {{target: string, role?: string, grade?: string, grade_axis?: string,
 *  grade_source?: string, target_edition?: number, ground?: string}} Leg */
/** What a leg on a published finding adds to its target. @typedef {{role?: string, grade?: string, grade_axis?: string,
 *  grade_source?: string, target_edition?: number, ground?: string}} LegExtra */
/** A grounds row as the tests write it. @typedef {{ground: string, asserted_by: string, at: string, statement?: string | number}} GroundRow */

/* ------------------------------------------------------------------ R2: a finding's bytes name no case (CASE-5b) */

/** @typedef {"case_id" | "case_edition" | "case_project" | "case_scope" | "case_findings" | "case_roles" | "bias_acknowledgement" | "required_strength"} CaseKey */
/** @type {CaseKey[]} */
const CASE_KEYS = ["case_id", "case_edition", "case_project", "case_scope", "case_findings", "case_roles",
                   "bias_acknowledgement", "required_strength"];
/* One frontmatter spelling per key, as the old adversaries wrote them into a member's bytes. */
const KEY_LINES = {
  case_id: ["case_id: CASE-2026-0001"],
  case_edition: ["case_edition: 1"],
  case_project: ["case_project: PROJ-2026-0001-a"],
  case_scope: ['case_scope: "a scope this member made up"'],
  case_findings: ["case_findings: [INQ-2026-4400-a, INQ-2026-4400-b]"],
  case_roles: ["case_roles:", "  - target: INQ-2026-4400-a", "    role: supporting",
               "  - target: INQ-2026-4400-b", "    role: load_bearing"],
  bias_acknowledgement: ['bias_acknowledgement: "a lens this member made up"'],
  required_strength: ["required_strength:", "  declared: false", "  source: none", "  project: PROJ-2026-0001-a",
                      "  capture: null", "  connection: null", '  detail: "none"'],
};
const F = "INQ-2026-4400-c";
/** inquiry-grammar's word ids share this prefix. */
const G = "inquiry-grammar.grammar.";
/** @param {CaseKey[]} keys @param {string[] | null} [extraLines] */
const withKeys = (keys, extraLines = null) =>
  inquiryMd(F, { extra: extraLines ?? keys.flatMap((k) => KEY_LINES[k]) });
/* inquiry-grammar's sentence for a member's bytes carrying case facts: one finding per key, the key no longer named in it */
const CASE_FACTS = localize("inquiry-grammar.grammar.a_finding_s_bytes_name_p", "this inquiry carries case facts of its own: since the case document took over, the case's identity, edition, producing project, scope, roster, load-bearing partition, bias acknowledgement and bar are signed once, in the case document a member reviews and ratifies, and not in each member's front matter. An inquiry is a member of a case because the case pinned its version, and that pin is inside the bytes the case's signer signed");
/* The C-2.8 findings naming a case, one per key named. */
const caseKeyFindings = (/** @type {readonly Judged[]} */ found) => found.filter((x) => x.check === "C-2.8" && x.message === CASE_FACTS);
const caseFactCount = (/** @type {readonly Judged[]} */ found) => caseKeyFindings(found).length;

test("R2 R38 a finding's bytes naming the case are refused C-2.8, every key named rather than the first (checkInquiryEntry and checkEntry)", async () => {
  const w = world();
  for (const judge of [(/** @type {string} */ md) => checkInquiryEntry(md), (/** @type {string} */ md) => w.k.checkEntry(md)]) {
    /* the negative control: the same document with no case key draws no such finding */
    assert.deepEqual(caseKeyFindings(await judge(inquiryMd(F))), [], "a finding naming no case is not refused on this arm");
    /* all eight at once: the class, named whole (caseproduction adversary 3) */
    assert.equal(caseFactCount(await judge(withKeys(CASE_KEYS))), 8);
    /* the multifinding roster lie (block 2b): another case's id, edition, scope, acknowledgement and roster */
    assert.equal(caseFactCount(await judge(withKeys(["case_id", "case_edition", "case_scope", "bias_acknowledgement", "case_findings"]))), 5);
    /* each key alone is refused by its own name, and only by it (caseproduction adversaries 1 and 2, multifinding's
       isolated acknowledgement) */
    for (const k of CASE_KEYS) assert.equal(caseFactCount(await judge(withKeys([k]))), 1, `${k} alone`);
  }
});

test("R2 the refusal says where the case's facts live and how to repair it; an empty or null key names nothing", async () => {
  const found = caseKeyFindings(await checkInquiryEntry(withKeys(["case_project", "bias_acknowledgement"])));
  assert.equal(found.length, 2);
  for (const x of found) {
    assert.equal(x.severity, "error");
    assert.match(x.message, /case document a member reviews and ratifies/, "multifinding (a2): it says where those facts live now");
    assert.match(x.message, /signed once, in the case document/, "multifinding REC-47 isolated: signed once, not N times");
    assert.deepEqual(x.repairs, [localize("inquiry-grammar.grammar.remove_k_from_this_documents_p", "remove the case facts from this inquiry"),
                                 localize("inquiry-grammar.grammar.the_case_states_these_facts_p", "the case states these facts once, in its own signed document")]);
  }
  /* edge: a key present but empty, null or the word null states nothing, so it names no case */
  for (const v of ['""', "null", "''"]) {
    assert.equal(caseFactCount(await checkInquiryEntry(withKeys([], [`case_id: ${v}`, `case_scope: ${v}`]))), 0, `value ${v}`);
  }
});

/* ------------------------------------------------------------------ R7: C-21.2, per axis and per finding */

const INFO = "INFO-2026-1400-capture-b";
const CASE = "INQ-2026-1400-case";           /* publish's case: frozen (capture B, connection C) */
const THIN = "INQ-2026-1400-thin";           /* publish's thin case: both axes UNRATED */
const FIND_A = "INQ-2026-4400-authorisation"; /* multifinding's FIND_A: (capture B, connection C) */
const FIND_B = "INQ-2026-4400-signature";     /* multifinding's FIND_B: (capture UNRATED, connection D) */
/** @param {string} state @param {string | null} [grade] */
const axis = (state, grade = null) => ({ state, grade });
const PUBLISHED = {
  [CASE]: { object_type: "inquiry", editions: { 1: { capture: axis("graded", "B"), connection: axis("graded", "C") } } },
  [THIN]: { object_type: "inquiry", editions: { 1: { capture: axis("unrated"), connection: axis("unrated") } } },
  [FIND_A]: { object_type: "inquiry", editions: { 1: { capture: axis("graded", "B"), connection: axis("graded", "C") } } },
  [FIND_B]: { object_type: "inquiry", editions: { 1: { capture: axis("unrated"), connection: axis("graded", "D") } } },
};

/* A leg on a published finding, beside an ungraded document leg (publish's `legOn`); `target_edition` is written after
   the leg's role, since the fixture's document writes no edition. */
/** @param {string} target @param {LegExtra} extra @returns {Leg[]} */
const legsOn = (target, extra) => [{ target: INFO }, { target, ...extra }];
const mdWith = (/** @type {string} */ id, /** @type {Leg[]} */ legs) => {
  let md = inquiryMd(id, { question: "Does the pattern hold city-wide?", legs });
  for (const l of legs) if (l.target_edition !== undefined)
    md = md.replace(`  - target: ${l.target}\n    role: ${l.role || "supports"}\n`,
                    `  - target: ${l.target}\n    role: ${l.role || "supports"}\n    target_edition: ${l.target_edition}\n`);
  return md;
};
function pubWorld() {
  const w = world({ published: PUBLISHED });
  w.doc(INFO);
  for (const id of [CASE, THIN, FIND_A, FIND_B]) w.inquiry(id);
  let n = 0;
  /* a FRESH bundle per probe (publish's reason: one probe's answer must not depend on whether the last one landed) */
  return Object.assign(w, {
    /** @param {Leg[]} legs */
    probe: (legs) => { const id = `INQ-2026-2000-p${++n}`; const r = w.promote(id, mdWith(id, legs)); return { ...r, id }; } });
}
/* `target_edition` null writes no edition at all. */
/** @param {string} grade @param {string} grade_axis @param {number | null} [target_edition] @returns {LegExtra} */
const inh = (grade, grade_axis, target_edition = 1) => {
  if (target_edition === null) return { grade, grade_axis, grade_source: "inherited" };
  return { grade, grade_axis, grade_source: "inherited", target_edition };
};
/* inquiry-grammar's sentence for leg `i` inheriting `grade` on `axis` from `target` edition `ed`, above its frozen `frozen`. */
/** @param {string} i @param {string} axis @param {string} grade @param {string} target @param {string} ed @param {string} frozen */
const overFrozen = (i, axis, grade, target, ed, frozen) => localize("inquiry-grammar.grammar.basis_i_inherits_axis_grade_2_p",
  "basis leg {i} inherits {axis} grade {grade} from {target} edition {ed}, whose frozen {axis_2} strength is {grade_2}: a case built on a case cannot be stronger than the case beneath it, and the comparison is per axis — this leg's {axis_3} grade against that edition's {axis_4} grade, never against a composed letter",
  { i, axis, grade, target, ed, axis_2: axis, grade_2: frozen, axis_3: axis, axis_4: axis });
/* The pure arm over the same legs, with the same registry. */
/** @param {Leg[]} legs @param {unknown} [pub] */
const pureErrs = (legs, pub = PUBLISHED) => errs((f) => checkInquiryBasis({ id: "INQ-2026-2000-z", object_type: "inquiry",
  references: [...new Set(legs.map((l) => l.target))].map(/** @returns {FrontValue} */ (t) => ({ target: t, rel: "cites", status: "confirmed" })),
  basis: legs.map((l) => ({ role: "supports", ...l })) }, f, pub, null));

test("R7 C-21.2 per axis, the four probes: capture A over B and connection B over C refused; each axis's own frozen grade accepted", () => {
  const w = pubWorld();
  const refused = (/** @type {Leg[]} */ legs, /** @type {string} */ want) => {
    const r = w.probe(legs);
    assert.deepEqual([r.ok, reasonOf(r), checksOf(r)], [false, "BASIS_REFUSED", ["C-21.2"]], JSON.stringify(r).slice(0, 400));
    assert.ok(detailsOf(r).includes(want), detailsOf(r));
    assert.equal(w.record.head(r.id), null, "a refused write lands nothing");
  };
  /* PROBE 1 and 2: refused, each on its own axis */
  refused(legsOn(CASE, inh("A", "capture")),
    overFrozen("1", "capture", "A", CASE, "1", "B"));
  refused(legsOn(CASE, inh("B", "connection")),
    overFrozen("1", "connection", "B", CASE, "1", "C"));
  /* PROBE 3 and 4: the legal legs at each axis's frozen grade — a comparison composed to the weakest letter refuses
     the first, one composed to the strongest accepts probe 2 */
  for (const e of [inh("B", "capture"), inh("C", "connection"), inh("C", "capture"), inh("D", "connection")]) {
    const r = w.probe(legsOn(CASE, e));
    assert.equal(r.ok, true, `${e.grade_axis} ${e.grade}: ${JSON.stringify(r).slice(0, 300)}`);
  }
  /* the pure arm answers the same per axis */
  assert.deepEqual(pureErrs(legsOn(CASE, inh("A", "capture"))).map((x) => x.check), ["C-21.2"]);
  assert.deepEqual(pureErrs(legsOn(CASE, inh("B", "connection"))).map((x) => x.check), ["C-21.2"]);
  assert.deepEqual(pureErrs(legsOn(CASE, inh("B", "capture"))), []);
  assert.deepEqual(pureErrs(legsOn(CASE, inh("C", "connection"))), []);
});

/** inquiry-grammar's sentence for leg `i` claiming to inherit from a target that is not a published case. @param {string} i */
const notPublished = (i) => localize("inquiry-grammar.grammar.basis_i_states_grade_source_4_p",
  "basis leg {i} states grade source 'inherited' but its target {v1}: a grade is inherited from a case the team SIGNED, at a stated edition, and from nothing else",
  { i, v1: localize("inquiry-grammar.grammar.is_not_a_published_case", "is not a published case") });

test("R7 C-21.2 edge cases: no edition, an edition never published, an own grade on a published case, the inert leg, an unrated axis", () => {
  const w = pubWorld();
  /** @param {Leg[]} legs @returns {[unknown, string[], string]} */
  const one = (legs) => { const r = w.probe(legs); return [r.ok, checksOf(r), detailsOf(r)]; };
  let [ok, checks, d] = one(legsOn(CASE, inh("B", "capture", null)));
  assert.deepEqual([ok, checks], [false, ["C-21.2"]], "an unnamed edition fixes nothing to compare");
  assert.ok(d.includes(localize(`${G}basis_i_inherits_from_target_p`, "basis leg {i} inherits from {target} without naming an edition: every edition is a separate document with its own frozen strength, so an unnamed edition leaves the inheritance rule nothing fixed to compare against", { i: "1", target: CASE })), d);
  [ok, checks, d] = one(legsOn(CASE, inh("B", "capture", 9)));
  assert.deepEqual([ok, checks], [false, ["C-21.2"]], "an edition never published");
  assert.ok(d.includes(localize(`${G}basis_i_names_edition_ed_p`, "basis leg {i} names edition {ed} of {target}, which is not in the published record (published editions: {v1})", { i: "1", ed: "9", target: CASE, v1: "1" })), d);
  /* a leg AUTHORING its grade on a published case is refused twice, by both items' gates: C-21.2 (it must inherit)
     and C-2.8 (an authored capture grade on an inquiry leg has no referent, DEC-21) */
  [ok, checks, d] = one(legsOn(CASE, { grade: "B", grade_axis: "capture", grade_source: "resolution", target_edition: 1 }));
  assert.deepEqual([ok, checks], [false, ["C-2.8", "C-21.2"]]);
  assert.ok(d.includes(localize(`${G}basis_i_carries_a_grade_3_p`, "basis leg {i} carries a grade of its own on a PUBLISHED case ({target}): a leg resting on a published case inherits that case's frozen strength and says so with grade source 'inherited'. A case built on a case cannot be stronger than the case beneath it", { i: "1", target: CASE })), d);
  assert.ok(d.includes(localize(`${G}basis_i_states_a_capture_p`, "basis leg {i} states a capture-axis grade on an inquiry leg: capture is a property of an information object and an inquiry is not one, so this grade has no referent", { i: "1" })), d);
  /* an UNGRADED leg on a published case is legal: undetermined, stated (DEC-18) */
  assert.equal(w.probe(legsOn(CASE, {})).ok, true);
  /* but claiming inheritance with no grade is not inheritance */
  [ok, checks, d] = one(legsOn(CASE, { grade_source: "inherited", target_edition: 1 }));
  assert.deepEqual([ok, checks], [false, ["C-2.8"]]);
  assert.ok(d.includes(localize(`${G}basis_i_claims_inherited_with_p`, "basis leg {i} claims 'inherited' with no grade: a leg resting on a published case may state no grade at all — undetermined, stated — but it may not claim to have inherited one", { i: "1" })), d);
  /* inheriting ANY grade from an UNRATED axis: nothing was established there to inherit */
  for (const e of [inh("C", "capture"), inh("D", "connection")]) {
    [ok, checks, d] = one(legsOn(THIN, e));
    assert.deepEqual([ok, checks], [false, ["C-21.2"]], `${e.grade_axis} from unrated`);
    assert.match(d, new RegExp(`inherits ${e.grade_axis} grade ${e.grade} from INQ-2026-1400-thin edition 1, whose ${e.grade_axis} axis is UNRATED: nothing on that axis was ever established there`));
  }
  /* 'inherited' on a target that is not a published case (a document) is refused C-2.8 */
  [ok, checks, d] = one([{ target: INFO, grade: "B", grade_axis: "capture", grade_source: "inherited", target_edition: 1 }]);
  assert.deepEqual([ok, checks], [false, ["C-2.8"]]);
  assert.ok(d.includes(notPublished("0")), d);
});

test("R7 C-21.2 edge cases at the pure arm: an undetermined or absent axis admits no grade; no registry refuses inheritance; a published document is not a case", () => {
  const undet = { [CASE]: { object_type: "inquiry", editions: { 1: { capture: axis("undetermined"), connection: axis("graded", "C") } } } };
  const u = pureErrs(legsOn(CASE, inh("B", "capture")), undet);
  assert.deepEqual(u.map((x) => x.check), ["C-21.2"]);
  assert.match(present(u[0]).message, /whose capture axis is UNDETERMINED: what lies beneath is unknown rather than absent/);
  const absent = { [CASE]: { object_type: "inquiry", editions: { 1: { connection: axis("graded", "C") } } } };
  assert.match(present(pureErrs(legsOn(CASE, inh("B", "capture")), absent)[0]).message, /whose capture axis is ABSENT/);
  /* an entry with no object_type is held to the inquiry rule (undetermined is not evidence, D-598) */
  const untyped = { [CASE]: { editions: PUBLISHED[CASE].editions } };
  assert.deepEqual(pureErrs(legsOn(CASE, inh("A", "capture")), untyped).map((x) => x.check), ["C-21.2"]);
  assert.deepEqual(pureErrs(legsOn(CASE, inh("B", "capture")), untyped), []);
  /* a registry that cannot be read never passes an inherited leg */
  const none = pureErrs(legsOn(CASE, inh("B", "capture")), null);
  assert.deepEqual(none.map((x) => x.check), ["C-2.8"]);
  assert.match(present(none[0]).message, /cannot be checked against the published record here/);
  /* a document published as a case's evidence froze no strength: it is not a published case to inherit from */
  const evidence = { [CASE]: { object_type: "information", editions: PUBLISHED[CASE].editions } };
  assert.match(present(pureErrs(legsOn(CASE, inh("B", "capture")), evidence)[0]).message, /is not a published case/);
});

test("R7 C-21.2 is checked PER FINDING: two findings frozen differently each meet the rule at their own pair", () => {
  const w = pubWorld();
  const one = (/** @type {Leg} */ leg) => w.probe([leg]);
  const refused = (/** @type {Answer} */ r) => assert.deepEqual([r.ok, reasonOf(r), checksOf(r)], [false, "BASIS_REFUSED", ["C-21.2"]], JSON.stringify(r).slice(0, 300));
  refused(one({ target: FIND_A, ...inh("A", "capture") }));
  assert.equal(one({ target: FIND_A, ...inh("B", "capture") }).ok, true, "FIND_A's frozen capture grade");
  assert.equal(one({ target: FIND_A, ...inh("C", "connection") }).ok, true, "and its connection, independently");
  assert.equal(one({ target: FIND_B, ...inh("D", "connection") }).ok, true, "FIND_B's own frozen connection D");
  /* C is legal beneath FIND_A and not beneath FIND_B: a case-level comparison would have to pick one pair */
  const cFromB = one({ target: FIND_B, ...inh("C", "connection") });
  refused(cFromB);
  assert.ok(detailsOf(cFromB).includes(overFrozen("0", "connection", "C", FIND_B, "1", "D")), detailsOf(cFromB));
  const capFromB = one({ target: FIND_B, ...inh("D", "capture") });
  assert.deepEqual([capFromB.ok, checksOf(capFromB)], [false, ["C-21.2"]], "FIND_B's capture axis is UNRATED");
  assert.match(detailsOf(capFromB), /whose capture axis is UNRATED/);
  /* a leg naming the CASE rather than a finding resolves to nothing: legs rest on findings, never on cases */
  const onCase = one({ target: "CASE-2026-0001", ...inh("B", "capture") });
  assert.equal(onCase.ok, false);
  assert.ok(detailsOf(onCase).includes(localize(`${G}basis_i_target_string_is_p`, "basis leg {i} names '{String}', which is not a valid record reference", { i: "0", String: "CASE-2026-0001" })), detailsOf(onCase));
  /* the pure arm, per finding */
  assert.deepEqual(pureErrs([{ target: FIND_A, ...inh("C", "connection") }]), []);
  assert.deepEqual(pureErrs([{ target: FIND_B, ...inh("C", "connection") }]).map((x) => x.check), ["C-21.2"]);
});

/* ------------------------------------------------------------------ R8: the grounds gate */

const DA = "INFO-2026-1000-charter-cap", DB = "INFO-2026-1000-code-cap";
const AT = "2026-08-05T09:00:00Z";
/** @type {Leg[]} */
const LEGS = [{ target: DA, ground: "charter" }, { target: DB, ground: "code" }];
/** @param {string} ground @param {{asserted_by?: string, at?: string, statement?: string | number}} [extra] @returns {GroundRow} */
const row = (ground, extra = {}) => ({ ground, asserted_by: "member:carol", at: AT, ...extra });
const ROWS = [row("charter"), row("code")];
/** @param {Leg[]} legs @param {GroundRow[]} [grounds] @returns {FrontMap} */
const fmWith = (legs, grounds) => ({ id: "INQ-2026-1005-z", object_type: "inquiry",
  references: [...new Set(legs.map((l) => l.target))].map(/** @returns {FrontValue} */ (t) => ({ target: t, rel: "cites", status: "confirmed" })),
  basis: legs.map((l) => ({ role: "supports", ...l })), ...(grounds === undefined ? {} : { grounds }) });
/* inquiry-grammar's sentence for grounds row `i` declaring `label`, which no basis leg belongs to. */
/** @param {string} i @param {string} label */
const noLeg = (i, label) => localize("inquiry-grammar.grammar.grounds_i_declares_label_which_p",
  "grounds row {i} declares '{label}', which no basis leg belongs to: a ground groups the legs of the inquiry, and an empty one asserts that nothing is sufficient on its own", { i, label });
/** inquiry-grammar's sentence for several basis legs, `legs`, naming a ground with no grounds section. @param {string} legs */
const noSection = (legs) => localize("inquiry-grammar.grammar.basis_leg_v1_map_name_p",
  "basis leg{v1} {map} name{v2} a ground, but there is no grounds section: grounds compose as alternatives, so a finding takes its strongest ground rather than its weakest leg, and that is only ever reached by an affirmative, attributed act. Nothing may become stronger because a field was written and nobody signed for it",
  { v1: "s", map: legs, v2: "" });
/* The fixture's document writes `asserted_by` and `at` from each row; `statement` goes in by hand. */
/** @param {string} id @param {Leg[]} legs @param {GroundRow[] | null} rows */
const groundsMd = (id, legs, rows) => {
  let md = inquiryMd(id, { legs, grounds: rows });
  for (const r of rows || []) if (r.statement !== undefined)
    md = md.replace(`  - ground: ${r.ground}\n    asserted_by: ${r.asserted_by}\n    at: "${r.at}"\n`,
                    `  - ground: ${r.ground}\n    asserted_by: ${r.asserted_by}\n    at: "${r.at}"\n    statement: "${r.statement}"\n`);
  return md;
};
function groundsWorld() {
  const w = world(); w.doc(DA); w.doc(DB);
  let n = 0;
  return Object.assign(w, {
    /** @param {Leg[]} legs @param {GroundRow[] | null} rows */
    try: (legs, rows) => { const id = `INQ-2026-1005-g${++n}`; const r = w.promote(id, groundsMd(id, legs, rows)); return { ...r, id }; } });
}

test("R8 the grounds gate: a machine's spelling of asserted_by is refused C-2.8 — agent, token:member, class:member, TOKEN:member — the same finding for each", () => {
  const w = groundsWorld();
  /** @type {string[]} */
  const seen = [];
  for (const spelling of ["agent", "token:member", "class:member", "TOKEN:member"]) {
    const rows = [row("charter", { asserted_by: spelling }), row("code")];
    const r = w.try(LEGS, rows);
    assert.deepEqual([r.ok, reasonOf(r), checksOf(r)], [false, "BASIS_REFUSED", ["C-2.8"]], spelling);
    const want = localize("inquiry-grammar.grammar.grounds_i_asserted_by_asserted_p", 'grounds row {i} names \'{asserted_by}\' as the one asserting it, which is not a named member: "these legs are enough on their own" is an authored judgment that makes the finding stronger, so it carries the name of the member making it — never a machine\'s', { i: "0", asserted_by: spelling });
    assert.equal(present(findingsIn(r)[0]).detail, want);
    assert.deepEqual(present(findingsIn(r)[0]).repairs, [localize("inquiry-grammar.grammar.name_the_member_asserting_that", "name the member asserting that this ground is independently sufficient")]);
    assert.equal(w.record.head(r.id), null, "the refused write landed nothing");
    const pure = errs((f) => checkInquiryBasis(fmWith(LEGS, rows), f, null, null));
    assert.deepEqual(pure.map((x) => [x.check, x.message]), [["C-2.8", want]], "the pure arm is the same finding");
    seen.push(present(findingsIn(r)[0]).detail.replace(spelling, "<S>"));
  }
  assert.equal(new Set(seen).size, 1, "a reader cannot tell from the answer which spelling was tried");
  /* the negative control: a named member asserts, and the basis lands */
  assert.equal(w.try(LEGS, ROWS).ok, true);
});

test("R8 the grounds gate: an undated, doubled, empty or ill-labelled ground is refused; a statement is legal and gates nothing", () => {
  const w = groundsWorld();
  const refused = (/** @type {Leg[]} */ legs, /** @type {GroundRow[]} */ rows, /** @type {RegExp | string} */ want) => {
    const r = w.try(legs, rows);
    assert.deepEqual([r.ok, reasonOf(r)], [false, "BASIS_REFUSED"], JSON.stringify(r).slice(0, 300));
    assert.ok(findingsIn(r).every((f) => f.check === "C-2.8"));
    if (typeof want === "string") assert.ok(detailsOf(r).includes(want), detailsOf(r)); else assert.match(detailsOf(r), want);
  };
  refused(LEGS, [row("charter", { at: "yesterday" }), row("code")],
    localize(`${G}grounds_i_requires_at_as_p`, "grounds row {i} requires a date as a full timestamp (got '{at}'): the assertion is dated because a structure authored after a strength was seen is a different act from one authored before it, and only a date lets a reader tell", { i: "0", at: "yesterday" }));
  refused(LEGS, [row("charter"), row("charter"), row("code")],
    localize(`${G}grounds_i_declares_label_a_p`, "grounds row {i} declares '{label}' a second time: one ground, one assertion, one member answering for it", { i: "1", label: "charter" }));
  refused(LEGS, [...ROWS, row("practice")],
    noLeg("2", "practice"));
  refused([{ target: DA, ground: 'char"ter' }, { target: DB, ground: "code" }], [row('char"ter'), row("code")],
    /is not a ground label/);
  /* an optional per-ground statement is a plain-words label for the reader, gating nothing */
  const ok = w.try(LEGS, [row("charter", { statement: "The charter grants the authority outright." }),
                          row("code", { statement: "The code does not forbid it." })]);
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 300));
  assert.deepEqual(errs((f) => checkInquiryBasis(fmWith(LEGS, [row("charter", { statement: 7 }), row("code")]), f, null, null))
    .map((x) => x.message), [localize(`${G}grounds_i_statement_is_not_p`, "the statement on grounds row {i} is not a string", { i: "0" })]);
});

test("R8 a grounds[] block over NO basis is refused at the write and by the pure arm, and the act answers NO_BASIS", () => {
  const w = groundsWorld();
  const r = w.try([], ROWS);
  assert.deepEqual([r.ok, reasonOf(r), checksOf(r)], [false, "BASIS_REFUSED", ["C-2.8", "C-2.8"]]);
  assert.equal(present(findingsIn(r)[0]).detail, noLeg("0", "charter"));
  assert.equal(present(findingsIn(r)[1]).detail, noLeg("1", "code"));
  assert.equal(w.record.head(r.id), null);
  const pure = errs((f) => checkInquiryBasis({ id: "INQ-2026-1009-z", object_type: "inquiry", references: [], grounds: ROWS }, f, null, null));
  assert.deepEqual(pure.map((x) => x.check), ["C-2.8", "C-2.8"]);
  /* the negative control: an open inquiry with no basis and no grounds is legal (a standing objective) */
  assert.equal(w.try([], null).ok, true);
  /* and the act: grounding a question that rests on nothing is NO_BASIS (C-33.40), never a grounds block */
  w.inquiry("INQ-2026-1009-e");
  const before = w.text("INQ-2026-1009-e");
  const g = actRefused(w.k.ground({ target: "INQ-2026-1009-e", grounds: [{ ground: "charter", legs: [0] }], viewer: "admin", author: V("carol") }));
  assert.deepEqual([g.ok, g.reason, g.check], [false, "NO_BASIS", "C-33.40"]);
  assert.equal(w.text("INQ-2026-1009-e"), before);
});

test("R8 the default is AND: a label with no grounds[] block is refused at the write, and an unlabelled supporting leg beside a ground is a necessary leg", () => {
  const w = groundsWorld();
  const noBlock = w.try(LEGS, null);
  assert.deepEqual([noBlock.ok, reasonOf(noBlock), checksOf(noBlock)], [false, "BASIS_REFUSED", ["C-2.8"]]);
  assert.equal(present(findingsIn(noBlock)[0]).detail, noSection("0, 1"));
  assert.equal(w.record.head(noBlock.id), null, "the refused write landed nothing");
  /* a supporting leg without a label beside a labelled ground is a necessary leg (inquiry-grammar R68), no finding */
  const half = w.try([{ target: DA, ground: "charter" }, { target: DB }], [row("charter")]);
  assert.equal(half.ok, true, JSON.stringify(half).slice(0, 300));
  /* control: a leg that cuts against never names a ground */
  const cut = w.try([{ target: DA, ground: "charter" }, { target: DB, role: "cuts_against", ground: "charter" }], [row("charter")]);
  assert.deepEqual([cut.ok, reasonOf(cut)], [false, "BASIS_REFUSED"]);
  /* the pure arm names the same document */
  assert.ok(errs((f) => checkInquiryBasis(fmWith(LEGS), f, null, null)).some((x) => x.message === noSection("0, 1")));
});

test("R8 R27 R30 through the act: every machine spelling is refused MACHINE_CANNOT_GROUND, and a caller's asserted_by is never what lands", () => {
  const w = world(); w.doc(DA); w.doc(DB);
  const Q = "INQ-2026-1011-q";
  w.inquiry(Q, { legs: [{ target: DA }, { target: DB }] });
  /** @param {string} author @param {{ground: string, legs: number[], asserted_by?: string, at?: string}[]} [grounds] */
  const act = (author, grounds = [{ ground: "charter", legs: [0] }, { ground: "code", legs: [1] }]) =>
    w.k.ground({ target: Q, grounds, viewer: "admin", author });
  const before = w.text(Q);
  for (const spelling of ["agent", "token:member", "class:member", "TOKEN:member"]) {
    const r = actRefused(act(spelling));
    assert.deepEqual([r.ok, r.reason, r.check], [false, "MACHINE_CANNOT_GROUND", "C-32.8"], spelling);
    assert.ok(r.translation);
  }
  assert.equal(w.text(Q), before, "nothing was written");
  /* a member grounds; a machine spelling offered as the rows' asserted_by is not read */
  const ok = act(V("carol"), [{ ground: "charter", legs: [0], asserted_by: "token:member", at: "1999-01-01T00:00:00Z" },
                              { ground: "code", legs: [1], asserted_by: "class:member" }]);
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 300));
  assert.deepEqual(list(present(w.fm(Q)).grounds).map((r) => [map(r).ground, map(r).asserted_by]), [["charter", V("carol")], ["code", V("carol")]]);
});
