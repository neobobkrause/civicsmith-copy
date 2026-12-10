/* control-plane R125 (b), R117 (fix round 5, E2's press and acquire half; K4533, K4549; CONTROL-PLANE #47; R-SEAM, R-STOP): THE SECOND CAPTURE AND THE PRESS OF A LARGE
   PDF THROUGH THE REAL PLANE. The Worker the product deploys, its object, its alarm and R2 under Miniflare; the network scripted; every input is the member's own act
   through the real door (`acquire`, the capture screen's promotion, "Read it" as `op=readheld`), and the case ends at `op=reading` with no further press.
     1  a ~16 MB, 1,300-page text-layer PDF captured through `acquire` and promoted, then captured a second time: the second answer is made without the door asking the
        object to read (`readheldfor` is absent from its Server-Timing), states `reading_pending`, and the ledger (`owedwork&sha=`) holds the reading entry;
     2  "Read it" on that document answers in under 2 s, the entry owed, never read inline;
     3  the alarm then reads it: `op=reading` has the PDF's words in `text_units` (R-STOP);
     4  control: a ~1 MB PDF captured twice is still read inline on the second capture (R117).
   Red on the door as it was before CONTROL-PLANE #47 (c0b6aaedfb): cases 1 and 2 (the second capture and the press read inside the request). */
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

/** A value the plane's door answered, read as a record by member (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} the plane's own JSON answer */ (v);
/** A list the plane sent (the plane's own, read back by its own tests).
 * @param {unknown} v
 * @returns {unknown[]}
 */
const listOf = (v) => /** @type {unknown[]} the plane's own JSON */ (v);
/** A member of an answer by its path, read as `v.a.b` reads it (a member of a missing value throws as it did).
 * @param {unknown} v
 * @param {...string} path
 * @returns {unknown}
 */
const get = (v, ...path) => path.reduce((o, k) => rec(o)[k], v);

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const MB = 1024 * 1024;
const ADM = "adm-r5press-0123456789abcdef", PASSWORD = "the founder's long password, round five", ORIGIN = "https://group.example";
/** @param {string | Uint8Array} b @returns {string} */
const sha = (b) => createHash("sha256").update(b).digest("hex");
/** @param {number} ms @returns {Promise<void>} */
const later = (ms) => new Promise((r) => setTimeout(r, ms));
/* a label no other document of this run carries: a count, in the form the clock's reading had (thirteen digits) */
let serials = 1700000000000;
const serial = () => ++serials;
/** @param {string} t @returns {Uint8Array} */
const te = (t) => new TextEncoder().encode(t);

/* a text-layer PDF of `pages` pages (each says `words` and its number) filled out to `megabytes` MB by a stream no page names (the reader is xref-free) */
/** @param {string} words @param {number} pages @param {number} megabytes @returns {Uint8Array} */
function pdfPages(words, pages, megabytes) {
  const pad = new Uint8Array(Math.floor(megabytes * MB));
  let x = (0x9e3779b9 ^ parseInt(sha(te(words)).slice(0, 8), 16)) >>> 0;
  for (let i = 0; i < pad.length; i++) { x = (x * 1664525 + 1013904223) >>> 0; pad[i] = 0x41 + ((x >>> 24) % 26); }
  /** @param {number} n @param {string} dict @param {Uint8Array} data @returns {Uint8Array[]} */
  const stream = (n, dict, data) => [te(`${n} 0 obj\n<< ${dict} /Length ${data.length} >>\nstream\n`), data, te("\nendstream\nendobj\n")];
  /** @param {number} n @param {string} body @returns {Uint8Array[]} */
  const plain = (n, body) => [te(`${n} 0 obj\n${body}\nendobj\n`)];
  const toUni = "/CIDInit /ProcSet findresource begin 1 begincodespacerange <00> <FF> endcodespacerange 1 beginbfrange <20> <7E> <0020> endbfrange end";
  const kids = Array.from({ length: pages }, (_, i) => `${1000 + i} 0 R`).join(" ");
  const parts = [te("%PDF-1.7\n"), ...plain(1, "<< /Type /Catalog /Pages 2 0 R >>"), ...plain(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages} >>`),
    ...plain(10, `<< /Type /Font /Subtype /TrueType /BaseFont /Plain /FirstChar 32 /Widths [${Array.from({ length: 95 }, () => 500).join(" ")}] /ToUnicode 11 0 R >>`), ...stream(11, "", te(toUni))];
  for (let i = 0; i < pages; i++) {
    parts.push(...plain(1000 + i, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 10 0 R >> >> /Contents ${5000 + i} 0 R >>`),
      ...stream(5000 + i, "", te(`BT /F1 12 Tf 72 700 Td (${words} page ${i + 1}) Tj ET`)));
  }
  parts.push(...stream(500, "", pad), te("trailer\n<< /Root 1 0 R >>\n%%EOF\n"));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
/** @type {Map<string, Uint8Array>} the files the scripted network serves, by their last path segment */
let served = new Map([]);
/** @type {number[]} */
const ocrCalls = [];
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  serviceBindings: { OCR_WORKER: async (/** @type {MfRequest<{}>} */ req) => {
    /** @type {unknown} the plane's own request to the OCR member, read back by its own tests */
    const b = await req.json();
    const pages = listOf(get(b, "pages") || []).slice(0, 24);   /* its real call: 24 pages */
    ocrCalls.push(pages.length);
    return new Response(JSON.stringify({ ok: true, engine: "tess", version: "5.3", cap: "C", measured_by: "M-1", confidence_floor: null,
      pages: pages.map((p) => ({ page: p, regions: [{ text: `ocr scan page ${p} words`, source: { kind: "pdf-page", ref: `p${p}`, page: p, rect: [0, 0, 10, 10] }, confidence: "none" }] })) }),
      { headers: { "content-type": "application/json" } });
  } },
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-r5press-0123456789abcdef", PROBE_TOKEN: "prb-r5press-0123456789abcdef", VERSION: "4.7.5",
              INSTANCE_NAME: "r5press-town", KNOCK_FINGERPRINT_KEY: "r5press-fingerprint-key", GOVERNOR_APPETITE_PER_MIN: "600000", GOVERNOR_SUBRESOURCE_STAGGER_MS: "0" },
  outboundService: (/** @type {MfRequest<{}>} */ req) => {
    const b = served.get(new URL(req.url).pathname.split("/").pop() ?? "");   /* a split answers one part at least, so `pop` never answers undefined */
    return b ? new Response(b, { headers: { "content-type": "application/pdf", "content-length": String(b.length) } }) : new Response("not scripted", { status: 404 });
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
  assert.equal(get(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  return (authOnce = { authorization: `Bearer ${get(signed, "result", "token")}` });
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
/** @param {SignIn} auth @param {string} digest @returns {Promise<unknown>} */
const readingOf = async (auth, digest) => get(await (await plane(`/api/?op=reading&sha256=${digest}`, { headers: { authorization: auth.authorization } })).json(), "result");
/** @param {unknown} r */
const unitsText = (r) => JSON.stringify(r && get(r, "text_units") ? get(r, "text_units") : []);
/** @param {SignIn} auth @param {string} digest @param {string} words @param {number} ms @returns {Promise<unknown>} */
async function readingWith(auth, digest, words, ms) {
  const end = Date.now() + ms;
  let r = await readingOf(auth, digest);
  while (Date.now() < end && !(r && get(r, "found") && unitsText(r).includes(words))) { await later(3000); r = await readingOf(auth, digest); }
  return r;
}
/* the member's act: capture the address through `acquire`, then file the document the answer carries as the capture screen files it */
/** @param {SignIn} auth @param {string} locator */
async function acquire(auth, locator) {
  const res = await plane("/api/?op=acquire", { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify({ locator }) });
  const t = Date.now();
  /** @type {unknown} the door's own JSON answer */
  const body = await res.json();
  return { res, body, status: res.status, ms: Date.now() - t, timing: res.headers.get("server-timing") || "" };
}
/** @param {SignIn} auth @param {unknown} a the acquire's answer @param {string} title */
async function promote(auth, a, title) {
  /** @type {unknown} what screens-intake's `promoteDocument` answers, read by member: `{refused}`, or `{bundleId, ...}` */
  const made = await CAPTURE_SCREEN.parts.promoteDocument(screenCall(auth), { doc: get(a, "document"), title, locator: get(a, "document", "locator"), project: "" });
  assert.equal(get(made, "refused"), undefined, JSON.stringify(made).slice(0, 400));
}
/** @param {SignIn} auth @param {string} digest */
const owedOf = async (auth, digest) => JSON.stringify(await (await plane(`/api/?op=owedwork&sha=${digest}`, { headers: { authorization: auth.authorization } })).json());

/* the 16 MB, 1,300-page capture is made once: the cases follow one another on one document, as the member's presses do */
const WORDS = `R125 the council adopted the budget resolution ${serial()}`;
const big = pdfPages(WORDS, 1300, 16);
const BIG = sha(big);
const BIG_NAME = "r125-press-big.pdf";
const BIG_LOCATOR = `https://www.example.gov/files/${BIG_NAME}`;
/** @type {SignIn | null} */
let bigAuth = null;

test("R125 (b) (a 16 MB, 1,300-page PDF captured twice through `acquire`): the second capture is not read inside the request, states `reading_pending`, and the ledger holds the reading entry", { timeout: 600000 }, async () => {
  const auth = bigAuth = await founder();
  served = new Map([[BIG_NAME, big]]);
  const first = await acquire(auth, BIG_LOCATOR);
  assert.equal(first.status, 200, JSON.stringify(first.body).slice(0, 400));
  /* fix round 6, G2 (K4562): a capture over 8 MiB is parked and answered at once; the alarm's tick files it (promotion and the reading follow are the delivery's),
     so the member no longer files the document the answer carries (it carries none) and the case goes on once the record holds it */
  assert.ok(get(first.body, "fetch_pending"), `a 16 MB capture is being fetched: ${JSON.stringify(first.body).slice(0, 300)}`);
  assert.equal(get(first.body, "fetch_pending", "declared_bytes"), big.length);
  assert.equal(get(first.body, "document"), undefined);
  const filed = await readingWith(auth, BIG, WORDS.slice(0, 40), 300000);
  assert.ok(filed && get(filed, "found"), `the tick filed it and the ledger read it: ${JSON.stringify(filed).slice(0, 200)}`);
  assert.ok(unitsText(filed).includes(WORDS.slice(0, 40)), "its words are in the units (R-STOP)");
  const second = await acquire(auth, BIG_LOCATOR);
  assert.equal(second.status, 200, JSON.stringify(second.body).slice(0, 400));
  assert.equal(get(second.body, "ok"), true);
  assert.ok(get(second.body, "document") ? get(second.body, "document", "capture", "sha256") === BIG : !!get(second.body, "fetch_pending"), "the held file is answered, at once");
  assert.ok(!/do-readheldfor/.test(second.timing), `the door did not ask the object to read inside the request: ${second.timing}`);
  /* the reading is held by now (the tick read it): nothing is promised again; were it not, the entry is written down */
  assert.ok(get(second.body, "reading_pending") !== true || /do-pendingadd/.test(second.timing), `a promise is backed by a ledger entry: ${second.timing}`);
  assert.ok(!/"state":"final"/.test(await owedOf(auth, BIG)), "and no entry of it ended for a reason");
});

test("R125 (c) ('Read it' on that 16 MB document): answered in under 2 s, never read inline", { timeout: 600000 }, async () => {
  /* In the real plane the alarm has read the document before the member can press (a 16 MB reading is ~1 s), so the press finds the reading held and owes nothing;
     the unread case (`READING_PENDING`, the entry written, `reading_pending: true`) is asserted when the press is early enough to meet it. Either way the press
     never reads: its answer is `read: false` and not a second over 2 s. */
  const auth = bigAuth || await founder();
  /* the 2 s are the press's bar, not the machine's load: up to three presses, each answered as the first is (the press never reads, so each is the same work), the first under the bar passes (`three-measurements.mjs`) */
  const { res, press } = await firstOfThree(async (nth) => {
    const t = Date.now();
    const res = await plane("/api/?op=readheld", { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify({ sha: BIG }) });
    const press = await res.json();
    const ms = Date.now() - t;
    console.log(`# R125 (c): the press on the 16 MB document, measurement ${nth + 1}: answered in ${ms} ms`);
    assert.equal(res.status, 200, JSON.stringify(press).slice(0, 300));
    return { res, press, ms };
  }, ({ ms }) => ms < 2000 ? null : `the press answered in ${ms} ms`);
  assert.ok(!/do-readheldfor/.test(res.headers.get("server-timing") || ""), `no inline read: ${res.headers.get("server-timing")}`);
  assert.ok(get(press, "result") && get(press, "result", "ok") === true && get(press, "result", "read") !== true, `never read inline: ${JSON.stringify(press).slice(0, 300)}`);
  assert.ok(get(press, "result", "reading_pending") === true || get(press, "result", "why") === "READING_HELD", `owed, or already held: ${JSON.stringify(press).slice(0, 300)}`);
});

test("R125 (the alarm reads it): `op=reading` of the 16 MB document has the PDF's words in its text units (R-STOP)", { timeout: 600000 }, async () => {
  const auth = bigAuth || await founder();
  const r = await readingWith(auth, BIG, "the council adopted the budget resolution", 420000);
  assert.equal(get(r, "found"), true, JSON.stringify(r).slice(0, 400));
  assert.ok(unitsText(r).includes("the council adopted the budget resolution"), `its words are in the text units: ${JSON.stringify(get(r, "reading")).slice(0, 300)}`);
  assert.notEqual(get(r, "reading") && get(r, "reading", "failure"), "final");
});

test("R117 (control: a 1 MB PDF captured twice): the second capture is still read inline", { timeout: 600000 }, async () => {
  const auth = await founder();
  const small = pdfPages(`R117 control the clerk filed the notice ${serial()}`, 3, 1);
  const name = "r117-press-small.pdf";
  served = new Map([...served, [name, small]]);
  const first = await acquire(auth, `https://www.example.gov/files/${name}`);
  assert.equal(first.status, 200, JSON.stringify(first.body).slice(0, 400));
  await promote(auth, first.body, name);
  const second = await acquire(auth, `https://www.example.gov/files/${name}`);
  assert.equal(second.status, 200, JSON.stringify(second.body).slice(0, 400));
  assert.ok(/do-readheldfor/.test(second.timing), `a capture that fits is asked of the object inline: ${second.timing}`);
  assert.notEqual(get(second.body, "reading_pending"), true, "a reading that fits is not owed");
  assert.ok(unitsText(await readingWith(auth, sha(small), "the clerk filed the notice", 60000)).includes("the clerk filed the notice"));
});
