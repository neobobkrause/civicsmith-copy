/* file-safety R13, R14, R36: the deeper check a member asks for, what it runs and how it ends, and the wake that drives
   it. At the module's interface, over the scripted scanner and tools (fixture.mjs). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { filedWorld as world, pdf, sha } from "./fixture.mjs";
import { makeZip } from "../../make-zip.mjs";
import { FILE_SAFETY_CHECKS } from "../../../src/file-safety/index.mjs";
/** @import { CheckCode, Note, Fields } from "../../../src/file-safety/index.mjs" */
/** @import { SqlRow } from "../../../src/membership/index.mjs" */
/** @import { World, ScannerCall, SentBody, SentTarget, ScriptEngineVerdict } from "./fixture.mjs" */
/** @import { ZipEntry } from "../../make-zip.mjs" */

/** @param {CheckCode} code */
const row = (code) => ({ check: FILE_SAFETY_CHECKS[code].check, translation: FILE_SAFETY_CHECKS[code].translation });
const CT = `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
/** @param {ZipEntry[]} extra @returns {Uint8Array} */
const docx = (extra) => makeZip([{ name: "[Content_Types].xml", data: CT }, { name: "word/document.xml", data: `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>hi</w:t></w:r></w:p></w:body></w:document>` }, ...extra]);
/** The capture's last deeper note (reading `.notes` of a refusal, or a member of no note, failed the test before as now).
 *  @param {World} w @param {string} s @returns {Note} */
const deeperNote = (w, s) => {
  const r = w.fs.verdictNotes({ captureSha: s });
  if (!r.ok) assert.fail(`verdictNotes refused: ${r.code}`);
  const n = r.notes.filter((n) => n.kind === "deeper").at(-1);
  assert.ok(n, "a deeper note");
  return n;
};
/** Whether a value is a list. @param {unknown} x @returns {x is ReadonlyArray<unknown>} */
const isList = (x) => Array.isArray(x);
/** Whether a value has members to read. @param {unknown} x @returns {x is Fields} */
const isFields = (x) => typeof x === "object" && x !== null;
/** A deeper note's checks, each read by its members (the module states `Note.checks` as `unknown`).
 *  @param {Note} n @returns {ReadonlyArray<Fields>} */
const checksOf = (n) => {
  const c = n.checks;
  assert.ok(isList(c) && c.every(isFields), "a deeper note's checks are a list of records");
  return c;
};
/** `r.code` as the language reads it: the member when the answer has one, else undefined. @param {object} r @returns {unknown} */
const codeOf = (r) => ("code" in r ? r.code : undefined);
/** A call's JSON body (reading a member of a null body failed the test before as now). @param {ScannerCall} c @returns {SentBody} */
const bodyOf = (c) => {
  assert.ok(c.body, `${c.path} was sent a body`);
  return c.body;
};
/** The one target a call sent. @param {ScannerCall} c @returns {SentTarget} */
const targetOf = (c) => {
  const t = bodyOf(c).target;
  assert.ok(t, `${c.path} was sent a target`);
  return t;
};
/** The first of the targets a call sent. @param {ScannerCall} c @returns {SentTarget} */
const firstTarget = (c) => {
  const t = bodyOf(c).targets?.[0];
  assert.ok(t, `${c.path} was sent a first target`);
  return t;
};
/** The first row a statement answers (a member of null failed the test before as now). @param {World} w @param {string} q @returns {SqlRow} */
const rowOf = (w, q) => {
  const r = w.row(q);
  assert.ok(r, `a row for ${q}`);
  return r;
};

test("R13: `requestDeeperCheck` (any member who may see the file) answers {ok, state, check_id}: queued, running, or done with its note; the sight refusal (FILE_NOT_HELD, K2098); NO_OUTSIDE_TOOL when no scan or sandbox tool is on; DEEPER_CHECK_BUDGET_SPENT when every such tool has spent its monthly limit this calendar month (UTC); a check already queued or running answers it; who asked is not kept", async () => {
  const w = world({ scan: { polls: 3 } });
  const s = await w.capture(pdf(true, "d"));
  const ask = (v = "member:m1") => w.fs.requestDeeperCheck({ captureSha: s, viewer: v });
  const none = ask();
  if (none.ok) assert.fail("expected NO_OUTSIDE_TOOL");
  assert.deepEqual({ code: none.code, ...{ check: none.check, translation: none.translation } }, { code: "NO_OUTSIDE_TOOL", ...row("NO_OUTSIDE_TOOL") });
  await w.tool("glasswall-halo", { config: { host: "halo.example.org" } });
  assert.equal(codeOf(ask()), "NO_OUTSIDE_TOOL", "a CDR tool is not a deeper check's");
  const sb = await w.tool("joe-sandbox", { monthlyLimit: 1 });
  const q = ask();
  if (!q.ok) assert.fail(`expected the check queued, not ${q.code}`);
  assert.deepEqual([q.ok, q.state, q.captureSha], [true, "queued", s]);
  assert.match(q.check_id, /^FSD-[0-9a-f]{16}$/);
  assert.deepEqual(ask("member:m2"), q, "already queued: the same check");
  await w.fs.deeperBatch({});
  const running = ask();
  assert.deepEqual([running.state, running.check_id], ["running", q.check_id]);
  /* the sandbox answers on its third poll, each no sooner than its poll_after_ms */
  for (let i = 0; i < 3; i++) { w.tick(61_000); await w.fs.deeperBatch({}); }
  const done = ask();
  if (!done.ok) assert.fail(`expected the check done, not ${done.code}`);
  assert.ok(done.note, "a done check answers its note");
  assert.deepEqual([done.state, done.check_id, done.note.kind, done.note.result], ["done", q.check_id, "deeper", "clean"]);
  /* the sandbox's one use spent its monthly limit: no check can run until the month turns */
  w.tick(1);
  const t = await w.capture(pdf(true, "e"));
  const spent = w.fs.requestDeeperCheck({ captureSha: t, viewer: "member:m1" });
  if (spent.ok) assert.fail("expected DEEPER_CHECK_BUDGET_SPENT");
  assert.deepEqual({ code: spent.code, check: spent.check }, { code: "DEEPER_CHECK_BUDGET_SPENT", check: row("DEEPER_CHECK_BUDGET_SPENT").check });
  w.clock.now = Date.parse("2026-11-01T00:00:01Z");
  assert.equal(w.fs.requestDeeperCheck({ captureSha: t, viewer: "member:m1" }).state, "queued", "a new calendar month");
  /* sight */
  w.project("PROJ-1", "m1"); w.home(s, "INFO-P", { project: "PROJ-1" });
  assert.equal(codeOf(ask("member:m2")), "FILE_NOT_HELD");
  assert.equal(codeOf(w.fs.requestDeeperCheck({ captureSha: sha("none"), viewer: "member:m1" })), "FILE_NOT_HELD");
  /* who asked is not kept */
  assert.doesNotMatch(JSON.stringify(w.rows("SELECT * FROM fs_deeper")), /m1|m2/);
  assert.ok(sb);
});

test("R14: the check runs on the same bytes: the structure check (the reader reads it whole), ClamAV on demand, and every on scan or sandbox tool with budget left, a tool past its limit skipped and named; its note kind deeper lists checks [{check, tool, engine, result, detail}] and its result: clean only when every check that ran is clean and an engine of another family than ClamAV's answered clean; flagged when any found or was suspicious or the structure check flags; incomplete otherwise, which never opens an original; PRIVATE_MODE_NOT_HONOURED switches that tool off and counts as a check that could not run", async () => {
  const verdicts = new Map(/** @type {Array<[string, ScriptEngineVerdict[]]>} */ ([]));
  const w = world({ scan: { provider: { scanii: (s) => verdicts.get(s) || [{ engine: "scanii", result: "clean" }],
                                        "metadefender-core": () => [{ engine: "clamav", result: "clean" }] },
                            sandbox: { "joe-sandbox": (s) => (s === sha(pdf(true, "sus")) ? { result: "suspicious", findings: ["Behaviour.Network"] } : { result: "clean" }) } } });
  /** @param {string} s @returns {Promise<Note>} */
  const run = async (s) => { w.fs.requestDeeperCheck({ captureSha: s, viewer: "member:m1" }); await w.fs.deeperBatch({}); w.tick(61_000); await w.fs.deeperBatch({}); return deeperNote(w, s); };
  await w.tool("scanii");
  /* clean: structure passes, ClamAV clean, scanii (another family) clean */
  const a = await w.capture(pdf(true, "clean"));
  const na = await run(a);
  assert.equal(na.result, "clean");
  assert.deepEqual(checksOf(na).map((c) => [c.check, c.tool, c.engine, c.result]), [["structure", "file-safety", "structure", "clean"], ["clamav", "clamav", "clamav", "clean"], ["scan", "scanii", "scanii", "clean"]]);
  for (const c of checksOf(na)) assert.deepEqual(Object.keys(c).filter((k) => k !== "tool_id").sort(), ["check", "detail", "engine", "result", "tool"]);
  assert.ok(w.calls("/scan").some((c) => firstTarget(c).capture_sha === a), "ClamAV on demand, on the same bytes");
  assert.ok(w.calls("/provider/scan").every((c) => targetOf(c).capture_sha === a));
  /* flagged by the structure check (an OLE object), the safe view staying */
  const o = await w.capture(docx([{ name: "word/embeddings/oleObject1.bin", data: "x" }, { name: "word/activeX/activeX1.xml", data: "<x/>" }]));
  const no = await run(o);
  assert.equal(no.result, "flagged");
  assert.deepEqual(checksOf(no)[0], { check: "structure", tool: "file-safety", engine: "structure", result: "flagged", detail: "ole-object, activex" });
  /* flagged by an outside finding */
  const f = await w.capture(pdf(true, "found"));
  verdicts.set(f, [{ engine: "scanii", result: "found", findings: ["Pdf.Exploit.F"] }]);
  const nf = await run(f);
  assert.deepEqual([nf.result, nf.findings], ["flagged", ["Pdf.Exploit.F"]]);
  /* incomplete: the only other engine is ClamAV's own family (a multi-engine tool's ClamAV) */
  const v = world({ scan: { provider: { "metadefender-core": () => [{ engine: "clamav", result: "clean" }] } } });
  await v.tool("metadefender-core", { config: { host: "md.example.org" } });
  const m = await v.capture(pdf(true, "same family"));
  v.fs.requestDeeperCheck({ captureSha: m, viewer: "member:m1" });
  await v.fs.deeperBatch({});
  assert.equal(deeperNote(v, m).result, "incomplete");
  assert.equal(codeOf(await v.fs.openOriginal({ captureSha: m, viewer: "member:m1", override: true })), "SAFE_VIEW_ONLY", "incomplete never opens an original");
  /* a sandbox's suspicious verdict flags */
  await w.tool("joe-sandbox");
  const su = await w.capture(pdf(true, "sus"));
  const ns = await run(su);
  assert.equal(ns.result, "flagged");
  assert.ok(checksOf(ns).some((c) => c.check === "sandbox" && c.result === "suspicious"));
  /* a tool past its limit is skipped and named */
  w.exec("UPDATE fs_tools SET monthly_limit = 0 WHERE provider_id = 'joe-sandbox'");
  const sk = await w.capture(pdf(true, "skip"));
  const nk = await run(sk);
  assert.ok(checksOf(nk).some((c) => c.check === "sandbox" && c.result === "skipped" && c.detail === "MONTHLY_LIMIT_REACHED"));
  assert.equal(nk.result, "clean", "a skipped tool is named, not a check that could not run");
  /* PRIVATE_MODE_NOT_HONOURED: the tool is switched off, and the check could not run */
  const p = world({ scan: { provider: { scanii: () => ({ code: "PRIVATE_MODE_NOT_HONOURED" }), "metadefender-core": () => [{ engine: "avira", result: "clean" }] } } });
  const pt = await p.tool("scanii");
  await p.tool("metadefender-core", { config: { host: "md.example.org" } });
  const ps = await p.capture(pdf(true, "pm"));
  p.fs.requestDeeperCheck({ captureSha: ps, viewer: "member:m1" });
  await p.fs.deeperBatch({});
  const pn = deeperNote(p, ps);
  assert.equal(pn.result, "incomplete");
  assert.ok(checksOf(pn).some((c) => c.tool === "scanii" && c.result === "not_scanned" && c.detail === "PRIVATE_MODE_NOT_HONOURED"));
  const pTools = p.fs.securityTools({ viewer: "member:boss" });
  if (!pTools.ok) assert.fail(`securityTools refused: ${pTools.code}`);
  const ptTool = pTools.tools.find((t) => t.tool_id === pt);
  assert.ok(ptTool, "the tool is listed");
  assert.equal(ptTool.state, "off");
  /* a check that could not run: no scanner bound for ClamAV */
  const n = world({ bound: false });
  n.exec(`INSERT INTO fs_tools (tool_id, provider_id, kinds, use, state, handling, handling_digest, monthly_limit, added_by, added_at, config, seq)
          VALUES ('t', 'scanii', '["scan"]', 'on_request', 'on', '{}', 'x', 5, 'boss', 'T', '{}', 1)`);
  const nn = await n.capture(pdf(true, "nb"));
  n.fs.requestDeeperCheck({ captureSha: nn, viewer: "member:m1" });
  await n.fs.deeperBatch({});
  const nnn = deeperNote(n, nn);
  assert.equal(nnn.result, "incomplete");
  assert.deepEqual(checksOf(nnn).find((c) => c.check === "clamav"), { check: "clamav", tool: "clamav", engine: "clamav", result: "not_scanned", detail: "SCANNER_ABSENT" });
});

test("R36: `deeperBatch` starts queued checks and asks each running sandbox for its result no sooner than its poll_after_ms, a sandbox note per verdict; a check is done when every check in it has a result; it answers {ok, started, polled, done, running, queued}, running and queued the checks left in each state; checks that cannot be read answer DEEPER_CHECKS_UNREADABLE with its row, starting and asking nothing, never counts of null", async () => {
  const w = world({ scan: { polls: 2, sandbox: { "joe-sandbox": () => ({ result: "clean" }) }, sandboxEngine: { "joe-sandbox": "joe-sandbox" } } });
  await w.tool("joe-sandbox");
  const s = await w.capture(pdf(true, "sb"));
  w.fs.requestDeeperCheck({ captureSha: s, viewer: "member:m1" });
  const b1 = await w.fs.deeperBatch({});
  assert.deepEqual([b1.started, b1.polled, b1.done, b1.running, b1.queued], [1, 0, [], 1, 0]);
  assert.equal(w.calls("/provider/sandbox").length, 1);
  /* not yet: poll_after_ms has not passed */
  w.tick(30_000);
  assert.equal((await w.fs.deeperBatch({})).polled, 0);
  assert.equal(w.calls("/provider/sandbox/result").length, 0);
  /* the first poll answers running; the second, a minute later, done */
  w.tick(31_000);
  const b2 = await w.fs.deeperBatch({});
  if (!b2.ok) assert.fail(`deeperBatch refused: ${b2.code}`);
  assert.deepEqual([b2.polled, b2.done.length, b2.running], [1, 0, 1]);
  w.tick(61_000);
  const b3 = await w.fs.deeperBatch({});
  if (!b3.ok) assert.fail(`deeperBatch refused: ${b3.code}`);
  assert.deepEqual([b3.polled, b3.done.length, b3.running], [1, 1, 0]);
  assert.deepEqual(w.calls("/provider/sandbox/result").map((c) => Object.keys(bodyOf(c)).sort()), [["submitted_at", "tool", "vendor_ref"], ["submitted_at", "tool", "vendor_ref"]]);
  const vn = w.fs.verdictNotes({ captureSha: s });
  if (!vn.ok) assert.fail(`verdictNotes refused: ${vn.code}`);
  const notes = vn.notes;
  assert.deepEqual(notes.filter((n) => n.kind === "sandbox").map((n) => [n.tool, n.result, n.vendor_ref]), [["joe-sandbox", "clean", `ref-${s.slice(0, 8)}`]]);
  const last = notes.at(-1);
  assert.ok(last, "a last note");
  assert.equal(last.kind, "deeper");
  const done0 = b3.done[0];
  assert.ok(done0, "a done check");
  assert.equal(done0.check_id, rowOf(w, "SELECT check_id FROM fs_deeper").check_id);
  assert.equal(rowOf(w, "SELECT state FROM fs_deeper").state, "done");
  assert.deepEqual(Object.keys(b3).sort(), ["done", "ok", "polled", "queued", "running", "started"]);
  /* running and queued: the checks left in each state, beyond the batch's limit */
  const t1 = await w.capture(pdf(true, "q1")), t2 = await w.capture(pdf(true, "q2"));
  w.fs.requestDeeperCheck({ captureSha: t1, viewer: "member:m1" }); w.fs.requestDeeperCheck({ captureSha: t2, viewer: "member:m1" });
  const b4 = await w.fs.deeperBatch({ limit: 1 });
  assert.deepEqual([b4.ok, b4.started, b4.polled, b4.done, b4.running, b4.queued], [true, 1, 0, [], 1, 1]);
  /* unreadable checks: refused with its row, nothing started or asked, no count null */
  assert.ok(w.scanner, "the world is bound");
  const calls = w.scanner.calls.length;
  w.exec("UPDATE fs_deeper SET pending = 'not json' WHERE state = 'running'");
  const u = await w.fs.deeperBatch({});
  if (u.ok) assert.fail("expected DEEPER_CHECKS_UNREADABLE");
  assert.deepEqual({ ok: u.ok, code: u.code, check: u.check, translation: u.translation },
                   { ok: false, code: "DEEPER_CHECKS_UNREADABLE", ...row("DEEPER_CHECKS_UNREADABLE") });
  assert.equal(w.scanner.calls.length, calls, "nothing was asked");
  assert.equal(rowOf(w, "SELECT COUNT(*) AS n FROM fs_deeper WHERE state = 'queued'").n, 1, "nothing was started");
  for (const k of ["started", "polled", "running", "queued"]) assert.equal(k in u, false, k);
  w.exec("DROP TABLE fs_deeper");
  assert.equal(codeOf(await w.fs.deeperBatch({})), "DEEPER_CHECKS_UNREADABLE");
});
