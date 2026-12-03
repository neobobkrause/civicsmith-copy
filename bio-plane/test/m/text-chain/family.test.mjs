/* text-chain: requirement-named tests for the module's refusal family, C-35 `TEXT_CHAIN_CHECKS`
 * (build/requirements/text-chain.md, Errors summary and R86), held in this module since T18 (K629). */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TEXT_CHAIN_CHECKS, checkChain, appendStep, convertedChain, checkConfidence, checkAnchor, checkAttestation,
} from "../../../src/textchain.mjs";

/** @typedef {import("../../../src/textchain.mjs").CheckCode} CheckCode */
/** @typedef {import("../../../src/textchain.mjs").CheckRow} CheckRow */
/** @typedef {import("../../../src/textchain.mjs").Chain} Chain */
/** @typedef {import("../../../src/textchain.mjs").Refusal} Refusal */

/** @param {string} k @returns {k is CheckCode} */
const isCode = (k) => Object.hasOwn(TEXT_CHAIN_CHECKS, k);
/** The table's rows, every own member as Object.entries reads them. @returns {[CheckCode, CheckRow][]} */
const rows = () => Object.keys(TEXT_CHAIN_CHECKS).filter(isCode).map((code) => /** @type {[CheckCode, CheckRow]} */ ([code, TEXT_CHAIN_CHECKS[code]]));

/* Each C-35 condition driven through the service that refuses it: the row is read off the refusal the code
   path produced, never off the table beside it. */
/** @type {[CheckCode, string, () => Chain | Refusal | null][]} */
const DRIVEN = [
  ["TEXT_CHAIN_COLLAPSED", "C-35.1", () => checkChain("ocr")],
  ["TEXT_CHAIN_EMPTY", "C-35.2", () => checkChain([])],
  ["TEXT_CHAIN_STEP_SHAPE", "C-35.3", () => checkChain([["not", "a", "step"]])],
  ["TEXT_CHAIN_STEP_UNKNOWN", "C-35.4", () => checkChain([{ step: "transcribed-somehow" }])],
  ["TEXT_CHAIN_STEP_UNNAMED", "C-35.5", () => checkChain([{ step: "ocr", cap: "C" }])],
  ["TEXT_CHAIN_STRENGTHENS", "C-35.6", () => appendStep([{ step: "ocr", engine: "e", cap: "D" }], { step: "ai", engine: "f", cap: "A" })],
  ["TEXT_CONFIDENCE_PSEUDO", "C-35.7", () => checkConfidence({ value: 0.99, basis: "how sure I feel" })],
  ["TEXT_CONFIDENCE_SHAPE", "C-35.8", () => checkConfidence({ basis: "engine" })],
  ["TEXT_ANCHOR_MISSING", "C-35.9", () => checkAnchor({ kind: "pdf-page", page: 0 })],
  ["TEXT_ATTEST_MACHINE", "C-35.10", () => checkAttestation({ member: "token:member", at: "2026-09-30", extent: { kind: "document" } })],
  ["TEXT_ATTEST_EXTENT", "C-35.11", () => checkAttestation({ member: "m", at: "2026-09-30", extent: { kind: "the whole thing" } })],
  ["TEXT_CHAIN_CAL_REF", "C-35.12", () => checkChain([{ step: "layer", cap: "C", calibration: { id: "CAL-1" } }])],
  ["TEXT_CHAIN_LETTER_UNCALIBRATED", "C-35.13", () => checkChain([{ step: "convert", engine: "host-export", format: "odt", cap: "B" }])],
  ["TEXT_CHAIN_LETTER_ON_PERSON", "C-35.14", () => checkChain([{ step: "typed", member: "m", cap: "A" }])],
];
/* Which service holds each region, as its row's `where` names it. */
const REGION_OF = /** @type {{[region: string]: string}} */ ({
  "is-text-chain-shape": "checkChain", "is-text-chain-monotone": "appendStep", "is-text-region-confidence": "checkConfidence",
  "is-text-anchor": "checkAnchor", "is-text-attestation": "checkAttestation",
});

test("R86 (Errors summary): the family is exactly the fourteen C-35 rows, C-35.1 to C-35.14, one per code", () => {
  assert.equal(Reflect.getPrototypeOf(TEXT_CHAIN_CHECKS), Object.prototype);
  assert.deepEqual(Object.keys(TEXT_CHAIN_CHECKS).sort(), DRIVEN.map(([code]) => code).sort());
  assert.deepEqual(rows().map(([, r]) => r.check).sort((a, b) => Number(a.split(".")[1]) - Number(b.split(".")[1])),
    Array.from({ length: 14 }, (_, i) => `C-35.${i + 1}`));
  for (const [code, row] of rows()) {
    assert.deepEqual(Object.keys(row).sort(), ["check", "translation", "where"], code);
    /* Every code is in the module's refusal namespaces, TEXT_CHAIN_*, TEXT_CONFIDENCE_*, TEXT_ANCHOR_*, TEXT_ATTEST_*. */
    assert.match(code, /^TEXT_(CHAIN|CONFIDENCE|ANCHOR|ATTEST)_[A-Z_]+$/);
  }
});

test("R86: every row names the smallest span, a region of this module's service that refuses it, never a whole file", () => {
  for (const [code, row] of rows()) {
    const m = /^src\/textchain\.mjs (\w+) > (is-text-[a-z-]+)$/.exec(row.where);
    assert.ok(m, `${code}: ${row.where}`);
    const region = m[2];
    if (region === undefined) assert.fail(`${code}: ${row.where}`);
    assert.equal(REGION_OF[region], m[1], `${code}: region ${region} is ${REGION_OF[region]}'s`);
  }
});

test("R86: every row carries a member-facing translation that says which kind of no", () => {
  for (const [code, row] of rows()) {
    assert.equal(typeof row.translation, "string", code);
    assert.ok(row.translation.trim().length >= 40, code);
    assert.equal(row.translation, row.translation.trim(), code);
  }
  /* Fourteen conditions, fourteen different sentences. */
  assert.equal(new Set(rows().map(([, r]) => r.translation)).size, 14);
});

test("R86: each C-35 row is carried by the refusal its own condition produces, every row driven", () => {
  for (const [code, check, drive] of DRIVEN) {
    const r = drive();
    assert.equal(r && ("ok" in r ? r.ok : undefined), false, code);
    if (!r || Array.isArray(r)) assert.fail(code);
    assert.equal(r.code, code);
    assert.equal(r.check, check);
    assert.equal(r.check, TEXT_CHAIN_CHECKS[code].check);
    assert.equal(r.translation, TEXT_CHAIN_CHECKS[code].translation);
    assert.ok(typeof r.detail === "string" && r.detail.trim().length > 0, code);
    /* The refusal carries the row's two fields and its own detail, nothing of the row's `where`. */
    assert.deepEqual(Object.keys(r).sort(), ["check", "code", "detail", "ok", "translation"]);
  }
  /* The same rows reach a refusal relayed through a builder (convertedChain refuses what checkChain refuses, R16). */
  const relayed = convertedChain({ step: "convert", engine: "x" }, [{ step: "layer" }]);
  if (Array.isArray(relayed)) assert.fail("convertedChain relays the refusal");
  assert.equal(relayed.check, TEXT_CHAIN_CHECKS.TEXT_CHAIN_STEP_UNNAMED.check);
});
