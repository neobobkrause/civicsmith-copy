/* file-safety R11 (fix round 9, G137a, G137b; K4831 (10); DOCS Q3/S2, SHEET B-6/E-26/X03): the safe view is a view, not a reading, and says so;
   the 500 pages are stated; a sheet pages by `next_row`. At the module's interface through the op the screens send (`safeview`). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { filedWorld as world, pdf, enc } from "./fixture.mjs";
import { fileSafetyOps, SAFE_VIEW_CELLS_MAX, SAFE_VIEW_PAGES_MAX } from "../../../src/file-safety/index.mjs";
import { smallSheetXml, xlsxOf } from "./g44-fixtures.mjs";

/** @import { World } from "./fixture.mjs" */
/** @import { FileSafetyRefusal, SafeViewText, SafeViewData } from "../../../src/file-safety/index.mjs" */

const V = "member:m1";
/* The op's answer, as the ops' map states it: unknown until read (`answerOf`). */
/** @param {World} w @param {string} sha @param {string} [extra] @returns {Promise<unknown>} */
const op = async (w, sha, extra = "") => {
  const safeview = fileSafetyOps(w.fs, new URL(`http://x/safeview?capture=${sha}&viewer=${V}${extra}`), {}, w.env).safeview;
  if (!safeview) return assert.fail("the module offers safeview");
  return safeview();
};

/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** @typedef {{from: number, to: number}} RowSpan the rows a window spans */
/** One sheet of a data view, as these tests read it. @typedef {{name: string, cells: unknown[], rows: RowSpan | null, truncated: boolean, next_row: number | null}} SheetRead */
/** A data view, as these tests read it. @typedef {{ok: true, sheets: SheetRead[], sheets_total: number, sheets_truncated: boolean}} DataRead */
/** A refusal, as these tests read it. @typedef {{ok: false, code: unknown, renderer_reason?: unknown}} RefusalRead */
/** @param {unknown} v @returns {v is RowSpan} */
const isSpan = (v) => typeof v === "object" && v !== null && "from" in v && typeof v.from === "number" && "to" in v && typeof v.to === "number";
/** @param {unknown} v @returns {v is SheetRead} */
const isSheet = (v) => typeof v === "object" && v !== null && "name" in v && typeof v.name === "string" && "cells" in v && isList(v.cells)
  && "rows" in v && (v.rows === null || isSpan(v.rows)) && "truncated" in v && typeof v.truncated === "boolean"
  && "next_row" in v && (v.next_row === null || typeof v.next_row === "number");
/** @param {unknown} v @returns {v is DataRead} */
const isData = (v) => typeof v === "object" && v !== null && "ok" in v && v.ok === true && "sheets" in v && isList(v.sheets) && v.sheets.every(isSheet)
  && "sheets_total" in v && typeof v.sheets_total === "number" && "sheets_truncated" in v && typeof v.sheets_truncated === "boolean";
/** @param {unknown} v @returns {v is RefusalRead} */
const isRefusal = (v) => typeof v === "object" && v !== null && "ok" in v && v.ok === false && "code" in v;
/* the op's answer read: a data view or a refusal; anything else fails, as reading its sheets or code would have */
/** @param {unknown} v @returns {DataRead | RefusalRead} */
const answerOf = (v) => (isData(v) || isRefusal(v) ? v : assert.fail(`not a data view nor a refusal: ${JSON.stringify(v)?.slice(0, 200)}`));

/** The statement a rendered view's description makes, as these tests read it. @typedef {{key: unknown, words: string, pages?: unknown, source_pages?: unknown}} StatementRead */
/** A rendered view's description, as these tests read it. @typedef {{pages: unknown, source_pages: unknown, truncated: unknown, statement: StatementRead}} DescriptionRead */
/** @param {unknown} v @returns {v is StatementRead} */
const isStatement = (v) => typeof v === "object" && v !== null && "key" in v && "words" in v && typeof v.words === "string";
/** @param {unknown} v @returns {v is DescriptionRead} */
const isDescription = (v) => typeof v === "object" && v !== null && "pages" in v && "source_pages" in v && "truncated" in v
  && "statement" in v && isStatement(v.statement);
/* a rendered view's description (its `x-file-safety` header); any other answer fails, as reading its header would have */
/** @param {FileSafetyRefusal | Response | SafeViewText | SafeViewData} r @returns {Promise<DescriptionRead>} */
const described = async (r) => {
  if (!(r instanceof Response)) return assert.fail(`not a rendered view: ${JSON.stringify(r).slice(0, 200)}`);
  const header = r.headers.get("x-file-safety");
  if (header === null) return assert.fail("the view carries its description");
  /** @type {unknown} */
  const d = JSON.parse(header);
  if (!isDescription(d)) return assert.fail(`not a description: ${header.slice(0, 200)}`);
  return d;
};

test("R11 G137a: a view cut at the page cap says by key that it is the first pages of the document's source pages, with both figures, and that it is a view and not a reading; a view of a whole document says only that it is a view", async () => {
  assert.equal(SAFE_VIEW_PAGES_MAX, 500);
  const w = world({ scan: { render: (sha) => (sha === w600 ? { bytes: enc("%PDF-1.4 600"), pages: 500, sourcePages: 600, truncated: true } : { bytes: enc("%PDF-1.4 500"), pages: 500, sourcePages: 500, truncated: false }) } });
  const a = await w.capture(pdf(false, "six hundred")); w.tick(1000);
  const b = await w.capture(pdf(false, "five hundred"));
  var w600 = a;   // eslint-disable-line no-var
  await w.fs.renderBatch({}); await w.fs.renderBatch({});
  const da = await described(await w.fs.safeView({ captureSha: a, viewer: V }));
  assert.deepEqual([da.pages, da.source_pages, da.truncated], [500, 600, true]);
  assert.equal(da.statement.key, "file-safety.index.safe_view_first_pages");
  assert.deepEqual([da.statement.pages, da.statement.source_pages], [500, 600]);
  assert.ok(da.statement.words.includes("500") && da.statement.words.includes("600"), "both figures are in the sentence a member reads");
  const db = await described(await w.fs.safeView({ captureSha: b, viewer: V }));
  assert.deepEqual([db.pages, db.source_pages, db.truncated], [500, 500, false]);
  assert.equal(db.statement.key, "file-safety.index.safe_view_is_a_view");
  assert.equal(db.statement.pages, undefined, "a view of a whole document states no cut");
  assert.ok(db.statement.words.length > 10 && db.statement.words !== da.statement.words);
});

test("R11 G137b: a spreadsheet window starts at fromRow of the sheet named, answers whole rows within SAFE_VIEW_CELLS_MAX cells with next_row, null at the last row; following next_row call by call reaches the last row of a sheet (12,000 rows here; the corpus run takes 100,000)", async () => {
  const w = world();
  const rows = 12_000;   /* the walker's sheet is 100,000 rows; the corpus run takes it whole (one call per screen of cells) */
  const s = await w.capture(xlsxOf([{ name: "Big", xml: smallSheetXml(rows) }, { name: "Second", xml: smallSheetXml(5, "b") }]));
  let from = 1, calls = 0, seen = 0, last = 0;
  for (;;) {
    const r = answerOf(await op(w, s, `&sheet=Big&fromRow=${from}`));
    assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200));
    assert.deepEqual([r.sheets.length, r.sheets[0]?.name], [1, "Big"]);
    const sh = r.sheets[0];
    if (!sh) return assert.fail("the window shows its sheet");
    assert.ok(sh.cells.length > 0 && sh.cells.length <= SAFE_VIEW_CELLS_MAX);
    if (!sh.rows) return assert.fail("the window spans rows");
    assert.equal(sh.rows.from, from, "the window starts where it was asked");
    seen += sh.cells.length; last = sh.rows.to; calls++;
    assert.deepEqual([r.sheets_total, r.sheets_truncated], [2, true], "the other sheet is not shown in a window");
    if (sh.next_row === null) { assert.equal(sh.truncated, false); break; }
    assert.equal(sh.next_row, sh.rows.to + 1);
    assert.equal(sh.truncated, true);
    from = sh.next_row;
    assert.ok(calls < 500, "it ends");
  }
  assert.equal(last, rows, "the last row of the sheet");
  assert.equal(seen, rows, "every cell once");
  assert.equal(calls, Math.ceil(rows / SAFE_VIEW_CELLS_MAX), "by count of calls");
  /* the first screen with no window is what it was; the second sheet by name and by position; a row past the end; a sheet the workbook lacks */
  /* each answer below is a data view but the last, a refusal: one of the other side fails, as reading what it lacks would have */
  const first = answerOf(await op(w, s));
  if (!first.ok) return assert.fail(`refused: ${first.code}`);
  assert.deepEqual([first.sheets.length, first.sheets[0]?.rows?.from, first.sheets[0]?.next_row], [2, 1, SAFE_VIEW_CELLS_MAX + 1]);
  const two = answerOf(await op(w, s, "&sheet=Second"));
  if (!two.ok) return assert.fail(`refused: ${two.code}`);
  assert.deepEqual([two.sheets[0]?.name, two.sheets[0]?.cells.length, two.sheets[0]?.next_row], ["Second", 5, null]);
  const pos = answerOf(await op(w, s, "&sheet=1&fromRow=3"));
  if (!pos.ok) return assert.fail(`refused: ${pos.code}`);
  assert.deepEqual([pos.sheets[0]?.name, pos.sheets[0]?.rows?.from], ["Second", 3]);
  const past = answerOf(await op(w, s, "&sheet=Second&fromRow=99"));
  if (!past.ok) return assert.fail(`refused: ${past.code}`);
  assert.deepEqual([past.ok, past.sheets[0]?.cells.length, past.sheets[0]?.next_row], [true, 0, null]);
  const lack = answerOf(await op(w, s, "&sheet=Nope"));
  if (lack.ok) return assert.fail("a sheet the workbook lacks was shown");
  assert.deepEqual([lack.ok, lack.code, lack.renderer_reason], [false, "SAFE_VIEW_FAILED", "SHEET_NOT_HELD"]);
});
