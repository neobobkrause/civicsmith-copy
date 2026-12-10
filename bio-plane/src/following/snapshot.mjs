/* following: a portal's dataset as rows, its query key, and the keyed field-level diff of two snapshots (R10, R11;
 * ladders §8.5). Pure: no store, no clock. A difference is what the two answers say, never a finding (R16). */

import { word } from "../setup-words/index.mjs";

/** @import { JsonValue, JsonList, JsonRecord } from "../record-core/index.mjs" */

/** R10: a dataset's answer as rows, or why it cannot be read so. @typedef {{rows: JsonRecord[], why?: undefined} | {why: string, rows?: undefined}} Dataset */
/** R11: a row added or removed between two snapshots, by its key. @typedef {{key: string, row: JsonRecord}} KeyedRow */
/** R11: one field of a key in both snapshots whose value differs (null where a snapshot's row has none). @typedef {{key: string, field: string, before: JsonValue, after: JsonValue}} FieldChange */
/**
 * R11: a key repeated in a snapshot (`key` the repeated value), or rows with no key in one snapshot (`key` null, `side`
 * `from` or `to`, `rows` how many), never matched by position, with why.
 * @typedef {{key: string | null, why: string, side?: string, rows?: number}} DiffUndetermined
 */
/** R11: what two snapshots' rows say apart. @typedef {{added: KeyedRow[], removed: KeyedRow[], changed: FieldChange[], undetermined: DiffUndetermined[]}} SnapshotDiff */
/** R10 (G46): a snapshot's rows as stored: the column's value and the pieces held apart. @typedef {{value: string, pieces: string[]}} StoredRows */
/** The rows of one snapshot by key, and the keys that are missing or repeated there. @typedef {{by: Map<string, JsonRecord>, repeated: Set<string>, missing: number}} KeyIndex */

/** R10: the parameters of a portal's query given apart as an object, each read by its name. @typedef {{readonly [param: string]: unknown}} QueryParams */
/** R10: a query given apart is read as parameters when it is an object (`query && typeof query === "object"`).
 *  @param {unknown} query @returns {query is QueryParams} */
const isQueryParams = (query) => !!query && typeof query === "object";

/** R10: a portal follow's key: the address with its query parameters (and any given apart) sorted and the host
 *  folded to lower case, so one query written two ways is one follow. Answers null for an address that is no URL.
 *  @param {string} address
 *  @param {unknown} [query] the parameters given apart: an object or a query string; absent, null or anything else is
 *    none
 *  @returns {string | null} */
export function portalKey(address, query = null) {
  /** @type {URL} */
  let u;
  try { u = new URL(String(address)); } catch { return null; }
  const params = Array.from(u.searchParams);
  if (isQueryParams(query))
    for (const [k, v] of Object.entries(query)) params.push([k, v == null ? "" : String(v)]);
  else if (typeof query === "string" && query) for (const [k, v] of new URLSearchParams(query)) params.push([k, v]);
  params.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  const q = params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
  return `${u.protocol}//${u.host.toLowerCase()}${u.pathname}${q ? `?${q}` : ""}`;
}

/* One CSV line's fields (RFC 4180 quoting). */
/** @param {string} text @returns {string[][]} */
function csvRows(text) {
  /** @type {string[][]} */
  const rows = [];
  /** @type {string[]} */
  let row = [];
  let f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { f += '"'; i++; }
      else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(f); f = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else f += c;
  }
  if (f !== "" || row.length) { row.push(f); rows.push(row); }
  return rows;
}

/** R10: the dataset's answer as a list of row objects: a JSON array of objects, a JSON object holding one such array
 *  (`data`, `rows`, `results`, `features`' `properties`), or CSV with a header line. Anything else answers `{why}`.
 *  @param {string} text
 *  @returns {Dataset} */
export function readDataset(text) {
  if (typeof text !== "string") return { why: word("following.why.snapshot_bytes_read_text") };
  const t = text.replace(/^﻿/, "").trim();
  if (t.startsWith("[") || t.startsWith("{")) {
    /** @type {JsonList | JsonRecord | null} */
    let v;
    try { v = /** @type {JsonList | JsonRecord} the answer's own text, opening with "[" or "{", parses to a list or an object */ (JSON.parse(t)); }
    catch { return { why: word("following.why.answer_well_formed") }; }
    if (v && !Array.isArray(v)) {
      if (Array.isArray(v.features)) v = v.features.map((x) => (x && typeof x === "object" && !Array.isArray(x) && x.properties) || x);
      else v = [v.data, v.rows, v.results].find((x) => Array.isArray(x)) || null;
    }
    if (!Array.isArray(v) || !v.every((r) => typeof r === "object" && r !== null && !Array.isArray(r)))
      return { why: word("following.why.json_answer_list") };
    return { rows: /** @type {JsonRecord[]} each an object, checked just above */ (v) };
  }
  if (t.startsWith("<")) return { why: word("following.why.answer_markup_rows") };
  const lines = csvRows(t);
  const head = lines[0];
  if (lines.length < 1 || head === undefined || head.length < 1) return { why: word("following.why.answer_neither_json") };
  return { rows: lines.slice(1).map((l) => Object.fromEntries(head.map(/** @returns {[string, JsonValue]} */ (h, i) => [h, l[i] ?? null]))) };
}

/** @param {JsonValue | undefined} a @param {JsonValue | undefined} b @returns {boolean} */
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/* An absent key (a follow's subject read back without one) is the field named "undefined", as a property read writes it. */
/** @param {JsonRecord | undefined} row @param {string | undefined} key @returns {string | null} */
const keyOf = (row, key) => {
  const v = row ? row[String(key)] : undefined;
  return v === undefined || v === null || v === "" ? null : String(v);
};

/* The rows of one snapshot by key, and the keys that are missing or repeated there. */
/** @param {JsonRecord[]} rows @param {string | undefined} key @returns {KeyIndex} */
function index(rows, key) {
  /** @type {Map<string, JsonRecord>} */
  const by = new Map(undefined);
  /** @type {Set<string>} */
  const repeated = new Set();
  let missing = 0;
  for (const r of rows) {
    const k = keyOf(r, key);
    if (k === null) { missing++; continue; }
    if (by.has(k)) repeated.add(k);
    else by.set(k, r);
  }
  return { by, repeated, missing };
}

/** R11: between two snapshots' rows, keyed by `key`: `added` and `removed` rows by key; for a key in both, each
 *  `changed` field `{key, field, before, after}`; a key repeated in either, or a row with no key, is `undetermined`
 *  with its reason, never matched by position.
 *  @param {JsonRecord[]} before the earlier snapshot's rows
 *  @param {JsonRecord[]} after the later snapshot's rows
 *  @param {string | undefined} key the field that keys a row; absent is read as the field named "undefined"
 *  @returns {SnapshotDiff} */
export function diffRows(before, after, key) {
  const a = index(before, key), b = index(after, key);
  /** @type {KeyedRow[]} */
  const added = [];
  /** @type {KeyedRow[]} */
  const removed = [];
  /** @type {FieldChange[]} */
  const changed = [];
  /** @type {DiffUndetermined[]} */
  const undetermined = [];
  const doubtful = new Set([...a.repeated, ...b.repeated]);
  for (const k of doubtful)
    undetermined.push({ key: k, why: word("following.why.key_repeated_row", { key, k, snapshot: a.repeated.has(k) && b.repeated.has(k) ? "both snapshots" : a.repeated.has(k) ? "earlier snapshot" : "later snapshot" }) });
  if (a.missing) undetermined.push({ key: null, side: "from", rows: a.missing, why: word("following.why.row_earlier_snapshot", { missing: a.missing, s: a.missing === 1 ? "" : "s", key }) });
  if (b.missing) undetermined.push({ key: null, side: "to", rows: b.missing, why: word("following.why.row_later_snapshot", { missing: b.missing, s: b.missing === 1 ? "" : "s", key }) });
  for (const [k, row] of b.by) {
    if (doubtful.has(k)) continue;
    const old = a.by.get(k);
    if (old === undefined) { added.push({ key: k, row }); continue; }
    for (const f of [...new Set([...Object.keys(old), ...Object.keys(row)])].sort())
      if (!same(old[f], row[f])) changed.push({ key: k, field: f, before: old[f] ?? null, after: row[f] ?? null });
  }
  for (const [k, row] of a.by) if (!doubtful.has(k) && !b.by.has(k)) removed.push({ key: k, row });
  return { added, removed, changed, undetermined };
}

/** R10 (G46): a portal snapshot's rows JSON up to this many bytes is stored whole in `portal_snapshots.rows`; above it the
 *  text lies in `portal_snapshot_parts` and `rows` holds `{parts, bytes, rows}`. A stored value stays under 1 MiB (K4639). */
export const PORTAL_ROWS_INLINE_MAX = 524288;
/** R10 (G46): characters in one piece (256 Ki; at most 3 bytes each, so a piece is under 1 MiB), never splitting a surrogate pair. */
export const PORTAL_PART_CHARS = 262144;

/** R10 (G46): how a snapshot's rows are stored: `{value, pieces}`. At or below `PORTAL_ROWS_INLINE_MAX` bytes of JSON, `value`
 *  is that JSON byte for byte and `pieces` is empty; above it, `value` is the marker `{"parts","bytes","rows"}` and `pieces`
 *  are the JSON in order, each at most `PORTAL_PART_CHARS` characters and none ending in half a surrogate pair.
 *  @param {JsonRecord[]} rows
 *  @returns {StoredRows} */
export function storedRows(rows) {
  const text = JSON.stringify(rows);
  const size = new TextEncoder().encode(text).length;
  if (size <= PORTAL_ROWS_INLINE_MAX) return { value: text, pieces: [] };
  /** @type {string[]} */
  const pieces = [];
  for (let i = 0; i < text.length;) {
    let end = Math.min(i + PORTAL_PART_CHARS, text.length);
    const last = text.charCodeAt(end - 1);
    if (end < text.length && last >= 0xD800 && last <= 0xDBFF) end--;
    pieces.push(text.slice(i, end));
    i = end;
  }
  return { value: JSON.stringify({ parts: pieces.length, bytes: size, rows: rows.length }), pieces };
}
