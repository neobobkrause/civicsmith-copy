/* events: who recorded something from this passage (T36-14; R49; N715, DEC-164 (4)). `recordedBy` is the one shape of a
   read by capture and extent naming who recorded each row that cites it; `standards`, `money`, `people` and every read
   `retrieval` registers answer in it. Here the rows are a dated fact (R1), an attestation citing a capture extent (R7;
   an event's own, or a relation's citation, R17) and each passage a use of a power cites (R43, R44). Testimony cites no
   capture and is never an item. Sight is R40's: a hidden row is neither answered nor counted, and a capture not held or
   not visible answers no items, as an absent one. It writes nothing, never throws, and is no arm of R36. */
import { noSha } from "../extraction/index.mjs";
import { canonicalExtent, extentRelation, CONTENT_EXTENT_KINDS } from "../content/index.mjs";
import { localize } from "../setup-words/index.mjs";
/** @import { Kernel, Given } from './index.mjs' */
/** @import { JsonValue } from '../record-core/index.mjs' */

/**
 * R49: one row that cites the capture, as answered: the module and record, the row's kind and the field citing, the
 * extent cited in content's canonical form, how it lies against the extent asked (null when none was asked), who and
 * when, and whether it is withdrawn.
 * @typedef {{module: "events", record: string, kind: string, field: string, extent: JsonValue, relation: string | null, by: string | null, at: string | null, withdrawn: boolean}} RecordedItem
 */
/** R49: the rows a viewer may see that cite the capture. @typedef {{ok: true, module: "events", capture_sha: string, items: RecordedItem[], truncated: boolean}} RecordedAnswer */
/** R49: the shape's own refusal (no catalogue row, K2116). @typedef {{ok: false, refused: string, code: string, reason: string, why: string}} RecordedRefused */
/**
 * `extraction`'s one answer to "no capture named" (`noSha`), handed on as given (`ok` false; boolean is what its code
 * now states); its kind is extraction's, once converted.
 * @typedef {{ok: boolean, reason: string, code: string, check: string | null, translation: string, detail: string}} NoShaAnswer
 */
/** R49: a read that failed, with what threw. @typedef {{ok: false, reason: string, detail: string}} RecordedUnreadable */
/** A row cited, before its extent is read. @typedef {{record: string, kind: string, field: string, by: string | null, at: string, withdrawn: boolean}} RowFacts */
/** A row cited, with its extent in canonical form. @typedef {RowFacts & {key: string, extent: JsonValue}} HeldItem */
/** A citation as `event_uses` and `event_unmet` hold it (JSON `uses.mjs` writes). @typedef {{readonly capture_sha: string, readonly bundle_id: string | null, readonly extent: string}} StoredCite */
/** What a use's citing row carries. @typedef {{readonly event_id: string, readonly kind: string, readonly by_actor: string | null, readonly at: string, readonly withdrawn: number}} UseFacts */
/** A row of `event_unmet` with its use's columns, as read here. @typedef {UseFacts & {readonly cite: string}} UnmetCiting */
/** A row of `event_uses` as read here. @typedef {UseFacts & {readonly reason: string | null, readonly outcome_cite: string | null, readonly scope: string | null, readonly conditions: string | null}} UseCiting */

/** The limit when none is asked. @type {number} */
export const RECORDED_LIMIT_DEFAULT = 100;
/** The most items one read answers. @type {number} */
export const RECORDED_LIMIT_MAX = 500;
/** How a cited extent may lie against the extent asked and be answered. @type {readonly (string | null)[]} */
const RELATIONS = ["same", "narrower", "wider"];

/** @param {unknown} v @returns {v is Given} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {boolean} */
const said = (v) => typeof v === "string" && v.trim() !== "";
/** @param {string} reason @param {string} detail @returns {RecordedUnreadable} */
const refuse = (reason, detail) => ({ ok: false, reason, detail });
/* K2116 (K231): the shape's own two refusals carry no catalogue row in any module reading in this shape. */
/** @param {string} code @param {string} why @returns {RecordedRefused} */
const refused = (code, why) => ({ ok: false, refused: code, code, reason: code, why });
/** @param {unknown} s @returns {unknown} */
const json = (s) => { try { return typeof s === "string" ? JSON.parse(s) : s; } catch { return null; } };
/** @param {unknown} limit @returns {number} */
const clamp = (limit) => Math.max(1, Math.min(Math.trunc(Number(limit)) || RECORDED_LIMIT_DEFAULT, RECORDED_LIMIT_MAX));
/** @param {unknown} e @returns {e is Given} */
const known = (e) => isObj(e) && typeof e.kind === "string" && Object.prototype.hasOwnProperty.call(CONTENT_EXTENT_KINDS, e.kind);
/** A thrown value's `message`, read as `e.message` reads it (a primitive states none).
 *  @param {unknown} e @returns {unknown} */
const messageOf = (e) => (typeof e === "object" || typeof e === "function") && e !== null && "message" in e ? e.message : undefined;

/* A held extent in content's canonical form, as its string and its object; one naming no part is `document` (content R5). */
/** @param {unknown} held @returns {{key: string, extent: JsonValue}} */
function canon(held) {
  const e = json(held);
  const c = String(canonicalExtent(known(e) ? e : { kind: "document" }));
  return { key: c, extent: /** @type {JsonValue} content's canonical extent, as JSON */ (JSON.parse(c)) };
}

/**
 * R49. `k` is the instance's kernel (index.mjs).
 * @param {Kernel} k
 * @param {unknown} args `{captureSha, viewer, extent?, limit?}`; anything else is refused or read as absent
 * @returns {RecordedAnswer | RecordedRefused | RecordedUnreadable | NoShaAnswer}
 * @bound limit: 1 to 500, 100 when absent or unreadable
 */
export function recordedBy(k, args) {
  try {
    const a = isObj(args) ? args : {};
    if (a.viewer === undefined || a.viewer === null || a.viewer === "")
      return refused("VIEWER_MISSING", localize("events.recorded.a_read_names_the_member", "a read names the member reading; an absent viewer is neither an administrator nor the public"));
    if (!(typeof a.captureSha === "string" && said(a.captureSha))) return noSha(localize("events.recorded.who_recorded_something_is_read", "who recorded something is read for one captured document, named by its capture sha256"));
    /** @type {JsonValue} */
    let asked = null;
    if (a.extent !== undefined && a.extent !== null) {
      if (!known(a.extent))
        return refused("EXTENT_MALFORMED", localize("events.recorded.an_extent_is_an_object", "an extent is an object of one of the kinds {keys}", { keys: String(Object.keys(CONTENT_EXTENT_KINDS).join(", ")) }));
      asked = /** @type {JsonValue} content's canonical extent, as JSON */ (JSON.parse(String(canonicalExtent(a.extent))));
    }
    const sha = a.captureSha.trim().toLowerCase();
    const cap = clamp(a.limit);
    /** @param {RecordedItem[]} items @param {boolean} truncated @returns {RecordedAnswer} */
    const answer = (items, truncated) => ({ ok: true, module: "events", capture_sha: sha, items, truncated });
    if (!k.heldCapture(sha, a.viewer)) return answer([], false);

    /** @type {Map<string, boolean>} */
    const seen = new Map(/** @type {[string, boolean][]} */ ([]));
    /** @param {string | null} bundleId */
    const sees = (bundleId) => {
      const key = bundleId ?? "\u0000";
      if (!seen.has(key)) seen.set(key, k.sees(bundleId, a.viewer));
      return seen.get(key);
    };
    /** @type {Map<string, boolean>} */
    const eventSeen = new Map(/** @type {[string, boolean][]} */ ([]));
    /** @param {string} id */
    const eventVisible = (id) => {
      if (!eventSeen.has(id)) eventSeen.set(id, k.visibleAttestations(id, a.viewer).length > 0);
      return eventSeen.get(id);
    };
    /** @param {string} id */
    const useWithdrawn = (id) => { const u = /** @type {{readonly withdrawn: number} | null} */ (k.one(`SELECT withdrawn FROM event_uses WHERE event_id=?`, id)); return !!(u && u.withdrawn); };

    /** @type {HeldItem[]} */
    const rows = [];
    /** @param {RowFacts} r @param {unknown} held */
    const add = (r, held) => { const c = canon(held); rows.push({ ...r, key: c.key, extent: c.extent }); };

    /* dated facts (R1) */
    for (const row of k.rows(`SELECT dated_fact_id, extent, bundle_id, by_actor, at FROM dated_facts WHERE capture_sha=?`, sha)) {
      const f = /** @type {{readonly dated_fact_id: string, readonly extent: string, readonly bundle_id: string | null, readonly by_actor: string | null, readonly at: string}} a row of `dated_facts` */ (row);
      if (sees(f.bundle_id))
        add({ record: f.dated_fact_id, kind: "dated_fact", field: "extent", by: f.by_actor, at: f.at, withdrawn: false }, f.extent);
    }

    /* attestations citing an extent of the capture (R7): an event's own, or a relation's citation (R17) */
    for (const row of k.rows(`SELECT attestation_id, event_id, serves, extent, bundle_id, by_actor, at FROM event_attestations
                            WHERE capture_sha=? ORDER BY attestation_id`, sha)) {
      const x = /** @type {{readonly attestation_id: number, readonly event_id: string, readonly serves: string, readonly extent: string | null, readonly bundle_id: string | null, readonly by_actor: string | null, readonly at: string}} a row of `event_attestations` */ (row);
      if (!sees(x.bundle_id)) continue;
      if (x.serves === "relation") {
        const r = /** @type {{readonly relation_id: number, readonly withdrawn_at: string | null} | null} */ (k.one(`SELECT relation_id, withdrawn_at FROM event_relations WHERE attestation_id=?`, x.attestation_id));
        if (!r) continue;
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
    /** @param {unknown} raw @returns {StoredCite[]} */
    const cites = (raw) => { const c = json(raw); return isObj(c) && c.capture_sha === sha ? [/** @type {StoredCite} */ (c)] : []; };
    /** @param {UseFacts} u @param {string} field @param {StoredCite} c */
    const useItem = (u, field, c) => {
      const id = k.resolve(u.event_id);
      if (!id || !sees(c.bundle_id) || !eventVisible(id)) return;
      add({ record: id, kind: u.kind, field, by: u.by_actor, at: u.at, withdrawn: !!u.withdrawn }, c.extent);
    };
    for (const row of k.rows(`SELECT * FROM event_uses WHERE reason LIKE ? OR outcome_cite LIKE ? OR scope LIKE ? OR conditions LIKE ?
                            ORDER BY event_id`, like, like, like, like)) {
      const u = /** @type {UseCiting} */ (row);
      for (const c of cites(u.reason)) useItem(u, "stated_reason", c);
      for (const c of cites(u.outcome_cite)) useItem(u, "outcome", c);
      for (const c of cites(u.scope)) useItem(u, "scope", c);
      for (const raw of /** @type {readonly unknown[] | null} */ (json(u.conditions)) || []) for (const c of cites(raw)) useItem(u, "conditions", c);
    }
    for (const row of k.rows(`SELECT n.cite, u.event_id, u.kind, u.by_actor, u.at, u.withdrawn FROM event_unmet n
                            JOIN event_uses u ON u.event_id = n.event_id WHERE n.cite LIKE ? ORDER BY n.unmet_id`, like)) {
      const n = /** @type {UnmetCiting} */ (row);
      for (const c of cites(n.cite)) useItem(n, "unmet", c);
    }

    /* the extent asked: rows whose extent is the same, lies inside it or holds it */
    /** @type {{key: string, item: RecordedItem}[]} */
    const kept = [];
    /** @type {Set<string>} */
    const once = new Set();
    for (const r of rows) {
      const relation = asked ? extentRelation(asked, r.extent) : null;
      if (asked && !RELATIONS.includes(relation)) continue;
      /** @type {RecordedItem} */
      const item = { module: "events", record: r.record, kind: r.kind, field: r.field, extent: r.extent, relation,
                     by: r.by ?? null, at: r.at ?? null, withdrawn: r.withdrawn };
      const dup = JSON.stringify([r.key, item]);
      if (once.has(dup)) continue;
      once.add(dup);
      kept.push({ key: r.key, item });
    }
    /** @param {string} x @param {string} y @returns {number} */
    const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
    kept.sort((p, q) => cmp(p.key, q.key) || cmp(p.item.record, q.item.record) || cmp(p.item.field, q.item.field));
    return answer(kept.slice(0, cap).map((x) => x.item), kept.length > cap);
  } catch (e) {
    return refuse("RECORDED_BY_UNREADABLE", String(e && messageOf(e) || e).slice(0, 200));
  }
}
