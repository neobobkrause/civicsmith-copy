/* public-read — A COURT ORDER'S EFFECT ON WHAT IS SERVED (requirements: `build/requirements/public-read.md` R28; K1480,
 * K1493, K1522; `publication` R62, R64, `docket` R25). Pure: given an edition's stamps (as `publication.stampsOf`
 * answers them, in order; read for every edition at once through its `stampedEditions`) and the edition's items (each a
 * hash with the paths it is known by), it answers what the public read withholds and the
 * order each withholding rests on. Nothing here deletes anything: the edition and its bytes stay held (`publication`
 * R24); only what is served changes, and every withholding is stated where the bytes would have appeared.
 *
 * THE EFFECTS, in the stamps' order (BOB's reading, J1 (5)):
 *   remove   with no `parts`, the whole edition; with `parts`, those parts. Never ended by a later stamp.
 *   seal     the parts it names (with none, the whole edition); an `unseal` naming a part ends its sealing.
 *   unseal   ends a `seal`'s withholding for the parts it names (with none, every sealing of the edition); never a
 *            `remove`'s.
 *   redact   withholds nothing: the redacted text is a later edition's, and past editions stand as they were (K1493).
 *            It is served as a stamp beside the edition.
 * A part is matched by a path the edition's item is known by (its path in the manifest, a finding's id) or by its
 * SHA-256. */

import { word } from "../setup-words/index.mjs";
/** @import { SqlValue } from "../record-core/index.mjs" */

/**
 * One stamp as served (R28): its effect, the parts it names, when it was stamped, and its docket entry. `stamped_at`,
 * the entry's `id` (where the stamp carries it whole) and `digest` are as the stamp carries them. Served under a hash it
 * withholds (`op=withheld`, `PublicRead.withheldOf`), it carries the case and edition it was stamped on, ahead of the rest.
 * @typedef {Object} ServedOrder
 * @property {string} [case] the case it was stamped on, where it is served under a hash it withholds
 * @property {number} [edition] that case's edition, likewise
 * @property {string | null} effect one of `remove`, `redact`, `seal`, `unseal`; null for any other
 * @property {string[] | null} parts null for none
 * @property {unknown} stamped_at
 * @property {{seq: number | null, id: unknown, digest: unknown, docket: string}} entry
 */
/**
 * What an edition's stamps withhold (R28).
 * @typedef {Object} Withholding
 * @property {ServedOrder[]} orders every stamp as served
 * @property {boolean} whole true when the edition as a whole is withheld
 * @property {Map<string, ServedOrder[]>} withheld each item's hash withheld, with the orders that withhold it
 */
/** The fixed address a case's docket is served at (R21). @typedef {(caseId: SqlValue) => string} DocketAddress */

/* R28: the sentence stated wherever withheld bytes would have appeared. */
/** @type {string} */
export const WITHHELD_SENTENCE = word("public-read.court_order_group");

const EFFECTS = new Set(["remove", "redact", "seal", "unseal"]);
/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} x @returns {x is string} */
const isText = (x) => typeof x === "string" && !!x;
/** @param {unknown} v @returns {string[]} */
const list = (v) => (isList(v) ? v.filter(isText) : []);
/** The value whose members `v.<name>` reads: `v` itself when it is an object or a function, null for any other value
 *  (none of whose members, the built-in prototypes', this module reads); for null or undefined a TypeError, as reading
 *  a member of either is. @param {unknown} v @returns {object | null} */
const membersOf = (v) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v}`);
  return typeof v === "object" || typeof v === "function" ? v : null;
};

/** R28: one stamp as served: its effect, the parts it names (null for none), when it was stamped, and its docket entry,
 *  linked as `docket`'s withdrawal entry is (R20): its `seq`, the docket's id for it (`<case>#<seq>`), its digest where
 *  the stamp carries one, and the fixed address the case's docket is served at (R21). `entry` may be the entry's seq,
 *  its id, or an object carrying either.
 *  @param {SqlValue} caseId the case's id as its row holds it
 *  @param {unknown} stamp a stamp as `publication.stampsOf` answers it; anything else names nothing
 *  @param {DocketAddress} docketAddress
 *  @returns {ServedOrder} */
export function orderOf(caseId, stamp, docketAddress) {
  const s = stamp ? membersOf(stamp) : null;
  const e = stamp && (s && "entry" in s ? s.entry : undefined);
  const o = e && typeof e === "object" ? e : null;
  /** @type {unknown} */
  let seq = o ? (("seq" in o ? o.seq : undefined) ?? null) : typeof e === "number" ? e : null;
  /** @type {unknown} */
  let id = o ? (("id" in o ? o.id : undefined) ?? ("entry" in o ? o.entry : undefined) ?? null) : typeof e === "string" ? e : null;
  if (seq == null && typeof id === "string" && /#(\d+)$/.test(id)) {
    const at = /#(\d+)$/.exec(id);
    /* matched just above; as reading a member of nothing, a TypeError where it does not */
    if (!at) throw new TypeError("Cannot read properties of null (reading '1')");
    seq = Number(at[1]);
  }
  if (id == null && seq != null) id = `${caseId}#${seq}`;
  const parts = list(stamp && (s && "parts" in s ? s.parts : undefined));
  const effect = s && "effect" in s ? s.effect : undefined;
  return { effect: stamp && typeof effect === "string" && EFFECTS.has(effect) ? effect : null,
           parts: parts.length ? parts : null,
           stamped_at: (stamp && (s && "stamped_at" in s ? s.stamped_at : undefined)) ?? null,
           entry: { seq: seq == null ? null : Number(seq), id: id ?? null,
                    digest: (o && ("digest" in o ? o.digest : undefined)) ?? (s && "digest" in s ? s.digest : undefined) ?? null,
                    docket: docketAddress(caseId) } };
}

/** R28: what an edition's stamps withhold, over its `items` (`[{sha256, paths: [...]}]`). Answers
 *  `{orders, whole, withheld: Map<sha256, order[]>}`: `orders` every stamp as served (`orderOf`), `whole` true when the
 *  edition as a whole is withheld, `withheld` each item's hash withheld, with the orders that withhold it.
 *  @param {SqlValue} caseId the case's id as its row holds it
 *  @param {unknown} stamps the edition's stamps in order; anything but a list is none
 *  @param {unknown} items the edition's items; anything but a list is none, and an item with no string `sha256` is skipped
 *  @param {DocketAddress} docketAddress
 *  @returns {Withholding} */
export function withholdingOf(caseId, stamps, items, docketAddress) {
  const orders = (isList(stamps) ? stamps : []).map((s) => orderOf(caseId, s, docketAddress));
  /** @type {ServedOrder | null} */
  let removedWhole = null;
  /** @type {ServedOrder | null} */
  let sealedWhole = null;
  /** @type {Map<string, ServedOrder>} */
  const removed = new Map([]);
  /** @type {Map<string, ServedOrder>} */
  const sealed = new Map([]);
  for (const o of orders) {
    if (o.effect === "remove") {
      if (!o.parts) removedWhole = removedWhole || o;
      else for (const p of o.parts) if (!removed.has(p)) removed.set(p, o);
    } else if (o.effect === "seal") {
      if (!o.parts) sealedWhole = o;
      else for (const p of o.parts) sealed.set(p, o);
    } else if (o.effect === "unseal") {
      if (!o.parts) { sealedWhole = null; sealed.clear(); }
      else for (const p of o.parts) sealed.delete(p);
    }
  }
  const whole = removedWhole || sealedWhole;
  /** @type {Map<string, ServedOrder[]>} */
  const withheld = new Map([]);
  for (const item of isList(items) ? items : []) {
    const it = item ? membersOf(item) : null;
    if (!item || !it || !("sha256" in it) || typeof it.sha256 !== "string") continue;
    const keys = [it.sha256, ...list("paths" in it ? it.paths : undefined)];
    /** @type {ServedOrder[]} */
    const by = [];
    if (whole) by.push(whole);
    for (const k of keys) {
      for (const m of [removed, sealed]) { const o = m.get(k); if (o && !by.includes(o)) by.push(o); }
    }
    if (!by.length) continue;
    const prev = withheld.get(it.sha256) || [];
    withheld.set(it.sha256, [...prev, ...by.filter((o) => !prev.includes(o))]);
  }
  return { orders, whole: !!whole, withheld };
}
