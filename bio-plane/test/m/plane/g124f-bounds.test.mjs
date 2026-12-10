/* plane G124f (fix round 9; S-9, P8; corpus R set, plan section 7 item 3; K4426 "Still MISSING" row 2): the heavy spreadsheet kinds at their ALPHA bounds, through plane's shape runner (the real plane in a
   child under the one cap convention and the platform's value limit), each file read to its end by the ledger. Every figure is read from `READ_BOUNDS` by `boundOf` (never a literal here); a case is a file whose
   figure is exactly `bound - 2`, `bound` or `bound + 1`, made by `shape/exact-gen.mjs` (the declared uncompressed text-part bytes of an XLSX's sheet or an ODS's content.xml, or the file's own bytes, to the byte).
     C03  bound - 2   read whole              C04  the bound   read whole              C05  bound + 1   REFUSED, stated with its size and its limit (the figures, not a sentence about a "region")
     C06  a 30,000,000 B XLSX of 1,048,576 rows (over the whole-read ceiling): refused with size and limit
     C07  1,048,576 rows x one narrow column, no row or cell references (the only way such a sheet stays under the declared-text bound): read whole, or refused with size and limit      C08  1,048,577 rows: the same
     C07r, C08r  the same rows WITH references: over the declared-text bound, refused with size and limit
     X05  a 33 MiB declared XLSX (the walker's 236,709-row file's size): refused with size and limit, never "undecodable" (S-8)
   The three bounds: an XLSX's declared text (`xlsx.declared_text`), an ODS's declared content.xml (`ods.content_xml`), and the entry's whole-read ceiling in file bytes (`pdf.bytes`, read by `wholeReadRow`).
   A refusal passes only with a numeric `size` equal to the file's figure and `bound` equal to the table's, and the member's sentence (the reading's `why`/`basis`) holding both figures and not the word "undecodable".
   Counts, never clocks (R-CLOCK). HEAVY: run alone. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { shapeRun, capFor, report } from "./shape/harness.mjs";
import { exactFile } from "./shape/exact-gen.mjs";
import { whole, refused } from "./shape/reading-judge.mjs";
import { boundOf } from "../../../src/read-bounds.mjs";
/** @import { ExactRecipe } from "./shape/exact-gen.mjs" */
/** @import { ShapeRun, DoneEvent } from "./shape/harness.mjs" */

/** A bound's ladder: the kind of file, the bound (read from the table), and which figure of the file meets it.
 *  @typedef {{kind: string, bound: number, figure: string}} BoundCase */
/** The run's end, read as `r.done` was: none throws the `TypeError` reading its member threw. @param {ShapeRun} r @returns {DoneEvent} */
const done = (r) => { if (r.done === null) throw new TypeError("Cannot read properties of null (reading 'units')"); return r.done; };

const MiB = 1048576;
/* each bound's ladder by its name, in the table's order */
/** @type {Map<string, BoundCase>} */
const BOUNDS = new Map([
  ["xlsx declared text", { kind: "xlsx", bound: boundOf("xlsx", "declared_text"), figure: "declared" }],
  ["ods declared content.xml", { kind: "ods", bound: boundOf("ods", "content_xml"), figure: "declared" }],
  ["entry file bytes", { kind: "xlsx", bound: boundOf("pdf", "bytes"), figure: "file" }],
]);
/** A ladder by its name; one not in the table throws. @param {string} name @returns {BoundCase} */
const ladder = (name) => { const c = BOUNDS.get(name); if (c === undefined) throw new TypeError(`no bound named ${name}`); return c; };
/** @param {ExactRecipe} rec */
async function read(rec) {
  const f = await exactFile(rec);
  const r = await shapeRun({ doc: { kind: "file", path: f.path, bytes: f.bytes, name: f.name, type: f.type, marks: [] }, maxTicks: 400, pageAll: false }, { capMB: capFor(Math.min(f.bytes, 2 * MiB) / MiB) });
  console.log(report(`${JSON.stringify(rec)} -> ${f.bytes} B file, ${f.rows} rows`, r));
  return { f, r };
}
/* each ladder's three cases, named in full: the bound in each name is the table's (`boundOf`), as the case reads it */
/** The file of a ladder whose figure is `n`. @param {BoundCase} c @param {number} n @returns {ExactRecipe} */
const rec = ({ kind, figure }, n) => {
  if (figure === "declared") return { kind, declared: n };
  return { kind, declared: 1_000_000, padTo: n };
};
/** C03: the bound less two, read whole. @param {string} name */
const c03 = (name) => async () => { const { bound } = ladder(name); const { r } = await read(rec(ladder(name), bound - 2)); whole(r, `C03 ${name}`); };
/** C04: the bound itself, read whole. @param {string} name */
const c04 = (name) => async () => { const { bound } = ladder(name); const { r } = await read(rec(ladder(name), bound)); whole(r, `C04 ${name}`); };
/** C05: the bound and one, refused with its size and its limit. @param {string} name */
const c05 = (name) => async () => { const { bound } = ladder(name); const { r } = await read(rec(ladder(name), bound + 1)); refused(r, `C05 ${name}`, bound + 1, bound); };
test("G124f SHEET C03 xlsx declared text: 33554432 - 2 is read whole", { timeout: 1_800_000 }, c03("xlsx declared text"));
test("G124f SHEET C04 xlsx declared text: the bound 33554432 itself is read whole", { timeout: 1_800_000 }, c04("xlsx declared text"));
test("G124f SHEET C05 xlsx declared text: 33554432 + 1 is refused with its size and its limit", { timeout: 1_800_000 }, c05("xlsx declared text"));
test("G124f SHEET C03 ods declared content.xml: 20971520 - 2 is read whole", { timeout: 1_800_000 }, c03("ods declared content.xml"));
test("G124f SHEET C04 ods declared content.xml: the bound 20971520 itself is read whole", { timeout: 1_800_000 }, c04("ods declared content.xml"));
test("G124f SHEET C05 ods declared content.xml: 20971520 + 1 is refused with its size and its limit", { timeout: 1_800_000 }, c05("ods declared content.xml"));
test("G124f SHEET C03 entry file bytes: 25165824 - 2 is read whole", { timeout: 1_800_000 }, c03("entry file bytes"));
test("G124f SHEET C04 entry file bytes: the bound 25165824 itself is read whole", { timeout: 1_800_000 }, c04("entry file bytes"));
test("G124f SHEET C05 entry file bytes: 25165824 + 1 is refused with its size and its limit", { timeout: 1_800_000 }, c05("entry file bytes"));

test("G124f SHEET C06: a 30,000,000 B XLSX of 1,048,576 narrow rows is refused with its size and the entry's limit", { timeout: 1_800_000 }, async () => {
  const { f, r } = await read({ kind: "xlsx", declared: null, narrow: true, rows: 1_048_576, padTo: 30_000_000 });
  assert.equal(f.bytes, 30_000_000); assert.ok(f.bytes > boundOf("pdf", "bytes"), "the file is over the whole-read ceiling");
  refused(r, "C06", f.bytes, boundOf("pdf", "bytes"));
});

/** C07 and C08: `rows` rows of one narrow column, read whole or refused with size and limit. @param {string} id @param {number} rows */
const narrowRows = (id, rows) => async () => {
    const { f, r } = await read({ kind: "xlsx", declared: null, narrow: true, rows });
    assert.equal(f.rows, rows);
    assert.equal(r.died, false, r.error || r.stderr);
    const g = r.reading; assert.ok(g, "no reading was made");
    if (g.refusal) refused(r, id, Number(g.refusal.size), Number(g.refusal.bound)); else whole(r, id);
    console.log(`${id}: ${g.refusal ? "REFUSED " + JSON.stringify(g.refusal) : "READ WHOLE, " + g.total + " characters"} (declared ${f.declared} B)`);
  };
test("G124f SHEET C07: 1048576 rows x one narrow column (XLSX) is read whole or refused with its size and limit", { timeout: 1_800_000 }, narrowRows("C07", 1_048_576));
test("G124f SHEET C08: 1048577 rows x one narrow column (XLSX) is read whole or refused with its size and limit", { timeout: 1_800_000 }, narrowRows("C08", 1_048_577));

/* the same ladder with the row and cell references every writer puts in (an XLSX of 1,048,576 rows is then over the declared-text bound at about 48 MB, so the heavy kind is refused for its bytes, with size and limit) */
/** C07r and C08r: the same rows with references, refused with the declared size and the xlsx limit. @param {string} id @param {number} rows */
const refRows = (id, rows) => async () => {
    const { f, r } = await read({ kind: "xlsx", declared: null, narrow: "refs", rows });
    assert.equal(f.rows, rows);
    assert.ok(f.declared > boundOf("xlsx", "declared_text"), `the sheet declares ${f.declared} B, over the xlsx bound`);
    refused(r, id, f.declared, boundOf("xlsx", "declared_text"));
  };
test("G124f SHEET C07r: 1048576 rows x one narrow column with references (XLSX) is refused with its declared size and the xlsx limit", { timeout: 1_800_000 }, refRows("C07r", 1_048_576));
test("G124f SHEET C08r: 1048577 rows x one narrow column with references (XLSX) is refused with its declared size and the xlsx limit", { timeout: 1_800_000 }, refRows("C08r", 1_048_577));

/* PRODUCT FINDING F1 (corpus-1-T51.md): the smallest case of C07/C08. A workbook whose rows and cells carry no `r` attribute (optional in the format; test-support's `no-r` file) is read by the XLSX entry (`text()`: 2,000 cells) yet the
   reading is `none`, no unit, no statement: `formats-xlsx.mjs:764` advances `usedRows` only for a row with an integer `r`, so the sheet's used range is empty and no block is made. */
test("G124f finding F1: a 1,000-row workbook without row and cell references is read whole, never recorded as an empty reading", { timeout: 600_000 }, async () => {
  const { r } = await read({ kind: "xlsx", declared: null, narrow: true, rows: 1000 });
  whole(r, "F1");
  assert.ok(done(r).units > 0, "F1: the reading holds units");
});

test("G124f SHEET X05: a 33 MiB declared XLSX is refused with its size and limit, never worded 'undecodable' (S-8)", { timeout: 1_800_000 }, async () => {
  const declared = 33 * MiB, bound = boundOf("xlsx", "declared_text");
  assert.ok(declared > bound, "33 MiB is over the table's xlsx bound");
  const { r } = await read({ kind: "xlsx", declared });
  refused(r, "X05", declared, bound);
});
