/* extraction's published fixtures (`fixtures.mjs`; K4990, K4993, K4995, K5044), each called here and compared with the answer extraction really gives:
   the fixture is only worth publishing while it is the real answer. Each test names the requirement ids it checks. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { extractionNotice, progressOf, readHeldAnswer, transcribeRefusal, unheldStructure, reextraction } from "./fixtures.mjs";
import { REEXTRACT_CHECKS } from "../../../src/extraction/index.mjs";
import { evidenceAbsent } from "../../../src/capture/ops.mjs";
/** @import { NoticeFacts, NoticeFn } from "./fixtures.mjs" */

test("R24 R62 (fixture `extractionNotice`): the registry is extraction's own: one listener a module, LISTENER_DECLARED on a repeat, LISTENER_MALFORMED on a malformed one; `fire` runs the accepted listeners in registration order and `fireIndexed` the index's", () => {
  const n = extractionNotice();
  /** @type {[string, NoticeFacts][]} */
  const seen = [];
  assert.deepEqual(n.onReading("content", (e) => { seen.push(["content", e]); return { staled: 1 }; }), { ok: true, module: "content" });
  assert.deepEqual(n.onReading("observation-log", (e) => { seen.push(["observation-log", e]); return { observed: 1 }; }), { ok: true, module: "observation-log" });
  const again = n.onReading("content", () => ({}));
  assert.ok(!again.ok); // the refused branch, the one that carries `reason`
  assert.deepEqual([again.ok, again.reason], [false, "LISTENER_DECLARED"]);
  /* a malformed listener on purpose: the refusal is what is proved, so it is handed as a NoticeFn */
  const bad = n.onReading("entities", /** @type {NoticeFn} */ (/** @type {unknown} */ ("not a function")));
  assert.ok(!bad.ok);
  assert.deepEqual([bad.ok, bad.reason], [false, "LISTENER_MALFORMED"]);
  assert.deepEqual(n.listeners.map((l) => l.module), ["content", "observation-log"], "only accepted registrations are kept");
  assert.deepEqual(n.fire({ bundleId: "b", captureSha: "x", reading: {}, chainBefore: null, chainAfter: null, unitsBefore: null, indexed: null, author: null }), [{ module: "content", answer: { staled: 1 } }, { module: "observation-log", answer: { observed: 1 } }]);
  assert.deepEqual(seen.map(([m]) => m), ["content", "observation-log"]);
  assert.deepEqual(n.onIndexed("observation-log", () => ({ ok: true })), { ok: true, module: "observation-log" });
  const indexedAgain = n.onIndexed("observation-log", () => ({}));
  assert.ok(!indexedAgain.ok);
  assert.equal(indexedAgain.reason, "LISTENER_DECLARED");
  assert.deepEqual(n.indexListeners.map((l) => l.module), ["observation-log"]);
  assert.deepEqual(n.fireIndexed({ bundleId: "b", captureSha: "x", indexed: null, author: null, container: "document" }), [{ module: "observation-log", answer: { ok: true } }]);
  assert.equal(n.readingOf("a".repeat(64)), null, "R30: a capture not read");
  assert.equal(n.capturesReadFor("INFO-1").length, 0, "R51: no capture read");
});

test("R108 (fixture `progressOf`): a scan with pages owed is `partial` with them owed, a short text `whole`, a text read through its first piece `partial` with R90's figures, an unknown digest `none`", async () => {
  const p = await progressOf();
  const a = p.answer;
  assert.deepEqual([a[p.shas.scan].state, a[p.shas.scan].owed], ["partial", 6]);
  assert.deepEqual(a[p.shas.text], { state: "whole", read_through: null, total: null, owed: 0 });
  assert.equal(a[p.shas.big].state, "partial");
  const big = a[p.shas.big];
  assert.ok(typeof big.read_through === "number" && typeof big.total === "number"); // Progress states its figures unknown
  assert.ok(big.read_through > 0 && big.total > big.read_through);
  assert.deepEqual(a[p.shas.unknown], { state: "none", read_through: null, total: null, owed: 0 });
  assert.deepEqual(p.progressOf([p.shas.text, p.shas.unknown]), { [p.shas.text]: a[p.shas.text], [p.shas.unknown]: a[p.shas.unknown] });
});

test("R80 R82 R90 R101 (fixture `readHeldAnswer`): each kind is the answer `readHeld` gives: no home, a short text read, a first piece that goes on, the pieces of a text, a reading held with its counters, a read ended stated, an OCR tick whose member died", async () => {
  const none = await readHeldAnswer.noHome();
  assert.deepEqual([none.ok, none.read, none.why], [true, false, "NO_HOME"]);
  const read = await readHeldAnswer.read();
  assert.deepEqual([read.ok, read.read, read.more, typeof read.bundle_id], [true, true, undefined, "string"]);
  const piece = await readHeldAnswer.piece();
  assert.deepEqual([piece.ok, piece.read, piece.more], [true, true, true]);
  const pd = piece.detail; // readHeld answers Fields: its detail is narrowed to the figures read
  assert.ok(pd && typeof pd === "object" && "read_through" in pd && "total" in pd && typeof pd.read_through === "number" && typeof pd.total === "number");
  assert.ok(pd.read_through > 0 && pd.total > pd.read_through);
  const three = await readHeldAnswer.pieces(3);
  assert.deepEqual(three.map((a) => a.more === true), [true, true, false], "the last piece answers as a read does");
  await assert.rejects(readHeldAnswer.pieces(1), /n is from 2 to 5/);
  const held = await readHeldAnswer.held();
  assert.deepEqual([held.ok, held.read, held.why], [true, false, "READING_HELD"]);
  const hc = held.counters;
  assert.ok(hc && typeof hc === "object" && "written" in hc && typeof hc.written === "number");
  assert.ok(Number.isInteger(hc.written) && hc.written > 0 && "owed" in hc === false);
  const final = await readHeldAnswer.final("CURSOR_MISMATCH");
  assert.deepEqual([final.ok, final.read, final.final, typeof final.why], [true, false, true, "string"]);
  await assert.rejects(readHeldAnswer.final("NO_TEXT"), /no such reason/);
  const killed = await readHeldAnswer.killed();
  assert.ok(Array.isArray(killed.killed) && killed.killed.length > 0 && killed.killed.every(Number.isInteger), JSON.stringify(killed));
  assert.deepEqual([killed.ok, killed.read, killed.owed], [true, false, true]);
});

test("R47 R71 (fixture `transcribeRefusal`): the refusal is extraction's whole C-51.7 answer: 501 TRANSCRIBE_NOT_DEPLOYED with its check, translation and the op, naming no account", async () => {
  const r = await transcribeRefusal();
  assert.equal(r.status, 501);
  assert.deepEqual([r.body.ok, r.body.reason, r.body.code, r.body.check, r.body.op], [false, "TRANSCRIBE_NOT_DEPLOYED", "TRANSCRIBE_NOT_DEPLOYED", "C-51.7", "pagetranscribe"]);
  assert.equal(r.body.translation, REEXTRACT_CHECKS.TRANSCRIBE_NOT_DEPLOYED.translation);
});

test("R31 (fixture `unheldStructure`): an object the store does not hold is capture's one answer for it: 404 EVIDENCE_NOT_HELD with its row, the store and the caller's class", async () => {
  const miss = "e".repeat(64);
  const a = await unheldStructure({ sha: miss });
  assert.deepEqual(a, evidenceAbsent(miss, "bio", { tokenClass: "member" }));
  assert.deepEqual([a.status, a.body.ok, a.body.reason, a.body.check], [404, false, "EVIDENCE_NOT_HELD", "C-118.1"]);
});

test("R90 R99 R101 R108 (fixture `readHeldAnswer`, the paged and killed paths): a windowed first tick, a scan's owed tick with its counters, a killed window stepped past on the next read, a finished read answering its counters", async () => {
  const w = await readHeldAnswer.windowed();
  assert.deepEqual([w.answer.ok, w.answer.read, w.answer.more], [true, true, true]);
  const wd = w.answer.detail;
  assert.ok(wd && typeof wd === "object");
  assert.deepEqual(Object.keys(wd).sort(), ["read_through", "total"], "the answer carries no cursor: it is the index state's");
  assert.equal(typeof w.cursor, "string");
  assert.ok("read_through" in wd && "total" in wd && typeof wd.read_through === "number");
  assert.ok(typeof w.cursor === "string" && w.cursor.length > 0 && wd.read_through > 0);
  assert.deepEqual([w.units.read_through, w.units.total], [wd.read_through, wd.total], "unitsOf states the figures the answer does");
  const s = await readHeldAnswer.scanOwed();
  assert.deepEqual([s.answer.ok, s.answer.read, s.answer.owed], [true, true, true]);
  const reg = s.answer.registration;
  assert.ok(reg && typeof reg === "object" && "registered" in reg);
  assert.equal(reg.registered, true);
  const sc = s.counters;
  assert.ok(sc && typeof sc === "object");
  assert.deepEqual(Object.keys(sc).sort(), ["failed", "owed", "skipped", "written"]);
  assert.ok("owed" in sc && typeof sc.owed === "number" && sc.owed > 0, JSON.stringify(sc));
  const k = await readHeldAnswer.killedWindow();
  assert.equal(k.first.more, true);
  const stated = k.answer.stated, kd = k.first.detail;
  assert.ok(stated && typeof stated === "object" && "why" in stated && "at" in stated);
  assert.ok(kd && typeof kd === "object" && "read_through" in kd);
  assert.deepEqual([k.answer.ok, k.answer.read, stated.why], [true, true, "UNIT_KILLED_READER"]);
  assert.equal(stated.at, kd.read_through, "the stepped window starts where the first tick ended");
  const f = await readHeldAnswer.finished();
  assert.deepEqual([f.answer.ok, f.answer.read, f.answer.why], [true, false, "READING_HELD"]);
  const fc = f.counters;
  assert.ok(fc && typeof fc === "object" && "written" in fc && "skipped" in fc && "owed" in fc && "failed" in fc, JSON.stringify(fc));
  assert.deepEqual(f.answer.counters, { written: fc.written, skipped: fc.skipped });
  assert.deepEqual([fc.owed, fc.failed], [0, 0]);
});

test("R101 (fixture `readHeldAnswer.final('NO_PROGRESS')`): an OCR tick whose member answered pages holding no glyph ends the entry on that tick: `{ok: true, read: false, final: true, why: NO_PROGRESS}`, owing nothing, nothing written", async () => {
  const a = await readHeldAnswer.final("NO_PROGRESS");
  assert.deepEqual([a.ok, a.read, a.final, a.why, a.owed], [true, false, true, "NO_PROGRESS", undefined], JSON.stringify(a));
});

test("R101 (fixture `readHeldAnswer.failed()`): the store failing at a later piece is a transient answer, never an end: `TRANSIENT`, owed, the figures the state keeps, no `final`", async () => {
  const a = await readHeldAnswer.failed();
  assert.deepEqual([a.ok, a.read, a.owed, a.why, a.final], [true, false, true, "TRANSIENT", undefined], JSON.stringify(a));
  const ad = a.detail;
  assert.ok(ad && typeof ad === "object" && "read_through" in ad && "total" in ad && "reason" in ad, JSON.stringify(a));
  assert.ok(typeof ad.read_through === "number" && typeof ad.total === "number" && ad.read_through > 0 && ad.total > ad.read_through, "the cursor's figures are kept");
  assert.equal(typeof ad.reason, "string");
  assert.ok(typeof ad.reason === "string");
  assert.match(ad.reason, /STORE_FAILED/);
});

test("R80 (fixture `readHeldAnswer.noWholeObject()`): a home the register names whose object the store does not hold is `{ok: true, read: false, why: NO_WHOLE_OBJECT}`, nothing owed or written; control: the same capture held whole is read", async () => {
  const a = await readHeldAnswer.noWholeObject();
  assert.deepEqual([a.ok, a.read, a.why, a.owed, a.final], [true, false, "NO_WHOLE_OBJECT", undefined, undefined], JSON.stringify(a));
  const read = await readHeldAnswer.read();
  assert.deepEqual([read.read, read.why], [true, undefined], "control: held whole, it is read");
});

test("R34 R103 (fixture `reextraction`): the press owes the unread page and performs nothing; the ledger's pass performs and writes the re-extraction of that page", async () => {
  const { press, pass } = await reextraction();
  const owed = press.body.reextraction;
  assert.ok(owed && typeof owed === "object" && "performed" in owed && "written" in owed && "owed" in owed && "candidate" in owed, JSON.stringify(press));
  assert.deepEqual([press.status, press.body.ok, owed.performed, owed.written, owed.owed, owed.candidate], [200, true, false, false, true, [1]], JSON.stringify(press));
  const done = pass.reextraction;
  assert.deepEqual([pass.ok, done.performed, done.written, done.pages], [true, true, true, [1]], JSON.stringify(pass));
});
