/* extraction: the pure rules (R41–R43 in `extractrun.mjs`; R38 in `drift.mjs`) and the drift reads (R39, R40) at the
   module's interface, with the invariants they carry (R44, R48, R50). `readingprov.mjs`' rules are `reading-pipeline`'s
   since N513 (its R18, R19), and their cases moved with them. Each test names the requirement ids it checks in its title. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, bundle, calibration } from "./fixture.mjs";
import { driftObligations } from "../../../src/extraction/drift.mjs";
import { EXTRACT_RUN_MODE, EXTRACT_FUNCTIONS, checkExtractFunction, checkExtractVersion, proposedReadingGrade, checkProposedRef,
         proposalChain, mintRatio, quoteFigures } from "../../../src/extractrun.mjs";
import { layerChain } from "../../../src/textchain.mjs";
/** @import { ProposedRef, CaptureText } from "../../../src/extractrun.mjs" */
/** @import { CalibrationStore } from "../../../src/calibration/index.mjs" */

/** A refusal's `reason`, read as the plain member read reads it. @param {object} x */
const reasonOf = (x) => ("reason" in x ? x.reason : undefined);

/** @param {string} id @param {string} cap @param {string} [at] */
const cal = (id, cap, at = "2026-09-01") => ({ calibration_id: id, engine: "tess", version: "5", at, cap, probe_id: "p", probe_inputs: ["x"], scores: [1], measured_by: "m" });

test("R38 R44: driftObligations names exactly the transcriptions bound to a calibration a worse one superseded, with both caps, the reeval flag and regraded false, sorted; nothing bound to a better, unsuperseded or absent calibration", () => {
  const worse = { superseded: cal("CAL-1", "B"), current: cal("CAL-2", "C", "2026-09-20"), verdict: "worse" };
  const better = { superseded: cal("CAL-3", "C"), current: cal("CAL-4", "B"), verdict: "better" };
  const bound = [{ id: "z", calibration_id: "CAL-1" }, { id: "a", calibration_id: "CAL-1" }, { id: "b", calibration_id: "CAL-3" },
                 { id: "c", calibration_id: "CAL-9" }, { id: "d", calibration_id: null }];
  const out = driftObligations([worse, better], bound);
  assert.deepEqual(out.map((o) => o.id), ["a", "z"]);
  const first = out[0];
  assert.ok(first);
  assert.deepEqual([first.cap_when_graded, first.cap_now_measured, first.regraded], ["B", "C", false]);
  assert.deepEqual(first.reeval, { flag: true, since: "2026-09-20", source: "calibration" });
  assert.match(first.why, /NOTHING HAS BEEN RE-GRADED/);
});

test("R39 R48 R44: calibrationDrift derives on read over calibration's worse supersessions and the text-source rows naming a calibration, stores nothing, withholds hidden bundles, reads at most 5,000 rows with truncated, and answers regraded 0", async () => {
  const c = calibration({ worse: [{ superseded: cal("CAL-1", "B"), current: cal("CAL-2", "C"), verdict: "worse" }] });
  const w = fresh({ cal: c });
  bundle(w.s, "B-1"); bundle(w.s, "PROJ-1", { type: "project" });
  const chain = [{ step: "pixels", cap: "B", measured_by: "m", calibration: "CAL-1" },
                 { step: "ocr", engine: "tess", version: "5", cap: "B", measured_by: "m", calibration: "CAL-1" }];
  /** @type {[string, string][]} */
  const held = [["B-1", "1".repeat(64)], ["PROJ-1", "2".repeat(64)]];
  for (const [b, s] of held)
    w.x.writeReading({ bundleId: b, captureSha: s, reading: { entities: [], at: "a", text_source: chain } });
  const [tables] = w.rows(`SELECT count(*) n FROM sqlite_master`);
  assert.ok(tables);
  const tablesBefore = tables.n;
  const seen = w.x.calibrationDrift({ viewer: "member:outsider" });
  assert.deepEqual([seen.count, seen.obligations[0]?.bundle_id, seen.regraded, seen.limit, seen.truncated], [1, "B-1", 0, 5000, false]);
  assert.equal(w.x.calibrationDrift({ viewer: "class:admin" }).count, 2);
  assert.equal(w.x.calibrationDrift({ engine: "other", viewer: "class:admin" }).count, 0);
  const [tablesAfter] = w.rows(`SELECT count(*) n FROM sqlite_master`);
  assert.ok(tablesAfter);
  assert.equal(tablesAfter.n, tablesBefore, "nothing stored");
  const none = fresh({ cal: calibration() }).x.calibrationDrift({ viewer: "class:admin" });
  assert.deepEqual([none.count, none.regraded], [0, 0]);
});

test("R40: registered with calibration.onCalibration, the listener returns R39's obligations for the superseded calibration alone, unfiltered by viewer, with truncated; otherwise empty; it writes nothing, so the echo equals op=calibrationdrift's rows", async () => {
  const c = calibration({ worse: [{ superseded: cal("CAL-1", "B"), current: cal("CAL-2", "C"), verdict: "worse" },
                                  { superseded: cal("CAL-5", "B"), current: cal("CAL-6", "C"), verdict: "worse" }] });
  const w = fresh({ cal: c });
  assert.deepEqual(c.listeners.map((l) => l.module), ["extraction"]);
  bundle(w.s, "PROJ-1", { type: "project" });
  /** @type {[string, string][]} */
  const bound = [["1".repeat(64), "CAL-1"], ["2".repeat(64), "CAL-5"]];
  for (const [s, id] of bound)
    w.x.writeReading({ bundleId: "PROJ-1", captureSha: s, reading: { entities: [], at: "a",
      text_source: [{ step: "pixels", cap: "B", measured_by: "m", calibration: id }, { step: "ocr", engine: "tess", version: "5", cap: "B", measured_by: "m", calibration: id }] } });
  const [echo] = c.fire({ calibration_id: "CAL-2", engine: "tess", version: "5", supersedes: "CAL-1", drift: { verdict: "worse", raises_obligation: true, regrades: false } });
  assert.deepEqual(echo.obligations.map((o) => o.capture_sha), ["1".repeat(64)], "the superseded calibration alone, a hidden project's row included");
  assert.equal(echo.truncated, false);
  const drift = w.x.calibrationDrift({ viewer: "class:admin" }).obligations.filter((o) => o.superseded_calibration === "CAL-1");
  assert.deepEqual(echo.obligations, drift);
  const [same] = c.fire({ supersedes: "CAL-1", drift: { verdict: "same", raises_obligation: false } });
  assert.deepEqual(same, { obligations: [], truncated: false });
});

test("R40 R39: with calibration itself, op=calibrate's echo of a worse measurement is exactly op=calibrationdrift's rows for the superseded calibration, and nothing is re-graded", async () => {
  const w = fresh({ cal: "module" });
  bundle(w.s, "B-1");
  const probe = (/** @type {object} */ over) => ({ engine: "tess", version: "5", at: "2026-09-01T00:00:00Z", cap: "B", probe_id: "P-1",
                             probe_inputs: { corpus: "c" }, scores: { cer: 0.02 }, ...over });
  const calStore = /** @type {CalibrationStore} */ (w.cal); // `cal: "module"` hands calibration's own instance, which FreshStore states as `object`
  const first = calStore.calibrationRecord(probe(), { principal: "member:m1" });
  assert.equal(first.ok, true);
  assert.ok(first.ok);
  assert.deepEqual(first.obligations, []);
  const id = first.calibration_id;
  w.x.writeReading({ bundleId: "B-1", captureSha: "1".repeat(64), reading: { entities: [], at: "a",
    text_source: [{ step: "pixels", cap: "B", measured_by: "m", calibration: id }, { step: "ocr", engine: "tess", version: "5", cap: "B", measured_by: "m", calibration: id }] } });
  const worse = calStore.calibrationRecord(probe({ at: "2026-09-10T00:00:00Z", cap: "C" }), { principal: "member:m1" });
  assert.ok(worse.ok);
  assert.equal(worse.drift.raises_obligation, true);
  assert.equal(worse.obligations_raised, 1);
  assert.deepEqual(worse.obligations, w.x.calibrationDrift({ viewer: "class:admin" }).obligations);
  assert.equal(worse.regraded, 0);
  assert.equal(worse.obligations_truncated, false, "R40's truncated reaches op=calibrate's answer (K137)");
  const better = calStore.calibrationRecord(probe({ at: "2026-09-20T00:00:00Z", cap: "A" }), { principal: "member:m1" });
  assert.ok(better.ok);
  assert.deepEqual(better.obligations, []);
});

test("R41: the EXTRACT role's vocabulary: its run mode, the functions something emits, and the refusals of an unknown function and a missing version", () => {
  assert.equal(EXTRACT_RUN_MODE, "extract");
  assert.deepEqual(Object.keys(EXTRACT_FUNCTIONS), ["propose-reading"]);
  assert.equal(checkExtractFunction(undefined)?.reason, "NO_FUNCTION");
  assert.equal(checkExtractFunction("invent")?.reason, "UNKNOWN_FUNCTION");
  assert.equal(checkExtractFunction("propose-reading"), null);
  assert.equal(checkExtractVersion("")?.reason, "NO_FUNCTION_VERSION");
  assert.equal(checkExtractVersion("1"), null);
});

test("R42 R44: a proposed reading's grade is computed, never taken: kind and key B, a label alone C, nothing null, the sentence from the letter; the refusals of a malformed, graded, unreferenced, empty or unplaceable proposal, and nothing ever earns above B", () => {
  const b = proposedReadingGrade({ refKind: "meeting", refKey: "1" });
  assert.equal(b.grade, "B");
  assert.match(b.why, /^earned B/);
  /** @type {[ProposedRef, string | null, RegExp][]} */
  const earned = [[{ label: "Council" }, "C", /^earned C/], [{}, null, /^earned nothing/]];
  for (const [e, g, w] of earned)
    { const x = proposedReadingGrade(e); assert.equal(x.grade, g); assert.match(x.why, w); }
  const r = (/** @type {ProposedRef | null} */ e) => { const x = checkProposedRef(e); return x && x.reason; };
  assert.equal(r(null), "PROPOSAL_SHAPE");
  assert.equal(r({ ref: "m:1", refKind: "m", refKey: "1", grade: "A" }), "GRADE_OFFERED");
  assert.equal(r({ refKind: "m", refKey: "1" }), "PROPOSAL_NO_REF");
  assert.equal(r({ ref: "x:" }), "PROPOSAL_NAMES_NOTHING");
  assert.equal(r({ ref: "m:1", refKind: "m", refKey: "1", source: { kind: "pdf-page" } }), "PROPOSAL_POSITION");
  assert.equal(r({ ref: "m:1", refKind: "m", refKey: "1" }), null);
  /* PROPOSAL_ABOVE_CEILING: no proposal earns stronger than B, whatever it carries */
  for (const e of [{ refKind: "a", refKey: "b", label: "c", kind: "x", key: "y", ref: "a:b" }, { refKind: "a", refKey: "b", source_assigned: true }])
    assert.ok(["B", "C", null].includes(proposedReadingGrade(e).grade));
});

test("R42 R44 (T41, D4): a verified quote, byte for byte the capture's text at its place, earns the capture's own ceiling whatever it is, with every number and date named; negative controls: a quote altered by one byte, in case, whitespace or Unicode form, without a place, without the record's text, or naming nothing keeps the old rule", () => {
  const text = "Item 7. The Council approved $1,250,000.50 on March 3, 2025 by a vote of 5-2. R\u00e9sum\u00e9 filed.";
  const place = { kind: "pdf-page", ref: "agenda", page: 0 };
  const quote = "approved $1,250,000.50 on March 3, 2025 by a vote of 5-2";
  /** @type {ProposedRef} */
  const byKey = { ref: "item:7", refKind: "item", refKey: "7", quote, source: place };
  /** @type {ProposedRef} */
  const byName = { ref: "Council", label: "Council", quote, source: place };
  const figures = [{ kind: "number", text: "$1,250,000.50", at: 9 }, { kind: "date", text: "March 3, 2025", at: 26 },
                   { kind: "number", text: "5-2", at: 53 }];
  /* the capture's own ceiling, every letter, from a key and from a name alone: never the B cap, never the name's C */
  for (const ceiling of ["A", "B", "C", "D"])
    for (const e of [byKey, byName]) {
      const g = proposedReadingGrade(e, { text, ceiling });
      assert.deepEqual([g.grade, g.verified_quote, g.check], [ceiling, true, figures], `${e.ref} at ${ceiling}`);
      assert.match(g.why, new RegExp(`^earned ${ceiling}: .*capture's own ceiling .*3 number\\(s\\) and date\\(s\\) are named`));
      assert.equal(checkProposedRef(e, { text, ceiling }), null, "a verified quote is not refused PROPOSAL_ABOVE_CEILING");
    }
  /* an undetermined ceiling stays undetermined, stated, and is not refused as naming nothing */
  const und = proposedReadingGrade(byKey, { text, ceiling: null });
  assert.deepEqual([und.grade, und.verified_quote, und.check], [null, true, figures]);
  assert.match(und.why, /^earned undetermined: /);
  assert.equal(checkProposedRef(byKey, { text, ceiling: null }), null);
  /* a figure-free verified quote names nothing to check */
  const plain = proposedReadingGrade({ ...byKey, quote: "Item" }, { text, ceiling: "A" });
  assert.deepEqual([plain.grade, plain.check], ["A", []]);
  assert.match(plain.why, /holds no number or date$/);
  /* NEGATIVE CONTROLS: each keeps exactly the old rule (B for a key, C for a name), unverified, nothing named */
  /** @param {ProposedRef} e @param {CaptureText | null} [capture] */
  const old = (e, capture) => { const g = proposedReadingGrade(e, capture); return [g.grade, g.verified_quote, g.check]; };
  const nfd = "Re\u0301sume\u0301 filed";
  /** @type {[string, ProposedRef, CaptureText | null | undefined][]} */
  const controls = [
    ["one byte changed", { ...byKey, quote: quote.replace("5-2", "5-3") }, { text, ceiling: "A" }],
    ["case folded", { ...byKey, quote: quote.replace("March", "march") }, { text, ceiling: "A" }],
    ["whitespace changed", { ...byKey, quote: quote.replace(" by ", "  by ") }, { text, ceiling: "A" }],
    ["Unicode form changed (NFD of NFC text)", { ...byKey, quote: nfd }, { text, ceiling: "A" }],
    ["a lone surrogate", { ...byKey, quote: "\ud800" }, { text: text + "\ud800", ceiling: "A" }],
    ["no place", { ...byKey, source: undefined }, { text, ceiling: "A" }],
    ["an empty quote", { ...byKey, quote: "" }, { text, ceiling: "A" }],
    ["no record text", byKey, null],
    ["the text not a string", byKey, { text: null, ceiling: "A" }],
    ["a ceiling that is no grade", byKey, { text, ceiling: "Z" }],
    ["the proposal hands in its own text and ceiling", /** @type {ProposedRef} */ ({ ...byKey, text, ceiling: "A", capture: { text, ceiling: "A" } }), undefined],
  ];
  for (const [why, e, capture] of controls) assert.deepEqual(old(e, capture), ["B", false, []], why);
  assert.deepEqual(old({ ...byName, quote: quote.toUpperCase() }, { text, ceiling: "A" }), ["C", false, []], "a name, quote not exact");
  assert.equal(proposedReadingGrade({ ...byKey, quote: nfd.normalize("NFC") }, { text, ceiling: "A" }).grade, "A", "the control's NFC twin verifies");
  /* a verified quote does not rescue a proposal that names nothing, an offered grade or an unreadable place */
  /** @type {ProposedRef} */
  const nothing = { ref: "x:", quote, source: place };
  assert.equal(proposedReadingGrade(nothing, { text, ceiling: "A" }).grade, null);
  assert.equal(checkProposedRef(nothing, { text, ceiling: "A" })?.reason, "PROPOSAL_NAMES_NOTHING");
  assert.equal(checkProposedRef({ ...byKey, grade: "A" }, { text, ceiling: "A" })?.reason, "GRADE_OFFERED");
  assert.equal(checkProposedRef({ ...byKey, source: { kind: "pdf-page" } }, { text, ceiling: "A" })?.reason, "PROPOSAL_POSITION");
});

test("R42 (T41, D4): quoteFigures names every date and every number in a quote, in order, a number inside a date not named twice, and leaves no digit unnamed", () => {
  assert.deepEqual(quoteFigures("On 2025-04-01, 4/1/2025, 1 April 2025, Apr. 1st and June 2025: 12% of 3,400.75, the 21st, \u20ac9 and seventy-five."), [
    { kind: "date", text: "2025-04-01", at: 3 }, { kind: "date", text: "4/1/2025", at: 15 }, { kind: "date", text: "1 April 2025", at: 25 },
    { kind: "date", text: "Apr. 1st", at: 39 }, { kind: "date", text: "June 2025", at: 52 }, { kind: "number", text: "12%", at: 63 },
    { kind: "number", text: "3,400.75", at: 70 }, { kind: "number", text: "21st", at: 84 }, { kind: "number", text: "\u20ac9", at: 90 },
    { kind: "number", text: "seventy-five", at: 97 }]);
  assert.deepEqual(quoteFigures("The Council met."), []);
  assert.deepEqual(quoteFigures("$0.5m, 3bn and v5.2"), [{ kind: "number", text: "$0.5m", at: 0 }, { kind: "number", text: "3bn", at: 7 },
                                                         { kind: "number", text: "5.2", at: 16 }]);
  for (const x of [undefined, null, 7, ""]) assert.deepEqual(quoteFigures(x), []);
  for (const q of ["Case No. 24-cv-0012 filed 03.04.25 at 9:30 for $0.5m", "x1y2 3rd 1,2,3 v5.2.1 2025-13-45", "page 12 of 40; 1/2"]) {
    /** @type {[number, number][]} */
    const spans = quoteFigures(q).map((f) => [f.at, f.at + f.text.length]);
    for (const f of quoteFigures(q)) assert.equal(q.slice(f.at, f.at + f.text.length), f.text);
    for (let i = 0; i < q.length; i++)
      if (/\d/.test(String(q[i]))) assert.ok(spans.some(([a, b]) => i >= a && i < b), `digit at ${i} of ${q} named`);
  }
});

test("R43 R44: proposalChain appends ai(fn, version) through appendStep, refusing no capture chain and a cap that is not a grade, an absent cap undetermined; mintRatio null when nothing minted, else cited over minted", () => {
  const base = layerChain({ tier: 1, container: "pdf", cap: null, measured_by: "u" });
  const ok = proposalChain(base, { fn: "propose-reading", version: "1" });
  assert.equal(ok.ok, true);
  const last = ok.chain[ok.chain.length - 1];
  assert.ok(last);
  assert.equal(last.step, "ai");
  assert.equal(last.cap, null);
  assert.equal(reasonOf(proposalChain(null, { fn: "propose-reading", version: "1" })), "NO_CAPTURE_CHAIN");
  assert.equal(reasonOf(proposalChain(base, { fn: "propose-reading", version: "1", cap: "Z" })), "CAP_NOT_A_GRADE");
  assert.equal(reasonOf(proposalChain(base, { fn: "x", version: "1" })), "UNKNOWN_FUNCTION");
  const strong = proposalChain(layerChain({ tier: 1, container: "pdf", cap: "C", measured_by: "m" }), { fn: "propose-reading", version: "1", cap: "A" });
  assert.equal(strong.ok, false, "appendStep's refusal returned: a step may not claim more than the chain it extends");
  assert.equal(mintRatio({ minted: 0, cited: 0 }).ratio, null);
  assert.deepEqual([mintRatio({ minted: 4, cited: 1 }).ratio, mintRatio({ minted: 4, cited: 1 }).uncited], [0.25, 3]);
});

test("R50: nothing this module says in its drift obligations, reads or refusals names a place", async () => {
  const c = calibration({ worse: [{ superseded: cal("CAL-1", "B"), current: cal("CAL-2", "C"), verdict: "worse" }] });
  const w = fresh({ cal: c });
  bundle(w.s, "B-1");
  w.x.writeReading({ bundleId: "B-1", captureSha: "1".repeat(64), reading: { entities: [], at: "a",
    text_source: [{ step: "pixels", cap: "B", measured_by: "m", calibration: "CAL-1" }, { step: "ocr", engine: "tess", version: "5", cap: "B", measured_by: "m", calibration: "CAL-1" }] } });
  const said = JSON.stringify([w.x.calibrationDrift({ viewer: "class:admin" }), w.x.readingFor("1".repeat(64)),
                               await w.x.pdfStructure({ ocr: "x", sha: "1".repeat(64) }), w.x.unitsOf("1".repeat(64))]);
  assert.doesNotMatch(said, /oakland|alameda|legistar/i);
});
