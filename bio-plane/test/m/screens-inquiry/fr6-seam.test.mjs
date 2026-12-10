/* screens-inquiry fix round 6 (T51), the seams (R-SEAM): the whole path from the member's act to what the page draws, over the REAL plane (Miniflare) and the real
 * merged providers, every input made by the member's own acts through the real ops (`captureupload`, the screen's own promotion, "Open a question"), nothing
 * scripted. G6: the walker's 40 MB upload (INFO-2026-0136); G12c: a project with five questions; G12a: a spreadsheet filed under a project; G13: a 12 MB text.
 * A test whose provider has not merged is red by name and says which: G12c (strength's `ids`), G12a (capture's picker `format`), G13 (extraction's `more`). */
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
import { hasWord } from "../../../src/setup-words/index.mjs";
import { SCREENS, main, actsIn, press, fill, word } from "./fixtures.mjs";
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
/** The element of `id` on the page, or null (the stand-in's finder states no kind for it).
 *  @param {Page} pg @param {string} id @returns {Element | null} */
const byId = (pg, id) => {
  /** @type {unknown} */
  const found = pg.doc.getElementById(id);
  return found === null ? null : must(found, id);
};
/** A text the code below calls a text's method on; anything else throws a TypeError, as that call did.
 *  @param {unknown} v @param {string} what @returns {string} */
const textOf = (v, what) => {
  if (typeof v !== "string") throw new TypeError(`${what} is not a function`);
  return v;
};

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ADM = "adm-seam-0123456789abcdef", PASSWORD = "the founder's long password";
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-seam-0123456789abcdef", PROBE_TOKEN: "prb-seam-0123456789abcdef", VERSION: "4.6.0", INSTANCE_NAME: "seam-town" },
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
  const claimed = await door("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) });
  await claimed.arrayBuffer();
  const signed = await (await door("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(at(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  return { authorization: `Bearer ${at(signed, "result", "token")}` };
}
/** The screens' own calling kit over the real door (what `CAPTURE_SCREEN`'s promotion calls). */
/** A request the screens' kit sends: its query and, for a POST, its body. @typedef {{query?: {[name: string]: string}, body?: unknown}} KitRequest */
/** @param {Auth} auth */
const screenCall = (auth) => ({ now: () => Date.now(), digest: async (/** @type {string} */ s) => createHash("sha256").update(s).digest("hex"),
  call: async (/** @type {string} */ op, /** @type {KitRequest} */ { query = {}, body } = {}) => {
    const u = new URLSearchParams(Object.fromEntries([["op", op], ...Object.entries(query)]));
    return (await (body === undefined ? door(`/api/?${u}`, { method: "GET", headers: { authorization: auth.authorization, "content-type": "application/json" } })
      : door(`/api/?${u}`, { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify(body) }))).json();
  } });
/** @param {Page} p @param {() => boolean} done @param {number} [ms] */
const until = async (p, done, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { await p.settle(20); if (done()) return true; if (Date.now() > end) return false; await pause(100); }
};
/** Every op the page asks, forwarded to the real door as the founder. */
/** @param {Auth} auth */
const rawForwarded = (auth) => Object.fromEntries(Object.keys(OPS).map((op) => [op, async (/** @type {PageRequest} */ req) => {
  /** @type {unknown} the page's own body, of no kind the harness states */
  const body = req.body;
  const u = new URLSearchParams(Object.fromEntries([...Object.entries(req.query), ["op", op]]));
  const r = await (body === undefined ? door(`/api/?${u}`, { method: "GET", headers: { authorization: auth.authorization, "content-type": "application/json" } })
      : door(`/api/?${u}`, { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify(body) }));
  return { status: r.status, json: await r.json().catch(() => null) };
}]));
/** every forwarding function is counted, so `settle()` waits on a late forwarded read (interface-shell K5242) @param {Auth} auth */
const forwarded = (auth) => Object.fromEntries(Object.entries(rawForwarded(auth)).map(([op, f]) => [op, counted(f)]));
/** @param {Auth} auth @param {Buffer} bytes @param {string} name @param {string} type @returns {Promise<unknown>} */
const upload = async (auth, bytes, name, type) => at(await (await door(`/api/?op=captureupload&statement=seam&name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`, { method: "POST", headers: { authorization: auth.authorization }, body: bytes })).json(), "result");
/** `n` parts of 8 MiB less a little, bytes that are no document (a 40 MB file the reader is not handed). */
/** @param {number} parts */
const bulk = (parts) => { const n = parts * 8 * 1024 * 1024 - 1000; const b = Buffer.alloc(n); for (let i = 0; i < n; i++) b[i] = (i * 2654435761) & 255; return b; };
/** @param {{call(op: string, req?: KitRequest): Promise<unknown>}} cs the suite's own kit @param {string} title */
const makeProject = async (cs, title) => {
  const iso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const made = await cs.call("promote", { body: { base: null, snapKey: iso.replace(/[-:]/g, "") + "_00c0ffee", meta: { object_type: "project", title, current_state: "forming", created: iso, last_updated: iso },
    files: [{ path: "bundle.md", text: `---\nobject_type: project\ntitle: "${title}"\nobjective: "${title}"\ncurrent_state: forming\ncreated: "${iso}"\nlast_updated: "${iso}"\n---\n\n## Session Log\n\n### Session ${iso} | Formation | interactive\nTrigger: the seam test\nChanges: created.\n` }], register: [], visibility: "hidden" } });
  const id = (at(made, "result") && at(made, "result", "bundleId")) || at(made, "bundleId");
  assert.ok(id, "the project is made: " + JSON.stringify(made).slice(0, 300));
  return id;
};

test("R96 R129 G6 (the real plane) the walker's 40 MB upload, filed by the screen's own promotion: the document page draws the statement the plane stored, with the file's size; no 'Nothing here', no OCR re-read, no 'Read it'", async () => {
  const auth = await founder();
  const cs = screenCall(auth);
  const bytes = bulk(5);
  const sha = createHash("sha256").update(bytes).digest("hex");
  const up = await upload(auth, bytes, "w40.pdf", "application/pdf");
  assert.equal(at(up, "capture", "sha256"), sha);
  assert.equal(at(up, "document", "parts", "length"), 5, "five parts of the capture");
  /** @type {unknown} screens-intake states no kind for the promotion's answer */
  const filed = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: at(up, "document"), title: "w40.pdf", locator: at(up, "document", "locator"), project: "" });
  assert.equal(at(filed, "refused"), undefined, JSON.stringify(filed).slice(0, 300));
  const stored = at(await (await door(`/api/?op=reading&sha256=${sha}`, { headers: { authorization: auth.authorization } })).json(), "result");
  assert.equal(at(stored, "found"), true, "the reading is stored under the whole's digest");
  assert.equal(at(stored, "reading", "failure"), "final", "as the plane's statement that it was not read");
  const p = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/document/" + at(filed, "bundleId") });
  await until(p, () => !!find(mainOf(p, "querySelector"), "[data-text-state]"));
  const m = mainOf(p, "textContent");
  /* R96 (fix round 10): the reading's own reason, size and limit decide the sentence: this is a size refusal, drawn with the reading's size and the limit, each in MB */
  /** @param {unknown} n read as a number, as dividing it does */
  const mb = (n) => word("size.mb", { n: (Number(n) / 1048576).toFixed(1) });
  assert.equal(at(stored, "reading", "reason"), "TOO_LARGE");
  assert.ok(String(m.textContent).includes(word("screen.document.reading.toolarge", { size: mb(at(stored, "reading", "size")), limit: mb(at(stored, "reading", "bound")) })), "the statement is drawn: a size refusal with its own size and limit");
  assert.ok(String(m.textContent).includes(word("size.mb", { n: (Number(at(stored, "bytes")) / 1048576).toFixed(1) })), "with the file's size");
  assert.ok(!String(m.textContent).includes(word("state.empty")), "never 'Nothing here'");
  assert.ok(!actsOf(m).includes("pdfstructure") && !actsOf(m).includes("readheld"), "no act is offered after it");
  assert.deepEqual(p.byOp("reading").map((r) => r.query.sha256), [sha], "the reading was asked of the whole");
});

test("R1 R9 G12c (the real plane) a project with five questions opened by the member's own presses asks for their strength once, and every question draws its pair (red by name until strength's `ids` merges)", async () => {
  const auth = await founder();
  const cs = screenCall(auth);
  const project = await makeProject(cs, "Five questions seam");
  for (let i = 0; i < 5; i++) {
    const home = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/project/" + project });
    await until(home, () => !!byId(home, "project-question"));
    fill(home, { "project-question": `Is question number ${i} answered by the record?` });
    await press(home, "promote", { reason: "a question the seam asks" });
    await until(home, () => /^\/app\/question\//.test(home.location.pathname));
  }
  const p = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/project/" + project });
  await until(p, () => p.byOp("inquirystrength").length > 0 && !find(mainOf(p, "querySelector"), '.cs-state[data-state="loading"]'));
  const rows = () => findAll(mainOf(p, "querySelectorAll"), "section").flatMap((s) => findAll(s, ".cs-row")).filter((r) => find(r, ".cs-strength") || find(r, '[data-state="failed"]'));
  await until(p, () => rows().length >= 5);
  assert.equal(p.byOp("inquirystrength").length, 1, "one strength read for the five questions");
  const qrows = findAll(mainOf(p, "querySelectorAll"), ".cs-row").filter((r) => find(r, "a.cs-ref") && /^\/app\/question\//.test(must(find(r, "a.cs-ref"), "getAttribute").getAttribute("href") || ""));
  assert.equal(qrows.length, 5, "five questions");
  assert.ok(qrows.every((r) => find(r, ".cs-strength") && !find(r, '[data-state="failed"]')), "each draws its pair, none failed");
});

test("R128 G12a (the real plane) a spreadsheet the member filed under a project is listed with its kind, read as a picker row (red by name until capture's picker `format` merges)", async () => {
  const auth = await founder();
  const cs = screenCall(auth);
  const project = await makeProject(cs, "Documents seam");
  const up = await upload(auth, Buffer.from("year,count\n2025,4\n2026,9\n"), "counts.csv", "text/csv");
  /** @type {unknown} screens-intake states no kind for the promotion's answer */
  const filed = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: at(up, "document"), title: "counts.csv", locator: at(up, "document", "locator"), project });
  assert.equal(at(filed, "refused"), undefined, JSON.stringify(filed).slice(0, 300));
  const p = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/project/" + project });
  await until(p, () => p.byOp("heldcaptures").length > 0);
  await until(p, () => !!find(mainOf(p, "querySelector"), 'a.cs-ref[href^="/app/document/"]'));
  const asked = p.byOp("heldcaptures");
  assert.deepEqual(asked.map((r) => r.query.fields), asked.map(() => "picker"), "every read of the project's documents is a picker read");
  const row = findAll(mainOf(p, "querySelectorAll"), ".cs-row").find((r) => find(r, 'a.cs-ref[href^="/app/document/"]'));
  assert.ok(row && row.textContent.includes("counts.csv"), "its title");
  assert.ok(row.textContent.includes(word("screen.project.docs.kind.sheet")), "and its kind, from the picker row's `format`");
});

test("R96 G13 (the real plane) a 3.46 MB text (119,600 lines) filed by the screen's own promotion is drawn as being read, with its progress, until the plane says it is whole", async () => {
  const auth = await founder();
  const cs = screenCall(auth);
  /** @type {string[]} */
  const lines = []; for (let i = 0; i < 119599; i++) lines.push("WALKTXT line " + i + " appeal" + (i % 997));
  lines.push("ENDMARKER");
  const bytes = Buffer.from(lines.join("\n"));
  const up = await upload(auth, bytes, "w12.txt", "text/plain");
  /** @type {unknown} screens-intake states no kind for the promotion's answer */
  const filed = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: at(up, "document"), title: "w12.txt", locator: at(up, "document", "locator"), project: "" });
  assert.equal(at(filed, "refused"), undefined, JSON.stringify(filed).slice(0, 300));
  /* K4847 (R-NOLOAD): the page is booted once the plane holds a reading that says more follows (the reading window is about 4 s), as the G38 test below waits;
     booted before it, the page rightly draws `unread` */
  const readingOf = async () => at(await (await door(`/api/?op=reading&sha256=${at(up, "capture", "sha256")}`, { headers: { authorization: auth.authorization } })).json(), "result");
  let held = await readingOf();
  for (const end = Date.now() + 60000; !(held && at(held, "found") === true && at(held, "more") === true) && Date.now() < end;) { await pause(250); held = await readingOf(); }
  assert.ok(held && at(held, "found") === true && at(held, "more") === true, "the plane holds a reading that says more follows: " + JSON.stringify(held).slice(0, 200));
  const p = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/document/" + at(filed, "bundleId") });
  await until(p, () => !!find(mainOf(p, "querySelector"), "[data-text-state]"), 60000);
  const state = must(find(mainOf(p, "querySelector"), "[data-text-state]"), "getAttribute").getAttribute("data-text-state");
  assert.equal(state, "reading", "a large text is being read, never drawn as complete while more of it waits");
});

test("R3 R96 G38 (the real plane) a 10,000-line text the member filed, cited on its last line from a question she opened: the document page draws the cited words though the plane's pages are bounded, reading each page once", async () => {
  const auth = await founder();
  const cs = screenCall(auth);
  const project = await makeProject(cs, "Long reading seam");
  /** @type {string[]} */
  const lines = []; for (let i = 0; i < 9999; i++) lines.push("PAGETXT line " + i + " appeal" + (i % 997));
  lines.push("CITEDLAST the words the question rests on");
  const up = await upload(auth, Buffer.from(lines.join("\n")), "long.txt", "text/plain");
  /** @type {unknown} screens-intake states no kind for the promotion's answer */
  const filed = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: at(up, "document"), title: "long.txt", locator: at(up, "document", "locator"), project });
  assert.equal(at(filed, "refused"), undefined, JSON.stringify(filed).slice(0, 300));
  const sha = at(up, "capture", "sha256");
  /** @param {unknown} [after] */
  const page = async (after) => at(await (await door(`/api/?op=reading&sha256=${sha}${after === undefined ? "" : "&after=" + after}`, { headers: { authorization: auth.authorization } })).json(), "result");
  /* the text is read in pieces by the plane's ledger (G13): wait until it says it is whole */
  let first = await page();
  for (const end = Date.now() + 90000; at(first, "more") === true && Date.now() < end;) { await pause(500); first = await page(); }
  assert.notEqual(at(first, "more"), true, "the plane says the reading is whole");
  assert.ok(at(first, "found") === true && at(first, "next") !== undefined && at(first, "next") !== null, "the plane pages this reading: " + JSON.stringify({ n: at(at(first, "text_units") || [], "length"), next: at(first, "next"), more: at(first, "more") }));
  let last = first, hops = 0;
  while (at(last, "next") !== undefined && at(last, "next") !== null && at(last, "next") !== "") { last = await page(at(last, "next")); hops++; }
  const units = at(last, "text_units");
  const tail = at(units, String(Number(at(units, "length")) - 1));
  assert.ok(String(at(tail, "text")).includes("CITEDLAST"), "the last page ends on the last line");
  assert.ok(hops >= 2, "more than two pages: " + hops);
  /* the question is opened by the member's own press, and rests on the last line (the extent the plane states for it) */
  const home = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/project/" + project });
  await until(home, () => !!byId(home, "project-question"));
  fill(home, { "project-question": "Does the long text hold the words?" });
  await press(home, "promote", { reason: "a question the seam asks" });
  await until(home, () => /^\/app\/question\//.test(home.location.pathname));
  const question = decodeURIComponent(String(home.location.pathname.split("/")[3]));
  const cited = await cs.call("cite", { body: { project: question, role: "supports", found: { capture_sha: sha, extent: at(tail, "extent"), kind: "passage" } } });
  assert.ok(at(cited, "ok") !== false && !(at(cited, "result") && at(cited, "result", "ok") === false), "the cite: " + JSON.stringify(cited).slice(0, 300));
  const p = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/document/" + at(filed, "bundleId") });
  await until(p, () => !!find(mainOf(p, "querySelector"), "[data-leg-words]"), 60000);
  assert.ok(String(must(find(mainOf(p, "querySelector"), "[data-leg-words]"), "textContent").textContent).includes("CITEDLAST"), "the words of the last line are drawn as cited");
  const asked = p.byOp("reading").filter((r) => r.query.sha256 === sha).map((r) => r.query.after);
  assert.equal(asked.length, hops + 1, "each page was read once: " + JSON.stringify(asked));
});
