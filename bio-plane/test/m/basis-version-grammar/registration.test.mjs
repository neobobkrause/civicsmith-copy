/* basis-version-grammar R6 at the module's interface: the version grammar registered through record-core's grammar seam
   (its R67) into record-grammar R28's C-2.8 slot after inquiry-grammar's, run at the sub-slot inquiry-grammar R6 offers.
   The corpus and its golden findings are inquiry-grammar's (`test/m/inquiry-grammar/corpus.mjs`, `golden.json`), recorded
   from the check catalogue's `checkBundle` before either module moved its grammar: for every bundle the whole finding
   list, and the version findings the catalogue's `checkInquiryBasis` added by calling `basisVersionFindings`. A fresh
   record per test. Copied from `basis-versions`' `registration.test.mjs`; the factory's test stays there. */
import test from "node:test";
import assert from "node:assert/strict";
import { recordOf } from "../../../src/record-core/index.mjs";
import { registerBasisVersionGrammar, BASIS_VERSION_GRAMMAR, basisVersionFindings } from "../../../src/basis-version-grammar/index.mjs";
import { registerInquiryGrammar } from "../../../src/inquiry-grammar/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { BUNDLE_CASES, REGISTRY_VARIANTS, bundleFiles } from "../inquiry-grammar/corpus.mjs";
import { GOLDEN, judge } from "../inquiry-grammar/fixture.mjs";
import { withFields } from "./helper.mjs";
/** @import { Finding, FrontMap } from '../../../src/record-grammar/frontmatter.mjs' */
/** @import { RecordCore } from '../../../src/record-core/index.mjs' */
/** @import { GoldenFinding, GoldenBundle } from '../inquiry-grammar/fixture.mjs' */

/** A finding as the golden compares it: its plain members, written to JSON and read back.
 *  @typedef {{check: string, severity: string, message: string, repairable?: boolean, repairs?: string[], code?: string}} Bare */

const VARIANTS = Object.keys(REGISTRY_VARIANTS);
const fresh = () => recordOf({});
/** @param {RecordCore} record */
const slots = (record) => record.grammars().map((g) => [g.module, [...g.ids]]);

test("R6: one registration, `basis-versions` by default, claiming the C-2.8 slot whole after inquiry-grammar's, answered {ok: true}; reaching it again registers nothing more; a record with no seam is left alone", () => {
  assert.deepEqual([...BASIS_VERSION_GRAMMAR.ids], ["C-2.8"]);
  assert.ok(Object.isFrozen(BASIS_VERSION_GRAMMAR) && Object.isFrozen(BASIS_VERSION_GRAMMAR.ids));
  const record = fresh();
  assert.deepEqual(registerBasisVersionGrammar(record), { ok: true, module: "basis-versions", ids: ["C-2.8"] });
  assert.equal(registerBasisVersionGrammar(record), null, "a second start registers nothing");
  assert.deepEqual(slots(record), [["inquiry-grammar", ["C-6.1"]], ["inquiry-grammar", ["C-15.1"]], ["inquiry-grammar", ["C-2.8"]]],
    "inquiry-grammar registered first, so the C-2.8 slot is its, with this module's grammar a later claimant");
  assert.equal(registerBasisVersionGrammar({}), null);
  assert.equal(registerBasisVersionGrammar({ registerGrammar: "nope" }), null);
  assert.equal(registerBasisVersionGrammar(null), null);
  assert.equal(registerBasisVersionGrammar(undefined), null);
});

test("R6: the registrant is the `module` argument — new at T51-148 — and a refusal is a defect of the wiring that throws, naming the module, record-core's reason and the holder", () => {
  const other = fresh();
  assert.deepEqual(registerBasisVersionGrammar(other, "basis-version-grammar"), { ok: true, module: "basis-version-grammar", ids: ["C-2.8"] });
  assert.equal(registerBasisVersionGrammar(other, "basis-versions"), null, "once per record, whatever the name");
  const record = fresh();
  assert.equal(record.registerGrammar("basis-versions", { ids: ["C-25.1"], arm: () => {} }).ok, true);
  assert.throws(() => registerBasisVersionGrammar(record), /basis-versions: record-core refused the version grammar: GRAMMAR_DECLARED/);
  const second = fresh();
  assert.equal(second.registerGrammar("basis-version-grammar", { ids: ["C-25.1"], arm: () => {} }).ok, true);
  assert.throws(() => registerBasisVersionGrammar(second, "basis-version-grammar"),
    /^Error: basis-version-grammar: record-core refused the version grammar: GRAMMAR_DECLARED/);
  const before = fresh();
  registerInquiryGrammar(before);
  assert.deepEqual(registerBasisVersionGrammar(before), { ok: true, module: "basis-versions", ids: ["C-2.8"] },
    "inquiry-grammar's own registration first is idempotent");
});

/* The golden findings are the catalogue's, from before the partition finding was retired (R3, fix round 10, cause 30b;
   K5077: a supporting leg that names no ground is a necessary leg, and no finding). R6 compares check, severity, message,
   repairs and code, so that finding is left out of the golden; it is the one difference, and no finding carries `legs`. */
/** @param {GoldenFinding} f */
const retired = (f) => f.code === "VERSION_PARTITION_INCOMPLETE";
/* R12: a theme finding's sentence and repairs are connections' own words (its R73), so this golden pins the finding by its
   code and check only; the words are read by theme-label.test.mjs and connections' tests. R13: a sentence about a version
   leg is read by leg-label.test.mjs, so the golden's copy of it (the catalogue's `basis_version_legs[i]` spelling) is pinned
   by code and check only as well. */
/** @param {GoldenFinding} f @returns {GoldenFinding} */
const theme = (f) => f.code === "THEME_NOT_EVIDENCE" ? { ...f, message: "theme", repairs: undefined } : f;
/** @param {GoldenFinding} f @returns {GoldenFinding} */
const legWords = (f) => /basis_version_legs\[|^Leg \d+ of version /.test(f.message) ? { ...f, message: "version leg", repairs: undefined } : f;
/** @param {readonly GoldenFinding[]} list @returns {Bare[]} */
const golden = (list) => /** @type {Bare[]} decodes this test's own findings, written to JSON just here */ (
  JSON.parse(JSON.stringify(list.filter((f) => !retired(f)).map(theme).map(legWords), /** @param {string} k @param {unknown} v */ (k, v) => (k === "legs" ? undefined : v))));
/** @param {readonly Finding[]} list */
const legsOnlyOnPartition = (list) => list.every((f) => !("legs" in f) || f.legs === undefined);
/** The golden findings of bundle `id`, which the corpus records for every bundle. @param {string} id @returns {GoldenBundle} */
const bundleOf = (id) => {
  const b = GOLDEN.bundles[id];
  assert.ok(b, `${id}: the golden records it`);
  return b;
};

test("R6: for every bundle of the corpus under every registry variant, checkBundle given record.grammars() answers the catalogue's findings before the move, identical in content and in order; each version finding is the one the catalogue's call added", async () => {
  const record = fresh();
  registerBasisVersionGrammar(record);
  let versions = 0, bundles = 0, direct = 0;
  for (const id of Object.keys(BUNDLE_CASES)) {
    const want = golden(bundleOf(id).versions);
    const md = bundleFiles(id).get("bundle.md");
    const fm = parseFrontmatter(typeof md === "string" ? md : new TextDecoder().decode(md)).data;
    for (const v of VARIANTS) {
      const got = await judge(id, v, record.grammars());
      assert.deepEqual(golden(got), golden(bundleOf(id)[v] ?? []), `${id} (${v})`);
      for (const x of want) assert.ok(golden(got).some((y) => JSON.stringify(y) === JSON.stringify(x)), `${id}: ${x.message}`);
      assert.ok(legsOnlyOnPartition(got), `${id}: legs only on the partition finding`);
      bundles++;
    }
    if (fm && /^(inquiry|problem|focus)$/.test(String(fm.object_type))) {
      /** @type {Finding[]} */
      const own = []; basisVersionFindings(fm, own);
      assert.deepEqual(golden(own), want, `${id}: basisVersionFindings alone`);
      direct++;
    }
    versions += want.length;
  }
  assert.ok(versions > 0 && bundles > 0 && direct > 0, "the corpus carries version findings, so their place is tested");
  /* negative control: with inquiry-grammar alone, a bundle carrying a version block loses its version findings */
  const alone = fresh();
  registerInquiryGrammar(alone);
  const id = String(Object.keys(BUNDLE_CASES).find((x) => bundleOf(x).versions.length > 0));
  assert.notDeepEqual(await judge(id, "both", alone.grammars()), bundleOf(id).both, `${id} without R6`);
});

test("R6: the version findings run at the sub-slot — after the entry, division and subject-entity findings, before the grounds and leg findings — and for any other type add nothing", () => {
  /** @type {Finding[]} */
  const findings = [];
  /** @type {FrontMap} */
  const fm = { object_type: "inquiry", basis_versions: [{ name: "", relationship: "xor" }] };
  BASIS_VERSION_GRAMMAR.arm({ fm }, findings);
  /** @type {Finding[]} */
  const direct = []; basisVersionFindings(fm, direct);
  assert.deepEqual(findings, direct, "for an inquiry, exactly basisVersionFindings' findings");
  assert.ok(findings.length > 0);
  for (const t of ["information", "project", "action", undefined]) {
    /** @type {Finding[]} */
    const f = [];
    /* the type `t`, or none: an undefined type is the field left out */
    /** @type {FrontMap} */
    const typed = { ...fm };
    if (t === undefined) delete typed.object_type; else typed.object_type = t;
    BASIS_VERSION_GRAMMAR.arm({ fm: typed }, f);
    assert.deepEqual(f, [], `type ${t}: nothing`);
  }
  /** @type {Finding[]} */
  const legacy = []; BASIS_VERSION_GRAMMAR.arm({ fm: withFields(fm, { object_type: "problem" }) }, legacy);
  assert.deepEqual(legacy, direct, "a legacy spelling of an inquiry is an inquiry");
  /** @type {Finding[]} */
  const none = []; BASIS_VERSION_GRAMMAR.arm(undefined, none);
  assert.deepEqual(none, [], "no context adds nothing");
});
