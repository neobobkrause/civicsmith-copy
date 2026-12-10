/* control-plane (fix round 9, K4842; job 43; R-SEAM, R-ONE, R-CLOCK, R-NOLOAD): THE SECOND HALF OF THE SEAM, sections 10-13 of `t51-round9-seam.test.mjs` (plan 3b): a member's own acts
   through the real plane under Miniflare, files made by the library's generators (`docgen`, `sheetgen`), counts, rows and fields, never a wall time (R-CLOCK).
     10  G134a/d  a part kind found, cited and shown: every part of a DOCX / PPTX / ODT is a unit with its kind; `op=search` returns it with the kind; the citation names it; the Document page shows it
     11  G135/G126  the states of a read come from the job row; the registrar with the real table (a kill between the put and the filing finds one job row)
     12  G131a/g  the encoding matrix through the upload and the fetch
     13  G130a-d  detection polyglots through the upload
   Requirement ids in titles: R100, R120, R123, R125, R130-R135 (control-plane); the owners' ids ride beside the cause. A test whose provider's behaviour is not yet met is RED BY NAME (its title says so
   and the record names the CHANGE asked of BOB): no assertion is weakened. */
import "../../sandbox.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";
import { PART_KIND_WORDS } from "../../../src/content/index.mjs";
import { SCREENS } from "../../../src/screens-inquiry/index.mjs";
import { OPS } from "../../../src/op-declarations/index.mjs";
import { boot } from "../interface-shell/harness.mjs";
import { generate as docGenerate } from "../../docgen.mjs";
import { makeKit } from "./r8-kit.mjs";
import { world, scanOf } from "./r9-seam-reading.mjs";
import { FAULT_SCRIPT } from "./r9-seam-documents.mjs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";
import zlib from "node:zlib";
import { makeZip } from "../../make-zip.mjs";
import { after } from "node:test";
/** @import { Kit, Auth } from "./r8-kit.mjs" */
/** @import { DocFile, DocRecipe, DocEncoding } from "../../docgen.mjs" */
/** @import { PageRequest, PlaneAnswer } from "../interface-shell/harness.mjs" */
/** @import { Request as MfRequest, Headers as MfHeaders } from "miniflare" */

/**
 * A document of a recipe, uploaded, filed under a project of its own, its reading waited for: the member's sign-in, the generated
 * file, the upload's answer, the bundle, the project, the digest, the ended reading and its units.
 * @typedef {{auth: Auth, g: DocFile, up: unknown, bundle: unknown, project: unknown, sha: unknown, reading: unknown, units: unknown[]}} FiledDoc
 */
/** A kit with a fault entry being set up (`faultKit`): `ready` once its options are set. @typedef {Kit & {ready?: Promise<void>}} FaultKit */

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
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;

const HERE = dirname(fileURLToPath(import.meta.url));
/** @param {string | Uint8Array} b */
const sha256 = (b) => createHash("sha256").update(b).digest("hex");
/** @type {unknown[]} the states a job row ends in */
const ENDED = ["finished", "final", "refused"];
const MiB = 1024 * 1024;

const enc = encodeURIComponent;
let counter = 0;
/** @returns {string} */
export const uniq = () => `${Date.now().toString(36)}${(counter++).toString(36)}`;
/** @param {unknown} v @returns {string} */
const textOf = (v) => JSON.stringify(v || {});
/** @param {{bytes: () => Promise<Uint8Array>}} g @returns {Promise<Buffer>} */
export const bytesOf = async (g) => Buffer.from(await g.bytes());

/** the member's upload through the real door
 * @param {Kit} k @param {Auth} auth @param {Uint8Array} bytes @param {{name: string, type: string, statement?: string}} how
 * @returns {Promise<{status: number, up: unknown, headers: MfHeaders}>}
 */
export async function put(k, auth, bytes, { name, type, statement = name }) {
  const res = await k.plane(`/api/?op=captureupload&statement=${enc(statement)}&name=${enc(name)}&type=${enc(type)}`, { method: "POST", headers: auth, body: bytes });
  const body = await res.json();
  return { status: res.status, up: at(body, "result") ?? body, headers: res.headers };
}
/** the capture screen's promotion of the document the upload answered, under `project` ("" for none)
 * @param {Kit} k @param {Auth} auth @param {unknown} up @param {{title: string, project?: unknown}} how
 * @returns {Promise<unknown>} the bundle's id
 */
export async function fileIt(k, auth, up, { title, project = "" }) {
  /** @type {unknown} what screens-intake's `promoteDocument` answers: `{refused}`, or `{bundleId, ...}`, read by member */
  const made = await CAPTURE_SCREEN.parts.promoteDocument(k.screenCall(auth), { doc: at(up, "document"), title, locator: at(up, "document", "locator"), project });
  assert.equal(at(made, "refused"), undefined, "promoted: " + JSON.stringify(made).slice(0, 400));
  return at(made, "bundleId");
}
/** the reading by digest, waited for until it has ended (whole, or ended with a reason)
 * @param {Kit} k @param {Auth} auth @param {unknown} sha @param {number} [ms] @returns {Promise<unknown>}
 */
export async function readEnded(k, auth, sha, ms = 240000) {
  /** @type {unknown} */
  let last = null;
  const got = await k.until(async () => {
    last = at(await k.get(auth, { op: "reading", sha256: sha }), "result");
    const c = last && at(last, "completeness");
    return last && at(last, "found") === true && at(last, "more") !== true && c && (at(c, "state") === "whole" || at(c, "failure") === "final") ? last : null;
  }, ms, 2000);
  assert.ok(got, "the reading ended: " + textOf(last && { found: at(last, "found"), more: at(last, "more"), completeness: at(last, "completeness"), job: at(last, "job") }).slice(0, 500));
  return got;
}
/** every text unit of a reading, paged by `next`
 * @param {Kit} k @param {Auth} auth @param {unknown} sha @returns {Promise<unknown[]>}
 */
export async function allUnits(k, auth, sha) {
  let r = at(await k.get(auth, { op: "reading", sha256: sha }), "result");
  const units = [...listOf(at(r, "text_units") || [])];
  for (let i = 0; i < 400 && r && at(r, "next") != null; i++) {
    r = at(await k.get(auth, { op: "reading", sha256: sha, after: String(at(r, "next")) }), "result");
    units.push(...listOf(at(r, "text_units") || []));
  }
  return units;
}
/** `op=search` for a passage by one word (the generators' unit ids are distinct words)
 * @param {Kit} k @param {Auth} auth @param {string} word @returns {Promise<unknown>}
 */
export const passageHits = async (k, auth, word) => at(at(await k.get(auth, { op: "search", q: `passage:"${word}"` }), "result") || {}, "hits") || [];
/** the member's find-in-this-document
 * @param {Kit} k @param {Auth} auth @param {unknown} sha @param {string} term @returns {Promise<unknown>}
 */
export const findIn = async (k, auth, sha, term) => { const f = (await k.post(auth, "findin", { scope: { capture: sha }, kinds: ["term"], term })).body; return at(at(at((f && at(f, "result")) || f || {}, "kinds") || [], "0") || {}, "items") || []; };

/* the closed list of a part's kind (reading-pipeline R47) by the generator's part name */
/** @type {Readonly<{[part: string]: string}>} */
export const KIND_OF = Object.freeze({ body: "body", footnote: "footnote", endnote: "endnote", header: "header", footer: "footer", comment: "comment", deleted: "tracked_deletion", textbox: "text_box",
  notes: "speaker_note", master: "master_text", hidden: "body" });

/* the §12 tests over a path, each named in full below */
/** @param {Kit} k @param {(h: string) => Promise<Auth>} owner @param {(kk: Kit, auth: Auth, g: DocFile, how: {name: string, type: string, path: string, project: unknown}) => Promise<{reading: unknown, units: unknown[]}>} decodeOnce
 *  @param {(g: DocFile, units: unknown[], reading: unknown) => string[]} judgeDecode @param {readonly DocEncoding[]} encodings @param {string} path */
const encodingMatrix = (k, owner, decodeOnce, judgeDecode, encodings, path) => async () => {
  const auth = await owner(`r9p-enc-${path}`);
  const project = await k.projectOf(auth, `R9 §12 ${path} ${uniq()}`);
  /** @type {string[]} */
  const wrong = [];
  let seed = path === "upload" ? 9300 : 9400;
  for (const encoding of encodings) for (const declared of [true, false]) {
    if (encoding === "bad-byte" && !declared) continue;   /* its own test below */
    const g = docGenerate({ kind: "text", seed: seed++, size: { units: 60 }, encoding, charset: declared ? "header" : "none" });
    const name = `enc-${encoding}-${declared ? "d" : "u"}-${path}.txt`;
    const got = await decodeOnce(k, auth, g, { name, type: declared ? g.type : "text/plain", path, project });
    for (const w of judgeDecode(g, got.units, got.reading)) wrong.push(`${encoding} ${declared ? "declared" : "undeclared"}: ${w}`);
  }
  assert.deepEqual(wrong, []);
};
/** @param {Kit} k @param {(h: string) => Promise<Auth>} owner @param {(kk: Kit, auth: Auth, g: DocFile, how: {name: string, type: string, path: string, project: unknown}) => Promise<{reading: unknown, units: unknown[]}>} decodeOnce
 *  @param {(g: DocFile, units: unknown[], reading: unknown) => string[]} judgeDecode @param {string} path */
const badByteText = (k, owner, decodeOnce, judgeDecode, path) => async () => {
  const auth = await owner(`r9p-bb-${path}`);
  const project = await k.projectOf(auth, `R9 §12 bb ${path} ${uniq()}`);
  const g = docGenerate({ kind: "text", seed: path === "upload" ? 9501 : 9601, size: { units: 60 }, encoding: "bad-byte", charset: "none" });
  const got = await decodeOnce(k, auth, g, { name: `bb-${path}.txt`, type: "text/plain", path, project });
  assert.deepEqual(judgeDecode(g, got.units, got.reading), []);
};

/** @param {Kit} kit @param {unknown} counting @returns {void} */
export function sections(kit, counting) {
  void counting;
  const k = kit;
  /** @param {string} h */
  const owner = (h) => k.ownerOf(h).then((o) => o.auth);
  /** @param {Kit} kk */
  const owner0 = (kk) => kk.ownerOf("r9p-bea").then((o) => o.auth);

  /* one document of `recipe`, uploaded, filed under a project of its own, its reading waited for */
  /** @param {string} handle @param {DocRecipe} recipe @param {string} name @returns {Promise<FiledDoc>} */
  async function filedDoc(handle, recipe, name) {
    const auth = await owner(handle);
    const g = docGenerate(recipe);
    const project = await k.projectOf(auth, `R9 §10 ${recipe.kind} ${uniq()}`);
    const { up } = await put(k, auth, await bytesOf(g), { name, type: g.type });
    assert.equal(at(up, "ok"), true, JSON.stringify(up).slice(0, 400));
    const bundle = await fileIt(k, auth, up, { title: name, project });
    const reading = await readEnded(k, auth, at(up, "capture", "sha256"));
    return { auth, g, up, bundle, project, sha: at(up, "capture", "sha256"), reading, units: await allUnits(k, auth, at(up, "capture", "sha256")) };
  }

  /* ======================================== §10 · G134a, G134d · a part kind found, cited and shown ======================================== */

  /* each truth unit of a generated document: its words are a unit of the reading with the kind the part names, and `op=search` returns the passage with that kind */
  /** @param {FiledDoc} d @returns {Promise<string[]>} */
  async function partsFoundWithTheirKinds(d) {
    /** @type {string[]} */
    const wrong = [];
    for (const u of d.g.truth.all()) {
      const want = KIND_OF[u.part];
      const unit = d.units.find((x) => String(at(x, "text")).includes(u.id) && at(x, "kind") === want);
      if (!unit) wrong.push(`${u.part}: no unit of kind ${want} holds ${u.id} (kinds with it: ${d.units.filter((x) => String(at(x, "text")).includes(u.id)).map((x) => at(x, "kind"))})`);
      const found = await k.until(async () => { const h = await passageHits(k, d.auth, u.id); return listOf(h).length ? h : null; }, 90000, 2000);
      if (!found) { wrong.push(`${u.part}: op=search finds nothing for ${u.id}`); continue; }
      const hit = listOf(found).find((h) => at(h, "bundle_id") === d.bundle) || listOf(found)[0];
      if (at(hit, "kind") !== want) wrong.push(`${u.part}: the hit says kind ${at(hit, "kind")}, wanted ${want}`);
    }
    return wrong;
  }

  test("R9 seam §10 (G134a, G134d, DOCS O4; R123 R135 R100): a DOCX with a footnote, endnote, header, footer, comment, tracked deletion and text box: every part is a unit with its kind, found by `op=search` with that kind, and the reading is whole", { timeout: 900000 }, async () => {
    const d = await filedDoc("r9p-ann", { kind: "docx", seed: 9134, size: { units: 4 }, parts: ["footnote", "endnote", "header", "footer", "comment", "deleted", "textbox"] }, "parts.docx");
    assert.equal(at(d.reading, "completeness", "state"), "whole", textOf(at(d.reading, "completeness")));
    assert.deepEqual(await partsFoundWithTheirKinds(d), []);
  });

  test("R9 seam §10 (G134a, G134d, DOCS P3; R123 R135): a PPTX with speaker notes, master text and a hidden slide: the notes are `speaker_note`, the master `master_text`, the hidden slide is read", { timeout: 900000 }, async () => {
    const d = await filedDoc("r9p-ann", { kind: "pptx", seed: 9135, size: { units: 3 }, parts: ["notes", "master", "hidden"] }, "parts.pptx");
    assert.deepEqual(await partsFoundWithTheirKinds(d), []);
  });

  test("R9 seam §10 (G134a, G134d, DOCS D1; R123 R135): an ODT with a footnote, a header and a comment: each is a unit of its own kind, and the footnote's words are not fused onto its paragraph", { timeout: 900000 }, async () => {
    const d = await filedDoc("r9p-ann", { kind: "odt", seed: 9136, size: { units: 4 }, parts: ["footnote", "header", "comment"] }, "parts.odt");
    assert.deepEqual(await partsFoundWithTheirKinds(d), []);
    const foot = must(d.g.truth.unit(5), "id").id;
    const fused = d.units.filter((u) => at(u, "kind") === "body" && String(at(u, "text")).includes(foot));
    assert.deepEqual(fused.map((u) => String(at(u, "text")).slice(0, 60)), [], "no body unit holds the footnote's words");
  });

  test("R9 seam §10 (G134d, DOCS O4; R123 R135) (red until the leg check accepts a `doc-part` extent: citing a footnote is refused `BASIS_REFUSED` `CONTENT_EXTENT_UNREADABLE` today, \"extent kind 'doc-part' is not one of ...\"): the footnote found is cited in a question, and the content row's reference names the kind", { timeout: 900000 }, async () => {
    const d = await filedDoc("r9p-ann", { kind: "docx", seed: 9137, size: { units: 3 }, parts: ["footnote"] }, "cited.docx");
    const cs = k.screenCall(d.auth);
    const question = await k.questionOf(d.auth, d.project, "Which figure does the footnote give?");
    const foot = must(d.g.truth.unit(4), "id").id;
    const item = at(await findIn(k, d.auth, d.sha, foot), "0");
    assert.ok(item, "the footnote is found in its document");
    const cited = await cs.call("cite", { body: { project: question, role: "supports", found: item } });
    const result = k.R(cited);
    assert.notEqual(at(result, "ok"), false, "the citation of a footnote is accepted: " + textOf(result).slice(0, 500));
    const again = at(await findIn(k, d.auth, d.sha, foot), "0");
    assert.ok(again && at(again, "content_id"), "the cited footnote has a content row: " + textOf(again).slice(0, 300));
    const row = k.R(await k.get(d.auth, { op: "content", id: at(again, "content_id") }));
    assert.ok(textOf(row).includes(PART_KIND_WORDS.footnote), "the citation's reference names the kind: " + textOf(row).slice(0, 500));
  });

  test("R9 seam §10 (G134d, DOCS O4; R123 R135): the Document page shows the kind beside a footnote's words, and the body's beside the body's, from the plane's own reading", { timeout: 900000 }, async () => {
    const d = await filedDoc("r9p-ann", { kind: "docx", seed: 9138, size: { units: 3 }, parts: ["footnote"] }, "page.docx");
    /** an op of the page's plane, answered by the real door @param {string} op @returns {[string, (req: PageRequest) => Promise<PlaneAnswer>]} */
    const answering = (op) => [op, async (req) => {
      /* the page's query, then the op, and her sign-in's headers, then the JSON body's type, as `{ ...req.query, op }` and `{ ...d.auth, "content-type": "application/json" }` write them */
      const query = { ...req.query };
      query.op = op;
      const headers = { ...d.auth };
      headers["content-type"] = "application/json";
      const body = at(req, "body");   /* the page's body, of no kind interface-shell states: read as it is */
      const r = await (body === undefined
        ? k.plane(`/api/?${new URLSearchParams(query)}`, { method: "GET", headers })
        : k.plane(`/api/?${new URLSearchParams(query)}`, { method: "POST", headers, body: JSON.stringify(body) }));
      return { status: r.status, json: await r.json().catch(() => null) };
    }];
    const plane = Object.fromEntries(Object.keys(OPS).map(answering));
    const p = await boot({ screens: unstated(SCREENS), plane, path: "/app/document/" + d.bundle });   /* the screens' contract, left unstated until interface-shell states it */
    const main = () => p.doc.getElementById("cs-main");
    /** @param {() => boolean} done @param {number} [ms] */
    const until = async (done, ms = 90000) => { const end = Date.now() + ms; for (;;) { await p.settle(20); if (done()) return true; if (Date.now() > end) return false; await k.later(100); } };
    assert.ok(await until(() => !!main().querySelector("[data-text-state]")), "the Document page is drawn");
    const drawn = new Set(main().querySelectorAll("[data-part-kind]").map((t) => t.getAttribute("data-part-kind")));
    assert.ok(drawn.has("footnote") && drawn.has("body"), `the page shows the kinds: ${[...drawn]}`);
    const foot = must(d.g.truth.unit(4), "id").id;
    const quote = main().querySelectorAll("blockquote").find((b) => String(b.textContent).includes(foot));
    assert.ok(quote, "the footnote's words are drawn");
    assert.equal(quote.querySelector("[data-part-kind]").getAttribute("data-part-kind"), "footnote", "with its kind beside them");
  });

  /* ======================================== §11 · G135a-f, G126 · the states of a read; the registrar with the real table ======================================== */

  /** @type {FaultKit[]} */
  const faultKits = [];
  after(() => { for (const f of faultKits) { try { f.mf.dispose(); } catch { /* gone */ } } });
  /* a kit whose R2 `put` of a named digest fails `times` times (the platform's seam; the plane under it is the real one) */
  /** @param {string} tag @param {unknown} cfg @returns {FaultKit} */
  function faultKit(tag, cfg) {
    /** @type {FaultKit} */
    let f;
    f = makeKit({ tag, bindings: { DAEMON_TOKEN: `dmn-${tag}-0123456789abcdef` }, serviceBindings: { SELF: /** @param {MfRequest<{}>} req */ (req) => f.mf.dispatchFetch(req) } });
    f.ready = f.mf.setOptions({ ...f.OPTIONS, script: FAULT_SCRIPT(cfg), scriptPath: join(HERE, "r9-fault-entry.worker.mjs") });
    faultKits.push(f);
    return f;
  }
  /** @param {Kit} kk @param {string} sha @returns {Promise<unknown[]>} */
  const readingRows = async (kk, sha) => listOf(at(kk.R(await kk.get(await kk.founder(), { op: "owedwork", sha })), "owed") || []).filter((r) => at(r, "kind") === "reading");
  /* a text of about 4 MB: the smallest size the door defers to the job table (the plane's head-of-line case) */
  /** @param {string} tag */
  const bigText = (tag) => {
    /** @param {number} i */
    const line = (i) => `line ${String(i).padStart(6, "0")} ${tag} ` + "council-minutes ".repeat(5).padEnd(80, ".") + "\n";
    /** @type {string[]} */
    const out = [];
    for (let i = 0; i < 40000; i++) out.push(line(i)); out.push("ENDMARKER" + tag); return Buffer.from(out.join(""));
  };

  test("R9 seam §11 (G126, G126c; R130 R123): the real job table: an upload whose first put fails registers no row (the row commits or rolls back with the filing), the retry registers exactly one `reading` row keyed by the whole digest, and the same bytes again leave one", { timeout: 900000 }, async () => {
    const bytes = bigText(uniq()), sha = sha256(bytes);
    const f = faultKit(`r9p11a`, { putFail: [{ sha, times: 1 }] });
    await f.ready;
    const auth = await owner0(f);
    const first = await put(f, auth, bytes, { name: "minutes.txt", type: "text/plain" });
    assert.notEqual(at(first.up, "reading_pending"), true, "a filing that failed promises no reading: " + textOf({ ...rec(first.up), document: undefined }).slice(0, 300));
    assert.deepEqual((await readingRows(f, sha)).map((r) => at(r, "job_state")), [], "no row for a capture the filing did not keep");
    const second = await put(f, auth, bytes, { name: "minutes.txt", type: "text/plain" });
    assert.equal(at(second.up, "ok"), true, textOf(second.up).slice(0, 300));
    assert.equal(at(second.up, "reading_pending"), true, "deferred to the job table");
    const rows = await readingRows(f, sha);
    assert.deepEqual(rows.map((r) => [at(r, "sha"), at(r, "job_state")]), [[sha, "queued"]], "exactly one row, keyed by the whole digest, queued");
    const third = await put(f, auth, bytes, { name: "minutes.txt", type: "text/plain" });
    assert.equal(at(third.up, "existed"), true, "the same bytes again are held already");
    assert.equal((await readingRows(f, sha)).length, 1, "and still one row");
  });

  test("R9 seam §11 (G135f, G126; R135 R130 R133) (red until the finished row carries the finishing pass's counters: it states written 0 and failed 1 `NO_HOME` for a read that wrote every unit): a scan read to its end: `op=reading`'s job state is finished, nothing owed, and its counters are the reading's own", { timeout: 900000 }, async () => {
    const w = world({ tag: "r9p11b" });
    const ann = await w.person("r9p-ann");
    const bytes = Buffer.from(scanOf(8, uniq())), sha = w.sha(bytes);
    const up = await w.upload(ann, bytes, { name: "scan.pdf", type: "application/pdf" });
    await w.file(ann, up, "scan");
    /** @type {unknown} */
    let r = null;
    const ended = await w.until(async () => { await w.tick(1); r = await w.reading(ann, sha); return r && at(r, "job") && ENDED.includes(at(r, "job", "state")) && at(r, "completeness") && at(r, "completeness", "state") === "whole" ? r : null; }, 240000, 500);
    assert.ok(ended, "the read ended: " + textOf({ completeness: r && at(r, "completeness"), job: r && at(r, "job") }).slice(0, 500));
    assert.equal(at(r, "job", "owed"), 0, "nothing is owed");
    assert.deepEqual([at(r, "job", "written"), at(r, "job", "failed")], [at(r, "completeness", "counters", "written"), 0], `the row's counters are the reading's: ${textOf(at(r, "job"))} against ${textOf(at(r, "completeness", "counters"))}`);
    /** @type {unknown[]} the kinds of row a read leaves open */
    const readKinds = ["reading", "ocr"];
    assert.deepEqual(listOf(at(await w.owed(sha), "rows")).filter((x) => readKinds.includes(at(x, "kind"))), [], "no row is left open");
  });

  test("R9 seam §11 (G135a, G135e, DOCS R1/R2/R3; R135 R100 R123) an RTF, an email and a legacy Word file the member filed are each stated by their kind, final, and the job row ends (the first pass leaves it `queued` with `failed` 1 `NO_HOME`; the test waits for the alarm's pass)", { timeout: 900000 }, async () => {
    const auth = await owner0(k);
    /** @type {[string, string, string, Buffer][]} */
    const cases = [["rtf", "a.rtf", "text/rtf", Buffer.from("{\\rtf1\\ansi A line of RTF " + uniq() + "}")],
      ["email", "a.eml", "message/rfc822", Buffer.from("From: a@b.c\r\nSubject: " + uniq() + "\r\n\r\nbody\r\n")],
      ["legacy_word", "a.doc", "application/msword", Buffer.concat([Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]), Buffer.from(uniq().repeat(60))])]];
    /** @type {string[]} */
    const bad = [];
    for (const [kind, name, type, body] of cases) {
      const { up } = await put(k, auth, body, { name, type });
      await fileIt(k, auth, up, { title: name });
      const sha = at(up, "capture", "sha256");
      const r = await k.until(async () => { const x = at(await k.get(auth, { op: "reading", sha256: sha }), "result"); return x && at(x, "found") && at(x, "job") && at(x, "job", "state") !== "queued" && at(x, "job", "state") !== null ? x : (x && at(x, "found") && at(x, "job") && at(x, "job", "state") === null ? x : null); }, 120000, 2000);
      const reading = (r && at(r, "reading")) || at(up, "document", "reading") || {};
      if (!(at(reading, "failure") === "final" && at(reading, "reason") === "UNSUPPORTED_FORMAT" && at(reading, "kind") === kind)) bad.push(`${kind}: not stated by its kind: ${textOf({ f: at(reading, "failure"), r: at(reading, "reason"), k: at(reading, "kind") })}`);
      if (!r || !(at(r, "job", "state") === null || ENDED.includes(at(r, "job", "state")))) bad.push(`${kind}: the job row did not end: ${textOf(r && at(r, "job"))}`);
    }
    assert.deepEqual(bad, []);
  });

  /* ======================================== §12 · G131a, G131g · the encoding matrix, upload and fetch ======================================== */

  /** @type {DocEncoding[]} */
  const ENCODINGS = ["latin-1", "windows-1252", "utf-16le-bom", "utf-16be-bom", "utf-8-bom", "bad-byte"];
  /* a decode is judged by its units: every truth unit checked (the first, a middle and the last) is in a unit's text, and no unit holds U+FFFD or NUL unless the reading says it is not whole */
  /** @param {DocFile} g @param {unknown[]} units @param {unknown} reading @returns {string[]} */
  function judgeDecode(g, units, reading) {
    /** @type {string[]} */
    const bad = [];
    const truth = g.truth, n = truth.units, spot = [1, Math.ceil(n / 2), n];
    const stated = at(reading, "reading") && at(reading, "reading", "reason") === "ENCODING_UNSUPPORTED";
    const whole = at(reading, "completeness") && at(reading, "completeness", "state") === "whole";
    if (stated) return bad;   /* ENCODING_UNSUPPORTED {name} is an allowed answer: the truth was named, never guessed */
    const torn = units.filter((u) => /[�\u0000]/.test(String(at(u, "text"))));
    const counted = (at(reading, "reading") && at(reading, "reading", "encoding_replaced")) || 0;   /* the tolerance: a replacement is allowed when the reading counts it (G131g) */
    /* `Number(counted)` is what `<` makes of it */
    if (torn.length && whole && Number(counted) < torn.length) bad.push(`U+FFFD or NUL in ${torn.length} unit(s) of a whole reading that counts ${counted} replaced`);
    const damaged = truth.badByte ? truth.badByte.n : null;
    for (const i of spot) if (i !== damaged && !units.some((u) => String(at(u, "text")).includes(must(truth.unit(i), "text").text))) bad.push(`unit ${i} (${must(truth.unit(i), "text").text}) is not in the reading`);
    return bad;
  }
  /** @param {Kit} kk @param {Auth} auth @param {DocFile} g @param {{name: string, type: string, path: string, project: unknown}} how @returns {Promise<{reading: unknown, units: unknown[]}>} */
  async function decodeOnce(kk, auth, g, { name, type, path, project }) {
    const bytes = await bytesOf(g);
    /** @type {unknown} */
    let up;
    if (path === "upload") up = (await put(kk, auth, bytes, { name, type })).up;
    else {
      kk.serve(name, bytes, { type });
      const got = await kk.acquire(auth, { locator: `https://www.example.gov/files/${name}`, project });
      up = { document: at(at(got.body, "result") || got.body, "document"), capture: { sha256: sha256(bytes) } };
    }
    assert.ok(at(up, "document"), `${path}: a document is answered`);
    await fileIt(kk, auth, up, { title: name, project });
    const sha = sha256(bytes);
    const reading = await readEnded(kk, auth, sha);
    return { reading, units: await allUnits(kk, auth, sha) };
  }
  test("R9 seam §12 (G131g, DOCS T7, upload; R100 R123 R135): each encoding of a text, declared in the type or not: the text equals the truth, or the reading says `ENCODING_UNSUPPORTED`; never U+FFFD or NUL in a whole reading", { timeout: 1200000 },
    encodingMatrix(k, owner, decodeOnce, judgeDecode, ENCODINGS, "upload"));
  test("R9 seam §12 (G131g, DOCS T7, fetch; R100 R123 R135): each encoding of a text, declared in the type or not: the text equals the truth, or the reading says `ENCODING_UNSUPPORTED`; never U+FFFD or NUL in a whole reading", { timeout: 1200000 },
    encodingMatrix(k, owner, decodeOnce, judgeDecode, ENCODINGS, "fetch"));

  test("R9 seam §12 (G131a, SHEET C27/J-17; R100 R123 R135): a UTF-8 CSV with a curly quote, accented letters, CJK and an emoji in every row, past the block cut, is read without a lost character: the first, a middle and the last row hold their characters and no unit holds U+FFFD", { timeout: 900000 }, async () => {
    const auth = await owner("r9p-csv");
    const tag = uniq();
    const rows = Array.from({ length: 6000 }, (_, i) => `${i + 1},Crédit É Ñ ’ 漢字 😀 ${tag}r${i + 1},note ${i + 1}`);
    const bytes = Buffer.from(["id,name,note", ...rows].join("\n") + "\n", "utf8");
    assert.ok(bytes.length > 128 * 1024, `past the block cut (${bytes.length} B)`);
    const { up } = await put(k, auth, bytes, { name: `c27-${tag}.csv`, type: "text/csv" });
    await fileIt(k, auth, up, { title: "c27" });
    await readEnded(k, auth, at(up, "capture", "sha256"));
    const text = (await allUnits(k, auth, at(up, "capture", "sha256"))).map((u) => String(at(u, "text"))).join("\n");
    const lost = [1, 3000, 6000].filter((i) => !text.includes(`Crédit É Ñ ’ 漢字 😀 ${tag}r${i}`));
    assert.deepEqual(lost, [], "rows whose characters were lost");
    assert.ok(!/[�\u0000]/.test(text), "no replacement character or NUL in any unit");
  });

  test("R9 seam §12 (G131g, DOCS T7, upload) (red until the detection decodes an undeclared UTF-8 text with one invalid byte as UTF-8 with the replacement counted, or names it: it is decoded wholly as windows-1252, `encoding_assumed`, `œuvre` read as mojibake): the text with a bad byte and no declared charset equals the truth or is named `ENCODING_UNSUPPORTED`", { timeout: 900000 },
    badByteText(k, owner, decodeOnce, judgeDecode, "upload"));
  test("R9 seam §12 (G131g, DOCS T7, fetch) (red until the detection decodes an undeclared UTF-8 text with one invalid byte as UTF-8 with the replacement counted, or names it: it is decoded wholly as windows-1252, `encoding_assumed`, `œuvre` read as mojibake): the text with a bad byte and no declared charset equals the truth or is named `ENCODING_UNSUPPORTED`", { timeout: 900000 },
    badByteText(k, owner, decodeOnce, judgeDecode, "fetch"));

  /* ======================================== §13 · G130a-d · detection polyglots through the upload ======================================== */

  /* `Buffer.from` of a text and of bytes, as it was called on each */
  /** @param {...(string | Uint8Array | readonly number[])} a */
  const cat = (...a) => Buffer.concat(a.map((x) => (typeof x === "string" ? Buffer.from(x) : Buffer.from(x))));
  /** @param {number} n */
  const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
  /** @param {string} t @param {Uint8Array} d */
  const chunk = (t, d) => cat(u32(d.length), Buffer.from(t), d, u32(zlib.crc32(cat(Buffer.from(t), d))));
  /* a 1 x 1 PNG, with a tEXt chunk holding `text` when given; a JPEG shell (SOI, a COM segment holding `text`, EOI) -- // MOVE: imggen makes neither a polyglot nor a JPEG */
  /** @param {string} text */
  const pngWith = (text) => cat([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], chunk("IHDR", cat(u32(1), u32(1), [8, 0, 0, 0, 0])), text ? chunk("tEXt", Buffer.from("Comment\0" + text)) : "", chunk("IDAT", zlib.deflateSync(Buffer.from([0, 200]))), chunk("IEND", Buffer.alloc(0)));
  /** @param {string} text */
  const jpegWith = (text) => cat([0xFF, 0xD8, 0xFF, 0xFE, 0, text.length + 2], Buffer.from(text), [0xFF, 0xD9]);
  /** @param {unknown} up */
  const formatOf = (up) => (at(up, "document") && at(up, "document", "profile") && at(up, "document", "profile", "format") && at(up, "document", "profile", "format", "format")) || null;
  /** @param {unknown} up */
  const shapeOf = (up) => { const r = at(up, "document", "reading") || {}; return { failure: at(r, "failure") ?? null, reason: at(r, "reason") ?? null, container: at(r, "text_container") ?? null, tier: at(r, "text_tier") ?? null }; };

  test("R9 seam §13 (G130a, SCAN A12; R100 R123): a JPEG with `%PDF-1.4` in a COM segment, a JPEG with `<html` in one, and a PNG with `%PDF-` in a tEXt chunk are profiled and read as the image each is, exactly as the same image with nothing in the comment is", { timeout: 900000 }, async () => {
    const auth = await owner("r9p-poly");
    const t = uniq();
    /** @type {[string, string, (x: string) => Buffer, string][]} */
    const cases = [["jpg", "image/jpeg", (x) => jpegWith(x), `%PDF-1.4 ${t}`], ["jpg", "image/jpeg", (x) => jpegWith(x), `<html><body>${t}`], ["png", "image/png", (x) => pngWith(x), `%PDF-1.4 ${t}`]];
    /** @type {string[]} */
    const bad = [];
    for (const [ext, type, make, hostile] of cases) {
      const control = (await put(k, auth, make(`plain ${t} ${hostile.length}`), { name: `plain.${ext}`, type })).up;
      const poly = (await put(k, auth, make(hostile), { name: `poly.${ext}`, type })).up;
      if (formatOf(poly) !== formatOf(control)) bad.push(`${ext} with ${hostile.slice(0, 8)}: profiled ${formatOf(poly)}, the plain image ${formatOf(control)}`);
      if (JSON.stringify(shapeOf(poly)) !== JSON.stringify(shapeOf(control))) bad.push(`${ext} with ${hostile.slice(0, 8)}: read as ${JSON.stringify(shapeOf(poly))}, the plain image ${JSON.stringify(shapeOf(control))}`);
    }
    assert.deepEqual(bad, []);
  });

  test("R9 seam §13 (G130b, SHEET C23/C24/C32/C33; R100 R123 R135) (red until csv-reader's `isDelimitedText` is the one decision: the C01 bytes declared `application/vnd.ms-excel` or `application/octet-stream` end `final`, not read, and a `.tsv` declared `text/plain` is read as prose): delimited text declared by any of the types the plane accepts is read as a sheet with cells", { timeout: 900000 }, async () => {
    const auth = await owner("r9p-types");
    const t = uniq();
    /** @param {number} n */
    const csv = (n) => Buffer.from(["h1,h2,h3", ...Array.from({ length: 50 }, (_, i) => `x${n}${t}${i},y${i},z${i}`)].join("\n") + "\n");
    /** @param {number} n */
    const tsv = (n) => Buffer.from(Array.from({ length: 50 }, (_, i) => `a${n}${t}${i}\tb${i}\tc${i}`).join("\n") + "\n");
    /** @type {[string, string, Buffer, string][]} */
    const cases = [["csv", "text/csv", csv(0), "c.csv"], ["csv", "application/vnd.ms-excel", csv(1), "c.csv"], ["csv", "application/octet-stream", csv(2), "c.csv"],
      ["tsv", "text/tab-separated-values", tsv(3), "t.tsv"], ["tsv", "text/plain", tsv(4), "t.tsv"]];
    /** @type {string[]} */
    const bad = [];
    for (const [kind, type, bytes, name] of cases) {
      const { up } = await put(k, auth, bytes, { name, type });
      await fileIt(k, auth, up, { title: `${name} ${type}` });
      const r = await k.until(async () => { const x = at(await k.get(auth, { op: "reading", sha256: at(up, "capture", "sha256") }), "result"); return x && at(x, "found") && at(x, "completeness") ? x : null; }, 90000, 1500);
      const first = r && at(r, "text_units") && at(r, "text_units", "0");
      if (!(first && at(first, "extent") && at(first, "extent", "kind") === "sheet-range")) bad.push(`${kind} declared ${type}: not read as a sheet (${r ? JSON.stringify({ comp: at(r, "completeness", "state"), failure: at(r, "completeness", "failure") ?? null, extent: first && at(first, "extent") }) : "no reading"})`);
    }
    assert.deepEqual(bad, []);
  });

  test("R9 seam §13 (G130c, DOCS O9; R100 R123): a DOCX of 8 MiB - 1, 8 MiB and 8 MiB + 1 bytes is stored with `profile.format` docx, never undetermined", { timeout: 1200000 }, async () => {
    const auth = await owner("r9p-big");
    /** @type {string[]} */
    const bad = [];
    for (const [i, bytes] of [8 * MiB - 1, 8 * MiB, 8 * MiB + 1].entries()) {
      const g = docGenerate({ kind: "docx", seed: 9700 + i, size: { units: 6, bytes } });
      const body = await bytesOf(g);
      if (Math.abs(body.length - bytes) > 4096) { bad.push(`the generator made ${body.length} B for ${bytes}`); continue; }
      const { up } = await put(k, auth, body, { name: `big${i}.docx`, type: g.type });
      if (at(up, "ok") !== true) { bad.push(`${bytes}: ${textOf(up).slice(0, 200)}`); continue; }
      if (formatOf(up) !== "docx") bad.push(`${body.length} B: profile.format is ${formatOf(up)}, not docx`);
    }
    assert.deepEqual(bad, []);
  });

  test("R9 seam §13 (G130d, DOCS O11; R100 R123): a macro-enabled DOCX with `%PDF-1.7` in its first KiB is profiled as the Word package it is, not a PDF, and is read: its paragraph is found", { timeout: 900000 }, async () => {
    const auth = await owner("r9p-docm");
    const t = uniq();
    /** @param {string} x */
    const te = (x) => Buffer.from(x);
    /** @param {string} lead */
    const docm = (lead) => makeZip([{ name: "[Content_Types].xml", method: 0, data: te(`${lead}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.ms-word.document.macroEnabled.main+xml"/></Types>`) },
      { name: "_rels/.rels", data: te('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>') },
      { name: "word/document.xml", data: te(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>polyglot paragraph ${t}</w:t></w:r></w:p></w:body></w:document>`) },
      { name: "word/vbaProject.bin", data: Buffer.alloc(300, 1) }]);
    const type = "application/vnd.ms-word.document.macroEnabled.12";
    const control = (await put(k, auth, docm(`<!-- ${t} plain -->`), { name: "plain.docm", type })).up;
    const { up } = await put(k, auth, docm(`%PDF-1.7 <!-- ${t} -->`), { name: "poly.docm", type });
    assert.equal(formatOf(up), formatOf(control), `profiled ${formatOf(up)}, the plain package ${formatOf(control)}`);
    await fileIt(k, auth, up, { title: "poly" });
    const r = await readEnded(k, auth, at(up, "capture", "sha256"));
    assert.ok((await allUnits(k, auth, at(up, "capture", "sha256"))).some((u) => String(at(u, "text")).includes(`polyglot paragraph ${t}`)), "the paragraph is found: " + textOf(at(r, "completeness")).slice(0, 200));
  });
}
