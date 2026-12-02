/* The byte ledger, the one cap convention and the platform's measured figures (runtime-limits R32, R33, R34; fix round 9
 * G123a; K4838, K4840 (2)). Pure: a ledger keeps its counters inside the object its caller made; nothing here reads a
 * clock, a store, the network or the Markdown file the measured rows are recorded in. */

const MiB = 1048576;

/** One platform figure (R34): its value and the ruling or `PLATFORM.md` row it rests on.
 * @typedef {Readonly<{value: number, source: string}>} PlatformFigure */
/** The platform's figures a gated job depends on (R34), each frozen.
 * @typedef {Readonly<{isolate_memory_bytes: PlatformFigure, idle_bytes: PlatformFigure, cpu_ms: PlatformFigure,
 *   LAND_BATCH_BYTES: PlatformFigure, request_body_max: PlatformFigure}>} PlatformFigures */

/** @param {number} value @param {string} source @returns {PlatformFigure} */
const figure = (value, source) => Object.freeze({ value, source });

/* `source` is the ruling the value rests on until BOB records the measured row in PLATFORM.md; the same commit then
   changes `value` and sets `source` to `PLATFORM.md P-M<n>`. No entry changes its value without a source naming a row. */
/** @type {PlatformFigures} */
export const PLATFORM_FIGURES = Object.freeze({
  isolate_memory_bytes: figure(268435456, "K4838"),
  idle_bytes: figure(52428800, "K4616"),
  cpu_ms: figure(300000, "K4838"),
  LAND_BATCH_BYTES: figure(1048576, "K4838"),
  request_body_max: figure(104857600, "K4838"),
});

/** @param {number} n @returns {number} @throws {TypeError} when `n` is not a non-negative safe integer */
const count = (n) => {
  if (!Number.isSafeInteger(n) || n < 0) throw new TypeError(`a byte count is a non-negative integer, not ${String(n)}`);
  return n;
};

/** One ledger (R32): `hold` and `release` throw a `TypeError` for a count that is not a non-negative integer.
 * @typedef {Object} ByteLedger
 * @property {(n: number, tag: string) => void} hold adds `n` bytes under `tag`
 * @property {(n: number, tag: string) => void} release takes `n` bytes off `tag`, never below zero
 * @property {() => number} peak the largest `held()` the ledger has reached
 * @property {() => number} held the bytes held now, over all tags
 * @bound n: a non-negative safe integer
 */
/* Counts the bytes of the backing stores (buffers, ranges, decoded copies) a reader holds, by tag. */
/** @returns {ByteLedger} */
export const byteLedger = () => {
  const tags = new Map(/** @type {Array<[string, number]>} */ ([]));
  let now = 0, peak = 0;
  return {
    hold(n, tag) {
      count(n);
      tags.set(tag, (tags.get(tag) ?? 0) + n);
      now += n;
      if (now > peak) peak = now;
    },
    release(n, tag) {
      count(n);
      const had = tags.get(tag) ?? 0, off = Math.min(n, had);
      tags.set(tag, had - off);
      now -= off;
    },
    peak: () => peak,
    held: () => now,
  };
};

/* The old-space cap, in whole megabytes, of a capped child holding `N` MB of backing bytes: the isolate's memory less the
   platform's idle figure less N. The one formula for a PDF run and a sheet run. */
/** @param {number} N the backing bytes the child holds, in MB
 *  @returns {number} the old-space cap in whole megabytes, zero or more
 *  @throws {TypeError} when `N` is not a finite non-negative number
 *  @bound N: a finite number, zero or more */
export const capFor = (N) => {
  if (typeof N !== "number" || !Number.isFinite(N) || N < 0) throw new TypeError(`capFor takes a non-negative number of MB, not ${String(N)}`);
  const { isolate_memory_bytes, idle_bytes } = PLATFORM_FIGURES;
  return Math.max(0, Math.floor((isolate_memory_bytes.value - idle_bytes.value) / MiB - N));
};
