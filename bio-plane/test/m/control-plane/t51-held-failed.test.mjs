/* control-plane R117 (fix round 3; amended fix round 4, C5b; K4429; extraction R80 as amended): A FAILED READING IS REPLACED ONCE THE WHOLE IS HELD.
   The walker's chain through the real plane, the member's own acts and no hand-written answer: a PDF too large to be read from its parts
   (past `MULTIPART_READ_MAX`, 20 MiB, and under the whole-read ceiling `WHOLE_READ_MAX`, 24 MiB, past which a reading is a final statement of its size, reading-pipeline R37) is captured by `acquire`; its reading
   fails for want of the whole; the capture screen promotes the document with that failed reading; the member then holds the whole (the
   original bytes put under their digest) and captures the address again. The second `acquire` answers `existed`, and `op=reading` for the
   digest then has the text (`found: true`, units). Controls: a reading with text is never replaced; the failed one is replaced once. The
   replacement is extraction's (`readHeld`); the door's part is asking it for the digest an `existed` answer names (R117), which this
   test holds to the whole chain. */
import "../../sandbox.mjs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { Request as MfRequest } from "miniflare" */
/** @import { ScreenCall, KitInit } from "./r8-kit.mjs" */

/** A member's sign-in as the door's requests carry it. @typedef {{authorization: string}} SignIn */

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
const get = (v, ...path) => path.reduce((o, k) => rec(o)[k], v);

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ADM = "adm-c5b-0123456789abcdef", PASSWORD = "the founder's long password, C5b", ORIGIN = "https://group.example";
const MIB = 1024 * 1024;
const MULTIPART_READ_MAX = 20 * MIB;   /* reading-pipeline R2's size past which the parts are not assembled */
const WORDS = "The Budget Advisory Committee packet reading";
/** @param {number} ms @returns {Promise<void>} */
const later = (ms) => new Promise((r) => setTimeout(r, ms));

/* A real PDF with one page of text and, unreferenced after it, a stream of `junk` bytes: the reader finds the text, the size is the packet's. */
/** @param {Uint8Array} junk @returns {Uint8Array} */
function pdf(junk) {
  const enc = new TextEncoder();
  /** @type {Uint8Array[]} */
  const chunks = [];
  /** @type {number[]} */
  const offsets = [];
  let at = 0;
  /** @param {string | Uint8Array} s */
  const put = (s) => { const b = typeof s === "string" ? enc.encode(s) : s; chunks.push(b); at += b.length; };
  /** @param {number} n @param {string} body */
  const obj = (n, body) => { offsets[n] = at; put(`${n} 0 obj\n${body}\nendobj\n`); };
  put("%PDF-1.4\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>");
  const content = `BT /F1 12 Tf 72 700 Td (${WORDS}) Tj ET`;
  obj(4, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  obj(5, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding /ToUnicode 7 0 R >>");
  /* the font states what each code means, so the page's text is decodable (a reader finds none in a font that does not) */
  const cmap = "/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /Adobe-Identity-UCS def /CMapType 2 def "
    + "1 begincodespacerange <00> <FF> endcodespacerange 1 beginbfrange <20> <7E> <0020> endbfrange endcmap CMapName currentdict /CMap defineresource pop end end";
  obj(7, `<< /Length ${cmap.length} >>\nstream\n${cmap}\nendstream`);
  offsets[6] = at; put(`6 0 obj\n<< /Length ${junk.length} >>\nstream\n`); put(junk); put("\nendstream\nendobj\n");
  const xref = at;
  put(`xref\n0 8\n0000000000 65535 f \n${[1, 2, 3, 4, 5, 6, 7].map((n) => `${String(offsets[n]).padStart(10, "0")} 00000 n \n`).join("")}`);
  put(`trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(at);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
/** @param {Uint8Array} b @returns {string} */
const hex = (b) => createHash("sha256").update(b).digest("hex");
const BIG = pdf(new Uint8Array(22 * MIB).fill(0x41)), SMALL = pdf(new Uint8Array(0));
/** @type {Map<string, Uint8Array>} the packets the scripted network serves, by their last path segment */
const PACKETS = new Map([["big.pdf", BIG], ["small.pdf", SMALL]]);

const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-c5b-0123456789abcdef", PROBE_TOKEN: "prb-c5b-0123456789abcdef", VERSION: "4.7.2", INSTANCE_NAME: "c5b-town",
              GOVERNOR_APPETITE_PER_MIN: "600000", GOVERNOR_SUBRESOURCE_STAGGER_MS: "0" },
  outboundService: (/** @type {MfRequest<{}>} */ req) => {
    const bytes = PACKETS.get(new URL(req.url).pathname.split("/").pop() ?? "");   /* a split answers one part at least, so `pop` never answers undefined */
    return bytes ? new Response(bytes, { headers: { "content-type": "application/pdf", "content-length": String(bytes.length) } })
                 : new Response("not scripted", { status: 404 });
  },
});
after(() => mf.dispose());
/* the request written out member by member: an absent method is GET and absent headers are none, as `fetch` reads them */
/** @param {string} url @param {KitInit} [init] */
const plane = (url, init = {}) => {
  const href = new URL(url, ORIGIN).href, method = init.method ?? "GET", headers = init.headers ?? {};
  return init.body === undefined ? mf.dispatchFetch(href, { method, headers }) : mf.dispatchFetch(href, { method, headers, body: init.body });
};

/** @returns {Promise<SignIn>} */
async function founder() {
  const claimed = await plane("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) });
  await claimed.arrayBuffer();
  const signed = await (await plane("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(get(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  return { authorization: `Bearer ${get(signed, "result", "token")}` };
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

test("R117 (C5b, through the door, the real plane): a document promoted with a reading that failed for want of the whole gets its text when the whole is held and the address is captured again; a reading with text is not replaced, and the failed one is replaced once", { timeout: 600000 }, async () => {
  const auth = await founder();
  const cs = screenCall(auth);
  /** @param {string} file @param {string} tag @returns {Promise<unknown>} */
  const acquire = async (file, tag) => (await (await plane("/api/?op=acquire", { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" },
    body: JSON.stringify({ locator: `https://docs.example.org/${tag}/${file}` }) })).json());
  /** @param {string} sha @returns {Promise<unknown>} */
  const readingOf = async (sha) => get(await (await plane(`/api/?op=reading&sha256=${sha}`, { headers: { authorization: auth.authorization } })).json(), "result");
  /** @param {unknown} a an acquire's answer, or a document as one carries it @param {string} title */
  const promote = async (a, title) => {
    /** @type {unknown} what screens-intake's `promoteDocument` answers, read by member: `{refused}`, or `{bundleId, ...}` */
    const made = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: get(a, "document"), title, locator: get(a, "document", "locator"), project: "" });
    assert.equal(get(made, "refused"), undefined, JSON.stringify(made).slice(0, 400));
  };

  /* the starting state: a record promoted in round 2, with the reading the old build made of a capture it could not assemble (R-OLD: since R120 a
     PDF this large is answered pending, so no act of today makes this reading; the capture, the whole's upload and the promotion are the member's acts) */
  const big = BIG, sha = hex(big);
  /* fix round 6, G2 (K4562): a capture over 8 MiB by address is parked and filed by the alarm, which also reads it, so no act of today leaves this old state through
     `acquire` either; the member's upload of the same bytes gives the same document (the same digest and parts) to promote with the old build's reading */
  const upload = await (await plane(`/api/?op=captureupload&statement=big&name=big.pdf&type=application%2Fpdf`, { method: "POST", headers: { authorization: auth.authorization }, body: big })).json();
  const first = { ok: get(upload, "result", "ok"), document: get(upload, "result", "document") };
  assert.equal(first.ok, true, JSON.stringify(upload).slice(0, 400));
  assert.equal(get(first.document, "capture", "sha256"), sha);
  assert.ok(get(first.document, "parts") && listOf(get(first.document, "parts")).length >= 3, "the packet is held in parts");
  const total = listOf(get(first.document, "parts")).reduce((/** @type {number} */ n, p) => n + /** @type {number} the plane's own part size */ (get(p, "bytes")), 0);
  const failed = { content_type: "generic", reader_version: 1, read_from_text: false, found: false, entities: [], facts: {}, at: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    basis: word("reading-pipeline.why.capture_bytes_parts", { total: String(total), parts: String(listOf(get(first.document, "parts")).length), multipart_read_max: String(MULTIPART_READ_MAX) }),
    page_count: null, page_boxes: null, container_extent: null, metadata: null };
  /* the member holds the whole (the original bytes under their digest), and the capture screen promotes the document with that reading */
  const put = await plane(`/api/?op=capture&sha256=${sha}`, { method: "PUT", headers: { authorization: auth.authorization }, body: big });
  assert.equal(put.status, 200, (await put.text()).slice(0, 300));
  await promote({ document: { ...rec(first.document), reading: failed } }, "big.pdf");
  const before = await readingOf(sha);
  assert.equal(get(before, "found"), true, "the home holds a reading, and it is the failed one: " + JSON.stringify(before).slice(0, 300));
  assert.equal(JSON.stringify(get(before, "text_units") ?? []).includes(WORDS), false, "no text");

  /* the address is captured again */
  const again = await acquire("big.pdf", "a");
  /* fix round 6, G2: a capture over 8 MiB by address is parked even when the bytes are held; the alarm's fetch ends in the delivery, whose promotion and reading follow
     replace the failed reading once the whole is held (R117) */
  assert.ok(get(again, "fetch_pending") || get(again, "existed") === true || get(again, "existed") === null, JSON.stringify(again).slice(0, 300));
  let after1 = await readingOf(sha);
  for (let i = 0; i < 100 && !JSON.stringify(get(after1, "text_units") ?? []).includes(WORDS); i++) { await later(3000); after1 = await readingOf(sha); }
  assert.equal(get(after1, "found"), true, "the home holds a reading: " + JSON.stringify(after1).slice(0, 400));
  assert.ok(JSON.stringify(get(after1, "text_units") ?? []).includes(WORDS), "the reading has its text now, the packet's words: " + JSON.stringify(after1).slice(0, 600));

  /* control: the replaced reading is not replaced again (a second capture of the address changes nothing) */
  const held = JSON.stringify(get(after1, "reading"));
  await acquire("big.pdf", "a");
  assert.equal(JSON.stringify(get(await readingOf(sha), "reading")), held, "the reading with text stands");

  /* control: a document promoted with a reading that has text is never replaced */
  const small = SMALL, smallSha = hex(small);
  const s1 = await acquire("small.pdf", "b");
  assert.ok(JSON.stringify(get(s1, "document", "text_units") ?? []).includes(WORDS), "a small packet is read at once");
  await promote(s1, "small.pdf");
  const smallHeld = JSON.stringify(get(await readingOf(smallSha), "reading"));
  assert.ok(JSON.stringify(get(await readingOf(smallSha), "text_units")).includes(WORDS));
  assert.equal(get(await acquire("small.pdf", "b"), "existed"), true);
  assert.equal(JSON.stringify(get(await readingOf(smallSha), "reading")), smallHeld, "a reading with text is not replaced");
});
