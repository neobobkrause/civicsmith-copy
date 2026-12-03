/* file-safety R46, R47 (T51; FR-12; K4182, K4194): the safety state says what is true when the scanner has no signatures, and a
   `not_scanned` verdict is recorded once for a file and reason. At the module's interface, over the scripted scanner binding
   (fixture.mjs). The sentences are never copied here: the answer's keys are asserted, and the words are read from the answer
   (setup-words R14 answers the sentence the code wrote while the list is stale). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { filedWorld as world, pdf, DAY, T0 } from "./fixture.mjs";
/** @import { World, ScriptVerdict } from "./fixture.mjs" */
/** @import { SqlRow } from "../../../src/membership/index.mjs" */
/** @import { NotAnAdmin } from "../../../src/member-roster/index.mjs" */
/** @import { FileSafetyRefusal, NoSignatures, ScanStatus } from "../../../src/file-safety/index.mjs" */

const NONE = { versions: null, published: null, mirrored_at: null, last_attempt: "2026-10-19T03:00:00.000Z", last_error: "REFUSED:main.cvd:403" };
const ABSENT = { result: "not_scanned", reason: "SIGNATURES_ABSENT" };
const boss = "member:boss";
/** @param {World} w @param {string} sha @returns {SqlRow[]} */
const scans = (w, sha) => w.rows("SELECT * FROM fs_notes WHERE capture_sha = ? AND kind = 'scan' ORDER BY seq", sha);
/* a refusal has no state: the test that reads one fails, as it did when it read a member of the refusal */
/** @param {FileSafetyRefusal | NotAnAdmin | ScanStatus} s @returns {ScanStatus} */
const statusOf = (s) => {
  if (!s.ok) return assert.fail(`no state (${s.code})`);
  return s;
};

test("R46: with no signatures the safety state names the date it has had none since and why, by key, never 'waiting'; with signatures obtained it carries neither", async () => {
  const w = world({ scan: { signatures: NONE, clamav: () => ABSENT } });
  await w.capture(pdf(false, "a"));
  await w.fs.scanBatch({});
  w.tick(DAY);
  await w.capture(pdf(false, "b"));
  await w.fs.scanBatch({});
  const s = await w.fs.scanStatus({ viewer: boss });
  assert.equal(s.ok, true);
  assert.equal(s.queued, 2, "both files are still due: nothing here has scanned them");
  const n = s.no_signatures;
  assert.ok(n, "the state carries what is true");
  assert.equal(n.since, new Date(T0).toISOString(), "since the first file the scanner could not scan for want of signatures, not the latest");
  assert.equal(n.reason, "REFUSED:main.cvd:403", "the scanner's own reason, as it states it");
  assert.equal(n.key, "file-safety.index.no_signatures_since");
  assert.equal(n.reason_key, "file-safety.index.signatures_refused");
  assert.ok(n.words.includes("2026-10-08"), "the date is filled into the sentence");
  assert.ok(n.reason_words.includes("403"), "the refusal's status is filled into the reason");
  assert.ok(!/waiting/i.test(`${n.words} ${n.reason_words}`), "never 'waiting'");

  /* a reason the scanner does not state, and no note yet: the date it last tried, else none */
  const quiet = world({ scan: { signatures: { ...NONE, last_error: null } } });
  const q = statusOf(await quiet.fs.scanStatus({ viewer: boss })).no_signatures;
  if (!q) return assert.fail("the state carries what is true");
  assert.deepEqual([q.since, q.reason, q.key, q.reason_key], [NONE.last_attempt, "SIGNATURES_ABSENT", "file-safety.index.no_signatures_since", "file-safety.index.signatures_not_fetched"]);
  const never = world({ scan: { signatures: { ...NONE, last_error: "NETWORK", last_attempt: null } } });
  const v = statusOf(await never.fs.scanStatus({ viewer: boss })).no_signatures;
  if (!v) return assert.fail("the state carries what is true");
  assert.deepEqual([v.since, v.reason, v.key, v.reason_key], [null, "NETWORK", "file-safety.index.no_signatures", "file-safety.index.signatures_failed"]);
  assert.ok(!v.words.includes("{"), "every fill is filled");

  /* control: signatures obtained, the state carries neither the date nor the reason */
  const ok = world();
  await ok.capture(pdf(false, "c"));
  const t = await ok.fs.scanStatus({ viewer: boss });
  assert.equal("no_signatures" in t, false);
  assert.equal(JSON.stringify(t).includes("SIGNATURES_ABSENT"), false);
  /* control: a scanner that did not answer is not claimed to have none, and one unbound says it is unbound */
  const down = world({ scan: { signatures: NONE } });
  if (!down.scanner) return assert.fail("the scanner is bound");
  down.scanner.fetch = async () => { throw new Error("down"); };
  assert.equal("no_signatures" in (await down.fs.scanStatus({ viewer: boss })), false);
  const unbound = world({ bound: false });
  assert.equal("no_signatures" in (await unbound.fs.scanStatus({ viewer: boss })), false);
});

test("R47 (amends R46): a not_scanned verdict is recorded once for a file and reason, over three passes and two openings; a changed reason, or a real verdict, writes a new note", async () => {
  /** @type {ScriptVerdict} */
  let answer = ABSENT;
  const w = world({ scan: { clamav: () => answer } });
  const a = await w.capture(pdf(false, "a"));
  const b = await w.capture(pdf(false, "b"));
  for (let i = 0; i < 3; i++) {
    const r = await w.fs.scanBatch({});
    if (!r.ok) return assert.fail(`the pass was refused: ${r.code}`);
    assert.deepEqual([r.ok, r.not_scanned, r.scanned], [true, 2, 0], "the pass still answers what the scanner said");
    w.tick(300_000);
  }
  for (let i = 0; i < 2; i++) {
    const o = await w.fs.openOriginal({ captureSha: a, viewer: "member:m1" });
    if (o instanceof Response) return assert.fail("the original opened");
    assert.equal(o.code, "NOT_SCANNED");
    assert.equal(o.not_scanned, "SIGNATURES_ABSENT", "the opening still states why");
  }
  assert.equal(scans(w, a).length, 1, "one note for the file");
  assert.equal(scans(w, b).length, 1, "one note for the other file: once per file");
  assert.equal(statusOf(await w.fs.scanStatus({ viewer: boss })).queued, 2, "the files stay due (R4)");

  /* control: the reason changes, a new note; the first reason again after it is a change too */
  answer = { result: "not_scanned", reason: "SIGNATURES_STALE" };
  await w.fs.scanBatch({});
  assert.deepEqual(scans(w, a).map((n) => n.reason), ["SIGNATURES_ABSENT", "SIGNATURES_STALE"]);
  await w.fs.scanBatch({});
  assert.equal(scans(w, a).length, 2, "the same stale reason is not written again");
  answer = ABSENT;
  await w.fs.scanBatch({});
  assert.deepEqual(scans(w, a).map((n) => n.reason), ["SIGNATURES_ABSENT", "SIGNATURES_STALE", "SIGNATURES_ABSENT"]);

  /* control: a real verdict is a note, and a not_scanned after it is recorded again */
  answer = { result: "clean" };
  await w.fs.scanBatch({});
  assert.deepEqual(scans(w, a).map((n) => n.result), ["not_scanned", "not_scanned", "not_scanned", "clean"]);
  answer = ABSENT;
  w.tick(8 * DAY);
  await w.fs.scanBatch({});
  assert.deepEqual(scans(w, a).map((n) => n.result), ["not_scanned", "not_scanned", "not_scanned", "clean", "not_scanned"]);
  /* nothing else changed: the notes are append-only (R3), none is ever read as clean */
  const notes = w.fs.verdictNotes({ captureSha: a });
  if (!notes.ok) return assert.fail(`no notes (${notes.code})`);
  assert.equal(notes.notes.length, 5);
});

test("R47: a safe copy's not_scanned note is recorded once for the file and reason, asked again or not", async () => {
  const w = world({ scan: { copyScan: () => ({ result: "not_scanned", reason: "SIGNATURES_ABSENT" }) } });
  await w.tool("glasswall-halo", { config: { host: "halo.example.org" } });
  const a = await w.capture(pdf(false, "a"));
  const first = await w.fs.requestSafeCopy({ captureSha: a, viewer: "member:m1" });
  assert.equal(first.state, "withheld");
  /* the copy is asked for again after a failure; the scanner still cannot read it for the same reason */
  w.exec("UPDATE fs_copies SET state = 'failed' WHERE capture_sha = ?", a);
  const again = await w.fs.requestSafeCopy({ captureSha: a, viewer: "member:m1" });
  assert.equal(again.state, "withheld");
  const copies = w.rows("SELECT * FROM fs_notes WHERE capture_sha = ? AND kind = 'copy'", a);
  assert.equal(copies.length, 1);
  assert.equal(w.row("SELECT note_id FROM fs_copies WHERE capture_sha = ?", a)?.note_id, copies[0]?.note_id, "the copy keeps pointing at its note");
  /* control: a real verdict is a note each time it is given */
  const w2 = world({ scan: { copyScan: () => ({ result: "found", findings: ["Pdf.Copy.Found"] }) } });
  await w2.tool("glasswall-halo", { config: { host: "halo.example.org" } });
  const c = await w2.capture(pdf(false, "c"));
  await w2.fs.requestSafeCopy({ captureSha: c, viewer: "member:m1" });
  w2.exec("UPDATE fs_copies SET state = 'failed' WHERE capture_sha = ?", c);
  await w2.fs.requestSafeCopy({ captureSha: c, viewer: "member:m1" });
  assert.equal(w2.rows("SELECT * FROM fs_notes WHERE capture_sha = ? AND kind = 'copy'", c).length, 2, "a real verdict is a note each time it is given");
});

test("R46 (fix round 3, C83): both forms of the scanner's error are worded; a status is named only if the error's text holds one", async () => {
  /* each caller reads the state's members: a state without them fails, as reading them did */
  /** @param {string} last_error @returns {Promise<NoSignatures>} */
  const state = async (last_error) => {
    const n = statusOf(await world({ scan: { signatures: { ...NONE, last_error } } }).fs.scanStatus({ viewer: boss })).no_signatures;
    if (!n) return assert.fail("the state carries what is true");
    return n;
  };
  const old = await state("REFUSED:main.cvd:403");
  assert.deepEqual([old.reason_key, old.reason_words.includes("403")], ["file-safety.index.signatures_refused", true], "the old form still names 403");

  const withStatus = await state("MIRROR_REFUSED:exit 1: ERROR: Can't download main.cvd: FreshClam received error code 403 from the ClamAV CDN");
  assert.equal(withStatus.reason_key, "file-safety.index.signatures_refused");
  assert.ok(withStatus.reason_words.includes("403"), "a status number found in the text is named");
  assert.ok(withStatus.reason.startsWith("MIRROR_REFUSED:exit 1"), "the scanner's own reason, as it states it");

  const bare = await state("MIRROR_REFUSED:exit 1: freshclam could not reach the service");
  assert.notEqual(bare.reason_key, "file-safety.index.signatures_failed", "worded as the service having refused, not as unfinished");
  assert.notEqual(bare.reason_key, "file-safety.index.signatures_refused", "no number to fill");
  assert.equal(/\d/.test(bare.reason_words), false, "names no number the error does not hold (neither the exit code nor any)");
  assert.ok(!bare.reason_words.includes("{"), "every fill is filled");
  const nine = await state("MIRROR_REFUSED:exit 2: main.cvd is up to date (version: 62, sigs: 6647427, f-level: 90)");
  assert.equal(/\d/.test(nine.reason_words), false, "figures in the text that are not a status are not named as one");

  /* control: an unknown error text answers the generic unfinished-download state */
  const unknown = await state("NETWORK");
  assert.equal(unknown.reason_key, "file-safety.index.signatures_failed");
  assert.equal(unknown.reason, "NETWORK");
});
