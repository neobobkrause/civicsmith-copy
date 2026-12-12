/* G137e (fix round 9; K4831 (10), K4835 (1)): an analysis workbook is held whole up to the cells bound, and `addWorkbook`
   counts what it drops. Ids: R20 (the bounds are READ_BOUNDS rows; SHEET X20, workbooks of 50,000, 130,000, 250,000 and
   250,001 cells through add, bind and recompute in a child capped as the plane's object leaves it) and R21 (SHEET X12,
   cells with no reference held at their positions; a repeated reference; a workbook with every reference drops none). R1 and R2 are the
   refusals X20 reads. */
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { world, V } from "./fixture.mjs";
import * as S from "./g44-shapes.mjs";
import * as F from "../office-readers/fixtures.mjs";
import { xlsxEntry } from "../../../src/formats-xlsx.mjs";
/** @import { XlsxText, PartsOrBytes } from "../../../src/formats-xlsx.mjs" */
/** @import { ReadOptions } from "../../../src/docx.mjs" */
import { WORKBOOK_FILE_MAX_BYTES, WORKBOOK_CELLS_MAX, WORKBOOK_CELLS_MAX_BYTES } from "../../../src/workbooks/index.mjs";
import { boundOf, statement } from "../../../src/read-bounds.mjs";
import { capFor } from "../../../src/byte-ledger.mjs";
/** @import { Shape } from "./g44-shapes.mjs" */
/** @import { At } from "./fixture.mjs" */

/** The lines a child printed, merged into one object, with `alive`. @typedef {{[step: string]: unknown}} ChildOut */
/** An answer of workbooks', read member by member. @typedef {{readonly [member: string]: unknown}} Answer */
/** @param {unknown} v @returns {v is Answer} */
const isAnswer = (v) => !!v && typeof v === "object";
/** @param {unknown} v @returns {Answer} */
const answer = (v) => { if (!isAnswer(v)) throw new TypeError(`not an answer: ${String(v)}`); return v; };
/** A figure a child printed, to one decimal, as `?.toFixed(1)` gives it. @param {unknown} v */
const fixed = (v) => (typeof v === "number" ? v.toFixed(1) : undefined);

/* the child's stdout, whether or not it exits cleanly (an error carries the stdout it printed) */
/* a child's stdout, as the run's answer or its error carries it */
/** @param {unknown} v @returns {unknown} */
const stdoutOf = (v) => (v && typeof v === "object" && "stdout" in v ? v.stdout : undefined);
const run = promisify(execFile);
const HERE = dirname(fileURLToPath(import.meta.url));
const PRELOAD = join(HERE, "../../platform-sqlite.mjs");
/** A test's context, as these tests use it. @typedef {{after: (fn: () => void) => void, diagnostic: (message: string) => void}} TestContext */
const MiB = 1048576;

/** @param {TestContext} t @param {Shape} shape @param {string} job @returns {Promise<ChildOut>} */
async function inChild(t, shape, job) {
  const dir = mkdtempSync(join(tmpdir(), "x20-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "book.xlsx");
  writeFileSync(file, shape.bytes);
  const cap = capFor(shape.bytes.length / MiB);
  let stdout = "";
  try {
    const out = stdoutOf(await run(process.execPath, ["--import", PRELOAD, "--expose-gc", `--max-old-space-size=${cap}`,
      join(HERE, "g44-child.mjs"), file, job], { maxBuffer: 1 << 28 }));
    stdout = typeof out === "string" ? out : "";
  } catch (e) { const out = stdoutOf(e); stdout = typeof out === "string" && out ? out : ""; }
  /** @type {ChildOut} */
  const out = {};
  for (const line of stdout.split("\n").filter(Boolean)) Object.assign(out, JSON.parse(line));
  out.alive = "endMB" in out;
  t.diagnostic(`${shape.cells} cells, cap ${cap} MB, end ${fixed(out.endMB)}, alive ${out.alive}`);
  return out;
}

test("R20 the add's three bounds are READ_BOUNDS rows read through boundOf, the cells row 250,000 (the figure sheet-worker holds as MAX_CELLS), and the module holds those figures", () => {
  assert.equal(WORKBOOK_CELLS_MAX, boundOf("workbook", "cells"));
  assert.equal(WORKBOOK_CELLS_MAX, 250000);
  assert.equal(WORKBOOK_CELLS_MAX, boundOf("sheet_worker", "cells"), "a workbook the add holds is never refused by the engine for its cells");
  assert.equal(WORKBOOK_FILE_MAX_BYTES, boundOf("workbook", "bytes"));
  assert.equal(WORKBOOK_CELLS_MAX_BYTES, boundOf("workbook", "cells_json_bytes"));
  for (const name of ["cells", "bytes", "cells_json_bytes"]) assert.match(statement("workbook", name, 1).key, /^limit\.workbook\./);
});

/** SHEET X20 for a workbook of `n` cells: accepted, its first three constants bound and agreeing, every read and the
 *  recompute answering. @param {TestContext} t @param {number} n */
async function x20(t, n) {
  const f = S.exact(n);
  assert.equal(f.cells, n);
  const r = await inChild(t, f, "x20");
  assert.equal(r.alive, true, "the child must survive");
  assert.equal(answer(r.add).ok, true);
  assert.equal(answer(r.add).dropped, null, "a workbook whose cells all carry references drops none and states none");
  assert.equal(r.cells, n, "held whole");
  assert.deepEqual(r.bind, { ok: true, reason: null, agrees: true, compared: 3 });
  for (const k of ["read", "lint", "inputs"]) assert.equal(answer(r[k]).ok, true, `${k} ${JSON.stringify(r[k])}`);
  assert.equal(answer(r.recompute).ok, true);
  assert.equal(answer(r.recompute).compared, f.formulas, "every formula the file holds is compared with the engine's value");
}
test("R20 SHEET X20: a workbook of 50000 cells is accepted, its first three constants bind to a captured table and agree, and every read and the recompute answer at the real-shape cap", (t) => x20(t, 50000));
test("R20 SHEET X20: a workbook of 130000 cells is accepted, its first three constants bind to a captured table and agree, and every read and the recompute answer at the real-shape cap", (t) => x20(t, 130000));
test("R20 SHEET X20: a workbook of 250000 cells is accepted, its first three constants bind to a captured table and agree, and every read and the recompute answer at the real-shape cap", (t) => x20(t, 250000));

test("R20 R1 SHEET X20: a workbook of 250,001 cells is refused WORKBOOK_TOO_LARGE with its count and the bound, the statement keyed to the cells row, and nothing is written", async (t) => {
  const r = await inChild(t, S.exact(250001), "x20");
  assert.equal(r.alive, true);
  assert.equal(answer(r.add).reason, "WORKBOOK_TOO_LARGE");
  assert.equal(answer(r.add).cells, 250001);
  assert.equal(answer(r.add).bound_cells, 250000);
  assert.deepEqual(answer(r.add).limit, statement("workbook", "cells", 250001));
  assert.equal(r.changed, false);
  assert.equal(r.cells, 0);
  assert.equal(r.bind, undefined, "nothing to bind");
});

test("R20 R1 R2 a workbook whose cells' JSON the reader will not list is refused WORKBOOK_TOO_LARGE for its bytes, stating the JSON row's figures, and writes nothing", async () => {
  const w = world();
  for (const m of ["alice", "bob"]) if (m === "alice") w.member(m, { role: "admin" }); else w.member(m);
  const P = w.project("Rates", "bob");
  const cap = w.capture(S.exact(30).bytes).capSha;
  /** What the reader was asked with. @type {{opts: unknown}} */
  const asked = { opts: null };
  /* the reader's contract (office-readers R30, G41): over the caller's cap a sheet's cells are not listed and say so */
  /** @type {XlsxText} the reader's answer for a sheet whose cells it holds and does not list */
  const held = { ok: true, container: "xlsx", document: null, rangeUnits: [], rangeUnitsSkipped: [], undetermined: [],
    sheets: [{ sheet: 0, name: "Big", hidden: false, rows: 0, cols: 0, usedRows: null, usedCols: null, range: null, text: "", cells: null, undetermined: [], cells_held: true }],
    counts: { chars: 0, cells: 77, formulas: 0, undetermined: 0, scanned_bytes: 0 }, metadata: null, variant: null, active: [], images: null };
  const reader = mock.property(xlsxEntry, "text", async (/** @type {PartsOrBytes} */ b, /** @type {ReadOptions | undefined} */ opts) => { asked.opts = opts; return held; });
  const before = w.snapshot();
  try {
    const r = answer(await w.wb.addWorkbook({ captureSha: cap, question: "q", period: "p", project: P, by: V("bob") }));
    assert.equal(r.reason, "WORKBOOK_TOO_LARGE");
    assert.equal(r.condition, "cell_bytes");
    assert.equal(r.cells, 77);
    assert.equal(answer(asked.opts).inlineCellsMax, boundOf("workbook", "cells_json_bytes"), "the reader is given the JSON row's figure");
    assert.deepEqual(w.snapshot(), before);
  } finally { reader.mock.restore(); }
});

const NS = `xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"`;
/** @param {string} rows @returns {string} */
const sheetXml = (rows) => `<?xml version="1.0"?><worksheet ${NS}><sheetData>${rows}</sheetData></worksheet>`;
/** @param {string} rows @returns {Uint8Array} */
const book = (rows) => F.xlsx({ sheets: [{ name: "S", xml: sheetXml(rows) }] });
/** @param {Uint8Array} bytes */
async function addOf(bytes) {
  const w = world();
  for (const m of ["alice", "bob"]) if (m === "alice") w.member(m, { role: "admin" }); else w.member(m);
  const P = w.project("Rates", "bob");
  const cap = w.capture(bytes).capSha;
  /** @type {At} */
  const at = { captureSha: cap, project: P };
  return { w, at, add: answer(await w.wb.addWorkbook({ captureSha: at.captureSha, project: at.project, question: "q", period: "p", by: V("bob") })) };
}

test("R21 SHEET X12: rows and cells with no r are placed by their position and held, read as a referenced copy reads, and nothing is dropped or stated", async () => {
  const noRef = `<row><c><v>1</v></c><c><v>2</v></c></row><row><c><v>3</v></c></row><row r="4"><c r="A4"><v>7</v></c><c><v>8</v></c></row>`;
  const withRef = `<row r="1"><c r="A1"><v>1</v></c><c r="B1"><v>2</v></c></row><row r="2"><c r="A2"><v>3</v></c></row><row r="4"><c r="A4"><v>7</v></c><c r="B4"><v>8</v></c></row>`;
  const { w, at, add } = await addOf(book(noRef));
  const copy = await addOf(book(withRef));
  assert.equal(add.ok, true, JSON.stringify(add));
  assert.equal("dropped" in add, false, "a cell with no r is held, never counted as dropped");
  /** @param {{w: {rows: (q: string) => unknown[]}}} x */
  const cells = (x) => x.w.rows(`SELECT cell, r, c, type, value FROM workbook_cells ORDER BY r, c`);
  assert.equal(cells({ w }).length, 5);
  assert.deepEqual(cells({ w }), cells(copy), "held at the positions a referenced copy gives");
  const read = answer(await w.wb.readWorkbook({ captureSha: at.captureSha, project: at.project, viewer: V("bob") }));
  assert.equal(read.ok, true);
  assert.equal(answer(answer(read.workbook).counts).cells, 5);
  assert.equal(answer(await w.wb.addWorkbook({ captureSha: at.captureSha, project: at.project, question: "q", period: "p", by: V("bob") })).already, true, "a repeat answers already");
});

test("R21 a cell whose reference cannot be read, and a repeat of an earlier cell's reference, are each dropped and counted; the first of a repeated reference is kept", async () => {
  const rows = `<row r="1"><c r="A1"><v>1</v></c><c r="A1"><v>2</v></c><c r="??"><v>3</v></c><c r="B1"><v>4</v></c></row>`;
  const { w, add } = await addOf(book(rows));
  assert.equal(add.ok, true);
  assert.equal(answer(add.dropped).count, 2);
  assert.equal(answer(add.dropped).repeated, 1, "one dropped repeat");
  assert.equal(answer(add.dropped).unreadable, 1);
  const held = w.rows(`SELECT cell, value FROM workbook_cells ORDER BY cell`);
  assert.deepEqual(held, [{ cell: "A1", value: "1" }, { cell: "B1", value: "4" }]);
});

test("R21 control: a workbook whose cells all carry their references drops none and states none", async () => {
  const { add } = await addOf(book(`<row r="1"><c r="A1"><v>1</v></c><c r="B1"><v>2</v></c></row><row r="2"><c r="A2"><v>3</v></c></row>`));
  assert.equal(add.ok, true);
  assert.equal("dropped" in add, false);
});
