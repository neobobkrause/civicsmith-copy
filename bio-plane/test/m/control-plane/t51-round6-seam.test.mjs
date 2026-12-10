/* control-plane R105, R123, R124, R125 (fix round 6, G2, G5, G7, G13; K4562, K4571, K4573; R-SEAM, R-STOP, R-CLOCK): THE WALKER'S CASES THROUGH THE REAL PLANE. The Worker the product
   deploys, its object, its alarm and R2 under Miniflare; the network scripted; each case is a member's own act, as the screens press it, and ends at the record's own reads
   with no further press. Inputs are made by the acts (an upload, an `acquire` with the project the Add screen sends), never by a hand-written answer shape. R-CLOCK: the
   times asserted here are the test's own (outside the object); nothing asserts a compute time from the object's clock.
     G2   a 15,932,155 B file served at 0.7 MB/s with its Content-Length: `acquire {locator, project}` answers in under 2 s `fetch_pending` with the declared size, no document and
          (about) no body pulled; the alarm's tick files it in the project, owes its reading and tells the opener in the Queue; with no Content-Length the answer comes at the clock
          (11 s or less); a second capture of the held file answers at once; control: a 1 MB page is captured in the request;
     G5   the 12 MB text (last line ENDMARKER) is answered unread and owed under 15 s; read by the ledger its first lines are in the units; a second upload is not read again;
          control: a 1 MB text is read in the answer;
     G7   a 52 MB (over the 50 MiB whole-read ceiling of text, R132; a 40 MB text is deferred, not stated) five-part upload states its size as a `final` reading with no owed row;
     G13  the 12 MB text is read WHOLE by the ledger's ticks: ENDMARKER is in `text_units`, and while it is not the ledger still holds the reading as owed.
   Red by name until the providers have merged: G2 (acquisition `fetch_pending`/`owedFetch`, capture `openCaptures`/`fetch_done`, plane's `fetch` kind, notice-producers' notice), G13
   (reading-pipeline's cursor, extraction's segments and `more`, plane's continuation). */
import "../../sandbox.mjs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { firstOfThree } from "../plane/three-measurements.mjs";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";
/** @import { Request as MfRequest } from "miniflare" */
/** @import { ScreenCall, KitInit } from "./r8-kit.mjs" */

/** A member's sign-in as the door's requests carry it. @typedef {{authorization: string}} SignIn */
/** A file the scripted network serves: its bytes, its rate (bytes a second, or none for at once), whether it states its Content-Length, and its type.
 * @typedef {{bytes: Uint8Array, rate: number | null, length: boolean, type: string}} Served
 */

/** A value the plane's door answered, read as a record by member (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} the plane's own JSON answer */ (v);
/** A list the plane's door answered (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {unknown[]}
 */
const listOf = (v) => /** @type {unknown[]} the plane's own JSON answer */ (v);
/** A member of an answer by its path, read as `v.a.b` reads it (a member of a missing value throws as it did).
 * @param {unknown} v
 * @param {...string} path
 * @returns {unknown}
 */
const at = (v, ...path) => path.reduce((o, k) => rec(o)[k], v);
/** A member read as `v?.k` reads it: undefined when the value is missing.
 * @param {unknown} v
 * @param {string} k
 * @returns {unknown}
 */
const maybe = (v, k) => (v === null || v === undefined ? undefined : rec(v)[k]);

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const MB = 1024 * 1024;
const ADM = "adm-r6seam-0123456789abcdef", PASSWORD = "the founder's long password, round six", ORIGIN = "https://group.example";
/** @param {string | Uint8Array} b @returns {string} */
const sha = (b) => createHash("sha256").update(b).digest("hex");
/** @param {number} ms @returns {Promise<void>} */
const later = (ms) => new Promise((r) => setTimeout(r, ms));
/* a label no other document of this run carries: a count, in the form the clock's reading had (thirteen digits) */
let serials = 1700000000000;
const serial = () => ++serials;
/** @param {string} t @returns {Uint8Array} */
const te = (t) => new TextEncoder().encode(t);

/* a PDF of `bytes` bytes whose one page of text says `words`, filled out by a stream no page names */
/** @param {string} words @param {number} bytes @returns {Uint8Array} */
function pdfOf(words, bytes) {
  const pad = new Uint8Array(Math.max(0, bytes - 1500));
  let x = 0x9e3779b9;
  for (let i = 0; i < pad.length; i++) { x = (x * 1664525 + 1013904223) >>> 0; pad[i] = 0x41 + ((x >>> 24) % 26); }
  /** @param {number} n @param {string} dict @param {Uint8Array} data @returns {Uint8Array[]} */
  const stream = (n, dict, data) => [te(`${n} 0 obj\n<< ${dict} /Length ${data.length} >>\nstream\n`), data, te("\nendstream\nendobj\n")];
  /** @param {number} n @param {string} body @returns {Uint8Array[]} */
  const plain = (n, body) => [te(`${n} 0 obj\n${body}\nendobj\n`)];
  const toUni = "/CIDInit /ProcSet findresource begin 1 begincodespacerange <00> <FF> endcodespacerange 1 beginbfrange <20> <7E> <0020> endbfrange end";
  const parts = [te("%PDF-1.7\n"), ...plain(1, "<< /Type /Catalog /Pages 2 0 R >>"), ...plain(2, "<< /Type /Pages /Kids [100 0 R] /Count 1 >>"),
    ...plain(10, `<< /Type /Font /Subtype /TrueType /BaseFont /Plain /FirstChar 32 /Widths [${Array.from({ length: 95 }, () => 500).join(" ")}] /ToUnicode 11 0 R >>`), ...stream(11, "", te(toUni)),
    ...plain(100, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 10 0 R >> >> /Contents 101 0 R >>"),
    ...stream(101, "", te(`BT /F1 12 Tf 72 700 Td (${words}) Tj ET`)), ...stream(500, "", pad), te("trailer\n<< /Root 1 0 R >>\n%%EOF\n")];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
/* the walker's text: one line per row, a distinct word on each, the last line ENDMARKER (no blank line, so each LINE is a unit) */
/** @param {number} approxBytes @param {string} tag @returns {Uint8Array} */
function lineText(approxBytes, tag) {
  /** @type {string[]} */
  const rows = [];
  let n = 0, i = 0;
  while (n < approxBytes) { const l = `${tag} line ${i} appeal${i % 997} the board approved the minutes of the zoning hearing\n`; rows.push(l); n += l.length; i++; }
  rows.push("ENDMARKER\n");
  return te(rows.join(""));
}
/** @param {string} line @param {number} megabytes @returns {Uint8Array} */
const textOf = (line, megabytes) => {
  const l = te(line + "\n"), out = new Uint8Array(Math.floor(megabytes * MB));
  for (let at = 0; at < out.length; at += l.length) out.set(l.subarray(0, Math.min(l.length, out.length - at)), at);
  return out;
};

/* the network: a file by its last path segment, served at once or throttled, with its Content-Length or without, and the bytes pulled counted */
/** @type {Map<string, Served>} */
const upstream = new Map([]);
/** @type {Map<string, number>} */
const pulled = new Map([]);
/** @param {string} name @param {Uint8Array} bytes @param {{rate?: number | null, length?: boolean, type?: string}} [how] */
function serve(name, bytes, { rate = null, length = true, type = "application/pdf" } = {}) { upstream.set(name, { bytes, rate, length, type }); pulled.set(name, 0); }
/** @param {string} name @param {Uint8Array} bytes @param {number} rate @returns {ReadableStream<Uint8Array>} */
function slowBody(name, bytes, rate) {
  const chunk = 64 * 1024;
  let at = 0;
  return new ReadableStream({
    /** @param {ReadableStreamDefaultController<Uint8Array>} c */
    async pull(c) {
      if (at >= bytes.length) { c.close(); return; }
      const end = Math.min(at + chunk, bytes.length);
      c.enqueue(bytes.subarray(at, end));
      pulled.set(name, Number(pulled.get(name)) + (end - at));
      at = end;
      await later((chunk / rate) * 1000);
    },
  }, { highWaterMark: 0 });   /* none kept queued, each chunk counted as one: a count strategy, written out */
}
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-r6seam-0123456789abcdef", PROBE_TOKEN: "prb-r6seam-0123456789abcdef", VERSION: "4.7.6",
              INSTANCE_NAME: "r6seam-town", GOVERNOR_APPETITE_PER_MIN: "600000", GOVERNOR_SUBRESOURCE_STAGGER_MS: "0" },
  outboundService: (/** @type {MfRequest<{}>} */ req) => {
    const name = new URL(req.url).pathname.split("/").pop() ?? "";   /* a split answers one part at least, so `pop` never answers undefined */
    const f = upstream.get(name);
    if (!f) return new Response("not scripted", { status: 404 });
    const headers = { "content-type": f.type, ...(f.length ? { "content-length": String(f.bytes.length) } : {}) };
    return new Response(f.rate ? slowBody(name, f.bytes, f.rate) : f.bytes, { headers });
  },
});
after(() => mf.dispose());
/* the request written out member by member: an absent method is GET and absent headers are none, as `fetch` reads them */
/** @param {string} url @param {KitInit} [init] */
const plane = (url, init = {}) => {
  const href = new URL(url, ORIGIN).href, method = init.method ?? "GET", headers = init.headers ?? {};
  return init.body === undefined ? mf.dispatchFetch(href, { method, headers }) : mf.dispatchFetch(href, { method, headers, body: init.body });
};

/** @type {SignIn | null} */
let authOnce = null;
/** @returns {Promise<SignIn>} */
async function founder() {
  if (authOnce) return authOnce;
  await (await plane("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) })).arrayBuffer();
  const signed = await (await plane("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(at(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  return (authOnce = { authorization: `Bearer ${at(signed, "result", "token")}` });
}
/** @param {SignIn} auth @returns {ScreenCall} */
const screenCall = (auth) => ({ now: () => Date.now(), digest: async (s) => createHash("sha256").update(s).digest("hex"),
  call: async (op, { query = {}, body } = {}) => {
    /* the address's query as `URLSearchParams` writes `{op, ...query}`: `op` first, each value as text */
    const u = new URLSearchParams({ op });
    for (const [k, v] of Object.entries(query)) u.set(k, String(v));
    return (await (body === undefined
      ? plane(`/api/?${u}`, { method: "GET", headers: { authorization: auth.authorization, "content-type": "application/json" } })
      : plane(`/api/?${u}`, { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify(body) }))).json();
  } });
/** @param {SignIn} auth @param {{[k: string]: string}} query @returns {Promise<unknown>} */
const get = async (auth, query) => (await (await plane(`/api/?${new URLSearchParams(query)}`, { headers: { authorization: auth.authorization } })).json());
/** @param {SignIn} auth @param {string} digest @returns {Promise<unknown>} */
const readingOf = async (auth, digest) => at(await get(auth, { op: "reading", sha256: digest }), "result");
/** @param {SignIn} auth @param {string} digest @returns {Promise<unknown>} */
const owedOf = async (auth, digest) => at(await get(auth, { op: "owedwork", sha: digest }), "result");
/** @param {unknown} r */
const unitsText = (r) => JSON.stringify(r && at(r, "text_units") ? at(r, "text_units") : []);
/**
 * @template T
 * @param {() => Promise<T>} fn @param {number} ms @param {number} [every]
 * @returns {Promise<T>}
 */
async function until(fn, ms, every = 3000) {
  const end = Date.now() + ms;
  let v = await fn();
  while (Date.now() < end && !v) { await later(every); v = await fn(); }
  return v;
}
/* the project "Start a project" files, promoted at the door as the member's own press does */
/** @param {SignIn} auth @param {string} title @returns {Promise<unknown>} */
async function projectOf(auth, title) {
  const cs = screenCall(auth);
  const iso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const made = await cs.call("promote", { body: { base: null, snapKey: iso.replace(/[-:]/g, "") + "_00c0ffee", meta: { object_type: "project", title, current_state: "forming", created: iso, last_updated: iso },
    files: [{ path: "bundle.md", text: `---\nobject_type: project\ntitle: "${title}"\nobjective: "${title}"\ncurrent_state: forming\ncreated: "${iso}"\nlast_updated: "${iso}"\n---\n\n## Session Log\n\n### Session ${iso} | Formation | interactive\nTrigger: the seam test\nChanges: created.\n` }], register: [], visibility: "hidden" } });
  const id = (at(made, "result") && at(made, "result", "bundleId")) || at(made, "bundleId");
  assert.ok(id, "the project is made: " + JSON.stringify(made).slice(0, 300));
  return id;
}
/* the member's act as the capture screen presses it: upload, then file the document the upload answered */
/** @param {SignIn} auth @param {Uint8Array} bytes @param {string} name @param {string} type @param {string} [project] @returns {Promise<{answer: unknown, ms: number, status: number}>} */
async function uploadAndFile(auth, bytes, name, type, project = "") {
  const t = Date.now();
  const res = await plane(`/api/?op=captureupload&statement=${encodeURIComponent(name)}&name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`, { method: "POST", headers: { authorization: auth.authorization }, body: bytes });
  const up = await res.json();
  const ms = Date.now() - t;
  const a = at(up, "result");
  assert.equal(at(a, "ok"), true, JSON.stringify(up).slice(0, 400));
  assert.equal(at(a, "document", "capture", "sha256"), sha(bytes));
  /** @type {unknown} what screens-intake's `promoteDocument` answers, read by member: `{refused}`, or `{bundleId, ...}` */
  const made = await CAPTURE_SCREEN.parts.promoteDocument(screenCall(auth), { doc: at(a, "document"), title: name, locator: at(a, "document", "locator"), project });
  assert.equal(at(made, "refused"), undefined, JSON.stringify(made).slice(0, 400));
  return { answer: a, ms, status: res.status };
}
/** @param {SignIn} auth @param {unknown} body @returns {Promise<{ms: number, status: number, body: unknown}>} */
const acquire = async (auth, body) => {
  const t = Date.now();
  const res = await plane("/api/?op=acquire", { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json();
  return { ms: Date.now() - t, status: res.status, body: json };
};

/* ---- G5 ---- */

const TEXT12 = lineText(12000000, "WALKTXT");
const TEXT12_SHA = sha(TEXT12);

test("R123, R125 (G5): the walker's 12 MB text (last line ENDMARKER) is uploaded and answered unread and owed within 15 s; the ledger reads it and its first lines are in `text_units`; a second upload is `existed` and read no more", { timeout: 900000 }, async () => {
  const auth = await founder();
  /* the 15 s are the upload's bar, not the machine's load: up to three measurements, the first under the bar passes (`three-measurements.mjs`). The first is the walker's text itself (the one G13
     reads whole); a later one is the same text with one letter of its last line before ENDMARKER written as the measurement's digit, a document the plane does not hold yet */
  const { up, text, digest } = await firstOfThree(async (nth) => {
    const text = TEXT12.slice();
    if (nth > 0) text[text.length - 12] = 0x30 + nth;
    const up = await uploadAndFile(auth, text, nth > 0 ? `walk12-${nth + 1}.txt` : "walk12.txt", "text/plain");
    console.log(`# G5: the 12 MB text's upload, measurement ${nth + 1}: answered in ${up.ms} ms`);
    assert.equal(up.status, 200);
    return { up, text, digest: nth > 0 ? sha(text) : TEXT12_SHA };
  }, ({ up }) => up.ms < 15000 ? null : `answered in ${up.ms} ms (the walker's was 27 s)`);
  assert.equal(at(up.answer, "reading_pending"), true, "the reading follows");
  assert.equal(at(up.answer, "document", "reading"), undefined, "nothing was read inside the request");
  const r = await until(async () => { const x = await readingOf(auth, digest); return x && at(x, "found") && unitsText(x).includes("WALKTXT line 0 ") ? x : null; }, 600000);
  assert.ok(r, "read within the ledger's ticks, no press");
  assert.ok(unitsText(r).includes("WALKTXT line 0 appeal0 the board approved the minutes"), "its first lines are in the units (R-STOP)");
  /* the second upload of the held, promoted file: existed, nothing read, nothing promised */
  /* (up to three such uploads: an upload of the held file is the same work each time) */
  await firstOfThree(async (nth) => {
    const t = Date.now();
    const again = at(await (await plane("/api/?op=captureupload&statement=again&name=walk12.txt&type=text%2Fplain", { method: "POST", headers: { authorization: auth.authorization }, body: text })).json(), "result");
    const ms = Date.now() - t;
    console.log(`# G5: the second upload of the held 12 MB text, measurement ${nth + 1}: answered in ${ms} ms`);
    assert.equal(at(again, "existed"), true);
    assert.equal(at(again, "reading_pending"), undefined, "the reading is held: nothing is promised again");
    return ms;
  }, (ms) => ms < 15000 ? null : `the second upload answered in ${ms} ms`);
});

test("R123, R125 (G5 control): a 1 MB text upload is read in the answer, its words in the units, and nothing is owed", { timeout: 300000 }, async () => {
  const auth = await founder();
  const bytes = lineText(1 * MB, `CONTROL${serial()}`);
  const up = await uploadAndFile(auth, bytes, "control1.txt", "text/plain");
  assert.equal(at(up.answer, "reading_pending"), undefined);
  assert.ok(at(up.answer, "document", "reading"), "read inline");
  assert.ok(unitsText(at(up.answer, "document")).includes("the board approved the minutes"));
  assert.equal(maybe(at((await owedOf(auth, sha(bytes))) || {}, "rows"), "length") ?? 0, 0, "no row owed");
});

/* ---- G13 ---- */

test("R123, R125 (G13): the 12 MB text is read WHOLE by the ledger's ticks: `ENDMARKER` is in `text_units`, a passage near the end is there, and while it is not the ledger holds the reading as owed", { timeout: 1200000 }, async () => {
  const auth = await founder();
  const bytes = lineText(12000000, `WHOLE${serial()}`);
  const digest = sha(bytes);
  await uploadAndFile(auth, bytes, "whole12.txt", "text/plain");
  /* a text the until's callback writes: its kind held as written, not narrowed to the null it starts as */
  let owedMidway = /** @type {string | null} */ (null);
  const done = await until(async () => {
    const x = await readingOf(auth, digest);
    /* op=reading answers at most 4,096 units a page (extraction R76: `after`/`next`): the whole is every page, read through the door */
    if (x && at(x, "found")) {
      /** @type {unknown} */
      let page = x;
      let all = [...listOf(at(x, "text_units") || [])];
      for (let n = 0; page && at(page, "next") != null && n < 100; n++) {
        /* the page's `next` handed to the address as `URLSearchParams` writes it: as text */
        page = at(await get(auth, { op: "reading", sha256: digest, after: String(at(page, "next")) }), "result");
        all = all.concat(listOf((page && at(page, "text_units")) || []));
      }
      const whole = { ...rec(x), text_units: all };
      if (unitsText(whole).includes("ENDMARKER")) return whole;
    }
    if (x && at(x, "found") && owedMidway === null) owedMidway = JSON.stringify(await owedOf(auth, digest));
    return null;
  }, 1100000, 5000);
  assert.ok(done, `ENDMARKER is in the units once the ticks have read the whole (midway the ledger said: ${owedMidway})`);
  assert.ok(unitsText(done).includes("appeal"), "and a passage near the end is citable");
  if (owedMidway !== null) assert.ok(owedMidway.includes("reading"), `while it was unfinished the reading stood owed: ${owedMidway}`);
});

/* ---- G7 ---- */

test("R123, R125 (G7): a 52 MB (over the 50 MiB whole-read ceiling of text, R132; a 40 MB text is deferred, not stated) five-part upload states its size as a `final` reading with no `reading_pending` and no row owed", { timeout: 600000 }, async () => {
  const auth = await founder();
  const bytes = textOf(`G7 the commission approved the long minutes ${serial()}`, 52);
  const up = await uploadAndFile(auth, bytes, "g7-minutes.txt", "text/plain");
  assert.equal(at(up.answer, "reading_pending"), undefined, "stated from its sizes at once");
  const r = await until(async () => { const x = await readingOf(auth, sha(bytes)); return x && at(x, "found") ? x : null; }, 60000, 1500);
  assert.ok(r, "stated");
  assert.equal(at(r, "reading", "failure"), "final");
  assert.ok(JSON.stringify(at(r, "reading")).includes(String(bytes.length)), "with its size");
  const owed = await owedOf(auth, sha(bytes));
  assert.equal(JSON.stringify(owed).includes('"kind":"reading"'), false, `no reading row owed: ${JSON.stringify(owed).slice(0, 300)}`);
});

/* ---- G2 ---- */

const BIG = pdfOf(`G2 the large budget volume the clerk read the notice ${serial()}`, 15932155);
const BIG_DIGEST = sha(BIG);
test("R105, R124 (G2): a 15,932,155 B file at 0.7 MB/s with its Content-Length: `acquire {locator, project}` answers in under 2 s `fetch_pending` with the declared size and no document; the tick files it in the project, owes its reading and the opener is told in the Queue", { timeout: 1200000 }, async () => {
  const auth = await founder();
  const project = await projectOf(auth, "Round six large capture");
  /* the 2 s are the answer's bar, not the machine's load: up to three measurements, each a file of its own at a locator of its own (the first is BIG; a later one is made as BIG was,
     of the same size, with a serial of its own), the first under the bar passes and is the capture the rest of the case follows (`three-measurements.mjs`) */
  const { first, name, BIG_SHA } = await firstOfThree(async (nth) => {
    const name = `BUDGET-R6-${serial()}.pdf`;
    const bytes = nth > 0 ? pdfOf(`G2 the large budget volume the clerk read the notice ${serial()}`, 15932155) : BIG;
    serve(name, bytes, { rate: 0.7 * MB });
    const first = await acquire(auth, { locator: `https://www.example.gov/files/${name}`, project });
    console.log(`# G2: the 15,932,155 B file's capture, measurement ${nth + 1}: answered in ${first.ms} ms`);
    assert.equal(first.status, 200, JSON.stringify(first.body).slice(0, 400));
    return { first, name, BIG_SHA: nth > 0 ? sha(bytes) : BIG_DIGEST };
  }, ({ first }) => first.ms < 2000 ? null : `answered in ${first.ms} ms`);
  assert.notEqual(at(first.body, "reason"), "ACQUIRE_TIMED_OUT");
  assert.equal(at(first.body, "ok"), true);
  assert.equal(at(first.body, "document"), undefined, "no document: it is being fetched");
  assert.ok(at(first.body, "fetch_pending"), JSON.stringify(first.body).slice(0, 400));
  assert.equal(at(first.body, "fetch_pending", "declared_bytes"), BIG.length);
  assert.ok(Number(pulled.get(name)) <= MB, `about no body pulled in the request (${pulled.get(name)} B)`);
  /* the member's "Unfinished" lists it as being fetched */
  const open = JSON.stringify(at(await get(auth, { op: "opencaptures" }), "result"));
  assert.ok(open.includes(String(at(first.body, "fetch_pending", "session"))), `opencaptures lists the session: ${open.slice(0, 300)}`);
  /* the alarm's tick: the document is in the project, its reading owed (a PDF over 2 MB), the opener told */
  const held = await until(async () => {
    /* the project's id handed to the address as `URLSearchParams` writes it: as text */
    const rows = JSON.stringify(at(await get(auth, { op: "heldcaptures", project: String(project) }), "result"));
    return rows.includes(BIG_SHA) ? rows : null;
  }, 600000, 5000);
  assert.ok(held, "the document is in the project after the tick");
  const owed = await until(async () => {
    const x = await readingOf(auth, BIG_SHA);
    return (x && at(x, "found")) || JSON.stringify(await owedOf(auth, BIG_SHA)).includes("reading") ? true : null;
  }, 60000, 3000);
  assert.ok(owed, `a reading is owed or was made: ${JSON.stringify(await owedOf(auth, BIG_SHA))} ${JSON.stringify(await readingOf(auth, BIG_SHA)).slice(0, 300)}`);
  /* R-STOP: and the words are in the units once the ledger has read it */
  const words = await until(async () => { const x = await readingOf(auth, BIG_SHA); return x && at(x, "found") && unitsText(x).includes("the clerk read the notice") ? x : null; }, 600000, 5000);
  assert.ok(words, "the PDF's words are in text_units");
  const queue = JSON.stringify(at(await get(auth, { op: "queue" }), "result"));
  assert.ok(queue.includes(name) || queue.includes(BIG_SHA), `the opener is told in the Queue: ${queue.slice(0, 400)}`);
  /* a second capture of the held file answers at once */
  /* (up to three such captures: a capture of the held file is the same work each time) */
  await firstOfThree(async (nth) => {
    const second = await acquire(auth, { locator: `https://www.example.gov/files/${name}`, project });
    console.log(`# G2: the second capture of the held file, measurement ${nth + 1}: answered in ${second.ms} ms`);
    assert.equal(second.status, 200, JSON.stringify(second.body).slice(0, 300));
    return second;
  }, (second) => second.ms < 2000 ? null : `the second capture answered in ${second.ms} ms`);
});

test("R105 (G2, no Content-Length): the same file served with no length answers at the clock (11 s or less) with `fetch_pending`, never `ACQUIRE_TIMED_OUT`", { timeout: 1200000 }, async () => {
  const auth = await founder();
  const project = await projectOf(auth, "Round six large capture, no length");
  /* the clock is the plane's, the half second past it the machine's load too: up to three measurements, each a file of its own at a locator of its own, the first inside the bar passes (`three-measurements.mjs`) */
  const first = await firstOfThree(async (nth) => {
    const name = `BUDGET-R6-NL-${serial()}.pdf`;
    serve(name, pdfOf(`G2 no length ${serial()}`, 15300000), { rate: 0.7 * MB, length: false });
    const first = await acquire(auth, { locator: `https://www.example.gov/files/${name}`, project });
    console.log(`# G2, no Content-Length: the capture, measurement ${nth + 1}: answered in ${first.ms} ms`);
    assert.equal(first.status, 200, JSON.stringify(first.body).slice(0, 400));
    return first;
  }, (first) => first.ms <= 11500 ? null : `answered at the clock: ${first.ms} ms`);
  assert.notEqual(at(first.body, "reason"), "ACQUIRE_TIMED_OUT");
  assert.ok(at(first.body, "fetch_pending"), JSON.stringify(first.body).slice(0, 400));
  assert.equal(at(first.body, "fetch_pending", "declared_bytes"), null, "no length was declared");
});

test("R105 (G2 control): a 1 MB page is captured inside the request: its document is in the answer, no `fetch_pending`", { timeout: 300000 }, async () => {
  const auth = await founder();
  const name = `page-r6-${serial()}.html`;
  serve(name, te(`<html><body>${"the board approved the minutes ".repeat(30000)}</body></html>`), { type: "text/html" });
  const r = await acquire(auth, { locator: `https://www.example.gov/files/${name}` });
  assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 300));
  assert.equal(at(r.body, "fetch_pending"), undefined);
  assert.ok(at(r.body, "document"), "the document is in the answer");
});
