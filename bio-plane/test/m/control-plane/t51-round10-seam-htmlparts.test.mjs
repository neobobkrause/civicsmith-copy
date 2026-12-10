/* control-plane R100, R120, R123 (reading-pipeline R1, fix round 10; READING-PIPELINE #40 J55 (b); K5200 (4); item 101 (4)(d)): a fetched HTML page held in parts, through the real door.
   A member presses an address that serves a 9 MiB HTML page (the page of reading-pipeline's `r1-parts.test.mjs`, its paragraphs repeated to the size): the fetch is held in parts, the whole
   never stored under its own digest, and the reading the ledger makes of it is the page's text, whole, with its title, never "(multipart)" and never refused for being in parts. Control: the
   same page small enough to be held in one part is read the same way (the same title and the same first words). Run against the Miniflare plane (the seam kit). */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";
import { makeKit } from "./r8-kit.mjs";

const kit = makeKit({ tag: "r10htmlparts" });
after(() => kit.mf.dispose());
const { get, acquire, until, sha, serve, founder, te } = kit;
const MB = 1024 * 1024;
/** @import { Auth } from "./r8-kit.mjs" */

/** A value the plane's door answered, read as a record by member (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} the plane's own JSON answer */ (v);
/** A member of an answer by its path, read as `v.a.b` reads it (a member of a missing value throws as it did).
 * @param {unknown} v
 * @param {...string} path
 * @returns {unknown}
 */
const at = (v, ...path) => path.reduce((o, k) => rec(o)[k], v);
/** @param {unknown} a @returns {unknown} */
const body = (a) => (a && at(a, "result") !== undefined ? at(a, "result") : a);
/** @param {unknown} r @returns {string} */
const unitsText = (r) => JSON.stringify((r && (at(r, "units") || at(r, "text_units") || at(r, "passages"))) || r || {});

const HEAD = `<!doctype html><html><head><meta charset="utf-8"><title>Housing notice 2026-118</title></head><body>
<nav><a href="/a">Home</a> <a href="/b">Meetings</a></nav><main><article><h1>Notice 2026-118</h1>`;
const TAIL = `</article></main><footer>Contact the clerk</footer></body></html>`;
const LEAD = "The housing committee adopted the annual budget resolution after public comment: café, déjà vu, naïve, œuvre, 東京.";
/** @param {number} i */
const paragraph = (i) => `<p>Paragraph ${String(i).padStart(7, "0")} of the notice, with a figure of 1,250 units &amp; a deadline of June 30, read ${"into the record ".repeat(6)}</p>\n`;
/** @param {number} size @param {string} tag @returns {Uint8Array} */
function pageOf(size, tag) {
  const chunks = [HEAD, `<p>${LEAD} ${tag}</p>\n`];
  let n = 0, bytes = te(chunks.join("")).length;
  while (bytes < size - TAIL.length - 200) { const p = paragraph(n++); chunks.push(p); bytes += te(p).length; }
  chunks.push(TAIL);
  return te(chunks.join(""));
}
/* a label no other document of this run carries: a count, in the form the clock's reading had (thirteen digits) */
let serials = 1700000000000;
const serial = () => ++serials;
const stamp = () => `${serial()}-${Math.floor(Math.random() * 1e6)}`;

/** @param {Auth} auth @param {string} label @param {number} size */
async function pressed(auth, label, size) {
  const tag = `${label} ${stamp()}`;
  const bytes = pageOf(size, tag);
  const name = `r10-${label}-${stamp()}.html`;
  serve(name, bytes, { type: "text/html; charset=utf-8", rate: size > 8 * MB ? 3 * MB : null });
  const locator = `https://www.example.gov/notices/${name}`;
  const first = await acquire(auth, { locator });
  assert.equal(first.status, 200, JSON.stringify(first.body).slice(0, 400));
  return { bytes, tag, locator, sha: sha(bytes), first };
}
/* the member's own act: the document the answer carries is filed as the capture screen files it, and the reading follows the entry (control-plane R123) */
/** @param {Auth} auth @param {unknown} doc @param {string} locator @param {string} title @returns {Promise<void>} */
async function fileIt(auth, doc, locator, title) {
  /** @type {unknown} what screens-intake's `promoteDocument` answers, read by member: `{refused}`, or `{bundleId, ...}` */
  const made = await CAPTURE_SCREEN.parts.promoteDocument(kit.screenCall(auth), { doc, title, locator, project: "" });
  assert.equal(at(made, "refused"), undefined, "filed: " + JSON.stringify(made).slice(0, 400));
}
/* the reading by digest, waited for until the ledger has ended it */
/** @param {Auth} auth @param {string} digest @param {number} [ms] @returns {Promise<unknown>} */
async function readEnded(auth, digest, ms = 300000) {
  /** @type {unknown} */
  let last = null;
  const got = await until(async () => {
    last = body(await get(auth, { op: "reading", sha256: digest }));
    const c = last && at(last, "completeness");
    return last && at(last, "found") === true && at(last, "more") !== true && c && (at(c, "state") === "whole" || at(c, "failure") === "final") ? last : null;
  }, ms, 2000);
  assert.ok(got, "the reading ended: " + JSON.stringify(last && { found: at(last, "found"), more: at(last, "more"), completeness: at(last, "completeness"), job: at(last, "job") }).slice(0, 500));
  return got;
}

test("R100 R120 R123 (reading-pipeline R1): a 9 MiB HTML page fetched and held in parts is read as the page: its text whole, its title stated, nothing refused for being in parts; the small page is read the same way (control)", { timeout: 900000 }, async () => {
  const auth = await founder();
  const big = await pressed(auth, "htmlparts", 9 * MB);
  /* acquisition holds a fetch over its 8 MiB part in parts, the whole never stored under its own digest: the answer of a page that size is the parked fetch of that many bytes */
  assert.ok(at(big.first.body, "fetch_pending"), `a page over 8 MiB is parked for the fetch: ${JSON.stringify(big.first.body).slice(0, 300)}`);
  assert.equal(at(big.first.body, "fetch_pending", "declared_bytes"), big.bytes.length, "the declared size is the page's");
  const held = await until(async () => {
    const h = body(await get(auth, { op: "heldat", address: big.locator }));
    return h && at(h, "copy") && at(h, "copy", "sha256") === big.sha ? h : null;
  }, 300000, 2000);
  assert.ok(held, "the fetch delivered the copy");
  const read = await readEnded(auth, big.sha);
  assert.notEqual(at(read, "completeness", "failure"), "final", `read, not refused: ${JSON.stringify(at(read, "completeness")).slice(0, 300)}`);
  assert.ok(!/multipart/i.test(JSON.stringify(at(read, "completeness"))), `no "(multipart)": ${JSON.stringify(at(read, "completeness")).slice(0, 300)}`);
  const text = unitsText(read);
  assert.ok(text.includes("housing committee adopted the annual budget resolution"), "the page's first paragraph is in the units");
  assert.ok(text.includes("café") && text.includes("東京"), "characters across a part's seam are whole");
  assert.ok(!/Contact the clerk/.test(text), "the footer is no passage");
  assert.ok(JSON.stringify(read).includes("Housing notice 2026-118"), "the page's title is stated");
  /* control: the same page held whole */
  const small = await pressed(auth, "htmlsmall", 300 * 1024);
  assert.ok(!at(small.first.body, "fetch_pending"), "a small page is answered at once");
  await fileIt(auth, at(small.first.body, "document"), small.locator, "Housing notice 2026-118 (small)");
  const one = await readEnded(auth, small.sha);
  assert.ok(unitsText(one).includes("housing committee adopted the annual budget resolution"), "the control page reads");
  assert.ok(JSON.stringify(one).includes("Housing notice 2026-118"), "the control page's title");
});
