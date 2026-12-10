/* screens-daily C25 (fix round 4; K4429, K4437): THE SEAM, WHOLE. A member captures a PDF through the real plane (the Worker the product
   deploys, its object and R2 under Miniflare; the network scripted to serve the real IRS file, pinned by its SHA-256, and a PDF with no
   Title), by pressing the capture screen's own act on the real served page, every request answered by the plane; then the same document is
   read where a member reads it: Add, Held, Find, the Queue (the issuer question) and Home. They all name it by the record's one rule. */
import "./register-declared.mjs";
import "../../sandbox.mjs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
const { SCREENS: DAILY } = await import("../../../src/screens-daily/index.mjs");
const { SCREENS: INTAKE } = await import("../../../src/screens-intake/index.mjs");
const { OPS } = await import("../../../src/op-declarations/index.mjs");
const { boot } = await import("../interface-shell/harness.mjs");
/** @import { RequestInit, Request as PlaneRequest, Response as PlaneResponse } from "miniflare" */
/** @import { Page, PageRequest } from "../interface-shell/harness.mjs" */

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: the screens of screens-daily and
   screens-intake, whose parts' kinds interface-shell's screen contract does not yet take (waits on interface-shell). */
/** @param v */
const unstated = (v) => v;
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const field = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isThere(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** A member read through `?.`: of undefined or null it is undefined. @param {unknown} v @param {string} k @returns {unknown} */
const opt = (v, k) => (v === undefined || v === null ? undefined : field(v, k));
/** A value the test's own steps guarantee present: absent, it throws a `TypeError`.
 *  @template T @param {T | undefined} v @param {string} what @returns {T} */
const must = (v, what) => { if (v === undefined) throw new TypeError(`${what} is undefined`); return v; };
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** A list as the code reads it: a value that is none throws a `TypeError`. @param {unknown} v @param {string} what
 *  @returns {readonly unknown[]} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what} is not an array`); return v; };
/** The session the founder signs in with, as the page's record holds it. @typedef {{t: string, e: number, d: string}} Session */

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const CACHE = fileURLToPath(new URL("./.cache/", import.meta.url));
const IRS = { url: "https://www.irs.gov/pub/irs-pdf/f1040es.pdf", sha: "396ffad25baa737b33a67d27624f7444be3ac4e7245d287aebe5f89864f90b54", name: "f1040es.pdf" };
/** @param {string | Uint8Array} b */
const hex = (b) => createHash("sha256").update(b).digest("hex");
/* fetched once, pinned; a file that cannot be had, or is not the pinned bytes, throws (the test fails by name, never skips) */
function irsBytes() {
  /* the cache's file, `CACHE + IRS.name`, written out */
  const path = fileURLToPath(new URL("./.cache/f1040es.pdf", import.meta.url));
  mkdirSync(CACHE, { recursive: true });
  if (!existsSync(path) || hex(readFileSync(path)) !== IRS.sha) {
    try { execFileSync("curl", ["-fsSL", "--max-time", "300", "-o", path, "https://www.irs.gov/pub/irs-pdf/f1040es.pdf"], { stdio: "pipe" }); }   /* `IRS.url`, written out */
    catch (e) { throw new Error(`THE FILE ${IRS.name} CANNOT BE HAD from ${IRS.url}: ${String(field(e, "stderr") || field(e, "message")).slice(0, 200)}`); }
  }
  const bytes = readFileSync(path);
  if (hex(bytes) !== IRS.sha) throw new Error(`THE FILE ${IRS.name} is not the pinned bytes (${hex(bytes)} for ${IRS.sha})`);
  return new Uint8Array(bytes);
}
/* A one-page PDF with no Info dictionary: no Title at all. */
/** @param {string} words */
function plainPdf(words) {
  /** @type {(string | null)[]} */
  const objs = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>", null, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"];
  const stream = `BT /F1 12 Tf 20 100 Td (${words}) Tj ET`;
  objs[3] = `<</Length ${stream.length}>>\nstream\n${stream}\nendstream`;
  let out = "%PDF-1.4\n";
  /** @type {number[]} */
  const at = [];
  objs.forEach((o, i) => { at.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + at.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

const ADM = "adm-c25-0123456789abcdef", PASSWORD = "the founder's long password, C25", ORIGIN = "https://group.example";
const PLAIN = { url: "https://www.example.gov/files/budget-notes.pdf", name: "budget-notes.pdf" };
/** @type {Miniflare | undefined} */
let mf;
/** @type {Uint8Array | undefined} */
let irs;
/** @type {Uint8Array | undefined} */
let plain;
const start = () => {
  irs = irsBytes(); plain = plainPdf("Budget notes for the lakeshore tenants");
  mf = new Miniflare({
    modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
    modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
    bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-c25-0123456789abcdef", PROBE_TOKEN: "prb-c25-0123456789abcdef", VERSION: "4.7.3", INSTANCE_NAME: "c25-town",
                GOVERNOR_APPETITE_PER_MIN: "600000", GOVERNOR_SUBRESOURCE_STAGGER_MS: "0" },
    outboundService: (/** @type {PlaneRequest<{}>} */ req) => {
      const u = new URL(req.url);
      const pdf = u.pathname.endsWith("/" + IRS.name) ? irs : u.pathname.endsWith("/" + PLAIN.name) ? plain : null;
      if (!pdf) return new Response("not scripted", { status: 404 });
      /* the plain PDF names its file; the IRS file does not */
      return pdf === plain
        ? new Response(pdf, { headers: { "content-type": "application/pdf", "content-length": String(pdf.length), "content-disposition": `attachment; filename="${PLAIN.name}"` } })
        : new Response(pdf, { headers: { "content-type": "application/pdf", "content-length": String(pdf.length) } });
    },
  });
};
after(() => mf && mf.dispose());
/** @param {string} url @param {RequestInit<{}>} [init] */
const toPlane = (url, init = {}) => must(mf, "mf").dispatchFetch(new URL(url, ORIGIN).href, init);
/** @param {PlaneResponse} res */
async function answerOf(res) {
  const type = res.headers.get("content-type") || "";
  if (/json/.test(type)) return { status: res.status, json: await res.json() };
  return { status: res.status, bytes: new Uint8Array(await res.arrayBuffer()), type };
}
/* every op the door declares, answered by the plane: the booted page's whole world is the real one */
const real = Object.fromEntries(Object.keys(OPS).map((op) => [op, async (/** @type {PageRequest} */ req) => answerOf(await toPlane(req.url, req.init))]));

/** @type {Session | null} */
let session = null;
async function signIn() {
  const claimed = await toPlane("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) });
  assert.equal(claimed.status, 200, await claimed.clone().text());
  await claimed.arrayBuffer();
  const signed = await (await toPlane("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(field(signed, "ok"), true, JSON.stringify(signed));
  session = /** @type {Session} the plane's own answer (R2), held as the page's record */ ({ t: field(signed, "result", "token"), e: field(signed, "result", "expires"), d: field(signed, "result", "device") });
}
const { word } = await import("../../../src/setup-words/index.mjs");
const LOADING = word("state.loading");
const SCREENS = [...DAILY, ...INTAKE];
/** @param {string} path */
async function appAt(path) {
  const html = await (await toPlane(path)).text();
  const p = await boot({ screens: unstated(SCREENS), html, session, path, plane: real });
  await run(p);
  return p;
}
/* Runs the page until it has gone quiet (no new request for several rounds) and nothing in the main area says it is still loading; bounded
   (the plane is real, so its answers take real time). */
/** @param {Page} p @param {number} [ms] */
async function run(p, ms = 90000) {
  const end = Date.now() + ms;
  let last = -1, stable = 0;
  while (Date.now() < end && stable < 15) {
    await p.settle(20); await new Promise((/** @type {(v?: undefined) => void} */ r) => setTimeout(r, 20));
    const busy = text(main(p)).includes(LOADING);
    stable = p.requests.length === last && !busy ? stable + 1 : 0; last = p.requests.length;
  }
}
/* Runs the page until `ok()` holds, at most `ms` of wall time. */
/** @param {Page} p @param {() => boolean} ok @param {number} [ms] */
async function until(p, ok, ms = 120000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (ok()) return true; await p.settle(20); await new Promise((/** @type {(v?: undefined) => void} */ r) => setTimeout(r, 25)); }
  return ok();
}
/** @param {Page} p */
const main = (p) => p.doc.getElementById("cs-main");
/** @param {{textContent: string} | null} el */
const text = (el) => (el ? el.textContent : "").replace(/\s+/g, " ").trim();

/** @param {string} t @param {RegExp} re */
const around = (t, re) => [...t.matchAll(re)].map((m) => t.slice(Math.max(0, m.index - 70), m.index + m[0].length + 50));
/* A call under the founder's sign-in. With a body it is a POST of JSON; with none it names no method and sends no body. */
/** @param {string} url @param {string} [body] @returns {Promise<unknown>} */
const asFounder = async (url, body) => (await (body === undefined
  ? toPlane(url, { headers: { authorization: `Bearer ${field(session, "t")}` } })
  : toPlane(url, { method: "POST", headers: { authorization: `Bearer ${field(session, "t")}`, "content-type": "application/json" }, body }))).json();
/** @param {string} path @param {string} t */
const file = (path, t) => ({ path, text: t, bytes: Buffer.byteLength(t), sha256: hex(t) });
const stamp = () => new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
let keys = 0;
/** @param {string} title */
async function promoteProject(title) {
  const at = stamp();
  const md = ["---", "object_type: project", "schema: project@1", `title: ${JSON.stringify(title)}`, `objective: ${JSON.stringify(title)}`, "current_state: forming", "prior_state: null",
    `created: "${at}"`, `last_updated: "${at}"`, "references: []", "state_history: []", "---", "", "## Objective", "", "Find out.", "", "## Session Log", ""].join("\n");
  const r = await asFounder("/api/?op=promote", JSON.stringify({
    base: null, snapKey: `${at.replace(/[-:]/g, "")}_c25${String(++keys).padStart(3, "0")}`,
    meta: { object_type: "project", title, current_state: "forming", prior_state: null, created: at, last_updated: at }, files: [file("bundle.md", md)], register: [] }));
  assert.equal(field(r, "ok") && opt(field(r, "result"), "ok"), true, JSON.stringify(r).slice(0, 500));
  return field(r, "result", "bundleId");
}
/** @param {string} url @param {unknown} project */
async function capture(url, project) {
  const p = await appAt("/app/capture/address" + (project ? "/" + String(project) : ""));
  p.doc.getElementById("ci-address").value = url;
  const before = p.byOp("promote").length;
  await p.click(main(p).querySelectorAll('button[data-act="acquire"]')[0]);
  await until(p, () => p.byOp("promote").length > before);
  await run(p);
  return p;
}
/* A page loaded until `ok(text)` holds (the plane's queue is filled by its own drain after the capture, so a page is read again until it is), bounded. */
/** @param {string} path @param {(t: string) => boolean} ok @param {number} [ms] */
async function pageWith(path, ok, ms = 120000) {
  const end = Date.now() + ms;
  let p = await appAt(path);
  while (!ok(text(main(p))) && Date.now() < end) { await new Promise((/** @type {(v?: undefined) => void} */ r) => setTimeout(r, 1500)); p = await appAt(path); }
  return p;
}
/** @param {string} t */
const noAddress = (t) => t.replace(/https?:\/\/\S+/g, " ");

test("R54, R17, R89 (C25): the member captures the IRS Form 1040-ES and a PDF with no Title through the real plane, and every list names them by the one rule: the title the file gives, else the name its source states", { timeout: 900000 }, async () => {
  start();
  await signIn();
  const proj = await promoteProject("Lakeshore tax help");
  const NAMED = "2026 Form 1040-ES", FILE = PLAIN.name;

  /* the member's own act, on the real page: the capture screen's act `acquire`, the real op, the real PDF reading, the screen's own promotion */
  const add1 = await capture(IRS.url, proj);
  const add2 = await capture(PLAIN.url, proj);
  assert.ok(text(main(add1)).includes(word("screen.capture.address.done", { title: NAMED }).replace(/\s+/g, " ").slice(0, 40)), "Add names the PDF by the title it gives");
  assert.ok(text(main(add2)).includes(word("screen.capture.address.done", { title: FILE }).replace(/\s+/g, " ").slice(0, 40)), "and the one with no Title by the file name its source states");
  assert.equal(add1.byOp("acquire").length, 1);
  const id1 = field(must(add1.byOp("promote")[0], "promote").body, "bundleId"), id2 = field(must(add2.byOp("promote")[0], "promote").body, "bundleId");
  assert.equal(field(must(add1.byOp("promote")[0], "promote").body, "meta", "title"), NAMED, "the record is titled by it");
  assert.equal(field(must(add2.byOp("promote")[0], "promote").body, "meta", "title"), FILE);

  /** @param {string} t */
  const both = (t) => noAddress(t).includes(NAMED) && noAddress(t).includes(FILE);
  /** @param {string} t */
  const never = (t) => {
    const x = noAddress(t);
    assert.ok(!x.includes(IRS.name), "never the file part of the address: " + x.slice(x.indexOf(IRS.name) - 40, x.indexOf(IRS.name) + 40));
    assert.ok(!/A PDF from|from www\.irs\.gov|photo you captured/.test(x), "never a kind and a host, and never a photo");
  };
  /* Held and Find (the browse, then a search) */
  for (const path of ["/app/held", "/app/finder"]) {
    const p = await pageWith(path, both);
    assert.ok(both(text(main(p))), `${path}: both are named`);
    never(text(main(p)));
  }
  const found = await appAt("/app/finder");
  found.doc.getElementById("finder-q").value = "1040";
  await found.click(main(found).querySelectorAll('button[data-act="search"]')[0]);
  await until(found, () => found.byOp("search").length > 0);
  await run(found);
  assert.ok(noAddress(text(main(found))).includes(NAMED), "a search for it names it");
  never(text(main(found)));
  /* the Queue: the issuer question and the vouch to-do, for each document, and Home's the same (its second visit: the first is the member's first look) */
  const queue = await pageWith("/app/queue", (t) => both(t) && t.split(word("screen.queue.routed.auth.item")).length >= 3);
  const q = text(main(queue));
  assert.ok(both(q) && q.split(word("screen.queue.routed.auth.item")).length >= 3, "the Queue draws an issuer question for each document, named");
  assert.equal(main(queue).querySelectorAll('button[data-act="release"]').length, 2, "and a vouch to-do for each");
  never(q);
  await appAt("/app");
  const home = await pageWith("/app", (t) => both(t) && t.includes(word("screen.home.needsyou")));
  assert.ok(both(text(main(home))), "Home names both");
  never(text(main(home)));
  /* the lists the project's page and the document page draw (screens-inquiry's, from these fields): the project's documents (`heldcaptures` for the
     project) and the documents a member sets one beside another (`list`), each row's title, are the same names */
  /** @param {unknown} rows */
  const titles = (rows) => list(rows, "rows").map((r) => field(r, "title")).sort();
  const inProject = field(await asFounder(`/api/?op=heldcaptures&project=${String(proj)}&state=held_and_vouched&limit=200`), "result", "held");
  assert.deepEqual(titles(inProject), [FILE, NAMED].sort(), "the project's documents");
  const others = field(await asFounder("/api/?op=list&type=information&limit=500"), "result", "bundles");
  assert.deepEqual(titles(list(others, "others").filter((b) => [id1, id2].includes(field(b, "bundle_id")))), [FILE, NAMED].sort(), "the document page's other documents");
});
