/* csv-reader, fix round 9 (G131a-G131e, G131i, G129f, G124e; K4834): R9 (windows with a carry, equal to the whole read, at the
   edge and one byte either side), R23 (a quote opens only at the start of a field), R24 (the dialect per window, stated
   disagreements), R25 (UTF-16, UTF-8 and a legacy charset to the standard through the windows), R18 (access points, bytes
   served by cellsIn bounded by the window). `windowBytes` is the entry's scaled-window seam: the smallest case that shows
   each cause runs here at a scaled window, the full size in the corpus set. Every body is built here by a route that shares
   no code with the reader; counts are bytes pulled and rows, never a clock (R-CLOCK). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { csvEntry } from "../../../src/csv-reader/index.mjs";
import * as F from "./fixtures.mjs";
import { prng } from "./large.mjs";
import { generate } from "../../sheetgen.mjs";
/** @import { CsvText, CsvFailure, CellsQuery, ReadOptions, TypedCell } from "../../../src/csv-reader/index.mjs" */
/** @import { SheetRecipe } from "../../sheetgen.mjs" */

const enc = F.enc;

const MIB = 1024 * 1024;

/** What a read says of its sheet: everything a window size must not change. */
const sheetOf = /** @param {CsvText | CsvFailure} t */ (t) => { const { dialect, ...rest } = F.textOf(t); return rest; };
/** @param {string} s @param {boolean} [bom] @returns {Uint8Array} */
const u16le = (s, bom = true) => { const out = /** @type {number[]} */ ([]); if (bom) out.push(0xff, 0xfe); for (const c of s) { const n = c.charCodeAt(0); out.push(n & 255, n >> 8); } return new Uint8Array(out); };
/** @param {string} s @returns {Uint8Array} */
const u16be = (s) => { const out = /** @type {number[]} */ ([]); for (const c of s) { const n = c.charCodeAt(0); out.push(n >> 8, n & 255); } return new Uint8Array(out); };
/** Each listed cell's value by its cell name. @param {CsvText | CsvFailure} t @returns {Map<string, string | null>} */
const byCellOf = (t) => new Map(F.cellsOf(t).map((c) => [c.source.cell, c.value]));

/** A Uint8Array that counts the bytes `subarray` hands out: the bytes a read pulls. @param {Uint8Array} bytes */
function counting(bytes) {
  const meter = { n: 0 };
  class Counting extends Uint8Array {
    /** @param {number} [a] @param {number} [b] */
    subarray(a, b) { const r = super.subarray(a, b); meter.n += r.length; return r; }
  }
  const c = new Counting(bytes.length);
  c.set(bytes);
  return { bytes: c, meter };
}

/** Records with the awkward things in: quoted line breaks every 3rd row, doubled quotes, CRLF, multi-byte characters, empty fields. */
/** @param {number} rows */
function awkward(rows) {
  const rand = prng(99);
  /** @type {string[][]} */ const fields = [];
  /** @type {string[]} */ const out = [];
  for (let r = 1; r <= rows; r++) {
    const f = [String(r), `name ${r} ${"é€😀日"[r % 4]}`, r % 5 === 0 ? "" : `v${rand() % 1000}`, r % 3 === 0 ? `line one ${r}\nline two "q" ${r}` : `plain ${r}`];
    fields.push(f);
    out.push(f.map((x) => (/[",\n]/.test(x) ? `"${x.replaceAll('"', '""')}"` : x)).join(","));
  }
  return { fields, bytes: enc(out.join("\r\n") + "\r\n") };
}

test("R9 a body read in windows (4,099, 40,000, 50,000, 70,001 bytes) equals the whole read: text, lineRows, cells, counts, at the edge and one byte either side (C15)", async () => {
  const { bytes } = awkward(3500);
  assert.ok(bytes.length > 100 * 1024, `body ${bytes.length}`);
  const wholeText = await csvEntry.text(bytes);
  const whole = sheetOf(wholeText);
  assert.ok(F.sheetOf(wholeText).usedRows >= 3500);
  for (const w of [4099, 40000, 50000, 70001, 65537]) {
    const got = sheetOf(await csvEntry.text(bytes, { windowBytes: w }));
    assert.deepEqual(got, whole, `window ${w}`);
  }
  // one byte either side of an edge: the body cut so that an edge lands on each byte around a CRLF, a quote pair and a multi-byte character
  for (const needle of ["\r\n", '""', "é", "€", "😀", "日"]) {
    const at = bytes.indexOf(enc(needle)[0] ?? 0, 50000);
    for (const shift of [-1, 0, 1]) {
      const cut = at + shift;
      const win = Math.max(16, cut);
      assert.deepEqual(sheetOf(await csvEntry.text(bytes, { windowBytes: win })), whole, `edge at ${cut} (${needle})`);
    }
  }
});

test("R9 an unfinished field, record, quote, CR and multi-byte character are carried across every edge: every window size from 16 to 200 gives the whole read", async () => {
  /** @type {Array<[string, string, string]>} */ const fields = [];
  let text = "";
  for (let i = 0; i < 40; i++) { fields.push([`r${i}`, i % 2 ? `x"y${i}` : `"q""${i}\nz"`, "日€"]); }
  text = fields.map((f, i) => [f[0], i % 2 ? f[1] : `"q""${i}\nz"`, f[2]].join(",")).join("\r\n") + "\r\n";
  const bytes = enc(text);
  const wholeText = await csvEntry.text(bytes);
  const whole = sheetOf(wholeText);
  assert.equal(F.sheetOf(wholeText).usedRows, 40);
  for (let w = 16; w <= 200; w++) assert.deepEqual(sheetOf(await csvEntry.text(bytes, { windowBytes: w })), whole, `window ${w}`);
});

test("R9 the bytes pulled are at most twice the file's: parts() once over it, text() once more", async () => {
  const { bytes } = awkward(6000);
  const { bytes: probe, meter } = counting(bytes);
  const parts = F.partsOf(await csvEntry.parts(probe, { windowBytes: 65536 }));
  assert.ok(meter.n <= probe.length + 16384, `parts pulled ${meter.n} of ${probe.length}`);
  const t = await csvEntry.text(parts, { windowBytes: 65536 });
  assert.equal(t.ok, true);
  assert.ok(meter.n <= 2 * probe.length + 16384, `parts and text pulled ${meter.n} of ${probe.length}`);
  const again = counting(bytes);
  await csvEntry.text(again.bytes, { windowBytes: 65536 });
  assert.ok(again.meter.n <= 2 * bytes.length + 16384, `text of the bytes pulled ${again.meter.n} of ${bytes.length}`);
  assert.ok(again.meter.n >= bytes.length, "and it did read the file");
});

/* ------------------------------------------------------------------ R23 */

test("R23 a double quote opens quote mode only at the start of a field: 12\" pipe,1 is the fields 12\" pipe and 1", async () => {
  const t = F.textOf(await csvEntry.text(enc('size,qty\n12" pipe,1\n6" pipe,2\nab"cd,3\n"x ""y"" z",4\nq"",5\n')));
  assert.deepEqual(F.cellsOf(t).map((c) => c.value), ["size", "qty", '12" pipe', "1", '6" pipe', "2", 'ab"cd', "3", 'x "y" z', "4", 'q""', "5"]);
  assert.deepEqual(t.undetermined, []);
  assert.equal(F.sheetOf(t).usedRows, 6);
});

test("R23 one stray quote does not swallow the rest of the file: a stray 12\" pipe at row 100 of 500,000 rows reads all 500,000 (C14)", async () => {
  /** @type {string[]} */ const lines = [];
  for (let r = 1; r <= 500000; r++) lines.push(r === 100 ? '12" pipe,x' : `${r},v`);
  const bytes = enc(lines.join("\n") + "\n");
  /** @type {ReadOptions[]} */ const optionsList = [{ inlineCellsMax: 0 }, { windowBytes: 40000, inlineCellsMax: 0 }];
  for (const opts of optionsList) {
    const t = F.textOf(await csvEntry.text(bytes, opts));
    assert.equal(F.sheetOf(t).usedRows, 500000);
    assert.equal(t.counts.cells, 1000000);
    assert.deepEqual(t.undetermined, []);
    assert.ok(t.document.endsWith("\n500000\tv"));
  }
  const cell = F.rangeOf(await csvEntry.cellsIn(bytes, { fromRow: 100, toRow: 100 }));
  assert.deepEqual(cell.cells.map((c) => c.value), ['12" pipe', "x"]);
});

test("R23 a quote left open when the file ends is stated with the row it opened on and the bytes it covers, and the rows before it are read", async () => {
  const body = 'a,b\n1,2\n3,"open here\nstill open\nmore\n';
  const t = F.textOf(await csvEntry.text(enc(body)));
  const covered = enc('open here\nstill open\nmore\n').length;
  assert.deepEqual(t.undetermined, [{ sheet: 0, cell: "B3", reason: "unterminated_quote", row: 3, bytes: covered }]);
  assert.equal(F.sheetOf(t).usedRows, 3);
  assert.equal(t.document, "a\tb\n1\t2\n3");
  assert.deepEqual(F.cellsOf(t).at(-1)?.value, null);
  // the same through windows, with the quote opened early and the file long
  const lines = ['id,v'];
  for (let i = 1; i <= 20000; i++) lines.push(i === 15000 ? `${i},"never closed` : `${i},ok`);
  const w = F.textOf(await csvEntry.text(enc(lines.join("\n") + "\n"), { windowBytes: 20000 }));
  assert.equal(F.sheetOf(w).usedRows, 15001);
  assert.equal(w.undetermined.length, 1);
  const open = w.undetermined[0];
  assert.ok(open);
  assert.equal(open.row, 15001);
  assert.equal(open.reason, "unterminated_quote");
  assert.ok(open.bytes !== undefined && open.bytes > 40000);
  assert.ok(w.document.includes("14999\tok"));
  assert.ok(w.document.endsWith("\n15000"));
});

/* ------------------------------------------------------------------ R24 */

/** Rows of fixed width `width` (including the newline) in `delim`, `count` of them.
 * @param {string} delim @param {number} count @param {number} width @param {number} [from] @returns {string} */
const fixedRows = (delim, count, width, from = 1) => {
  let out = "";
  for (let i = 0; i < count; i++) {
    const head = `${delim === "," ? "c" : "s"}${from + i}`;
    out += `${head}${delim}${"v".repeat(width - head.length - 4)}${delim}z\n`;
  }
  return out;
};

test("R24 the dialect is decided on each window and the file's by majority: a window that differs is listed in disagree, stated, and read under its own delimiter (C18)", async () => {
  const W = 2000, width = 20, per = W / width;
  const text = fixedRows(",", per * 3, width) + fixedRows(";", per, width, 1000) + fixedRows(",", per * 2, width, 2000);
  const bytes = enc(text);
  const t = F.textOf(await csvEntry.text(bytes, { windowBytes: W }));
  assert.equal(t.dialect.delimiter, "comma", "the majority of the windows");
  assert.deepEqual(t.dialect.disagree, [3 * W], "the byte offset of the semicolon window");
  assert.ok(t.dialect.undetermined.includes("windows_disagree"));
  // the semicolon rows are read as rows of three cells, under their window's delimiter, not as one cell holding semicolons
  const cells = byCellOf(t);
  assert.equal(cells.get(`A${per * 3 + 1}`), "s1000");
  assert.equal(cells.get(`C${per * 3 + 1}`), "z");
  assert.equal(cells.get(`A${per * 4 + 1}`), "c2000");
  assert.equal(cells.get(`C${per * 4 + 1}`), "z");
  assert.deepEqual(t.dialect, csvEntry.dialect(bytes, { windowBytes: W }), "dialect() and text() state one dialect");
  assert.deepEqual(F.structureOf(await csvEntry.structure(bytes, { windowBytes: W })).dialect, t.dialect);
  // a body of one dialect states no disagreement
  const same = F.textOf(await csvEntry.text(enc(fixedRows(",", per * 6, width)), { windowBytes: W }));
  assert.deepEqual(same.dialect.disagree, []);
  assert.ok(!same.dialect.undetermined.includes("windows_disagree"));
});

test("R24 a ragged file with a 5-line title preamble, CR-only endings and a quoted newline still finds its delimiter (C18, C19)", async () => {
  const title = "Council report\nprepared 2026\nby the clerk\nDRAFT\n(all figures dollars)\n";
  /** @type {string[]} */ const rows = [];
  for (let i = 0; i < 300; i++) rows.push(i % 17 === 0 ? `${i},"two\nlines",x,extra` : `${i},name${i},x`);
  const lf = F.textOf(await csvEntry.text(enc(title + rows.join("\n") + "\n")));
  assert.equal(lf.dialect.delimiter, "comma");
  assert.equal(F.sheetOf(lf).usedRows, 5 + 300);
  const cr = F.textOf(await csvEntry.text(enc(title.replaceAll("\n", "\r") + rows.join("\r") + "\r")));
  assert.equal(cr.dialect.delimiter, "comma");
  assert.equal(F.sheetOf(cr).usedRows, 5 + 300, "CR-only endings are records");
  const mixed = F.textOf(await csvEntry.text(enc(title + rows.map((r, i) => r + (i % 3 === 0 ? "\r\n" : i % 3 === 1 ? "\n" : "\r")).join(""))));
  assert.equal(mixed.dialect.delimiter, "comma");
  assert.equal(F.sheetOf(mixed).usedRows, 5 + 300);
  // a first line over a window gives a dialect from the windows after it, not "too few lines"
  const longFirst = enc("x".repeat(9000) + "\n" + rows.join("\n") + "\n");
  const t = F.textOf(await csvEntry.text(longFirst, { windowBytes: 4096 }));
  assert.equal(t.dialect.delimiter, "comma");
  assert.equal(F.sheetOf(t).usedRows, 301);
  assert.deepEqual(F.cellsOf(t).filter((c) => c.source.cell === "C2").map((c) => c.value), ["x"]);
});

test("R24 the encoding is decided per window and the file's by majority: a UTF-8 window in a windows-1252 file is listed and read as UTF-8 (C26)", async () => {
  const W = 2000;
  const cp = /** @param {string} s */ (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
  const rowBytes = /** @param {string} label */ (label) => `${label},caf\xe9,\x93q\x94\n`;
  let latin = "";
  for (let i = 0; latin.length < W * 3; i++) latin += rowBytes(`l${i}`);
  const latinBytes = cp(latin.slice(0, W * 3));
  const utf = enc("é,日本,’\n".repeat(Math.ceil(W / 14)));
  const tail = cp(latin.slice(0, W));
  const body = new Uint8Array([...latinBytes, ...utf.subarray(0, W), ...tail]);
  const t = F.textOf(await csvEntry.text(body, { windowBytes: W }));
  assert.equal(t.dialect.encoding, "windows-1252");
  assert.equal(t.dialect.assumed, true);
  assert.ok(t.dialect.disagree.includes(3 * W), `disagree ${JSON.stringify(t.dialect.disagree)}`);
  assert.ok(t.dialect.undetermined.includes("windows_disagree"));
  const values = F.cellsOf(t).map((c) => c.value);
  assert.ok(values.includes("café") && values.includes("“q”"), "the windows-1252 windows read as windows-1252");
  assert.ok(values.includes("日本") && values.includes("’"), "the UTF-8 window reads as UTF-8");
  assert.deepEqual(t.undetermined.filter((u) => u.reason !== "encoding_undetermined" && u.reason !== "invalid_utf8"), []);
});

/* ------------------------------------------------------------------ R25 */

test("R25 UTF-8, a legacy charset and UTF-16 (BOM or none) are read to the same text through windows; a character split across an edge is not lost", async () => {
  /** @type {string[]} */ const rows = [];
  for (let i = 0; i < 400; i++) rows.push(`${i},café “q” ${i},${"日本"[i % 2]}`);
  const text = rows.join("\n") + "\n";
  const wantText = await csvEntry.text(enc(text));
  const want = F.sheetOf(wantText);
  assert.equal(F.cellsOf(wantText)[1]?.value, "café “q” 0");
  const legacyText = rows.map((r, i) => `${i},caf\xe9 \x93q\x94 ${i},x`).join("\n") + "\n";
  const legacy = Uint8Array.from(legacyText, (c) => c.charCodeAt(0));
  for (const w of [16, 33, 101, 4096]) {
    const u8 = F.textOf(await csvEntry.text(enc(text), { windowBytes: w }));
    assert.deepEqual(u8.sheets[0], want, `utf-8 window ${w}`);
    assert.equal(u8.counts.replaced, 0);
    /** @type {Array<[string, Uint8Array]>} */
    const bodies = [["utf-16le BOM", u16le(text)], ["utf-16le", u16le(text, false)], ["utf-16be", u16be(text)]];
    for (const [name, body] of bodies) {
      const t = F.textOf(await csvEntry.text(body, { windowBytes: w }));
      assert.deepEqual(t.sheets[0], want, `${name} window ${w}`);
      assert.deepEqual(t.undetermined, []);
    }
    const l = F.textOf(await csvEntry.text(legacy, { windowBytes: w }));
    assert.equal(l.dialect.encoding, "windows-1252");
    assert.equal(F.cellsOf(l)[1]?.value, "café “q” 0");
    assert.equal(l.counts.replaced, 0);
  }
});

test("R25 a declared legacy charset is used and not assumed (iso-8859-2)", async () => {
  const t = F.textOf(await csvEntry.text(Uint8Array.from("a,b\n1,\xa3\xb1\n2,x\n", (c) => c.charCodeAt(0)), { declared: "iso-8859-2" }));
  assert.equal(t.dialect.encoding, "iso-8859-2");
  assert.equal(t.dialect.assumed, false);
  assert.deepEqual(F.cellsOf(t).filter((c) => c.source.cell === "B2").map((c) => c.value), ["Łą"]);
});

test("R25 a UTF-16 body with a lone surrogate counts the replaced cell and says which", async () => {
  const bad = new Uint8Array([...u16le("a,b\n1,"), 0x00, 0xd8, 0x0a, 0x00, ...u16le("2,3\n", false)]);
  const t = F.textOf(await csvEntry.text(bad, { windowBytes: 16 }));
  assert.deepEqual(t.undetermined, [{ sheet: 0, cell: "B2", reason: "invalid_utf16" }]);
  assert.equal(t.counts.replaced, 1);
});

test("G131a a UTF-8 file with ’ in 300,000 rows reads every cell: no cell is null (C27)", async () => {
  /** @type {string[]} */ const lines = [];
  for (let i = 1; i <= 300000; i++) lines.push(`${i},it’s,É Ñ 日本 😀`);
  const bytes = enc(lines.join("\n") + "\n");
  const t = F.textOf(await csvEntry.text(bytes, { inlineCellsMax: 0 }));
  assert.equal(t.counts.undetermined, 0);
  assert.equal(t.counts.replaced, 0);
  assert.equal(t.counts.cells, 900000);
  assert.deepEqual(t.undetermined, []);
  const last = F.rangeOf(await csvEntry.cellsIn(bytes, { fromRow: 300000, toRow: 300000 }));
  assert.deepEqual(last.cells.map((c) => c.value), ["300000", "it’s", "É Ñ 日本 😀"]);
});

test("G131a a windows-1252 file of 300,000 rows with 2 accented fields each reads 600,000 accented cells, none undetermined (C31)", async () => {
  /** @type {string[]} */ const lines = [];
  for (let i = 1; i <= 300000; i++) lines.push(`${i},caf\xe9,ni\xf1o`);
  const bytes = Uint8Array.from(lines.join("\n") + "\n", (c) => c.charCodeAt(0));
  const t = F.textOf(await csvEntry.text(bytes, { inlineCellsMax: 0 }));
  assert.equal(t.dialect.encoding, "windows-1252");
  assert.equal(t.counts.undetermined, 0);
  assert.equal(t.counts.cells, 900000);
  assert.ok(t.document.endsWith("300000\tcafé\tniño"));
});

/* ------------------------------------------------------------------ G131d, C17 */

test("G131d empty cells keep their column in the first column, the middle, the last, a whole empty row and a whole empty column, inside and after line 50 (C17)", async () => {
  /** @type {string[]} */ const rows = [];
  /** @type {string[][]} */ const want = [];
  for (let r = 1; r <= 120; r++) {
    const f = r % 10 === 0 ? ["", "", "", ""] : [r % 4 === 0 ? "" : `a${r}`, `b${r}`, r % 3 === 0 ? "" : `c${r}`, r % 7 === 0 ? `d${r}` : ""];
    rows.push(f.join(","));
    want.push(f);
  }
  const t = F.textOf(await csvEntry.text(enc(rows.join("\n") + "\n")));
  const lines = F.sheetOf(t).text.split("\n");
  const lineRows = F.sheetOf(t).lineRows;
  assert.equal(lines.length, lineRows.length);
  lines.forEach((line, i) => {
    const f = want[(lineRows[i] ?? 0) - 1];
    assert.ok(f, `row ${lineRows[i]}`);
    let last = f.length - 1;
    while (last >= 0 && f[last] === "") last--;
    assert.deepEqual(line.split("\t"), f.slice(0, last + 1), `row ${lineRows[i]}`);
  });
  const byCell = byCellOf(t);
  want.forEach((f, i) => f.forEach((v, c) => { assert.equal(byCell.get(`${"ABCD"[c]}${i + 1}`), v === "" ? undefined : v); }));
});

/* ------------------------------------------------------------------ R18 / G131e */

test("R18 the bytes cellsIn pulls are bounded by the window, not the offset: rows 699,998 to 700,000 of an 8.9 MiB file read no more than rows near the top (G131e)", async () => {
  /** @type {string[]} */ const lines = [];
  let size = 0;
  for (let i = 1; size < 8.9 * MIB; i++) { const l = `${i},r${i % 1000}\n`; lines.push(l); size += l.length; }
  const bytes = enc(lines.join(""));
  const rows = lines.length;
  assert.ok(rows > 700000, `rows ${rows}`);
  const { bytes: probe, meter } = counting(bytes);
  const parts = F.partsOf(await csvEntry.parts(probe));
  assert.ok(parts.accessPoints.length >= 8, `${parts.accessPoints.length} access points`);
  const pulledBy = /** @param {CellsQuery} query */ async (query) => { meter.n = 0; const r = await csvEntry.cellsIn(parts, query); return { r: F.rangeOf(r), n: meter.n }; };
  const top = await pulledBy({ fromRow: 5, toRow: 7 });
  const deep = await pulledBy({ fromRow: 699998, toRow: 700000 });
  assert.deepEqual(deep.r.cells.map((c) => c.value), ["699998", `r${699998 % 1000}`, "699999", `r${699999 % 1000}`, "700000", `r${700000 % 1000}`]);
  assert.deepEqual(top.r.cells.map((c) => c.value).slice(0, 2), ["5", "r5"]);
  assert.ok(deep.n <= 2 * MIB, `rows at 700,000 pulled ${deep.n} bytes, the window is ${MIB}`);
  assert.ok(deep.n <= 2 * Math.max(top.n, MIB), `bytes at the offset (${deep.n}) are bounded by the window, as at the top (${top.n})`);
  // every row of the file is reachable the same way and equals the whole read's cell
  for (const fromRow of [1, 2, 41000, 123457, rows - 1, rows]) {
    const r = F.rangeOf(await csvEntry.cellsIn(parts, { fromRow, toRow: fromRow }));
    assert.deepEqual(r.cells.map((c) => c.value), [String(fromRow), `r${fromRow % 1000}`], `row ${fromRow}`);
  }
});

test("R18 cellsIn from an access point equals the whole read for rows around every window edge, quoted line breaks and CRLF included (scaled window)", async () => {
  const { fields, bytes } = awkward(3000);
  const whole = F.cellsOf(await csvEntry.text(bytes));
  const byRow = new Map(/** @type {Array<[number, TypedCell[]]>} */ ([]));
  for (const c of whole) {
    const m = /\d+$/.exec(c.source.cell);
    assert.ok(m, c.source.cell);
    const n = Number(m[0]);
    let list = byRow.get(n);
    if (!list) { list = []; byRow.set(n, list); }
    list.push(c);
  }
  const parts = F.partsOf(await csvEntry.parts(bytes, { windowBytes: 20000 }));
  assert.ok(parts.accessPoints.length >= 5);
  for (const ap of parts.accessPoints) {
    for (const fromRow of [ap.row, ap.row + 1, ap.row + 2]) {
      const r = F.rangeOf(await csvEntry.cellsIn(parts, { fromRow, toRow: fromRow + 3 }));
      /** @type {TypedCell[]} */ const want = [];
      for (let n = fromRow; n <= Math.min(fromRow + 3, fields.length); n++) want.push(...(byRow.get(n) ?? []));
      assert.deepEqual(r.cells, want, `rows ${fromRow}-${fromRow + 3} after the access point at row ${ap.row}`);
    }
  }
});

test("R7 a 3,000-row five-column CSV with a title block and ragged rows reads with comma, five columns and its last mark in column A (cause 20); ragged alone and title alone read as before", async () => {
  const seed = "rw9-B-5c";
  const read = /** @param {SheetRecipe} recipe */ async (recipe) => F.textOf(await csvEntry.text(await generate(recipe).bytes()));
  const both = await read({ kind: "csv", seed, size: { rows: 3000, cols: 5 }, header: "title", ragged: true });
  assert.equal(both.dialect.delimiter, "comma", "every row ragged, a title block above: the delimiter is still the comma");
  assert.equal(F.sheetOf(both).usedCols, 5);
  assert.equal(F.sheetOf(both).usedRows, 3003);
  const last = F.cellsOf(both).find((c) => c.value === `${seed}-R3003-C1`);
  assert.ok(last, "the last mark is read");
  assert.equal(last.source.cell, "A3003", "in column A of its row");
  const row3003 = F.cellsOf(both).filter((c) => /\D3003$/.test(c.source.cell));
  assert.equal(row3003.length, 5, "a five-field row");
  const ragged = await read({ kind: "csv", seed, size: { rows: 3000, cols: 5 }, header: "one", ragged: true });
  assert.equal(ragged.dialect.delimiter, "comma");
  assert.equal(F.sheetOf(ragged).usedCols, 5);
  const title = await read({ kind: "csv", seed, size: { rows: 3000, cols: 5 }, header: "title" });
  assert.equal(title.dialect.delimiter, "comma");
  assert.equal(F.sheetOf(title).usedCols, 5);
  assert.equal(F.sheetOf(title).usedRows, 3003);
});
