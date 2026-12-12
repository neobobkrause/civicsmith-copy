/* retrieval-browse, T37 (T37-13; N758, N759; K2118, K2122, K2197), at the module's interface: a `.docx` table's paragraphs
 * found by its cells' `paras` (R2), a vertically merged table included and an ordinal naming no paragraph unit passed
 * over; and a fact recorded at one cell of a found column named on that column's result (R1's `recorded`, through
 * content's `extentRelation`, its R6 as T37-10 left it).
 *
 * Each `.docx` is read from its bytes by `extraction`'s own read (office-readers R11's cells with their `paras`,
 * carried by reading-pipeline R28; the text units as the reading's), held here as extraction holds a reading. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { RECORDED_BY_MODULES } from "../../../src/retrieval-browse/index.mjs";
import { canonicalExtent } from "../../../src/content/index.mjs";
import { fresh, hold, doc, docx, wp, wr } from "../extraction/fixture.mjs";
import { namingInRefused } from "../entities/fixtures.mjs";

/** @import { World, Capture } from './fixture.mjs' */
/** @import { FindArgs, FindAnswer, FindFound } from '../../../src/retrieval-browse/find.mjs' */
/** @import { KindAnswer, FindItem } from '../../../src/retrieval-browse/findin.mjs' */
/** @import { Recorder } from '../../../src/retrieval-browse/marks.mjs' */
/** @import { Deps } from '../../../src/retrieval-browse/index.mjs' */

/** `x`, or a throw naming `what` where it is absent: a test reading a member that is not there fails loudly, as before.
 *  @template T @param {T | null | undefined} x @param {string} what @returns {T} */
function must(x, what) { if (x === null || x === undefined) throw new Error(`absent: ${what}`); return x; }
/** A find's answer that found, or a throw carrying the refusal. @param {FindAnswer} a @returns {FindFound} */
function found(a) { if (a.ok !== true) throw new Error(JSON.stringify(a)); return a; }

const DOCX_CT = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** A fact a stand-in recording module holds: its capture, extent and record. @typedef {{capture: string, extent: {kind: string, [member: string]: string | number}, record: string}} RecordedRow */
/** A recording module's read as events R49 states it, over `rows` `{capture, extent, record}`.
 *  @param {string} module @param {RecordedRow[]} [rows] @returns {Recorder} */
function recorder(module, rows = []) {
  return {
    recordedBy(a) {
      const items = rows.filter((r) => r.capture === a.captureSha)
        .map((r) => ({ module, record: r.record, kind: "money_fact", field: "source", extent: JSON.parse(must(canonicalExtent(r.extent), "the canonical extent")),
                       relation: null, by: V("ann"), at: "2026-10-08T00:00:00Z", withdrawn: false }));
      return { ok: true, module, capture_sha: a.captureSha, items, truncated: false };
    },
  };
}
/** @returns {{[module: string]: Recorder}} */
const quiet = () => Object.fromEntries(RECORDED_BY_MODULES.map((m) => [m, recorder(m)]));

/** A world with `read`, a reading's writer. @typedef {World & {read: (cap: Capture, bundleId: string, extra?: {[member: string]: unknown}) => void}} T37World */
/** @param {{[module: string]: Recorder}} [recorders] @returns {T37World} */
function corpus(recorders = quiet()) {
  const w = world({ deps: { recorders } });
  /** @param {Capture} cap @param {string} bundleId @param {{[member: string]: unknown}} [extra] */
  const read = (cap, bundleId, extra = {}) => { w.st.sql.exec(`INSERT OR REPLACE INTO readings (capture_sha, bundle_id, content_type,
      reader_version, found, entity_count, reading, at) VALUES (?,?,?,1,0,0,?,?)`, cap.sha, bundleId, "generic",
    JSON.stringify({ content_type: "generic", entities: [], ...extra }), "2026-10-08T00:00:00Z"); };
  return Object.assign(w, { read });
}

/* What this test reads of the .docx reading extraction's read answers (reading-pipeline's answer states no type): a cell's
   address and the ordinals of its paragraphs (office-readers R11's `paras`), and a text unit's seq, words and extent. */
/** @typedef {{source: {cell: string}, paras?: number[]}} DocxCell */
/** @typedef {{[table: string]: DocxCell[]}} DocxCells */
/** @typedef {{seq: number, text: string, extent: {kind: string, para?: number}}} DocxUnit */
/* reading-pipeline states a reading's cells, and a text unit's extent's members, `unknown`: the test decodes the parts it
   reads (a cell's address and its paragraphs' ordinals; a unit's paragraph ordinal), keeping every other member as read,
   and failing on any other shape. */
/** @param {unknown} v @returns {v is { readonly [member: string]: unknown }} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is number[]} */
const isOrdinals = (v) => Array.isArray(v) && v.every((n) => typeof n === "number");
/** @param {unknown} v @returns {DocxCell} */
const docxCell = (v) => {
  const bad = () => new Error(`not a .docx cell: ${JSON.stringify(v)}`);
  if (!isObj(v)) throw bad();
  const source = v.source;
  if (!isObj(source)) throw bad();
  const cell = source.cell;
  const paras = v.paras;
  if (typeof cell !== "string" || (paras !== undefined && !isOrdinals(paras))) throw bad();
  return paras === undefined ? { ...v, source: { ...source, cell } } : { ...v, source: { ...source, cell }, paras };
};
/** @param {{ readonly [name: string]: ReadonlyArray<unknown> | null }} cells @returns {DocxCells} */
const docxCells = (cells) => Object.fromEntries(Object.entries(cells).map(([name, list]) => [name, must(list, name).map(docxCell)]));
/** @param {T37World} w @param {string} bundleId @param {string} body
 *  @returns {Promise<{cap: Capture, cells: DocxCells, units: DocxUnit[]}>} */
async function heldDocx(w, bundleId, body) {
  const x = fresh();
  const bytes = docx(body);
  const digest = await hold(x.evidence, bytes);
  const r = await x.x.read(doc({ digest, bytes: bytes.length, ct: DOCX_CT, format: "docx", headers: [["content-type", DOCX_CT]] }));
  const real = w.cap(`${bundleId}.docx`, `docx bytes of ${bundleId}`);
  w.doc(bundleId, {}, { captures: [real] });
  const cells = must(must(r.reading, "the reading").cells, "the reading's cells");
  const units = must(r.text_units, "the reading's text units");
  w.read(real, bundleId, { cells });
  for (const u of units) w.unit(real.sha, bundleId, u.seq, u.text, u.extent);
  return { cap: real, cells: docxCells(cells),
           units: units.map((u) => ({ seq: u.seq, text: u.text,
                                      extent: typeof u.extent.para === "number" ? { kind: u.extent.kind, para: u.extent.para } : { kind: u.extent.kind } })) };
}

/* A cell: its paragraphs, and `vm` "restart" or "cont" for a vertically merged one. */
/** @param {string | string[]} paras @param {string} [vm] */
const tc = (paras, vm) => `<w:tc>${vm ? `<w:tcPr><w:vMerge${vm === "restart" ? ' w:val="restart"' : ""}/></w:tcPr>` : ""}`
  + `${(Array.isArray(paras) ? paras : [paras]).map((t) => (t ? wp(wr(t)) : "<w:p/>")).join("")}</w:tc>`;
/** @param {string[][]} rows */
const tbl = (rows) => `<w:tbl><w:tblGrid>${must(rows[0], "the first row").map(() => "<w:gridCol/>").join("")}</w:tblGrid>`
  + rows.map((r) => `<w:tr>${r.join("")}</w:tr>`).join("") + "</w:tbl>";

/** @param {World} w @param {FindArgs} args @returns {FindAnswer} */
const find = (w, args) => w.rb.findIn({ viewer: V("vera"), ...args });
/** The kind's answer, or a throw. @param {FindAnswer} ans @param {string} k @returns {KindAnswer} */
const kindOf = (ans, k) => must(found(ans).kinds.find((x) => x.kind === k), `kind ${k}`);
/** @param {FindItem} i */
const show = (i) => (i.table ? ["table", i.words, i.table.column, i.table.rows, i.table.extent]
                              : ["para", i.as_read, must(i.extent, "the extent").kind, must(i.extent, "the extent").para]);
/** @param {DocxUnit[]} units @param {string} text */
const paraOf = (units, text) => must(units.find((u) => u.text === text), `the unit "${text}"`).extent.para;
/** The unit `n` from the end's paragraph ordinal. @param {DocxUnit[]} units @param {number} n */
const paraAt = (units, n) => must(units.at(n), `the unit at ${n}`).extent.para;
/** The cell at `ref` of the reading's first table, or a throw. @param {DocxCells} cells @param {string} ref @returns {DocxCell} */
const cellAt = (cells, ref) => must(must(cells["table 1"], "table 1").find((c) => c.source.cell === ref), `the cell ${ref}`);

test("R2 (N758; K2118): a vertically merged .docx table — its amount and date columns are each one result, exactly the paragraphs of the cells they took are left out (found by the cells' paras), and every other paragraph is matched, one whose text equals a column's cell included", async () => {
  const w = corpus();
  const body = tbl([
    [tc("Paid on"), tc("Amount ($)"), tc("Note")],
    [tc("2026-03-01"), tc("$1,250.00"), tc("Hall rental", "restart")],
    [tc("2026-04-15"), tc("$312.50"), tc("$20 deposit", "cont")],
    [tc("March 9, 2026"), tc("$40"), tc("Refund")]])
    + wp(wr("$1,250.00")) + wp(wr("2026-04-15"));
  const { cap, cells, units } = await heldDocx(w, "INFO-VM", body);
  /* The fixture is what the old line match could not read: the merged cell's paragraphs are not one run. */
  const merged = cellAt(cells, "C2");
  assert.deepEqual(merged.paras, [paraOf(units, "Hall rental"), paraOf(units, "$20 deposit")]);
  const mergedParas = must(merged.paras, "the merged cell's paras");
  assert.ok(must(mergedParas[1], "the second para") - must(mergedParas[0], "the first para") > 1, "the merged cell's paragraphs are apart in reading order");
  const ans = find(w, { scope: { capture: cap.sha }, kinds: ["money", "dates"] });
  assert.deepEqual(kindOf(ans, "money").items.map(show), [
    ["para", "$20", "doc-para", paraOf(units, "$20 deposit")],
    ["para", "$1,250.00", "doc-para", paraAt(units, -2)],
    ["table", "Amount ($)", "B", 3, { kind: "doc-table", table: 0 }]],
    "the column once; the merged cell's amount and the body's copy of a column cell found as paragraphs");
  assert.deepEqual(kindOf(ans, "dates").items.map(show), [
    ["para", "2026-04-15", "doc-para", paraAt(units, -1)],
    ["table", "Paid on", "A", 3, { kind: "doc-table", table: 0 }]]);
  /* A merged cell inside a taken column: the restart cell's paragraph is the cell's, left out by its paras, and the
     body's paragraph of the same text found. */
  const w2 = corpus();
  const { cap: c2, cells: k2, units: u2 } = await heldDocx(w2, "INFO-VM2", tbl([
    [tc("Fee"), tc("Note")],
    [tc("$7", "restart"), tc("first")],
    [tc("", "cont"), tc("second, $3")],
    [tc("$9"), tc("third")]]) + wp(wr("$7")));
  assert.deepEqual(cellAt(k2, "A2").paras, [must(u2.find((u) => u.text === "$7"), "the unit $7").extent.para]);
  assert.deepEqual(kindOf(find(w2, { scope: { capture: c2.sha }, kinds: ["money"] }), "money").items.map(show), [
    ["para", "$3", "doc-para", paraOf(u2, "second, $3")],
    ["para", "$7", "doc-para", paraAt(u2, -1)],
    ["table", "Fee", "A", 2, { kind: "doc-table", table: 0 }]]);
});

test("R2 (N758; K2197): a cell's paras ordinal naming no doc-para unit — a whitespace-only paragraph, or one the wire bound dropped — is passed over: never an error, never matched to another paragraph; a cell naming no paras (a pre-N758 reading, K2202) names no paragraph, the column result unchanged", async () => {
  const w = corpus();
  const { cap, cells, units } = await heldDocx(w, "INFO-WS", tbl([
    [tc("Amount (USD)"), tc("Payee")],
    [tc(["   ", "$5"]), tc("Hall")],
    [tc("$6"), tc("Chairs")]]) + wp(wr("$6")) + wp(wr("$5")));
  const cell = cellAt(cells, "A2");
  const held = new Set(units.map((u) => u.extent.para));
  assert.equal(must(cell.paras, "the cell's paras").length, 2);
  assert.ok(!held.has(must(cell.paras, "the cell's paras")[0]), "the whitespace-only paragraph has no unit");
  /** @param {DocxUnit[]} u */
  const expect = (u) => [["para", "$6", "doc-para", paraAt(u, -2)], ["para", "$5", "doc-para", paraAt(u, -1)],
                         ["table", "Amount (USD)", "A", 2, { kind: "doc-table", table: 0 }]];
  const ans = find(w, { scope: { capture: cap.sha }, kinds: ["money"] });
  assert.equal(ans.ok, true);
  assert.deepEqual(kindOf(ans, "money").items.map(show), expect(units));
  /* The wire bound dropped the unit of B3's "$6" cell: its ordinal names nothing, and the body's "$6" is still found. */
  const dropped = must(cellAt(cells, "A3").paras, "the cell's paras")[0];
  const seq = must(units.find((u) => u.extent.para === dropped), "the dropped unit").seq;
  w.st.sql.exec(`DELETE FROM capture_text WHERE capture_sha = ? AND seq = ?`, cap.sha, seq);
  const again = find(w, { scope: { capture: cap.sha }, kinds: ["money"] });
  assert.equal(again.ok, true);
  assert.deepEqual(kindOf(again, "money").items.map(show), expect(units));
  /* A cell naming no paras at all (a reading made before N758) names no paragraph: its own is matched as one. */
  /* A copy of the cells with every first-table cell's `paras` left out, as a JSON copy with them deleted holds them. */
  const old = { ...cells, "table 1": must(cells["table 1"], "table 1").map(({ paras, ...c }) => c) };
  w.read(cap, "INFO-WS", { cells: old });
  const legacy = kindOf(find(w, { scope: { capture: cap.sha }, kinds: ["money"] }), "money").items.map(show);
  assert.deepEqual(legacy.filter((i) => i[0] === "table"), [["table", "Amount (USD)", "A", 2, { kind: "doc-table", table: 0 }]]);
  assert.deepEqual(legacy.filter((i) => i[0] === "para").map((i) => i[1]), ["$5", "$6", "$5"]);
});

test("R1 (N759; K2122): a fact recorded at one cell of a found column — a sheet's or a .docx table's — is named on that column's result, relation narrower (content.extentRelation); a cell of another column, sheet or table is not, and the whole table or range is same", async () => {
  const w0 = world();
  const xsha = w0.cap("book.xlsx", "x").sha, dsha = w0.cap("INFO-DT.docx", "docx bytes of INFO-DT").sha;
  const rec = quiet();
  rec.money = recorder("money", [
    { capture: xsha, extent: { kind: "sheet-cell", sheet: "S", cell: "B3" }, record: "MF-CELL" },
    { capture: xsha, extent: { kind: "sheet-range", sheet: "S", range: "B2:B4" }, record: "MF-RANGE" },
    { capture: xsha, extent: { kind: "sheet-cell", sheet: "S", cell: "A3" }, record: "MF-OTHER-COL" },
    { capture: xsha, extent: { kind: "sheet-cell", sheet: "T", cell: "B3" }, record: "MF-OTHER-SHEET" },
    { capture: dsha, extent: { kind: "doc-table", table: 0, cell: "B2" }, record: "MF-DOC-CELL" },
    { capture: dsha, extent: { kind: "doc-table", table: 0 }, record: "MF-DOC-TABLE" },
    { capture: dsha, extent: { kind: "doc-table", table: 1, cell: "A1" }, record: "MF-DOC-OTHER" }]);
  const w = corpus(rec);
  /** @param {string} c @param {string} value @param {string} type */
  const cell = (c, value, type) => ({ source: { kind: "sheet-cell", ref: `S!${c}`, sheet: "S", cell: c }, value, type,
                                      declared: null, cached: null, formula: null });
  const x = w.cap("book.xlsx", "x");
  w.doc("INFO-X", {}, { captures: [x] });
  w.read(x, "INFO-X", { cells: { S: [cell("A1", "Item", "text"), cell("B1", "Cost (USD)", "text"),
    cell("A2", "Paving", "text"), cell("B2", "5", "number"), cell("A3", "Lights", "text"), cell("B3", "7", "number"),
    cell("A4", "Signs", "text"), cell("B4", "9", "number")] } });
  /** @param {FindAnswer} ans */
  const named = (ans) => kindOf(ans, "money").items.filter((i) => i.table)
    .map((i) => [must(i.table, "the table").extent, must(i.recorded, "recorded").map((r) => [r.record, r.relation])]);
  assert.deepEqual(named(find(w, { scope: { capture: x.sha }, kinds: ["money"] })), [
    [{ kind: "sheet-range", sheet: "S", range: "B2:B4" }, [["MF-CELL", "narrower"], ["MF-RANGE", "same"]]]]);
  const { cap: d } = await heldDocx(w, "INFO-DT", tbl([[tc("Item"), tc("Cost ($)")], [tc("Paving"), tc("$5")], [tc("Lights"), tc("$7")]])
    + tbl([[tc("Other")]]));
  assert.equal(d.sha, dsha);
  assert.deepEqual(named(find(w, { scope: { capture: d.sha }, kinds: ["money"] })), [
    [{ kind: "doc-table", table: 0 }, [["MF-DOC-CELL", "narrower"], ["MF-DOC-TABLE", "same"]]]]);
});

/* Flaws found in this job (T37-13), fixed in this module. */
/** @param {Deps} [deps] */
function plain(deps = {}) {
  const w = world({ deps: { recorders: quiet(), ...deps } });
  const c = w.cap("a.pdf", "a bytes");
  w.doc("INFO-A", {}, { captures: [c] });
  w.reading(c.sha, "INFO-A");
  w.unit(c.sha, "INFO-A", 0, "The Clerk shall pay $5 on March 5, 2026.");
  return { w, c };
}

test("R1 (DEC-98): people — when the followed people and offices cannot be read (no entities, or its read refuses), each read capture is in not_read with why, never \"Nothing here\"", () => {
  const refusal = namingInRefused(); // entities' real namingIn refusal
  for (const entities of [null, { namingIn: () => refusal }]) {
    const { w, c } = plain({ entities });
    const k = kindOf(find(w, { scope: { capture: c.sha }, kinds: ["people"] }), "people");
    assert.deepEqual([k.nothing, k.items, k.not_read.map((x) => x.capture_sha)], [false, [], [c.sha]]);
    assert.match(must(k.not_read[0], "the unread capture").why, /followed people and offices could not be read/);
  }
});

test("R3: a reading whose language names an inherited property of an object (constructor, toString) has no matcher set — not_read, never a throw", () => {
  const { w, c } = plain();
  for (const language of ["constructor", "toString", "__proto__"]) {
    w.st.sql.exec(`UPDATE readings SET reading = ? WHERE capture_sha = ?`, JSON.stringify({ language }), c.sha);
    const ans = find(w, { scope: { capture: c.sha }, kinds: ["money", "dates", "requirements"] });
    assert.equal(ans.ok, true);
    for (const k of ans.kinds) assert.deepEqual([k.nothing, k.not_read.map((x) => x.why)], [false, [`no matcher for ${language.toLowerCase()} yet`]], language);
  }
});

test("R2, R1 (DEC-98): requirements — a reading holding typed cells and no text unit is in not_read, never \"Nothing here\"", () => {
  const { w } = plain();
  const x = w.cap("book.xlsx", "x");
  w.doc("INFO-X", {}, { captures: [x] });
  w.st.sql.exec(`INSERT INTO readings (capture_sha, bundle_id, content_type, reader_version, found, entity_count, reading, at)
                 VALUES (?,?,'generic',1,0,0,?,'t')`, x.sha, "INFO-X",
    JSON.stringify({ cells: { S: [{ source: { kind: "sheet-cell", sheet: "S", cell: "A1" }, value: "The Clerk shall pay.", type: "text" }] } }));
  const k = kindOf(find(w, { scope: { capture: x.sha }, kinds: ["requirements"] }), "requirements");
  assert.deepEqual([k.nothing, k.not_read.map((n) => n.capture_sha)], [false, [x.sha]]);
  assert.match(must(k.not_read[0], "the unread capture").why, /no text/);
});
