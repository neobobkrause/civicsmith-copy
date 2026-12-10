/* G41 at the platform's shape (K4426 (4); plan G41 (3), D6; K4636, K4639): a sheet is HELD and its text read whole; its typed cells are not all made at intake. A 4 MB CSV, an 8 MB CSV, the
 * largest CSV csv-reader's stated bound takes (`MEASURED_CSV_TEXT_BOUND_BYTES`, 20 MiB) and a 200,000-row xlsx (3 short cells a row, about 30.5 MB of declared sheet text, a 3 MB file) are uploaded by the
 * member's path and read to the end by the real plane's ledger, in a child under TEST-SUPPORT #9's value limit whose old space is `capFor(N)` for a file of N MB (G123a: the ONE cap convention, `cap.mjs`; the `128 + 39 - N` of this file's first
 * writing is retired). Pass, per run: the child alive, every tick within the work budget BY COUNT (evidence reads, bytes served, units, statements: `bars.mjs`; never node's wall time, R-CLOCK, G123b), `readingFor` stating its state at every tick, the first, a middle and the last row found in the index, in the text rows whose extent holds the row the generator put the mark on, and by `op=search` (`passage:`), `cellsOf` of the last row
 * answering the generator's cells at the same cap, the largest stored value under 1 MiB. The memory peaks are printed. A size that does not fit is reported with the largest that does.
 *   node g41.probe.mjs [csv4 csv8 csvmax xlsx ...]     (default: all four; one run at a time) */
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { shapeRun, csvDoc, xlsxRowsDoc, report, capFor, STORED_VALUE_BOUND } from "./harness.mjs";
import { generate as sheetGenerate } from "../../../sheetgen.mjs";
import { tickCountFailures, markExtentFailures } from "./bars.mjs";
import { MEASURED_CSV_TEXT_BOUND_BYTES } from "../../../../src/csv-reader/index.mjs";
/** @import { ShapeDoc, ShapeRun } from "./harness.mjs" */
/** @import { CountedTick, ExtentsSeen } from "./bars.mjs" */
/** @import { SheetRecipe } from "../../../sheetgen.mjs" */

/** A case: its label, and the document it feeds. @typedef {{label: string, doc: ShapeDoc}} G41Case */
/** The cases, by name. @typedef {{readonly [name: string]: () => Promise<G41Case>}} G41Cases */
/** One case run: its name and label, the cap, the run and what failed (empty: pass).
 *  @typedef {{name: string, label: string, cap: number, r: ShapeRun, failed: string[]}} G41Out */
/** A tick as `failures` reads it: its counts, and the member's `readingFor` stated at it.
 *  @typedef {CountedTick & {readonly readingFor?: {readonly error?: string | undefined, readonly state?: unknown, readonly failure?: unknown} | null | undefined}} RunTick */
/** One search as `failures` reads it. @typedef {{readonly error?: string | undefined, readonly total?: unknown}} RunSearch */
/** The end of a run as `failures` reads it: what is left, the ticks, the marks found and searched, and the extents.
 *  @typedef {ExtentsSeen & {readonly left: readonly unknown[], readonly ticks?: number | undefined, readonly found: {readonly [term: string]: number},
 *    readonly search: {readonly [term: string]: RunSearch | undefined}}} RunDone */
/** `cellsOf` of the last row as `failures` reads it.
 *  @typedef {{readonly error?: string | undefined, readonly values?: unknown, readonly expected?: unknown, readonly lastRow?: unknown}} RunCells */
/** A run as `failures` reads it: a shape run, or the counts a test states for one.
 *  @typedef {{readonly died: boolean, readonly error?: string | null | undefined, readonly stderr?: string | undefined, readonly signal?: string | null | undefined,
 *    readonly code?: number | null | undefined, readonly done: RunDone | null, readonly ticks: readonly RunTick[], readonly cells: RunCells | null,
 *    readonly largestStored: number | null | undefined, readonly overBound: boolean, readonly readingDied?: boolean | undefined}} RunSeen */

/* A stand-in past a stated kind, handed as it is: its kind left unstated until the harness takes what this file hands
   (ARCH, "A conversion leaves unstated what a provider cannot yet take"). A document's marks (`ShapeDoc.marks`, sheetgen's
   texts, which may be null) are handed as the run's search terms, which the harness states as texts only. */
/** @param v */
const unstated = (v) => v;
/** The case a name names, as indexing the cases by it found it; none throws the TypeError calling it did.
 *  @param {G41Cases} cases @param {string} name @param {string} what @returns {() => Promise<G41Case>} */
const caseOf = (cases, name, what) => {
  const c = cases[name];
  if (c === undefined) throw new TypeError(`${what} is not a function`);
  return c;
};
/** A run's end or a document's recipe, where there is one; none throws the TypeError reading its member did.
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${what}')`);
  return v;
};

/* K4855 (P17): the 200,000-row workbook declares 42.66 MiB of sheet text, over the alpha's `xlsx.declared_text` (32 MiB), so its refusal is correct (K4831 (3)): the case is two,
   the largest sheetgen workbook under the bound (150,000 rows of 3 cells declare 31.84 MiB) read whole, and the 200,000-row one refused with its size and the limit stated */
export const XLSX_ROWS = 150_000;
export const XLSX_REFUSED_ROWS = 200_000;
/** the marks of a document: the CSV generator's three, or sheetgen's `<seed>-R<row>-C<col>` (G123e) */
export const marksOf = (/** @type {ShapeDoc} */ doc) => doc.marks;
/** the cap for a file of `bytes` (N MB = MiB the bytes take in the object): the one convention, `capFor` (G123a) */
export const g41Cap = (/** @type {number} */ bytes) => capFor(bytes / 1048576);
const csvMax = MEASURED_CSV_TEXT_BOUND_BYTES;
/** @type {G41Cases} */
export const CASES = {
  csv4: async () => ({ label: "G41 4 MB CSV", doc: csvDoc(4 * 1048576) }),
  csv8: async () => ({ label: "G41 8 MB CSV", doc: csvDoc(8 * 1048576) }),
  csv12: async () => ({ label: "G41 12 MB CSV", doc: csvDoc(12 * 1048576) }),
  csv16: async () => ({ label: "G41 16 MB CSV", doc: csvDoc(16 * 1048576) }),
  csvmax: async () => ({ label: `G41 ${csvMax / 1048576} MB CSV (csv-reader's MEASURED_CSV_TEXT_BOUND_BYTES)`, doc: csvDoc(csvMax - 8192) }),
  xlsx: async () => ({ label: `G41 ${XLSX_ROWS}-row xlsx`, doc: await xlsxRowsDoc(XLSX_ROWS) }),
};
/** K4855: the cases that are refused at the alpha's bound, their refusal stated
 *  @type {G41Cases} */
export const REFUSED_CASES = {
  xlsx200: async () => ({ label: `G41 ${XLSX_REFUSED_ROWS}-row xlsx (over the alpha's declared-text bound)`, doc: await xlsxRowsDoc(XLSX_REFUSED_ROWS) }),
};

/** K4855: the sheet text a generated workbook declares, from its own central directory (the worksheets' uncompressed sizes): the generator's figure, not the reader's */
/** @param {SheetRecipe} recipe @returns {Promise<number>} */
export async function declaredSheetBytes(recipe) {
  /** @type {Buffer[]} */
  const parts = []; for await (const c of sheetGenerate(recipe).chunks()) parts.push(Buffer.from(c));
  const b = Buffer.concat(parts);
  const z64 = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x06, 0x06])), eocd = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let off = z64 >= 0 ? Number(b.readBigUInt64LE(z64 + 48)) : b.readUInt32LE(eocd + 16), total = 0;
  while (off + 46 <= b.length && b.readUInt32LE(off) === 0x02014b50) {
    const nl = b.readUInt16LE(off + 28), xl = b.readUInt16LE(off + 30), cl = b.readUInt16LE(off + 32), name = b.toString("utf8", off + 46, off + 46 + nl);
    let size = b.readUInt32LE(off + 24);
    if (size === 0xffffffff) size = Number(b.readBigUInt64LE(off + 46 + nl + 4));
    if (name.startsWith("xl/worksheets/")) total += size;
    off += 46 + nl + xl + cl;
  }
  return total;
}

/** K4855: one refused case: the run, and what failed (empty: the refusal is final, its size and bound the generator's declared sheet text and the bound, the child alive) */
/** @param {string} name @param {{bound: number}} judged @returns {Promise<G41Out>} */
export async function runRefused(name, { bound }) {
  const { label, doc } = await caseOf(REFUSED_CASES, name, "REFUSED_CASES[name]")();
  const cap = g41Cap(doc.bytes);
  const r = await shapeRun({ doc, search: unstated(doc.marks), readingEachTick: true, cellsOf: false, maxTicks: 50 }, { capMB: cap });
  /** @type {string[]} */
  const f = [];
  if (r.died) f.push(`the child died: ${r.error || r.stderr || r.signal || "exit " + r.code}`);
  else {
    const done = must(r.done, "left");
    if (done.left.length) f.push(`the ledger still owes ${done.left} after ${done.ticks} ticks: a refusal is final, never owed`);
    if (r.ticks.length > 2) f.push(`the refusal took ${r.ticks.length} ticks; it is stated in one`);
    const last = r.ticks[r.ticks.length - 1];
    if (!last || !last.readingFor || last.readingFor.failure !== "final") f.push(`the reading is not final: ${JSON.stringify(last && last.readingFor)}`);
    const c = r.reading && r.reading.completeness;
    if (!c || c.state !== "stated" || !(typeof c.why === "string" && c.why)) f.push(`completeness is not stated: ${JSON.stringify(c)}`);
    /* the figures as data (K3810: a test never copies a sentence): the refusal's size is the generator's declared sheet text, its bound the table's */
    const declared = await declaredSheetBytes(must(doc.recipe, "kind")), got = r.reading && r.reading.refusal;
    if (!got || got.size !== declared || got.bound !== bound) f.push(`the refusal states ${JSON.stringify(got)}, not size ${declared} and bound ${bound}`);
    if (!(declared > bound)) f.push(`the case is not over its bound: ${declared} <= ${bound}`);
    if (r.overBound) f.push(`a stored value of ${r.largestStored} B is over ${STORED_VALUE_BOUND} B`);
  }
  return { name, label, cap, r, failed: f };
}

/** one case: the run, and the list of what failed (empty: pass) */
/** @param {string} name @param {number | null} [capOverride] @returns {Promise<G41Out>} */
export async function runCase(name, capOverride = null) {
  const { label, doc } = await caseOf(CASES, name, "CASES[name]")();
  const cap = capOverride ?? g41Cap(doc.bytes);
  const r = await shapeRun({ doc, search: unstated(doc.marks), readingEachTick: true, cellsOf: true, maxTicks: 600 }, { capMB: cap });
  return { name, label, cap, r, failed: failures(r, doc.bytes) };
}

/** @param {RunSeen} r @param {number} fileBytes @returns {string[]} */
export function failures(r, fileBytes) {
  /** @type {string[]} */
  const f = [];
  if (r.died) return [`the child died: ${r.error || r.stderr || r.signal || "exit " + r.code}`];
  const d = must(r.done, "left");
  if (d.left.length) f.push(`the ledger still owes ${d.left} after ${d.ticks} ticks`);
  f.push(...tickCountFailures(r.ticks, fileBytes));   /* G123b: the work budget is a count, never node's wall time (R-CLOCK) */
  const mute = r.ticks.filter((t) => !t.readingFor || t.readingFor.error || !(t.readingFor.state || t.readingFor.failure)); if (mute.length) f.push(`readingFor did not state its state at ${mute.length} tick(s), first: ${JSON.stringify(mute[0] && mute[0].readingFor)}`);
  f.push(...markExtentFailures(d));
  for (const m of Object.keys((d.gen && d.gen.markRows) || {})) {
    if (!(Number(d.found[m]) >= 1)) f.push(`${m} is not in the index (capture_text_fts rows: ${d.found[m]})`);
    const s = d.search[m]; if (!s || s.error || !(Number(s.total) >= 1)) f.push(`op=search passage:${m} found nothing: ${JSON.stringify(s)}`);
  }
  const c = r.cells;
  if (!c) f.push("cellsOf of the last row was not asked"); else if (c.error) f.push(`cellsOf of the last row: ${c.error}`);
  else if (JSON.stringify(c.values) !== JSON.stringify(c.expected)) f.push(`cellsOf of the last row ${c.lastRow} answered ${JSON.stringify(c.values)}, not ${JSON.stringify(c.expected)}`);
  if (r.largestStored == null) f.push("the largest stored value was not measured"); else if (r.overBound) f.push(`a stored value of ${r.largestStored} B is over ${STORED_VALUE_BOUND} B`);
  if (r.readingDied) f.push("the child died asking readingFor of the finished reading");
  return f;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const names = process.argv.slice(2).filter((a) => CASES[a]); let worst = 0;
  for (const name of names.length ? names : Object.keys(CASES)) {
    const out = await runCase(name);
    console.log(report(out.label, out.r));
    console.log(`  ${out.failed.length ? "FAIL: " + out.failed.join("; ") : "PASS"} (cap ${out.cap} MB)`);
    if (out.failed.length) {
      worst = 1;
      if (name.startsWith("csv")) {   /* the stated bound: the largest CSV that fits, at its cap */
        for (const mb of [16, 12, 8, 6, 4, 2, 1]) {
          if (mb * 1048576 >= (await caseOf(CASES, name, "CASES[name]")()).doc.bytes) continue;
          const t = await shapeRun({ doc: csvDoc(mb * 1048576), search: doc.marks, readingEachTick: true, cellsOf: true, maxTicks: 600 }, { capMB: g41Cap(mb * 1048576) });
          const tf = failures(t, mb * 1048576); console.log(`  try ${mb} MB at cap ${g41Cap(mb * 1048576)}: ${tf.length ? "FAIL " + tf[0] : "PASS (the largest that fits)"}`);
          if (!tf.length) break;
        }
      }
    }
  }
  process.exit(worst);
}
