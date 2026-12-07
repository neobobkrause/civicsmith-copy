/* basis-versions: the third `asserted_by` state at C-25.6 (R3) and at a promotion (R6), converted from
   `test/sufficiency-state.test.mjs` (PL-17 / DEC-65, corrected by PL-19).

   CARRIED: the old suite's section 7 over `basisVersionFindings` — C-25.6 (VERSION_GROUND_UNASSERTED, never C-25.15)
   refuses a machine's stamp and a blank asserter, accepts a named member, admits SUFFICIENCY_UNCLAIMED on a version of
   exactly one part and refuses it on a version of two (one finding per part), and still refuses a machine's stamp on a
   one-part version. Carried whole over the blank forms and the plane's own machine spellings the old corpus composed,
   and taken through a promotion (R6: BASIS_VERSION_REFUSED with each finding's code and translation, nothing written;
   the one-part licence lands).

   CARRIED SINCE T19 layer 6, when the sufficiency claim moved here from the catalogue: sections 1–5's classifier
   (`sufficiencyClaimState` over its four states, `isSufficiencyUnclaimed`, the collision pin against
   `isMachineIdentity`), the predicate C-25.6 asks (R3). NOT CARRIED: `isSufficiencyClaimed` (gone, no reader) and the
   published texts' wording (affordances' `op=affordances` publishes them); section 6 (`op=affordances`) is
   `affordances`'; C-2.8 over `checkInquiryBasis` is `inquiry`'s; the sweep over `checks/bio-checks.mjs` reads source
   text. R5's `versionAsWritten` (a machine author's grounds asserted by SUFFICIENCY_UNCLAIMED) is already proven in
   `grammar.test.mjs`; the old suite did not exercise it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, block, version } from "./fixture.mjs";
import { basisVersionFindings, BASIS_VERSION_CHECKS, SUFFICIENCY_UNCLAIMED, SUFFICIENCY_CLAIM_STATES, sufficiencyClaimState,
         isSufficiencyUnclaimed } from "../../../src/basis-versions/index.mjs";
import { MACHINE_STAMP_PREFIXES, ACTOR_CLASSES, NON_MEMBER_AUTHORS, isMachineIdentity } from "../../../src/record-grammar/index.mjs";
/** @import { BlockInput } from "./fixture.mjs" */
/** @import { StepRefusal } from "../../../src/promotion/index.mjs" */
/** @import { FrontMap, FrontValue, Finding } from "../../../src/record-grammar/frontmatter.mjs" */

const T = "2026-09-27T00:00:00Z";
const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b", Q = "INQ-2026-0001-q";

/* The machine spellings the plane mints, composed from its own vocabulary as the old corpus composed them. */
const MACHINE_SPELLINGS = [
  ...MACHINE_STAMP_PREFIXES.flatMap((p) => ACTOR_CLASSES.map((c) => p + c)),
  ...MACHINE_STAMP_PREFIXES.map((p) => p + "ai"),
  ...ACTOR_CLASSES, ...NON_MEMBER_AUTHORS, "TOKEN:member", "Class:AI"];
const BLANK_SPELLINGS = ["", "   ", "\t", null, undefined];

/* The one ground of a one-part version, asserted by `by` (undefined: the field absent). */
/** @param {string | null | undefined} by @returns {FrontMap} */
const wholeGround = (by) => {
  if (by === undefined) return { version: "v1", ground: "whole", at: T };
  return { version: "v1", ground: "whole", asserted_by: by, at: T };
};
/* A one-part version whose single ground is asserted by `by` (undefined: the field absent). */
/** @param {string | null | undefined} by @returns {FrontMap} */
const onePart = (by) => ({
  id: Q,
  basis_versions: [{ name: "v1", description: "one part, composed by a run", relationship: "and", state: "suggested", hidden: false, at: T }],
  basis_version_grounds: [wholeGround(by)],
  basis_version_legs: [{ version: "v1", target: DOC, role: "supports", ground: "whole" }],
});
/* A two-part version whose grounds are asserted by `a` and `b`. */
/** @param {string | null} a @param {string | null} [b] @returns {FrontMap} */
const twoPart = (a, b = a) => ({
  id: Q,
  basis_versions: [{ name: "v1", description: "two parts, composed by a run", relationship: "or", state: "suggested", hidden: false, at: T }],
  basis_version_grounds: [{ version: "v1", ground: "ledger", asserted_by: a, at: T }, { version: "v1", ground: "audit", asserted_by: b, at: T }],
  basis_version_legs: [{ version: "v1", target: DOC, role: "supports", ground: "ledger" },
                       { version: "v1", target: DOC2, role: "supports", ground: "audit" }],
});
/** @param {FrontValue} fm */
const errors = (fm) => {
  /** @type {Finding[]} */
  const f = [];
  basisVersionFindings(fm, f);
  return f.filter((x) => x.severity === "error");
};
/** @param {FrontValue} fm */
const pairs = (fm) => errors(fm).map((x) => [x.check, x.code]);
const UNASSERTED = ["C-25.6", "VERSION_GROUND_UNASSERTED"];

test("R6: at a promotion, a refused asserter (two-part SUFFICIENCY_UNCLAIMED, a blank, a machine) is BASIS_VERSION_REFUSED with each C-25.6 finding's code and translation and nothing is written; the one-part licence lands", () => {
  const w = world();
  w.doc(DOC); w.doc(DOC2);
  /** @param {string} a @param {string} [b] @returns {BlockInput} */
  const T2 = (a, b = a) => ({
    versions: [{ name: "v1", description: "two parts, composed by a run", relationship: "or", state: "suggested", hidden: false,
                 derived_from: null, author: "member:alice", at: T }],
    grounds: [{ version: "v1", ground: "audit", asserted_by: a, at: T }, { version: "v1", ground: "ledger", asserted_by: b, at: T }],
    legs: [{ version: "v1", target: DOC, role: "supports", ground: "ledger" }, { version: "v1", target: DOC2, role: "supports", ground: "audit" }] });
  /** @param {string | null} by @returns {BlockInput} */
  const one = (by) => ({ ...version("v1", [DOC]), grounds: [{ version: "v1", ground: "main", asserted_by: by, at: T }] });
  const tr = BASIS_VERSION_CHECKS.VERSION_GROUND_UNASSERTED.translation;
  /** @type {[string, BlockInput, number][]} */
  const cases = [["two-part unclaimed", T2(SUFFICIENCY_UNCLAIMED), 2], ["blank", one(""), 1], ["null", one(null), 1],
                 ["machine on one part", one("class:ai"), 1]];
  for (const [label, b, n] of cases) {
    const r = w.inquiry(Q, block(b));
    assert.equal(r.ok, false, label);
    assert.equal(r.reason, "BASIS_VERSION_REFUSED", label);
    /* promotion states the step's refusal it relays as a StepRefusal (members unknown); it is this module's
       BASIS_VERSION_REFUSED, whose findings each carry a check, a code and a translation */
    const findings = /** @type {{check: string, code: string | undefined, translation: string | undefined}[]} */ (
      /** @type {StepRefusal} */ (r).findings);
    assert.deepEqual(findings.map((f) => [f.check, f.code, f.translation]), Array(n).fill([...UNASSERTED, tr]), label);
    assert.ok(typeof tr === "string" && tr.length > 20);
    assert.equal(w.record.head(Q), null, `${label}: nothing written`);
    assert.equal(w.row(`SELECT COUNT(*) AS n FROM inquiry_basis_versions WHERE bundle_id=?`, Q)?.n, 0, `${label}: nothing projected`);
  }
  const ok = w.inquiry(Q, block(one(SUFFICIENCY_UNCLAIMED)));
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 300));
  const held = w.row(`SELECT composition FROM inquiry_basis_versions WHERE bundle_id=? AND name='v1'`, Q)?.composition;
  assert.ok(typeof held === "string", "the composition is held");
  assert.ok(held.split("\n").includes(`ground\tmain\t${SUFFICIENCY_UNCLAIMED}\t${T}\t`), "the stated no-claim is held in the composition");
});
