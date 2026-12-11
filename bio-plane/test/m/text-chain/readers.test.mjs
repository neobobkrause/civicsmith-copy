/* text-chain: requirement-named tests for the readers a caller reads this module's values through, with no shape of
 * its own: the step names and a step kind by name (R1-R3), a checked chain (R4), a scoped step's extent (R22, R100),
 * a content-extent kind by name (R92) and an extent's JSON read back in R97's form. Each reader answers what the
 * requirement it names states, and never throws (R83). */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STEP_KINDS, STEP_NAMES, stepKindOf, checkChain, chainOf, layerChain, appendStep, mergedChain, stepPagesExtent,
  stepCovers, CONTENT_EXTENT_KINDS, contentExtentKindOf, canonicalExtent, readExtentJson,
} from "../../../src/textchain.mjs";
import { canonicalJson } from "../../../src/record-grammar/index.mjs";

/** @typedef {import("../../../src/textchain.mjs").ContentExtentName} ContentExtentName */
/** @type {readonly ContentExtentName[]} */
const KINDS = ["document", "pdf-page", "sheet-cell", "slide-shape", "doc-para", "sheet-range", "doc-table", "image"];
/** @type {unknown[]} */
const JUNK = [undefined, null, 0, 1, -1, 1.5, NaN, "", " ", "x", true, [], {}, [1, 2], Symbol("s"), () => 1,
  { __proto__: null }];
/** A message for any input, a prototype-less object and a symbol included.
 *  @param {unknown} x @returns {string} */
const label = (x) => { try { return typeof x === "symbol" ? "symbol" : JSON.stringify(x) ?? String(x); } catch { return "(no string form)"; } };

test("R1-R3: STEP_NAMES lists every key of STEP_KINDS in its order, and stepKindOf answers each one's declaration", () => {
  assert.deepEqual([...STEP_NAMES], Object.keys(STEP_KINDS));
  assert.ok(Object.isFrozen(STEP_NAMES), "a list nobody may write into");
  assert.equal(stepKindOf("ocr"), STEP_KINDS.ocr);
  assert.equal(stepKindOf("convert"), STEP_KINDS.convert);
  for (const name of STEP_NAMES) {
    const kind = stepKindOf(name);
    assert.ok(kind && (kind.role === "derivation" || kind.role === "verification"), name);
  }
  /* R91: the machine readings, read through the list with no conversion of STEP_KINDS */
  assert.deepEqual(STEP_NAMES.filter((n) => stepKindOf(n)?.machine === true), ["ocr", "ai", "ai_transcription"]);
});

test("R4: stepKindOf answers null for a name that is not a step kind, an inherited member included", () => {
  for (const name of ["constructor", "toString", "__proto__", "hasOwnProperty", "OCR", "", "dom", ...JUNK])
    assert.equal(stepKindOf(name), null, label(name));
});

test("R4: chainOf answers the chain itself exactly where checkChain answers null, else null", () => {
  const layer = layerChain({ tier: 1, container: "pdf", cap: null, measured_by: null, calibration: null });
  const ocr = appendStep(layer, { step: "ocr", engine: "tesseract", cap: "C" });
  assert.ok(Array.isArray(ocr));
  for (const chain of [layer, ocr, [{ step: "layer" }], "ocr", [], [{ step: "nope" }], [{ step: "ocr" }], [1], ...JUNK])
    assert.equal(chainOf(chain), checkChain(chain) === null ? chain : null);
  assert.equal(chainOf(layer), layer, "the same array, not a copy");
  assert.equal(chainOf("ocr"), null, "R5: the collapsed label is not a chain");
  assert.equal(chainOf([]), null, "R6: an empty chain is not one");
});

test("R22 R100: stepPagesExtent answers a scoped step's pages and part, and null for an unscoped or unreadable extent", () => {
  assert.deepEqual(stepPagesExtent({ step: "ocr", extent: { kind: "pages", pages: [2, 0] } }), { kind: "pages", pages: [2, 0] });
  assert.deepEqual(stepPagesExtent({ step: "ocr", extent: { kind: "pages", pages: [1], part: 1 } }),
    { kind: "pages", pages: [1], part: 1 });
  assert.equal(stepPagesExtent({ step: "layer" }), null, "unscoped: the whole document, no pages");
  for (const extent of [{ kind: "pages", pages: [] }, { kind: "pages", pages: [-1] }, { kind: "pages", pages: [1.5] },
    { kind: "page", pages: [1] }, { kind: "pages", pages: [1], part: -1 }, { kind: "pages", pages: [1], part: "1" },
    [1], "pages", 3])
    assert.equal(stepPagesExtent({ step: "ocr", extent }), null, JSON.stringify(extent));
  for (const step of JUNK) assert.equal(stepPagesExtent(step), null);
  /* a new object: the step's own extent is never handed out */
  const step = { step: "ocr", extent: { kind: "pages", pages: [3] } };
  const read = stepPagesExtent(step);
  assert.ok(read);
  read.pages.push(9);
  assert.deepEqual(step.extent.pages, [3]);
});

test("R22: each part mergedChain stamps reads back through stepPagesExtent, with its part where two parts share a page", () => {
  const layer = layerChain({ tier: 1, container: "pdf", cap: null, measured_by: null, calibration: null });
  const ocr = appendStep(layer, { step: "ocr", engine: "tesseract", cap: "C" });
  assert.ok(Array.isArray(ocr));
  const merged = mergedChain([{ chain: layer, pages: [0, 1] }, { chain: ocr, pages: [1] }]);
  assert.ok(Array.isArray(merged));
  const onPageTwo = merged.map(stepPagesExtent).filter((e) => e !== null && e.pages.includes(1));
  assert.deepEqual(new Set(onPageTwo.map((e) => e?.part)), new Set([0, 1]), "listed in both parts");
  for (const s of merged) {
    const e = stepPagesExtent(s);
    if (e) assert.equal(stepCovers(s, e.pages[0]), true, "R100: a step covers the pages its extent reads");
  }
});

test("R92: contentExtentKindOf answers each of the eight kinds' entries, and null for any other name", () => {
  for (const name of KINDS) assert.equal(contentExtentKindOf(name), CONTENT_EXTENT_KINDS[name], name);
  for (const name of ["dom", "doc-part", "constructor", "toString", "__proto__", "Document", ...JUNK])
    assert.equal(contentExtentKindOf(name), null, label(name));
});

test("R92: a kind put beside the eight for one question is answered by its own key, and CONTENT_EXTENT_KINDS never changes", () => {
  const before = JSON.stringify(CONTENT_EXTENT_KINDS);
  const unlanded = { landed: false, human: "a kind under test" };
  assert.equal(contentExtentKindOf("test-unlanded", { "test-unlanded": unlanded }), unlanded);
  assert.equal(contentExtentKindOf("test-unlanded"), null, "only for the question that names it");
  assert.equal(contentExtentKindOf("image", { image: unlanded }), CONTENT_EXTENT_KINDS.image, "the eight are never replaced");
  assert.equal(contentExtentKindOf("constructor", {}), null, "an inherited member is not a kind");
  assert.equal(JSON.stringify(CONTENT_EXTENT_KINDS), before);
  assert.equal(Object.keys(CONTENT_EXTENT_KINDS).includes("test-unlanded"), false);
});

test("R97: readExtentJson reads an extent's JSON back in canonical form, field by field, for every arm", () => {
  /** @type {object[]} */
  const extents = [
    { kind: "document", ref: "all of it" },
    { kind: "pdf-page", page: 3, rect: [10, 20, 0, 5] },
    { kind: "pdf-page", page: 3, rect: null, run: 2 },
    { kind: "sheet-cell", sheet: " Sheet1 ", cell: "$b$14" },
    { kind: "slide-shape", slide: 2, shape: 0, run: 1 },
    { kind: "doc-para", para: 12 },
    { kind: "sheet-range", sheet: "S", range: "C3:a1" },
    { kind: "doc-table", table: 0, cell: "a2" },
    { kind: "image", part: " Word/Media/Image1.PNG ", page: 1, rect: [0, 0, 1, 1] },
    { kind: "doc-part", part: "word/footnotes.xml", ref: "fn 2" },
  ];
  for (const extent of extents) {
    const read = readExtentJson(JSON.stringify(extent));
    assert.ok(read, JSON.stringify(extent));
    assert.equal(canonicalJson(read), canonicalExtent(extent), "the same fields as the canonical form, and no others");
  }
  assert.deepEqual(readExtentJson(JSON.stringify({ kind: "pdf-page", page: 4, rect: [1, 2, 3, 4] })),
    { kind: "pdf-page", page: 4, rect: [1, 2, 3, 4] });
  const page = readExtentJson(canonicalExtent({ kind: "pdf-page", page: 0 }));
  assert.ok(page && page.kind === "pdf-page");
  assert.equal(page.page, 0, "a stored row's page, read with no shape of the caller's own");
});

test("R97: readExtentJson answers null for text that is not JSON, not an object, or not one of the arms", () => {
  for (const json of ["", "{", "null", "1", "\"pdf-page\"", "[]", "[{\"kind\":\"document\"}]", "{}",
    "{\"kind\":\"dom\"}", "{\"kind\":\"constructor\"}", "{\"kind\":7}", "{\"kind\":\"pages\",\"pages\":[1]}", ...JUNK])
    assert.equal(readExtentJson(json), null, label(json));
});
