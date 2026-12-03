/* file-safety R1–R3, R21, R34 (its note): intake on every receipt, the append-only verdict notes, and the constants. At
   the module's interface: captures arrive through provenance's real `recordReceipt` as acquisition writes them, and the
   module's services answer. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { filedWorld as world, pdf, sha, enc, T0, DAY } from "./fixture.mjs";
import { makeZip } from "../../make-zip.mjs";
import { RESCAN_INTERVAL_MS, DEEPER_CHECK_FRESH_MS, DEEPER_CHECKS_PER_MONTH, SCAN_BATCH_MAX, LOG_COUNT_KINDS, FILE_SAFETY_CHECKS,
  FILE_SAFETY_POLL_MS, REPUTATION_REFRESH_MS } from "../../../src/file-safety/index.mjs";
import * as SCANNER_LIMITS from "../../../../file-scanner/src/limits.mjs";
/** @import { ScriptVerdict } from "./fixture.mjs" */
/** @import { CheckCode, FileSafetyRefusal, Grade, Note } from "../../../src/file-safety/index.mjs" */

/** @param {CheckCode} code @returns {{check: string, translation: string}} */
const row = (code) => ({ check: FILE_SAFETY_CHECKS[code].check, translation: FILE_SAFETY_CHECKS[code].translation });
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
/* what an answer's `code` reads: the member where the answer has one, else undefined */
/** @param {FileSafetyRefusal | {ok: true}} a @returns {unknown} */
const codeOf = (a) => ("code" in a ? a.code : undefined);
/* a refusal has no grade: the test that reads one fails, as it did when it read `threat` or `reasons` of the refusal */
/** @param {FileSafetyRefusal | (Grade & {ok: true})} g @returns {Grade} */
const graded = (g) => {
  if (!g.ok) return assert.fail(`no grade (${g.code})`);
  return g;
};

test("R1: every receipt (direct, web archive, doorbell, and each member of an unpacked archive as its own capture) puts its capture in the scan queue, one row per digest; R12 renders only those with a safe-view route; nothing changes the receipt or its answer, and a failure here never fails it", async () => {
  const w = world();
  const a = await w.capture(pdf(false, "direct"));
  const b = await w.capture(pdf(false, "archive"), { via: "archive.org" });
  const c = await w.capture(PNG, { via: "doorbell", address: "knock:KNOCK-1" });
  /* the same bytes fetched again, at another address: still one row */
  await w.capture(pdf(false, "direct"), { address: "https://files.example/again" });
  const queued = w.rows("SELECT capture_sha FROM fs_files ORDER BY capture_sha").map((r) => r.capture_sha);
  assert.deepEqual(queued, [a, b, c].sort());
  /* an archive, captured and unpacked by acquisition's real act: each file it cuts is its own capture, queued too */
  const z = makeZip([{ name: "one.txt", data: "first file" }, { name: "two.txt", data: "second file" }]);
  const zs = await w.capture(z);
  w.home(zs, "INFO-ZIP");
  /* acquisition's answer, which its `unpack` does not state: read as data */
  /** @type {unknown} */
  const u = await w.acq.unpack({ core: w.record, provenance: w.prov }, { archiveSha: zs, by: "m1", member: true });
  w.homeAll();
  if (typeof u !== "object" || u === null || !("ok" in u)) return assert.fail(`not an answer: ${String(u)}`);
  assert.equal(u.ok, true, JSON.stringify(u).slice(0, 300));
  for (const m of [sha("first file"), sha("second file")])
    assert.ok(w.row("SELECT 1 AS x FROM fs_files WHERE capture_sha = ?", m), "a member of an unpacked archive is queued as its own capture");
  /* the scan queue: every file is due once (R4's batch sends them all) */
  const s = await w.fs.scanBatch({});
  if (!s.ok) return assert.fail(`the batch was refused: ${s.code}`);
  assert.equal(s.scanned, 6);
  /* the render queue: only files with a safe-view route reach /render; the image and the archive's text files do not */
  for (let i = 0; i < 3; i++) await w.fs.renderBatch({ limit: 50 });   /* R12 (G136b): one render is begun per tick */
  assert.deepEqual(w.calls("/render").map((x) => x.body?.target?.capture_sha).sort(), [a, b].sort());
  assert.equal(w.row("SELECT render_state FROM fs_files WHERE capture_sha = ?", c)?.render_state, "none");
  /* the receipt and its answer are provenance's alone; the listener ran inside it */
  const r = w.prov.recordReceipt({ address: "https://files.example/x", addressNorm: "https://files.example/x", captureSha: sha("x"),
                                   retrieved: "2026-10-08T12:00:00Z", via: "direct" });
  assert.equal(r.recorded, true);
  assert.deepEqual(r.listeners.find((l) => l.module === "file-safety")?.outcome, "ran");
  /* a failure here never fails the receipt: with this module's queue gone, the receipt is still recorded */
  w.exec("DROP TABLE fs_files");
  const f = w.prov.recordReceipt({ address: "https://files.example/y", addressNorm: "https://files.example/y", captureSha: sha("y"),
                                   retrieved: "2026-10-08T12:00:00Z", via: "direct" });
  assert.equal(f.recorded, true);
  assert.ok(w.row("SELECT 1 AS x FROM captured_locators WHERE capture_sha = ?", sha("y")));
});

test("R1, R34: a receipt carrying a reputation answer adds a `reputation` note (listed or not listed, its categories as findings); one with no answer adds none; the capture is never refused, delayed or changed for it", async () => {
  const w = world();
  const listed = await w.capture(pdf(false, "bad"), { reputation: { tool: "rep-1", listed: true, categories: ["malware", "phishing"], checked_at: "2026-10-08T11:59:00Z" } });
  const clean = await w.capture(pdf(false, "good"), { reputation: { tool: "rep-1", listed: false, categories: [], checked_at: "2026-10-08T11:59:00Z" } });
  const none = await w.capture(pdf(false, "none"), { reputation: { tool: null, listed: null, categories: [], checked_at: "2026-10-08T11:59:00Z", unanswered: "NO_TOOL" } });
  /* a refusal has no notes: the test fails, as it did when it read `notes` of the refusal */
  /** @param {string} s @returns {Note[]} */
  const n = (s) => {
    const r = w.fs.verdictNotes({ captureSha: s });
    if (!r.ok) return assert.fail(`${s}: no notes (${r.code})`);
    return r.notes;
  };
  assert.deepEqual(n(listed).map((x) => [x.kind, x.tool, x.result, x.findings, x.scanned_at]),
                   [["reputation", "rep-1", "listed", ["malware", "phishing"], "2026-10-08T11:59:00Z"]]);
  assert.deepEqual(n(clean).map((x) => [x.kind, x.result, x.findings]), [["reputation", "not_listed", []]]);
  assert.deepEqual(n(none), [], "no answer is no note, never not_listed");
  /* the listed file is graded high for it (R6, S13), and its capture is held as it was fetched */
  const g = graded(await w.fs.threatOf({ captureSha: listed }));
  assert.equal(g.threat, "high");
  assert.ok(g.reasons.some((r) => r.code === "bad_reputation"));
  assert.ok(w.bucket.held.has(`bio/captures/${listed}`));
  assert.equal(graded(await w.fs.threatOf({ captureSha: clean })).threat, "low");
});

test("R2: `verdictNotes` answers the capture's notes oldest first, each {note_id, kind, tool, engine, engine_version, signatures, scanned_at, result, findings} with reason, checks and vendor_ref when they apply; FILE_NOT_HELD for a digest the record holds nothing under (and a malformed one), and exactly the same answer for a capture the viewer may not see (K2098)", async () => {
  const w = world({ scan: { clamav: (s) => (s === sha(pdf(false, "f")) ? { result: "found", findings: ["Pdf.Exploit.X-1"] } : { result: "not_scanned", reason: "SIGNATURES_STALE" }) } });
  const s = await w.capture(pdf(false, "f"));
  const t = await w.capture(pdf(false, "t"));
  await w.fs.scanBatch({});
  w.tick(RESCAN_INTERVAL_MS + 1);
  await w.fs.scanBatch({});
  const r = w.fs.verdictNotes({ captureSha: s, viewer: "member:m1" });
  assert.equal(r.ok, true);
  assert.equal(r.notes.length, 2, "a re-scan adds a note");
  const [first, second] = r.notes;
  if (!first || !second) return assert.fail("two notes");
  assert.ok(first.scanned_at < second.scanned_at, "oldest first");
  assert.match(first.note_id, /^FSN-[0-9a-f]{16}$/);
  assert.deepEqual(Object.keys(first).sort(), ["engine", "engine_version", "findings", "kind", "note_id", "result", "scanned_at", "signatures", "tool"]);
  assert.deepEqual([first.kind, first.tool, first.engine, first.engine_version, first.result, first.findings],
                   ["scan", "clamav", "clamav", "1.0", "found", ["Pdf.Exploit.X-1"]]);
  assert.deepEqual(first.signatures, { main: 62, daily: 27000, bytecode: 335, published: "2026-10-08T00:00:00Z" });
  const tr = w.fs.verdictNotes({ captureSha: t });
  if (!tr.ok) return assert.fail(`no notes (${tr.code})`);
  const tn = tr.notes[0];
  if (!tn) return assert.fail("a note");
  assert.deepEqual([tn.result, tn.reason], ["not_scanned", "SIGNATURES_STALE"]);
  /* refusals */
  for (const bad of [sha("never held"), "zz", null]) {
    const x = w.fs.verdictNotes({ captureSha: bad, viewer: "member:m1" });
    if (x.ok) return assert.fail(`${bad}: answered its notes`);
    assert.equal(x.code, "FILE_NOT_HELD");
    assert.deepEqual({ check: x.check, translation: x.translation }, row("FILE_NOT_HELD"));
  }
  /* sight: a capture homed in a project m2 does not take part in */
  w.project("PROJ-1", "m1");
  w.home(s, "INFO-P", { project: "PROJ-1" });
  assert.equal(w.fs.verdictNotes({ captureSha: s, viewer: "member:m1" }).ok, true);
  const hidden = w.fs.verdictNotes({ captureSha: s, viewer: "member:m2" });
  /* K2098: exactly as an absent one, so a hidden capture cannot be told from one never held */
  const never = w.fs.verdictNotes({ captureSha: sha("never held either"), viewer: "member:m2" });
  if (hidden.ok) return assert.fail("a hidden capture's notes were answered");
  assert.equal(hidden.code, "FILE_NOT_HELD");
  assert.deepEqual({ ...hidden, captureSha: null }, { ...never, captureSha: null });
  assert.equal(codeOf(w.fs.verdictNotes({ captureSha: s, viewer: "" })), "FILE_NOT_HELD", "an unstamped viewer sees nothing");
  /* D54 (membership R43, R44): PROJ-1 has no visibility recorded, so it is hidden; an administrator, the founder included,
     neither invited nor joined to it sees it at EXISTENCE only, never a capture inside it: exactly as an absent one */
  for (const admin of ["member:boss", "admin", "member:admin"]) {
    const x = w.fs.verdictNotes({ captureSha: s, viewer: admin });
    if (x.ok) return assert.fail(`${admin} was answered the notes`);
    assert.equal(x.code, "FILE_NOT_HELD", `${admin} is neither invited nor joined to the hidden project`);
    assert.deepEqual({ ...x, captureSha: null }, { ...w.fs.verdictNotes({ captureSha: sha("never held either"), viewer: admin }), captureSha: null });
  }
  /* negative controls: the same administrator sees the capture once joined to the hidden project, and sees a capture in a
     discoverable project it takes no part in (discoverable projects unchanged by D54); a member outside the
     discoverable project still does not see inside it (EXISTENCE never widens a read) */
  w.exec(`INSERT INTO project_participants (project_id, member_id, state, created, updated) VALUES ('PROJ-1', 'boss', 'joined', '2026-01-01', '2026-01-01')`);
  assert.equal(w.fs.verdictNotes({ captureSha: s, viewer: "member:boss" }).ok, true, "an administrator joined to the hidden project sees its capture");
  assert.equal(codeOf(w.fs.verdictNotes({ captureSha: s, viewer: "admin" })), "FILE_NOT_HELD", "the founder, not joined, still does not");
  w.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
          VALUES ('PROJ-2', 'project', 'g', 'p', 'active', '2026-01-01', '2026-01-01', 'x', 1)`);
  const created = w.membership.projectCreated({ projectId: "PROJ-2", ownerId: "m1", visibility: "discoverable", by: "m1" });
  assert.equal("setting" in created ? created.setting : undefined, "discoverable");
  w.home(t, "INFO-Q", { project: "PROJ-2" });
  for (const admin of ["member:boss", "admin"])
    assert.equal(w.fs.verdictNotes({ captureSha: t, viewer: admin }).ok, true, `${admin} sees a capture in a discoverable project`);
  assert.equal(codeOf(w.fs.verdictNotes({ captureSha: t, viewer: "member:m2" })), "FILE_NOT_HELD", "a member outside it does not");
});

test("R3: notes are append-only — no act of this module changes or removes one (scan, hold, release, render, re-scan), a re-scan adds one, and `unknown`, `suspicious` and `not_scanned` are never read as clean (no path opens the original on them)", async () => {
  /** @type {ScriptVerdict} */
  let verdict = { result: "found", findings: ["Win.Trojan.Agent-1"] };
  const w = world({ scan: { clamav: () => verdict } });
  const s = await w.capture(pdf(false, "x"));
  await w.fs.scanBatch({});
  const before = w.rows("SELECT * FROM fs_notes ORDER BY seq");
  w.fs.releaseScanHold({ captureSha: s, by: "m1", reason: "a" });
  w.fs.releaseScanHold({ captureSha: s, by: "m2", reason: "b" });
  await w.fs.renderBatch({});
  w.tick(RESCAN_INTERVAL_MS + 1);
  verdict = { result: "clean" };
  await w.fs.scanBatch({});
  const after = w.rows("SELECT * FROM fs_notes ORDER BY seq");
  assert.deepEqual(after.slice(0, before.length), before, "every earlier note unchanged");
  assert.equal(after.length, before.length + 1, "the re-scan added one");
  /* never read as clean: a file whose only ClamAV notes are unknown, suspicious or not_scanned is not opened as clean */
  for (const result of ["unknown", "suspicious", "not_scanned"]) {
    const v = world({ scan: { clamav: () => ({ result, ...(result === "not_scanned" ? { reason: "SIGNATURES_ABSENT" } : {}), findings: result === "suspicious" ? ["Heuristics.X"] : [] }) } });
    const f = await v.capture(pdf(true, result));
    await v.fs.scanBatch({});
    const o = await v.fs.openOriginal({ captureSha: f, viewer: "member:m1", warned: { own_device: true, no_macros: true } });
    assert.ok(!(o instanceof Response), `${result}: the warned path does not open on it`);
    assert.ok(["NOT_SCANNED", "SCAN_PENDING"].includes(o.code), `${result}: ${o.code}`);
    assert.equal((await v.fs.originalState({ captureSha: f, viewer: "member:m1" })).path === "deeper", false);
  }
});

test("R21: the constants, exported by name: RESCAN_INTERVAL_MS 604,800,000; DEEPER_CHECK_FRESH_MS 86,400,000; DEEPER_CHECKS_PER_MONTH 900 (a tool's default monthlyLimit); FILE_SAFETY_POLL_MS 300,000 and REPUTATION_REFRESH_MS 21,600,000 (R39); SCAN_BATCH_MAX and LOG_COUNT_KINDS, file-scanner's own", async () => {
  assert.equal(RESCAN_INTERVAL_MS, 604_800_000);
  assert.equal(DEEPER_CHECK_FRESH_MS, 86_400_000);
  assert.equal(DEEPER_CHECKS_PER_MONTH, 900);
  assert.equal(FILE_SAFETY_POLL_MS, 300_000);
  assert.equal(REPUTATION_REFRESH_MS, 21_600_000);
  assert.equal(SCAN_BATCH_MAX, SCANNER_LIMITS.SCAN_BATCH_MAX);
  assert.equal(LOG_COUNT_KINDS, SCANNER_LIMITS.LOG_COUNT_KINDS);
  assert.equal(RESCAN_INTERVAL_MS, 7 * DAY);
  /* DEEPER_CHECKS_PER_MONTH is the default allowance of a tool added without one */
  const w = world();
  const id = await w.tool("scanii");
  const tools = w.fs.securityTools({ viewer: "member:boss" });
  if (!tools.ok) return assert.fail(`no tools (${tools.code})`);
  assert.equal(tools.tools.find((t) => t.tool_id === id)?.monthly_limit, DEEPER_CHECKS_PER_MONTH);
  assert.ok(T0 > 0 && enc("x").length === 1);
});
