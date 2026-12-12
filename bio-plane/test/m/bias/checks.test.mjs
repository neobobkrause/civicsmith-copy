/* bias R1–R7, R29, R31, R32: a bias set's own checks and the C-26 family, at the module's interface. */
import test from "node:test";
import assert from "node:assert/strict";
import { checkBiasSet, checkBiasImage, withBiasChecks, BIAS_CHECKS, BIAS_STATEMENT_KINDS, BIAS_VERDICT_WHOLESALE,
         BIAS_VERDICT_SPEAKER, BIAS_BAR_PHRASING, biasOf } from "../../../src/bias/index.mjs";
import { PROMOTION_ROW_CHECKS } from "../../../src/promotion/index.mjs";
import { idPattern } from "../../../src/record-grammar/index.mjs";
import { FM, S, biasMd, RESIDUE, world } from "./world.mjs";
/** @import { Inhaled, BiasRefusal } from "../../../src/bias/index.mjs" */
/** @import { TestFrontMatter } from "./world.mjs" */
/** @import { BiasGateIn } from "../../../src/bias/checks.mjs" */

/** The inhale's proposal, where it answered one; a refusal fails the test here.
 *  @param {Inhaled | BiasRefusal} r @returns {Inhaled} */
const proposal = (r) => {
  if (!r.ok) throw new Error(`expected the inhale's proposal, got ${JSON.stringify(r)}`);
  return r;
};

const ID = "BIAS-2026-0001-house-lens";
/** @param {TestFrontMatter} fm @param {string | null} [residue] */
const errs = (fm, residue = RESIDUE) =>
  checkBiasSet(fm, new Map([["bundle.md", biasMd(fm, residue)]])).filter((x) => x.severity === "error").map((x) => x.check);
/** @param {TestFrontMatter} [over] */
const clean = (over = {}) => {
  /** @type {TestFrontMatter} */
  const adopted = { current_state: "adopted", prior_state: "proposed" };
  return FM(ID, { ...adopted, ...over });
};

test("R1: only a bundle whose type normalises to bias is judged; any other answers no findings", () => {
  assert.deepEqual(errs(clean()), []);
  /** @type {TestFrontMatter} */
  const broken = { statements: [{ id: "", kind: "standard", subject: "the mayor", text: "everything from X is false" }] };
  /** @type {TestFrontMatter} */
  const information = { object_type: "information" };
  /** @type {TestFrontMatter} */
  const inquiry = { object_type: "inquiry" };
  assert.deepEqual(errs(clean({ ...information, ...broken })), []);
  assert.deepEqual(errs(clean({ ...inquiry, ...broken })), []);
  /** @type {Map<string, string>} */
  const none = new Map([]);
  assert.deepEqual(checkBiasSet(null, none), []);
  assert.ok(errs(clean(broken)).length > 0, "the same statements in a bias set are judged");
});

test("R2: C-26.1 — no statements[], a non-object entry, no id, a repeated id, a kind outside the three, neither text nor nullifies", () => {
  assert.deepEqual(errs(clean({ statements: undefined })), ["C-26.1"]);
  assert.ok(errs(clean({ statements: [S("s1"), "just a string"] })).includes("C-26.1"));
  assert.ok(errs(clean({ statements: [S("s1", { id: "" })] })).includes("C-26.1"));
  assert.ok(errs(clean({ statements: [S("s1"), S("s1")] })).includes("C-26.1"));
  for (const kind of ["standard", "bar", "", "Scrutiny"]) assert.ok(errs(clean({ statements: [S("s1", { kind })] })).includes("C-26.1"), kind);
  assert.ok(errs(clean({ statements: [S("s1", { text: "" })] })).includes("C-26.1"));
  /* negative controls: each of the three kinds passes, and a pure nullification (nullifies, no text) passes */
  for (const kind of BIAS_STATEMENT_KINDS)
    assert.deepEqual(errs(clean({ statements: [S("s1", { kind, citations: ["INFO-2026-0001-x"] })] })), [], kind);
  assert.deepEqual(errs(clean({ statements: [S("p1", { text: "", nullifies: "s1" })] })), []);
  assert.deepEqual(BIAS_STATEMENT_KINDS, ["scrutiny", "inference", "pattern"]);
});

test("R3: C-26.2 a subject that is not a registry key (an ENT- id as record-grammar's ID_TABLE reads it); C-26.3 no justification on every kind, a nullification included", () => {
  for (const subject of ["the city attorney", "ENT-26-7", "ent-2026-0007", "", undefined, "ENT-2026-999", "ENT-2026-0007x",
                         " ENT-2026-0007-slug", "REL-2026-0007", "ENT-202-0007", "ENT-2026-abcdefghijklmnop"])
    assert.ok(errs(clean({ statements: [S("s1", { subject })] })).includes("C-26.2"), String(subject));
  /* T33-38 (S0-9): an ENT- id as record-grammar's ID_TABLE states it, no four-digit ceiling */
  for (const subject of ["ENT-2031-9999", "ENT-2026-0007", "ENT-2026-10000", "ENT-2026-123456789", " ENT-2026-0007 "])
    assert.ok(!errs(clean({ statements: [S("s1", { subject })] })).includes("C-26.2"), subject);
  /* the module holds no copy of the pattern: its verdict is idPattern("ENT")'s on every subject tried */
  const ent = idPattern("ENT");
  if (!ent) throw new TypeError("Cannot read properties of null (reading 'test')");
  for (const subject of ["ENT-2026-0001", "ENT-2026-10000", "ENT-2026-999", "ENT-1-0001", "ENT-2026-", "ENT-2026-00001"])
    assert.equal(errs(clean({ statements: [S("s1", { subject })] })).includes("C-26.2"), !ent.test(subject), subject);
  for (const kind of BIAS_STATEMENT_KINDS)
    assert.ok(errs(clean({ statements: [S("s1", { kind, justification: " ", citations: ["x"] })] })).includes("C-26.3"), kind);
  assert.ok(errs(clean({ statements: [S("p1", { text: "", nullifies: "s1", justification: "" })] })).includes("C-26.3"));
});

test("R4: C-26.4 a pattern statement with no non-empty citation, in a set not at draft", () => {
  for (const state of ["proposed", "adopted", "retired"])
    assert.ok(errs(clean({ current_state: state, statements: [S("s1", { kind: "pattern", citations: [] })] })).includes("C-26.4"), state);
  assert.ok(errs(clean({ statements: [S("s1", { kind: "pattern", citations: ["", " "] })] })).includes("C-26.4"));
  assert.ok(!errs(clean({ current_state: "draft", prior_state: null, statements: [S("s1", { kind: "pattern" })] })).includes("C-26.4"));
  assert.ok(!errs(clean({ statements: [S("s1", { kind: "pattern", citations: ["INFO-2026-0001-a"] })] })).includes("C-26.4"));
  assert.ok(!errs(clean({ statements: [S("s1", { kind: "scrutiny", citations: [] })] })).includes("C-26.4"));
});

test("R5: C-26.5 a wholesale truth verdict or a speaker called a liar; strong scrutiny language without a verdict passes", () => {
  for (const text of ["Everything from the Tribune is false and should be ignored.",
                      "All reports from this office are fabricated.",
                      "The spokesman is a liar.", "The council members are never credible.",
                      "The agency always lies about its budget.", "That official never tells the truth."])
    assert.ok(errs(clean({ statements: [S("s1", { text })] })).includes("C-26.5"), text);
  /* over-strictness arms: an evidenced scrutiny statement about a source's reliability passes */
  for (const text of ["Claims from this office need independent corroboration before they bear load, because its record is poor.",
                      "Treat the agency's figures with heightened scrutiny: they have been revised twice this year.",
                      "This source's reliability on budget matters is weak and each claim needs a second record."])
    assert.ok(!errs(clean({ statements: [S("s1", { text })] })).includes("C-26.5"), text);
});

test("R6: C-26.6 a statement carrying required_strength or bar, or text setting a threshold; a sentence about sources with no count passes", () => {
  assert.ok(errs(clean({ statements: [S("s1", { required_strength: "B" })] })).includes("C-26.6"));
  assert.ok(errs(clean({ statements: [S("s1", { bar: "two sources" })] })).includes("C-26.6"));
  for (const text of ["Stories require more than one source before they run.", "At least two independent sources are needed.",
                      "A claim must reach grade B before we assert it.", "Every finding needs 3 or more sources."])
    assert.ok(errs(clean({ statements: [S("s1", { text })] })).includes("C-26.6"), text);
  for (const text of ["Weigh the source's track record, position and motive before relying on it.",
                      "Sources close to the matter deserve a second look at what they could know."])
    assert.ok(!errs(clean({ statements: [S("s1", { text })] })).includes("C-26.6"), text);
});

test("R7: C-26.7 an adopted set whose What This Does Not Enforce section is absent or empty", () => {
  assert.ok(errs(clean(), null).includes("C-26.7"));
  assert.ok(errs(clean(), "   ").includes("C-26.7"));
  assert.ok(!errs(clean(), RESIDUE).includes("C-26.7"));
  for (const state of ["draft", "proposed"]) assert.ok(!errs(clean({ current_state: state }), null).includes("C-26.7"), state);
});

test("R29: every C-26 row, C-26.1–C-26.19 and C-26.21, is here with its check, where and translation; C-26.12 is promotion's own row, joined by reference; C-26.20 is retired and its number not reused (N327); C-26.21 is BIAS_ADOPTION_NO_REASON, fired at biasAdopt (DEC-88)", () => {
  const rows = Object.entries(BIAS_CHECKS);
  const ids = rows.map(([, r]) => r.check).sort((a, b) => Number(a.split(".")[1]) - Number(b.split(".")[1]));
  assert.deepEqual(ids, [...Array.from({ length: 19 }, (_, i) => `C-26.${i + 1}`), "C-26.21"]);
  assert.equal(ids.includes("C-26.20"), false, "C-26.20's number is not reused");
  assert.deepEqual([BIAS_CHECKS.BIAS_ADOPTION_NO_REASON.check, BIAS_CHECKS.BIAS_ADOPTION_NO_REASON.where],
    ["C-26.21", "src/bias/index.mjs biasAdopt, reached from op=biasadopt"]);
  /* the row is the one biasAdopt answers (its behaviour: adopt-manifest.test.mjs, R11's C-26.21 test) */
  const w = world();
  const r = w.bias.biasAdopt({ bundleId: "BIAS-2026-0001-x", author: "admin" });
  assert.ok(r.ok === false && ["BIAS_ADOPTION_NOT_PROPOSED", "BIAS_ADOPTION_NO_REASON"].includes(r.reason));
  assert.equal("BIAS_ADOPTION_NOT_AN_ADMINISTRATOR" in BIAS_CHECKS, false, "C-26.20's code is gone with its row");
  for (const [code, r] of rows) {
    assert.ok(typeof r.where === "string" && r.where.length > 10, code);
    assert.ok(typeof r.translation === "string" && r.translation.length > 40, code);
  }
  assert.equal(new Set(rows.map(([, r]) => r.translation)).size, rows.length, "no translation is a copy of another's");
  assert.equal(BIAS_CHECKS.BIAS_ILLEGAL_TRANSITION, PROMOTION_ROW_CHECKS.BIAS_ILLEGAL_TRANSITION, "promotion's row, not a copy");
  assert.equal(BIAS_CHECKS.BIAS_ILLEGAL_TRANSITION.check, "C-26.12");
});

test("R29: C-26.1–C-26.7 run in the audit (record-core R59) and at the ratification gate (withBiasChecks), over the same image", async () => {
  const w = world();
  const md = biasMd(clean({ statements: [S("s1", { text: "The spokesman is a liar." })] }));
  const img = { "bundle.md": md };
  assert.deepEqual(checkBiasImage(img).map((x) => x.check), ["C-26.5"]);
  assert.deepEqual(checkBiasImage(new Map([["bundle.md", md]])).map((x) => x.check), ["C-26.5"]);
  assert.deepEqual(checkBiasImage({ "bundle.md": { blobSha: "x" } }), [], "a blob-held document is not read");
  /** @type {BiasGateIn} promotion's gate verdict, every member present */
  const gate = { gateVersion: "v", ok: true, findings: [], warnings: 0 };
  const g = withBiasChecks(img, gate);
  if (!g) throw new TypeError("Cannot read properties of null (reading 'ok')");
  assert.notEqual(g, gate, "a copy");
  assert.equal(g.ok, false);
  assert.deepEqual(g.findings?.map((x) => x.check), ["C-26.5"]);
  assert.deepEqual([g.gateVersion, g.warnings], ["v", 0], "the rest as given");
  assert.equal(withBiasChecks({ "bundle.md": biasMd(clean()) }, gate), gate, "a clean set leaves the gate's answer as it was");
  /* the store half's answer, any member absent: the bias error is joined all the same, nothing else is added */
  /** @type {BiasGateIn} */
  const bare = {};
  const b = withBiasChecks(img, bare);
  if (!b) throw new TypeError("Cannot read properties of null (reading 'ok')");
  assert.deepEqual(Object.keys(b).sort(), ["findings", "ok"]);
  assert.equal(b.ok, false);
  assert.deepEqual(b.findings?.map((x) => x.check), ["C-26.5"]);
  assert.equal(withBiasChecks(img, null), null, "no gate answers none");
  /* the audit: a bias set written by a replay (so not judged at the write) is found by the audit pass */
  const id = "BIAS-2026-0009-replayed";
  const r = w.promote(id, FM(id, { statements: [S("s1", { text: "The spokesman is a liar." })] }), { replay: true });
  assert.equal(r.ok, true);
  const audit = await w.record.auditPass({ limit: 10 });
  assert.equal(audit.tally["C-26.5"], 1);
  assert.equal(biasOf(w.ctx), w.bias);
});

test("R31: one predicate, one place — the three predicates the checks use are exported here, and the inhale uses the same", () => {
  const w = world();
  const verdict = "Everything from the Tribune is false and should be ignored.";
  const bar = "Stories require more than one source before they run.";
  assert.ok(BIAS_VERDICT_WHOLESALE.test(verdict) && BIAS_BAR_PHRASING.some((re) => re.test(bar)));
  assert.ok(BIAS_VERDICT_SPEAKER.some((re) => re.test("The spokesman is a liar.")));
  assert.ok(errs(clean({ statements: [S("s1", { text: verdict })] })).includes("C-26.5"));
  const inhaled = proposal(w.bias.biasInhale({ policy: `${verdict}\n\n${bar}` }));
  assert.equal(inhaled.residue[0]?.check, "C-26.5");
  assert.equal(inhaled.bars[0]?.text, bar);
});

test("R32: no place is named in this module's outward text", () => {
  const PLACE = /oakland|alameda|california|san francisco|berkeley/i;
  for (const [code, r] of Object.entries(BIAS_CHECKS)) assert.ok(!PLACE.test(r.translation), code);
  const w = world();
  const texts = [JSON.stringify(w.bias.biasInhale({ policy: "Verify every claim with direct knowledge." })),
                 JSON.stringify(w.bias.biasManifest({})), JSON.stringify(w.bias.biasDebt({ run: "x" })),
                 JSON.stringify(w.bias.biasAdopt({})), JSON.stringify(w.bias.biasDebtResolve({ run: "r", actor: "a" }))];
  for (const t of texts) assert.ok(!PLACE.test(t), t.slice(0, 80));
});
