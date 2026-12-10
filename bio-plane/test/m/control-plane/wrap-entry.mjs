/* The reader of `wrap-entry.mjs`'s counts, for the tests that run the counting door under Miniflare. Pure: it imports nothing of the plane. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

/** The counting door as Miniflare takes it: `{scriptPath, script}`. The Worker's source is `wrap-entry.worker.txt`, the plane's default export wrapped (its header says what it counts); it is
 *  read as text and named the plane's module by path here, so this file names no module of a later layer. */
const HERE = dirname(fileURLToPath(import.meta.url));
export const WRAP = join(HERE, "wrap-entry.worker.mjs");
export const wrapScript = () => ({ scriptPath: WRAP, script: readFileSync(join(HERE, "wrap-entry.worker.txt"), "utf8").replace("__PLANE__", join(HERE, "../../../src/plane/index.mjs")) });

/**
 * One count of a counted answer: how many calls, their time, and the bytes (R2's; the door writes 0 where none are got or put).
 * @typedef {{n: number, ms: number, bytes: number}} Count
 */
/**
 * The counts of one group, by key (a route, a method, `<bucket>.<method>`).
 * @typedef {{[key: string]: Count}} Counts
 */
/**
 * The counts a counted answer carries, as the counting door writes them (`wrap-entry.worker.txt`'s header).
 * @typedef {{do: Counts, rpc: Counts, r2: Counts, object: Counts}} Calls
 */
/**
 * The counts as the door's header may carry them: any group it names, over the empty ones.
 * @typedef {{do?: Counts, rpc?: Counts, r2?: Counts, object?: Counts}} SomeCalls
 */
/**
 * One call of the Worker's, in the order they began and ended.
 * @typedef {{kind: string, name: string, start: number, end: number}} WrapEvent
 */
/**
 * What a counted answer is read from: its headers (a Response, or `{headers}`).
 * @typedef {{headers: {get(name: string): string | null}}} Counted
 */

/** The counts a counted answer carries: `{do, rpc, r2, object}`, each a map of `{n, ms, bytes?}` by key (all empty when the header is absent).
 * @param {Counted} res
 * @returns {Calls}
 */
export function readCalls(res) {
  const raw = res.headers.get("x-wrap-calls");
  /** @type {Calls} */
  const none = { do: {}, rpc: {}, r2: {}, object: {} };
  if (!raw) return none;
  try { return { ...none, .../** @type {SomeCalls} the counting door's own header, written by this folder's `wrap-entry.worker.txt` */ (JSON.parse(raw)) }; } catch { return none; }
}

/** The number of calls to the object (by route) a counted answer made, all routes or the ones named.
 * @param {{do: Counts, rpc?: Counts, r2?: Counts, object?: Counts}} calls a Calls, or the groups of one a caller makes
 * @param {string[] | null} [routes]
 * @returns {number}
 */
export function doCalls(calls, routes = null) {
  return Object.entries(calls.do).filter(([route]) => !routes || routes.includes(route)).reduce((n, [, e]) => n + e.n, 0);
}

/** The number of R2 calls a counted answer made, by the Worker and inside the object, optionally of one method (`get`, `put`, `head`...).
 * @param {{do?: Counts, rpc?: Counts, r2: Counts, object: Counts}} calls a Calls, or the groups of one a caller makes
 * @param {string | null} [method]
 * @returns {number}
 */
export function r2Calls(calls, method = null) {
  /** @param {Counts} group */
  const count = (group) => Object.entries(group).filter(([key]) => !method || key.endsWith(`.${method}`)).reduce((n, [, e]) => n + e.n, 0);
  return count(calls.r2) + count(calls.object);
}

/** The Worker's calls in the order they began and ended, `[{kind, name, start, end}]`, from an answer to a request that carried the header `x-wrap-events: 1`.
 * @param {Counted} res
 * @returns {WrapEvent[]}
 */
export function readEvents(res) {
  try {
    return /** @type {[string, string, number, number][]} the counting door's own header, written by this folder's `wrap-entry.worker.txt` */ (JSON.parse(res.headers.get("x-wrap-events") || "[]"))
      .map(([kind, name, start, end]) => ({ kind, name, start, end }));
  } catch { return []; }
}
/** The most calls in flight at once among the events that `pick` keeps (two overlap exactly when neither ended before the other began).
 * @param {WrapEvent[]} events
 * @param {(e: WrapEvent) => boolean} [pick]
 * @returns {number}
 */
export function peak(events, pick = () => true) {
  const keep = events.filter(pick);
  let best = 0;
  for (const e of keep) best = Math.max(best, keep.filter((x) => x.start <= e.start && x.end > e.start).length);
  return best;
}
/** The longest chain of calls awaited one after another: each began after the one before it ended.
 * @param {WrapEvent[]} events
 * @param {(e: WrapEvent) => boolean} [pick]
 * @returns {number}
 */
export function depth(events, pick = () => true) {
  const keep = events.filter(pick).sort((a, b) => a.start - b.start);
  /** @type {number[]} */
  const best = [];
  /* an earlier event's chain is always set before it is read; `?? NaN` is what Math.max made of a missing one */
  keep.forEach((e, i) => { best[i] = 1 + Math.max(0, ...keep.slice(0, i).filter((x) => x.end < e.start).map((x) => best[keep.indexOf(x)] ?? NaN)); });
  return Math.max(0, ...best);
}
