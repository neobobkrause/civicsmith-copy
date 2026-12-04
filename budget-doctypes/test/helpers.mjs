/* Test support: the two views, the supplied texts and the contexts a content
 * type is handed. The views are `jurisdictions.combine` of the first profile
 * and of the test profile, with nothing added: every title, heading, header
 * word and code form a test reads is the profile's own (K1513, K1526). */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { combine } from "../../jurisdictions/index.mjs";
import { flattenText, makeLocator } from "../../docprofile/registry.mjs";
import { csvEntry } from "../../bio-plane/src/csv-reader/index.mjs";
/** @import { ReaderView } from "../../docprofile/registry.mjs" */
/** @import { BudgetCtx, BudgetSupplied, BudgetMarker, BudgetImage, OcrPage, BudgetSheet } from "../types.mjs" */
/** @import { CsvTextRead } from "../../bio-plane/src/csv-reader/index.mjs" */

/** The measured PDF fixtures, by key.
 *  @typedef {"a14" | "a19" | "a24" | "bb23"} PdfKey */
/** The CSV fixtures, by file name.
 *  @typedef {"fy2013-15-adopted.csv" | "fy2019-21-adopted.csv" | "m-m1-figures.csv"} CsvName */
/** One page of a measured PDF fixture: its 0-based index, its text layer and its markers.
 *  @typedef {Object} FixturePage
 *  @property {number} page
 *  @property {string} text
 *  @property {BudgetMarker[]} [undetermined] */
/** A measured PDF fixture (`fixtures/README.md`): its pages, its images and, for one, a tier-1 reading.
 *  @typedef {Object} PdfFixture
 *  @property {string} key
 *  @property {FixturePage[]} pages
 *  @property {BudgetImage[]} [images]
 *  @property {{producer: string, pages: FixturePage[]}} [tier1] */
/** A PDF fixture as the supplied text (I2), with the document's text; a test may add OCR transcriptions.
 *  @typedef {Object} PdfSupplied
 *  @property {string} container
 *  @property {FixturePage[]} pages
 *  @property {BudgetMarker[]} undetermined
 *  @property {BudgetImage[]} images
 *  @property {string} document
 *  @property {Array<OcrPage | null>} [ocr]
 *  @property {Array<BudgetSheet | null>} [sheets] */
/** A CSV as the sheet reader gives it: `csv-reader`'s reading, which carries no pages and no OCR.
 *  @typedef {CsvTextRead & {pages?: undefined, ocr?: undefined}} CsvSupplied */

const here = dirname(fileURLToPath(import.meta.url));
/** The path of a fixture of this module's.
 *  @param {string} name
 *  @returns {string} */
export const fixture = (name) => join(here, "fixtures", name);

/** The text of a CSV fixture of this module's.
 *  @param {CsvName} name
 *  @returns {string} */
export function csvFixture(name) {
  switch (name) {
    case "fy2013-15-adopted.csv": return readFileSync(new URL("./fixtures/fy2013-15-adopted.csv", import.meta.url), "utf8");
    case "fy2019-21-adopted.csv": return readFileSync(new URL("./fixtures/fy2019-21-adopted.csv", import.meta.url), "utf8");
    case "m-m1-figures.csv": return readFileSync(new URL("./fixtures/m-m1-figures.csv", import.meta.url), "utf8");
  }
}

/** A measured PDF fixture of this module's, decoded.
 *  @param {PdfKey} key
 *  @returns {PdfFixture} */
function pdfFile(key) {
  switch (key) {
    case "a14": return /** @type {PdfFixture} */ (JSON.parse(readFileSync(new URL("./fixtures/a14.json", import.meta.url), "utf8")));
    case "a19": return /** @type {PdfFixture} */ (JSON.parse(readFileSync(new URL("./fixtures/a19.json", import.meta.url), "utf8")));
    case "a24": return /** @type {PdfFixture} */ (JSON.parse(readFileSync(new URL("./fixtures/a24.json", import.meta.url), "utf8")));
    case "bb23": return /** @type {PdfFixture} */ (JSON.parse(readFileSync(new URL("./fixtures/bb23.json", import.meta.url), "utf8")));
  }
}

/** @param {string} id @returns {ReaderView} */
function view(id) {
  const r = combine([id]);
  if (!r.ok || !r.view) throw new Error(`combine(${id}) failed: ${JSON.stringify(r)}`);
  return r.view;
}

/** @returns {ReaderView} */
export const firstView = () => view("oakland-alameda");
/** @returns {ReaderView} */
export const testView = () => view("test-port-ellery");

/** A measured PDF fixture, as the supplied text (I2) of the pages chosen.
 *  @param {PdfKey} key
 *  @param {{tier1?: boolean, pages?: number[] | null}} [options]
 *  @returns {{fixture: PdfFixture, supplied: PdfSupplied}} */
export function pdfFixture(key, { tier1 = false, pages = null } = {}) {
  const f = pdfFile(key);
  let list = tier1 && f.tier1 ? f.tier1.pages : f.pages;
  if (tier1 && !f.tier1) throw new Error(`${key} has no tier-1 reading`);
  if (pages) { const chosen = pages; list = list.filter((p) => chosen.includes(p.page + 1)); }
  const want = new Set(list.map((p) => p.page));
  const suppliedPages = list.map((p) => ({ ...p, undetermined: p.undetermined || [] }));
  /** @type {PdfSupplied} */
  const supplied = {
    container: "pdf",
    pages: suppliedPages,
    undetermined: list.flatMap((p) => p.undetermined || []),
    images: (f.images || []).filter((im) => im.page !== undefined && want.has(im.page)),
    document: suppliedPages.map((p) => p.text).filter((t) => t.length).join("\n"),
  };
  return { fixture: f, supplied };
}

/** The context `readText` hands a content type: the flattened text, the
 *  locator over its pages, the view, and the supplied text itself.
 *  @param {BudgetSupplied | CsvSupplied | string} supplied
 *  @param {ReaderView | null} view
 *  @param {BudgetCtx} [extra]
 *  @returns {BudgetCtx} */
export function ctxFor(supplied, view, extra = {}) {
  const flat = flattenText(supplied);
  return { text: flat.text, locate: makeLocator(flat.segments), view, supplied, ...extra };
}

/** A CSV as `office-readers` supplies it (`csvEntry.text()`, which is
 *  `csv-reader`'s): its sheet with its typed cells (R30); `cells: false` takes
 *  them away, as a supplied text without cells would come.
 *  @param {string} text
 *  @param {{cells?: boolean}} [options]
 *  @returns {Promise<CsvSupplied>} */
export async function csvSupplied(text, { cells = true } = {}) {
  const r = await csvEntry.text(new TextEncoder().encode(text));
  if (!r.ok || r.document === null) throw new Error(`csv not read: ${JSON.stringify(r)}`);
  const first = r.sheets[0];
  if (!first) throw new Error("csv read with no sheet");
  const sheet = cells ? { ...first } : { ...first, cells: null };
  return { ...r, sheets: [sheet] };
}
