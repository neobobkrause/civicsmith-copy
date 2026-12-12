/* pdf-worker's answers, read back by its own readers (`src/answer.mjs`, handed on by `src/index.mjs`): each route's real
 * answer (R1-R12, R42) is read to the member's stated kinds with every stated member kept, a value that is not one of its
 * answers reads as null, and the fleet-member marker is offered as the member declares it (R36). The subject is the source,
 * imported in node; the documents are pdfgen's (test-support R19). */
import "../../bio-plane/test/sandbox.mjs";

import assert from "node:assert/strict";
import { test } from "node:test";
import { generate } from "../../bio-plane/test/pdfgen.mjs";
import worker, { FLEET_MEMBER, readRefusal, readStructureAnswer, readVersionAnswer } from "../src/index.mjs";
import * as answers from "../src/answer.mjs";
import fleetMember from "../fleet-member.json" with { type: "json" };
import { hex } from "./make-pdf.mjs";
/** @import { CapturesBucket, PdfWorkerEnv } from "../src/index.mjs" */

const DOC = await generate({ kind: "pdf", seed: "an", size: { pages: 3, lines: 3 } }).bytes();
const SHA = hex(DOC);
const NOT_PDF = new TextEncoder().encode("not a pdf at all");
const NOT_PDF_SHA = hex(NOT_PDF);

/** @param {string} [max] R8's override
 *  @returns {PdfWorkerEnv} */
function envOf(max) {
  /** @type {Record<string, Uint8Array>} */
  const objects = { [`bio/captures/${SHA}`]: DOC, [`bio/captures/${NOT_PDF_SHA}`]: NOT_PDF };
  /** @type {CapturesBucket} */
  const CAPTURES = { get: async (key) => { const b = objects[key]; return b ? { size: b.length, arrayBuffer: async () => b.slice().buffer } : null; } };
  return { CAPTURES, MAX_PDF_BYTES: max, VERSION: "9.9.9" };
}
/** @param {unknown} body
 *  @param {PdfWorkerEnv} [env]
 *  @returns {Promise<unknown>} the answer's JSON */
const structure = async (body, env = envOf()) =>
  (await worker.fetch(new Request("http://pdf-worker/structure", { method: "POST", body: JSON.stringify(body) }), env)).json();

test("R6 R7 R9 R42: a tier-2 answer for a range is read with its tier, text, notes and range, as the member wrote them", async () => {
  const raw = await structure({ capture_sha: SHA, store: "bio", from: 1, count: 2 });
  const read = readStructureAnswer(raw);
  assert.ok(read && read.ok && !("refusal" in read));
  assert.equal(read.tier, 2);
  assert.deepEqual([read.pages, read.from, read.count], [3, 1, 2]);
  assert.deepEqual(read.text.pages.map((p) => p.page), [1, 2]);
  const json = /** @type {{ text: unknown, notes: unknown }} the member's own answer, as written */ (raw);
  assert.deepEqual(read.text, json.text);
  assert.deepEqual(read.notes, json.notes);
});

test("R8: an answer over the envelope is read with its marker, size, limit and final refusal, and no range", async () => {
  const read = readStructureAnswer(await structure({ capture_sha: SHA, store: "bio" }, envOf("10")));
  assert.ok(read && read.ok && "refusal" in read);
  assert.equal(read.tier, 1);
  assert.deepEqual(read.text.undetermined, [{ page: null, reason: "over_envelope", font: null, codes: "", count: 0, bytes: DOC.length, limit: 10 }]);
  assert.equal(read.failure, "final");
  assert.deepEqual([read.refusal.size, read.refusal.bound], [DOC.length, 10]);
  assert.equal("pages" in read, false);
  assert.deepEqual(read.notes, ["tier2_declined_over_envelope"]);
});

test("R1 R2 R3 R4 R5 R6 R42: each named refusal is read with its reason and the members it carries", async () => {
  const unconfigured = await (await worker.fetch(new Request("http://pdf-worker/structure", { method: "POST", body: "{}" }), { CAPTURES: { get: 1 } })).json();
  assert.deepEqual(readStructureAnswer(unconfigured), { ok: false, reason: "R2_NOT_CONFIGURED" });
  assert.equal(readRefusal(await structure({ capture_sha: "x", store: "bio" }))?.reason, "BAD_SHA");
  assert.equal(readRefusal(await structure({ capture_sha: SHA }))?.reason, "BAD_STORE");
  const unknown = readRefusal(await structure({ capture_sha: SHA, store: "Bio" }));
  assert.deepEqual([unknown?.reason, unknown?.asked, unknown?.namespaces], ["NAMESPACE_UNKNOWN", "Bio", ["bio", "scratch"]]);
  assert.equal(readRefusal(await structure({ capture_sha: SHA, store: "bio", from: -1 }))?.reason, "BAD_RANGE");
  const missing = readRefusal(await structure({ capture_sha: "a".repeat(64), store: "bio" }));
  assert.deepEqual([missing?.reason, missing?.capture_sha, missing?.store], ["NOT_FOUND", "a".repeat(64), "bio"]);
  assert.equal(readStructureAnswer(await structure({ capture_sha: NOT_PDF_SHA, store: "bio" }))?.ok, false);
});

test("R11 R12: the version answer is read with the build serving; any other route's answer is a refusal, not a version", async () => {
  const version = await (await worker.fetch(new Request("http://pdf-worker/version"), envOf())).json();
  assert.deepEqual(readVersionAnswer(version), { ok: true, name: "pdf-worker", version: "9.9.9" });
  const other = await (await worker.fetch(new Request("http://pdf-worker/elsewhere"), envOf())).json();
  assert.equal(readVersionAnswer(other), null);
  assert.equal(readRefusal(other)?.reason, "UNKNOWN");
});

test("R7: a value that is not one of the member's answers reads as null, whole or in a member", () => {
  for (const v of [null, 1, "ok", [], {}, { ok: "yes" }, { ok: false }, { ok: true, tier: 3, notes: [], text: {} },
    { ok: true, tier: 2, notes: [1], text: { document: "", pages: [], undetermined: [], counts: { chars: 0, undetermined: 0 } } },
    { ok: true, tier: 2, notes: [], text: { document: "", pages: [{ page: -1, text: "", undetermined: [] }], undetermined: [], counts: { chars: 0, undetermined: 0 } } },
    { ok: true, tier: 2, notes: [], pages: "3", text: { document: "", pages: [], undetermined: [], counts: { chars: 0, undetermined: 0 } } }])
    assert.equal(readStructureAnswer(v), null, JSON.stringify(v));
  assert.equal(readVersionAnswer({ ok: true, name: "other", version: "1" }), null);
});

test("R36: the fleet-member marker is offered as fleet-member.json declares it, and the readers are the ones answer.mjs holds", () => {
  assert.deepEqual(FLEET_MEMBER, fleetMember);
  assert.deepEqual([FLEET_MEMBER.entry, FLEET_MEMBER.surface, FLEET_MEMBER.testDir, FLEET_MEMBER.bundle.outfile],
    ["src/index.mjs", "SURFACE", "test", "dist/pdf-worker.bundled.mjs"]);
  assert.equal(readStructureAnswer, answers.readStructureAnswer);
});
