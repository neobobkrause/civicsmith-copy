/* reading-pipeline tests (G26): the child of pdf-pieces.test.mjs. One stored PDF capture read in process of its own.
 *   whole:  one `read` with no cursor (one parse), its wall time.
 *   pieces: `read` with a cursor until `more` is false, each piece timed (reported only, R-CLOCK), the store's reads and the bytes they served counted at each
 *           piece (K4847: the bars are counts), heap + array buffers polled across the run.
 * Prints one JSON line. Pieces are asked as extraction asks them (its 2 MiB index bound, 4,096 units). A reading that outgrows the old space this process was started with (`--max-old-space-size`) dies. */
import { readFileSync } from "node:fs";
import { registerDoctype } from "../../../../docprofile/registry.mjs";
import { registerDoctypes } from "../../../../doctypes/index.mjs";
import { read } from "../../../src/reading-pipeline/index.mjs";
import { fresh, hold, doc, evidenceStore } from "./fixture.mjs";
/** @import { ReadAnswer, Reading, PieceFacts } from "../../../src/reading-pipeline/index.mjs" */
/** @import { CaptureDoc } from "./fixture.mjs" */

registerDoctypes(registerDoctype);
const [mode, file] = process.argv.slice(2);
const used = () => { const m = process.memoryUsage(); return m.heapUsed + m.arrayBuffers; };
if (file === undefined) throw new Error("pdf-pieces-child: name a file");
const bytes = new Uint8Array(readFileSync(file));
const world = fresh();
const digest = await hold(world.evidence, bytes);
/** The read this child makes: a whole read (no cursor) or a piece (a cursor, null for the first).
 * @param {CaptureDoc} document @param {{cursor?: string | null | undefined, unitsBudget: number, maxUnits?: number}} extra @returns {Promise<ReadAnswer>} */
const call = (document, extra) => {
  /* none, where the combination gives none: `read` reads a null view as none, as it reads an absent one */
  const view = world.view() ?? null;
  const evidence = evidenceStore(world.evidence);
  return extra.cursor === undefined
    ? read(document, { evidence, env: {}, storeName: "bio", view, unitsBudget: extra.unitsBudget })
    : read(document, { evidence, env: {}, storeName: "bio", view, cursor: extra.cursor, unitsBudget: extra.unitsBudget, maxUnits: extra.maxUnits });
};
const document = doc({ digest, bytes: bytes.length, ct: "application/pdf", format: "pdf" });
let peak = 0;
const timer = setInterval(() => { const v = used(); if (v > peak) peak = v; }, 2);
const t0 = performance.now();
if (mode === "whole") {
  const made = await call(document, { unitsBudget: Infinity });
  if (!made.reading) throw new Error("a whole read answers a reading");
  console.log(JSON.stringify({ ms: performance.now() - t0, units: (made.text_units || []).length, pages: "page_count" in made.reading ? made.reading.page_count : undefined, served: world.evidence.served }));
} else {
  /** @type {number[]} */
  const ms = [];
  /** @type {number[]} */
  const gets = [];
  /** @type {number[]} */
  const served = [];
  /** @type {Set<number | undefined>} */
  const pages = new Set();
  /** @type {(number | null)[]} */
  const perPiece = [];
  /** @type {string | null | undefined} */
  let cursor = null;
  let units = 0;
  /** @type {Reading | PieceFacts | null | undefined} */
  let first = null;
  for (let g = 0; g < 400; g++) {
    const t = performance.now(), g0 = world.evidence.calls.filter((c) => c[0] === "get").length, s0 = world.evidence.served;
    const out = await call(document, { cursor, unitsBudget: 2 * 1048576, maxUnits: 4096 });
    ms.push(performance.now() - t);
    gets.push(world.evidence.calls.filter((c) => c[0] === "get").length - g0); served.push(world.evidence.served - s0);
    if (out.refused) { console.log(JSON.stringify({ refused: out.refused.code, ms })); process.exit(0); }
    first ||= out.reading;
    perPiece.push(out.piece && out.piece.pages ? (out.piece.pages[1] ?? NaN) - (out.piece.pages[0] ?? NaN) : null);   /* a range states both ends; `?? NaN` is the arithmetic of a missing one */
    for (const u of out.text_units || []) { units++; pages.add(u.extent.page); }
    if (out.more !== true) break;
    cursor = out.cursor;
  }
  console.log(JSON.stringify({ ms, gets, served, perPiece, totalMs: performance.now() - t0, units, distinctPages: pages.size, pageCount: first && ("page_count" in first ? first.page_count : undefined),
                               peakMB: peak / 1048576, bytesMB: bytes.length / 1048576 }));
}
clearInterval(timer);
