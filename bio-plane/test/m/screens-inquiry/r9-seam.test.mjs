/* screens-inquiry fix round 9 (T51), the seams (R-SEAM) of R130 and R131: the whole path from the member's own upload to what the Document page draws, over the REAL plane
 * (Miniflare) and the real merged providers, nothing scripted. R130 (G135a, G135e; SCAN A5, A2; DOCS R1): an RTF and a GIF the member files are read by reading-pipeline as
 * `UNSUPPORTED_FORMAT {kind}` (final) and the page names the kind and offers no read act; control: a plain text file is read and offers none either. R131 (G134d; DOCS O4): a DOCX with
 * a footnote, filed by the member, is read with its footnote a unit of its own kind and the page shows that kind beside the footnote's words. The sentences are rows other modules
 * own (`reading-pipeline.index.unsupported_*`, `content.part_kind.*`), held once setup-words' rows are regenerated: red by name `UNKNOWN_WORD` until then (K4640). */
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
import { boot, counted } from "../interface-shell/harness.mjs";
import { generate } from "../../docgen.mjs";
import { SCREENS, main, actsIn, word } from "./fixtures.mjs";
import { Element } from "../interface-shell/dom.mjs";
/** @import { Page, PageRequest } from "../interface-shell/harness.mjs" */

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

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ADM = "adm-r9seam-0123456789abcdef", PASSWORD = "the founder's long password";
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-r9seam-0123456789abcdef", PROBE_TOKEN: "prb-r9seam-0123456789abcdef", VERSION: "4.6.0", INSTANCE_NAME: "r9seam-town" },
});
after(() => mf.dispose());
const ORIGIN = "https://group.example";
/** @param {string} url @param {RequestInit<{}>} [init] */
const door = (url, init = {}) => mf.dispatchFetch(new URL(url, ORIGIN).href, init);
/** @param {number} ms @returns {Promise<void>} */
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** @typedef {{authorization: string}} Auth the founder's credential, as the header that carries it (`authorization`) */
/** @returns {Promise<Auth>} */
async function founder() {
  await (await door("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) })).arrayBuffer();
  const signed = await (await door("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(at(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  return { authorization: `Bearer ${at(signed, "result", "token")}` };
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
const upload = async (auth, bytes, name, type) => at(await (await door(`/api/?op=captureupload&statement=r9seam&name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`, { method: "POST", headers: { authorization: auth.authorization }, body: bytes })).json(), "result");
/** @param {Page} p @param {() => boolean} done @param {number} [ms] */
const until = async (p, done, ms = 60000) => {
  const end = Date.now() + ms;
  for (;;) { await p.settle(20); if (done()) return true; if (Date.now() > end) return false; await pause(100); }
};
/** The member's own filing of a file (the screen's promotion), the plane's reading of it waited for, and its Document page open.
 *  @param {Auth} auth @param {Buffer} bytes @param {string} name @param {string} type @returns {Promise<{p: Page, reading: unknown, sha: unknown}>} */
async function filed(auth, bytes, name, type) {
  const cs = screenCall(auth);
  const up = await upload(auth, bytes, name, type);
  /** @type {unknown} screens-intake states no kind for the promotion's answer */
  const promoted = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: at(up, "document"), title: name, locator: at(up, "document", "locator"), project: "" });
  assert.equal(at(promoted, "refused"), undefined, JSON.stringify(promoted).slice(0, 300));
  /** @type {unknown} */
  let reading = null;
  for (const end = Date.now() + 90000; Date.now() < end;) {
    reading = at(await (await door(`/api/?op=reading&sha256=${at(up, "capture", "sha256")}`, { headers: { authorization: auth.authorization } })).json(), "result");
    if (reading && at(reading, "found") === true && at(reading, "more") !== true) break;
    await pause(300);
  }
  const p = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/document/" + at(promoted, "bundleId") });
  await until(p, () => !!find(mainOf(p, "querySelector"), "[data-text-state]"));
  return { p, reading, sha: at(up, "capture", "sha256") };
}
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
/* other modules' code-origin rows, held in variables (the words check judges a literal key against `words.json` alone) */
const UNSUPPORTED = "reading-pipeline.index.unsupported_", PART_KIND = "content.part_kind.";
/** @param {unknown} el */
const text = (el) => String(el && at(el, "textContent") || "");
const READ_ACTS = ["readheld", "pdfstructure", "pagetranscribe", "transcribe"];

const RTF = Buffer.from("{\\rtf1\\ansi\\deff0 {\\fonttbl {\\f0 Times New Roman;}} \\f0\\fs24 The hearing is set for Tuesday.\\par }");
/* a 1 x 1 GIF (GIF89a, one frame) */
const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

test("R130 G135a G135e (the real plane) an RTF and a GIF the member filed: the plane states each `UNSUPPORTED_FORMAT` with its kind, and the page names the kind and offers no read act; control: a plain text file offers none and names no kind", async () => {
  const auth = await founder();
  /** @type {[string, Buffer, string, string][]} each file's name, bytes, type and kind */
  const files = [["hearing.rtf", RTF, "application/rtf", "rtf"], ["pixel.gif", GIF, "image/gif", "gif"]];
  for (const [name, bytes, type, kind] of files) {
    const { p, reading } = await filed(auth, bytes, name, type);
    assert.ok(reading && at(reading, "found") === true, `${kind}: the plane holds a reading: ${JSON.stringify(reading).slice(0, 300)}`);
    const rd = at(reading, "reading") || {};
    assert.equal(at(rd, "reason"), "UNSUPPORTED_FORMAT", `${kind}: the plane states the reason: ${JSON.stringify(rd).slice(0, 300)}`);
    assert.equal(at(rd, "kind"), kind, `${kind}: and the kind`);
    const m = mainOf(p, "querySelector");
    const note = find(m, '[data-reading="unsupported"]');
    assert.ok(note, `${kind}: the page names it`);
    assert.equal(text(note).trim(), word(UNSUPPORTED + kind), kind);
    assert.ok(!actsOf(m).some((a) => typeof a === "string" && READ_ACTS.includes(a)), `${kind}: no read act: ${actsOf(m)}`);
  }
  const plain = await filed(auth, Buffer.from("Line one of the plain text.\nLine two.\n"), "plain.txt", "text/plain");
  assert.equal(find(mainOf(plain.p, "querySelector"), '[data-reading="unsupported"]'), null, "control: a text file names no unread kind");
  assert.ok(!actsOf(mainOf(plain.p, "querySelectorAll")).some((a) => typeof a === "string" && ["readheld", "pagetranscribe"].includes(a)), "and offers no read act");
});

test("R131 G134d DOCS O4 (the real plane) a DOCX the member filed with a footnote: the page shows the footnote's kind beside the footnote's words, and the body's beside the body's", async () => {
  const auth = await founder();
  const doc = generate({ kind: "docx", seed: 9134, size: { units: 3 }, parts: ["footnote"] });
  const bytes = await doc.bytes();
  const { p, reading } = await filed(auth, Buffer.from(bytes), "memo.docx", doc.type);
  const units = reading && at(reading, "text_units");
  assert.ok(reading && at(reading, "found") === true && isList(units), "the plane holds a reading with units: " + JSON.stringify(reading).slice(0, 300));
  const kinds = new Set(units.map((u) => at(u, "kind")));
  assert.ok(kinds.has("footnote") && kinds.has("body"), `the units carry their kinds: ${[...kinds]}`);
  const tags = findAll(mainOf(p, "querySelectorAll"), "[data-part-kind]");
  const drawn = new Set(tags.map((t) => t.getAttribute("data-part-kind")));
  assert.ok(drawn.has("footnote") && drawn.has("body"), `the page shows both: ${[...drawn]}`);
  const footnote = units.find((u) => at(u, "kind") === "footnote");
  const quote = findAll(mainOf(p, "querySelectorAll"), "blockquote").find((b) => text(b).includes(String(at(footnote, "text")).trim().slice(0, 12)));
  assert.ok(quote, "the footnote's words are drawn");
  assert.equal(text(find(quote, "[data-part-kind]")).trim(), word(PART_KIND + "footnote"), "with its kind beside them");
});
