/* The capture ceiling bounded by transcription fidelity as its weakest link, no third scale (DEC-4; REC-88, D-349): what
   the registry earns for a document whose text a machine derived (R1), the refusal of a leg claiming above it at the
   write (R6), and the leg read against it (R2, R3). Converted from `test/content-capture-bound.test.mjs` (N393, K573):
   the same corpus (four documents whose text has four different provenances, and one the record never read), each
   chain written as a reading through extraction's own projection, receipts through provenance's, legs through a real
   promotion. The old suite's negative-control arms (`nc-rec88.mjs`) and its baseline probe edited source and are
   dropped (P7). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { legCapped } from "../../../src/leg-earning/index.mjs";
import { EARNED_CAPTURE_CEILING, BASIS_GRADES } from "../../../src/record-grammar/index.mjs";
/** @import { Chain } from '../../../src/textchain.mjs' */
/** @import { Fields } from '../../../src/extraction/index.mjs' */

/* THE CHAINS, each a shape and not an engine: `cap` is a measurement handed in, never a calibration held here. */
/** @param {string} cap @returns {Chain} */
const ocrChain = (cap) => [{ step: "pixels" },
  { step: "ocr", engine: "tesseract", version: "5.3.4", cap, confidence: { basis: "none" } }];
/* a derivation step carrying no measured cap: the general shape, whatever step kind later carries it */
/** @returns {Chain} */
const unmeasuredChain = () => [{ step: "pixels" },
  { step: "ocr", engine: "moondream", version: "2b", confidence: { basis: "none" } }];

const SUBJECT = "ENT-2026-0001";
const PLAIN = "INFO-2026-8800-plain", OCR_C = "INFO-2026-8800-ocr-c", OCR_A = "INFO-2026-8800-ocr-a",
      UNMEAS = "INFO-2026-8800-unmeasured", NEVER_READ = "INFO-2026-8800-never-read",
      PLAIN_UNROUTED = "INFO-2026-8801-plain-unrouted", MIXED = "INFO-2026-8802-mixed",
      MIXED_UNMEAS = "INFO-2026-8803-mixed-unmeasured";
const DOCS = [PLAIN, OCR_C, OCR_A, UNMEAS];

/* The corpus: each document fetched directly (a measured route, byte grade the ceiling), its capture read with the
   chain named; PLAIN read with no text source (publisher-typed), NEVER_READ never read at all. */
function corpus() {
  const w = world();
  w.entity(SUBJECT, "Sewer Fund Transfer Ordinance");
  w.doc(PLAIN, ["publisher-typed"], { chain: null });
  w.doc(OCR_C, ["ocr at C"], { chain: ocrChain("C") });
  w.doc(OCR_A, ["ocr at A"], { chain: ocrChain("A") });
  w.doc(UNMEAS, ["unmeasured"], { chain: unmeasuredChain() });
  w.doc(NEVER_READ, ["never read"]);
  return w;
}

/** The entry `map` holds under `key`, failing the test where it holds none (as reading a member of it would).
 *  @template T @param {{ readonly [key: string]: T }} map @param {string} key @returns {T} */
function held(map, key) {
  const v = map[key];
  if (v === undefined) assert.fail(`nothing held under ${key}`);
  return v;
}

test("R1 the corpus: every document holds one capture and the text source extraction projected for it", () => {
  const w = corpus();
  const cap = w.k.earned(SUBJECT, [...DOCS, NEVER_READ]).earned.capture;
  assert.deepEqual([...DOCS, NEVER_READ].map((id) => { const e = cap[id]; return e && ("captures" in e ? e.captures : undefined); }), [1, 1, 1, 1, 1],
    "every document of the corpus is present with its one capture: no assertion below runs over an empty corpus");
  const rows = w.extraction.transcribedDocuments({ limit: 100, viewer: "admin" }).documents;
  assert.deepEqual(rows.map((r) => [r.bundle_id, r.transcribed, r.derivation_cap]).sort(),
    [[OCR_A, true, "A"], [OCR_C, true, "C"], [UNMEAS, true, null]].sort(),
    "three text sources for four read documents: a reading with no chain has no row, as a never-read capture has none");
});

test("R1 R3 a document OCR'd at C: the ceiling is C, bounded by fidelity, its why naming both letters and the ceiling above", () => {
  const w = corpus();
  const c = w.k.earned(SUBJECT, [OCR_C]).earned.capture[OCR_C];
  if (c === undefined || !("bounded_by" in c)) assert.fail("OCR_C's entry is bounded");
  assert.deepEqual([c.mode, c.grade, c.bounded_by], ["ceiling", "C", "CAPTURE_BOUNDED_BY_FIDELITY"]);
  assert.match(c.why, new RegExp(`would be worth ${EARNED_CAPTURE_CEILING}`), "the byte grade it would have been");
  assert.match(c.why, /derivation is measured at C/, "the fidelity that bound it");
  assert.match(c.why, /weakest link of byte provenance and transcription fidelity/, "the doctrine, not only the number");
  assert.match(c.ceiling, new RegExp(`Grade ${BASIS_GRADES[BASIS_GRADES.indexOf(EARNED_CAPTURE_CEILING) - 1]} is not reachable`),
    "the ceiling above the byte grade is still stated");
  /* the read at the interface (op=earnedbasis) answers the same entry */
  w.inquiry("INQ-2026-8800-read", { subject: SUBJECT, legs: [{ target: OCR_C }] });
  const eb = w.k.earnedBasis({ id: "INQ-2026-8800-read", viewer: "admin" });
  assert.equal(eb.ok, true);
  assert.deepEqual(eb.earned.capture[OCR_C], c);
});

test("R1 the weakest link both ways: a fidelity measured stronger than the bytes never raises the letter, and gains no bound code", () => {
  const w = corpus();
  const cap = w.k.earned(SUBJECT, [OCR_A, OCR_C]).earned.capture;
  assert.equal(held(cap, OCR_A).grade, EARNED_CAPTURE_CEILING, "measured at A, bounded by the bytes");
  assert.equal(Object.hasOwn(held(cap, OCR_A), "bounded_by"), false, "fidelity did not bind, so no code says it did");
  assert.deepEqual([held(cap, OCR_A).grade, held(cap, OCR_C).grade], [EARNED_CAPTURE_CEILING, "C"],
    "bytes-weaker gives the byte grade, fidelity-weaker gives the fidelity, from one rule");
});

test("R1 every transcription unmeasured: present with a null grade, undetermined, the empty level named, the capture counted", () => {
  const w = corpus();
  const e = w.k.earned(SUBJECT, [UNMEAS]).earned;
  assert.equal(Object.hasOwn(e.capture, UNMEAS), true, "present: an absent entry would say the record holds no bytes");
  const u = e.capture[UNMEAS];
  if (u === undefined || !("empty_level" in u)) assert.fail("UNMEAS's entry names its empty level");
  assert.deepEqual([u.mode, u.grade, u.determined, u.captures], ["ceiling", null, false, 1]);
  assert.equal(u.undetermined_because, "CAPTURE_FIDELITY_UNMEASURED");
  assert.match(u.empty_level, /transcription fidelity/);
  assert.match(u.empty_level, /measured fidelity/);
  assert.doesNotMatch(u.why, /holds no/, "never worded as bytes not held");
});

test("R1 several captures: one measured transcription determines the ceiling; the strongest capture bounds the document", () => {
  const w = corpus();
  /* one capture unmeasured, one OCR'd at C: not every transcription is unmeasured, so the ceiling is C */
  w.doc(MIXED_UNMEAS, ["m1", "m2"], { chain: (i) => (i === 0 ? unmeasuredChain() : ocrChain("C")) });
  /* one capture OCR'd at C, one publisher-typed: the strongest capture supports the byte grade */
  w.doc(MIXED, ["x1", "x2"], { chain: (i) => (i === 0 ? ocrChain("C") : null) });
  const cap = w.k.earned(SUBJECT, [MIXED_UNMEAS, MIXED]).earned.capture;
  const mu = cap[MIXED_UNMEAS], mx = cap[MIXED];
  if (mu === undefined || !("bounded_by" in mu)) assert.fail("MIXED_UNMEAS's entry is bounded");
  if (mx === undefined || !("captures" in mx)) assert.fail("MIXED's entry counts its captures");
  assert.deepEqual([mu.grade, mu.captures, mu.bounded_by],
    ["C", 2, "CAPTURE_BOUNDED_BY_FIDELITY"]);
  assert.deepEqual([mx.grade, mx.captures], [EARNED_CAPTURE_CEILING, 2]);
});

test("R1 over-strictness: publisher-typed text and a capture never read earn the byte ceiling, gaining no key from the bound", () => {
  const w = corpus();
  w.doc(PLAIN_UNROUTED, ["publisher-typed, no route"], { via: null, chain: null });
  const cap = w.k.earned(SUBJECT, [PLAIN, NEVER_READ, PLAIN_UNROUTED]).earned.capture;
  const plain = cap[PLAIN], never = cap[NEVER_READ], unrouted = cap[PLAIN_UNROUTED];
  if (plain === undefined || !("captures" in plain)) assert.fail("PLAIN's entry counts its captures");
  if (never === undefined || !("captures" in never)) assert.fail("NEVER_READ's entry counts its captures");
  if (unrouted === undefined || !("stated_as" in unrouted) || !("route_basis" in unrouted)) assert.fail("PLAIN_UNROUTED's entry is stated as authored");
  assert.deepEqual([plain.mode, plain.grade, plain.captures], ["ceiling", EARNED_CAPTURE_CEILING, 1]);
  assert.deepEqual(Object.keys(plain), ["mode", "grade", "captures", "why", "ceiling"], "no code, no empty level");
  assert.deepEqual([never.grade, never.captures], [EARNED_CAPTURE_CEILING, 1],
    "no chain is not an unmeasured chain");
  assert.deepEqual(Object.keys(never), Object.keys(plain));
  /* with no route recorded, only provenance R26's authored statement joins the keys (the old suite's own fixture) */
  assert.deepEqual(Object.keys(unrouted),
    ["mode", "grade", "captures", "why", "ceiling", "stated_as", "route_basis"]);
  assert.deepEqual([unrouted.stated_as, unrouted.route_basis],
    ["authored", ["CAPTURE_ROUTE_UNRECORDED"]]);
});

test("R1 the census's equivalence: extraction's published `transcribed` and `derivation_cap` recompute the registry's letter for every document", () => {
  const w = corpus();
  const byId = Object.fromEntries(w.extraction.transcribedDocuments({ limit: 100, viewer: "admin" }).documents
    .map(/** @returns {[string, Fields]} */ (d) => [String(d.bundle_id), d]));
  const G = BASIS_GRADES;
  /** @param {Fields | undefined} row @returns {unknown} */
  const rule = (row) => (!row || !row.transcribed ? EARNED_CAPTURE_CEILING : row.derivation_cap == null ? null
    : G.indexOf(EARNED_CAPTURE_CEILING) >= (typeof row.derivation_cap === "string" ? G.indexOf(row.derivation_cap) : -1)
      ? EARNED_CAPTURE_CEILING : row.derivation_cap);
  const cap = w.k.earned(SUBJECT, [...DOCS, NEVER_READ]).earned.capture;
  const disagree = [...DOCS, NEVER_READ].map((id) => { const e = cap[id]; return [id, rule(byId[id]), e ? e.grade : "ABSENT"]; })
    .filter(([, a, b]) => a !== b);
  assert.deepEqual(disagree, []);
});

test("R2 legCapped reads a leg against the fidelity-bound entry: capped to C with its why, and undetermined with the reason", () => {
  const w = corpus();
  const cap = w.k.earned(SUBJECT, [OCR_C, UNMEAS]).earned.capture;
  const capped = legCapped(EARNED_CAPTURE_CEILING, cap[OCR_C], OCR_C);
  if (capped === null) assert.fail("OCR_C caps the ceiling's letter");
  assert.equal(capped.grade, "C");
  assert.match(capped.why, /no more than C/); assert.match(capped.why, /derivation is measured at C/);
  assert.equal(legCapped("C", cap[OCR_C], OCR_C), null);
  assert.deepEqual(legCapped("D", cap[UNMEAS], UNMEAS), { grade: null, why: held(cap, UNMEAS).why });
});

test("R3 earnedBasis: an inquiry's legs on the corpus read the bound entries it answers, and a hidden viewer reads nothing", () => {
  const w = corpus(); w.member("alice");
  w.inquiry("INQ-2026-8899-q", { subject: SUBJECT, legs: [{ target: OCR_C, grade: "C", grade_axis: "capture",
    grade_source: "capture" }, { target: UNMEAS }] });
  const eb = w.k.earnedBasis({ id: "INQ-2026-8899-q", viewer: V("alice") });
  assert.equal(eb.ok, true, JSON.stringify(eb).slice(0, 300));
  assert.deepEqual(eb.asked, [OCR_C, UNMEAS]);
  const ocr = held(eb.earned.capture, OCR_C), unmeas = held(eb.earned.capture, UNMEAS);
  assert.equal("bounded_by" in ocr ? ocr.bounded_by : undefined, "CAPTURE_BOUNDED_BY_FIDELITY");
  assert.equal("undetermined_because" in unmeas ? unmeas.undetermined_because : undefined, "CAPTURE_FIDELITY_UNMEASURED");
  const hidden = w.k.earnedBasis({ id: "INQ-2026-8899-q", viewer: null });
  assert.equal("reason" in hidden ? hidden.reason : undefined, "NO_SUCH_BUNDLE");
});
