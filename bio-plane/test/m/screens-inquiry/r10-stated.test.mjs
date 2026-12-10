/* screens-inquiry fix round 10 (T51), the seam (R-SEAM) of causes 1, 2a and 4 (G1; K5055; diagnosis `build/plan/diagnosis-R10-a-1.md`; K4426; K4990): the whole path from the member's own
 * upload to what the Document page draws, over the REAL plane and the REAL OCR member (both booted by Miniflare from their own code, the member from its committed bytes), every file made
 * by the walkers' own generator recipes (`imggen`, `pdfgen`, `sheetgen`, `make-zip`), nothing scripted. R1 (R96, amended): a final reading is drawn by its OWN reason and figures; the
 * size sentence ("which is more than your team's Civicsmith can read") only for a size reason. R2a (R96): a size refusal draws the reading's own size and limit, each in the unit it
 * measures, the exact count where two figures would print alike, never the stored size of the file. R4 (R133): an archive's own page says it is an archive with its member count, has a
 * door to the archive screen and offers no read act, before or after any read. Sentences are asserted by their keys' words (K3810), never typed. */
import "../../sandbox.mjs";
import "./fixtures.mjs"; /* registers every owner's declarations before anything reads an op (R81) */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
/** @import { RequestInit } from "miniflare" */
import { OPS } from "../../../src/op-declarations/index.mjs";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";
import { ARCHIVE_SCREEN } from "../../../src/screens-intake/archive.mjs";
import { hasWord } from "../../../src/setup-words/index.mjs";
import { boot, counted } from "../interface-shell/harness.mjs";
import { generate } from "../../corpus.mjs";
import { makeZip } from "../../make-zip.mjs";
import { SCREENS, main, actsIn, word } from "./fixtures.mjs";
import { Element } from "../interface-shell/dom.mjs";
/** @import { Page, PageRequest } from "../interface-shell/harness.mjs" */
/** @import { WordVars } from "../../../src/setup-words/index.mjs" */
/** @import { ZipEntry } from "../../make-zip.mjs" */
/** @import { CorpusRecipe } from "../../corpus.mjs" */

/* ---- reading what the door, the providers and the page answer ----
 * The door's answers are the plane's own (R2: what its own door answers its tests): read as unknown, member by member, as
 * the plain reads they replace read them. What a provider hands with no stated kind (screens-intake's `promoteDocument`,
 * the screens' fixtures' `main` and `actsIn`, the document stand-in's finders) is read as unknown and narrowed here; the
 * call stays listed until the provider states it. */
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** `v.a.b`: a step from null or undefined throws a TypeError, as that read would; a step from a value that is no object
 *  reads undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let here = v;
  for (const k of path) {
    if (here === null || here === undefined) throw new TypeError(`Cannot read properties of ${here} (reading '${k}')`);
    here = isMembers(here) ? here[k] : undefined;
  }
  return here;
};
/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** An element of interface-shell's document stand-in; null or any other value throws a TypeError, as reading `member`
 *  of it did. @param {unknown} v @param {string} member @returns {Element} */
const must = (v, member) => {
  if (v instanceof Element) return v;
  throw new TypeError(`Cannot read properties of ${v} (reading '${member}')`);
};
/** The page's main region (`main(p)`, which states no kind), read as unknown; one that is not there throws, as reading
 *  `member` of it did. @param {Page} p @param {string} member @returns {Element} */
const mainOf = (p, member) => must(main(p), member);
/** The first element under `root` that `sel` finds, or null (the stand-in's finder states no kind for it).
 *  @param {Element} root @param {string} sel @returns {Element | null} */
const find = (root, sel) => {
  /** @type {unknown} */
  const found = root.querySelector(sel);
  return found === null ? null : must(found, sel);
};
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;
/** The acts drawn under `el` (`actsIn`, which states no kind), read as unknown: a list of the acts' names.
 *  @param {Element} el @returns {unknown[]} */
const actsOf = (el) => {
  /** @type {unknown} */
  const acts = actsIn(el);
  if (!isList(acts)) throw new TypeError("actsIn(...).some is not a function");
  return acts;
};
/** Every element under `root` that `sel` finds (the stand-in's finder states no kind for its answer).
 *  @param {Element} root @param {string} sel @returns {Element[]} */
const findAll = (root, sel) => {
  /** @type {unknown} */
  const all = root.querySelectorAll(sel);
  if (!isList(all)) throw new TypeError(`querySelectorAll(${sel}) is not a list`);
  return all.map((e) => must(e, "getAttribute"));
};
/** A list the code below maps or walks; anything else throws a TypeError, as calling `map` on it did.
 *  @param {unknown} v @param {string} what @returns {unknown[]} */
const listOf = (v, what) => {
  if (!isList(v)) throw new TypeError(`${what}.map is not a function`);
  return v;
};
/** A text the code below calls a text's method on; anything else throws a TypeError, as that call did.
 *  @param {unknown} v @param {string} what @returns {string} */
const textOf = (v, what) => {
  if (typeof v !== "string") throw new TypeError(`${what} is not a function`);
  return v;
};

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
/* the member booted from its committed bytes (what ocr-worker's own helper does; ocr-worker is not in this module's `uses`, so the recipe is stated here) */
const MEMBER_ROOT = fileURLToPath(new URL("../../../../ocr-worker/", import.meta.url));
const MEMBER_BUNDLE = fileURLToPath(new URL("../../../../ocr-worker/dist/ocr-worker.bundled.mjs", import.meta.url));
const MEMBER_WASM = fileURLToPath(new URL("../../../../ocr-worker/assets/tesseract-core.wasm", import.meta.url));
const MEMBER_DATA = fileURLToPath(new URL("../../../../ocr-worker/assets/eng.traineddata", import.meta.url));
const ocrWorkerDef = () => ({ name: "ocr-worker", modulesRoot: MEMBER_ROOT, compatibilityDate: "2026-07-01", r2Buckets: ["CAPTURES"], bindings: { VERSION: "test" },
  modules: [{ type: "ESModule", path: MEMBER_BUNDLE, contents: readFileSync(MEMBER_BUNDLE, "utf8") },
    { type: "CompiledWasm", path: MEMBER_WASM, contents: readFileSync(MEMBER_WASM) },
    { type: "Data", path: MEMBER_DATA, contents: readFileSync(MEMBER_DATA) }] });
const ADM = "adm-r10stated-0123456789abcdef", PASSWORD = "the founder's long password";
const mf = new Miniflare({ workers: [
  { name: "plane", modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
    modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
    serviceBindings: { OCR_WORKER: "ocr-worker" },
    bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-r10stated-0123456789abcdef", PROBE_TOKEN: "prb-r10stated-0123456789abcdef", VERSION: "4.6.0", INSTANCE_NAME: "r10stated-town",
                GOVERNOR_APPETITE_PER_MIN: "600000", GOVERNOR_SUBRESOURCE_STAGGER_MS: "0" } },
  ocrWorkerDef(),
] });
after(() => mf.dispose());
const ORIGIN = "https://group.example";
/** @param {string} url @param {RequestInit<{}>} [init] */
const door = (url, init = {}) => mf.dispatchFetch(new URL(url, ORIGIN).href, init);
/** @param {number} ms @returns {Promise<void>} */
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** @typedef {{authorization: string}} Auth the founder's credential, as the header that carries it (`authorization`) */
/** @type {Auth | null} */
let AUTH = null;
/** @returns {Promise<Auth>} */
async function founder() {
  if (AUTH) return AUTH;
  await (await door("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) })).arrayBuffer();
  const signed = await (await door("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(at(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  AUTH = { authorization: `Bearer ${at(signed, "result", "token")}` };
  return AUTH;
}
/** A request the screens' kit sends: its query and, for a POST, its body. @typedef {{query?: {[name: string]: string}, body?: unknown}} KitRequest */
/** @param {Auth} auth */
const screenCall = (auth) => ({ now: () => Date.now(), digest: async (/** @type {string} */ s) => createHash("sha256").update(s).digest("hex"),
  call: async (/** @type {string} */ op, /** @type {KitRequest} */ { query = {}, body } = {}) => (await (body === undefined ? door(`/api/?${new URLSearchParams(Object.fromEntries([["op", op], ...Object.entries(query)]))}`, { method: "GET", headers: { authorization: auth.authorization, "content-type": "application/json" } })
      : door(`/api/?${new URLSearchParams(Object.fromEntries([["op", op], ...Object.entries(query)]))}`, { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify(body) }))).json() });
/** @param {Auth} auth */
const rawForwarded = (auth) => Object.fromEntries(Object.keys(OPS).map((op) => [op, async (/** @type {PageRequest} */ req) => {
  /** @type {unknown} the page's own body, of no kind the harness states */
  const body = req.body;
  const r = await (body === undefined ? door(`/api/?${new URLSearchParams(Object.fromEntries([...Object.entries(req.query), ["op", op]]))}`, { method: "GET", headers: { authorization: auth.authorization, "content-type": "application/json" } })
      : door(`/api/?${new URLSearchParams(Object.fromEntries([...Object.entries(req.query), ["op", op]]))}`, { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify(body) }));
  return { status: r.status, json: await r.json().catch(() => null) };
}]));
/** every forwarding function is counted, so `settle()` waits on a late forwarded read (interface-shell K5242) @param {Auth} auth */
const forwarded = (auth) => Object.fromEntries(Object.entries(rawForwarded(auth)).map(([op, f]) => [op, counted(f)]));
/** @param {Auth} auth @param {Buffer} bytes @param {string} name @param {string} type @returns {Promise<unknown>} */
const upload = async (auth, bytes, name, type) => at(await (await door(`/api/?op=captureupload&statement=r10stated&name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`, { method: "POST", headers: { authorization: auth.authorization }, body: bytes })).json(), "result");
/** @param {Page} p @param {() => boolean} done @param {number} [ms] */
const until = async (p, done, ms = 90000) => {
  const end = Date.now() + ms;
  for (;;) { await p.settle(20); if (done()) return true; if (Date.now() > end) return false; await pause(100); }
};
/** @param {unknown} el */
const text = (el) => String(el && at(el, "textContent") || "");
/** @param {CorpusRecipe} recipe */
const bytesOf = async (recipe) => Buffer.from(await generate(recipe).bytes());

/** The member's own act: upload, filed by the screen's own promotion; then the plane's reading, waited for until it has said what it will say; then the page over the real door. */
/** @param {Buffer} bytes @param {string} name @param {string} type @param {{tried?: boolean, ready?: (r: unknown) => boolean}} [o] */
async function probe(bytes, name, type, { tried = false, ready = () => true } = {}) {
  const auth = await founder();
  const cs = screenCall(auth);
  const up = await upload(auth, bytes, name, type);
  assert.ok(up && at(up, "capture") && at(up, "document"), "the upload is held: " + JSON.stringify(up).slice(0, 300));
  /** @type {unknown} screens-intake states no kind for the promotion's answer */
  const filed = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: at(up, "document"), title: name, locator: at(up, "document", "locator"), project: "" });
  assert.equal(at(filed, "refused"), undefined, JSON.stringify(filed).slice(0, 300));
  const sha = at(up, "capture", "sha256");
  const readNow = async () => at(await (await door(`/api/?op=reading&sha256=${sha}`, { headers: { authorization: auth.authorization } })).json(), "result");
  const settle = async () => {
    /** @type {unknown} */
    let r = null;
    for (const end = Date.now() + 120000; Date.now() < end;) {
      r = await readNow();
      if (r && at(r, "found") === true && at(r, "more") !== true && at(r, "reading") && (at(r, "reading", "failure") || at(r, "completeness")) && ready(r)) return r;
      await pause(400);
    }
    return r;
  };
  let reading = await settle();
  if (tried) { /* the ledger's one attempt: what the member's "Read it" does */
    await (await door("/api/?op=readheld", { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify({ sha }) })).arrayBuffer();
    reading = await settle();
  }
  /* the archive screen is booted too: a door to a screen the app does not hold is not drawn as a link (interface-shell R12) */
  const open = async () => {
    /* the archive screen is booted too: a door to a screen the app does not hold is not drawn as a link (interface-shell R12) */
    const page = await boot({ screens: unstated([...SCREENS, ARCHIVE_SCREEN]), plane: forwarded(auth), path: "/app/document/" + at(filed, "bundleId") });
    assert.ok(await until(page, () => !!find(mainOf(page, "querySelector"), "[data-text-state], [data-archive]")), "the page is drawn");
    /* a reading that states itself draws its statement; a whole one draws none, and is not waited for */
    const states = !!(reading && at(reading, "reading") && (at(reading, "reading", "failure") || (at(reading, "completeness") && at(reading, "completeness", "state") === "stated")));
    await until(page, () => !!find(mainOf(page, "querySelector"), "[data-reading]") || !!find(mainOf(page, "querySelector"), "[data-archive]"), states ? 30000 : 1500);
    return page;
  };
  const page = await open();
  return { page, reading, sha, bundleId: at(filed, "bundleId"), shown: () => text(main(page)), open, tryRead: async () => (await (await door("/api/?op=readheld", { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify({ sha }) })).arrayBuffer()) };
}
/* the size sentence's own tail, read from its key: the stem a non-size reading must never carry */
const STEM = textOf(textOf(word("screen.document.reading.stated", { size: "@@" }).split("@@")[1], "split").split(".")[0], "trim").trim();
/** @param {string} a @param {string} b */
const same = (a, b) => a.replace(/\s+/g, " ").trim() === b.replace(/\s+/g, " ").trim();
const SIZE_REASON = "TOO_LARGE";
/* what the plane's reading states of itself: its reason and, failing a word held for it, its own sentence */
/** @param {unknown} reading */
const refusedReasons = (reading) => [...new Set(listOf((at(reading, "reading") && at(reading, "reading", "ocr_refused")) || [], "ocr_refused").map((r) => String((r && at(r, "reason")) || "")).filter(Boolean))];
/** @param {unknown} reading */
const reasonOf = (reading) => String((at(reading, "reading") && at(reading, "reading", "reason")) || at(reading, "reason") || refusedReasons(reading)[0] || "");
/** @param {unknown} reading */
const ownSentence = (reading) => String((at(reading, "completeness") && at(reading, "completeness", "why")) || (at(reading, "reading") && at(reading, "reading", "basis")) || "").trim();
/** @param {string} t @param {unknown} reading @param {string} label */
function assertOwnReading(t, reading, label) {
  assert.ok(!t.includes(STEM), `${label}: the size sentence's stem is never drawn for a reading whose reason is not a size: ${t.slice(0, 400)}`);
  const reason = reasonOf(reading);
  assert.notEqual(reason, SIZE_REASON, `${label}: the shape is a reading with no size reason`);
  for (const c of refusedReasons(reading)) if (hasWord("refusal." + c)) assert.ok(t.includes(word("refusal." + c)), `${label}: the word held for the member's reason ${c} is drawn`);
  if (reason && hasWord("refusal." + reason)) assert.ok(t.includes(word("refusal." + reason)), `${label}: the word held for ${reason} is drawn`);
  else if (ownSentence(reading)) assert.ok(t.replace(/\s+/g, " ").includes(ownSentence(reading).replace(/\s+/g, " ")), `${label}: the statement the reading states is drawn: ${ownSentence(reading)}`);
}

test("R1 R96 G1 (the real plane, the real OCR member) a PNG the reader finds nothing in (A7): the page draws what the reading states, never the size sentence for a 6 KB picture", async () => {
  const { reading, shown } = await probe(await bytesOf({ kind: "png", seed: "rw9-A-7", size: { lines: 3 } }), "a7.png", "image/png", { ready: (r) => isList(at(r, "reading", "ocr_refused")) || (isList(at(r, "text_units")) && Number(at(r, "text_units", "length")) > 0) });
  assertOwnReading(shown(), reading, "NOTHING_TRANSCRIBED png");
});

test("R1 R96 G1 (the real plane, the real OCR member) a PNG turned sideways (A8): the page draws what the reading states, never the size sentence", async () => {
  const { reading, shown } = await probe(await bytesOf({ kind: "png", seed: "rw9-A-8", size: { lines: 3 }, degrade: { turn: 90 } }), "a8.png", "image/png", { ready: (r) => isList(at(r, "reading", "ocr_refused")) || (isList(at(r, "text_units")) && Number(at(r, "text_units", "length")) > 0) });
  assertOwnReading(shown(), reading, "turned png");
});

test("R1 R96 G1 (the real plane) an encrypted PDF (A2): the page draws the word held for its reason, never the size sentence", async () => {
  const { reading, shown } = await probe(await bytesOf({ kind: "pdf", seed: "rw9-A-2", size: { pages: 2 }, encryption: { method: "aes", user: "walkpw" } }), "a2.pdf", "application/pdf");
  assertOwnReading(shown(), reading, "encrypted pdf");
});

test("R1 R96 G1 (the real plane) text bytes in a file called .doc after the ledger's one attempt (C4): the page draws what the reading states, never the size sentence for a 140-byte file", async () => {
  const { reading, shown } = await probe(Buffer.from("legacy word text walk ".repeat(7)), "y.doc", "", { tried: true });
  assertOwnReading(shown(), reading, ".doc text");
});

test("R1 R96 G1 (the real plane) a DOCX with 300,000 paragraphs (C6): the page draws what the reading states, never the size sentence for a 30 KB file", async () => {
  const para = "<w:p><w:r><w:t>a</w:t></w:r></w:p>";
  /** @param {string} s */
  const enc = (s) => new TextEncoder().encode(s);
  const docx = makeZip([
    { name: "[Content_Types].xml", data: enc('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>') },
    { name: "_rels/.rels", data: enc('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>') },
    { name: "word/document.xml", data: enc('<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + para.repeat(300000) + "</w:body></w:document>") },
  ]);
  const { reading, shown } = await probe(Buffer.from(docx), "c6.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  assertOwnReading(shown(), reading, "docx over the object bound");
});

test("R1 R96 G1 (the real plane) a PDF cut short (A5b): the page draws what the reading states, never the size sentence", async () => {
  const { reading, shown } = await probe(await bytesOf({ kind: "pdf", seed: "rw9-A-5b", size: { pages: 4 }, truncate: 0.7 }), "a5b.pdf", "application/pdf");
  assertOwnReading(shown(), reading, "truncated pdf");
});

/** @param {unknown} reading */
const notesOf = (reading) => listOf((at(reading, "reading") && at(reading, "reading", "recovery_notes")) || at(reading, "recovery_notes") || [], "notes");
/** @param {unknown} n @returns {WordVars} */
const NOTE_VARS = (n) => { if (at(n, "note") === "pages_missing") return { missing: String(at(n, "missing")), of: String(at(n, "of")) }; return {}; };

test("R9 R62 (the real plane) a PDF cut at 70 per cent: each recovery note the reading lists is drawn by the design's key, with the pages missing and the total; a sound PDF draws none", async () => {
  const cut = await probe(await bytesOf({ kind: "pdf", seed: "b60-recovery-cut", size: { pages: 4 }, truncate: 0.7 }), "cut.pdf", "application/pdf");
  const notes = notesOf(cut.reading);
  assert.ok(notes.length > 0, "the plane lists the repair a cut file needed: " + JSON.stringify(at(cut.reading, "reading")).slice(0, 300));
  for (const n of notes) {
    /* the design's row once rows.mjs is regenerated (the round's end); until then the page draws the key */
    const key = "screen.document.recovery." + at(n, "note");
    assert.ok(cut.shown().replace(/\s+/g, " ").includes(hasWord(key) ? word(key, NOTE_VARS(n)) : key), at(n, "note") + " is drawn");
  }
  assert.equal(findAll(mainOf(cut.page, "querySelectorAll"), "[data-recovery]").length, notes.filter((n) => { const note = at(n, "note"); return typeof note === "string" && ["xref_reconstructed", "pdf_truncated", "pages_missing"].includes(note); }).length);
  /* control: a sound file lists no note and the page draws none */
  const sound = await probe(await bytesOf({ kind: "pdf", seed: "rw9-sound", size: { pages: 2 } }), "sound.pdf", "application/pdf");
  assert.equal(notesOf(sound.reading).length, 0);
  assert.equal(findAll(mainOf(sound.page, "querySelectorAll"), "[data-recovery]").length, 0);
});

/* the figures a size refusal draws, each in the unit it measures; a unit's own row when held, else the exact count alone */
/** @param {unknown} n */
const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
/** @param {string} m */
const UNIT = (m) => "screen.document.reading.unit." + m;
/** @param {unknown} n read as a number where divided, as dividing it does @param {string} metric @param {boolean} alike */
const fig = (n, metric, alike) => (metric === "bytes" && !alike ? word("size.mb", { n: (Number(n) / 1048576).toFixed(1) }) : hasWord(UNIT(metric)) ? word(UNIT(metric), { n: grouped(n) }) : grouped(n));

test("R2a R96 G1 (the real plane) an ODS whose content.xml is 31.7 MB (B2d): the page draws the reading's own size and limit, never the 2.0 MB the file is stored at", async () => {
  const bytes = await bytesOf({ kind: "ods", seed: "rw9-B-2d", size: { rows: 45000, cols: 6 } });
  const { reading, shown } = await probe(bytes, "b2d.ods", "application/vnd.oasis.opendocument.spreadsheet");
  const r = at(reading, "reading");
  assert.equal(at(r, "reason"), SIZE_REASON, "the plane states a size refusal: " + JSON.stringify(r).slice(0, 300));
  assert.ok(Number.isFinite(at(r, "size")) && Number.isFinite(at(r, "bound")) && Number(at(r, "size")) > Number(at(r, "bound")));
  const t = shown();
  assert.ok(t.includes(word("screen.document.reading.toolarge", { size: fig(at(r, "size"), "bytes", false), limit: fig(at(r, "bound"), "bytes", false) })), "the measured part's size and the limit: " + t.slice(0, 500));
  assert.notEqual(at(reading, "bytes"), at(r, "size"), "the stored size of the file is not the figure refused");
  assert.ok(!t.includes(word("screen.document.reading.stated", { size: word("size.mb", { n: (Number(at(reading, "bytes")) / 1048576).toFixed(1) }) })), "never the stored size as the refused one");
});

test("R2a R96 G1 (the real plane) a CSV of 1,048,577 rows (B3d): the page draws the row count and its limit as counts, never a byte size", async () => {
  const bytes = await bytesOf({ kind: "csv", seed: "rw9-B-3d", size: { rows: 1048576, cols: 1 } });
  const { reading, shown, page } = await probe(bytes, "b3d.csv", "text/csv");
  const r = at(reading, "reading");
  assert.equal(at(r, "reason"), SIZE_REASON);
  assert.equal(at(r, "size"), 1048577);
  assert.equal(at(r, "bound"), 1048576);
  const t = shown();
  assert.ok(t.includes(word("screen.document.reading.toolarge", { size: fig(at(r, "size"), "rows", true), limit: fig(at(r, "bound"), "rows", true) })), "the row count and the row limit: " + t.slice(0, 500));
  const statement = text(find(mainOf(page, "querySelector"), '[data-reading="stated"]'));
  assert.ok(!statement.includes(word("size.mb", { n: (Number(at(reading, "bytes")) / 1048576).toFixed(1) })) && !statement.includes(word("size.kb", { n: String(Math.round(Number(at(reading, "bytes")) / 1024)) })), "no byte size of the file is drawn in the statement");
});

test("R2a R96 G1 (the real plane) a PDF one byte over the limit (A4c): the size and the limit are told apart by their exact counts; control: it is a size refusal, so the size sentence stays", async () => {
  const bytes = await bytesOf({ kind: "pdf", seed: "rw9-A-4c", size: { bytes: 25165825 } });
  assert.equal(bytes.length, 25165825);
  const { reading, shown } = await probe(bytes, "a4c.pdf", "application/pdf");
  const r = at(reading, "reading");
  assert.equal(at(r, "reason"), SIZE_REASON);
  assert.equal(at(r, "size"), 25165825);
  assert.equal(at(r, "bound"), 25165824);
  const t = shown();
  assert.ok(t.includes(word("screen.document.reading.toolarge", { size: fig(at(r, "size"), "bytes", true), limit: fig(at(r, "bound"), "bytes", true) })), "one byte over reads as one byte over: " + t.slice(0, 500));
  assert.notEqual(fig(at(r, "size"), "bytes", true), fig(at(r, "bound"), "bytes", true));
});

test("R4 R133 G1 (the real plane) a ZIP of three text files (C1): its own page says it is an archive with three members and has a door to the archive screen; no read is offered, before or after the ledger's attempt; never the size sentence", async () => {
  /** @param {string} s */
  const enc = (s) => new TextEncoder().encode(s);
  const zip = makeZip([1, 2, 3].map(/** @returns {ZipEntry} */ (i) => ({ name: `m${i}.txt`, data: enc(`member number ${i} has some words in it, enough to be read as text`) })));
  const { page: first, shown: shownFirst, open, tryRead } = await probe(Buffer.from(zip), "c1.zip", "application/zip");
  await tryRead(); /* the ledger's one attempt, as the member's "Read it" would make it, were it offered */
  const second = await open();
  /** @type {[string, Page][]} each page, before and after the read */
  const pages = [["before", first], ["after", second]];
  for (const [label, page] of pages) {
    const m = mainOf(page, "querySelector");
    const note = find(m, "[data-archive]");
    assert.ok(note, `${label} a read: the page says it is an archive`);
    assert.equal(note.getAttribute("data-archive"), "3", "with its three members");
    const door = [...findAll(m, "a")].find((a) => /^\/app\/archive\//.test(a.getAttribute("href") || ""));
    assert.ok(door, `${label} a read: and a door to the archive screen`);
    assert.ok(!actsOf(m).includes("readheld") && !actsOf(m).includes("pdfstructure"), `${label} a read: no read act is offered`);
    assert.ok(!text(m).includes(STEM), `${label} a read: never the size sentence`);
    assert.ok(!(hasWord("screen.document.reading.repairable") && text(m).includes(word("screen.document.reading.repairable"))), `${label} a read: never the repair sentence`);
  }
  assert.equal(typeof shownFirst(), "string");
});

test("R133 control (the real plane) a plain text file is no archive: its page draws no archive note and keeps its reading", async () => {
  const { page } = await probe(Buffer.from("A short text document with words in it, long enough to be read as text by the reader."), "plain.txt", "text/plain");
  assert.equal(find(mainOf(page, "querySelector"), "[data-archive]"), null);
});

/* R134 (cause 37; K5055; reading-pipeline R49): the page names an encoding only when it was ASSUMED. The sentence is the row owed `screen.document.encoding.assumed`; where it is not yet
 * held the name alone is drawn, so the element and the name are asserted always and the sentence when the list holds it. */
const ENCODING_SAID = "screen.document.encoding.assumed";
const LATIN = Buffer.from("Caf\xe9 r\xe9sum\xe9 na\xefve fa\xe7ade, the minutes of the \xc9conomie committee, read at the council's meeting.".replace(/'/g, "'"), "latin1");
test("R37 R134 (the real plane) Latin-1 text uploaded as cp.txt (B4b): its page names the assumed encoding; UTF-8 with a byte-order mark and text with a declared charset name none", async () => {
  const assumed = await probe(LATIN, "cp.txt", "text/plain");
  assert.equal(at(assumed.reading, "reading", "encoding_assumed"), true, "the plane states that the encoding was assumed: " + JSON.stringify(assumed.reading).slice(0, 1500));
  const el = find(mainOf(assumed.page, "querySelector"), "[data-encoding-assumed]");
  assert.ok(el, "the page names it");
  assert.equal(el.getAttribute("data-encoding-assumed"), at(assumed.reading, "reading", "encoding"));
  assert.ok(text(el).includes(String(at(assumed.reading, "reading", "encoding"))) || (hasWord(ENCODING_SAID) && text(el).includes(word(ENCODING_SAID, { name: at(assumed.reading, "reading", "encoding") }))), "with the name");
  const bom = await probe(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("Café résumé naïve façade, the minutes of the committee, read at the council's meeting.", "utf8")]), "bom.txt", "text/plain");
  assert.equal(at(bom.reading, "reading", "encoding_assumed"), false, "a byte-order mark decided it");
  assert.equal(find(mainOf(bom.page, "querySelector"), "[data-encoding-assumed]"), null, "nothing is said of the encoding");
  const declared = await probe(Buffer.from(LATIN.toString("latin1") + " Declared as Latin-1 by its source.", "latin1"), "declared.txt", "text/plain; charset=iso-8859-1");
  assert.equal(at(declared.reading, "reading", "encoding_assumed"), false, "a declaration decided it");
  assert.equal(find(mainOf(declared.page, "querySelector"), "[data-encoding-assumed]"), null, "nothing is said of the encoding");
});
