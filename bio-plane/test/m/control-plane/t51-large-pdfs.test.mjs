/* control-plane R120, R121 (fix round 4, C5a/P8; K4429, K4434): THE WALKER'S FOUR FILES THROUGH THE REAL DOOR. The real plane (the Worker the product deploys, its
   object, its alarm and R2) under Miniflare; the network scripted to serve the files the walker captured. The files are not committed: each is fetched once
   from its address into `.cache/` beside this test (git-ignored) and checked against its pinned SHA-256; a file that cannot be had FAILS the test by name,
   never skips it. A 2.5 MB, an 8.8 MB and a 15.9 MB PDF are each answered inside 15 s with the capture kept and the reading pending (never an empty `timings`);
   once the capture screen has promoted the document the plane's alarm reads it and `op=reading` has its text; the 140 KB IRS file is answered with its
   reading. Red by name until pdf-reader (R41, the reading within the object's memory) and plane (R75, the alarm and `pendingadd`) have merged. */
import "../../sandbox.mjs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const CACHE = fileURLToPath(new URL("./.cache/", import.meta.url));
/** @import { KitInit } from "./r8-kit.mjs" */
/** @import { Request as MfRequest } from "miniflare" */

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
/** A value that is there, or the TypeError reading `what` of it threw before.
 * @template T
 * @param {T | null | undefined} v
 * @param {string} what
 * @returns {T}
 */
const must = (v, what) => { if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${what}')`); return v; };
/** A pause of `ms`: the promise the loop below awaited, settled by the timer.
 * @param {number} ms
 * @returns {Promise<void>}
 */
const later = (ms) => new Promise((x) => setTimeout(x, ms));

/** The walker's files' names, written out. @typedef {"BUDGET-2025-BUD.pdf" | "BUDGET-2025-PER.pdf" | "BUDGET-2024-APP.pdf" | "fw9.pdf"} FileName */
/** @type {FileName[]} the names, in the order `FILES` holds them */
const NAMES = ["BUDGET-2025-BUD.pdf", "BUDGET-2025-PER.pdf", "BUDGET-2024-APP.pdf", "fw9.pdf"];
/** @type {{[name: string]: {sha: string}}} the walker's files by name: each one's pinned SHA-256 (its address is written out in `have`, which fetches it) */
const FILES = {
  "BUDGET-2025-BUD.pdf": { sha: "3f1df41cfa3cebfd675b2a6ed673b6f665e0848c293d8d3bb5ab1815a0bae36b" },
  "BUDGET-2025-PER.pdf": { sha: "067ad707534788e9011d4b6abdb686f1c3505888218e2ca5327c04e0ad58ae7f" },
  "BUDGET-2024-APP.pdf": { sha: "6e0b3dc5f2f3f5bbab8ae5032bbc29207a8dbb290ba25ebafe3feb20dfe13c1e" },
  "fw9.pdf": { sha: "2d420cbb4123dcf1fb82595b2359cfbb5d81f00b9df9d359fcc7af361d093f53" },
};
/** @param {Uint8Array} b */
const hex = (b) => createHash("sha256").update(b).digest("hex");
/* fetched once, pinned; a file that cannot be had, or is not the pinned bytes, throws (the test fails by name) */
/** @param {FileName} name @returns {Uint8Array} */
function have(name) {
  const { sha } = must(FILES[name], "sha"), path = CACHE + name;
  /* the file's address, written out where the program that fetches it is started */
  const url = name === "BUDGET-2025-BUD.pdf" ? "https://www.govinfo.gov/content/pkg/BUDGET-2025-BUD/pdf/BUDGET-2025-BUD.pdf"
    : name === "BUDGET-2025-PER.pdf" ? "https://www.govinfo.gov/content/pkg/BUDGET-2025-PER/pdf/BUDGET-2025-PER.pdf"
    : name === "BUDGET-2024-APP.pdf" ? "https://www.govinfo.gov/content/pkg/BUDGET-2024-APP/pdf/BUDGET-2024-APP.pdf"
    : "https://www.irs.gov/pub/irs-pdf/fw9.pdf";
  mkdirSync(CACHE, { recursive: true });
  if (!existsSync(path) || hex(readFileSync(path)) !== sha) {
    try { execFileSync("curl", ["-fsSL", "--max-time", "300", "-o", path, url], { stdio: "pipe" }); }
    catch (e) { throw new Error(`THE FILE ${name} CANNOT BE HAD from ${url}: ${String(at(e, "stderr") || at(e, "message")).slice(0, 200)}`); }
  }
  const bytes = readFileSync(path);
  if (hex(bytes) !== sha) throw new Error(`THE FILE ${name} is not the pinned bytes (${hex(bytes)} for ${sha})`);
  return new Uint8Array(bytes);
}

const ADM = "adm-big-0123456789abcdef", PASSWORD = "the founder's long password, big", ORIGIN = "https://group.example";
/** @type {Miniflare | undefined} made by `boot` */
let mf;
/** @type {{[name: string]: Uint8Array}} the walker's files' bytes, by name */
let bytesOf = {};
const boot = () => {
  for (const n of NAMES) bytesOf[n] = have(n);
  mf = new Miniflare({
    modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
    modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
    bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-big-0123456789abcdef", PROBE_TOKEN: "prb-big-0123456789abcdef", VERSION: "4.7.3", INSTANCE_NAME: "big-town",
                GOVERNOR_APPETITE_PER_MIN: "600000", GOVERNOR_SUBRESOURCE_STAGGER_MS: "0" },
    outboundService: /** @param {MfRequest<{}>} req */ (req) => {
      const b = bytesOf[new URL(req.url).pathname.split("/").pop() ?? ""];   /* a split answers one part at least, so `pop` never answers undefined */
      return b ? new Response(b, { headers: { "content-type": "application/pdf", "content-length": String(b.length) } }) : new Response("not scripted", { status: 404 });
    },
  });
};
after(() => mf && mf.dispose());
/* the request written out member by member: an absent method is GET and absent headers are none, as `fetch` reads them */
/** @param {string} url @param {KitInit} [init] */
const plane = (url, init = {}) => {
  const to = must(mf, "dispatchFetch"), href = new URL(url, ORIGIN).href, method = init.method ?? "GET", headers = init.headers ?? {};
  return init.body === undefined ? to.dispatchFetch(href, { method, headers }) : to.dispatchFetch(href, { method, headers, body: init.body });
};

test("R120, R121 (C5a/P8): the 2.5, 8.8 and 15.9 MB PDFs are answered inside 15 s with the capture kept and the reading pending, never an empty `timings`; once promoted, the alarm gives each its reading; the 140 KB IRS file is answered with its reading", { timeout: 900000 }, async () => {
  boot();
  const claimed = await plane("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) });
  await claimed.arrayBuffer();
  const signed = await (await plane("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  /* the member's sign-in as the door's requests carry it */
  const auth = { authorization: `Bearer ${at(signed, "result", "token")}` };
  /** @type {{now: () => number, digest: (s: string) => Promise<string>, call: (op: string, o?: {query?: {[name: string]: string}, body?: unknown}) => Promise<unknown>}} the screens' call the capture screen's promotion is handed: the clock, a digest, an op with its query and body */
  const cs = { now: () => Date.now(), digest: async (s) => createHash("sha256").update(s).digest("hex"),
    call: async (op, { query = {}, body } = {}) => {
      /* the address's query as `URLSearchParams` writes `{op, ...query}`: `op` first, each value as text */
      const u = new URLSearchParams({ op });
      for (const [k, v] of Object.entries(query)) u.set(k, String(v));
      return (await (body === undefined
        ? plane(`/api/?${u}`, { method: "GET", headers: { authorization: auth.authorization, "content-type": "application/json" } })
        : plane(`/api/?${u}`, { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify(body) }))).json();
    } };
  /** @param {string} name @returns {Promise<{ms: number, status: number, body: unknown, timing: string | null}>} */
  const acquire = async (name) => {
    const t = Date.now();
    const res = await plane("/api/?op=acquire", { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify({ locator: `https://www.example.gov/files/${name}` }) });
    return { ms: Date.now() - t, status: res.status, body: await res.json(), timing: res.headers.get("server-timing") };
  };
  /** @param {string} sha @returns {Promise<unknown>} */
  const readingOf = async (sha) => at(await (await plane(`/api/?op=reading&sha256=${sha}`, { headers: { authorization: auth.authorization } })).json(), "result");

  /* the small file first: answered with its reading */
  const small = await acquire("fw9.pdf");
  assert.equal(small.status, 200, JSON.stringify(small.body).slice(0, 400));
  assert.equal(at(small.body, "reading_pending"), undefined, "a 140 KB file is read at once");
  assert.ok(at(small.body, "document", "reading"), "its reading is in the answer");

  /** @type {string[]} */
  const pending = [];
  for (const name of ["BUDGET-2025-BUD.pdf", "BUDGET-2025-PER.pdf", "BUDGET-2024-APP.pdf"]) {
    const a = await acquire(name);
    assert.equal(a.status, 200, `${name}: ${JSON.stringify(a.body).slice(0, 400)} (${a.timing})`);
    assert.ok(a.ms < 15000, `${name}: answered in ${a.ms} ms (${a.timing})`);
    if (must(bytesOf[name], "length").length > 8 * 1024 * 1024) {
      /* fix round 6, G2 (K4562): a capture over 8 MiB is answered at once as being fetched; the alarm's tick files it and the reading follows */
      assert.ok(at(a.body, "fetch_pending"), `${name}: being fetched: ${JSON.stringify(a.body).slice(0, 300)}`);
      assert.equal(at(a.body, "fetch_pending", "declared_bytes"), must(bytesOf[name], "length").length);
      /* the 2-second answer is asserted alone in t51-round6-seam; here the object is also running the tick of the capture before this one (its filing and reading), so the bar is the file's own 15 s */
      pending.push(name);
      continue;
    }
    assert.equal(at(a.body, "document", "capture", "sha256"), must(FILES[name], "sha").sha, `${name}: the capture is kept`);
    assert.equal(at(a.body, "reading_pending"), true, `${name}: the reading follows`);
    /** @type {unknown} what screens-intake's `promoteDocument` answers, read by member: `{refused}`, or `{bundleId, ...}` */
    const made = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: at(a.body, "document"), title: name, locator: at(a.body, "document", "locator"), project: "" });
    assert.equal(at(made, "refused"), undefined, JSON.stringify(made).slice(0, 300));
    pending.push(name);
  }
  /* the alarm reads them: within a minute of the plane's registering, so allow a few */
  const end = Date.now() + 240000;
  for (const name of pending) {
    let r = await readingOf(must(FILES[name], "sha").sha);
    while (Date.now() < end && !(at(r, "found") && Array.isArray(at(r, "text_units")) && listOf(at(r, "text_units")).length > 0)) { await later(3000); r = await readingOf(must(FILES[name], "sha").sha); }
    assert.equal(at(r, "found"), true, `${name}: found after the alarm: ${JSON.stringify(r).slice(0, 300)}`);
    assert.ok(listOf(at(r, "text_units")).length > 0, `${name}: it has its text`);
  }
});
