/* screens-inquiry fix round 9 (T51), the seam (R-SEAM) of R130's picture refusal (G135b (4); K4426 check "Still MISSING" row 7; K4990): the whole path from the member's own upload of a
 * picture the OCR member refuses to what the Document page draws, over the REAL plane and the REAL OCR member (both booted by Miniflare from their own code, the member from its
 * committed bytes), nothing scripted: the refusal is the member's own, `IMAGE_TOO_LARGE`, carried by reading-pipeline as the reading's `ocr_refused`. The page draws it with the word
 * held for the code (`refusal.IMAGE_TOO_LARGE`), never as the generic "declined (PAGE_NOT_RENDERABLE)"; the test asserts the key's word (K3810), never a sentence. */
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
import { generate } from "../../imggen.mjs";
import { SCREENS, main, word } from "./fixtures.mjs";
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
/* the member booted from its committed bytes (what ocr-worker's own helper does; ocr-worker is not in this module's `uses`, so the recipe is stated here) */
const MEMBER_ROOT = fileURLToPath(new URL("../../../../ocr-worker/", import.meta.url));
const MEMBER_BUNDLE = fileURLToPath(new URL("../../../../ocr-worker/dist/ocr-worker.bundled.mjs", import.meta.url));
const MEMBER_WASM = fileURLToPath(new URL("../../../../ocr-worker/assets/tesseract-core.wasm", import.meta.url));
const MEMBER_DATA = fileURLToPath(new URL("../../../../ocr-worker/assets/eng.traineddata", import.meta.url));
const ocrWorkerDef = () => ({ name: "ocr-worker", modulesRoot: MEMBER_ROOT, compatibilityDate: "2026-07-01", r2Buckets: ["CAPTURES"], bindings: { VERSION: "test" },
  modules: [{ type: "ESModule", path: MEMBER_BUNDLE, contents: readFileSync(MEMBER_BUNDLE, "utf8") },
    { type: "CompiledWasm", path: MEMBER_WASM, contents: readFileSync(MEMBER_WASM) },
    { type: "Data", path: MEMBER_DATA, contents: readFileSync(MEMBER_DATA) }] });
const ADM = "adm-r9refuse-0123456789abcdef", PASSWORD = "the founder's long password";
const mf = new Miniflare({ workers: [
  { name: "plane", modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
    modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
    serviceBindings: { OCR_WORKER: "ocr-worker" },
    bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-r9refuse-0123456789abcdef", PROBE_TOKEN: "prb-r9refuse-0123456789abcdef", VERSION: "4.6.0", INSTANCE_NAME: "r9refuse-town",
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
const upload = async (auth, bytes, name, type) => at(await (await door(`/api/?op=captureupload&statement=r9refuse&name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`, { method: "POST", headers: { authorization: auth.authorization }, body: bytes })).json(), "result");
/** @param {Page} p @param {() => boolean} done @param {number} [ms] */
const until = async (p, done, ms = 60000) => {
  const end = Date.now() + ms;
  for (;;) { await p.settle(20); if (done()) return true; if (Date.now() > end) return false; await pause(100); }
};
/** @param {unknown} el */
const text = (el) => String(el && at(el, "textContent") || "");

test("R130 G135b (the real plane, the real OCR member) a picture the member refuses as too large: the plane's reading names the refusal's own reason, and the Document page draws the word held for IMAGE_TOO_LARGE, never PAGE_NOT_RENDERABLE", async () => {
  const auth = await founder();
  const cs = screenCall(auth);
  /* a PNG whose frame is far over the picture renderer's bound: the member refuses it on its own (no hand-built answer) */
  const img = generate({ kind: "png", seed: 9135, frame: [9000, 9000], mode: "L", size: { lines: 1 } });
  const bytes = Buffer.from(await img.bytes());
  const up = await upload(auth, bytes, "huge.png", "image/png");
  assert.ok(up && at(up, "capture") && at(up, "document"), "the upload is held: " + JSON.stringify(up).slice(0, 300));
  /** @type {unknown} screens-intake states no kind for the promotion's answer */
  const promoted = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: at(up, "document"), title: "huge.png", locator: at(up, "document", "locator"), project: "" });
  assert.equal(at(promoted, "refused"), undefined, JSON.stringify(promoted).slice(0, 300));
  /* the plane's reading, waited for until the member has been asked */
  /** @type {unknown} */
  let reading = null;
  for (const end = Date.now() + 120000; Date.now() < end;) {
    reading = at(await (await door(`/api/?op=reading&sha256=${at(up, "capture", "sha256")}`, { headers: { authorization: auth.authorization } })).json(), "result");
    if (reading && at(reading, "found") === true && at(reading, "more") !== true && at(reading, "reading") && isList(at(reading, "reading", "ocr_refused"))) break;
    await pause(400);
  }
  const refused = reading && at(reading, "reading") && at(reading, "reading", "ocr_refused");
  assert.ok(isList(refused) && refused.length === 1, "the plane's reading lists the page the member refused: " + JSON.stringify(reading).slice(0, 600));
  assert.equal(at(refused[0], "reason"), "IMAGE_TOO_LARGE", "with the member's own reason, not PAGE_NOT_RENDERABLE");
  const p = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/document/" + at(promoted, "bundleId") });
  await until(p, () => !!find(mainOf(p, "querySelector"), "[data-text-state]"));
  const shown = text(main(p));
  assert.ok(shown.includes(word("refusal.IMAGE_TOO_LARGE")), "the page draws the word held for the refusal's code");
  assert.ok(!/PAGE_NOT_RENDERABLE|declined \(/.test(shown), "and never the generic declined sentence or the member's code");
});
