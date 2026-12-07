/* events: who recorded something from this passage (T36-14; R49; N715, DEC-164 (4)). `recordedBy` is the one shape of a
   read by capture and extent naming who recorded each row that cites it; `standards`, `money`, `people` and every read
   `retrieval` registers answer in it. Here the rows are a dated fact (R1), an attestation citing a capture extent (R7;
   an event's own, or a relation's citation, R17) and each passage a use of a power cites (R43, R44). Testimony cites no
   capture and is never an item. Sight is R40's: a hidden row is neither answered nor counted, and a capture not held or
   not visible answers no items, as an absent one. It writes nothing, never throws, and is no arm of R36. */
import { noSha } from "../extraction/index.mjs";
import { canonicalExtent, extentRelation, CONTENT_EXTENT_KINDS } from "../content/index.mjs";
import { localize } from "../setup-words/index.mjs";

/** @import { Row, SqlValue } from "../record-core/index.mjs" */

/** The part of the instance's kernel (index.mjs) this read uses: its store, sight and resolution.
 * @typedef {{
 *   rows: (q: string, ...a: SqlValue[]) => Row[],
 *   one: (q: string, ...a: SqlValue[]) => Row | null,
 *   heldCapture: (captureSha: string, by: unknown) => { sha: string, bundleId: string | null } | null,
 *   sees: (bundleId: string | null, viewer: unknown) => boolean,
 *   visibleAttestations: (eventId: string, viewer: unknown) => readonly unknown[],
 *   resolve: (eventId: unknown) => string | null,
 * }} RecordedKernel */

/** One item this shape answers (R49). @typedef {{ module: "events", record: string, kind: string, field: string,
 *  extent: unknown, relation: string | null, by: string | null, at: string | null, withdrawn: boolean }} RecordedItem */
/** A row gathered before the extent filter, with its canonical extent key. @typedef {{ record: string, kind: string,
 *  field: string, by: string | null, at: string | null, withdrawn: boolean, key: string, extent: unknown }} GatheredRow */

export const RECORDED_LIMIT_DEFAULT = 100;
export const RECORDED_LIMIT_MAX = 500;
const RELATIONS = ["same", "narrower", "wider"];

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is string} */
const said = (v) => typeof v === "string" && v.trim() !== "";
/** @param {string} reason @param {string} detail @param {Record<string, unknown>} [extra] */
const refuse = (reason, detail, extra = {}) => ({ ok: false, reason, detail, ...extra });
/* K2116 (K231): the shape's own two refusals carry no catalogue row in any module reading in this shape. */
/** @param {string} code @param {string} why */
const refused = (code, why) => ({ ok: false, refused: code, code, reason: code, why });
/** @param {unknown} s @returns {unknown} */
const json = (s) => { try { return typeof s === "string" ? JSON.parse(s) : s; } catch { return null; } };
/** @param {unknown} limit @returns {number} */
const clamp = (limit) => Math.max(1, Math.min(Math.trunc(Number(limit)) || RECORDED_LIMIT_DEFAULT, RECORDED_LIMIT_MAX));
/** @param {unknown} e @returns {e is { kind: string }} */
const known = (e) => isObj(e) && typeof e.kind === "string" && Object.prototype.hasOwnProperty.call(CONTENT_EXTENT_KINDS, e.kind);

/* A held extent in content's canonical form, as its string and its object; one naming no part is `document` (content R5). */
/** @param {unknown} held @returns {{ key: string, extent: unknown }} */
function canon(held) {
  const e = json(held);
  const c = canonicalExtent(known(e) ? e : { kind: "document" });
  const key = typeof c === "string" ? c : "";
  return { key, extent: key ? JSON.parse(key) : null };
}

/** R49. `k` is the instance's kernel (index.mjs).
 *  @param {RecordedKernel} k @param {unknown} args */
export function recordedBy(k, args) {
  try {
    const a = isObj(args) ? args : /** @type {Record<string, unknown>} */ ({});
    if (a.viewer === undefined || a.viewer === null || a.viewer === "")
      return refused("VIEWER_MISSING", localize("events.recorded.a_read_names_the_member", "a read names the member reading; an absent viewer is neither an administrator nor the public"));
    if (!said(a.captureSha)) return noSha(localize("events.recorded.who_recorded_something_is_read", "who recorded something is read for one captured document, named by its capture sha256"));
    /** @type {unknown} */
    let asked = null;
    if (a.extent !== undefined && a.extent !== null) {
      if (!known(a.extent))
        return refused("EXTENT_MALFORMED", localize("events.recorded.an_extent_is_an_object", "an extent is an object of one of the kinds {keys}", { keys: String(Object.keys(CONTENT_EXTENT_KINDS).join(", ")) }));
      asked = JSON.parse(canonicalExtent(a.extent));
    }
    const sha = a.captureSha.trim().toLowerCase();
    const cap = clamp(a.limit);
    /** @param {RecordedItem[]} items @param {boolean} truncated */
    const answer = (items, truncated) => ({ ok: true, module: "events", capture_sha: sha, items, truncated });
    if (!k.heldCapture(sha, a.viewer)) return answer([], false);

    /** @type {Map<string, boolean>} */
    const seen = new Map();
    /** @param {string | null} bundleId */
    const sees = (bundleId) => {
      const key = bundleId ?? "\u0000";
      if (!seen.has(key)) seen.set(key, k.sees(bundleId, a.viewer));
      return seen.get(key);
    };
    /** @type {Map<string, boolean>} */
    const eventSeen = new Map();
    /** @param {string} id */
    const eventVisible = (id) => {
      if (!eventSeen.has(id)) eventSeen.set(id, k.visibleAttestations(id, a.viewer).length > 0);
      return eventSeen.get(id);
    };
    /** @param {string} id */
    const useWithdrawn = (id) => { const u = k.one(`SELECT withdrawn FROM event_uses WHERE event_id=?`, id); return !!(u && u.withdrawn); };

    /** @type {GatheredRow[]} */
    const rows = [];
    /** @param {Omit<GatheredRow, "key" | "extent">} r @param {unknown} held */
    const add = (r, held) => { const c = canon(held); rows.push({ ...r, key: c.key, extent: c.extent }); };

    /* dated facts (R1) */
    for (const row of k.rows(`SELECT dated_fact_id, extent, bundle_id, by_actor, at FROM dated_facts WHERE capture_sha=?`, sha)) {
      const f = /** @type {{ dated_fact_id: string, extent: SqlValue, bundle_id: string | null, by_actor: string | null, at: string }} decodes a dated_facts row (R2: own table) */ (row);
      if (sees(f.bundle_id))
        add({ record: f.dated_fact_id, kind: "dated_fact", field: "extent", by: f.by_actor, at: f.at, withdrawn: false }, f.extent);
    }

    /* attestations citing an extent of the capture (R7): an event's own, or a relation's citation (R17) */
    for (const row of k.rows(`SELECT attestation_id, event_id, serves, extent, bundle_id, by_actor, at FROM event_attestations
                            WHERE capture_sha=? ORDER BY attestation_id`, sha)) {
      const x = /** @type {{ attestation_id: number, event_id: string, serves: string, extent: SqlValue, bundle_id: string | null, by_actor: string | null, at: string }} decodes an event_attestations row (R2: own table) */ (row);
      if (!sees(x.bundle_id)) continue;
      if (x.serves === "relation") {
        const rel = k.one(`SELECT relation_id, withdrawn_at FROM event_relations WHERE attestation_id=?`, x.attestation_id);
        if (!rel) continue;
        const r = /** @type {{ relation_id: number, withdrawn_at: string | null }} decodes an event_relations row (R2: own table) */ (rel);
        add({ record: String(r.relation_id), kind: "relation", field: "attestation", by: x.by_actor, at: x.at,
              withdrawn: r.withdrawn_at != null }, x.extent);
      } else {
        const id = k.resolve(x.event_id);
        if (!id) continue;
        add({ record: id, kind: "attestation", field: "extent", by: x.by_actor, at: x.at, withdrawn: useWithdrawn(id) }, x.extent);
      }
    }

    /* the passages a use of a power cites (R43, R44), answered with its event in sight (R40) */
    const like = `%"capture_sha":"${sha}"%`;
    /** @param {unknown} raw @returns {Array<{ capture_sha?: unknown, bundle_id?: string | null, extent?: unknown }>} */
    const cites = (raw) => { const c = json(raw); return isObj(c) && c.capture_sha === sha ? [c] : []; };
    /** @param {{ event_id: SqlValue, kind: string, by_actor: string | null, at: string | null, withdrawn: SqlValue }} u
     *  @param {string} field @param {{ bundle_id?: string | null, extent?: unknown }} c */
    const useItem = (u, field, c) => {
      const id = k.resolve(u.event_id);
      if (!id || !sees(c.bundle_id ?? null) || !eventVisible(id)) return;
      add({ record: id, kind: u.kind, field, by: u.by_actor, at: u.at, withdrawn: !!u.withdrawn }, c.extent);
    };
    for (const row of k.rows(`SELECT * FROM event_uses WHERE reason LIKE ? OR outcome_cite LIKE ? OR scope LIKE ? OR conditions LIKE ?
                            ORDER BY event_id`, like, like, like, like)) {
      const u = /** @type {{ event_id: string, kind: string, by_actor: string | null, at: string | null, withdrawn: SqlValue, reason: SqlValue, outcome_cite: SqlValue, scope: SqlValue, conditions: SqlValue }} decodes an event_uses row (R2: own table) */ (row);
      for (const c of cites(u.reason)) useItem(u, "stated_reason", c);
      for (const c of cites(u.outcome_cite)) useItem(u, "outcome", c);
      for (const c of cites(u.scope)) useItem(u, "scope", c);
      const conds = json(u.conditions);
      for (const raw of Array.isArray(conds) ? conds : []) for (const c of cites(raw)) useItem(u, "conditions", c);
    }
    for (const row of k.rows(`SELECT n.cite, u.event_id, u.kind, u.by_actor, u.at, u.withdrawn FROM event_unmet n
                            JOIN event_uses u ON u.event_id = n.event_id WHERE n.cite LIKE ? ORDER BY n.unmet_id`, like)) {
      const n = /** @type {{ cite: SqlValue, event_id: string, kind: string, by_actor: string | null, at: string | null, withdrawn: SqlValue }} decodes an event_unmet join row (R2: own tables) */ (row);
      for (const c of cites(n.cite)) useItem(n, "unmet", c);
    }

    /* the extent asked: rows whose extent is the same, lies inside it or holds it */
    /** @type {Array<{ key: string, item: RecordedItem }>} */
    const kept = [];
    /** @type {Set<string>} */
    const once = new Set();
    for (const r of rows) {
      /** @type {string | null} */
      const relation = asked ? extentRelation(asked, r.extent) : null;
      if (asked && (relation === null || !RELATIONS.includes(relation))) continue;
      /** @type {RecordedItem} */
      const item = { module: "events", record: r.record, kind: r.kind, field: r.field, extent: r.extent, relation,
                     by: r.by ?? null, at: r.at ?? null, withdrawn: r.withdrawn };
      const dup = JSON.stringify([r.key, item]);
      if (once.has(dup)) continue;
      once.add(dup);
      kept.push({ key: r.key, item });
    }
    /** @param {string} x @param {string} y */
    const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
    kept.sort((p, q) => cmp(p.key, q.key) || cmp(p.item.record, q.item.record) || cmp(p.item.field, q.item.field));
    return answer(kept.slice(0, cap).map((x) => x.item), kept.length > cap);
  } catch (e) {
    return refuse("RECORDED_BY_UNREADABLE", String(e instanceof Error ? e.message : e).slice(0, 200));
  }
}
