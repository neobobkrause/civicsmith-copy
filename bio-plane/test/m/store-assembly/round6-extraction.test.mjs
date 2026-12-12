/* store-assembly's copy of plane's test. Written by EXTRACTION #34 and taken over by PLANE #51 (B42): they are the plane's seams (its Store, ledger and alarm). RED BY NAME until extraction (R87-R90) and reading-pipeline (R40) merge.
   extraction, fix round 6 (T51; K4426-K4428; plan G4, G8): THE SEAMS, with the real Durable Object the plane builds (every module it
   composes real, its owed-work ledger and its alarm), not extraction's fixture. The inputs are the member's own acts: a capture
   acquired with a render slower than the wait, a stored reading as the old chain wrote it. Each test names the requirement ids it checks.
   (G4) the door's read of a kept capture comes back as no answer once: the act is answered, not failed; the ledger reads it.
   (G8) an old "not read as text" reading is owed by the start-up repair through the ledger the plane hands in, and the alarm reads it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { store } from "./alarmed-store.mjs";
import { storeSilent } from "../answer-envelope/fixtures.mjs";   /* answer-envelope's published 502 STORE_DID_NOT_ANSWER, made by its real helper */
import { multipartBucket } from "../record-core/storage.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { captureOf } from "../../../src/capture/index.mjs";
import { extractionOf, REPAIR_MIGRATION } from "../../../src/extraction/index.mjs";
import { pendingOf } from "../../../src/store-assembly/pending.mjs";
import { acquireReadingOp } from "../../../src/extraction/ops.mjs";
import { RENDER_DEFAULTS } from "../../../src/render.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
/** @import { FixtureStore, FixtureStoreApi } from "./fixture.mjs" */
/** @import { ReadingAnswer } from "../../../src/extraction/index.mjs" */
/** @import { NoShaRefusal } from "../../../src/extraction/checks.mjs" */
/** @import { DoAnswer, StoreReply, StorePost } from "../../../src/extraction/ops.mjs" */

/** An answer read member by member. @typedef {{readonly [member: string]: unknown}} Fields */
/** A list the test reads. @typedef {readonly unknown[]} Items */
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => v !== null && typeof v === "object";
/** @param {unknown} v @returns {v is Items} */
const isItems = (v) => Array.isArray(v);
/** An answer whose members the test reads: an object, a TypeError otherwise, as reading a member of it would be.
 *  @param {unknown} v @returns {Fields} */
const fields = (v) => {
  if (!isFields(v)) throw new TypeError("the answer is not an object");
  return v;
};
/** A list the test calls a list's method on: a TypeError otherwise, as calling it would be. @param {unknown} v @returns {Items} */
const items = (v) => {
  if (!isItems(v)) throw new TypeError("the answer is not a list");
  return v;
};
/** a value the test reads on; absent, it throws a TypeError, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};
/** The reading `readingFor` answers, read as a reading: its refusal of no digest is a TypeError here, as the test reads a
 *  reading's members. @param {NoShaRefusal | ReadingAnswer} r @returns {ReadingAnswer} */
const aReading = (r) => {
  if (r.ok !== true) throw new TypeError(`no reading: ${r.reason}`);
  return r;
};

/** @param {string | Uint8Array} b */
const sha = (b) => createHash("sha256").update(b).digest("hex");
/** @param {number} ms */
const sleep = (ms) => new Promise((/** @type {(v?: unknown) => void} */ r) => setTimeout(r, ms));
/** @param {object} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
/* control-plane's `doAnswer`, R23/R25, as extraction's relays tests state it */
/** @type {DoAnswer} */
const doAnswer = async (res) => {
  /** @type {StoreReply | null} */
  let r = null;
  /** @type {unknown} */
  let out = null;
  try { r = await res; out = await r.json(); } catch { out = null; }
  if (!out || typeof out !== "object" || Array.isArray(out)) return { answered: false, result: undefined };
  const status = must(r, "the store's reply").status;
  const reply = { status: typeof status === "number" ? status : 200, body: out };
  if (fields(out).ok === true) return { answered: true, result: fields(out).result, reply };
  if (fields(out).ok === false && reply.status < 500) return { answered: false, refused: true, result: undefined, reply };
  return { answered: false, result: undefined };
};

const PAGE = "https://r.example/page";
const SHELL = new TextEncoder().encode("<!doctype html><html><head><title>A notice</title></head><body><div id=app>the notice text of the shell</div></body></html>");
const RENDERED = "<!doctype html><html><body><p>rendered notice text alpha beta gamma</p></body></html>";
const renderAnswer = { ok: true, html: RENDERED, elapsed_ms: 1234, engine: "Chrome", engine_version: "1", viewport: { width: 1280, height: 800 },
  dpr: 1, locale: "en-US", timezone: "UTC", navigated_to: PAGE, status: 200, requests: [], scripts: [], wait: { asked: RENDER_DEFAULTS.wait, fired: "networkidle" } };
/** @param {number} ms */
const slowRenderer = (ms) => ({ fetch: async () => { await sleep(ms); return new Response(JSON.stringify(renderAnswer)); } });

/* a store as the door's `store()` hands it, whose first `extractread` is lost: the stub throws, as the walker's three of twelve did */
/** @param {FixtureStoreApi} s @param {{lose?: number}} [options] */
const flaky = (s, { lose = 1 } = {}) => {
  /** @type {string[]} */
  const lost = [];
  return { lost, fetch: async (/** @type {string} */ path, /** @type {StorePost | undefined} */ init) => {
    if (String(path).includes("/extractread") && lost.length < lose) { lost.push(String(path)); throw new Error("the Durable Object's stub could not be reached"); }
    return s.fetch(new Request(String(path), init));
  } };
};
/** @template T @param {() => Promise<T>} fn @returns {Promise<{value: T, logged: string[]}>} */
const quiet = async (fn) => {
  /** @type {string[]} */
  const logged = [];
  const was = console.error;
  console.error = (/** @type {unknown[]} */ ...a) => logged.push(a.join(" "));
  try { return { value: await fn(), logged }; } finally { console.error = was; }
};

test("R87 (G4) seam: a page acquired with a render slower than the wait is kept and its read comes back unanswered once: the act is answered 200 with the document, `reading_pending` and `diag`, never a failed act; the ledger then reads it; a repeat of the press reads it at once (control)", { timeout: 60_000 }, async () => {
  const bucket = multipartBucket();
  const x = await store({ env: { CAPTURES: bucket, RENDERER: slowRenderer(400) } });
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response(SHELL, { headers: { "content-type": "text/html" } });
  let pressed;
  try {
    pressed = await captureOf(x.ctx).acquire({ locator: PAGE, render: true }, { cls: "admin", storeName: "bio", renderWaitMs: 50 });
  } finally { globalThis.fetch = real; }
  assert.equal(pressed.status, 200, JSON.stringify(pressed.body).slice(0, 300));
  const shell = sha(SHELL);
  const acquired = must(pressed.body.document, "the acquired document");
  assert.equal(acquired.capture.sha256, shell, "the shell is kept while the render is pending");
  assert.equal(typeof fields(acquired.render_pending).session, "string", "the render is in flight past the wait");
  assert.ok(await must(recordOf(x.ctx).evidenceStore(), "the evidence store").head(shell), "kept");
  /* the door's read of the kept capture (plane/door.mjs `readAcquired`), the first call to the stub lost */
  const st = flaky(x.s);
  const { value: read, logged } = await quiet(() => acquireReadingOp(pressed.body, st, { json, storeSilent, doAnswer, storeName: "bio" }));
  assert.equal(st.lost.length, 1, "the stub failed once");
  assert.equal("response" in read ? read.response : undefined, undefined, "never a 502 for a kept capture");
  const body = must("body" in read ? read.body : undefined, "the read's body");
  assert.equal(body.ok, true);
  assert.equal(body.reading_pending, true);
  const unread = must(body.document, "the read's document");
  assert.equal(unread.capture.sha256, shell);
  assert.equal(unread.reading, undefined);
  assert.equal(fields(body.diag).message, "the Durable Object's stub could not be reached");
  assert.equal(logged.length, 1);
  assert.equal(fields(JSON.parse(must(logged[0], "the logged line"))).event, "extraction.acquire_read_unanswered");
  /* the door owes it (`pendReading`: the store-internal `pendingadd`), and the member's promotion gives it its home */
  const owed = await x.fetch(`/pendingadd?kind=reading&sha=${shell}&store=bio`, { method: "POST" });
  assert.equal(owed.status, 200);
  const readings = () => pendingOf(x.ctx).list().filter((/** @type {unknown} */ r) => fields(r).kind === "reading")
    .map((/** @type {unknown} */ r) => [fields(r).sha, fields(r).state]);
  assert.deepEqual(readings(), [[shell, "owed"]], "an owed row (beside the render's own, which the pending capture owes)");
  x.ctx.storage.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
    VALUES ('INFO-2026-0001', 'information', 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1)`);
  x.ctx.storage.sql.exec(`INSERT INTO register (capture_sha,bundle_id,path,encoding,bytes,registered,last_registered,authored,author,observed_at)
    VALUES (?,?,?,?,?,?,?,?,?,?)`, shell, "INFO-2026-0001", "snapshots/page.html", "binary", SHELL.length, "2026-10-22T00:00:00Z", "2026-10-22T00:00:00Z", 0, null, null);
  x.ctx.storage.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?,?,?,?,?,?)`,
    "INFO-2026-0001", "data/provenance.json", JSON.stringify({ documents: [pressed.body.document] }), null, 1, "x");
  assert.equal(aReading(extractionOf(x.ctx).readingFor(shell, "class:admin")).found, false, "no reading before the alarm");
  await x.s.alarm();
  const got = aReading(extractionOf(x.ctx).readingFor(shell, "class:admin"));
  assert.equal(got.found, true, "the alarm read it");
  assert.match(must(got.text_units, "the text units").map((u) => u.text).join(" "), /the notice text of the shell/, "R-STOP: the words are in the text units");
  assert.deepEqual(readings(), [], "the reading's entry ended");
  /* control: the same read, the stub answering, is on the document and logs nothing */
  const ok = await quiet(() => acquireReadingOp(pressed.body, flaky(x.s, { lose: 0 }), { json, storeSilent, doAnswer, storeName: "bio" }));
  const okBody = must("body" in ok.value ? ok.value.body : undefined, "the read's body");
  assert.equal(okBody.reading_pending, undefined);
  assert.equal(fields(must(okBody.document, "the read's document").reading).found !== undefined, true);
  assert.deepEqual(ok.logged, []);
});

/* ---- G8 ---- */

const OLD = () => ({ found: false, entities: [], failure: "final", content_type: null, text_source: null,
  basis: localize("reading-pipeline.index.document_not_read_text", "the document was not read as text ({why}), so no reading was attempted",
    { why: localize("reading-pipeline.index.multipart", "multipart") }) });
/** @param {string} b @param {string} p @param {number} bytes @param {string} d @returns {(x_: FixtureStore) => unknown} */
const row = (b, p, bytes, d) => x_ => x_.ctx.storage.sql.exec(
  `INSERT OR IGNORE INTO register (capture_sha,bundle_id,path,encoding,bytes,registered,last_registered,authored,author,observed_at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
  d, b, p, "binary", bytes, "2026-10-22T00:00:00Z", "2026-10-22T00:00:00Z", 0, null, null);

test("R89 (G8) seam: an old 'not read as text' reading of a text held in two parts is owed by the start-up repair through the plane's ledger, with no press; the alarm reads it and `op=reading` has its words; a reading with text is never owed", { timeout: 60_000 }, async () => {
  const bucket = multipartBucket();
  const x = await store({ env: { CAPTURES: bucket } });
  const ev = must(recordOf(x.ctx).evidenceStore(), "the evidence store");
  const text = new TextEncoder().encode("The board met on the first Tuesday and approved the minutes without objection. ".repeat(20));
  const whole = sha(text);
  const half = text.length >> 1;
  const parts = [text.subarray(0, half), text.subarray(half)].map((b, i) => ({ file: `p${i}.bin`, sha256: sha(Buffer.concat([b, Buffer.from(String(i))])), bytes: b.length }));
  await ev.put(whole, text);
  x.ctx.storage.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
    VALUES ('INFO-2026-0125', 'information', 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1)`);
  for (const p of parts) row("INFO-2026-0125", "snapshots/minutes.txt", p.bytes, p.sha256)(x);
  const document = { file: "snapshots/minutes.txt", locator: "https://r.example/minutes.txt", retrieved: "2026-10-22T05:00:00Z",
    profile: { format: { format: "undetermined", confidence: "none", signals: [] }, source_content_type: "text/plain", jurisdiction_view: null },
    capture: { sha256: whole, bytes: text.length, content_type: "text/plain", transport: { http_headers: [["content-type", "text/plain"]] } }, parts };
  x.ctx.storage.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?,?,?,?,?,?)`,
    "INFO-2026-0125", "data/provenance.json", JSON.stringify({ documents: [document] }), null, 1, "x");
  const ex = extractionOf(x.ctx);
  ex.writeReading({ bundleId: "INFO-2026-0125", captureSha: whole, reading: OLD(), composed: true });
  /* a reading with text, in the same store, is not owed */
  const fine = sha("another notice");
  ex.writeReading({ bundleId: "INFO-2026-0125", captureSha: fine, reading: { found: true, entities: [{ kind: "meeting", key: "1" }], basis: "read" }, composed: true });
  assert.equal(aReading(ex.readingFor(whole, "class:admin")).repairable, true);
  /* these readings are the old chain's, written before this release: the store has no record of the repair migration, as a
     store that predates it has none (the plane registers the ledger at construction, store.mjs, so the first boot above ran the
     migration over an empty store); then the release's boot over the same storage (the deploy's restart) */
  x.ctx.storage.sql.exec(`DELETE FROM reading_migrations WHERE migration = ?`, REPAIR_MIGRATION);
  const y = await store({ db: x.db, env: { CAPTURES: bucket } });
  const ey = extractionOf(y.ctx);
  /* the plane's composition handed the ledger in beside capture's `owedLater` (store.mjs); the repair runs, with no press */
  /** @param {() => boolean} f @param {number} [ms] */
  const until = async (f, ms = 5000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (f()) return true; await sleep(10); } return f(); };
  assert.ok(await until(() => pendingOf(y.ctx).list().length > 0), "the repair owed the ledger");
  assert.deepEqual(pendingOf(y.ctx).list().map((/** @type {unknown} */ r) => [fields(r).sha, fields(r).kind, fields(r).state]), [[whole, "reading", "owed"]]);
  await y.s.alarm();
  const got = aReading(ey.readingFor(whole, "class:admin"));
  assert.match(must(got.text_units, "the text units").map((u) => u.text).join(" "), /The board met on the first Tuesday/, "R-STOP: the words are in the text units");
  assert.equal("repairable" in got, false);
  assert.deepEqual(pendingOf(y.ctx).list(), [], "the entry ended");
});

/* ---- G13: the walker's 12 MB text, through the real ledger and the real reader ---- */

/* 120,000 lines of 100 bytes with their break, then ENDMARKER: 12,000,060 bytes, no blank line (reading-pipeline R40's own file). */
const LINES = 120000;
/** @param {number} i */
const lineOf = (i) => `line ${String(i).padStart(6, "0")} ` + "council-minutes ".repeat(5).padEnd(87, ".");
const longLog = () => Array.from({ length: LINES }, (_, i) => lineOf(i)).concat(["ENDMARKER" + " ".repeat(51)]).join("\n");

test("R90 (G13) seam: the 12,000,060 B text, promoted, is read to its last line by the ledger's alarm, a piece a tick: midway a search finds only what is read and the reading says it has more; at the end ENDMARKER is in the index, the state is whole and the entry has ended", { timeout: 600_000 }, async () => {
  const bucket = multipartBucket();
  const x = await store({ env: { CAPTURES: bucket } });
  const ev = must(recordOf(x.ctx).evidenceStore(), "the evidence store");
  const bytes = new TextEncoder().encode(longLog());
  assert.equal(bytes.length, 12000060);
  const d = sha(bytes);
  await ev.put(d, bytes);
  x.ctx.storage.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
    VALUES ('INFO-2026-0141', 'information', 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1)`);
  row("INFO-2026-0141", "snapshots/log.txt", bytes.length, d)(x);
  const document = { file: "snapshots/log.txt", locator: "https://r.example/log.txt", retrieved: "2026-10-22T05:00:00Z",
    profile: { profiled_from_text: true, format: { format: "undetermined", confidence: "none", signals: [] }, source_content_type: "text/plain", jurisdiction_view: null },
    capture: { sha256: d, bytes: bytes.length, content_type: "text/plain", transport: { http_headers: [["content-type", "text/plain"]] } } };
  x.ctx.storage.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?,?,?,?,?,?)`,
    "INFO-2026-0141", "data/provenance.json", JSON.stringify({ documents: [document] }), null, 1, "x");
  /* the door's deferral of a read that will not fit the request (control-plane R120, G5): owed to the ledger */
  assert.equal((await x.fetch(`/pendingadd?kind=reading&sha=${d}&store=bio`, { method: "POST" })).status, 200);
  const ex = extractionOf(x.ctx);
  const fts = (/** @type {string} */ term) => x.db.prepare(`SELECT rowid FROM capture_text_fts WHERE capture_text_fts MATCH ?`).all(term).length;
  const owed = () => pendingOf(x.ctx).list().filter((/** @type {unknown} */ r) => fields(r).sha === d && fields(r).kind === "reading");
  assert.equal(owed().length, 1);
  let ticks = 0;
  /** @type {{reading: ReadingAnswer, end: number, some: number, entry: unknown} | null} */
  let midway = null;
  while (owed().length && owed()[0].state === "owed" && ticks < 80) {
    await x.s.alarm();
    ticks++;
    if (ticks === 3) midway = { reading: aReading(ex.readingFor(d, "class:admin")), end: fts("ENDMARKER"), some: fts("council"), entry: owed()[0] };
  }
  assert.ok(ticks > 6 && ticks < 80, `read in ${ticks} ticks`);
  const mid = must(midway, "the reading midway");
  assert.equal(mid.reading.more, true, "midway the reading says it has more");
  /* the comparisons as the language makes them of a count that may be null: as numbers */
  assert.ok(Number(mid.reading.read_through) > 0 && Number(mid.reading.read_through) < Number(mid.reading.total));
  assert.equal(mid.end, 0, "midway a search finds only what is read: the last line is not found");
  assert.ok(mid.some > 0);
  assert.equal(fields(mid.entry).state, "owed", "and the entry is still the ledger's");
  assert.deepEqual(owed(), [], "at the end the entry has ended");
  const got = aReading(ex.readingFor(d, "class:admin"));
  assert.deepEqual([got.more, got.read_through, got.total], [false, 12000060, 12000060]);
  assert.equal(fts("ENDMARKER"), 1, "R-STOP: the last line is in the index");
  const st = x.db.prepare(`SELECT state, offered, written, over_bound FROM capture_text_state WHERE capture_sha=?`).get(d);
  assert.deepEqual({ ...st }, { state: "whole", offered: LINES + 1, written: LINES + 1, over_bound: 0 });
  const last = x.db.prepare(`SELECT seq, text FROM capture_text WHERE capture_sha=? ORDER BY seq DESC LIMIT 1`).get(d);
  assert.deepEqual({ ...last }, { seq: LINES, text: "ENDMARKER" });
  const near = x.db.prepare(`SELECT ref FROM capture_text WHERE capture_sha=? AND seq=?`).get(d, LINES - 5);
  assert.ok(near, "a passage near the end is in the index with its address");
  assert.equal(must(got.reading, "the reading").words_read, must(got.reading, "the reading").words_total, "every word read");
});
