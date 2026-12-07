/* inquiry-grammar's T33 requirements at the module's interface (T33-43; K1447; Choices 16): R3's calendar date and the
   hunch's (entry C-6, through civil-time), R12's entity key from record-grammar's `ID_TABLE`, and the three new leg
   kinds: a held standard (R13), a calculation (R14) and a duty occurrence (R15), with their rows (R16). New at T33, so
   findings are stated by hand; the corpus's golden parity (R16's "every other finding unchanged") is asserted here
   again over every case, none of which holds a new leg kind. Pure functions, driven with documents and legs. */
import test from "node:test";
import assert from "node:assert/strict";
import * as IG from "../../../src/inquiry-grammar/index.mjs";
import { idPattern } from "../../../src/record-grammar/index.mjs";
import { isCalendarDate } from "../../../src/civil-time/index.mjs";
import { INFO, LEG_CASES, BUNDLE_CASES, REGISTRY_VARIANTS, PUBLISHED, EARNED, legFm, frontMap, merge } from "./corpus.mjs";
import { GOLDEN, run, plain, judge, recorded, freezeAll } from "./fixture.mjs";
/** @import { Finding, FrontValue, FrontMap, FrontList } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { Fields } from "./corpus.mjs" */
/** @param {number} i @param {string} field */
const newHead = (i, field) => (field.startsWith(" ") ? `basis leg ${i}${field}` : `the ${field.slice(1).replace(/_/g, " ")} on basis leg ${i}`);
/** @param {string} m */
const fieldKey = (m) => (m.replace(/'[^']*'/g, "").split(/ is | names | must | has | states | carries | cannot | lowers | requires | rests | holds | applies | are |[(:,]/)[0] ?? "").trim();
/** The finding at `i`, which the test has already shown is there. @param {readonly Finding[]} xs @param {number} i @returns {Finding} */
const nth = (xs, i) => {
  const x = xs[i];
  if (x === undefined) assert.fail(`no finding ${i}`);
  return x;
};

const { checkInquiryExtension, checkRecheckCoverage, checkInquiryBasis, INQUIRY_GRAMMARS, INQUIRY_GRAMMAR_CHECKS,
        CALCULATION_REF_RE, calculationLegFindings, OCCURRENCE_REF_RE, occurrenceRef, parseOccurrenceRef,
        occurrenceLegFindings } = IG;
const VARIANTS = Object.keys(REGISTRY_VARIANTS);
const STD = "STD-2026-0007-meetings-law", CALC = "CALC-2026-0003", DUT = "DUT-2026-0004";
const KEY = `OCC-${"0123456789abcdef".repeat(2)}`, OCC = `occurrence:${DUT}/${KEY}`;
const EARNED_STD = { ...EARNED, earned: { ...EARNED.earned, capture: { ...EARNED.earned.capture,
  [STD]: { grade: "B", mode: "ceiling", why: "the standard's text was captured directly." },
  "STD-2026-0008-unread": { grade: null, mode: "ceiling", why: "its text was read by an unmeasured engine." } } } };
/** @param {FrontList} legs @param {string[]} refs @param {unknown} [pub] @param {unknown} [earned] @param {FrontMap} [extra] */
const ofLegs = (legs, refs, pub = PUBLISHED, earned = EARNED_STD, extra = {}) => plain(run((f) => checkInquiryBasis(
  merge({ object_type: "inquiry", references: refs.map(/** @param {string} target @returns {FrontValue} */ (target) => ({ target, rel: "cites" })), basis: legs }, extra), f, pub, earned)).findings);
/** @param {readonly Finding[]} xs */
const shape = (xs) => xs.map((x) => [x.check, x.code ?? null, fieldKey(x.message)]);

/* ---- R3, and the hunch's date (C-6): calendar dates through civil-time ---- */

test("R3 (C-15.1) a trigger's date is a calendar date as civil-time judges it: a shaped but impossible day is one error naming its index and the value; a malformed shape keeps the catalogue's sentence; a real day, a leap day included, is clean, in every state", () => {
  /** @param {string[]} dates @param {string} [s] */
  const c = (dates, s = "open") => plain(run((f) => checkRecheckCoverage({ fm: { object_type: "inquiry", current_state: s,
    recheck_triggers: dates.map(/** @param {string} date @returns {FrontValue} */ (date) => ({ text: "x", description: "y", date })) } }, f)).findings);
  for (const s of ["open", "dismissed", "concluded", "divided", "deferred", "surfaced"]) {
    assert.deepEqual(c(["2026-02-31", "2026-13-01", "2025-02-29", "2026-04-31", "2026-00-10", "2026-01-00"], s).map((x) => [x.check, x.severity, x.message]), [
      ["C-15.1", "error", "recheck trigger 0 has the date '2026-02-31', which is not a real calendar date"],
      ["C-15.1", "error", "recheck trigger 1 has the date '2026-13-01', which is not a real calendar date"],
      ["C-15.1", "error", "recheck trigger 2 has the date '2025-02-29', which is not a real calendar date"],
      ["C-15.1", "error", "recheck trigger 3 has the date '2026-04-31', which is not a real calendar date"],
      ["C-15.1", "error", "recheck trigger 4 has the date '2026-00-10', which is not a real calendar date"],
      ["C-15.1", "error", "recheck trigger 5 has the date '2026-01-00', which is not a real calendar date"]], s);
    assert.deepEqual(c(["2024-02-29", "2026-12-31", "2026-01-01"], s), [], s);
  }
  assert.deepEqual(c(["July", "2026-7-1", "2026-07-01T00:00:00Z"]).map((x) => x.message), [
    "recheck trigger 0 has the date 'July', which is not in the form YYYY-MM-DD", "recheck trigger 1 has the date '2026-7-1', which is not in the form YYYY-MM-DD",
    "recheck trigger 2 has the date '2026-07-01T00:00:00Z', which is not in the form YYYY-MM-DD"]);
  /* the judgment is civil-time's, every day of a span of years */
  /** @type {string[]} */
  const days = [];
  for (let y = 2023; y <= 2025; y++) for (let m = 1; m <= 13; m++) for (let d = 0; d <= 32; d++)
    days.push(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  /** The trigger index a refusal names. @param {string} message */
  const triggerIndex = (message) => {
    const m = /recheck trigger (\d+)/.exec(message);
    if (m === null || m[1] === undefined) assert.fail(message);
    return Number(m[1]);
  };
  const refused = new Set(c(days).map((x) => triggerIndex(x.message)));
  days.forEach((d, i) => assert.equal(refused.has(i), !isCalendarDate(d), d));
  assert.ok(refused.size > 0 && refused.size < days.length);
});

test("R4 (C-6) a hunch's date is a calendar date as civil-time judges it: an impossible day is refused as an absent one is, a real one is not", () => {
  /** @param {string|undefined} date */
  const hunch = (date) => ofLegs([frontMap({ target: INFO, role: "supports", grade: "C", grade_axis: "connection", grade_source: "hunch",
    author: "member:a", date })], [INFO]).map((x) => x.message);
  assert.deepEqual(hunch("2026-07-01"), []);
  assert.deepEqual(hunch("2024-02-29"), []);
  for (const d of ["2026-02-31", "2026-13-01", "July", undefined])
    assert.deepEqual(hunch(d), ["basis leg 0 is a hunch with no date: a hunch is temporary by construction and carries the date it was declared, YYYY-MM-DD"], String(d));
});

/* ---- R12: the entity key ---- */

test("R12 subject_entity is judged by record-grammar's ID_TABLE form for ENT, no copy: ENT-2026-10000 is a key and ENT-2026-999 is not, and the refusal is exactly idPattern('ENT')'s", () => {
  /** @param {FrontValue | undefined} v */
  const refused = (v) => plain(run((f) => checkInquiryExtension({ fm: frontMap({ object_type: "inquiry", surfaced_by: "human", subject_entity: v }) }, f)).findings)
    .some((x) => /^the subject entity /.test(x.message));
  assert.equal(refused("ENT-2026-10000"), false);
  assert.equal(refused("ENT-2026-0001"), false);
  assert.equal(refused("ENT-2026-999"), true);
  const ENT = idPattern("ENT");
  if (ENT === null) assert.fail("record-grammar's ID_TABLE has a form for ENT");
  for (const v of ["ENT-2026-0001", "ENT-2026-1234567", "ENT-2026-999", "ENT-26-0001", "ENT-2026-0001-x", "ent-2026-0001",
                   " ENT-2026-0001", "ENT-2026-abcd", "EVT-2026-0001", "ENT-20260-0001", "ENT-2026-", 7, true])
    assert.equal(refused(v), !(typeof v === "string" && ENT.test(v)), String(v));
  for (const v of [undefined, null, ""]) assert.equal(refused(v), false, "absent is no subject");
});

/* ---- R13: a held standard ---- */

test("R13 a held standard is a leg target, listed in references[] like an information target, with an optional target_portion naming a portion path; unlisted is C-6.3; a malformed portion is one C-2.8 error", () => {
  assert.deepEqual(ofLegs([{ target: STD, role: "supports" }], [STD]), []);
  assert.deepEqual(ofLegs([{ target: STD, role: "supports", target_portion: "art. 2 § 54953(a)" }], [STD]), []);
  assert.deepEqual(ofLegs([{ target: STD, role: "supports", target_portion: "x".repeat(200) }], [STD]), []);
  assert.deepEqual(shape(ofLegs([{ target: STD, role: "supports" }], [])), [["C-6.3", null, "basis leg 0"]]);
  /** @type {FrontValue[]} */
  const portions = [5, " ", "x".repeat(201), ["a"], { path: "a" }];
  for (const p of portions) {
    const got = ofLegs([{ target: STD, role: "supports", target_portion: p }], [STD]);
    assert.deepEqual(shape(got), [["C-2.8", null, "the target portion on basis leg 0"]], JSON.stringify(p));
    assert.match(nth(got, 0).message, /is not a portion path/);
  }
  for (const p of [undefined, null, ""]) assert.deepEqual(ofLegs([frontMap({ target: STD, role: "supports", target_portion: p })], [STD]), []);
  /* a target that is no standard, information or inquiry is refused as before */
  assert.match(nth(ofLegs([{ target: "CONF-2026-0001-x", role: "supports" }], ["CONF-2026-0001-x"]), 0).message, /is a determination: a leg rests on information or on another inquiry, nothing else/);
});

test("R13 its grade is on the capture axis only, source capture, bounded by what the standard's text earns (the earned registry handed in): at or under the ceiling clean, over it refused, an undetermined ceiling refuses any letter, no registry cannot confirm", () => {
  /** @param {string} grade @param {string} [target] @param {unknown} [earned] */
  const cap = (grade, target = STD, earned = EARNED_STD) => ofLegs([{ target, role: "supports", grade, grade_axis: "capture", grade_source: "capture" }], [target], PUBLISHED, earned);
  assert.deepEqual(cap("B"), []);
  assert.deepEqual(cap("C"), []);
  assert.match(nth(cap("A"), 0).message, /stronger than the B the record can earn for it/);
  assert.match(nth(cap("C", "STD-2026-0008-unread"), 0).message, /is UNDETERMINED, not C/);
  assert.match(nth(cap("C", "STD-2026-0009-none"), 0).message, /holds no registered capture/);
  assert.match(nth(cap("B", STD, null), 0).message, /cannot be read here/);
  assert.ok([cap("A"), cap("C", "STD-2026-0008-unread"), cap("B", STD, null)].every((x) => x.length === 1 && x[0]?.check === "C-2.8" && !x[0]?.code));
  /* an authored source on the capture axis is refused by the capture arms as on any document */
  assert.match(nth(ofLegs([{ target: STD, role: "supports", grade: "D", grade_axis: "capture", grade_source: "testimony" }], [STD]), 0).message,
    /capture-axis grade with grade source 'testimony'/);
  assert.match(nth(ofLegs([{ target: STD, role: "supports", grade: "B", grade_axis: "capture", grade_source: "resolution" }], [STD], PUBLISHED, EARNED_STD), 0).message,
    /states a grade source 'resolution' on the capture axis/);
});

test("R13 R16 a connection or testimony axis, or a hunch source, on a standard leg is one C-2.8 STANDARD_LEG_AXIS error naming the leg, and the hunch, testimony, earned and inherited arms stay silent on it", () => {
  /** @type {[FrontMap, RegExp][]} */
  const cases = [
    [{ grade: "B", grade_axis: "connection", grade_source: "resolution" }, /states a connection axis:/],
    [{ grade: "C", grade_axis: "connection", grade_source: "hunch" }, /states a connection axis and a hunch:/],
    [{ grade: "D", grade_axis: "testimony", grade_source: "testimony" }, /states a testimony axis:/],
    [{ grade: "B", grade_axis: "testimony", grade_source: "testimony" }, /states a testimony axis:/],
    [{ grade: "C", grade_axis: "capture", grade_source: "hunch" }, /states a hunch:/],
    [{ grade_axis: "connection" }, /states a connection axis:/],
    [{ grade: "B", grade_axis: "connection", grade_source: "testimony" }, /states a connection axis:/],
    [{ grade: "C", grade_axis: "connection", grade_source: "inherited", target_edition: 1 }, /states a connection axis:/],
  ];
  for (const [v, [pub, earned]] of Object.entries(REGISTRY_VARIANTS)) for (const [over, re] of cases) {
    const got = ofLegs([merge({ target: STD, role: "supports" }, over)], [STD], pub, earned);
    assert.deepEqual(shape(got), [["C-2.8", "STANDARD_LEG_AXIS", "basis leg 0"]], `${v} ${JSON.stringify(over)}: ${JSON.stringify(got)}`);
    const first = nth(got, 0);
    assert.match(first.message, new RegExp(`^basis leg 0 rests on the standard ${STD} and `));
    assert.match(first.message, re);
    const code = first.code;
    if (code !== "STANDARD_LEG_AXIS") assert.fail(`the code is ${code}`);
    assert.equal(first.check, INQUIRY_GRAMMAR_CHECKS[code].check);
    assert.ok(first.repairs?.length === 2);
  }
  /* the vocabulary arms still run beside it: an unknown grade letter is its own complaint */
  assert.deepEqual(shape(ofLegs([{ target: STD, role: "supports", grade: "E", grade_axis: "connection", grade_source: "resolution" }], [STD])),
    [["C-2.8", null, "the grade of basis leg 0"], ["C-2.8", "STANDARD_LEG_AXIS", "basis leg 0"]]);
  /* negative control: the same leg on a document is judged by the arms it always met */
  assert.ok(!ofLegs([{ target: INFO, role: "supports", grade: "C", grade_axis: "connection", grade_source: "hunch" }], [INFO]).some((x) => x.code === "STANDARD_LEG_AXIS"));
});

test("R13 every other arm reads a standard leg as an information leg: lead and theme first, role, note, extent and content id, grounds", () => {
  assert.deepEqual(shape(ofLegs([{ target: STD, role: "supports", content_id: "LEAD-2026-0101-abc" }], [STD])), [["C-54.1", "LEAD_NOT_EVIDENCE", "the content id on basis leg 0"]]);
  assert.deepEqual(ofLegs([{ target: STD, role: "supports", theme: "x" }], [STD]).map((x) => x.check), ["C-81.1"]);
  assert.deepEqual(shape(ofLegs([{ target: STD, role: "maybe", note: 5 }], [STD])), [["C-2.8", null, "the role of basis leg 0"], ["C-2.8", null, "the note on basis leg 0"]]);
  assert.deepEqual(ofLegs([{ target: STD, role: "supports", extent_kind: "dom" }], [STD]).map((x) => x.code), ["CONTENT_EXTENT_NO_PRODUCER"]);
  assert.deepEqual(ofLegs([{ target: STD, role: "supports", content_id: "a".repeat(64) }], [STD]), []);
  assert.match(nth(ofLegs([{ target: STD, role: "supports", ground: "a" }], [STD]), 0).message, /names a ground, but there is no grounds section/);
});

/* ---- R14: a calculation ---- */

test("R14 CALCULATION_REF_RE matches exactly a calculation's id, record-grammar's ID_TABLE form for CALC", () => {
  const CALC_RE = idPattern("CALC");
  if (CALC_RE === null) assert.fail("record-grammar's ID_TABLE has a form for CALC");
  for (const v of [CALC, "CALC-2026-10000", "CALC-2026-0003-x", "CALC-26-0003", "calc-2026-0003", ` ${CALC}`, `${CALC} `,
                   "CALC-2026-003", "CALC-2026-abcd", "INFO-2026-0001-a", ""])
    assert.equal(CALCULATION_REF_RE.test(v), CALC_RE.test(v), v);
  assert.ok(CALCULATION_REF_RE.test(CALC) && CALCULATION_REF_RE.test("CALC-2026-10000"));
  assert.ok(!CALCULATION_REF_RE.test("CALC-2026-0003-x"));
});

test("R14 R16 calculationLegFindings: a leg on a calculation gains one C-2.8 CALCULATION_LEG_MALFORMED error per departure, naming the field (grade, grade_axis, grade_source, content_id, extent, extent_capture), and answers true; any other leg nothing and false", () => {
  /** @param {Fields} over */
  const judgeLeg = (over) => { const r = run((f) => calculationLegFindings("basis leg 2", frontMap(merge({ target: CALC, role: "supports" }, over)), f));
                               assert.equal(r.answer, true); return plain(r.findings); };
  assert.deepEqual(judgeLeg({}), []);
  assert.deepEqual(judgeLeg({ grade: null, grade_axis: "", grade_source: undefined, content_id: "", extent_capture: null, note: "n" }), []);
  /** @type {[Fields, string][]} */
  const departures = [[{ grade: "B" }, ".grade"], [{ grade_axis: "capture" }, ".grade_axis"], [{ grade_source: "capture" }, ".grade_source"],
                      [{ grade: 0 }, ".grade"], [{ content_id: "a".repeat(64) }, ".content_id"], [{ extent_kind: "pdf-page" }, " names an extent"],
                      [{ extent_page: 3 }, " names an extent"], [{ extent_capture: "b".repeat(64) }, ".extent_capture"]];
  for (const [over, field] of departures) {
    const got = judgeLeg(over);
    assert.deepEqual(got.map((x) => [x.check, x.severity, x.code]), [["C-2.8", "error", "CALCULATION_LEG_MALFORMED"]], JSON.stringify(over));
    const first = nth(got, 0);
    assert.ok(first.message.startsWith(newHead(2, field)), first.message);
    assert.ok(first.repairs?.length === 1);
  }
  const all = judgeLeg({ grade: "A", grade_axis: "capture", grade_source: "capture", content_id: "c".repeat(64), extent_kind: "pdf-page", extent_page: 1,
                         extent_capture: "d".repeat(64) });
  assert.deepEqual(all.map((x) => fieldKey(x.message)), ["the grade on basis leg 2", "the grade axis on basis leg 2", "the grade source on basis leg 2",
    "the content id on basis leg 2", "basis leg 2", "the extent capture on basis leg 2"]);
  /** @type {(FrontValue | undefined)[]} */
  const others = [{ target: INFO }, { target: "CALC-2026-003" }, { target: ` ${CALC}` }, { content_id: CALC }, {}, null, CALC, 5];
  for (const leg of others)
    assert.deepEqual(run((f) => calculationLegFindings("x", leg, f)), { findings: [], answer: false }, JSON.stringify(leg));
});

test("R14 in checkInquiryBasis a calculation leg replaces the target arm: not a reference (K1601), so unlisted it is clean and never C-6.3; role, note, grounds as any leg; lead and theme first; the grade arms silent and no registry asked", () => {
  for (const [v, [pub, earned]] of Object.entries(REGISTRY_VARIANTS)) {
    assert.deepEqual(ofLegs([{ target: CALC, role: "supports" }, { target: INFO, role: "supports" }], [INFO], pub, earned), [], v);
  }
  /* a references[] entry naming a calculation is record-grammar's refusal (its references arm), not this module's */
  assert.deepEqual(ofLegs([{ target: CALC, role: "supports" }], [CALC]), []);
  assert.deepEqual(shape(ofLegs([{ target: CALC, role: "maybe", note: 5, grade: "B", grade_axis: "capture", grade_source: "capture" }], [])), [
    ["C-2.8", "CALCULATION_LEG_MALFORMED", "the grade on basis leg 0"], ["C-2.8", "CALCULATION_LEG_MALFORMED", "the grade axis on basis leg 0"],
    ["C-2.8", "CALCULATION_LEG_MALFORMED", "the grade source on basis leg 0"], ["C-2.8", null, "the role of basis leg 0"], ["C-2.8", null, "the note on basis leg 0"]]);
  assert.deepEqual(shape(ofLegs([{ target: CALC, role: "supports", content_id: "LEAD-2026-0101-abc" }], [])), [["C-54.1", "LEAD_NOT_EVIDENCE", "the content id on basis leg 0"]]);
  assert.deepEqual(ofLegs([{ target: CALC, role: "supports", theme: "x" }], []).map((x) => x.check), ["C-81.1"]);
  const AT = "2026-07-01T00:00:00Z";
  assert.deepEqual(ofLegs([{ target: CALC, role: "supports", ground: "a" }], [], PUBLISHED, EARNED_STD,
    { grounds: [{ ground: "a", asserted_by: "member:a", at: AT }] }), []);
  /* negative control: a near miss is no calculation, and the target arm answers as before */
  assert.deepEqual(shape(ofLegs([{ target: "CALC-2026-003", role: "supports" }], [])), [["C-2.8", null, "basis leg 0"]]);
});

/* ---- R15: a duty occurrence ---- */

test("R15 OCCURRENCE_REF_RE matches exactly occurrence:<DUT id>/<duties' key>; occurrenceRef spells it and parseOccurrenceRef reads it back; anything else is null and neither throws", () => {
  assert.ok(OCCURRENCE_REF_RE.test(OCC));
  assert.ok(OCCURRENCE_REF_RE.test(`occurrence:DUT-2026-10000/${KEY}`));
  for (const no of [`occurrence:${DUT}/${KEY.toUpperCase()}`, `occurrence:${DUT}/OCC-${"a".repeat(31)}`, `occurrence:${DUT}/OCC-${"a".repeat(33)}`,
                    `occurrence:DUT-2026-004/${KEY}`, `occurrence:DUT-2026-0004-x/${KEY}`, `occurrence:${DUT}`, `occurrence:/${KEY}`,
                    `Occurrence:${DUT}/${KEY}`, ` ${OCC}`, `${OCC}/x`, `occurrence:${DUT}:${KEY}`, `occurrence:STD-2026-0001-a/${KEY}`, ""])
    assert.ok(!OCCURRENCE_REF_RE.test(no), no);
  assert.equal(occurrenceRef(DUT, KEY), OCC);
  assert.deepEqual(parseOccurrenceRef(OCC), { duty: DUT, key: KEY });
  assert.deepEqual(parseOccurrenceRef(occurrenceRef("DUT-2026-12345", KEY)), { duty: "DUT-2026-12345", key: KEY });
  for (const [a, b] of [[DUT, "nope"], ["DUT-1", KEY], [null, KEY], [DUT, undefined], [7, 8], [DUT, `${KEY}/x`]])
    assert.equal(occurrenceRef(a, b), null, JSON.stringify([a, b]));
  for (const s of [undefined, null, 5, {}, [], "", DUT, `occurrence:${DUT}/bad`, `${OCC} `, Symbol.iterator])
    assert.equal(parseOccurrenceRef(s), null, String(typeof s === "symbol" ? "symbol" : JSON.stringify(s)));
});

test("R15 R16 occurrenceLegFindings: a leg on an occurrence ref (read trimmed) gains one C-2.8 OCCURRENCE_LEG_MALFORMED error per departure, naming the field, and answers true; any other leg nothing and false", () => {
  /** @param {Fields} over */
  const judgeLeg = (over) => { const r = run((f) => occurrenceLegFindings("basis leg 1", frontMap(merge({ target: OCC, role: "supports" }, over)), f));
                               assert.equal(r.answer, true); return plain(r.findings); };
  assert.deepEqual(judgeLeg({}), []);
  assert.deepEqual(judgeLeg({ target: `  ${OCC} ` }), []);
  /** @type {[Fields, string][]} */
  const departures = [[{ grade: "D" }, ".grade"], [{ grade_axis: "connection" }, ".grade_axis"], [{ grade_source: "testimony" }, ".grade_source"],
                      [{ content_id: "a".repeat(64) }, ".content_id"], [{ extent_kind: "document" }, " names an extent"],
                      [{ extent_capture: "b".repeat(64) }, ".extent_capture"]];
  for (const [over, field] of departures) {
    const got = judgeLeg(over);
    assert.deepEqual(got.map((x) => [x.check, x.severity, x.code]), [["C-2.8", "error", "OCCURRENCE_LEG_MALFORMED"]], JSON.stringify(over));
    const first = nth(got, 0);
    assert.ok(first.message.startsWith(newHead(1, field)), first.message);
  }
  const all = judgeLeg({ grade: "A", grade_axis: "capture", grade_source: "capture", content_id: "c".repeat(64), extent_kind: "pdf-page", extent_page: 1,
                         extent_capture: "d".repeat(64) });
  assert.deepEqual(all.map((x) => fieldKey(x.message)), ["the grade on basis leg 1", "the grade axis on basis leg 1", "the grade source on basis leg 1",
    "the content id on basis leg 1", "basis leg 1", "the extent capture on basis leg 1"]);
  /** @type {(FrontValue | undefined)[]} */
  const others = [{ target: INFO }, { target: CALC }, { target: `occurrence:${DUT}/bad` }, { content_id: OCC }, {}, null, OCC, 5];
  for (const leg of others)
    assert.deepEqual(run((f) => occurrenceLegFindings("x", leg, f)), { findings: [], answer: false }, JSON.stringify(leg));
});

test("R15 in checkInquiryBasis an occurrence leg replaces the target arm: not a reference (no C-6.3), and a references[] entry naming one is one OCCURRENCE_LEG_MALFORMED error each, with or without legs; role, note, grounds as any leg; the grade arms silent and no registry asked", () => {
  for (const [v, [pub, earned]] of Object.entries(REGISTRY_VARIANTS)) {
    assert.deepEqual(ofLegs([{ target: OCC, role: "cuts_against" }, { target: INFO, role: "supports" }], [INFO], pub, earned), [], v);
  }
  assert.deepEqual(shape(ofLegs([{ target: OCC, role: "maybe", grade: "D", grade_axis: "testimony", grade_source: "testimony" }], [])), [
    ["C-2.8", "OCCURRENCE_LEG_MALFORMED", "the grade on basis leg 0"], ["C-2.8", "OCCURRENCE_LEG_MALFORMED", "the grade axis on basis leg 0"],
    ["C-2.8", "OCCURRENCE_LEG_MALFORMED", "the grade source on basis leg 0"], ["C-2.8", null, "the role of basis leg 0"]]);
  for (const basis of [undefined, [], [{ target: OCC, role: "supports" }]]) {
    const got = plain(run((f) => checkInquiryBasis(frontMap({ object_type: "inquiry", basis,
      references: [{ target: INFO }, { target: OCC }, { target: ` ${OCC}` }, { target: `occurrence:${DUT}/bad` }] }), f, null, null)).findings);
    assert.deepEqual(shape(got), [["C-2.8", "OCCURRENCE_LEG_MALFORMED", "reference 1"], ["C-2.8", "OCCURRENCE_LEG_MALFORMED", "reference 2"]],
      JSON.stringify(basis));
  }
  assert.deepEqual(shape(ofLegs([{ target: OCC, role: "supports", content_id: "LEAD-2026-0101-abc" }], [])), [["C-54.1", "LEAD_NOT_EVIDENCE", "the content id on basis leg 0"]]);
  assert.match(nth(ofLegs([{ target: OCC, role: "supports", ground: "a" }], []), 0).message, /names a ground, but there is no grounds section/);
  /* an action is never a leg target (D113) */
  assert.match(nth(ofLegs([{ target: "ACTN-2026-0001-x", role: "supports" }], ["ACTN-2026-0001-x"]), 0).message, /is a action: a leg rests on information or on another inquiry/);
});

test("R13 R14 R15 through this module's three slot arms (INQUIRY_GRAMMARS): a concluded inquiry resting on a standard, a calculation and an occurrence has no finding; malformed, exactly the new codes", () => {
  /** @param {FrontList} basis @param {string[]} references @returns {FrontMap} */
  const doc = (basis, references) => ({ object_type: "inquiry", current_state: "concluded", conclusion: "it is", falsifier: "a ledger",
    surfaced_by: "human", recheck_triggers: [{ text: "x", description: "y", date: "2026-10-06" }],
    references: references.map(/** @param {string} target @returns {FrontValue} */ (target) => ({ target, rel: "cites", status: "confirmed" })), basis });
  /** @param {FrontMap} fm */
  const mine = (fm) => {
    const all = plain(run((f) => { for (const g of INQUIRY_GRAMMARS) g.arm({ fm, publishedRegistry: PUBLISHED, earnedRegistry: EARNED_STD }, f); }).findings);
    return shape(all);
  };
  assert.deepEqual(mine(doc([{ target: STD, role: "supports", grade: "B", grade_axis: "capture", grade_source: "capture", target_portion: "s. 3" },
                             { target: CALC, role: "supports" }, { target: OCC, role: "cuts_against" }], [STD])), []);
  assert.deepEqual(mine(doc([{ target: STD, role: "supports", grade: "C", grade_axis: "connection", grade_source: "hunch" },
                             { target: CALC, role: "supports", grade: "B" }, { target: OCC, role: "supports", content_id: "a".repeat(64) }], [STD, CALC, OCC])), [
    ["C-2.8", "OCCURRENCE_LEG_MALFORMED", "reference 2"], ["C-2.8", "STANDARD_LEG_AXIS", "basis leg 0"],
    ["C-2.8", "CALCULATION_LEG_MALFORMED", "the grade on basis leg 1"], ["C-2.8", "OCCURRENCE_LEG_MALFORMED", "the content id on basis leg 2"]]);
});

/* ---- R16: the rows, and nothing else moved ---- */

test("R16 the three rows: STANDARD_LEG_AXIS, CALCULATION_LEG_MALFORMED, OCCURRENCE_LEG_MALFORMED, each {check: C-2.8, where, translation}, the where naming the one site that mints it, the translation member text naming no place", () => {
  /** @type {["STANDARD_LEG_AXIS"|"CALCULATION_LEG_MALFORMED"|"OCCURRENCE_LEG_MALFORMED", string][]} */
  const sites = [["STANDARD_LEG_AXIS", "standardLegRefusal > is-standard-leg-axis"], ["CALCULATION_LEG_MALFORMED", "calculationLegRefusal > is-calculation-leg-form"],
                 ["OCCURRENCE_LEG_MALFORMED", "occurrenceLegRefusal > is-occurrence-leg-form"]];
  const PLACES = /\b(oakland|alameda|berkeley|california|san francisco|bay area|sacramento|los angeles|new york)\b/i;
  for (const [code, site] of sites) {
    const row = INQUIRY_GRAMMAR_CHECKS[code];
    assert.deepEqual(Object.keys(row), ["check", "where", "translation"], code);
    assert.equal(row.check, "C-2.8");
    assert.equal(row.where, `src/inquiry-grammar/grammar.mjs ${site}`);
    assert.ok(row.translation.length > 80 && /Nothing was written\.$/.test(row.translation), code);
    assert.ok(!PLACES.test(row.translation), code);
  }
});

test("R16 every other finding is unchanged for a document holding no new leg kind: every leg case under every registry variant and every bundle of the corpus answer the catalogue's findings, in content and order", async () => {
  for (const [name, legs] of Object.entries(LEG_CASES)) for (const [v, [pub, earned]] of Object.entries(REGISTRY_VARIANTS)) {
    assert.deepEqual(plain(run((f) => checkInquiryBasis(legFm(name, legs), f, pub, earned)).findings), recorded(recorded(GOLDEN.legs[name], name)[v], `${name} (${v})`), `${name} (${v})`);
  }
  for (const id of Object.keys(BUNDLE_CASES)) for (const v of VARIANTS) {
    const golden = recorded(GOLDEN.bundles[id], id);
    const versions = golden.versions.map((x) => JSON.stringify(x));
    assert.deepEqual(await judge(id, v, INQUIRY_GRAMMARS), recorded(golden[v], `${id} (${v})`).filter((x) => !versions.includes(JSON.stringify(x))), `${id} (${v})`);
  }
});

test("R16 R9 the new arms are pure: the same leg gives the same findings, nothing handed in is changed, no clock or network is read, and nothing throws", (t) => {
  t.mock.method(Date, "now", () => { throw new Error("the clock was read"); });
  t.mock.method(globalThis, "fetch", () => { throw new Error("the network was used"); });
  try {
    /** `o`, frozen through. @template T @param {T} o @returns {T} */
    const freeze = (o) => { freezeAll(o); return o; };
    /** @type {FrontMap} */
    const fm = { object_type: "inquiry", references: [{ target: STD }, { target: CALC }, { target: OCC }],
      basis: [{ target: STD, role: "supports", grade: "B", grade_axis: "connection" }, { target: CALC, role: "supports", grade: "B" },
              { target: OCC, role: "supports", grade_source: "hunch" }],
      recheck_triggers: [{ text: "x", description: "y", date: "2026-02-31" }] };
    freezeAll(fm);
    const pub = freeze(structuredClone(PUBLISHED)), earned = freeze(structuredClone(EARNED_STD));
    const a = plain(run((f) => checkInquiryBasis(fm, f, pub, earned)).findings);
    assert.deepEqual(a, plain(run((f) => checkInquiryBasis(fm, f, pub, earned)).findings));
    assert.deepEqual(shape(a), [["C-2.8", "OCCURRENCE_LEG_MALFORMED", "reference 2"], ["C-2.8", "STANDARD_LEG_AXIS", "basis leg 0"],
      ["C-2.8", null, "basis leg 0"], ["C-2.8", "CALCULATION_LEG_MALFORMED", "the grade on basis leg 1"],
      ["C-2.8", "OCCURRENCE_LEG_MALFORMED", "the grade source on basis leg 2"]], "the axis departure, and the source missing beside a grade");
    assert.equal(run((f) => checkRecheckCoverage({ fm }, f)).findings.length, 1);
    for (const weird of [undefined, null, 0, "x", Symbol.iterator, () => 1, { target: Symbol.iterator }]) {
      assert.doesNotThrow(() => parseOccurrenceRef(weird));
      assert.doesNotThrow(() => occurrenceRef(weird, weird));
      assert.doesNotThrow(() => occurrenceLegFindings("x", weird, []));
      assert.doesNotThrow(() => calculationLegFindings("x", weird, []));
    }
  } finally { t.mock.restoreAll(); }
});
