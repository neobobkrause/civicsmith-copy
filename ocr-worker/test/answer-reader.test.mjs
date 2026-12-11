/* The reader of this member's answer (`readTranscribeAnswer`, src/contract.mjs), at the module's interface: every answer
   POST /transcribe gives, made by the member's real handler (`makeMember`) over a real scanned page with the real page
   renderer, is read back member for member as it came (R1-R10, R23-R29), and what the member never answers is read as
   none. The engine is a stand-in where a step must be reached that a real page does not reach. */
import "../../bio-plane/test/sandbox.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { makeMember } from "../src/member.mjs";
import { readTranscribeAnswer } from "../src/contract.mjs";
/** @import { MemberEngine, EngineRead, EngineFailure, CaptureBucket, MemberEnv } from '../src/member.mjs' */
/** @import { FrameOptions } from '../src/frame.mjs' */

const SCAN = new Uint8Array(readFileSync(fileURLToPath(new URL("../../pdf-worker/test/fixtures/scan-ccitt-g4-page.pdf", import.meta.url))));
/** @param {Uint8Array} b @returns {string} */
const hex = (b) => createHash("sha256").update(b).digest("hex");

/** @param {(rgba: Uint8Array, width: number, height: number, opts: FrameOptions) => Promise<EngineRead | EngineFailure>} transcribeFrame
 *  @returns {MemberEngine} */
const engineOf = (transcribeFrame) => ({ name: "tesseract-wasm", version: "0.11.0", model: "tessdata_fast/eng", check: () => null, transcribeFrame });
/** An engine that reads two lines of the page, one rated and one not, every word rated as read. @returns {EngineRead} */
const READS = () => ({ ok: true, grain: "line", boxCount: 2, orientation: { rotation: 0 },
  regions: [{ text: "Agenda item one", rect: [10, 20, 300, 40], confidence: 0.93 }, { text: "page two", rect: [10, 60, 200, 80], confidence: null }],
  words: [{ confidence: 0.95 }, { confidence: 0.9 }, { confidence: 0.92 }, { confidence: 0.91 }, { confidence: 0.9 }] });
/** An engine whose words are rated under the legibility floor. @returns {EngineRead} */
const BLURRED = () => ({ ok: true, grain: "line", boxCount: 1, orientation: { rotation: 0 },
  regions: [{ text: "word word word", rect: [0, 0, 10, 10], confidence: 0.1 }], words: [{ confidence: 0.1 }, { confidence: 0.1 }, { confidence: 0.1 }] });

/** The member's answer to one request, as its JSON parse gives it.
 *  @param {MemberEngine} engine @param {Uint8Array | null} bytes @param {unknown} body @param {MemberEnv} [env]
 *  @returns {Promise<{ status: number, json: unknown }>} */
async function answer(engine, bytes, body, env) {
  /** @type {CaptureBucket} */
  const bucket = { get: async (k, o) => {
    if (!bytes || k !== `scratch/captures/${hex(bytes)}`) return null;
    const r = o && o.range, part = r ? bytes.subarray(r.offset, Math.min(bytes.length, r.offset + r.length)) : bytes;
    return { size: bytes.length, arrayBuffer: async () => part.slice().buffer };
  } };
  const res = await makeMember(engine).fetch(new Request("http://ocr-worker/transcribe", { method: "POST",
    headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), env ?? { CAPTURES: bucket, VERSION: "test" });
  return { status: res.status, json: JSON.parse(await res.text()) };
}
/** @param {Uint8Array} bytes @param {number[]} pages */
const asked = (bytes, pages) => ({ capture_sha: hex(bytes), store: "scratch", pages });

test("R8 R9 R25 R6: a page read is read back whole, every region with its rectangle, frame and confidence", async () => {
  const { status, json } = await answer(engineOf(async () => READS()), SCAN, asked(SCAN, [0, 3]));
  assert.equal(status, 200);
  const read = readTranscribeAnswer(json);
  assert.ok(read && read.ok, JSON.stringify(json).slice(0, 300));
  assert.deepEqual(read, json);
  assert.deepEqual(read.deferred, [3]);
  assert.equal(read.pages.length, 1);
  assert.deepEqual(read.pages[0]?.regions.map((r) => r.confidence), [{ value: 0.93, basis: "engine" }, "none"]);
  assert.ok(read.legibility && read.legibility.share >= 0.8);
});

test("R7 R25 R28: each page's refusal is read back whole, its own refusal beside it", async () => {
  const notPdf = new TextEncoder().encode("this file is not a PDF and not a picture");
  const cases = [
    ["PAGE_NOT_RENDERABLE", engineOf(async () => { throw new Error("the engine must not run"); }), notPdf],
    ["PAGE_NOT_LEGIBLE", engineOf(async () => BLURRED()), SCAN],
    ["ENGINE_FAILED", engineOf(async () => ({ ok: false, error: "the engine ran out of memory", name: "RangeError" })), SCAN],
  ];
  for (const [reason, engine, bytes] of /** @type {[string, MemberEngine, Uint8Array][]} */ (cases)) {
    const { status, json } = await answer(engine, bytes, asked(bytes, [0]));
    assert.equal(status, 200, reason);
    const read = readTranscribeAnswer(json);
    assert.ok(read && !read.ok && "refusal" in read, `${reason}: ${JSON.stringify(json).slice(0, 300)}`);
    assert.equal(read.reason, reason);
    assert.equal(read.refusal.reason, reason);
    assert.deepEqual(read, json, reason);
  }
  /* R28: a renderer that throws, answered by the call's guard with the step and the error's name */
  const res = await makeMember(engineOf(async () => READS()), { render: async () => { throw new Error("the renderer threw"); } })
    .fetch(new Request("http://ocr-worker/transcribe", { method: "POST", body: JSON.stringify(asked(SCAN, [0])) }),
      { CAPTURES: { get: async () => ({ size: SCAN.length, arrayBuffer: async () => SCAN.slice().buffer }) }, VERSION: "test" });
  const json = JSON.parse(await res.text());
  const read = readTranscribeAnswer(json);
  assert.ok(read && !read.ok && "refusal" in read, JSON.stringify(json).slice(0, 300));
  assert.equal(read.reason, "UNEXPECTED_FAILURE");
  assert.ok(read.stage && read.error_name);
  assert.deepEqual(read, json);
});

test("R1 R2 R3 R4 R5 R29: a request refused whole is read back with what it names", async () => {
  const engine = engineOf(async () => READS());
  const cases = [
    ["BAD_SHA", await answer(engine, SCAN, { capture_sha: "nope", store: "scratch", pages: [0] })],
    ["BAD_STORE", await answer(engine, SCAN, { capture_sha: hex(SCAN), pages: [0] })],
    ["NAMESPACE_UNKNOWN", await answer(engine, SCAN, { capture_sha: hex(SCAN), store: "Bio", pages: [0] })],
    ["BAD_PAGES", await answer(engine, SCAN, { capture_sha: hex(SCAN), store: "scratch", pages: [] })],
    ["NOT_FOUND", await answer(engine, null, asked(SCAN, [0]))],
    ["R2_NOT_CONFIGURED", await answer(engine, SCAN, asked(SCAN, [0]), { VERSION: "test" })],
    ["BAD_PSM", await answer(engine, SCAN, asked(SCAN, [0]), { CAPTURES: { get: async () => null }, OCR_PSM: "99" })],
  ];
  for (const [reason, { json }] of /** @type {[string, { json: unknown }][]} */ (cases)) {
    const read = readTranscribeAnswer(json);
    assert.ok(read && !read.ok && !("refusal" in read), `${reason}: ${JSON.stringify(json)}`);
    assert.equal(read.reason, reason);
    assert.deepEqual(read, json, reason);
  }
});

test("R8 R9 R10: what this member never answers is read as none", async () => {
  const { json } = await answer(engineOf(async () => READS()), SCAN, asked(SCAN, [0]));
  const good = /** @type {{ [key: string]: unknown }} the reading made above, as parsed */ (json);
  const pages = /** @type {{ page: number, regions: { [key: string]: unknown }[] }[]} the reading's pages, as parsed */ (good.pages);
  const region = pages[0]?.regions[0];
  assert.ok(region);
  const without = (/** @type {string} */ k) => Object.fromEntries(Object.entries(good).filter(([key]) => key !== k));
  const withRegion = (/** @type {unknown} */ r) => ({ ...good, pages: [{ page: 0, regions: [r] }] });
  for (const [what, v] of /** @type {[string, unknown][]} */ ([
    ["nothing", null], ["text", "ok"], ["a list", []], ["no ok", { reason: "X", detail: "x" }],
    ["ok:true and nothing else", { ok: true }], ["a reading with no measured_by", without("measured_by")],
    ["a reading with no image", without("image")], ["deferred not whole numbers", { ...good, deferred: [1.5] }],
    ["a region with no rectangle", withRegion({ ...region, source: { kind: "pdf-page", ref: "p0", page: 0, space: "image-px" } })],
    ["a region of another basis", withRegion({ ...region, confidence: { value: 0.9, basis: "model" } })],
    ["a region with no text", withRegion({ ...region, text: 7 })],
    ["legibility not counts", { ...good, legibility: { words: "many" } }],
    ["a refusal with no reason", { ok: false, detail: "x" }],
    ["a page's refusal with no deferred", { ok: false, reason: "ENGINE_FAILED", detail: "x", page: 0, notes: [], refusal: { ok: false, reason: "ENGINE_FAILED", detail: "x" } }],
    ["a page's refusal whose refusal is not one", { ok: false, reason: "ENGINE_FAILED", detail: "x", page: 0, deferred: [], notes: [], refusal: { reason: "ENGINE_FAILED" } }],
  ])) assert.equal(readTranscribeAnswer(v), null, what);
  /* a member a refusal states, of another kind than it states, is not read */
  const read = readTranscribeAnswer({ ok: false, reason: "ENGINE_FAILED", detail: "x", page: 0, deferred: [], notes: [],
    refusal: { ok: false, reason: "ENGINE_FAILED", detail: "x", frame_bytes: "big", engine_error: "out of memory" } });
  assert.ok(read && !read.ok && "refusal" in read);
  assert.deepEqual(read.refusal, { ok: false, reason: "ENGINE_FAILED", detail: "x", engine_error: "out of memory" });
});
