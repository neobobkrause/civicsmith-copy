/* retrieval — the projection of one bundle.md (R2, R53), pure: no database, no clock of its own. */
import { parseFrontmatter } from "../record-grammar/frontmatter.mjs";
import { normalizeType } from "../record-grammar/types.mjs";
/** @import { FrontMap } from "../record-grammar/frontmatter.mjs" */

/** R2, R53: a bundle's projection, column to value: text, a number (`annotations_open`, `action_risk_tier`), a 0/1 flag, or null where the document does not
 *  say. @typedef {{[column: string]: string | number | null}} Projection */
/** An object an action-facts provider answers, read member by member. @typedef {{readonly [key: string]: unknown}} Facts */
/** R53: `actions`' registered `actionFacts(bundleMd, nowMs)`: an object of the six facts, or anything else for none.
 *  @typedef {(bundleMd: string, nowMs: number) => unknown} ActionFactsFn */

/** @param {unknown} v @returns {v is Facts} any object, as `v && typeof v === "object"` reads it */
const isFacts = (v) => !!v && typeof v === "object";

/* IC-24 / REC-59: the bound `op=projection`'s CORPUS arms apply (R5), NAMED rather than buried in the statement, on
   the same reasoning REC-57 applied to `op=exportlog`'s literal `LIMIT 200` — a cap nothing names is a cap the roster
   walk can only find by matching a number. `_MAX` is `op=list`'s ceiling, deliberately, because these two answer the
   same question about the same table and a second ceiling would be a second fact to keep in step. */
/** @type {number} */
export const PROJECTION_LIMIT_DEFAULT = 200;
/** @type {number} */
export const PROJECTION_LIMIT_MAX = 5000;

/* The columns R2 derives, in the order the writer sets them; `fts_id` is the text index's key and not derived. */
/** @type {readonly string[]} */
export const PROJECTION_COLS = Object.freeze([
  "schema_id", "produced_mode", "capability_tier", "source_locator",
  "source_authority", "source_retrieved", "source_status", "content_hash",
  "monitor_enabled", "monitor_frequency", "monitor_last_checked",
  "annotations_open", "reeval_flag", "reeval_since", "reeval_source",
  "action_kind", "action_risk_tier", "action_counterparty_state",
  "action_resolution", "action_clock_next", "action_clock_overdue", "fm_json",
]);

/* R53: the six action columns and the fact each is read from, as `actions.actionFacts` answers them (actions R12). */
/** @type {ReadonlyArray<readonly [string, string]>} */
const ACTION_FACTS = Object.freeze([
  ["action_kind", "kind"], ["action_risk_tier", "risk_tier"], ["action_counterparty_state", "counterparty_state"],
  ["action_resolution", "resolution"], ["action_clock_next", "clock_next"], ["action_clock_overdue", "clock_overdue"],
]);

/** A projection of nulls, one per column. @returns {Projection} */
const empty = () => {
  /** @type {Projection} */ const o = {};
  for (const c of PROJECTION_COLS) o[c] = null;
  return o;
};

/** R2, R53: the projection derived from a bundle.md, using the CATALOGUE'S OWN parser so the store's view and the
 *  checker's view cannot disagree about what the document says. Returns nulls rather than guesses when frontmatter
 *  does not parse: a wrong value in a filterable column is worse than an absent one, because a filter silently
 *  under-reports and the member cannot tell.
 *
 *  `actionFacts(bundleMd, nowMs)` is what `actions` registered (R53); this module holds no copy of the clock rule.
 *  Only a bundle whose type normalises to `action` asks it (D-526: through the catalogue's `normalizeType`, the one
 *  membership question every other type test asks, never the raw key). With nothing registered, or a provider that
 *  throws or answers nothing, the six columns are null. `nowMs` is threaded rather than read from a wall clock so a
 *  suite that pins the clock pins the cached flag too; the flag is still a CACHE, and the answer a reader is shown is
 *  derived on read by `actions`.
 *  @param {unknown} bundleMdText the document; anything but text projects to nulls
 *  @param {number} [nowMs] the instant the action facts are judged at; absent is the wall clock
 *  @param {ActionFactsFn | null} [actionFacts] `actions`' registered provider, or none
 *  @returns {Projection} */
export function projectionOf(bundleMdText, nowMs = Date.now(), actionFacts = null) {
  if (typeof bundleMdText !== "string") return empty();
  /** @type {FrontMap | null} */
  let parsed = null;
  try { parsed = parseFrontmatter(bundleMdText).data; } catch { return empty(); }
  if (!parsed || typeof parsed !== "object") return empty();
  const fm = parsed;
  /** @param {unknown} v @returns {string | null} */
  const s = (v) => (typeof v === "string" && v !== "" ? v : v === 0 ? "0" : v == null ? null : String(v));
  /** @param {string} block @param {string} key */
  const nested = (block, key) => {
    const b = fm[block];
    return b && typeof b === "object" && !Array.isArray(b) ? b[key] : undefined;
  };
  /** @param {unknown} v @returns {1 | 0 | null} */
  const bool = (v) => (v === true ? 1 : v === false ? 0 : null);
  /** @param {unknown} v @returns {number | null} */
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  /* reeval_pending is a {flag, since, source} record, but the catalog also tolerates a legacy boolean, so both shapes
     are read rather than one assumed. */
  const rp = fm.reeval_pending;
  const rpObj = rp && typeof rp === "object" && !Array.isArray(rp) ? rp : null;
  /** @type {Facts | null} */
  let facts = null;
  if (normalizeType(fm.object_type) === "action" && typeof actionFacts === "function") {
    /** @type {unknown} */
    let got = null;
    try { got = actionFacts(bundleMdText, nowMs); } catch { got = null; }
    facts = isFacts(got) ? got : null;
  }
  /** @type {Projection} */
  const action = {};
  for (const [col, key] of ACTION_FACTS) {
    const v = facts ? facts[key] : null;
    action[col] = col === "action_clock_overdue" ? (v === true || v === 1 ? 1 : v === false || v === 0 ? 0 : null)
      : col === "action_risk_tier" ? num(v) : s(v);
  }
  /** @type {Projection} */
  const head = {
    schema_id: s(fm.schema),
    produced_mode: s(nested("produced_by", "mode")),
    capability_tier: s(nested("produced_by", "capability_tier")),
    source_locator: s(nested("source", "locator")),
    source_authority: s(nested("source", "authority")),
    source_retrieved: s(nested("source", "retrieved")),
    source_status: s(fm.source_status),
    content_hash: s(fm.content_hash),
    monitor_enabled: bool(nested("monitoring", "enabled")),
    monitor_frequency: s(nested("monitoring", "frequency")),
    monitor_last_checked: s(nested("monitoring", "last_checked")),
    annotations_open: num(fm.annotations_open),
    reeval_flag: rpObj ? bool(rpObj.flag) : bool(rp),
    reeval_since: rpObj ? s(rpObj.since) : null,
    reeval_source: rpObj ? s(rpObj.source) : null,
  };
  /** @type {Projection} */
  const tail = { fm_json: JSON.stringify(fm) };
  return { ...head, ...action, ...tail };
}
