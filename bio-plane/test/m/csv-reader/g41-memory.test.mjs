/* csv-reader, proposed R19 (G41, K4636): a body is read in bounded memory, whatever its size up to the bound. No record list is
   kept and no cell is made at intake, so what the reader holds is the sheet's text and its row numbers. The read runs in a child
   at a small old-space cap (`--expose-gc`), and a record list or a cell list would not fit. The figures are the job's measure
   (lowest surviving cap for an 8 MiB body: 33 MB; what it still holds after a full GC with `parts` alive: 9.8 MB); no figure is
   asserted for the largest body, which is measured at the plane's real shape (the job record). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const CHILD = fileURLToPath(new URL("./g41-memory-child.mjs", import.meta.url));
const MIB = 1024 * 1024;

/** The child's one JSON line (the last of its output), as the child wrote it (g41-memory-child.mjs).
 *  @typedef {{ok: boolean, bodyBytes: number, retainedMB: number, cellsHeld: boolean, cellsNull: boolean, textHasLast: boolean,
 *    usedRows: number, lastCell: string | null, partsKept: boolean}} ChildReport */
/** @param {unknown} v @returns {v is ChildReport} */
function isReport(v) {
  return typeof v === "object" && v !== null
    && "ok" in v && typeof v.ok === "boolean" && "bodyBytes" in v && typeof v.bodyBytes === "number"
    && "retainedMB" in v && typeof v.retainedMB === "number" && "cellsHeld" in v && typeof v.cellsHeld === "boolean"
    && "cellsNull" in v && typeof v.cellsNull === "boolean" && "textHasLast" in v && typeof v.textHasLast === "boolean"
    && "usedRows" in v && typeof v.usedRows === "number" && "lastCell" in v && (typeof v.lastCell === "string" || v.lastCell === null)
    && "partsKept" in v && typeof v.partsKept === "boolean";
}
/** The child's report: the last line of its output. @param {string} stdout @returns {ChildReport} */
function reportOf(stdout) {
  const v = JSON.parse(stdout.trim().split("\n").at(-1) ?? "");
  if (!isReport(v)) throw new Error(`the child's last line is not its report: ${stdout.slice(0, 300)}`);
  return v;
}

test("R19 (proposed) an 8 MiB CSV is read in a 64 MB old space with its cells held, its last row in the text and its last cell made by cellsIn, holding about its own size", () => {
  const r = spawnSync(process.execPath, ["--expose-gc", "--max-old-space-size=64", CHILD, String(8 * MIB)], { encoding: "utf8", timeout: 120_000 });
  assert.equal(r.status, 0, `the read survived (status ${r.status}, signal ${r.signal}): ${String(r.stderr).slice(0, 300)}`);
  const out = reportOf(r.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.cellsHeld, true);
  assert.equal(out.cellsNull, true);
  assert.equal(out.textHasLast, true);
  assert.equal(out.lastCell, "LASTROWMARK");
  assert.ok(out.retainedMB < 2 * (out.bodyBytes / MIB), `what the read holds is about the text it made, not a record or cell list: ${out.retainedMB.toFixed(1)} MB for ${(out.bodyBytes / MIB).toFixed(1)} MiB`);
});

test("R19 R9 (L, G131i) a 50 MiB CSV, the standard's size, is read in a 192 MB old space with its cells held and its last row reached by cellsIn", () => {
  /* The platform check of the light kinds at the standard (the capped child; the workerd isolate is 128 MB in all, which this
     figure does not claim): the body's own bytes are outside the old space, the text is about its size, the walk holds no
     record list. Measured by the job: it survives at 144 MB and not at 128 MB (the job record). */
  const r = spawnSync(process.execPath, ["--expose-gc", "--max-old-space-size=192", CHILD, String(50 * MIB - 1024)], { encoding: "utf8", timeout: 300_000 });
  assert.equal(r.status, 0, `the read survived (status ${r.status}, signal ${r.signal}): ${String(r.stderr).slice(0, 300)}`);
  const out = reportOf(r.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.cellsHeld, true);
  assert.equal(out.textHasLast, true);
  assert.equal(out.lastCell, "LASTROWMARK");
  assert.ok(out.retainedMB < 2 * (out.bodyBytes / MIB), `what the read holds is about the text it made: ${out.retainedMB.toFixed(1)} MB for ${(out.bodyBytes / MIB).toFixed(1)} MiB`);
});

