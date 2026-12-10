/* E3, the platform-shape harness (K4597 E3; fix round 6 plan; K4426 (4)): the REAL plane `Store` (every module it composes real, as
 * `plane/fixture.mjs` builds it) in a CHILD node process whose old space is the object's 128 MB less what the file's bytes take, so
 * the plane's own idle heap (73-103 MB) is inside the cap and there is no "idle +" slack (as `reading-pipeline/pdf-pieces.test.mjs`).
 * A document is fed by the member's real path (`captureOf(ctx).uploadCapture`, then the capture screen's promotion, then the
 * door's `pendingadd`), and the ledger's alarm is driven tick by tick to the end. Per tick it reports wall ms, peak heap + array
 * buffers, the ledger's rows and the text rows written; whether the child died (heap out of memory, a signal) is the parent's answer.
 *
 * USE (from a probe or test; the parent never loads the plane):
 *   import { shapeRun, capFor, textDoc, csvDoc, pdfDoc } from "./harness.mjs";
 *   const r = await shapeRun({ doc: textDoc(12_000_060) }, { capMB: capFor(11.44) });      // capFor(MiB the bytes take in the object)
 *   r.died        // true: no `done` line (the child was killed: out of memory, or a throw); r.signal / r.code / r.stderr say how
 *   r.ticks[]     // { n, ms, peakMB, aboveBaseMB, rows:[{kind,attempts,interrupted,final_why,last_why,last_ms,last_mem}], units, left }
 *   r.done        // { ticks, totalMs, units, state, found:{term:fts rows}, search:{term:{total,hits}}, extents, last } (SQL only: no text is loaded to make it)
 *   r.reading     // then the member's own `op=reading` on the finished reading (extraction `readingFor`): { unitsInAnswer, answerBytes, ms, peakMB, more, read_through, total, completeness, basis };
 *                 // r.readingDied: the child died asking it (spec `readingFor: false` skips it)
 *   r.pages       // then every later page by `next`: { pages, units, largestBytes, peakMB }; r.pagingDied: the child died paging (spec `pageAll: false` skips it)
 *   report(label, r)  the run as text, one line a tick
 *   spec.faults   // G123c, the fault injectors, each at a tick number: { leakAt, leakMB (a buffer held inside the tick), storeFailAt (writes refused for that tick), entryThrowsAt (the reading owner throws at its entry),
 *                 // objectGoneAt (the evidence object deleted), killAt + killAfterSql (the object dies after that many statements; a new one is built over the same storage), restartAt (as a deploy would),
 *                 // pokeAfterRestart (one ordinary request after the restart; the tick's `poked` says whether the alarm was armed before and after) }; a tick's `injected` lists what acted, `counts` what it did
 *   r.fed         // { sha, bytes, parts, keep_pending, uploadMs, idleMB, ... } (the feed, before the first tick)
 * SPEC (G41 adds `readingEachTick: true` (the member's `readingFor` stated at every tick), `cellsOf: true` (extraction's `cellsOf` of the last row, the generator's cells expected); the child runs under TEST-SUPPORT #9's
 *        preload (`SHIM`, env BIO_PLATFORM_SHIM overrides), so a bound value over 2,098,176 B throws as on the platform, and `r.largestStored` / `r.overBound` say the largest stored value against 1 MiB; `xlsxRowsDoc(rows)` is a streamed workbook):
 *        { doc, feed: "upload" (default; uploadCapture) | "held" (bytes put directly, as l77-size-child), fault: null | {remote:true},
 *         keepLater: "ledger" (the whole is not made inside the request, so a file over 32 MiB leaves a `keep` row for the ledger), maxTicks: 120, search: ["term", ...], marks: ["term", ...] (fts terms to count at the end) }.
 *   textDoc(bytes)   a no-blank-line text of 100-byte lines ending ENDMARKER, exactly `bytes` long (12,000,060 is the walker's)
 *   csvDoc(bytes)    a CSV of about `bytes` whose last row carries LASTROWMARK
 *   pdfDoc(path)     a PDF file on disk, streamed in
 * FAULT: `{remote:true}` makes the door's FIRST call on the first stub throw an error carrying `remote: true`, and that stub stays
 * broken (it throws on every later call), as a reset object's stub does (capture `g27-reset.probe.mjs`); the door's reader then takes a
 * fresh stub and tries once more (G27). `r.fed.door` says how many stubs were made and how many calls threw.
 * LIMITS, said once: old space is capped, the semi-space is 2 MB (as pdf-pieces) and array buffers are outside old space, so the
 * harness reports `peakMB` = heap + array buffers less the stand-in bucket's own bytes (R2 holds those, not the object), sampled every
 * 2 ms: a synchronous stretch longer than that is not sampled, but a child that outgrows its cap dies, which is the check. node:sqlite's
 * own memory is native and in neither figure (`peakRssMB` is reported beside, whole process, for scale). Node has no CPU limit and
 * workerd freezes `Date.now()` in the object (R-CLOCK): `ms` here is node's wall time, the compute cost, not the platform's.
 * Run: node harness.mjs --child '<spec json>'   (the parent does this; one JSON line per event on stdout). */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { statSync, existsSync } from "node:fs";
import { generate as sheetGenerate, truthOf as sheetTruthOf } from "../../../sheetgen.mjs";   /* test-support's seeded generator (G123d, G123e): the harness writes no sheet of its own */
import { g44Plan, xlsxFile, odsFile, bytesOfStream } from "./g44-gen.mjs";
/** @import { SheetRecipe, SheetTruth } from "../../../sheetgen.mjs" */
/** @import { EvidenceBytes } from "../../../../src/record-core/index.mjs" */
/** @import { UploadDocument } from "../../../../src/capture/index.mjs" */
/** @import { Completeness, HeldCells } from "../../../../src/extraction/index.mjs" */
/** @import { SqlValue, FixtureRow } from "../fixture.mjs" */

/**
 * The plan of a G44 file, as `g44-gen.mjs`'s `g44Plan` makes it: rows a sheet, sheets, cells and the declared bytes.
 * @typedef {{rows: number, sheets: number, cells: number, declaredBytes: number}} G44Plan
 */
/**
 * A document the harness feeds the plane (a spec's `doc`): its kind, its length, name and type, the marks counted at the end, and what
 * makes it: a file on disk (`path`; `pages` for a synthetic PDF), sheetgen's recipe (`recipe`, with the generator's mark rows, last row
 * and header rows), or a G44 plan held directly (`held`, `plan`, `format`).
 * @typedef {{kind: string, bytes: number, name: string, type: string, marks?: (string | null)[], path?: string, pages?: number, recipe?: SheetRecipe,
 *   markRows?: {[mark: string]: number}, lastRow?: number, headerRows?: number, held?: boolean, plan?: G44Plan | null, format?: string}} ShapeDoc
 */
/**
 * An op asked of the real door on the held file: its name, a label for the report, its path and body ("$SHA", "$PROJECT", "$DOC" and
 * "$EDGE" filled in).
 * @typedef {{op: string, label?: string, path: string, body?: unknown}} ShapeOp
 */
/**
 * G123c's fault injectors, each at a tick number (see the header).
 * @typedef {{leakAt?: number, leakMB?: number, storeFailAt?: number, entryThrowsAt?: number, objectGoneAt?: number, killAt?: number,
 *   killAfterSql?: number, restartAt?: number, pokeAfterRestart?: boolean}} ShapeFaults
 */
/**
 * What one run feeds and asks (see SPEC in the header).
 * @typedef {{doc: ShapeDoc, feed?: string, fault?: {remote?: boolean} | null, keepLater?: string, maxTicks?: number, search?: readonly (string | null)[] | undefined,
 *   marks?: string[], noReading?: boolean, project?: boolean, ops?: ShapeOp[], opsAfter?: ShapeOp[], readingEachTick?: boolean,
 *   cellsOf?: boolean, cellRanges?: boolean, readingFor?: boolean, pageAll?: boolean, profileFirstTick?: string, faults?: ShapeFaults}} ShapeSpec
 */
/** The largest value stored in each table a reading reaches, in bytes (null where it could not be read).
 *  @typedef {{readings: number | null, history: number | null, text: number | null}} Largest */
/** A row the object's SQL answers, by column. @typedef {{[column: string]: unknown}} SqlRow */
/** The door's stubs made and the calls on them that threw. @typedef {{stubs: number, threw: number}} DoorCount */
/** What a tick did, counted (G123b). @typedef {{gets: number, bytesServed: number, sql: number, rowsOut: number, unitsWritten: number}} TickCounts */
/** The generator's truth for a sheet: its sheet's name, its last row and that row's cells, and the row each mark is on.
 *  @typedef {{sheet: string | null, lastRow: number | null, lastCells: string[] | null, markRows: {[mark: string]: number}}} Gen */
/** The member's `readingFor` stated at a tick (K4426 (3)), or what it threw.
 *  @typedef {{ms?: number, state?: unknown, read_through?: number | null | undefined, total?: number | null | undefined, more?: boolean | undefined,
 *    units?: number, failure?: unknown, error?: string}} TickReading */
/** One search's answer, by term (or what it threw).
 *  @typedef {{status?: number, total?: unknown, hits?: number | null, first?: {raw: string, bundle: unknown, snippet: string | null} | null, error?: string}} SearchSeen */
/** A range of cells read by `cellsOf` to its end, against the generator's truth.
 *  @typedef {{from: number, to: number, calls: number, cells: number, error: string | null, wrong: {row: number, have: string[], want: string[] | null} | null,
 *    stoppedWithNext: boolean}} RangeSeen */
/** A range cited by its content id and read back by `content.cellsAt`, or why it could not be.
 *  @typedef {{from?: number, to?: number, id?: unknown, cells?: number, truncated?: boolean, next_row?: unknown, lastRowSeen?: number, reason?: unknown,
 *    wrong?: unknown, error?: string}} CitedSeen */
/** One sheet of an op's answer, as the report states it.
 *  @typedef {{name: unknown, n: number | null, rows: unknown, total_rows: unknown, truncated: unknown, next_row: unknown, reason: unknown}} SheetSeen */
/** The child's fault: what it threw. @typedef {{ev: "error", message: string}} ErrorEvent */
/** The feed, before the first tick.
 *  @typedef {{ev: "fed", sha: string, bytes: number, parts: number, keep_pending: boolean, uploadMs: number, baseMB: number, idleMB: number, ledger: unknown[],
 *    door: DoorCount, fault: boolean, format: unknown, held: [string, number | undefined, unknown][]}} FedEvent */
/** One op asked of the door.
 *  @typedef {{ev: "op", op: string, label: string, status: number | null, err: string | null, ms: number, peakMB: number, answerBytes: number, ok: unknown,
 *    reason: unknown, kind: unknown, code: unknown, cells: unknown, bound_cells: unknown, size: unknown, bound: unknown, renderer_reason: unknown,
 *    format: unknown, sheets?: SheetSeen[] | undefined, sheets_total: unknown, sheets_truncated: unknown, head: string, largest: Largest}} OpEvent */
/** One tick of the ledger's alarm.
 *  @typedef {{ev: "tick", n: number, ms: number, counts: TickCounts, threw: string | null, injected: string[],
 *    poked: {status: number, armedBefore: boolean, armedAfter: boolean} | null, readingFor: TickReading | null, largest: Largest, peakMB: number,
 *    aboveBaseMB: number, peakRssMB: number, rows: (SqlRow | undefined)[], units: number, left: unknown[]}} TickEvent */
/** The end: the ticks, what is left, the text index's rows and state, the marks found and searched, and the generator's truth.
 *  @typedef {{ev: "done", ticks: number, totalMs: number, left: unknown[], rows: (SqlRow | undefined)[], units: number, state: SqlRow | null, extents: (SqlRow | undefined)[],
 *    last: SqlRow | null, found: {[term: string]: number}, markExtents?: {[term: string]: ([number, number] | null)[]},
 *    search: {[term: string]: SearchSeen}, largest: Largest, gen: Gen, baseMB: number, peakMB: number, peakRssMB: number, door: DoorCount,
 *    wbRows?: {workbooks: unknown, cells: unknown} | null}} DoneEvent */
/** `cellsOf` of the last row, or what it threw.
 *  @typedef {{ev: "cells", ms: number, peakMB?: number, lastRow: number, expected: string[] | null, values?: string[], interpreted?: unknown,
 *    next_row?: unknown, answer?: string | undefined, error?: string}} CellsEvent */
/** G123f's ranges, read and cited.
 *  @typedef {{ev: "ranges", blocks: number, edge: number | null, ranges: {[label: string]: RangeSeen}, cited: {[label: string]: CitedSeen | string}}} RangesEvent */
/** A stage begun. @typedef {{ev: "stage", name: string}} StageEvent */
/** The member's own `op=reading` on the finished reading.
 *  @typedef {{ev: "reading", ms: number, peakMB: number, answerBytes: number, unitsInAnswer: number, next: number | null, more?: boolean | undefined,
 *    read_through?: number | null | undefined, total?: number | null | undefined, completeness?: Completeness | undefined, basis: unknown,
 *    unread_pages: number[] | null, refusal: {reason: unknown, size: unknown, bound: unknown} | null}} ReadingEvent */
/** The rest of the reading, paged by `next`. @typedef {{ev: "pages", pages: number, units: number, largestBytes: number, peakMB: number}} PagesEvent */
/** One line the child writes. @typedef {ErrorEvent | FedEvent | OpEvent | TickEvent | DoneEvent | CellsEvent | RangesEvent | StageEvent | ReadingEvent | PagesEvent} ShapeEvent */
/** A request to the object's door, as a `Request` takes it (the harness sends a method and a body).
 *  @typedef {{method: string, body?: string, headers?: Record<string, string>, signal?: AbortSignal, redirect?: string}} StubInit */
/** The document the child builds for a file held directly (no upload): as the capture screen's, with no parts.
 *  @typedef {{file: string, locator: string, retrieved: string, profile: {format: {format: string, confidence: string, signals: string[]}},
 *    authority_state: string, authority_basis: string, origin: {kind: string},
 *    capture: {sha256: string, bytes: number, content_type: string, method: string, grade: string, actor_class: string, encoding: string},
 *    parts?: {sha256: string, file: string, bytes: number}[]}} HeldDocument */
/** The garbage collections of one tick, from `--trace-gc`. @typedef {{scavenges: number, markCompacts: number, ms: number}} GcTick */
/**
 * One run, as `shapeRun` answers it (see USE in the header).
 * @typedef {{capMB: number | null, shim: string, gcByTick: GcTick[] | null, ops: OpEvent[], largestStored: number | null, overBound: boolean,
 *   cells: CellsEvent | null, died: boolean, ranges: RangesEvent | null, readingDied: boolean, reading: ReadingEvent | null, code: number | null,
 *   signal: string | null, timedOut: boolean, stderr: string, fed: FedEvent | null, ticks: TickEvent[], done: DoneEvent | null,
 *   pages: PagesEvent | null, pagingDied: boolean, error: string | null}} ShapeRun
 */

/** A value this harness reads by member: its own child's lines, the door's answers to the ops it asks, the object's own rows, an error
 *  it caught (its own channel).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} this harness's own channel, read by member */ (v);
/** A list of the same. @param {unknown} v @returns {unknown[]} */
const listOf = (v) => /** @type {unknown[]} this harness's own channel, a list */ (v);
/** A member by its path, read as `v.a.b` reads it (a member of a missing value throws as it did).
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
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Among them the fixture's ctx handed to
   extraction (`extractionOf`), content (`contentOf`) and capture (`captureOf`): their stated contexts take a cursor of rows,
   the fixture's states `FixtureRow | undefined`, and capture's `exec` takes any binding where the fixture's states what
   node:sqlite binds; it waits on plane's fixture or on extraction, content and capture. The upload's bytes, where they are
   Node's file stream: capture's `UploadBytes` states no Node readable stream; it waits on capture. And the counted cursor
   the instrumented `exec` answers (`CountedCursor`), handed as the fixture's cursor: its iterator is a bare `next`, where
   the fixture states its iterator a cursor again; clearing it takes a run-time change here or in plane's fixture, so it
   waits on the purpose that takes flaws. */
/** The cursor the instrumented `exec` answers, over the rows it counted: the fixture's cursor's members, but its iterator
 *  has `next` alone. @typedef {{next(): IteratorResult<FixtureRow | undefined, undefined>,
 *  [Symbol.iterator](): {next(): IteratorResult<FixtureRow | undefined, undefined>}, toArray(): FixtureRow[],
 *  one(): FixtureRow | undefined}} CountedCursor */
/** @param v */
const unstated = (v) => v;
/** A held value's `byteLength`, read as the code read it (none on a text). @param {EvidenceBytes} b @returns {number | undefined} */
const byteLengthOf = (b) => (typeof b === "string" ? undefined : "byteLength" in b ? b.byteLength : undefined);
/** A held value's `length`, read as the code read it (none on an ArrayBuffer or a stream). @param {EvidenceBytes} b @returns {unknown} */
const lengthOf = (b) => (typeof b === "string" ? b.length : "length" in b ? b.length : undefined);

const SELF = fileURLToPath(import.meta.url);
export { OBJECT_MB, capFor, CAP_SOURCE } from "./cap.mjs";   /* G123a: the ONE cap convention (cap.mjs), for a PDF run and a sheet run alike */
/** a synthetic text PDF (reading-pipeline's `bigpdf.mjs`, the generator its heavy synth uses) written once to the fixture cache and fed as `pdfDoc` feeds a file; `bytes` are about `targetBytes`, so
 *  `targetBytes / pages` is the bytes a page carries (G26's volume carries 11.8 KB a page). Deterministic text; the padding is random, so the file is made once and kept by its parameters. */
/** @param {{pages: number, linesPerPage?: number | undefined, targetBytes?: number | undefined}} how @returns {Promise<ShapeDoc & {pages: number}>} */
export async function synthPdfDoc({ pages, linesPerPage = 30, targetBytes = 0 }) {
  const { tmpdir } = await import("node:os"), { join } = await import("node:path"), { mkdirSync, writeFileSync, existsSync } = await import("node:fs");
  const dir = process.env.BIO_FIXTURE_CACHE || join(tmpdir(), "bio-test-fixtures"); mkdirSync(dir, { recursive: true });
  const path = join(dir, `synth-${pages}p-${linesPerPage}l-${targetBytes}b.pdf`);
  if (!existsSync(path)) { const { synthPdf } = await import("../../reading-pipeline/bigpdf.mjs"); writeFileSync(path, synthPdf({ pages, linesPerPage, targetBytes })); }
  return { ...pdfDoc(path), pages };
}
/** @param {number} bytes @returns {ShapeDoc} */
export const textDoc = (bytes) => ({ kind: "text", bytes, name: "log.txt", type: "text/plain", marks: ["ENDMARKER"] });
/** @param {number} bytes @returns {ShapeDoc} */
export const csvDoc = (bytes) => ({ kind: "csv", bytes, name: "table.csv", type: "text/csv", marks: ["FIRSTROWMARK", "MIDROWMARK", "LASTROWMARK"] });
/** a one-sheet workbook of `rows` data rows of 3 cells, generated by `sheetgen` (G123d); its marks are sheetgen's (G123e: `<seed>-R<row>-C<col>` in a NON-header cell of the first, a middle and the last data row);
 *  `bytes` is the file's length, counted by a pass here
 * @param {SheetRecipe} recipe
 * @returns {Promise<ShapeDoc>}
 */
export const sheetDoc = async (recipe) => {
  const g = sheetGenerate(recipe), t = g.truth; let n = 0; for await (const c of g.chunks()) n += c.length;
  /** @type {{[mark: string]: number}} each mark's row by its text (a null text is the key "null"), a later mark of the same text over an earlier */
  const markRows = {};
  for (const m of t.marks) markRows[String(m.text)] = m.row;
  return { kind: "gensheet", recipe, bytes: n, name: `table.${g.ext}`, type: g.type, marks: t.marks.map((m) => m.text), markRows, lastRow: t.fileRows, headerRows: t.headerRows };
};
/** @param {number} rows @returns {Promise<ShapeDoc>} */
export const xlsxRowsDoc = (rows) => sheetDoc({ kind: "xlsx", seed: `hx${rows}`, size: { rows, cols: 3 }, header: "one", types: ["text", "integer", "text"] });
/* G44's files, fed HELD (the bytes put in the evidence store directly, as the PDF's are; no reading is run) and asked of the real door (`spec.ops`): a short-row workbook of `declaredMiB` MiB of declared
   sheet text (`g44Plan`), an ODS of the same rows, and a CSV of about `bytes`; `bytes` is the file's length, counted by a pass here. */
/** @param {string} kind @param {G44Plan | null} plan @param {string} name @param {string} type @param {string} format @param {number} bytes @returns {Promise<ShapeDoc>} */
const heldDoc = async (kind, plan, name, type, format, bytes) => ({ kind, held: true, plan, bytes, name, type, format });
/** @param {number} declaredMiB @param {{rowsPerSheet?: number | null, sheets?: number}} [opts] @returns {Promise<ShapeDoc>} */
export const xlsxDoc = async (declaredMiB, opts = {}) => { const plan = g44Plan(declaredMiB, unstated(opts));   /* g44-gen.mjs states no kind yet: its `rowsPerSheet` reads as null only */ let n = 0; for await (const c of xlsxFile(plan)) n += c.length;
  return heldDoc("held-xlsx", plan, "workbook.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx", n); };
/** @param {number} declaredMiB @returns {Promise<ShapeDoc>} */
export const odsDoc = async (declaredMiB) => { const plan = g44Plan(declaredMiB); let n = 0; for await (const c of odsFile(plan)) n += c.length;
  return heldDoc("held-ods", plan, "table.ods", "application/vnd.oasis.opendocument.spreadsheet", "ods", n); };
/** @param {number} bytes @returns {Promise<ShapeDoc>} */
export const heldCsvDoc = (bytes) => heldDoc("held-csv", null, "table.csv", "text/csv", "csv", bytes);
/** the platform's bound for one stored value (G41, K4639): 1 MiB, under the 2,098,176 B the object's SQLite takes; a run with one over it fails */
export const STORED_VALUE_BOUND = 1048576;
/** TEST-SUPPORT #9's preload, the platform's single-value limit (2,098,176 B) in the child as it is in the object */
export const SHIM = process.env.BIO_PLATFORM_SHIM || fileURLToPath(new URL("../../../platform-sqlite.mjs", import.meta.url));
/** @param {string} path @returns {ShapeDoc} */
export const pdfDoc = (path) => ({ kind: "pdf", path, bytes: statSync(path).size, name: "doc.pdf", type: "application/pdf", marks: [] });

/** G123c: the platform's single-value limit is applied in THIS process (a bound value of 2,100,000 B is refused, as the object's SQLite refuses it); a suite that must run under it asserts it */
/** @returns {Promise<boolean>} */
export async function shimApplied() {
  const { DatabaseSync } = await import("node:sqlite"); const db = new DatabaseSync(":memory:"); db.exec("CREATE TABLE t(v TEXT)");
  try { db.prepare("INSERT INTO t VALUES (?)").run("x".repeat(2_100_000)); return false; } catch { return true; }
}

/** Run one document through the real plane in a child capped at `capMB` (null: uncapped). Never throws; `died` says what happened. */
/** @param {ShapeSpec} spec @param {{capMB?: number | null | undefined, semiMB?: number | undefined, timeoutMs?: number | undefined, traceGc?: boolean | undefined}} [how] each absent one its default @returns {Promise<ShapeRun>} */
export function shapeRun(spec, { capMB = null, semiMB = 2, timeoutMs = 1_800_000, traceGc = false } = {}) {
  const args = ["--import", SHIM, "--expose-gc", ...(traceGc ? ["--trace-gc"] : []), ...(capMB ? [`--max-old-space-size=${capMB}`] : []), `--max-semi-space-size=${semiMB}`, SELF, "--child", JSON.stringify(spec)];
  return new Promise((resolve) => {
    const p = spawn(process.execPath, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "", killed = false;
    const timer = setTimeout(() => { killed = true; p.kill("SIGKILL"); }, timeoutMs);
    p.stdout.on("data", /** @param {unknown} d a chunk of the child's output, added as text as `+=` adds it */ (d) => (out += String(d)));
    p.stderr.on("data", /** @param {unknown} d */ (d) => (err += String(d)));
    p.on("close", /** @param {number | null} code @param {string | null} signal */ (code, signal) => {
      clearTimeout(timer);
      const ev = /** @type {ShapeEvent[]} the child's own lines: this file, run as `--child`, writes one event a line */ (
        out.split("\n").filter((l) => l.startsWith("{")).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean));
      const done = ev.find((e) => e.ev === "done") || null, reading = ev.find((e) => e.ev === "reading") || null, staged = ev.some((e) => e.ev === "stage");
      const fatal = err.split("\n").find((l) => /FATAL|heap out of memory|Allocation failed/.test(l)) || err.split("\n").filter(Boolean).slice(0, 2).join(" | ");
      /* --trace-gc lines are on stdout among the events: each belongs to the tick whose event line follows it */
      /** @type {GcTick[] | null} */
      let gcByTick = null;
      if (traceGc) { gcByTick = []; let cur = { scavenges: 0, markCompacts: 0, ms: 0 };
        for (const l of out.split("\n")) { const m = /(Scavenge|Mark-Compact|Mark-sweep)\b.*?,\s*([\d.]+)\s*\/\s*[\d.]+\s*ms/.exec(l);
          if (m) { if (m[1] === "Scavenge") cur.scavenges++; else cur.markCompacts++; cur.ms += Number(m[2]); }
          else if (l.startsWith('{"ev":"tick"')) { gcByTick.push({ ...cur, ms: Math.round(cur.ms) }); cur = { scavenges: 0, markCompacts: 0, ms: 0 }; } } }
      const stored = [done && done.largest, ...ev.filter((e) => e.ev === "tick").map((t) => t.largest)].filter((l) => l !== null);   /* what `filter(Boolean)` kept: a largest is an object */
      const largestStored = stored.length ? Math.max(...stored.flatMap((l) => [l.readings, l.history, l.text].map((n) => n || 0))) : null;
      resolve({ capMB, shim: SHIM, gcByTick, ops: ev.filter((e) => e.ev === "op"), largestStored, overBound: largestStored != null && largestStored > STORED_VALUE_BOUND, cells: ev.find((e) => e.ev === "cells") || null,
                died: !done, ranges: ev.find((e) => e.ev === "ranges") || null, readingDied: !!done && staged && !reading, reading, code, signal, timedOut: killed, stderr: fatal.slice(0, 300), fed: ev.find((e) => e.ev === "fed") || null,
                ticks: ev.filter((e) => e.ev === "tick"), done, pages: ev.find((e) => e.ev === "pages") || null,
                pagingDied: !!reading && reading.next != null && !ev.some((e) => e.ev === "pages"), error: ev.find((e) => e.ev === "error")?.message || null });
    });
  });
}

/** One run as text: the cap, whether the child died, then a line per tick (ms, peak MB, rows, units) and the end state. */
/** @param {string} label @param {ShapeRun} r @returns {string} */
export function report(label, r) {
  const L = [`${label}: cap ${r.capMB ?? "none"} MB, ${r.died ? `CHILD DIED (${r.signal || "exit " + r.code}${r.timedOut ? ", timed out" : ""}): ${r.error || r.stderr}` : "child survived"}`];
  if (r.fed && r.fed.format) L.push(`  upload profile format: ${JSON.stringify(r.fed.format)}`);
  if (r.fed && r.fed.held) L.push(`  held in the stand-in bucket (key tail, real bytes, stated length): ${JSON.stringify(r.fed.held)}`);
  if (r.fed) L.push(`  fed: ${r.fed.bytes} B in ${r.fed.parts} part(s), upload ${r.fed.uploadMs} ms, keep_pending ${r.fed.keep_pending}, idle heap ${r.fed.idleMB} MB, ledger [${r.fed.ledger}], stubs ${r.fed.door.stubs}, stub faults ${r.fed.door.threw}`);
  for (const t of r.ticks) L.push(`  tick ${t.n}: ${t.ms} ms (node's wall time, reported only), counts ${JSON.stringify(t.counts)}, peak heap+buffers ${t.peakMB} MB (${t.aboveBaseMB} above base), rows [${t.rows.map((x) => must(x, "kind")).map((x) => `${x.kind} att ${x.attempts} int ${x.interrupted}${x.final_why ? " final: " + x.final_why : ""}`)}], units ${t.units}${t.readingFor ? `, readingFor ${JSON.stringify(t.readingFor)}` : ""}`);
  if (r.done) { const d = r.done; L.push(`  done: ${d.ticks} ticks, ${d.totalMs} ms, max tick ${Math.max(0, ...r.ticks.map((t) => t.ms))} ms, peak ${d.peakMB} MB, units ${d.units}, state ${JSON.stringify(d.state)}, found ${JSON.stringify(d.found)}, search ${JSON.stringify(d.search)}, extents ${JSON.stringify(d.extents)}, left [${d.left}]`); }
  for (const o of r.ops || []) L.push(`  op ${o.label}: status ${o.status}${o.err ? " ERR " + o.err : ""}, ${o.ms} ms, peak ${o.peakMB} MB, answer ${o.answerBytes} B, ok ${o.ok}${o.reason ? " " + o.reason : ""}${o.kind ? " kind " + o.kind : ""}${o.cells != null && typeof o.cells === "number" ? " cells " + o.cells : ""}${o.bound_cells != null ? " bound_cells " + o.bound_cells : ""}${o.size != null ? " size " + o.size : ""}${o.bound != null ? " bound " + o.bound : ""}${o.renderer_reason ? " " + o.renderer_reason : ""}${o.sheets ? " sheets " + JSON.stringify(o.sheets) : ""}${o.sheets_total != null ? " sheets_total " + o.sheets_total : ""} | ${o.head}`);
  if (r.done && r.done.largest) L.push(`  largest stored value: ${r.largestStored} B (readings ${r.done.largest.readings}, reading_history ${r.done.largest.history}, capture_text ${r.done.largest.text}); bound ${STORED_VALUE_BOUND} B: ${r.overBound ? "OVER" : "within"}; shim ${r.shim}`);
  if (r.cells) L.push(`  cellsOf last row ${r.cells.lastRow}: ${r.cells.error ? "ERROR " + r.cells.error : `${must(r.cells.values, "length").length} cells in ${r.cells.ms} ms, peak ${r.cells.peakMB} MB, equal to the generator's ${JSON.stringify(r.cells.values) === JSON.stringify(r.cells.expected)}, interpreted ${JSON.stringify(r.cells.interpreted)}, next_row ${r.cells.next_row}${r.cells.answer ? ", answer " + r.cells.answer : ""}`}`);
  if (r.reading) { const g = r.reading; L.push(`  op=reading answer: ${g.unitsInAnswer} units, ${g.answerBytes} B, ${g.ms} ms, peak ${g.peakMB} MB, next ${g.next}, more ${g.more}, read_through ${g.read_through}/${g.total}, unread_pages ${g.unread_pages ? g.unread_pages.length : "absent"}, completeness ${JSON.stringify(g.completeness && { state: g.completeness.state, why: g.completeness.why })}, basis \"${String(g.basis || "").slice(0, 170)}\"`); }
  { const p = r.pages; if (p) L.push(`  op=reading paged by next: ${p.pages} pages, ${p.units} units, largest answer ${p.largestBytes} B, peak ${p.peakMB} MB`); }
  if (r.pagingDied) L.push("  op=reading paged by next: THE CHILD DIED PAGING");
  if (r.readingDied) L.push("  op=reading (extraction readingFor) on the finished reading: THE CHILD DIED ASKING IT");
  return L.join("\n");
}

/* ------------------------------------------------------------------ the child ------------------------------------------------ */
/** @param {ShapeSpec} spec @returns {Promise<void>} */
async function child(spec) {
  /** @param {ShapeEvent} o */
  const emit = (o) => process.stdout.write(JSON.stringify(o) + "\n");
  process.on("uncaughtException", /** @param {unknown} e */ (e) => { emit({ ev: "error", message: String(e && at(e, "stack") || e).slice(0, 600) }); process.exit(3); });
  process.on("unhandledRejection", /** @param {unknown} e */ (e) => { emit({ ev: "error", message: String(e && at(e, "stack") || e).slice(0, 600) }); process.exit(3); });
  const { createHash } = await import("node:crypto");
  const { createReadStream } = await import("node:fs");
  const v8 = await import("node:v8");
  await import("../../../../src/store-assembly/register.mjs");
  const { store } = await import("../fixture.mjs");
  const { multipartBucket } = await import("../../record-core/storage.mjs");
  const { recordOf } = await import("../../../../src/record-core/index.mjs");
  const { captureOf } = await import("../../../../src/capture/index.mjs");
  const { promotionOf } = await import("../../../../src/promotion/index.mjs");
  const { extractionOf } = await import("../../../../src/extraction/index.mjs");

  /** @param {string | Uint8Array} b */
  const hex = (b) => createHash("sha256").update(b).digest("hex");
  /** @param {string} t */
  const len = (t) => Buffer.byteLength(t);
  const doc = spec.doc;

  /* the stand-in bucket, with the bytes it holds counted: R2 holds them, not the object */
  const bucket = multipartBucket();
  const gate = { refuse: spec.keepLater === "ledger" };   /* the store's whole-making does not end inside the request: the keep is the ledger's */
  /* R2's multipart upload, as the store does it and the object's memory sees it: a part handed over is the store's (no copy kept here), and the
     whole it completes is a stand-in of its stated length (its bytes are R2's; a reader that loads it is not served here, and none under test does) */
  bucket.createMultipartUpload = async (k) => {
    let size = 0, over = false;
    return { uploadPart: async (n, b) => { if (over) throw new Error("upload is over"); size += b.length; return { partNumber: n, etag: `e${n}` }; },
             complete: async () => { if (gate.refuse) throw new Error("the store did not answer in time"); over = true;
                                     const whole = new Uint8Array(0); Object.defineProperty(whole, "length", { value: size }); bucket.held.set(k, whole); return { key: k, size }; },
             abort: async () => { over = true; } };
  };
  /* COUNTS (R-CLOCK, G123b): what a tick did is counted, never timed: the evidence-store reads and the bytes they served, the statements run on the object's SQL and the rows they answered */
  const ct = { gets: 0, bytes: 0, sql: 0, rowsOut: 0 };
  /** @type {{sample: () => void, leakNow: number | null}} */
  const hook = { sample: () => {}, leakNow: null };   /* an in-tick sampling point: every evidence read served and every 64th statement (an interval cannot run inside a stretch of microtasks, so a peak reached there was never seen) */
  const baseGet = bucket.get.bind(bucket);
  bucket.get = async (k, opts) => { const o = await baseGet(k, opts); ct.gets++; if (o && typeof o.arrayBuffer === "function") { const ab = o.arrayBuffer.bind(o); o.arrayBuffer = async () => { const b = await ab(); ct.bytes += b.byteLength; if (hook.leakNow) { const lk = Buffer.alloc(hook.leakNow << 20, 1); hook.leakNow = null; hook.sample(); lk.fill(0, 0, 1); } hook.sample(); return b; }; } return o; };
  const external = () => { let n = 0; for (const b of bucket.held.values()) n += byteLengthOf(b) ?? NaN; return n; };
  const used = () => { const m = process.memoryUsage(); return m.heapUsed + m.arrayBuffers - external(); };
  /** @param {number} n */
  const mb = (n) => +(n / 1048576).toFixed(1);

  let x = await store(unstated({ env: { CAPTURES: bucket, INSTANCE_NAME: "town" } }));   /* the plane fixture's `store` states no kind yet for its options */
  let ctx = x.ctx;
  /* the object's SQL, counted and, for the fault injectors (G123c), able to fail or to die: `deadCtx` is a killed object's storage (every statement throws, as an isolate killed mid-tick runs nothing more),
     `failWrites` a store that refuses writes for a stretch (the transient failure of a tick two or later, N14) */
  /** @type {{failWrites: boolean, deadCtx: WeakSet<object>, killAfterSql: number | null}} */
  const faults = { failWrites: false, deadCtx: new WeakSet([]), killAfterSql: null };
  /** @param {typeof ctx} c */
  const instrument = (c) => { const sqlApi = c.storage.sql, raw = sqlApi.exec.bind(sqlApi);
    /** @param {FixtureRow[]} rows */
    const cur = (rows) => { let i = 0;
      /** @type {CountedCursor} the fixture's cursor's members, its iterator a bare `next` */
      const k = { next() { return i < rows.length ? { done: false, value: rows[i++] } : { done: true, value: undefined }; }, [Symbol.iterator]() { return { next() { return k.next(); } }; },
      toArray() { const o = rows.slice(i); i = rows.length; return o; }, one() { const r = k.toArray(); if (r.length !== 1) throw new Error(`expected one row, got ${r.length}`); return r[0]; } }; return k; };
    sqlApi.exec = /** @param {string} q @param {...(SqlValue | boolean | undefined)} a */ (q, ...a) => {
      if (faults.deadCtx.has(c)) throw new Error("the object was killed");
      if (faults.killAfterSql != null && ct.sql >= faults.killAfterSql) { faults.killAfterSql = null; faults.deadCtx.add(c); throw new Error("the object was killed"); }
      if (faults.failWrites && /^\s*(INSERT|UPDATE|DELETE|REPLACE)/i.test(q)) throw Object.assign(new Error("the store did not answer"), { transient: true });
      if (++ct.sql % 64 === 0) hook.sample();
      /** @type {FixtureRow[]} */
      const rows = raw(q, ...a).toArray(); ct.rowsOut += rows.length; return unstated(cur(rows)); }; };
  instrument(ctx);
  /** The rows as the fixture's cursor states them: a row, or `undefined`. @returns {(SqlRow | undefined)[]} */
  const rows = () => [...ctx.storage.sql.exec(`SELECT kind, attempts, interrupted, final_why, last_why, last_ms, last_mem, started_at FROM keeps_pending WHERE state <> 'finished'`)];
  const open = () => rows().filter((r) => must(r, "final_why").final_why == null);

  /* the member's bytes, as a stream (lazy: no whole copy in the child) */
  /** @param {number} i */
  const LINE = (i) => `line ${String(i).padStart(6, "0")} ` + "council-minutes ".repeat(5).padEnd(87, ".") + "\n";
  /** @param {number} total */
  async function* textChunks(total) {
    /** @type {string[]} */
    let buf = [];
    const n = Math.floor((total - 60) / 100);
    for (let i = 0; i < n; i++) { buf.push(LINE(i)); if (buf.length === 5000) { yield Buffer.from(buf.join("")); buf = []; } }
    if (buf.length) yield Buffer.from(buf.join(""));
    yield Buffer.from("ENDMARKER" + " ".repeat(total - n * 100 - 9));
  }
  /* the CSV's first data row (row 2) carries FIRSTROWMARK, the row at half the bytes MIDROWMARK, the last LASTROWMARK; `gen` says the last row's number and cells */
  /** @type {Gen} */
  const gen = { sheet: null, lastRow: null, lastCells: null, markRows: {} };
  /** @param {number} total */
  async function* csvChunks(total) {
    yield Buffer.from("id,name,amount,note\n");
    /** @type {string[]} */
    let buf = [];
    let n = 20, i = 0, mid = false;
    for (; n < total; i++) {
      const note = i === 0 ? (gen.markRows.FIRSTROWMARK = 2, "FIRSTROWMARK") : !mid && n >= total / 2 ? (mid = true, gen.markRows.MIDROWMARK = i + 2, "MIDROWMARK") : `council note ${i} budget line`;
      const r = `${i},"name ${i}",${(i * 37) % 9973}.${i % 100},"${note}"\n`; buf.push(r); n += r.length;
      if (buf.length === 2000) { yield Buffer.from(buf.join("")); buf = []; }
    }
    buf.push(`LASTROWMARK,"last name",1.00,"the final row of the sheet"\n`);
    gen.lastRow = i + 2; gen.markRows.LASTROWMARK = i + 2; gen.lastCells = ["LASTROWMARK", "last name", "1.00", "the final row of the sheet"];
    yield Buffer.from(buf.join(""));
  }
  const source = doc.kind === "text" ? textChunks(doc.bytes) : doc.kind === "csv" ? csvChunks(doc.bytes) : doc.kind === "gensheet" ? sheetGenerate(must(doc.recipe, "kind")).chunks() : doc.held ? null : createReadStream(must(doc.path, "path"), { highWaterMark: 1 << 20 });
  /** @type {SheetTruth | null} */
  let sheetTruth = null;
  if (doc.kind === "gensheet") { const recipe = must(doc.recipe, "kind"); sheetTruth = sheetTruthOf(recipe); const last = sheetTruth.row(sheetTruth.rows);
    Object.assign(gen, { sheet: recipe.kind === "xlsx" ? "Sheet1" : null, lastRow: doc.lastRow, lastCells: last, markRows: doc.markRows }); }

  /* the door's stub, with the fault: the first call on the first stub throws `{remote:true}` and that stub stays broken */
  const door = { stubs: 0, threw: 0 };
  const newStub = () => { const id = ++door.stubs; let broken = false;
    return { fetch: /** @param {string} path @param {StubInit} init @returns {Promise<Response>} the object's answer */ async (path, init) => { if ((spec.fault && id === 1) || broken) { broken = true; door.threw++; throw Object.assign(new Error("the object's stub is broken (the object was reset)"), { remote: true }); }
                                            return x.s.fetch(new Request(String(path), init)); } }; };
  let stub = newStub();
  /** @param {string} path @param {StubInit} init @returns {Promise<Response>} */
  const call = async (path, init) => { try { return await stub.fetch(path, init); } catch (e) { if (!(e && at(e, "remote"))) throw e; stub = newStub(); return stub.fetch(path, init); } };

  /* FEED: upload as the member does, then file it as the capture screen does */
  /** @type {string} */
  let sha;
  /** @type {number} */
  let bytes;
  /** The document filed: the one the upload answered (capture's), or the one built here for a held file.
   *  @type {UploadDocument | HeldDocument} */
  let document;
  let keepPending = false, uploadMs = 0, parts = 1;
  const t0 = Date.now();
  if (spec.feed === "held") {
    const { readFileSync } = await import("node:fs");
    const b = doc.held ? new Uint8Array(doc.kind === "held-xlsx" ? await bytesOfStream(xlsxFile(must(doc.plan, "rows"))) : doc.kind === "held-ods" ? await bytesOfStream(odsFile(must(doc.plan, "rows")))
                                           : await bytesOfStream(csvChunks(doc.bytes))) : new Uint8Array(readFileSync(must(doc.path, "path")));
    sha = hex(b); bytes = b.length; bucket.held.set(`bio/captures/${sha}`, b);
    const fmt = doc.format || "pdf", file = doc.name || "big.pdf", ctype = doc.type || "application/pdf";
    document = { file, locator: "https://example.org/" + file, retrieved: "2026-10-22T00:00:00Z", profile: { format: { format: fmt, confidence: "certain", signals: [] } },
      authority_state: "undetermined", authority_basis: "held", origin: { kind: "named_request" },
      capture: { sha256: sha, bytes, content_type: ctype, method: "upload", grade: "C", actor_class: "member", encoding: "binary" } };
  } else {
    const up = await captureOf(unstated(ctx)).uploadCapture({ bytes: unstated(source), statement: "the shape harness's file", name: doc.name, type: doc.type, by: "member:ann", boundMs: 1 });
    if (!up || up.ok !== true) { emit({ ev: "error", message: "the upload was refused: " + JSON.stringify(up).slice(0, 300) }); process.exit(4); }
    sha = up.capture.sha256; bytes = up.capture.bytes; document = must(up.document, "parts"); keepPending = up.keep_pending === true; parts = (document.parts || []).length || 1;
  }
  uploadMs = Date.now() - t0; gate.refuse = false;
  const now = "2026-10-22T00:00:00Z", title = doc.name;
  /* spec.project: a project `member:ann` owns, the document filed in it (workbooks and the safe view are asked in a project) */
  /** @type {string | null} */
  let projectId = null;
  if (spec.project) {
    const pm = ["---", "object_type: project", "schema: project@1", `title: "Rates"`, "current_state: forming", "prior_state: null", `created: "${now}"`, `last_updated: "${now}"`, `objective: "Find out."`, "references: []", "state_history: []", "---", "", "## Objective", "", "Find out.", ""].join("\n");
    const pr = promotionOf(ctx).promote({ base: null, snapKey: "20261022T000000_proj0001", author: "ann", ownerMemberId: "ann", actorMemberId: "ann", actorIdentity: "member:ann", actorViewer: "member:ann",
      files: [{ path: "bundle.md", text: pm, bytes: len(pm), sha256: hex(pm) }], meta: { object_type: "project", title: "Rates", current_state: "forming", created: now, last_updated: now } });
    if (!pr || pr.ok !== true) { emit({ ev: "error", message: "the project was refused: " + JSON.stringify(pr).slice(0, 300) }); process.exit(4); }
    projectId = pr.bundleId;
  }
  const id = recordOf(ctx).allocId("INFO", "2026").id;
  const wholeFirst = document.parts && !document.parts.some((p) => p.sha256 === sha) ? [{ sha256: sha, path: document.file, encoding: "binary", bytes }] : [];
  const text = ["---", "id: " + id, "object_type: information", "schema: information@2", "title: " + JSON.stringify(title), "current_state: collected", "prior_state: null", "created: " + now, "last_updated: " + now,
    "produced_by:", "  mode: assisted", "  capability_tier: session", "references: []", "state_history: []", "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null", "  source: null", "visuals: []",
    "criticality: supporting", "source_status: unchanged", "content_hash: sha256:" + hex(title), "source:", "  locator: " + JSON.stringify(document.locator), "  authority: member-entered", "  retrieved: " + now,
    "monitoring:", "  enabled: false", "  frequency: none", ...(projectId ? ["project: " + projectId] : []), "---", "", "## Summary", "", title, "", "## Provenance Notes", "", "## Session Log", "", "## Review Notes", ""].join("\n");
  const prov = JSON.stringify({ documents: [document] }, null, 1);
  const dataset = JSON.stringify({ documents: [{ bytes, locator: document.locator, sha256: sha }] });
  const files = [{ path: "bundle.md", text, bytes: len(text), sha256: hex(text) }, { path: "data/provenance.json", text: prov, bytes: len(prov), sha256: hex(prov) },
    { path: "data/dataset.json", text: dataset, bytes: len(dataset), sha256: hex(dataset) },
    ...(document.parts ? document.parts.map((p) => ({ path: p.file, blobSha: p.sha256, sha256: p.sha256, bytes: p.bytes })) : [{ path: document.file, blobSha: sha, sha256: sha, bytes }])];
  const register = [...wholeFirst, ...(document.parts ? document.parts.map((p) => ({ sha256: p.sha256, path: p.file, encoding: "binary", bytes: p.bytes }))
                                                      : [{ sha256: sha, path: document.file, encoding: "binary", bytes }])];
  promotionOf(ctx).promote({ bundleId: id, base: null, snapKey: "20261022T000000_" + hex(unstated(id)).slice(0, 8),
    meta: { object_type: "information", title, current_state: "collected", created: now, last_updated: now }, files, register,
    ...(projectId ? { project: projectId } : {}), author: "ann", actorMemberId: "ann", actorIdentity: "member:ann", actorViewer: "member:ann" });
  /* the door's owed reading (a keep's own owner enters the reading it owes), through the door's stub */
  if (!spec.noReading && !open().some((r) => must(r, "kind").kind === "keep")) { const r = await call(`http://do/pendingadd?kind=reading&sha=${sha}&store=bio`, { method: "POST" }); if (r.status !== 200) { emit({ ev: "error", message: "pendingadd " + r.status }); process.exit(4); } }
  global.gc(); global.gc();
  const base = used();
  /** @type {number} the heap in use, as v8's statistics state it */
  const idle = v8.getHeapStatistics().used_heap_size;
  emit({ ev: "fed", sha, bytes, parts, keep_pending: keepPending, uploadMs, baseMB: mb(base), idleMB: mb(idle), ledger: rows().map((r) => must(r, "kind").kind), door, fault: !!spec.fault, format: document.profile && document.profile.format, held: [...bucket.held].map(([k, v]) => [k.slice(-12), byteLengthOf(v), lengthOf(v)]) });

  /* THE TICKS: one alarm each, as the platform fires them, until nothing is owed */
  /** @param {string} q @param {...(SqlValue | boolean | undefined)} a @returns {(SqlRow | undefined)[]} as `rows` */
  const sql = (q, ...a) => [...ctx.storage.sql.exec(q, ...a)];
  /** @param {string} q @param {...(SqlValue | boolean | undefined)} a */
  const count = (q, ...a) => Number(Object.values(sql(q, ...a)[0] || { n: 0 })[0]);
  const units = () => count(`SELECT count(*) FROM capture_text WHERE capture_sha=?`, sha);
  /* the largest value stored (bytes) across the ledger-adjacent tables a reading reaches: G41's bound is 1 MiB for one stored value */
  /** @param {boolean} withText @returns {Largest} */
  const largest = (withText) => { const one = /** @param {string} q */ (q) => { try { return Number(must(sql(q)[0], "n").n || 0); } catch { return null; } };
    return { readings: one(`SELECT max(length(CAST(reading AS BLOB))) AS n FROM readings`), history: one(`SELECT max(length(CAST(reading AS BLOB))) AS n FROM reading_history`),
             text: withText ? one(`SELECT max(length(CAST(text AS BLOB))) AS n FROM capture_text`) : null }; };
  let peak = base, peakRss = 0, peakAll = base;
  const sample = () => { const u = used(); if (u > peak) peak = u; if (u > peakAll) peakAll = u; const r = process.memoryUsage().rss; if (r > peakRss) peakRss = r; };
  hook.sample = sample;
  const timer = setInterval(sample, 2);   /* G123b: on for the ticks and the ops, cleared at the end (it was cleared on the next line, so `peakMB` was a tick-boundary reading) */
  /* G44: the ops asked of the real door (the object's own `fetch`, as the frame does) on the held file, without the reading pipeline's ticks (spec.ops: [{op, path, body}], "$SHA" and "$PROJECT" filled in) */
  /* the ops asked of the real door on the held file (spec.ops before any tick; spec.opsAfter after the reading, G123f: `workbookadd`/`tabledeclare` of the file just read) */
  /** @type {{doc: unknown, edge: unknown}} */
  const ids = { doc: null, edge: null };   /* content ids a test's ops name: `$DOC` the document's own, `$EDGE` the range that crosses a block edge (G123f) */
  /** @param {ShapeOp[]} list @returns {Promise<number>} */
  async function runOps(list) {
    /** @param {unknown} v @returns {unknown} */
    const fill = (v) => JSON.parse(JSON.stringify(v).replaceAll("$SHA", sha).replaceAll("$PROJECT", projectId || "").replaceAll("$DOC", `${ids.doc || ""}`).replaceAll("$EDGE", `${ids.edge || ""}`));
    let peakOp = base; const timerOp = setInterval(() => { const u = used(); if (u > peakOp) peakOp = u; }, 2);
    for (const o of list) {
      peakOp = used(); const t = Date.now(); let text = "";
      /** @type {number | null} */
      let status = null;
      /** @type {string | null} */
      let err = null;
      try { const r = await call(`http://do${fill(o.path)}`, { method: "POST", body: JSON.stringify(fill(o.body ?? null)) }); status = r.status; text = await r.text(); } catch (e) { err = String(e && at(e, "message") || e).slice(0, 300); }
      const ms = Date.now() - t;
      /** @type {unknown} the door's own JSON answer */
      let j = null;
      try { j = JSON.parse(text); } catch { /* not json */ }
      const res = j && at(j, "result") !== undefined ? at(j, "result") : j;
      emit({ ev: "op", op: o.op, label: o.label || o.op, status, err, ms, peakMB: mb(peakOp), answerBytes: text.length, ok: res && at(res, "ok"), reason: res && at(res, "reason"), kind: res && at(res, "kind"), code: res && at(res, "code"),
             cells: res && at(res, "cells"), bound_cells: res && at(res, "bound_cells"), size: res && at(res, "size"), bound: res && at(res, "bound"), renderer_reason: res && at(res, "renderer_reason"), format: res && at(res, "format"),
             sheets: res && Array.isArray(at(res, "sheets")) ? listOf(at(res, "sheets")).map((x) => ({ name: at(x, "name"), n: Array.isArray(at(x, "cells")) ? listOf(at(x, "cells")).length : null, rows: at(x, "rows"), total_rows: at(x, "total_rows"), truncated: at(x, "truncated"), next_row: at(x, "next_row"), reason: at(x, "reason") })) : undefined,
             sheets_total: res && at(res, "sheets_total"), sheets_truncated: res && at(res, "sheets_truncated"), head: text.slice(0, 240), largest: largest(true) });
    }
    clearInterval(timerOp);
    return peakOp;
  }
  if (spec.ops) {
    const peakOp = await runOps(spec.ops);
    const wbRows = (() => { try { return { workbooks: must(sql(`SELECT count(*) AS n FROM workbooks`)[0], "n").n, cells: must(sql(`SELECT count(*) AS n FROM workbook_cells`)[0], "n").n }; } catch { return null; } })();
    emit({ ev: "done", wbRows, ticks: 0, totalMs: 0, left: [], rows: [], units: 0, state: null, extents: [], last: null, found: {}, search: {}, largest: largest(true), gen, baseMB: mb(base), peakMB: mb(peakOp), peakRssMB: 0, door });
    process.exit(0);
  }
  /** @param {number} ms @returns {Promise<void>} */
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const T0 = Date.now(); let alarmAt = Date.now() + 1000, n = 0;   /* `alarmAt`: the alarm's time (named so beside the reader `at`) */
  while (open().length && n < (spec.maxTicks || 120)) {
    peak = used(); const t = Date.now();
    /* spec.profileFirstTick = a file path: the first tick under the inspector's CPU profiler, written there (where the first tick's time goes) */
    /** The inspector's session, as this harness uses it: connected, posted to, and stopped for the profile.
     *  @type {{connect: () => void, post: (m: string, p: unknown, done: (e: unknown, r: unknown) => void) => void, stop?: () => Promise<unknown>} | null} */
    let prof = null;
    if (spec.profileFirstTick && n === 0) { const { Session } = await import("node:inspector"); const session = new Session(); prof = session; session.connect();
      /** @param {string} m @param {unknown} [p] @returns {Promise<unknown>} */
      const post = (m, p) => new Promise((ok, no) => session.post(m, p, /** @param {unknown} e @param {unknown} r */ (e, r) => (e ? no(e) : ok(r))));
      await post("Profiler.enable"); await post("Profiler.setSamplingInterval", { interval: 500 }); await post("Profiler.start"); session.stop = async () => at(await post("Profiler.stop"), "profile"); }
    const before = { ...ct, units: units() };
    const nth = n + 1;
    /** @type {ShapeFaults} */
    const F = spec.faults || {};
    /* G123c, the fault injectors, acting through the real object at the tick they name (counts, never clocks): a leak inside the tick, a store that refuses writes, the owner that throws at its entry,
       the evidence object gone, a kill after k statements, and a restart (a new object over the same storage, as the platform's after a kill or a deploy) */
    /** @type {string[]} */
    const injected = [];
    /** @type {{status: number, armedBefore: boolean, armedAfter: boolean} | null} */
    let poked = null;
    if (F.leakAt === nth) injected.push("leak");
    if (F.leakAt === nth) hook.leakNow = F.leakMB || 30;   /* a buffer held for one evidence read inside the tick, then dropped: only a sampler inside the tick sees it */
    if (F.storeFailAt === nth) { faults.failWrites = true; injected.push("storeFail"); }
    /** @type {(() => void) | null} */
    let restoreEntry = null;
    if (F.entryThrowsAt === nth) { const ex = extractionOf(unstated(ctx)), real = ex.readHeld; ex.readHeld = async () => { throw new Error("the reading owner threw at its entry"); }; restoreEntry = () => { ex.readHeld = real; }; injected.push("entryThrows"); }
    if (F.objectGoneAt === nth) { bucket.held.delete(`bio/captures/${sha}`); injected.push("objectGone"); }
    if (F.killAt === nth) { faults.killAfterSql = ct.sql + (F.killAfterSql ?? 40); injected.push("kill"); }
    /** @type {string | null} */
    let threw = null;
    try { await x.s.onAlarm(alarmAt); } catch (e) { threw = String(e && at(e, "message") || e).slice(0, 160); }
    /* THE TICK ENDS WHEN ITS WORK ENDS, NOT WHEN THE SCHEDULER'S 10 s FIRING BUDGET DOES (scheduler R30, R31). A firing that spends its budget while a row's owner is still running returns and leaves that run going on in the object, un-awaited ("late");
       on a machine slow enough to take 10 s over what takes 5 s quiet, the loop would then call `onAlarm` a hundred times over a row that is running (each a no-op, each a "tick" with no reading to state) until the run ends. A tick's counts, its
       `readingFor` and the bars on them are about the work a tick does, so the work a firing left running is awaited (on the condition that the row's run has ended, which the row says itself) and counted in the tick that started it. No wait where
       a fault was injected (a kill leaves a row started for good, and says so by its restart). */
    if (!injected.length) { const until = Date.now() + 600_000; while (must(sql(`SELECT count(*) AS n FROM keeps_pending WHERE started_at IS NOT NULL`)[0], "n").n && Date.now() < until) await pause(25); }
    faults.failWrites = false; if (restoreEntry) restoreEntry();
    if (injected.includes("leak")) global.gc();   /* the leak is garbage now: the next tick starts from what is live, not from what has not been collected yet */
    alarmAt += 3_600_000; n++;
    if (F.killAt === nth || F.restartAt === nth) {   /* the platform starts the object again over the same storage */
      const db = x.db; faults.deadCtx.add(ctx);
      x = await store(unstated({ db, env: x.env })); ctx = x.ctx; instrument(ctx); injected.push("restart");
      /* the poke-after-restart helper (the Workflows poke, used from Stage 2; G93's heal on the plane): ONE ordinary request through the door after the restart, and whether the alarm stood armed before and after it */
      if (F.pokeAfterRestart) { const armedBefore = await ctx.storage.getAlarm(); const r = await call("http://do/owedwork?viewer=class%3Aadmin", { method: "POST", body: "null" }); await r.text();
        poked = { status: r.status, armedBefore: armedBefore != null, armedAfter: (await ctx.storage.getAlarm()) != null }; } }
    if (prof) { const { writeFileSync } = await import("node:fs"); if (!prof.stop) throw new TypeError("prof.stop is not a function"); writeFileSync(must(spec.profileFirstTick, "profileFirstTick"), JSON.stringify(await prof.stop())); }
    sample();
    const ms = Date.now() - t;
    /* the member's own read, stating its state at this tick (K4426 (3)): what `op=reading` would answer between two alarms */
    /** @type {TickReading | null} */
    let rd = null;
    if (spec.readingEachTick) { const tr = Date.now();
      try { const answer = extractionOf(unstated(ctx)).readingFor(sha, "class:admin");
            const g = answer.ok ? answer : undefined;   /* a refusal (NO_SHA) holds none of the members read here: each reads as absent, as it did */
            rd = { ms: Date.now() - tr, state: g?.completeness && g.completeness.state, read_through: g?.read_through, total: g?.total, more: g?.more, units: (g?.text_units || []).length, failure: g?.reading && g.reading.failure }; }
      catch (e) { rd = { error: String(e && at(e, "message") || e).slice(0, 200) }; }
      sample(); }
    const counts = { gets: ct.gets - before.gets, bytesServed: ct.bytes - before.bytes, sql: ct.sql - before.sql, rowsOut: ct.rowsOut - before.rowsOut, unitsWritten: units() - before.units };
    emit({ ev: "tick", n, ms, counts, threw, injected, poked, readingFor: rd, largest: largest(false), peakMB: mb(peak), aboveBaseMB: mb(peak - base), peakRssMB: mb(peakRss), rows: rows(), units: units(), left: open().map((r) => must(r, "kind").kind) });
  }
 
  /* G123b: search is judged by EXTENT: each mark is found in the text rows whose range holds the row the generator put it on (the truth), not by `total >= 1` alone */
  /** @param {unknown} r @returns {[number, number] | null} */
  const rowsOfRange = (r) => { const m = /(\d+)\D+(\d+)$/.exec(String(r || "")); return m ? [Number(m[1]), Number(m[2])] : null; };
  /** @type {{[term: string]: ([number, number] | null)[]}} */
  const markExtents = {};
  for (const term of [...(doc.marks || []), ...(spec.marks || [])]) {
    markExtents[String(term)] = sql(`SELECT extent FROM capture_text WHERE capture_sha=? AND rowid IN (SELECT rowid FROM capture_text_fts WHERE capture_text_fts MATCH ?)`, sha, `"${term}"`)
      .map((r) => { try { return rowsOfRange(at(JSON.parse(String(must(r, "extent").extent)), "range")); } catch { return null; } }); }
  /** @type {{[term: string]: number}} */
  const found = {}; for (const term of [...(doc.marks || []), ...(spec.marks || [])]) found[String(term)] = count(`SELECT count(*) FROM capture_text_fts WHERE capture_text_fts MATCH ?`, `"${term}"`);
  const state = sql(`SELECT state, offered, written, over_bound FROM capture_text_state WHERE capture_sha=?`, sha)[0] || null;
  const extents = sql(`SELECT extent_kind, count(*) AS n, sum(truncated) AS cut, max(length(text)) AS longest FROM capture_text WHERE capture_sha=? GROUP BY extent_kind`, sha);
  const last = sql(`SELECT seq, ref, extent, substr(text,1,60) AS text FROM capture_text WHERE capture_sha=? ORDER BY seq DESC LIMIT 1`, sha)[0] || null;
  /** @type {{[term: string]: SearchSeen}} */
  const search = {};
  for (const mark of spec.search || []) {
    const term = String(mark);   /* a document's mark may be null (sheetgen's): it keys, is asked and is looked for as the text "null", as it was */
    try { const r = await call(`http://do/search?q=${encodeURIComponent("passage:" + term)}&viewer=${encodeURIComponent("class:admin")}&limit=5`, { method: "POST", body: "null" });
          const j = await r.json(); const res = at(j, "result") || {}; search[term] = { status: r.status, total: at(res, "total") ?? null, hits: Array.isArray(at(res, "hits")) ? listOf(at(res, "hits")).length : null, first: at(res, "hits") && at(res, "hits", "0") ? { raw: JSON.stringify(at(res, "hits", "0")).slice(0, 900), bundle: at(res, "hits", "0", "bundle_id"), snippet: JSON.stringify(at(res, "hits", "0")).includes(term) ? mark : (JSON.stringify(at(res, "hits", "0")).match(/ENDMARKER|FIRSTROWMARK|MIDROWMARK|LASTROWMARK/)?.[0] ?? null) } : null }; }
    catch (e) { search[term] = { error: String(at(e, "message") || e).slice(0, 200) }; }
  }
  emit({ ev: "done", ticks: n, totalMs: Date.now() - T0, left: open().map((r) => must(r, "kind").kind), rows: rows(), units: units(), state, extents, last, found, markExtents, search, largest: largest(true), gen,
         baseMB: mb(base), peakMB: mb(peakAll), peakRssMB: mb(peakRss), door });
  /* then the typed cells of the last row, made from the held file (extraction `cellsOf`, G41 D4): the same cap, the generator's cells expected */
  if (spec.cellsOf && gen.lastRow) {
    const tc = Date.now(); peak = used();
    try {
      const ex = extractionOf(unstated(ctx));
      if (typeof ex.cellsOf !== "function") throw new Error("extraction.cellsOf is not provided");
      const sheet = gen.sheet || (await import("../../../../src/csv-reader/index.mjs")).CSV_SHEET_NAME;
      const got = await ex.cellsOf(sha, sheet, { fromRow: gen.lastRow, toRow: gen.lastRow }); sample();
      /** @type {string | null} */
      let direct = null;   /* when the cells are not made: the reading-pipeline's own answer for the same range, to say why (the extraction answer states only its reason) */
      if (!(got.cells || []).length) try {
        const fmt = sql(`SELECT capture_format AS f FROM readings WHERE capture_sha=?`, sha)[0]?.f;   /* a row is an object: `(row || {}).f` */
        /** @type {unknown} reading-pipeline's answer, which it states no kind for yet */
        const d = await (await import("../../../../src/reading-pipeline/index.mjs")).cellsInRange(ex.core.evidenceStore(), document, { format: fmt, sheet, fromRow: gen.lastRow, toRow: gen.lastRow, maxCells: 100 });
        direct = JSON.stringify({ format: fmt, ok: at(d, "ok"), reason: at(d, "reason"), why: at(d, "why"), cells: listOf(at(d, "cells") || []).length }).slice(0, 300);
      } catch (e) { direct = "threw " + String(e && at(e, "message") || e).slice(0, 200); }
      emit({ ev: "cells", ms: Date.now() - tc, peakMB: mb(peak), lastRow: gen.lastRow, expected: gen.lastCells, values: (got.cells || []).map((c) => String(at(c, "value"))), interpreted: got.interpreted ?? null, next_row: got.next_row ?? null,
             answer: (got.cells || []).length ? undefined : JSON.stringify(got).slice(0, 400) + (direct ? " | direct: " + direct : "") });
    } catch (e) { emit({ ev: "cells", ms: Date.now() - tc, lastRow: gen.lastRow, expected: gen.lastCells, error: String(e && at(e, "message") || e).slice(0, 300) }); }
  }
  /* G123f (S-36): a range of cells CITED and read back, equal to the generator's truth cell for cell: the last row, a range crossing a block edge of the reading's own text rows, and a range over the call's
     bound (CELLS_RANGE_MAX) read to its end by `next_row`; then the ops asked of the same file (`spec.opsAfter`: `workbookadd`, `tabledeclare`) */
  if (spec.cellRanges && gen.lastRow) {
    const ex = extractionOf(unstated(ctx)), { cellAddress, CELLS_RANGE_MAX } = await import("../../../../src/extraction/index.mjs");
    const sheet = gen.sheet || (await import("../../../../src/csv-reader/index.mjs")).CSV_SHEET_NAME;
    /* `doc.headerRows ?? NaN` is what `r <= undefined` and `r - undefined` read */
    /** @param {number} r @returns {string[] | null} */
    const truth = (r) => doc.kind === "gensheet" ? must(r <= (doc.headerRows ?? NaN) ? (Array.isArray(must(sheetTruth, "header").header[0]) ? must(sheetTruth, "header").header[r - 1] : must(sheetTruth, "header").header) : must(sheetTruth, "row").row(r - (doc.headerRows ?? NaN)), "map").map(String)
      : r === 1 ? ["id", "name", "amount", "note"] : r === gen.lastRow ? gen.lastCells
      : [String(r - 2), `name ${r - 2}`, `${((r - 2) * 37) % 9973}.${(r - 2) % 100}`, r === 2 ? "FIRSTROWMARK" : r === gen.markRows.MIDROWMARK ? "MIDROWMARK" : `council note ${r - 2} budget line`];
    const width = doc.kind === "gensheet" ? must(sheetTruth, "cols").cols : 4;
    const blocks = sql(`SELECT extent FROM capture_text WHERE capture_sha=? AND extent_kind='sheet-range' ORDER BY seq`, sha).map((r) => { try { return rowsOfRange(at(JSON.parse(String(must(r, "extent").extent)), "range")); } catch { return null; } }).filter((b) => b !== null);   /* what `filter(Boolean)` kept: a range is a pair */
    const edge = blocks.length >= 2 ? must(blocks[Math.floor((blocks.length - 1) / 2)], "1")[1] : null;
    const boundRows = Math.min(gen.lastRow, Math.ceil(CELLS_RANGE_MAX / width) * 2 + 10);
    /** @type {{[label: string]: [number, number]}} */
    const wanted = { last: [gen.lastRow, gen.lastRow] };
    if (edge) wanted.edge = [edge - 2, edge + 3];
    wanted.bound = [1, boundRows];
    /** @type {{[label: string]: RangeSeen}} */
    const ranges = {};
    for (const [label, [from, to]] of Object.entries(wanted)) {
      /** @type {unknown} the next row to ask from: `cellsOf`'s `next_row` */
      let cur = from;
      /** @type {HeldCells | null} */
      let got = null;
      /** @type {string | null} */
      let bad = null;
      let calls = 0, seen = 0;
      /** @type {Map<number, string[]>} */
      const byRow = new Map([]);
      while (cur != null && calls < 12) {
        try { got = await ex.cellsOf(sha, sheet, { fromRow: cur, toRow: to }); } catch (e) { bad = "threw " + String(e && at(e, "message") || e).slice(0, 200); break; }
        calls++; sample();
        if (!Array.isArray(got.cells)) { bad = "no cells: " + JSON.stringify(got).slice(0, 200); break; }
        for (const c of got.cells) { const a = cellAddress(unstated(c)); if (!a) continue; seen++; must(byRow.get(a.row) || byRow.set(a.row, []).get(a.row), String(a.col - 1))[a.col - 1] = String(at(c, "value")); }
        cur = got.next_row ?? null;
      }
      /** @type {{row: number, have: string[], want: string[] | null} | null} */
      let wrong = null;
      for (let r = from; r <= to && !bad && !wrong; r++) { const have = byRow.get(r) || []; if (JSON.stringify(have) !== JSON.stringify(truth(r))) wrong = { row: r, have, want: truth(r) }; }
      ranges[label] = { from, to, calls, cells: seen, error: bad, wrong, stoppedWithNext: cur != null };
    }
    /* and a range CITED by its content id and read back (`content.cellsAt`, the citation path: a range over the call's bound answers `cells_truncated` + `next_row`), equal to the truth for its rows */
    /** @type {{[label: string]: CitedSeen | string}} */
    const cited = {};
    try {
      const { contentOf } = await import("../../../../src/content/index.mjs"), content = contentOf(unstated(ctx)), last = String.fromCharCode(64 + width);
      /** @type {{[label: string]: [number, number]}} */
      const citeOf = {};
      if (edge) citeOf.edge = [edge - 2, edge + 3];
      citeOf.bound = [1, boundRows];
      for (const [label, [from, to]] of Object.entries(citeOf)) {
        const m = content.contentMint({ bundleId: id, extent: { kind: "sheet-range", sheet, range: `A${from}:${last}${to}` }, mintedBy: "member:ann", viewer: "member:ann", at: now });
        if (!m || m.ok !== true) { cited[label] = { error: "the range was not citable: " + JSON.stringify(m).slice(0, 200) }; continue; }
        const contentId = "content_id" in m ? m.content_id : undefined;   /* a mint that names no row reads as `m.content_id` did: absent */
        const got = await content.cellsAt(contentId); sample();
        /** @type {{row: number, col: number, have: string, want: string | undefined} | null} */
        let wrong = null;
        let n = 0, lastRowSeen = 0;
        for (const c of got.cells || []) { const a = cellAddress(c); if (!a) continue; n++; lastRowSeen = Math.max(lastRowSeen, a.row);
          if (String(c.value) !== must(truth(a.row), String(a.col - 1))[a.col - 1]) wrong ||= { row: a.row, col: a.col, have: String(c.value), want: must(truth(a.row), String(a.col - 1))[a.col - 1] }; }
        if (label === "edge") ids.edge = contentId;
        cited[label] = { from, to, id: contentId, cells: n, truncated: ("cells_truncated" in got ? got.cells_truncated : undefined) === true, next_row: ("next_row" in got ? got.next_row : undefined) ?? null, lastRowSeen,
                         reason: ("reason" in got ? got.reason : undefined) || null, wrong };
      }
    } catch (e) { cited.error = String(e && at(e, "message") || e).slice(0, 200); }
    emit({ ev: "ranges", blocks: blocks.length, edge, ranges, cited });
  }
  if (spec.opsAfter) {
    try { const { contentOf } = await import("../../../../src/content/index.mjs"); const m = contentOf(unstated(ctx)).contentMint({ bundleId: id, extent: { kind: "document" }, mintedBy: "member:ann", viewer: "member:ann", at: now }); ids.doc = m && ("content_id" in m ? m.content_id : undefined) || null; } catch { /* no document id: the op states it */ }
    await runOps(spec.opsAfter);
  }
  /* then the member's own read of the finished reading (`op=reading`, extraction's `readingFor`): up to 4,096 units in one answer */
  if (spec.readingFor !== false) {
    emit({ ev: "stage", name: "readingFor" });
    const tr = Date.now(); peak = used();
    const answer = extractionOf(unstated(ctx)).readingFor(sha, "class:admin");
    const answerBytes = JSON.stringify(answer).length; sample();
    const got = answer.ok ? answer : undefined;   /* a refusal (NO_SHA) holds none of the members read here: each reads as absent, as it did */
    emit({ ev: "reading", ms: Date.now() - tr, peakMB: mb(peak), answerBytes, unitsInAnswer: (got?.text_units || []).length, next: got?.next ?? null, more: got?.more, read_through: got?.read_through, total: got?.total,
           completeness: got?.completeness, basis: got?.reading && got.reading.basis, unread_pages: got?.unread_pages ?? null,
           /* the reading's own refusal, as data (reading-pipeline R54: `reason`, `size`, `bound`), so a test judges the figures, never the sentence (K3810) */
           refusal: got?.reading && got.reading.reason ? { reason: got.reading.reason, size: at(got.reading, "size") ?? null, bound: at(got.reading, "bound") ?? null } : null });
    /* then the rest of the reading, page by page by `next`, as the Document screen reads it (G38, EXTRACTION #36 J22; K4617):
       pass = every unit seen, every page under 2 MB, the child alive */
    if (spec.pageAll !== false && got?.next != null) {
      let pages = 1, units = (got.text_units || []).length, largest = answerBytes;
      /** @type {number | null} */
      let after = got.next;
      while (after != null) {
        const page = extractionOf(unstated(ctx)).readingFor(sha, "class:admin", { after });
        const b = JSON.stringify(page).length; sample();
        const pg = page.ok ? page : undefined;   /* as above: a refusal's members read as absent */
        pages++; units += (pg?.text_units || []).length; largest = Math.max(largest, b);
        after = pg?.next ?? null;
      }
      emit({ ev: "pages", pages, units, largestBytes: largest, peakMB: mb(peak) });
    }
  }
  process.exit(0);
}

if (process.argv[2] === "--child") await child(/** @type {ShapeSpec} the spec `shapeRun` wrote for its own child; `String` as JSON.parse reads its text */ (JSON.parse(String(process.argv[3]))));
