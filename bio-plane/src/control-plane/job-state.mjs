/* control-plane R135 (fix round 9, G126, G135f; K4831 (5); plane R97, R80): THE READING'S JOB STATE, answered from the job row. `op=reading` answers, beside the stored
   reading's units and `completeness`, `job`: `state` (the row's: `queued`, `fetching`, `reading`, `partial`, `refused`, `finished`, `final`), the counters (`written`,
   `skipped`, `owed`, `failed`) with `failed_why`, the cursor as a position (`{at, of}` where the row states the total), `last_progress_at`, `priority`, and the
   refusal's `verdict` (`size`, `limit`, `bound_key`) when the state is `refused`; with no row, `state: null` and the stored reading alone. The rows are plane's
   (`owedwork`'s `view`, whose `job_state` is R97's state); the owner of a reading is never asked what its state is. Pure. */

/** @import { JsonValue, JsonObject } from "../answer-envelope/index.mjs" */

/** A row's cursor as a position: where the reading is, and of how much where the row states the total.
 *  @typedef {{at: number, of?: number}} Position
 *  @bound at: a safe whole number, zero or more; of: a safe whole number, one or more */
/** The `job` object `op=reading` answers (R135): with no row, `state: null` alone; else the row's state and kind, its counters, `failed_why` by cause, the
 *  cursor as a position, the last progress, the priority, and a refused row's verdict (its three figures as the row states them, else null).
 *  @typedef {Object} JobState
 *  @property {string | null} state
 *  @property {string} [kind]
 *  @property {number} [written]
 *  @property {number} [skipped]
 *  @property {number} [owed]
 *  @property {number} [failed]
 *  @property {JsonObject} [failed_why]
 *  @property {Position | null} [cursor]
 *  @property {number | null} [last_progress_at]
 *  @property {"raised" | null} [priority]
 *  @property {{size: JsonValue, limit: JsonValue, bound_key: JsonValue}} [verdict]
 *  @bound written, skipped, owed, failed: safe whole numbers, zero or more (anything else the row states reads 0)
 */

/** @type {readonly string[]} */
const KINDS = Object.freeze(["reading", "ocr"]);
/** @param {JsonValue | undefined} v @returns {number} */
const COUNT = (v) => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : 0);
/** The value when it is a plain object (no list), else null. @param {JsonValue | undefined} v @returns {JsonObject | null} */
const plain = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);

/** The cursor of a row as a position: `{at, of}` (`of` only where the row states the total), else null.
 *  @param {JsonValue | undefined} row the job row, as the plane lists it
 *  @returns {Position | null} */
export function positionOf(row) {
  const r = plain(row);
  const d = r ? plain(r.detail) : null;
  const c = (r ? plain(r.cursor) : null) ?? (d ? plain(d.cursor) : null);
  if (!c) return null;
  const at = [c.page, c.pages_done, c.at, c.next, c.offset].filter((x) => typeof x === "number").find((x) => Number.isSafeInteger(x) && x >= 0);
  if (at === undefined) return null;
  const of = [c.pages, c.total, c.of, c.size].filter((x) => typeof x === "number").find((x) => Number.isSafeInteger(x) && x > 0);
  /** @type {Position} */
  const position = { at };
  if (of !== undefined) position.of = of;
  return position;
}

/** `jobStateOf(rows)` -> the `job` object for one digest, from the rows plane lists for it (any kinds); the `reading` row speaks, else the `ocr` row; `state: null` with none.
 *  @param {JsonValue | undefined} rows the rows plane lists for the digest; anything but a list of objects holds no row
 *  @returns {JobState} */
export function jobStateOf(rows) {
  const list = Array.isArray(rows) ? rows.flatMap((r) => { const o = plain(r); return o ? [o] : []; }) : [];
  const kind = KINDS.find((k) => list.some((r) => r.kind === k));
  const row = kind === undefined ? undefined : list.find((r) => r.kind === kind);
  if (!row || kind === undefined) return { state: null };
  const state = typeof row.job_state === "string" ? row.job_state : typeof row.state === "string" && row.state !== "owed" && row.state !== "final" ? row.state : row.state === "final" ? "final" : "queued";
  const position = positionOf(row);
  const verdict = plain(row.verdict);
  const progress = row.last_progress_at;
  /** @type {JobState} */
  const job = {
    state, kind,
    written: COUNT(row.written), skipped: COUNT(row.skipped), owed: COUNT(row.owed), failed: COUNT(row.failed),
    failed_why: plain(row.failed_why) ?? {},
    cursor: position,
    last_progress_at: typeof progress === "number" && Number.isFinite(progress) ? progress : null,
    priority: row.priority === "raised" ? "raised" : null,
  };
  if (state === "refused" && verdict) job.verdict = { size: verdict.size ?? null, limit: verdict.limit ?? null, bound_key: verdict.bound_key ?? null };
  return job;
}
