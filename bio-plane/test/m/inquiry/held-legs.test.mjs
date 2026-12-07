/* R4 and R11 for the leg targets T33 adds (T33-45; K1447 (ii), (iii); inquiry-grammar R13–R16): a held standard, with
   an optional portion, and a calculation. The grammar judges each leg's shape (inquiry-grammar's arms, reached through
   R11's entry arm); this module judges what the record holds behind it, at the write, as the promotion's author sees
   it. The standard is the real `standards` module's, declared over the test profile. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, inquiryMd, V } from "./fixture.mjs";
import { occurrencesOf } from "../duties/fixtures.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { OccurrencesAnswer } from "../../../src/duties/index.mjs" */

/** `v`, which reading a member of would throw on if missing; a missing one fails here.
 *  @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => { if (v === null || v === undefined) assert.fail("missing"); return v; };
/** A leg as `inquiryMd` writes it. @typedef {{target: string, grade?: string, grade_axis?: string, grade_source?: string, author?: string, date?: string}} LegGiven */
/** A finding of this module's own basis check, as its refusal carries it back through the promotion.
 *  @typedef {{code?: string, check?: string, detail?: string}} BasisFinding */
/** The findings of `r`, a refusal this module's own step made (its own channel, decoded here); none when it names none.
 *  @param {PromoteAnswer} r @returns {BasisFinding[]} */
const findingsOf = (r) => /** @type {BasisFinding[]} decodes this module's own step refusal */ (("findings" in r ? r.findings : undefined) || []);
/** The first finding of `r`; none fails here, where reading it would throw. @param {PromoteAnswer} r */
const firstFinding = (r) => present(findingsOf(r)[0]);

const Q = "INQ-2026-0801-q";
const setup = () => { const w = world({ standards: true }); w.member("alice"); w.member("bob"); return w; };
/** @param {World} w @param {LegGiven} l @param {object} [extra] */
const leg = (w, l, extra = {}) => w.promote(Q, inquiryMd(Q, { legs: [l], ...extra }), null, { author: V("alice") });
/** @param {PromoteAnswer} r */
const codes = (r) => findingsOf(r).map((x) => x.code);

test("R4 R11 a held standard is a leg target, listed in references[]; one the record does not hold is refused as an unknown target (a standard is outside every project, so every member reads it, standards R5)", () => {
  const w = setup();
  const S = w.standard();
  const ok = leg(w, { target: S });
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 400));
  assert.deepEqual(w.k.basisFor(Q).legs.map((/** @type {{target_id: unknown}} */ l) => l.target_id), [S]);
  const w2 = setup();
  const absent = leg(w2, { target: "STD-2026-0099-none" });
  assert.deepEqual([absent.reason, codes(absent)], ["BASIS_REFUSED", ["NO_SUCH_STANDARD"]]);
  assert.equal(firstFinding(absent).check, "C-2.8");
  assert.equal(w2.record.head(Q), null, "nothing written");
});

test("R11 a target_portion the standard holds lands; any other portion, or one on a standard holding none, is PORTION_UNKNOWN naming the leg", () => {
  const w = setup();
  const S = w.standard((/** @type {string} */ cid) => ({ portion: { path: "12(a)", content_id: cid } }));
  const portioned = (/** @type {string} */ p) => { const md = inquiryMd(Q, { legs: [{ target: S }] }).replace(`  - target: ${S}\n    role: supports`,
    `  - target: ${S}\n    role: supports\n    target_portion: "${p}"`); return w.promote(Q, md, null, { author: V("alice") }); };
  const bad = portioned("12(b)");
  assert.deepEqual([bad.reason, codes(bad)], ["BASIS_REFUSED", ["PORTION_UNKNOWN"]]);
  assert.match(present(firstFinding(bad).detail), /basis\[0\].*12\(b\).*12\(a\)/);
  assert.equal(portioned("12(a)").ok, true);
  const w2 = setup(); const plain = w2.standard();
  const md = inquiryMd(Q, { legs: [{ target: plain }] }).replace(`    role: supports`, `    role: supports\n    target_portion: "12(a)"`);
  const none = w2.promote(Q, md, null, { author: V("alice") });
  assert.deepEqual([none.reason, codes(none)], ["BASIS_REFUSED", ["PORTION_UNKNOWN"]]);
});

test("R4 a standard's leg is graded on the capture axis only: a connection axis is inquiry-grammar's STANDARD_LEG_AXIS, inside BASIS_REFUSED", () => {
  const w = setup(); const S = w.standard();
  const r = leg(w, { target: S, grade: "B", grade_axis: "connection", grade_source: "hunch", author: V("alice"), date: "2026-09-27" });
  assert.equal(r.reason, "BASIS_REFUSED");
  assert.ok(codes(r).includes("STANDARD_LEG_AXIS"), JSON.stringify(r).slice(0, 400));
});

/* R11 (T34-29; N576, N596, K1601, K1639): a calculation's leg is read through calculations' synchronous status read (its
   R31), as the promotion's author sees it. A stand-in answers it here, so the test controls what the record holds. */
const CALC = "CALC-2026-0001", CALC2 = "CALC-2026-ab12cd34ef56ab12";
/** A stand-in for calculations' status read, answering `table`'s entry for each calculation asked, and recording each ask in `asked`.
 *  @param {{readonly [calcId: string]: object | ((...args: unknown[]) => unknown)}} table @param {unknown[]} [asked] */
const calcs = (table, asked = []) => ({ calcStatusOf: (a) => { asked.push(a); const f = table[a.calcId];
  return typeof f === "function" ? f(a) : f ?? { held: false, visible: false, accepted: false }; } });
/** @param {{readonly [calcId: string]: object | ((...args: unknown[]) => unknown)}} table @param {unknown[]} [asked] */
const calcWorld = (table, asked) => { const w = world({ standards: true, calculations: calcs(table, asked) }); w.member("alice"); return w; };
/** @param {World} w @param {string} [target] @param {object} [extra] */
const calcLeg = (w, target = CALC, extra = {}) => leg(w, { target }, { refs: [], ...extra });

test("R11 T34-29 a held, visible, accepted calculation is a leg (either id form record-grammar reads), asked of calcStatusOf with the promotion's author as viewer; never in references[]", () => {
  const asked = [];
  const w = calcWorld({ [CALC]: { held: true, visible: true, accepted: true }, [CALC2]: { held: true, visible: true, accepted: true } }, asked);
  const r = w.promote(Q, inquiryMd(Q, { legs: [{ target: CALC }, { target: CALC2 }], refs: [] }), null, { author: V("alice") });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  assert.deepEqual(w.k.basisFor(Q).legs.map((/** @type {{target_id: unknown}} */ l) => l.target_id), [CALC, CALC2]);
  assert.deepEqual(asked.map((a) => [a.calcId, a.viewer]), [[CALC, V("alice")], [CALC2, V("alice")]]);
});

test("R11 T34-29 DEC-36 a calculation not held, or held and not visible to the author, is refused as an unknown target is (BASIS_REFUSED, NO_SUCH_CALCULATION), the two answered identically; nothing is written", () => {
  const w = calcWorld({ [CALC]: { held: false, visible: false, accepted: false } });
  const absent = calcLeg(w);
  const w2 = calcWorld({ [CALC]: { held: true, visible: false, accepted: false } });
  const hidden = calcLeg(w2);
  assert.deepEqual([absent.reason, codes(absent)], ["BASIS_REFUSED", ["NO_SUCH_CALCULATION"]]);
  assert.deepEqual(hidden, absent, "a hidden calculation answers exactly as an absent one");
  assert.equal(firstFinding(absent).check, "C-2.8");
  assert.match(present(firstFinding(absent).detail), /basis\[0\]/);
  assert.equal(w.record.head(Q), null); assert.equal(w2.record.head(Q), null);
});

test("R11 T34-29 a held, visible calculation whose acceptance is not recorded is CALCULATION_NOT_ACCEPTED naming the leg; nothing is written", () => {
  const w = calcWorld({ [CALC]: { held: true, visible: true, accepted: false } });
  const r = calcLeg(w);
  assert.deepEqual([r.ok, r.reason, codes(r)], [false, "BASIS_REFUSED", ["CALCULATION_NOT_ACCEPTED"]]);
  assert.equal(firstFinding(r).check, "C-2.8");
  assert.match(present(firstFinding(r).detail), /basis\[0\].*acceptance is not recorded/);
  assert.equal(w.record.head(Q), null);
});

test("R11 K1601 fail closed: a status read that throws, answers another shape, or answers nothing refuses the leg as CALCULATION_NOT_ACCEPTED, never passes it", () => {
  for (const f of [() => { throw new Error("boom"); }, () => null, () => ({ held: "yes", visible: true, accepted: true }),
                   () => ({ held: true, visible: true }), () => Promise.resolve({ held: true, visible: true, accepted: true })]) {
    const w = calcWorld({ [CALC]: f });
    const r = calcLeg(w);
    assert.deepEqual([r.ok, r.reason, codes(r)], [false, "BASIS_REFUSED", ["CALCULATION_NOT_ACCEPTED"]], String(f));
    assert.match(present(firstFinding(r).detail), /could not be read/);
    assert.equal(w.record.head(Q), null);
  }
  const w = world({ standards: true, calculations: { other: () => true } }); w.member("alice");
  assert.deepEqual(codes(calcLeg(w)), ["CALCULATION_NOT_ACCEPTED"], "a module offering no status read");
});

test("R11 T34-29 with the real calculations module on the host, a calculation the record does not hold is NO_SUCH_CALCULATION", () => {
  const w = setup();
  const r = calcLeg(w);
  assert.deepEqual([r.reason, codes(r)], ["BASIS_REFUSED", ["NO_SUCH_CALCULATION"]]);
});

test("R11 the grammar judges a calculation leg's shape first (CALCULATION_LEG_MALFORMED); a replay is exempt from the record's check", () => {
  const w = calcWorld({});
  const graded = leg(w, { target: CALC, grade: "B", grade_axis: "capture", grade_source: "capture" }, { refs: [] });
  assert.ok(codes(graded).includes("CALCULATION_LEG_MALFORMED"), JSON.stringify(graded).slice(0, 400));
  assert.equal(w.promote(Q, inquiryMd(Q, { legs: [{ target: CALC }], refs: [] }), null, { replay: true }).ok, true);
});

/* An occurrence leg (inquiry-grammar R15) is judged through leg-earning's earned (its R9), over duties' `occurrencesOf`
   as duties states it (its R9: `{ok, occurrences: [{key, state, why, derivation}], from, to, as_of}`, or NO_SUCH_DUTY);
   the duty and its occurrences are duties' published fixture (K4990), made by its real code. */
const OCC = occurrencesOf();
/** The occurrences duties answered; a refusal, which holds none, fails here, where reading its list would throw.
 *  @param {OccurrencesAnswer} a */
const occurrencesIn = (a) => { if (!("occurrences" in a)) assert.fail(`no occurrences: ${JSON.stringify(a)}`); return a.occurrences; };
const DUTY = OCC.dutyId, KEY = present(occurrencesIn(OCC.met).find((o) => o.state === "met")).key;
const UDUTY = OCC.undeterminedId, UKEY = present(occurrencesIn(OCC.undetermined)[0]).key;
const occDuties = OCC.duties;

test("R11 an occurrence leg whose duty duties does not hold, or which the duty does not derive, is NO_SUCH_OCCURRENCE naming the leg; one held stands, and so does one duties answers undetermined; never in references[]", () => {
  const w = world({ duties: occDuties }); w.member("alice");
  const at = (/** @type {string} */ ref) => w.promote(Q, inquiryMd(Q, { legs: [{ target: ref }], refs: [] }), null, { author: V("alice") });
  for (const ref of [`occurrence:${OCC.absentId}/${KEY}`, `occurrence:${DUTY}/OCC-${"c".repeat(32)}`]) {
    const r = at(ref);
    assert.deepEqual([r.reason, codes(r)], ["BASIS_REFUSED", ["NO_SUCH_OCCURRENCE"]], ref);
    assert.match(present(firstFinding(r).detail), /basis\[0\]/);
    assert.equal(w.record.head(Q), null);
  }
  assert.equal(at(`occurrence:${UDUTY}/${UKEY}`).ok, true, "an occurrence duties answers undetermined is held");
  const w2 = world({ duties: occDuties }); w2.member("alice");
  const ok = w2.promote(Q, inquiryMd(Q, { legs: [{ target: `occurrence:${DUTY}/${KEY}` }], refs: [] }), null, { author: V("alice") });
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 300));
  assert.deepEqual(w2.k.basisFor(Q).legs.map((/** @type {{target_id: unknown}} */ l) => l.target_id), [`occurrence:${DUTY}/${KEY}`]);
});
