/* extraction: the re-read, `op=pdfstructure` (R31–R35, R47), at the module's interface: `Extraction#pdfStructure` (the
   Durable Object half) and `pdfStructureOp` (the control plane's handler), over a stored capture and its reading, with
   scripted fleet members and a scripted pdf entry. Each test names the requirement ids it checks in its title. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, bundle, hold, member, withEntry, i2, noText, folio, unreadImage, ocrAnswer, calibration, pageUnits } from "./fixture.mjs";
// fixtures-contract: store-assembly job-registrar
import { jobRegistrarStub } from "../../job-registrar-stub.mjs";
import { needsTier3 } from "../../../src/reading-pipeline/index.mjs";
import { REEXTRACT_CHECKS } from "../../../src/extraction/index.mjs";
import { pdfStructureOp, extractionOp, EXTRACTION_OPS } from "../../../src/extraction/ops.mjs";
import { evidenceAbsent } from "../../../src/capture/ops.mjs";
import { unregisterFormat, registerFormat, getFormat } from "../../../src/formats.mjs";
import { notAPdf } from "../pdf-reader/fixtures.mjs";
import { memberRefusal } from "../../../../ocr-worker/test/fixtures.mjs";
/** @import { FreshStore, FixtureEnv, FixtureCalibration, TestEntry, I2Text } from "./fixture.mjs" */
/** @import { JobRegistrarStub } from "../../job-registrar-stub.mjs" */
/** @import { Fields, ReadingFields, PdfStructureCall, OpAnswer } from "../../../src/extraction/index.mjs" */
/** @import { MemberReply } from "./fixture.mjs" */

/**
 * A stored reading as these tests read it back: this module's own row, decoded.
 * @typedef {{content_type?: unknown, at?: unknown, page_count?: unknown, container_extent?: unknown, provenance: {scheme?: unknown},
 *            reextracted: {by?: unknown, via?: unknown, calibration?: unknown}, text_tier?: unknown, page_boxes?: unknown,
 *            text_chars?: unknown, text_glyphs?: unknown, text_undetermined?: unknown, metadata?: unknown}} StoredReading
 */
/** @param {FreshStore} w @param {string} d @returns {StoredReading} */
const storedReading = (w, d) => /** @type {StoredReading} */ (JSON.parse(String(w.one(`SELECT reading FROM readings WHERE capture_sha=?`, d)?.reading)));

/* the real OCR member declining a page it cannot read (its published fixture, K5044); the scripted member hands it on as the JSON it is, a MemberReply */
const PAGE_NOT_LEGIBLE = /** @type {MemberReply} */ (await memberRefusal("PAGE_NOT_LEGIBLE"));

/* reading-pipeline R4: at most 24 calls of the OCR member per request, as its requirement states the bound. */
const OCR_CALLS_PER_REQUEST = 24;

/** @param {I2Text} text @param {number} [pages] @returns {TestEntry} */
const pdf = (text, pages) => ({ format: "pdf", structure: async (b) => (new TextDecoder().decode(b).startsWith("%PDF")
  ? { ok: true, text: structuredClone(text), pages: pages ?? (text.pages || []).length, notes: [] }
  : await notAPdf()) });

/* A store holding a capture of `text` in bundle B-1, read once (its reading and whole-page units written, as the reader stores them: one unit per page
   holding text; `tier3_candidate` when a page wants OCR), with test-support's job registrar as the composition's `registerOwe` hook. */
/** @param {I2Text} text @param {{env?: FixtureEnv, cal?: FixtureCalibration, extra?: ReadingFields}} [options] */
async function held(text, { env = {}, cal, extra = {} } = {}) {
  const w = fresh({ env, ...(cal ? { cal } : {}) });
  bundle(w.s, "B-1");
  const d = await hold(w.evidence, "%PDF-1.7 " + Math.random());
  /** @type {ReadingFields} */
  const reading = { content_type: "generic", reader_version: 1, read_from_text: false, found: false, entities: [], facts: {},
                    at: "2026-09-01T00:00:00Z", basis: "b", text_source: null, page_count: Math.max(1, (text.pages || []).length),
                    container_extent: { container: "pdf", levels: ["images"], images: [] },
                    ...(needsTier3(text) ? { tier3_candidate: true } : {}), ...extra };
  w.x.writeReading({ bundleId: "B-1", captureSha: d, reading, textUnits: pageUnits(text) });
  const jobs = jobRegistrarStub();
  w.x.registerOwe(jobs.registerJob);
  return { w, d, jobs };
}
/* (fix round 9, G126b, G126e; R103) the press, `op=pdfstructure&ocr=1`: no OCR call, the pages left owed as one raised `ocr` job; then the ledger's pass
   that job asks for (`readHeld({kind: "ocr", detail})`, as the plane's ledger calls it), which writes by R34's rule. */
/** @param {{w: FreshStore, d: string, jobs: JobRegistrarStub}} held @param {FixtureEnv} env @param {{author?: string}} [options] */
async function pressThenPass({ w, d, jobs }, env, { author = "member:m1" } = {}) {
  const press = await w.x.pdfStructure({ ocr: "1", sha: d, viewer: "class:admin", author, env });
  const job = jobs.rows().find((r) => r.sha === d && r.kind === "ocr");
  const pass = job ? await w.x.readHeld({ sha: d, kind: "ocr", env, detail: job.detail }) : null;
  return { press, job, pass, x: pass && pass.reextraction };
}
/* A member this module answers as `unknown` (a `Fields` member) that is an object, read member by member. */
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => !!v && typeof v === "object";
/** @param {unknown} v @returns {Fields} */
const fields = (v) => { assert.ok(isFields(v)); return v; };
/* The notes op=pdfstructure served. */
/** @param {OpAnswer} a */
const notesOf = (a) => { const n = a.body.notes; assert.ok(Array.isArray(n)); return n; };
/* A reply the control plane's helpers in these tests made (`json`'s `{b, s}`, the refusals' own objects), read back member by member. */
/** @param {object} r @returns {Fields} */
const reply = (r) => { assert.ok(isFields(r)); return r; };
/** @param {FreshStore} w */
const writes = (w) => JSON.stringify([w.rows(`SELECT * FROM readings`), w.rows(`SELECT * FROM capture_text`), w.rows(`SELECT * FROM reading_history`)]);

test("R31: the control plane refuses a malformed digest (required argument) and an instance with no evidence storage, and forwards the rest with its stamps", async () => {
  const json = (/** @type {object} */ b, s = 200) => ({ b, s });
  const helpers = { json, storeSilent: (/** @type {string} */ op) => ({ silent: op }), storageAbsent: (/** @type {string} */ op, /** @type {unknown} */ e) => ({ absent: op, e }),
    requiredArgument: (/** @type {string} */ op, /** @type {string} */ arg, /** @type {string} */ shape) => ({ reason: "REQUIRED_ARGUMENT_MISSING", op, argument: arg, shape }) };
  /* the store these refusals never reach */
  const unasked = { fetch: async () => assert.fail("the store is not asked") };
  const noStore = reply(await pdfStructureOp(new URL("http://p/?op=pdfstructure&sha256=" + "a".repeat(64)), {}, unasked, { ...helpers }));
  assert.equal(noStore.absent, "pdfstructure");
  const bad = reply(await pdfStructureOp(new URL("http://p/?sha256=XYZ"), { CAPTURES: { get() {} } }, unasked, { ...helpers }));
  assert.deepEqual([bad.s, fields(bad.b).reason, fields(bad.b).argument], [400, "REQUIRED_ARGUMENT_MISSING", "sha256"]);
  /** @type {URL | null} */
  let asked = null;
  const store = { fetch: async (/** @type {string} */ p) => { asked = new URL(String(p)); return new Response(JSON.stringify({ ok: true, result: { status: 409, body: { reason: "X" } } })); } };
  const ok = reply(await pdfStructureOp(new URL("http://p/?sha256=" + "B".repeat(64) + "&ocr=1"), { CAPTURES: { get() {} } }, store,
    { ...helpers, cls: "member", session: true, caps: new Set(["contribute"]), viewer: "member:m1", author: "member:m1", storeName: "ns" }));
  assert.deepEqual([ok.s, fields(ok.b).reason], [409, "X"]);
  assert.equal(asked.pathname, "/pdfstructure");
  assert.deepEqual(Object.fromEntries(asked.searchParams), { sha256: "b".repeat(64), cls: "member", session: "1", caps: "contribute",
    viewer: "member:m1", author: "member:m1", store: "ns", ocr: "1" });
  const silent = reply(await pdfStructureOp(new URL("http://p/?sha256=" + "a".repeat(64)), { CAPTURES: { get() {} } }, { fetch: async () => new Response("{}") }, { ...helpers }));
  assert.equal(silent.silent, "pdfstructure");
});

test("R31 (K649 (7)): the control plane's dispatch reaches op=pdfstructure (EXTRACTION_OPS) through extractionOp with its stamps, the store asked for only then; any other op answers null and asks for no store", async () => {
  const json = (/** @type {object} */ b, s = 200) => ({ b, s });
  /** @type {URL | null} */
  let asked = null;
  let stores = 0;
  const store = { fetch: async (/** @type {string} */ p) => { asked = new URL(String(p)); return new Response(JSON.stringify({ ok: true, result: { status: 200, body: { ok: true, tier: 1 } } })); } };
  const getStore = () => { stores++; return store; };
  const stamps = { json, storeSilent: (/** @type {string} */ op) => ({ silent: op }), storageAbsent: (/** @type {string} */ op) => ({ absent: op }), requiredArgument: () => ({}),
                   cls: "member", session: true, caps: ["contribute"], viewer: "member:m1", author: "member:m1", storeName: "ns" };
  const env = { CAPTURES: { get() {} } };
  assert.deepEqual([...EXTRACTION_OPS], ["pdfstructure"]);
  assert.ok(Object.isFrozen(EXTRACTION_OPS));
  for (const op of ["acquire", "capture", "reading", "pdfstructurex", "", null])
    assert.equal(await extractionOp(op, new URL("http://p/?sha256=" + "a".repeat(64)), env, getStore, stamps), null, String(op));
  assert.equal(stores, 0);
  const out = await extractionOp("pdfstructure", new URL("http://p/?sha256=" + "a".repeat(64)), env, getStore, stamps);
  assert.deepEqual(out, { b: { ok: true, tier: 1 }, s: 200 });
  assert.equal(stores, 1);
  assert.deepEqual(Object.fromEntries(asked.searchParams), { sha256: "a".repeat(64), cls: "member", session: "1", caps: "contribute",
    viewer: "member:m1", author: "member:m1", store: "ns" });
  /* the same answer pdfStructureOp gives, for a refusal the control plane's half makes */
  const bad = await extractionOp("pdfstructure", new URL("http://p/?sha256=XYZ"), env, getStore, stamps);
  const direct = await pdfStructureOp(new URL("http://p/?sha256=XYZ"), env, store, stamps);
  assert.deepEqual(bad, direct);
});

test("R31 (N285, N347): an absent object is capture's one answer for it (its R63 evidenceAbsent): 404 EVIDENCE_NOT_HELD with its row, the store and the caller's class, and no byte read past the miss", async () => {
  const { w } = await held(i2([{ page: 0, text: "Plain page" }]));
  const miss = "e".repeat(64);
  /** @type {[string | null, string][]} */
  const callers = [["member", "bio"], ["ai", "ns"], [null, "bio"]];
  for (const [cls, storeName] of callers) {
    const a = await w.x.pdfStructure({ sha: miss, cls, storeName });
    assert.deepEqual(a, evidenceAbsent(miss, storeName, { tokenClass: cls }));
    assert.deepEqual([a.status, a.body.reason, a.body.code, a.body.check, a.body.tokenClass], [404, "EVIDENCE_NOT_HELD", "EVIDENCE_NOT_HELD", "C-118.1", cls]);
  }
  /* with ocr=1 past its refusals, an object gone from the store answers the same */
  const gone = await hold(w.evidence, "%PDF gone");
  w.x.writeReading({ bundleId: "B-1", captureSha: gone, reading: { entities: [], at: "a" } });
  w.evidence.held.delete(`bio/captures/${gone}`);
  const r = await w.x.pdfStructure({ ocr: "1", sha: gone, cls: "member", viewer: "class:admin", env: { OCR_WORKER: member(() => ({})) } });
  assert.deepEqual(r, evidenceAbsent(gone, "bio", { tokenClass: "member" }));
});

test("R31: without ocr it is a read: EVIDENCE_NOT_HELD, FORMAT_UNREGISTERED, the entry's own answer for a non-PDF; otherwise the structure with tier 2, its tier and provenance; nothing written, and two reads answer alike", async () => {
  const { w, d } = await held(i2([{ page: 0, text: "Plain page" }]));
  const absent = await w.x.pdfStructure({ sha: "e".repeat(64) });
  assert.deepEqual([absent.status, absent.body.reason], [404, "EVIDENCE_NOT_HELD"]);
  const had = getFormat("pdf");
  assert.ok(had);
  unregisterFormat("pdf");
  try { const u = await w.x.pdfStructure({ sha: d }); assert.deepEqual([u.status, u.body.reason], [501, "FORMAT_UNREGISTERED"]); }
  finally { registerFormat(had); }
  const notPdf = await hold(w.evidence, "not a pdf");
  const n = await withEntry(pdf(i2([])), () => w.x.pdfStructure({ sha: notPdf }));
  assert.deepEqual([n.status, n.body.reason], [422, "NOT_A_PDF"]);
  const before = writes(w);
  const a = await withEntry(pdf(i2([{ page: 0, text: "Plain page" }])), () => w.x.pdfStructure({ sha: d }));
  const b = await withEntry(pdf(i2([{ page: 0, text: "Plain page" }])), () => w.x.pdfStructure({ sha: d }));
  assert.equal(a.status, 200);
  assert.equal(a.body.tier, 1);
  assert.equal(fields(a.body.provenance).scheme, "reading-provenance/1");
  assert.equal("reextraction" in a.body, false);
  assert.deepEqual(a, b);
  assert.equal(writes(w), before, "nothing is written");
  /* tier 2's notes: no improvement, unavailable */
  const garbled = i2([{ page: 0, text: "", undetermined: [{ page: 0, reason: "no_tounicode", font: null, codes: null, count: 1 }, { page: 0, reason: "no_tounicode", font: null, codes: null, count: 1 }] }]);
  const noImp = await withEntry(pdf(garbled), () => w.x.pdfStructure({ sha: d, env: { PDF_WORKER: member(() => ({ status: 500, body: { ok: false } })) } }));
  assert.ok(notesOf(noImp).includes("tier2_no_improvement"));
  const gone = await withEntry(pdf(garbled), () => w.x.pdfStructure({ sha: d, env: { PDF_WORKER: member(() => new Error("down")) } }));
  assert.ok(notesOf(gone).includes("tier2_unavailable"));
  const won = await withEntry(pdf(garbled), () => w.x.pdfStructure({ sha: d, env: { PDF_WORKER: member(() => ({ ok: true, tier: 2, pages: 1, from: 0, count: 1, notes: ["member note"], text: i2([{ page: 0, text: "decoded" }]) })) } }));
  assert.equal(won.body.tier, 2);
  assert.ok(notesOf(won).includes("member note"));
});

test("R32 R47: with ocr, before any byte is read or engine called: malformed flag, agent, no contribute, no OCR member, no reading the caller can see — each refused with its C-51 row", async () => {
  const { w, d } = await held(i2([{ page: 0, text: "", undetermined: [noText(0)] }]));
  bundle(w.s, "PROJ-9", { type: "project" });
  const hidden = await hold(w.evidence, "%PDF hidden");
  w.x.writeReading({ bundleId: "PROJ-9", captureSha: hidden, reading: { entities: [], at: "a" } });
  const ocr = member(() => { throw new Error("never"); });
  const calls = () => w.evidence.calls.filter(([op]) => op === "get").length;
  const n0 = calls();
  /** @type {[PdfStructureCall, number, "REEXTRACT_FLAG_MALFORMED" | "REEXTRACT_AGENT_REFUSED" | "REEXTRACT_NOT_CAPABLE" | "REEXTRACT_NO_OCR_MEMBER" | "REEXTRACT_NOT_READ"][]} */
  const cases = [
    [{ ocr: "yes", sha: d }, 400, "REEXTRACT_FLAG_MALFORMED"],
    [{ ocr: "1", sha: d, cls: "ai", env: { OCR_WORKER: ocr } }, 403, "REEXTRACT_AGENT_REFUSED"],
    [{ ocr: "1", sha: d, cls: "member", session: true, caps: ["view"], env: { OCR_WORKER: ocr } }, 403, "REEXTRACT_NOT_CAPABLE"],
    [{ ocr: "1", sha: d, cls: "member", session: true, caps: ["contribute"], env: {} }, 501, "REEXTRACT_NO_OCR_MEMBER"],
    [{ ocr: "1", sha: "9".repeat(64), cls: "admin", viewer: "class:admin", env: { OCR_WORKER: ocr } }, 409, "REEXTRACT_NOT_READ"],
    [{ ocr: "1", sha: hidden, cls: "member", session: true, caps: ["contribute"], viewer: "member:outsider", env: { OCR_WORKER: ocr } }, 409, "REEXTRACT_NOT_READ"],
  ];
  for (const [args, status, reason] of cases) {
    const r = await w.x.pdfStructure(args);
    assert.deepEqual([r.status, r.body.reason], [status, reason], reason);
    assert.equal(r.body.check, REEXTRACT_CHECKS[reason].check);
    assert.equal(r.body.translation, REEXTRACT_CHECKS[reason].translation);
    assert.equal(r.body.code, reason);
  }
  assert.equal(calls(), n0, "no byte was read");
  assert.equal(ocr.calls.length, 0, "no engine was called");
  const never = await w.x.pdfStructure({ ocr: "1", sha: "8".repeat(64), viewer: "class:admin", env: { OCR_WORKER: ocr } });
  const invisible = await w.x.pdfStructure({ ocr: "1", sha: hidden, viewer: "member:outsider", env: { OCR_WORKER: ocr } });
  assert.equal(never.body.detail, invisible.body.detail, "answered alike for one never filed");
  /* R47 (T42): the family's rows, C-51.7 being op=pagetranscribe's (R71; C-51.6 is R63's NO_SHA, kept apart) */
  assert.deepEqual(Object.keys(REEXTRACT_CHECKS).map((k) => REEXTRACT_CHECKS[k]?.check), ["C-51.1", "C-51.2", "C-51.3", "C-51.4", "C-51.5", "C-51.7"]);
});

test("R33 R103: the press reads nothing and calls no engine: a reading with no page left owes nothing (performed false, written false, cost, why); one with pages left owes them, and a pass the member declines writes nothing and ends the job", async () => {
  const f = await held(i2([{ page: 0, text: "all text" }]));
  const before = writes(f.w);
  const ocr = member(() => ocrAnswer([0]));
  const r = await withEntry(pdf(i2([{ page: 0, text: "all text" }])), () => f.w.x.pdfStructure({ ocr: "1", sha: f.d, viewer: "class:admin", env: { OCR_WORKER: ocr } }));
  const rx = fields(r.body.reextraction);
  assert.deepEqual([rx.performed, rx.written, rx.candidate, rx.owed], [false, false, [], undefined]);
  assert.ok(typeof rx.cost === "string" && typeof rx.why === "string");
  assert.match(rx.cost, /per image-only page/);
  assert.match(rx.why, /no page of this document lacks a text layer/);
  assert.deepEqual([ocr.calls.length, f.jobs.rows().length], [0, 0]);
  const g = await held(i2([{ page: 0, text: "", undetermined: [noText(0)] }]));
  const before2 = writes(g.w);
  const declines = member(() => PAGE_NOT_LEGIBLE);
  const { press, job, pass } = await pressThenPass(g, { OCR_WORKER: declines });
  const pressed = fields(press.body.reextraction);
  assert.deepEqual([press.status, pressed.performed, pressed.written, pressed.owed, pressed.candidate],
                   [200, false, false, true, [0]]);
  assert.deepEqual([job?.priority, job?.cursor], ["raised", 0], "the press is \"Read it\"");
  assert.deepEqual([pass?.read, pass?.owed, pass?.why], [false, undefined, "OCR_NO_PROGRESS"], "a page the member declines is the document's own: the job ends, stated");
  assert.equal(writes(g.w), before2);
  assert.equal(writes(f.w), before);
});

test("R34 R24 (reading-pipeline R5, R11): with pages filled, the reading by reading-pipeline R11's rule with the stored type, at kept, page count and extent carried, provenance and reextracted; written by R19 with no bundle version; the answer reports the listeners and the index", async () => {
  const cal = calibration({ live: [{ calibration_id: "CAL-3", engine: "tess", version: "5.3" }] });
  const held34 = await held(i2([{ page: 0, text: "Text" }, { page: 1, text: "", undetermined: [noText(1)] }]), { cal });
  const { w, d } = held34;
  w.x.onReading("content", () => ({ staled: 4 }));
  w.x.onReading("observation-log", () => ({ observed: { written: 2 } }));
  const { x } = await pressThenPass(held34, { OCR_WORKER: member(() => ocrAnswer([1])) });
  assert.deepEqual([x.performed, x.written, x.pages, x.engine.engine, x.engine.calibration, x.staled, x.observed.written],
                   [true, true, [1], "tess", "CAL-3", 4, 2]);
  assert.ok(x.units && x.units.written === 2);
  assert.match(x.chain, /pixels|OCR|ocr/i);
  const stored = storedReading(w, d);
  assert.equal(stored.content_type, "generic");
  assert.equal(stored.at, "2026-09-01T00:00:00Z");
  assert.equal(stored.page_count, 2);
  assert.deepEqual(stored.container_extent, { container: "pdf", levels: ["images"], images: [] });
  assert.equal(stored.provenance.scheme, "reading-provenance/1");
  assert.deepEqual(Object.keys(stored.reextracted).sort(), ["at", "by", "calibration", "engine", "pages", "version", "via"]);
  assert.deepEqual([stored.reextracted.by, stored.reextracted.via, stored.reextracted.calibration], ["member:m1", "op=pdfstructure&ocr=1", "CAL-3"]);
  assert.equal(stored.text_tier, 3);
  const answered = w.x.readingFor(d);
  assert.ok(answered.ok && answered.origin);
  assert.equal(answered.origin.state, "composed");
  assert.equal(w.rows(`SELECT * FROM manifest`).length, 0, "no bundle version is minted");
  assert.equal(x.compared.state, "undetermined");
});

test("R34 R24: a re-read whose write a listener refuses is rolled back whole and says so, never as the capture having left the caller's sight; the same re-read with the listener quiet is written (control)", async () => {
  const text = i2([{ page: 0, text: "Text" }, { page: 1, text: "", undetermined: [noText(1)] }]);
  const f = await held(text);
  const { w } = f;
  let refuse = true;
  w.x.onReading("content", () => { if (refuse) throw new Error("refused"); return { staled: 0 }; });
  const before = writes(w);
  const run = async () => (await pressThenPass(f, { OCR_WORKER: member(() => ocrAnswer([1])) })).x;
  const x = await run();
  assert.deepEqual([x.performed, x.written], [true, false]);
  assert.match(x.why, /rolled back whole/);
  assert.doesNotMatch(x.why, /no longer held/);
  assert.equal(writes(w), before, "nothing of the refused write is kept");
  refuse = false;
  const ok = await run();
  assert.deepEqual([ok.performed, ok.written, ok.why], [true, true, undefined]);
});

test("R35 R103 G132k (reading-pipeline R7): each pass asks only for the pages the stored reading still leaves unread, so repeated passes reach a long scan's tail; the pass loads no object and parses nothing", async () => {
  const pages = Array.from({ length: 30 }, (_, i) => ({ page: i, text: "", undetermined: [noText(i)] }));
  const f = await held(i2(pages));
  const ocr = () => member((body, n) => (n === 1 ? { ...ocrAnswer([body.pages[0]]), deferred: body.pages.slice(1) } : ocrAnswer(body.pages)));
  const first = ocr();
  const g0 = f.w.evidence.calls.filter(([op]) => op === "get").length;
  const one = await pressThenPass(f, { OCR_WORKER: first });
  assert.equal(first.calls.length, OCR_CALLS_PER_REQUEST, "the pass's budget");
  assert.equal(one.x.pages.length, OCR_CALLS_PER_REQUEST);
  assert.equal(f.w.evidence.calls.filter(([op]) => op === "get").length, g0, "no byte of the object is read by the press or the pass (the member reads its pages)");
  assert.deepEqual([one.pass?.owed, one.pass?.registration.pages_left], [true, 6], "the pages left are re-registered");
  const second = ocr();
  const two = await f.w.x.readHeld({ sha: f.d, kind: "ocr", env: { OCR_WORKER: second } });
  const asked2 = second.calls.flatMap((c) => fields(c.body).pages);
  assert.deepEqual([...new Set(asked2)].sort((a, b) => a - b), [24, 25, 26, 27, 28, 29], "only the tail is asked");
  assert.deepEqual(fields(two.reextraction).pages, [24, 25, 26, 27, 28, 29]);
  const third = ocr();
  const r3 = await withEntry(pdf(i2(pages)), () => f.w.x.pdfStructure({ ocr: "1", sha: f.d, viewer: "class:admin", env: { OCR_WORKER: third } }));
  assert.equal(third.calls.length, 0, "every page read: the member is not asked again");
  const r3x = fields(r3.body.reextraction);
  assert.deepEqual([r3x.performed, r3x.candidate], [false, []]);
  const unread = f.w.x.readingFor(f.d, "class:admin");
  assert.ok(unread.ok && unread.unread_pages);
  assert.equal(unread.unread_pages.length, 0);
});

test("R33 R34 (reading-pipeline R8): through the pass, a page whose stored text tier 2 decoded keeps it, unasked; a page OCR fills is read and indexed", async () => {
  const t = i2([{ page: 0, text: "decoded by tier two" }, { page: 1, text: "", undetermined: [noText(1)] }]);
  const f = await held(t);
  const ocr = member(() => ocrAnswer([1]));
  const { x } = await pressThenPass(f, { OCR_WORKER: ocr });
  assert.deepEqual(ocr.calls.flatMap((c) => fields(c.body).pages), [1]);
  assert.deepEqual(x.pages, [1]);
  const units = f.w.rows(`SELECT extent, text FROM capture_text WHERE capture_sha=? ORDER BY seq`, f.d).map((u) => [/** @type {{page?: unknown}} */ (JSON.parse(String(u.extent))).page, u.text]);
  assert.deepEqual(units, [[0, "decoded by tier two"], [1, "ocr text of page 1"]]);
});

test("R52: an agenda item's membership in a file is derived from containment under the link shapes the active profiles state, labelled machine work graded C, beside links[] and never inside them; none stated, null with the reason", async () => {
  const { deriveMembership, membershipBeside, checkMembershipLabel, MEMBERSHIP_LABEL } = await import("../../../src/extraction/filemembership.mjs");
  const view = { systems: [{ origin: "t.clerk", hosts: ["records.t.example"],
    links: { item: { re: "^/item\\?id=\\d+", flags: "i" }, file: { re: "^/file\\?id=\\w+", flags: "i" } } }] };
  const L = (/** @type {string} */ url, /** @type {number | null} */ page, /** @type {number} */ y) => ({ partition: "deferred", target: { url }, source: page == null ? null : { page, rect: [10, y - 10, 100, y] } });
  const structure = { links: [
    L("https://records.t.example/file?id=f0", 0, 790),     // above the first item
    L("https://records.t.example/item?id=1", 0, 700),
    L("https://records.t.example/file?id=a", 0, 650),
    L("https://records.t.example/file?id=b", 0, 100),
    L("https://records.t.example/item?id=2", 1, 500),
    L("https://records.t.example/file?id=c", 1, 400),
    L("https://records.t.example/file?id=nr", null, 0),     // no page rect
    L("https://elsewhere.example/item?id=3", 1, 300),        // another host: not this system's
  ] };
  const before = JSON.stringify(structure.links);
  const { membership: m } = deriveMembership(structure, view);
  assert.ok(m);
  assert.deepEqual(m.items.map((g) => [g.item.url?.split("=")[1], g.files.map((f) => f.url?.split("=")[1])]), [["1", ["a", "b"]], ["2", ["c"]]]);
  assert.deepEqual(m.unplaced.map((u) => u.why).sort(), ["above_the_first_item", "no_page_rect"]);
  assert.deepEqual(m.counts, { items: 2, placed: 3, unplaced: 2 });
  for (const [k, v] of Object.entries(MEMBERSHIP_LABEL)) { assert.equal(m[k], v); for (const g of m.items) assert.equal(g[k], v); }
  assert.equal(m.items[0]?.item.anchor.why, "no_anchor_carried");
  assert.equal(JSON.stringify(structure.links), before, "links[] is untouched");
  assert.equal(checkMembershipLabel({ ...m, grade: "B" }), "membership.grade");
  assert.deepEqual(membershipBeside({ ...structure }, { systems: [] }), { membership: null, membershipWhy: "no_active_profile_states_item_and_file_link_shapes" });
  assert.equal(membershipBeside({ links: [L("https://records.t.example/file?id=a", 0, 1)] }, view).membershipWhy, "no_item_links_of_a_stated_shape");
  /* through the op: no held profile states link shapes, so the read answers null with the reason and writes nothing */
  const { w, d } = await held(i2([{ page: 0, text: "x" }]));
  const r = await withEntry(pdf(i2([{ page: 0, text: "x" }])), () => w.x.pdfStructure({ sha: d }));
  assert.equal(r.body.membership, null);
  assert.equal(r.body.membershipWhy, "no_active_profile_states_item_and_file_link_shapes");
});

test("R34 (reading-pipeline R12, R17; N100, N139; fix round 9, G128c: the boxes are the stored rows'): the pass carries the stored reading's page boxes, else none; and its own text counts by the acquire path's rule", async () => {
  const t = i2([{ page: 0, text: "Text" }, { page: 1, text: "", undetermined: [noText(1)] }]);
  const reread = async (/** @type {ReadingFields | null} */ extra) => {
    const f = await held(t, { extra: extra || {} });
    await pressThenPass(f, { OCR_WORKER: member(() => ocrAnswer([1])) });
    return storedReading(f.w, f.d);
  };
  const stored = { boxes: [{ media_box: [0, 0, 100, 100], w: 100, h: 100, rotate: 0 }], of_page: [0, 0] };
  assert.deepEqual((await reread({ page_boxes: stored })).page_boxes, stored, "the stored reading's");
  assert.equal((await reread({ page_boxes: null })).page_boxes, null);
  const none = await reread(null);
  assert.equal("page_boxes" in none, false, "else absent");
  const merged = "Text\nocr text of page 1";
  assert.deepEqual([none.text_chars, none.text_glyphs, none.text_undetermined], [merged.length, merged.replace(/\s/g, "").length, 0]);
});

test("R31 (N100): the plain read carries pdf-reader's own pageBoxes beside membership and membershipWhy, and writes nothing", async () => {
  const pb = { boxes: [{ media_box: [0, 0, 612, 792], w: 612, h: 792, rotate: 0 }], of_page: [0] };
  const { w, d } = await held(i2([{ page: 0, text: "x" }]));
  const before = writes(w);
  /** @type {TestEntry} */
  const entry = { format: "pdf", structure: async () => ({ ok: true, text: i2([{ page: 0, text: "x" }]), pages: 1, notes: [], pageBoxes: pb }) };
  const r = await withEntry(entry, () => w.x.pdfStructure({ sha: d }));
  assert.deepEqual(r.body.pageBoxes, pb);
  assert.ok("membership" in r.body && "membershipWhy" in r.body);
  assert.equal(writes(w), before);
});

test("R34 (reading-pipeline R28; K1557): a re-read's reading carries what the pdf entry emitted beside the text, as the stored reading holds it: its metadata, or null when it emitted none, and no workbook cells", async () => {
  /** @typedef {{title: string, author: string, created: string, custom: {name: string, value: string}[]}} Metadata */
  const meta = { title: "Council minutes", author: "Clerk", created: "2026-09-01T00:00:00Z", custom: [{ name: "k", value: "v" }] };
  /** @type {[Metadata | undefined, Metadata | null][]} */
  const emissions = [[meta, meta], [undefined, null]];
  for (const [emitted, want] of emissions) {
    const text = i2([{ page: 0, text: "Text" }, { page: 1, text: "", undetermined: [noText(1)] }], emitted ? { metadata: structuredClone(emitted) } : {});
    const f = await held(text, { extra: { metadata: emitted ? structuredClone(emitted) : null } });
    const { w, d } = f;
    const { x } = await pressThenPass(f, { OCR_WORKER: member(() => ocrAnswer([1])) });
    assert.equal(x.written, true);
    const stored = storedReading(w, d);
    assert.deepEqual(stored.metadata, want);
    assert.equal(Object.prototype.hasOwnProperty.call(stored, "cells"), false, "cells are a workbook's only");
  }
});
