/* docprofile tests (R38): one `readText` over a very large text in a process of its own, so its memory is its alone.
 * Run by memory.test.mjs as `node --expose-gc memory-child.mjs <idle|measure> [pages] [chars-per-page]`.
 *   idle:    nothing read; prints {baseMB}.
 *   twin:    as measure, with `doctypeForYielding` (R39) in place of `readText`: the same text, a real yield before each type.
 *   sheet:   (R38, a text over the classification bound) a CSV-shaped sheet of `pages` bytes (`document` and `sheets[0].text` the one
 *            string, as csv-reader emits it) read by `readText` under a 2 MB young generation, as the plane's isolate runs, with
 *            stand-in types that read the text and its `window` they are handed; no collection runs in the measured stretch.
 *            Prints {baseMB, peakMB, ...} with `answers` holding what the type was handed.
 *   measure: the text of the size given (I2's `document` and `pages[]`, the two-byte text a PDF with one character past
 *            U+00FF yields) is built and held in a worker thread, as the caller holds it; after a collection the worker
 *            runs `readText` (synchronously, with a type that scans `ctx.pages` and a fallback) while this thread polls
 *            the worker's heap + external memory as fast as it answers, above that baseline. Prints
 *            {baseMB, peakMB, samples, ms, chars, answers}, `answers` being what the type saw and read.
 * The registry holds only these stand-in types (this module holds none, R36); the answers of the real types are doctypes'. */
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
/** @import { SuppliedText, SuppliedPage, ClassifyWindow, TypeReading } from "../doctypes/index.mjs" */
/** @import { DoctypeAnswer } from "../doctypes/registry.mjs" */
/** @import { Reading } from "../readtext.mjs" */

/** What the main thread hands the worker.
 * @typedef {Object} WorkerTask
 * @property {string | undefined} mode
 * @property {number} pages
 * @property {number} per */

/** The worker's messages: its baseline is taken, it idles, or what it measured and read.
 * @typedef {{ base: true, idle?: undefined } | { idle: true, base?: undefined } | WorkerResult} FromWorker */
/** @typedef {Object} WorkerResult
 * @property {undefined} [base]
 * @property {undefined} [idle]
 * @property {number} endMB
 * @property {number} ms
 * @property {number} chars
 * @property {object} answers */

/** The twin's reading: `doctypeForYielding`'s answer, in the place of `readText`'s.
 * @typedef {Object} TwinReading
 * @property {number} chars
 * @property {true} determined
 * @property {DoctypeAnswer} doctype
 * @property {number} position_parts
 * @property {"document"} text_from
 * @property {TypeReading} parsed */

const MB = 1048576;
if (isMainThread) {
  const [mode, pages, per] = process.argv.slice(2);
  const w = new Worker(fileURLToPath(import.meta.url), { workerData: { mode, pages: Number(pages), per: Number(per) },
                                                      ...(mode === "sheet" ? { resourceLimits: { maxYoungGenerationSizeMb: 2 } } : {}) });
  let base = 0, peak = 0, samples = 0, stop = false;
  const heap = /** @returns {Promise<number>} */ async () => { const h = await w.getHeapStatistics(); return h.used_heap_size + h.external_memory; };
  w.on("message", /** @param {FromWorker} m */ async (m) => {
    if (m.base) {
      base = await heap();
      (async () => { while (!stop) { let v = 0; try { v = (await heap()) - base; } catch { break; } /* the worker ended under a poll in flight */ samples++; if (v > peak) peak = v; } })();
      w.postMessage("go");
    } else if (m.idle) {
      console.log(JSON.stringify({ baseMB: (await heap()) / MB })); w.terminate();
    } else {
      stop = true;
      console.log(JSON.stringify({ baseMB: base / MB, peakMB: Math.max(peak, m.endMB * MB) / MB, samples, ...m }));
      w.terminate();
    }
  });
  w.on("error", /** @param {Error} e */ (e) => { console.error(e); process.exit(1); });
} else {
  const { CONFIDENCE, CONTRACT, registerDoctype, readText, doctypeForYielding } = await import("../registry.mjs");
  const port = parentPort ?? (() => { throw new Error("memory-child: a worker without its parent port"); })();
  const used = () => { const m = process.memoryUsage(); return m.heapUsed + m.arrayBuffers; };
  /** @type {WorkerTask} */
  const task = workerData;
  const { mode, pages: N, per: PER } = task;
  if (mode === "idle") { global.gc(); global.gc(); port.postMessage({ idle: true }); }
  else if (mode === "sheet") await measureSheet();
  else await measure(mode === "twin");
  async function measureSheet() {
    const rows = ["id,name,amount,note"];
    for (let n = 20, i = 0; n < N; i++) { const r = `${i},"name ${i}",${(i * 37) % 9973}.${i % 100},"council note ${i} budget line"`; rows.push(r); n += r.length + 1; }
    const text = rows.join("\n"); rows.splice(0);
    const supplied = { document: text, sheets: [{ sheet: 0, name: "table", text }], undetermined: [], counts: { chars: text.length, undetermined: 0 } };
    /** @type {{ text: number, window: ClassifyWindow | null | undefined, calls: number }} */
    const seen = { text: 0, window: null, calls: 0 };
    registerDoctype({
      key: "reads_view", label: "stand-in: reads what it is handed", version: 1, contract: CONTRACT.SUBSTANCE,
      detect(ctx) {
        seen.calls++;
        if (ctx.text === undefined) throw new TypeError("the type was handed no text");
        seen.text = ctx.text.length; seen.window = ctx.window;
        for (let at = ctx.text.indexOf("\n"); at >= 0; at = ctx.text.indexOf("\n", at + 1)) { /* a pass over every line of what it is handed */ }
        if (ctx.work === undefined) throw new TypeError("the type was handed no work");
        ctx.work.chars += ctx.text.length;
        return { match: false };
      },
      parse: () => ({ entities: [], facts: {} }),
    });
    registerDoctype({ key: "generic", label: "stand-in fallback", version: 1, fallback: true, contract: CONTRACT.SUBSTANCE,
      detect: () => ({ match: false }), parse: () => ({ entities: [], facts: {} }) });
    global.gc(); global.gc();
    const base = used();
    port.postMessage({ base: true });
    await new Promise(/** @param {(value: unknown) => void} go */ (go) => port.once("message", go));
    const t0 = performance.now();
    const r = readText(supplied, {});
    const ms = performance.now() - t0;
    if (!r.determined) throw new TypeError(`the text was not read: ${r.why}`);
    port.postMessage({ endMB: Math.max(0, used() - base) / MB, ms, chars: text.length,
      answers: { determined: r.determined, type: r.doctype.type.key, calls: seen.calls, sawText: seen.text, window: seen.window,
                 classifiedOver: r.doctype.classified_over || null, work: r.doctype.work } });
  }
  /** @param {boolean} twin */
  async function measure(twin) {
  const line = "Council Resolution 2024-001 \u2014 the fiscal year budget, Section 4.2, adopted by the Board.\n";
  /** @type {SuppliedPage[]} */
  const pages = [];
  for (let i = 0; i < N; i++) {
    let t = `Page ${i + 1}\n`;
    while (t.length < PER) t += line;
    pages.push({ page: i, text: t.slice(0, PER), undetermined: [] });
  }
  const document = pages.map((p) => p.text).join("\n");
  /** @type {SuppliedText} */
  const supplied = { document, pages, undetermined: [], counts: { chars: 0, undetermined: 0 } };
  /** @type {SuppliedPage[] | null | undefined} */
  let seenPages = null;
  let scanned = 0, sawText = 0;
  registerDoctype({
    key: "scans_pages", label: "stand-in: scans page by page", version: 1, contract: CONTRACT.SUBSTANCE,
    detect(ctx) {
      seenPages = ctx.pages;
      if (ctx.text === undefined) throw new TypeError("the type was handed no text");
      sawText = ctx.text.length;
      let n = 0;
      if (ctx.pages === undefined) throw new TypeError("the type was handed no pages");
      for (const p of ctx.pages) if (/Resolution 2024-001/.test(p.text ?? "")) n++;
      scanned = n;
      return n ? { match: true, confidence: CONFIDENCE.CERTAIN, signals: ["pages"] } : { match: false };
    },
    parse(ctx) { if (ctx.pages === undefined) throw new TypeError("the type was handed no pages"); return { entities: [], facts: { pages: ctx.pages.length } }; },
  });
  registerDoctype({ key: "generic", label: "stand-in fallback", version: 1, fallback: true, contract: CONTRACT.SUBSTANCE,
    detect: () => ({ match: false }), parse: () => ({ entities: [], facts: {} }) });
  global.gc(); global.gc();
  const base = used();
  port.postMessage({ base: true });
  await new Promise(/** @param {(value: unknown) => void} go */ (go) => port.once("message", go));
  const t0 = performance.now();
  /* twin: R39's `doctypeForYielding` over the same text, awaiting a real turn of the loop before each type (the text is long). */
  /** @type {Reading | TwinReading} */
  let r;
  if (twin) {
    const d = await doctypeForYielding({ text: document, pages }, { yieldNow: () => new Promise(/** @param {(value: unknown) => void} go */ (go) => setImmediate(go)) });
    r = { chars: document.length, determined: true, doctype: d, position_parts: pages.length, text_from: "document", parsed: { entities: [], facts: { pages: pages.length } } };
  } else r = readText(supplied, {});
  const ms = performance.now() - t0;
  if (!r.determined) throw new TypeError(`the text was not read: ${r.why}`);
  port.postMessage({ endMB: Math.max(0, used() - base) / MB, ms, chars: document.length,
    answers: { determined: r.determined, type: r.doctype.type.key, confidence: r.doctype.confidence, also: r.doctype.also,
               parsed: r.parsed, positionParts: r.position_parts, textFrom: r.text_from,
               typeSawPages: seenPages === pages, scanned, sawText, classifiedOver: r.doctype.classified_over || null } });
  }
}
