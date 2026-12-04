/* doc-clean R5: each copy checked independently of this module. A PDF copy passes `qpdf --check` and opens in pdf.js
 * with the same pages and text as its original; a package copy passes Info-ZIP's `unzip -t` and opens in LibreOffice
 * with the same text as its original. The text pdf-reader, office-readers and odf-reader answer is the same for the
 * copy as for the original, except the metadata R6 removes (and an image's content address, which R2 changes), and
 * none of that metadata is in the copy. A check whose tool is missing is skipped by name, never passed. */
import "../../sandbox.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { deflateSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { cleanDocument } from "../../../src/doc-clean/index.mjs";
import { extractPdfStructure } from "../../../src/pdfstructure.mjs";
import { docxEntry } from "../../../src/docx.mjs";
import { xlsxEntry } from "../../../src/formats-xlsx.mjs";
import { pptxEntry } from "../../../src/pptx.mjs";
import { odtEntry, odsEntry, odpEntry } from "../../../src/odf.mjs";
import { SECRETS, has, jpeg, pdf, incremental, objStm, makePdf, enc, docx, xlsx, pptx, odf } from "./fixtures.mjs";

/** @typedef {"plain" | "incremental" | "annotated" | "objectStream"} PdfName one of the PDFs below */
/** @typedef {"docx" | "xlsx" | "pptx" | "odt" | "ods" | "odp"} PackageName one of the packages below */
/** @typedef {typeof docxEntry | typeof xlsxEntry | typeof pptxEntry | typeof odtEntry | typeof odsEntry | typeof odpEntry} PackageEntry the reader that answers a package's text */
/** @typedef {{ original: Uint8Array, copy: Uint8Array }} Copied a document and the copy `cleanDocument` answers for it */

/** @param {string} cmd @param {string[]} args @returns {boolean} whether the program could be started */
const ran = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: "utf8" }); return !r.error; };
const NO_QPDF = ran("qpdf", ["--version"]) ? false : "qpdf is not installed";
const NO_UNZIP = ran("unzip", ["-v"]) ? false : "Info-ZIP unzip is not installed";
const NO_SOFFICE = ran("soffice", ["--version"]) ? false : "LibreOffice (soffice) is not installed";
const NO_PDFTOTEXT = ran("pdftotext", ["-v"]) ? false : "pdftotext is not installed";
/** @returns {string | null} */
function pdfjsPath() {
  for (const from of [process.env.PDFJS_DIST, new URL("../../../", import.meta.url).pathname]) {
    if (!from) continue;
    try { return createRequire(join(from, "x.js")).resolve("pdfjs-dist/legacy/build/pdf.mjs"); } catch {}
    const direct = join(from, "legacy/build/pdf.mjs");
    if (existsSync(direct)) return direct;
  }
  return null;
}
const PDFJS = pdfjsPath();
const NO_PDFJS = PDFJS ? false : "pdfjs-dist is not installed (bio-plane, or $PDFJS_DIST)";
const DIR = mkdtempSync(join(tmpdir(), "doc-clean-oracles-"));

/** @type {Map<PdfName, Uint8Array>} */
const PDFS = new Map([
  ["plain", pdf()],
  ["incremental", incremental(pdf(), jpeg({ meta: false }))],
  ["annotated", pdf({ page: "/Annots [9 0 R]", more: ["<< /Type /Annot /Subtype /Text /Rect [0 0 10 10] /T (COMMENTERSECRET) /M (D:20190304) /Contents (Check this) >>"] })],
  ["objectStream", makePdf(["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R 9 0 R] /Count 2 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F1 8 0 R >> /XObject << /Im 5 0 R >> >> /Contents 4 0 R >>",
    { dict: "<< /Filter /FlateDecode >>", data: new Uint8Array(deflateSync("BT /F1 12 Tf 20 150 Td (Page one) Tj ET q 30 0 0 30 20 20 cm /Im Do Q")) },
    { dict: "<< /Type /XObject /Subtype /Image /Width 8 /Height 8 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /DCTDecode >>", data: jpeg() },
    { dict: "<< >>", data: enc("BT /F1 12 Tf 20 150 Td (Page two) Tj ET") },
    objStm(8, ["<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F1 8 0 R >> >> /Contents 6 0 R >>"])])],
]);
/** What each PDF's pages show. */
const SHOWN = { plain: ["Hello"], incremental: ["Hello"], annotated: ["Hello"], objectStream: ["Page one", "Page two"] };

/** @type {[PackageName, [Uint8Array, PackageEntry]][]} */
const PACKAGE_LIST = [["docx", [docx(), docxEntry]], ["xlsx", [xlsx(), xlsxEntry]], ["pptx", [pptx(), pptxEntry]], ["odt", [odf("odt"), odtEntry]], ["ods", [odf("ods"), odsEntry]], ["odp", [odf("odp"), odpEntry]]];
const PACKAGES = new Map(PACKAGE_LIST);

/**
 * @template {string} K
 * @param {ReadonlyMap<K, Uint8Array | [Uint8Array, PackageEntry]>} table
 * @returns {Promise<Map<K, Copied>>} each document's copy, in the table's order
 */
async function copies(table) {
  /** @type {Map<K, Copied>} */
  const out = new Map([]);
  for (const [k, v] of table) {
    const original = Array.isArray(v) ? v[0] : v;
    const r = await cleanDocument(original);
    assert.equal(r.ok, true, `${k}: ${"detail" in r ? r.detail : undefined}`);
    assert.equal(r.clean, false);
    out.set(k, { original, copy: r.bytes });
  }
  return out;
}

test("R5 a PDF copy passes qpdf --check", { skip: NO_QPDF }, async () => {
  for (const [k, { copy }] of await copies(PDFS)) {
    const f = join(DIR, `qpdf-${k}.pdf`);
    writeFileSync(f, copy);
    const r = spawnSync("qpdf", ["--check", f], { encoding: "utf8" });
    assert.equal(r.status, 0, `${k}: ${r.stdout}${r.stderr}`);
    assert.match(r.stdout, /No syntax or stream encoding errors found/);
  }
});

test("R5 a PDF copy opens in pdf.js and shows its original's pages and text", { skip: NO_PDFJS }, async () => {
  if (PDFJS === null) throw new TypeError("the test is skipped where pdf.js is not found");
  const pdfjs = await import(pathToFileURL(PDFJS).href);
  /** @param {Uint8Array} bytes */
  const read = async (bytes) => {
    const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0, isEvalSupported: false }).promise;
    /** @type {string[]} */
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) pages.push((await (await doc.getPage(i)).getTextContent()).items.map((x) => x.str).join(""));
    const info = (await doc.getMetadata()).info;
    await doc.destroy();
    return { pages, author: info.Author ?? null, creator: info.Creator ?? null };
  };
  for (const [k, { copy }] of await copies(PDFS)) {
    const b = await read(copy);
    assert.deepEqual(b.pages, SHOWN[k], k);
    assert.deepEqual([b.author, b.creator], [null, null], `${k}: no /Info in the copy`);
  }
});

test("R5 pdf-reader answers the same text, pages and images for a PDF copy as for its original, and no metadata is in the copy", async () => {
  for (const [k, { original, copy }] of await copies(PDFS)) {
    const a = await extractPdfStructure(original), b = await extractPdfStructure(copy);
    assert.equal(b.ok, true);
    /* the comparisons below already fail where the original is refused or an image list is null (reading its pages'
     * text, or mapping its images, throws); these checks say so before the reads, and change no outcome */
    if (!a.ok) throw new TypeError(`${k}: the original is refused (${a.reason}), so its text cannot be compared`);
    if (a.images === null || b.images === null) throw new TypeError(`${k}: an image list is null, so the images cannot be compared`);
    assert.equal(b.pages, a.pages, k);
    assert.deepEqual(b.text.pages, a.text.pages, k);
    assert.equal(b.text.document, a.text.document, k);
    assert.deepEqual(b.images.map(({ rect, mime, width, height }) => ({ rect, mime, width, height })), a.images.map(({ rect, mime, width, height }) => ({ rect, mime, width, height })), k);
    assert.equal(b.text.producer.producer, null, k);
    assert.deepEqual(SECRETS.filter((s) => has(copy, s)), [], k);
  }
});

test("R5 a package copy passes Info-ZIP's unzip -t", { skip: NO_UNZIP }, async () => {
  for (const [k, { copy }] of await copies(PACKAGES)) {
    const f = join(DIR, `unzip-copy.${k}`);
    writeFileSync(f, copy);
    const r = spawnSync("unzip", ["-t", f], { encoding: "utf8" });
    assert.equal(r.status, 0, `${k}: ${r.stdout}${r.stderr}`);
    assert.match(r.stdout, /No errors detected/);
  }
});

test("R5 a package copy opens in LibreOffice and shows its original's text", { skip: NO_SOFFICE || NO_PDFTOTEXT, timeout: 600_000 }, async () => {
  /** @param {string} to @param {string} out @param {string[]} files */
  const lo = (to, out, files) => spawnSync("soffice", [`-env:UserInstallation=${pathToFileURL(join(DIR, "lo-profile")).href}`, "--headless", "--convert-to", to, "--outdir", out, ...files], { encoding: "utf8", timeout: 270_000 });
  /* LibreOffice 24 cannot load this file's hand-written .ods (with or without its comment), so the spreadsheet it
   * checks is one LibreOffice writes itself from the .xlsx fixture, metadata, comment and all. */
  const xf = join(DIR, "lo-source.xlsx");
  writeFileSync(xf, xlsx());
  lo("ods", DIR, [xf]);
  /* the .ods keeps its place in the table's order, as a spread object's key would */
  /** @type {Map<PackageName, [Uint8Array, PackageEntry]>} */
  const table = new Map([...PACKAGES, ["ods", [readFileSync(join(DIR, "lo-source.ods")), odsEntry]]]);
  const all = await copies(table);
  /** @type {string[]} */
  const files = [];
  for (const [k, { original, copy }] of all) {
    /** @type {[string, Uint8Array][]} */
    const both = [["original", original], ["copy", copy]];
    for (const [which, bytes] of both) {
      const f = join(DIR, `lo-${which}-${k}.${k}`);
      writeFileSync(f, bytes);
      files.push(f);
    }
  }
  /** @param {string} f @returns {boolean} */
  const sheet = (f) => /(^|\.)(xlsx|ods)$/.test(f);
  const out = join(DIR, "lo-out");
  /** @type {[string, string[]][]} */
  const conversions = [["pdf", files.filter((f) => !sheet(f))], ["csv", files.filter(sheet)]];
  for (const [to, group] of conversions) {
    const r = lo(to, out, group);
    assert.equal(r.status, 0, r.stderr);
  }
  /** @param {string} which @param {string} k @returns {string} */
  const shown = (which, k) => {
    const made = join(out, `lo-${which}-${k}.${sheet(k) ? "csv" : "pdf"}`);
    assert.ok(existsSync(made), `${which} ${k} converted`);
    return sheet(k) ? readFileSync(made, "utf8") : spawnSync("pdftotext", [made, "-"], { encoding: "utf8" }).stdout;
  };
  for (const k of all.keys()) {
    const a = shown("original", k), b = shown("copy", k);
    assert.ok(b.trim().length > 0, k);
    assert.equal(b, a, k);
    assert.deepEqual(SECRETS.filter((s) => b.includes(s)), [], k);
  }
});

test("R5 office-readers and odf-reader answer the same text for a package copy as for its original, with none of R6's metadata in the copy", async () => {
  /* `counts.scanned_bytes` (office-readers R40) is the XML the reader walked: a copy without R6's metadata walks less, so it is not text and is left out of the comparison (K4872). */
  for (const [k, { original, copy }] of await copies(PACKAGES)) {
    const entry = PACKAGES.get(k)?.[1];
    if (!entry) throw new TypeError(`${k}: copied from PACKAGES, so it has a reader there`);
    const a = await entry.text(original), b = await entry.text(copy);
    /* a reader's failure carries no counts or images: `in` reads them exactly as a member read would */
    /** @param {typeof a} t */
    const strip = (t) => {
      const counts = "counts" in t ? t.counts : undefined, images = "images" in t ? t.images : undefined;
      return JSON.parse(JSON.stringify({ ...t, metadata: undefined, counts: counts && { ...counts, scanned_bytes: undefined }, images: images?.map(({ mime, name }) => ({ mime, name })) }));
    };
    assert.equal(b.ok, true, k);
    /* A comment's author run (`COMMENTERSECRET:` in an xlsx comment, which office-readers R38 now reads as a comment part)
       is R6's metadata: the copy drops it, so the original is compared without it (K4872). */
    const unauthored = JSON.parse(JSON.stringify(strip(a), /** @param {string} _ @param {unknown} v */ (_, v) => typeof v === "string" ? SECRETS.reduce((t, s) => t.split(`${s}:`).join("").split(s).join(""), v) : v));
    assert.deepEqual(strip(b), unauthored, k);
    const metadata = "metadata" in b ? b.metadata : undefined;
    if (metadata) assert.deepEqual([metadata.author, metadata.lastModifiedBy, metadata.created, metadata.modified], [null, null, null, null], k);
    const s = await entry.structure(copy);
    const items = ("evidentiary" in s ? s.evidentiary : undefined)?.items ?? [];
    for (const it of items.filter((x) => x.kind === "comment" || x.kind === "tracked-change")) {
      assert.ok(!it.author, `${k}: ${it.kind} author ${it.author}`);
      assert.ok(!it.date, `${k}: ${it.kind} date ${it.date}`);
      if (it.kind === "comment") assert.ok(!it.initials, `${k}: comment initials ${it.initials}`);
    }
    if (k === "docx" || k === "odt") assert.ok(items.some((x) => x.kind === "comment" && /Check this figure/.test(x.text)), `${k}: the comment's text kept`);
    assert.deepEqual(SECRETS.filter((x) => JSON.stringify(s).includes(x) || JSON.stringify(b).includes(x)), [], k);
  }
});
