/* retrieval — the reads of extraction's unit rows that name a part's kind (R95), locate a hit (R96) and say how far a
 * reading had got (R97). They are keyed reads over rows the viewer's gate already passed (a statement `query-language`
 * compiled), as R92's `#documentsOf` is; none searches, none writes. `rows` is the module's own `(sql, ...args) => rows`. */
/** @import { Row, SqlValue } from "../record-core/index.mjs" */

/** The module's own read: one statement and its bound values, answering the rows it reads. @typedef {(query: string, ...bindings: SqlValue[]) => Row[]} Rows */
/** A unit's address, `capture_text`'s own key, as a row or a hit names it (a member it does not name reads as absent).
 *  @typedef {{readonly capture_sha?: SqlValue | undefined, readonly extent_kind?: SqlValue | undefined, readonly extent?: SqlValue | undefined}} UnitAddress */
/** R95, R96: a unit read by its rowid: its address, its reference, and its part's kind (null where undetermined).
 *  @typedef {{capture_sha: SqlValue | undefined, extent_kind: SqlValue | undefined, extent: SqlValue | undefined, ref: SqlValue | undefined, kind: string | null}} UnitRef */
/** R97: extraction's `progressOf` answer as this module reads it: per capture, its reading's state, how far it was read, of how much, and what is still owed.
 *  @typedef {{readonly [sha: string]: {readonly state?: unknown, readonly read_through?: unknown, readonly total?: unknown, readonly owed?: unknown} | undefined}} Progress */
/** R97: one capture whose reading is not whole: the position and extent of the read as the provider or the index state gives them (null where none is stated),
 *  and what is still owed. @typedef {{capture_sha: string, through: unknown, total: unknown, owed: number}} PartialRead */

/** R95: the closed list of a part's kind (`extraction` R107, `reading-pipeline` R47). @type {readonly string[]} */
export const PART_KINDS = Object.freeze(["body", "footnote", "endnote", "header", "footer", "comment", "tracked_deletion",
  "text_box", "speaker_note", "master_text", "cell_note"]);

/** R97: the partial readings a tally lists by name; the count is of all of them. @type {number} */
export const PARTIAL_LISTED_MAX = 20;

const IN_CHUNK = 100;
/* The plane binds at most 100 variables a statement (D-36): a unit's address binds three, so its chunk is a third of that. */
const KIND_CHUNK = 32;
const PROGRESS_CALL = 500;   // extraction R108: at most this many shas a call

/** The unit's address, as `capture_text`'s own key. @param {UnitAddress} u @returns {string} */
export const unitKey = (u) => `${u.capture_sha}\u0000${u.extent_kind}\u0000${u.extent}`;

/** @param {Rows} rows @returns {boolean} */
const hasKind = (rows) => rows(`PRAGMA table_info(capture_text)`).some((c) => c.name === "kind");

/** R95: each unit's part kind, by its address: a Map from `unitKey` to a kind of `PART_KINDS`, or null where the unit was
 *  stored before the kind (the column is absent, or empty, or outside the list): undetermined, never read as `body`.
 *  @param {Rows} rows @param {readonly (UnitAddress | null | undefined)[]} units @returns {Map<string, string | null>} */
export function kindsOf(rows, units) {
  /** @type {Map<string, string | null>} */
  const out = new Map([]);
  const want = [...new Map(units.flatMap((u) => (u && u.capture_sha != null ? [u] : [])).map((u) => [unitKey(u), u])).values()];
  for (const u of want) out.set(unitKey(u), null);
  if (!want.length || !hasKind(rows)) return out;
  for (let i = 0; i < want.length; i += KIND_CHUNK) {
    const part = want.slice(i, i + KIND_CHUNK);
    const found = rows(`SELECT capture_sha, extent_kind, extent, kind FROM capture_text
                         WHERE (capture_sha, extent_kind, extent) IN (VALUES ${part.map(() => "(?,?,?)").join(",")})`,
      ...part.flatMap((u) => [u.capture_sha ?? null, u.extent_kind ?? null, u.extent ?? null]));
    for (const r of found) out.set(unitKey({ capture_sha: r.capture_sha, extent_kind: r.extent_kind, extent: r.extent }), typeof r.kind === "string" && PART_KINDS.includes(r.kind) ? r.kind : null);
  }
  return out;
}

/** R95, R96 (`query-language` R34): the unit rows by `rowid`, as a hit's `snippet_unit` names them: a Map from rowid to
 *  `{capture_sha, extent_kind, extent, ref, kind}`, `kind` null where the unit was stored before it.
 *  @param {Rows} rows @param {readonly (SqlValue | undefined)[]} rowids
 *  @returns {Map<SqlValue | undefined, UnitRef>} */
export function unitsByRowid(rows, rowids) {
  /** @type {Map<SqlValue | undefined, UnitRef>} */
  const out = new Map([]);
  const ids = [...new Set(rowids.flatMap((n) => (typeof n === "number" && Number.isInteger(n) ? [n] : [])))];
  if (!ids.length) return out;
  const held = hasKind(rows);
  for (let i = 0; i < ids.length; i += IN_CHUNK) {
    const part = ids.slice(i, i + IN_CHUNK);
    for (const r of rows(`SELECT rowid AS id, capture_sha, extent_kind, extent, ref${held ? ", kind" : ""} FROM capture_text
                           WHERE rowid IN (${part.map(() => "?").join(",")})`, ...part))
      out.set(r.id, { capture_sha: r.capture_sha, extent_kind: r.extent_kind, extent: r.extent, ref: r.ref,
                      kind: held && typeof r.kind === "string" && PART_KINDS.includes(r.kind) ? r.kind : null });
  }
  return out;
}

/** R97: of the captures `shas`, those whose reading is not whole, each `{capture_sha, through, total, owed}` (the position
 *  and the extent of the read, null where none is stated; `owed` the pages or windows still owed), in capture order. Asked
 *  of extraction's `progressOf` (its R108, which never answers `whole` while anything is owed) in calls of at most 500;
 *  where the provider has none, of its index state (`capture_text_state`, R36: `partial`, pieces to follow, or truncated),
 *  which cannot see what is owed. A capture never indexed, or indexed to nothing, is not partial.
 *  @param {Rows} rows @param {readonly unknown[]} shas
 *  @param {((shas: string[]) => Progress | null | undefined) | null} [progressOf] extraction's, or none
 *  @returns {PartialRead[]} */
export function partialReads(rows, shas, progressOf = null) {
  /** @type {PartialRead[]} */
  const out = [];
  const uniq = [...new Set(shas.flatMap((s) => (typeof s === "string" && s ? [s] : [])))];
  if (typeof progressOf === "function") {
    for (let i = 0; i < uniq.length; i += PROGRESS_CALL) {
      const asked = uniq.slice(i, i + PROGRESS_CALL);
      /** @type {Progress} */
      const got = progressOf(asked) || {};
      for (const sha of asked) {
        const r = got[sha];
        if (r && (r.state === "partial" || Number(r.owed) > 0))
          out.push({ capture_sha: sha, through: r.read_through ?? null, total: r.total ?? null, owed: Number(r.owed) || 0 });
      }
    }
  } else {
    for (let i = 0; i < uniq.length; i += IN_CHUNK) {
      const part = uniq.slice(i, i + IN_CHUNK);
      for (const r of rows(`SELECT capture_sha, state, more, truncated, read_through, total FROM capture_text_state
                             WHERE capture_sha IN (${part.map(() => "?").join(",")})`, ...part))
        if (r.more || r.state === "partial" || r.truncated)
          out.push({ capture_sha: String(r.capture_sha), through: r.read_through ?? null, total: r.total ?? null, owed: 0 });
    }
  }
  return out.sort((a, b) => (a.capture_sha < b.capture_sha ? -1 : a.capture_sha > b.capture_sha ? 1 : 0));
}
