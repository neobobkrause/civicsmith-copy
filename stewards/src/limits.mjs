/* stewards: the protective limits (R4, R8; K1881). A limit is counted in fixed sub-windows holding only the
   fingerprint, the sub-window and the count; a span ("any hour") sums every sub-window that touches it, so the count in
   any span never passes the limit, at the cost of refusing up to one sub-window early. */
/** The scopes of the limits, as the store keeps their counts.
 * @typedef {"source_hour"|"source_day"|"service_day"|"signin"} LimitScope */
/** A protective limit: its scope, the most it lets through in any span, the span and the sub-window, in milliseconds.
 * @typedef {Readonly<{scope: LimitScope, max: number, span: number, bucket: number}>} Limit */
/** One sub-window's count of a limit, as the store reads it back.
 * @typedef {{bucket: number, n: number}} CountRow */

export const MINUTE = 60e3, HOUR = 60 * MINUTE, DAY = 24 * HOUR;

/** @type {Readonly<{sourceHour: Limit, sourceDay: Limit, serviceDay: Limit, signin: Limit}>} */
export const LIMITS = Object.freeze({
  sourceHour: Object.freeze({ scope: "source_hour", max: 5, span: HOUR, bucket: 10 * MINUTE }),
  sourceDay: Object.freeze({ scope: "source_day", max: 20, span: DAY, bucket: HOUR }),
  serviceDay: Object.freeze({ scope: "service_day", max: 200, span: DAY, bucket: HOUR }),
  signin: Object.freeze({ scope: "signin", max: 5, span: 15 * MINUTE, bucket: MINUTE }),
});
export const UNDECIDED_MAX = 1000;
export const SESSION_MS = 12 * HOUR;
export const PAGE_SIZE = 100;
export const SERVICE_SOURCE = "*";

/* The sub-windows whose counts fall in the span ending at `now`. */
/** @param {Limit} limit @param {number} now @returns {number} */
export const firstBucket = (limit, now) => Math.floor((now - limit.span) / limit.bucket);
/** @param {Limit} limit @param {number} now @returns {number} */
export const bucketOf = (limit, now) => Math.floor(now / limit.bucket);

/* `rows`: [{bucket, n}] for the span. Answers null while under the limit, else the whole seconds until enough of the
   counts leave the span for one more to fit. */
/** @param {Limit} limit @param {ReadonlyArray<CountRow>} rows @param {number} now @returns {number | null} */
export function retryAfter(limit, rows, now) {
  const sorted = [...rows].sort((a, b) => a.bucket - b.bucket);
  let total = sorted.reduce((s, r) => s + r.n, 0);
  if (total < limit.max) return null;
  for (const r of sorted) {
    total -= r.n;
    if (total < limit.max) {
      const leaves = (r.bucket + 1) * limit.bucket + limit.span;
      return Math.max(1, Math.ceil((leaves - now) / 1000));
    }
  }
  return Math.ceil(limit.span / 1000);
}

/* The oldest sub-window any limit still reads; older counts are dropped. */
/** @param {number} now @returns {Record<string, number>} the oldest sub-window each limit still reads, by its scope */
export const oldestKept = (now) => Object.fromEntries(Object.values(LIMITS).map((l) => [l.scope, firstBucket(l, now)]));
