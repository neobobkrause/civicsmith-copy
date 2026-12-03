/* file-safety R11, R12, R43, R33, R37: the safe view, its render, the safe copy, and that neither is ever a capture. At the
   module's interface, over provenance's real tables (R37 reads them) and the scripted renderer and CDR tool. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { filedWorld as world, pdf, sha, enc, T0 } from "./fixture.mjs";
import { makeZip } from "../../make-zip.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { FILE_SAFETY_CHECKS, FILE_SAFETY_POLL_MS, derivedKey, fileSafetyOps, readingStatement } from "../../../src/file-safety/index.mjs";
/** @import { CheckCode, FileSafetyRefusal } from "../../../src/file-safety/index.mjs" */
/** @import { BucketCall, ScriptVerdict } from "./fixture.mjs" */

/** An answer of this module's acts (its refusal, a served file, or what it did), or null. @typedef {{readonly ok?: unknown} | null} Answer */

/** @param {CheckCode} code */
const row = (code) => ({ check: FILE_SAFETY_CHECKS[code].check, translation: FILE_SAFETY_CHECKS[code].translation });
/** The members of an answer as reading them gives them: undefined when the answer holds none (or is null).
 *  @param {Answer} r @returns {{ok: unknown, code: unknown, check: unknown, translation: unknown, detail: unknown, status: unknown}} */
const said = (r) => (r === null ? { ok: undefined, code: undefined, check: undefined, translation: undefined, detail: undefined, status: undefined }
  : { ok: "ok" in r ? r.ok : undefined, code: "code" in r ? r.code : undefined, check: "check" in r ? r.check : undefined,
      translation: "translation" in r ? r.translation : undefined, detail: "detail" in r ? r.detail : undefined,
      status: "status" in r ? r.status : undefined });
/** @param {Answer} r @param {CheckCode} code @returns {asserts r is FileSafetyRefusal} */
function refused(r, code) {
  assert.ok(!(r instanceof Response), `${code}: it served`);
  const a = said(r);
  assert.deepEqual({ code: a.code, check: a.check, translation: a.translation }, { code, ...row(code) });
}
/** The metadata a recorded `put` was handed (asserting the call is one), or undefined when it was handed none.
 *  @param {BucketCall | undefined} c @returns {unknown} */
const metaOf = (c) => {
  assert.ok(c && c[0] === "put");
  const o = c[2];
  assert.ok(o !== undefined);
  return "customMetadata" in o ? o.customMetadata : undefined;
};
/** A row of this module's checks by a code an answer gave, or undefined when no row has that code. @param {unknown} code */
const rowOf = (code) => Object.entries(FILE_SAFETY_CHECKS).find(([k]) => k === code)?.[1];
const XCT = `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>`;
const WB = `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Budget" sheetId="1" r:id="rId1"/></sheets></workbook>`;
const RELS = `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/externalLink" Target="https://evil.example/x" TargetMode="External"/></Relationships>`;
const SHEET = `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1"><v>0.1</v></c><c r="B1"><f>A1*2+WEBSERVICE("https://evil.example")</f><v>99</v></c><c r="C1" t="inlineStr"><is><t>label</t></is></c></row></sheetData></worksheet>`;
const xlsx = () => makeZip([{ name: "[Content_Types].xml", data: XCT }, { name: "xl/workbook.xml", data: WB }, { name: "xl/_rels/workbook.xml.rels", data: RELS }, { name: "xl/worksheets/sheet1.xml", data: SHEET }]);
const CT = `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
const docx = () => makeZip([{ name: "[Content_Types].xml", data: CT }, { name: "word/document.xml", data: `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>hi</w:t></w:r></w:p></w:body></w:document>` }]);

test("R11: `safeView` by route: PDFs and office documents answer the image-only PDF {kind: pdf, derived: true, of, sha256, pages, source_pages, truncated, original} with its bytes; spreadsheets (OOXML, CSV) answer {kind: data, derived: true, of, sheets: [{name, cells: [{ref, value, type}]}], original}, the cached values, no formula computed, no link followed; `original` is R9's answer; NO_SAFE_VIEW, SAFE_VIEW_PENDING, SAFE_VIEW_FAILED with the renderer's reason, RENDERER_ABSENT, and R8's first two", async () => {
  const w = world({ scan: { render: (s) => (s === sha(docx()) ? { code: "RENDER_FAILED", detail: "soffice exited 1" } : enc(`%PDF-1.4 image-only view of ${s}`)) } });
  const p = await w.capture(pdf(true, "doc"));
  refused(await w.fs.safeView({ captureSha: p, viewer: "member:m1" }), "SAFE_VIEW_PENDING");
  await w.fs.renderBatch({});
  const r = await w.fs.safeView({ captureSha: p, viewer: "member:m1" });
  assert.ok(r instanceof Response);
  const body = new Uint8Array(await r.arrayBuffer());
  assert.deepEqual(body, enc(`%PDF-1.4 image-only view of ${p}`));
  assert.equal(r.headers.get("content-type"), "application/pdf");
  /* `?? "null"`: as JSON.parse reads a missing header */
  const d = JSON.parse(r.headers.get("x-file-safety") ?? "null");
  assert.ok(typeof d === "object" && d !== null && "statement" in d && typeof d.statement === "object" && d.statement !== null
            && "words" in d.statement, "the header states the view");
  assert.deepEqual(d, { kind: "pdf", derived: true, of: p, sha256: sha(body), pages: 2, source_pages: 3, truncated: true,
                        statement: { key: "file-safety.index.safe_view_first_pages", pages: 2, source_pages: 3, words: d.statement.words },
                        original: { may_open: true, path: "warned", why: null, reading: readingStatement() } });
  assert.deepEqual(d.original, (({ ok, captureSha, ...x }) => x)(await w.fs.originalState({ captureSha: p, viewer: "member:m1" })));
  assert.deepEqual(w.calls("/render").map((c) => c.body?.route), ["pdf"]);
  /* an office document renders by the office route; the renderer's refusal is stated */
  const o = await w.capture(docx());
  await w.fs.renderBatch({});
  assert.deepEqual(w.calls("/render").map((c) => c.body?.route), ["pdf", "office"]);
  const f = await w.fs.safeView({ captureSha: o, viewer: "member:m1" });
  refused(f, "SAFE_VIEW_FAILED");
  assert.deepEqual([f.renderer_reason, f.renderer_detail], ["RENDER_FAILED", "soffice exited 1"]);
  /* a spreadsheet: its cells as the file holds them */
  const x = await w.capture(xlsx());
  const v = await w.fs.safeView({ captureSha: x, viewer: "member:m1" });
  if (v instanceof Response || !v.ok || v.kind !== "data") assert.fail("expected the data view");
  assert.deepEqual([v.ok, v.kind, v.derived, v.of], [true, "data", true, x]);
  assert.deepEqual(v.sheets, [{ name: "Budget", cells: [{ ref: "A1", value: "0.1", type: "number" }, { ref: "B1", value: "99", type: "number" }, { ref: "C1", value: "label", type: "text" }],
                                rows: { from: 1, to: 1 }, total_rows: 1, truncated: false, next_row: null }]);
  assert.deepEqual([v.sheets_total, v.sheets_truncated], [1, false]);
  assert.deepEqual(v.original, { may_open: true, path: "warned", why: null, reading: readingStatement() }, "the external link makes it high; nothing was followed");
  assert.equal(w.calls("/render").filter((c) => { assert.ok(c.body?.target); return c.body.target.capture_sha === x; }).length, 0, "no render is asked for data");
  const c = await w.capture(enc("year,amount\n2025,310000\n"));
  const cv = await w.fs.safeView({ captureSha: c, viewer: "member:m1" });
  assert.deepEqual("sheets" in cv ? cv.sheets : undefined, [{ name: "csv", cells: [
    { ref: "A1", value: "year", type: "text" }, { ref: "B1", value: "amount", type: "text" }, { ref: "A2", value: "2025", type: "text" }, { ref: "B2", value: "310000", type: "text" }],
    rows: { from: 1, to: 2 }, total_rows: 2, truncated: false, next_row: null }]);
  /* no safe view for another format */
  refused(await w.fs.safeView({ captureSha: await w.capture(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), viewer: "member:m1" }), "NO_SAFE_VIEW");
  refused(await w.fs.safeView({ captureSha: await w.capture(makeZip([{ name: "a", data: "a" }])), viewer: "member:m1" }), "NO_SAFE_VIEW");
  /* R8's first two */
  refused(await w.fs.safeView({ captureSha: sha("nothing"), viewer: "member:m1" }), "FILE_NOT_HELD");
  w.project("PROJ-1", "m1"); w.home(p, "INFO-P", { project: "PROJ-1" });
  assert.equal(said(await w.fs.safeView({ captureSha: p, viewer: "member:m2" })).code, "FILE_NOT_HELD");
  /* no renderer bound */
  const n = world({ bound: false });
  refused(await n.fs.safeView({ captureSha: await n.capture(pdf(false, "n")), viewer: "member:m1" }), "RENDERER_ABSENT");
  refused(await n.fs.renderBatch({}), "RENDERER_ABSENT");
});

test("R12: `renderBatch` renders queued files after their capture, never inside the capture's act; a view is stored under its own digest outside captures/, labelled derived and naming its original, never registered, a capture, graded or chained; a file under a scan hold still gets and serves its safe view; it answers {ok, rendered, failed, none, data, copies: {made, failed, queued}, remaining}, copies.queued the safe copies and remaining the files still queued after the batch", async () => {
  const w = world({ scan: { clamav: () => ({ result: "found", findings: ["Pdf.Exploit.R"] }) } });
  const s = await w.capture(pdf(false, "r"));
  assert.equal(w.calls("/render").length, 0, "nothing renders inside the capture");
  await w.fs.scanBatch({});
  assert.ok((await w.fs.threatOf({ captureSha: s })).scan_hold);
  const b = await w.fs.renderBatch({});
  assert.deepEqual([b.ok, b.rendered, b.failed, b.remaining], [true, 1, 0, 0]);
  const view = sha(enc(`%PDF-1.4 safe view of ${s}`));
  const put = w.bucket.calls.find((c) => c[0] === "put" && c[1] === derivedKey("bio", view));
  assert.ok(put, "stored under its own digest outside captures/");
  assert.equal(put[1], `bio/derived/${view}`);
  assert.deepEqual(metaOf(put), { derived: "true", of: s, kind: "safe-view" });
  assert.equal(w.bucket.held.has(`bio/captures/${view}`), false);
  assert.equal(said(await w.fs.safeView({ captureSha: s, viewer: "member:m1" })).status, 200, "served under the hold");
  assert.equal(w.row("SELECT COUNT(*) AS n FROM captured_locators WHERE capture_sha = ?", view)?.n, 0);
  assert.equal(w.row("SELECT COUNT(*) AS n FROM register WHERE capture_sha = ?", view)?.n, 0);
  assert.equal(w.row("SELECT COUNT(*) AS n FROM fs_files WHERE capture_sha = ?", view)?.n, 0, "not queued as a capture");
  assert.equal(w.prov.captureGrade(view).route, "unrecorded", "never graded by a route");
  /* rendered once: a second batch asks nothing */
  await w.fs.renderBatch({});
  assert.equal(w.calls("/render").length, 1);
  /* the whole answer: what is left after a batch, views and copies */
  const k = world({ scan: { render: (x) => (x === sha(pdf(false, "k3")) ? { code: "RENDER_FAILED" } : enc(`%PDF-1.4 view ${x}`)) } });
  const ct = await k.tool("glasswall-halo", { config: { host: "halo.example.org" } });
  k.exec("UPDATE fs_tools SET use = 'routine' WHERE tool_id = ?", ct);
  /* queued a second apart, so the queue's order is the capture's */
  for (const bytes of [pdf(false, "k1"), pdf(false, "k2"), pdf(false, "k3"), enc("a,b\n1,2\n"), new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7])]) {
    await k.capture(bytes); k.tick(1000);
  }
  /* R12 (G136b): one render is begun per tick; a file that takes no renderer (cells, no route) does not use the tick */
  const first = await k.fs.renderBatch({ limit: 2 });
  assert.deepEqual(Object.keys(first).sort(), ["copies", "data", "failed", "none", "ok", "remaining", "rendered"]);
  assert.deepEqual(first, { ok: true, rendered: 1, failed: 0, none: 0, data: 0, copies: { made: 2, failed: 0, queued: 3 }, remaining: 4 });
  const second = await k.fs.renderBatch({ limit: 10 });
  assert.deepEqual(second, { ok: true, rendered: 1, failed: 0, none: 0, data: 0, copies: { made: 3, failed: 0, queued: 0 }, remaining: 3 });
  const third = await k.fs.renderBatch({ limit: 10 });
  assert.deepEqual(third, { ok: true, rendered: 0, failed: 1, none: 0, data: 0, copies: { made: 0, failed: 0, queued: 0 }, remaining: 2 });
  const fourth = await k.fs.renderBatch({ limit: 10 });
  assert.deepEqual(fourth, { ok: true, rendered: 0, failed: 0, none: 1, data: 1, copies: { made: 0, failed: 0, queued: 0 }, remaining: 0 });
  assert.deepEqual(await k.fs.renderBatch({}), { ok: true, rendered: 0, failed: 0, none: 0, data: 0, copies: { made: 0, failed: 0, queued: 0 }, remaining: 0 });
});

test("R33 (K1929 (4); N753): `requestSafeCopy` asks the first on CDR tool for a rebuilt file, stored under its own digest outside captures/ naming its original and the tool, never registered, a capture, graded or chained; then scanned by ClamAV with a copy note; `safeCopy` answers {kind: copy, derived: true, of, sha256, content_type, removed, tool, original} and its bytes, or NO_SAFE_COPY, SAFE_COPY_PENDING, SAFE_COPY_FAILED with the tool's reason, SAFE_COPY_WITHHELD when its ClamAV note is not clean, and R8's first two; it opens for a high file without a deeper check and under a scan hold; a routine CDR tool queues every file; the copy's scan reads it where it is stored (file-scanner R2's area derived), a clean verdict releasing it and a found, unknown or not_scanned one withholding it", async () => {
  /** @type {ScriptVerdict} */
  let copyScan = { result: "clean" };
  /** @type {string | null} */
  let holdThis = null;
  const w = world({ scan: { clamav: (x) => (x === holdThis ? { result: "found", findings: ["Pdf.Exploit.H"] } : { result: "clean" }), copyScan: () => copyScan, cdr: (s) => (s === sha(pdf(true, "unsupported")) ? { code: "CDR_UNSUPPORTED_TYPE" } : { bytes: enc(`rebuilt ${s}`), removed: ["javascript", "open-action"] }) } });
  const s = await w.capture(pdf(true, "copy"));
  refused(await w.fs.requestSafeCopy({ captureSha: s, viewer: "member:m1" }), "NO_SAFE_COPY");
  refused(await w.fs.safeCopy({ captureSha: s, viewer: "member:m1" }), "NO_SAFE_COPY");
  const tool = await w.tool("glasswall-halo", { config: { host: "halo.example.org" } });
  refused(await w.fs.safeCopy({ captureSha: s, viewer: "member:m1" }), "SAFE_COPY_PENDING");
  assert.deepEqual(await w.fs.requestSafeCopy({ captureSha: s, viewer: "member:m1" }), { ok: true, captureSha: s, state: "done" });
  const r = await w.fs.safeCopy({ captureSha: s, viewer: "member:m1" });
  assert.ok(r instanceof Response);
  const bytes = new Uint8Array(await r.arrayBuffer());
  assert.deepEqual(bytes, enc(`rebuilt ${s}`));
  const d = JSON.parse(r.headers.get("x-file-safety") ?? "null");
  assert.deepEqual(d, { kind: "copy", derived: true, of: s, sha256: sha(bytes), content_type: "application/pdf", removed: ["javascript", "open-action"],
                        tool: "glasswall-halo", original: { may_open: true, path: "warned", why: null, reading: readingStatement() } });
  const put = w.bucket.calls.find((c) => c[0] === "put" && c[1] === derivedKey("bio", sha(bytes)));
  assert.deepEqual(metaOf(put), { derived: "true", of: s, kind: "safe-copy", tool: "glasswall-halo" });
  /* scanned by ClamAV where it is stored, the derived area (file-scanner R2): the copy note, beside the original's notes */
  const scan = w.calls("/scan").find((c) => { assert.ok(c.body?.targets); return c.body.targets.some((t) => t.area === "derived"); });
  assert.deepEqual(scan?.body, { store: "bio", targets: [{ capture_sha: sha(bytes), parts: null, area: "derived" }] });
  const notes = w.fs.verdictNotes({ captureSha: s });
  if (!notes.ok) assert.fail(JSON.stringify(notes));
  assert.deepEqual(notes.notes.filter((n) => n.kind === "copy").map((n) => [n.tool, n.result]), [["clamav", "clean"]]);
  /* never a capture, never graded */
  assert.equal(w.row("SELECT COUNT(*) AS n FROM captured_locators WHERE capture_sha = ?", sha(bytes))?.n, 0);
  assert.equal(w.prov.homeOf(sha(bytes)), null);
  assert.equal(w.row("SELECT COUNT(*) AS n FROM fs_files WHERE capture_sha = ?", sha(bytes))?.n, 0);
  /* under a scan hold it stays available */
  holdThis = s;
  await w.fs.scanBatch({});
  assert.ok((await w.fs.threatOf({ captureSha: s })).scan_hold);
  assert.equal(said(await w.fs.safeCopy({ captureSha: s, viewer: "member:m1" })).status, 200);
  /* the tool's refusal is stated */
  const u = await w.capture(pdf(true, "unsupported"));
  assert.equal((await w.fs.requestSafeCopy({ captureSha: u, viewer: "member:m1" })).state, "failed");
  const f = await w.fs.safeCopy({ captureSha: u, viewer: "member:m1" });
  refused(f, "SAFE_COPY_FAILED");
  assert.equal(f.tool_reason, "CDR_UNSUPPORTED_TYPE");
  /* (N753) withheld while its ClamAV note is not clean: a not_scanned or unknown verdict, and a found one */
  /** @type {[string, ScriptVerdict][]} */
  const withheld = [["ns", { result: "not_scanned", reason: "SIGNATURES_STALE" }], ["unk", { result: "unknown", detail: "LIMIT:x" }]];
  for (const [tag, v] of withheld) {
    copyScan = v;
    const h = await w.capture(pdf(true, `withheld ${tag}`));
    assert.equal((await w.fs.requestSafeCopy({ captureSha: h, viewer: "member:m1" })).state, "withheld", tag);
    refused(await w.fs.safeCopy({ captureSha: h, viewer: "member:m1" }), "SAFE_COPY_WITHHELD");
  }
  copyScan = { result: "found", findings: ["Pdf.Trojan.Copy"] };
  const fd = await w.capture(pdf(true, "copyfound"));
  await w.fs.requestSafeCopy({ captureSha: fd, viewer: "member:m1" });
  refused(await w.fs.safeCopy({ captureSha: fd, viewer: "member:m1" }), "SAFE_COPY_WITHHELD");
  assert.equal((await w.fs.threatOf({ captureSha: fd })).scan_hold, null, "a copy's finding holds the copy back, not the original");
  /* R8's first two */
  refused(await w.fs.safeCopy({ captureSha: sha("x"), viewer: "member:m1" }), "FILE_NOT_HELD");
  refused(await w.fs.requestSafeCopy({ captureSha: sha("x"), viewer: "member:m1" }), "FILE_NOT_HELD");
  w.project("PROJ-1", "m1"); w.home(s, "INFO-P", { project: "PROJ-1" });
  assert.equal(said(await w.fs.safeCopy({ captureSha: s, viewer: "member:m2" })).code, "FILE_NOT_HELD");
  assert.ok(tool);
  /* a routine CDR tool queues every captured file, made at the render wake (R32). No catalogued CDR descriptor states
     the organization's own servers as its recipient today (reported to BOB), so the tool's use is set as R28 would
     record it for one that did. */
  const k = world({ scan: { copyScan: () => ({ result: "clean" }) } });
  const ct = await k.tool("glasswall-halo", { config: { host: "halo.example.org" } });
  k.exec("UPDATE fs_tools SET use = 'routine' WHERE tool_id = ?", ct);
  const q1 = await k.capture(pdf(false, "q1")), q2 = await k.capture(pdf(false, "q2"));
  assert.deepEqual(k.rows("SELECT capture_sha, state FROM fs_copies ORDER BY capture_sha").map((x) => [x.capture_sha, x.state]),
                   [[q1, "queued"], [q2, "queued"]].sort());
  const rb = await k.fs.renderBatch({});
  assert.deepEqual(rb.copies, { made: 2, failed: 0, queued: 0 });
  assert.equal(said(await k.fs.safeCopy({ captureSha: q1, viewer: "member:m1" })).status, 200);
});

test("R37: a safe view and a safe copy are never a capture: provenance holds no register row, receipt or chain naming their digests, so nothing can cite them", async () => {
  const w = world({ scan: { copyScan: () => ({ result: "clean" }) } });
  const s = await w.capture(pdf(true, "x"));
  w.home(s, "INFO-1");
  await w.tool("glasswall-halo", { config: { host: "halo.example.org" } });
  await w.fs.renderBatch({});
  await w.fs.requestSafeCopy({ captureSha: s, viewer: "member:m1" });
  const view = w.row("SELECT render_sha FROM fs_files WHERE capture_sha = ?", s)?.render_sha;
  const copy = w.row("SELECT copy_sha FROM fs_copies WHERE capture_sha = ?", s)?.copy_sha;
  assert.ok(view && copy && view !== copy);
  assert.ok(typeof view === "string" && typeof copy === "string", "digests");
  const prov = JSON.stringify([w.rows("SELECT * FROM register"), w.rows("SELECT * FROM captured_locators"), w.prov.receipts({}).rows]);
  for (const d of [view, copy]) {
    assert.doesNotMatch(prov, new RegExp(d), "no register row or receipt names it");
    assert.equal(w.prov.homeOf(d), null);
    assert.deepEqual(w.prov.registerHolds({ sha: d }), { ok: true, sha: d, asked: true, registered: false, acquired: false });
    assert.equal(w.prov.versionChain ? (w.prov.versionChain({ addressNorm: `https://files.example/${d.slice(0, 12)}` }).count ?? 0) : 0, 0);
  }
  /* negative control: the original is named there */
  assert.match(prov, new RegExp(s));
});

test("R43 (T47; N941, K231): with a renderer bound, a render queue that cannot be read (the files queued to render, or the safe copies queued) answers RENDER_QUEUE_UNREADABLE and its row C-140.43 (where renderBatch > is-render-queue-readable, members' words), never RENDERER_ABSENT; it renders, copies and counts nothing and answers no count; its detail names your group's Civicsmith and none of copy, instance, plane or server; the files are read again on the next round (the render wake a poll after it); a fault once rendering began answers the same code with what was done; control: with no renderer bound, RENDERER_ABSENT as before", async () => {
  const COUNTS = ["rendered", "failed", "none", "data", "copies", "remaining"];
  assert.deepEqual({ ...FILE_SAFETY_CHECKS.RENDER_QUEUE_UNREADABLE }, { check: "C-140.43",
    where: "src/file-safety/index.mjs renderBatch > is-render-queue-readable",
    translation: word("refusal.RENDER_QUEUE_UNREADABLE") });
  const w = world({ scan: { copyScan: () => ({ result: "clean" }) } });
  const ct = await w.tool("glasswall-halo", { config: { host: "halo.example.org" } });
  w.exec("UPDATE fs_tools SET use = 'routine' WHERE tool_id = ?", ct);
  const s = await w.capture(pdf(false, "queued"));
  /** @param {unknown} r @param {string} what */
  const unreadable = (r, what) => {
    assert.ok(!(r instanceof Response), what);
    /* the route answers unknown (fileSafetyOps); a primitive's members read undefined, which the comparison below refuses */
    if (typeof r !== "object") assert.fail(what);
    const a = said(r);
    assert.deepEqual({ ok: a.ok, code: a.code, check: a.check, translation: a.translation },
                     { ok: false, code: "RENDER_QUEUE_UNREADABLE", ...row("RENDER_QUEUE_UNREADABLE") }, what);
    /* assert.match refuses a detail that is not a string */
    const detail = a.detail;
    if (typeof detail !== "string") assert.fail(what);
    assert.match(detail, /^Your team's Civicsmith /, what);
    assert.doesNotMatch(detail, /copy|instance|plane|server/i, `${what}: ${detail}`);
  };
  /* the files queued to render cannot be read */
  w.exec("ALTER TABLE fs_files RENAME TO fs_files_away");
  const a = await w.fs.renderBatch({});
  unreadable(a, "views");
  for (const k of COUNTS) assert.equal(k in a, false, `no count: ${k}`);
  assert.deepEqual([w.calls("/render").length, w.calls("/provider/cdr").length], [0, 0], "nothing rendered or copied");
  assert.equal(w.row("SELECT state FROM fs_copies WHERE capture_sha = ?", s)?.state, "queued", "the copy still waits");
  /* the next round: the wake a poll after the batch, never null while it waits */
  const last = w.clock.now;
  assert.equal(w.fs.renderWake(last), last + FILE_SAFETY_POLL_MS);
  /* the safe copies queued cannot be read, the files can: nothing is rendered either */
  w.exec("ALTER TABLE fs_files_away RENAME TO fs_files");
  w.exec("ALTER TABLE fs_copies RENAME TO fs_copies_away");
  const b = await w.fs.renderBatch({});
  unreadable(b, "copies");
  for (const k of COUNTS) assert.equal(k in b, false, `no count: ${k}`);
  assert.equal(w.calls("/render").length, 0, "nothing rendered");
  assert.equal(w.row("SELECT render_state FROM fs_files WHERE capture_sha = ?", s)?.render_state, "queued");
  /* through its route too */
  const renderbatch = fileSafetyOps(w.fs, new URL("http://x/renderbatch"), {}, w.env).renderbatch;
  assert.ok(renderbatch, "the route");
  unreadable(await renderbatch(), "route");
  /* read again on the next round: readable once more, the batch renders and copies */
  w.exec("ALTER TABLE fs_copies_away RENAME TO fs_copies");
  w.tick(FILE_SAFETY_POLL_MS);
  const c = await w.fs.renderBatch({});
  if (!c.ok) assert.fail(JSON.stringify(c));
  assert.deepEqual([c.ok, c.rendered, c.copies.made, c.remaining], [true, 1, 1, 0]);
  assert.equal(w.fs.renderWake(w.clock.now), null, "nothing left: no wake");
  /* a fault once rendering began: the same code, with what was done as numbers, never null */
  const f = world();
  const one = await f.capture(pdf(false, "one")); f.tick(1000);
  await f.capture(pdf(false, "two"));
  const put = f.bucket.put.bind(f.bucket);
  let puts = 0;
  f.bucket.put = async (k, ...rest) => { if (k.includes("/derived/") && ++puts > 1) throw new Error("bucket refused"); return put(k, ...rest); };
  assert.equal((await f.fs.renderBatch({})).rendered, 1, "one render is begun per tick");
  const g = await f.fs.renderBatch({});
  unreadable(g, "after some were rendered");
  assert.deepEqual([g.rendered, g.copies_made], [0, 0]);
  assert.equal(f.row("SELECT render_state FROM fs_files WHERE capture_sha = ?", one)?.render_state, "done");
  assert.equal(f.row("SELECT COUNT(*) AS n FROM fs_files WHERE render_state = 'queued'")?.n, 1, "the rest wait for the next round");
  /* control: with no renderer bound, RENDERER_ABSENT as before, its row unmoved */
  const n = world({ bound: false });
  await n.capture(pdf(false, "unbound"));
  n.exec("DROP TABLE fs_files");
  const r = await n.fs.renderBatch({});
  assert.deepEqual({ code: r.code, check: r.check, where: rowOf(r.code)?.where },
                   { code: "RENDERER_ABSENT", check: "C-140.13", where: "src/file-safety/index.mjs renderBatch > is-renderer-bound" });
  assert.equal(n.fs.renderWake(T0), null, "no renderer bound: no wake");
});
