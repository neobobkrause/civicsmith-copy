/* screens-inquiry fix round 6 (T51), G41 D5: the Document page states what is interpreted (K4636). A sheet whose cells the reading does not list (`cells_held`, the
 * names of the sheets) draws one quiet line, read by key: its text is read whole and every line can be searched and cited, its cells are interpreted for a range when
 * opened or cited; a reading stated too large to keep whole (`failure: "final"`, `too_large` `{bytes, key}`) is drawn as that statement, not "Nothing here". The seam test
 * makes its reading by the real plane (Miniflare, the platform's own value limit) from the member's own upload of a 1 MB CSV; the others copy the shapes it answers.
 * Red by name `UNKNOWN_WORD` until EXTRACTION #38 adds the code-origin rows `screen.document.cells_held` and `screen.document.reading.too_large` (K4640's pattern);
 * red by the 1 MB CSV's storing until READING-PIPELINE #26 and EXTRACTION #38 merge. Every expectation is a word read by key (R44). */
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
import { ok, boot, counted } from "../interface-shell/harness.mjs";
import { SCREENS, open, main, actsIn, word, D, SHA } from "./fixtures.mjs";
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
const get = (v, ...path) => {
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
/** A text the code below calls a text's method on; anything else throws a TypeError, as that call did.
 *  @param {unknown} v @param {string} what @returns {string} */
const textOf = (v, what) => {
  if (typeof v !== "string") throw new TypeError(`${what} is not a function`);
  return v;
};

process.env.TZ = "UTC";
const at = "/app/document/" + D;
const CELLS_HELD = "screen.document.cells_held", TOO_LARGE = "screen.document.reading.too_large";
/** @param {Element} m */
const held = (m) => find(m, "[data-cells-held]");
/** @param {Element} m */
const stateOf = (m) => { const e = find(m, "[data-text-state]"); return e && e.getAttribute("data-text-state"); };

/* the reading a held sheet's capture answers (the shape `op=reading` composes for a CSV past the inline cells bound: `cells` absent, `cells_held` naming the sheet) */
/** @type {unknown} the fixtures' held capture, which they hand with no stated kind */
const HELD_SHA = SHA;
/** One unit of a reading's text, as `op=reading` lists it. @typedef {{seq: number, extent: {kind: string, sheet: string, range: string}, reference: string, truncated: boolean, text: string}} TextUnit */
/** @param {Members} [o] more of the answer @param {Members} [rd] more of the reading */
const sheetReading = (o = {}, rd = {}) => {
  /** @type {TextUnit[]} */
  const units = [{ seq: 1, extent: { kind: "sheet-range", sheet: "csv", range: "A1:D18098" }, reference: "u1", truncated: false, text: "name,value\nr0,a" }];
  return ok({ ok: true, found: true, capture_sha: HELD_SHA, content_type: "text/csv", format: "csv", bytes: 1048660,
    reading: { content_type: "text/csv", found: true, text_container: "csv", cells_held: ["csv"], ...rd },
    text_units: units, units_total: 1, ...o });
};

test("R3 R96 G41 (a) the page of a CSV whose reading names a held sheet draws the held-cells line, once, read by key; the text is whole so the fact line says so", async () => {
  const p = await open(at, { plane: { reading: sheetReading() } });
  const m = mainOf(p, "querySelectorAll");
  assert.equal(findAll(m, "[data-cells-held]").length, 1, "one line");
  assert.equal(String(must(held(m), "textContent").textContent).trim(), word(CELLS_HELD), "the sentence is the word held for the key");
  assert.equal(stateOf(m), "full", "its text is drawn whole beside it");
});

test("R3 R96 G41 (a) a reading naming two held sheets draws the one line, no sheet name", async () => {
  const p = await open(at, { plane: { reading: sheetReading({}, { cells_held: ["Budget", "Staff"] }) } });
  const m = mainOf(p, "querySelectorAll");
  assert.equal(findAll(m, "[data-cells-held]").length, 1);
  assert.ok(!String(m.textContent).includes("Staff"), "a sheet's name is not drawn");
});

test("R3 R96 G41 (b) controls: a 3-row CSV (cells listed), a PDF and a reading with an empty `cells_held` draw no held-cells line", async () => {
  const small = await open(at, { plane: { reading: sheetReading({ bytes: 40 }, { cells_held: undefined, cells: [{ ref: "csv!A1" }] }) } });
  assert.equal(held(mainOf(small, "querySelector")), null, "a small sheet lists its cells and draws none");
  const pdf = await open(at, {});
  assert.equal(held(mainOf(pdf, "querySelector")), null, "a PDF draws none");
  const none = await open(at, { plane: { reading: sheetReading({}, { cells_held: [] }) } });
  assert.equal(held(mainOf(none, "querySelector")), null, "an empty list names no sheet");
});

test("R96 G13 G41 (c) while the text is still being read the line is not drawn: the 'being read' state stands alone and claims nothing whole", async () => {
  const p = await open(at, { plane: { reading: sheetReading({ more: true, read_through: 524288, total: 1048660, next: "u1" }) } });
  const m = mainOf(p, "querySelector");
  assert.equal(stateOf(m), "reading");
  assert.equal(held(m), null, "no sentence that says the text is read whole");
});

test("R3 R96 G41 (b) a reading stated too large to keep whole is drawn as that statement with its size and largest part, for a table document too; no 'Nothing here', no OCR re-read", async () => {
  const BYTES = 1572864;
  /** @param {Members} [rd] more of the reading */
  const tooLarge = (rd) => sheetReading({ text_units: [], units_total: 0, bytes: BYTES, format: "xlsx" }, { found: false, failure: "final", cells_held: undefined,
    basis: "the reading is too large to keep whole", too_large: { bytes: BYTES, key: "cells" }, ...rd });
  const p = await open(at, { plane: { reading: tooLarge() } });
  const m = mainOf(p, "textContent");
  assert.ok(String(m.textContent).includes(word(TOO_LARGE, { size: word("size.mb", { n: (BYTES / 1048576).toFixed(1) }), key: "cells" })), "the statement, with {size} and {key}");
  assert.ok(find(m, '[data-reading="stated"]'), "it is its own element");
  assert.ok(!String(m.textContent).includes(word("state.empty")), "never 'Nothing here'");
  assert.ok(!actsOf(m).includes("pdfstructure") && !actsOf(m).includes("readheld"), "no act after a statement that stands");
  assert.equal(held(m), null, "and no held-cells line");
  const str = await open(at, { plane: { reading: tooLarge({ too_large: undefined }) } });
  assert.ok(find(mainOf(str, "querySelector"), '[data-reading="stated"]') && !String(mainOf(str, "textContent").textContent).includes(String(word(TOO_LARGE, { size: "x", key: "cells" }).split("x")[0])),
    "control: a basis that is a string is drawn as the statement it was, not as the too-large one");
});

/* ---- the seam: the real plane, a 1 MB CSV the member filed ---- */
const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ADM = "adm-g41-0123456789abcdef", PASSWORD = "the founder's long password";
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-g41-0123456789abcdef", PROBE_TOKEN: "prb-g41-0123456789abcdef", VERSION: "4.6.0", INSTANCE_NAME: "g41-town" },
});
after(() => mf.dispose());
/** @param {string} url @param {RequestInit<{}>} [init] */
const door = (url, init = {}) => mf.dispatchFetch(new URL(url, "https://group.example").href, init);
/** @param {number} ms @returns {Promise<void>} */
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** @typedef {{authorization: string}} Auth the founder's credential, as the header that carries it (`authorization`) */
/** @returns {Promise<Auth>} */
async function founder() {
  await (await door("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) })).arrayBuffer();
  const signed = await (await door("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(get(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  return { authorization: `Bearer ${get(signed, "result", "token")}` };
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
const upload = async (auth, bytes, name, type) => get(await (await door(`/api/?op=captureupload&statement=g41&name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`, { method: "POST", headers: { authorization: auth.authorization }, body: bytes })).json(), "result");
/** @param {Page} p @param {() => boolean} done @param {number} [ms] */
const until = async (p, done, ms = 60000) => {
  const end = Date.now() + ms;
  for (;;) { await p.settle(20); if (done()) return true; if (Date.now() > end) return false; await pause(100); }
};
/** A CSV of `rows` rows of four short columns (about 58 B a row: 18,098 rows is 1 MB), its last row the marker. */
/** @param {number} rows */
const csv = (rows) => { const out = ["id,name,amount,note"]; for (let i = 1; i < rows; i++) out.push(`r${i},name ${i},${(i * 7) % 1000},note ${i}`); out.push(`LASTROW,marker,0,end`); return Buffer.from(out.join("\n")); };
/** @param {Auth} auth @param {Buffer} bytes @param {string} name */
const filedPage = async (auth, bytes, name) => {
  const cs = screenCall(auth);
  const up = await upload(auth, bytes, name, "text/csv");
  /** @type {unknown} screens-intake states no kind for the promotion's answer */
  const filed = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: get(up, "document"), title: name, locator: get(up, "document", "locator"), project: "" });
  assert.equal(get(filed, "refused"), undefined, JSON.stringify(filed).slice(0, 300));
  const sha = get(up, "capture", "sha256");
  /** @type {unknown} */
  let r = null;
  for (const end = Date.now() + 120000; Date.now() < end;) {
    r = get(await (await door(`/api/?op=reading&sha256=${sha}`, { headers: { authorization: auth.authorization } })).json(), "result");
    if (r && get(r, "found") === true && get(r, "more") !== true) break;
    await pause(500);
  }
  return { sha, stored: r, bundle: get(filed, "bundleId") };
};

test("R3 R96 G41 (a) (the real plane) the 1 MB CSV the member filed is read whole, its last row found, and its page draws the held-cells line; the 3-row CSV draws none (control)", async () => {
  const auth = await founder();
  const big = await filedPage(auth, csv(18098), "big.csv");
  assert.ok(big.stored && get(big.stored, "found") === true && get(big.stored, "more") !== true && !(get(big.stored, "reading") && get(big.stored, "reading", "failure")), "the reading is stored and whole: " + JSON.stringify(big.stored).slice(0, 300));
  assert.ok(Number(get(big.stored, "reading", "cells_held", "length")) > 0, "it names its held sheet");
  const p = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/document/" + big.bundle });
  await until(p, () => !!find(mainOf(p, "querySelector"), "[data-text-state]"));
  assert.equal(String(held(mainOf(p, "querySelector")) && must(held(mainOf(p, "querySelector")), "textContent").textContent).trim(), word(CELLS_HELD), "the page states what is interpreted");
  const small = await filedPage(auth, csv(3), "small.csv");
  const q = await boot({ screens: unstated(SCREENS), plane: forwarded(auth), path: "/app/document/" + small.bundle });
  await until(q, () => !!find(mainOf(q, "querySelector"), "[data-text-state]"));
  assert.equal(held(mainOf(q, "querySelector")), null, "a small sheet lists its cells and draws none");
});
