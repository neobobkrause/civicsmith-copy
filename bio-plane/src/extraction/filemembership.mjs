/* N48 (K135, K138, REC-206; extraction R52): AN AGENDA ITEM'S MEMBERSHIP IN A FILE, DERIVED FROM CONTAINMENT.
 *
 * BOB #32's ruling of 2026-09-23 23:30Z (`BIO_Content_Framework_v0_10.md` §16, "Positional text"): membership is
 * DERIVED from containment, labelled machine work and graded inferred, never presented as the publisher's link.
 * Landed from `land/worker/REC-206` (there `membership.mjs`, renamed here: `membership` is a module's name).
 *
 * WHAT THE PUBLISHER SAID, AND WHAT IT DID NOT. An agenda links each ITEM to its matter page and each of the item's
 * FILES to the file itself: two flat sets of links, both the publisher's (`links[]`). It never links an item TO a
 * file. That an attachment belongs to the item printed above it is what a reader SEES on the page; this is that
 * inference made once, under a label that cannot be mistaken for the publisher's own link.
 *
 * THE RULE. The links are put in page order and, within a page, top-down by the top edge of their rect (then left to
 * right). Each item link opens a REGION from its own top edge down to the next item link's top edge, across page
 * breaks. A file link whose top edge lies in an item's region is CONTAINED by it. A file link above the first item,
 * and a link with no page rect, is carried in `unplaced`, never assigned.
 *
 * WHICH LINKS ARE ITEMS AND WHICH ARE FILES is read from the ACTIVE PROFILES (K1, K135), never written here: a
 * system in the jurisdiction view that states `links: {item: pattern, file: pattern}` names its hosts, and a link is
 * an item (or a file) of that system when its host is one of them and its path and query match the pattern
 * (jurisdictions' `path` semantics). A document with no item link of a stated shape answers `membership: null` with
 * its reason. The anchor text a reader sees rides on each end when the producer carries it, never as the identifier.
 *
 * WHAT IT DOES NOT DO. It reads one document's links and persists nothing: `op=pdfstructure` is a read and so is
 * this. The stored membership is `connections`' (its R49). */

import { say } from "./words.mjs";

/**
 * A pattern a system states for its item or file links (jurisdictions' `path` semantics).
 * @typedef {Object} LinkPattern
 * @property {unknown} [re] the expression's text; anything but a non-empty string states none
 * @property {unknown} [flags] only `i` and `u` are kept
 */
/**
 * The members of a view's system this reads; one that states no hosts or no item and file patterns is passed over.
 * @typedef {Object} LinkSystem
 * @property {string | null} [origin]
 * @property {unknown[] | null} [hosts] each read as text, lower-cased
 * @property {{ item?: LinkPattern | null, file?: LinkPattern | null } | null} [links]
 */
/**
 * The members of a jurisdictions view this reads.
 * @typedef {Object} LinkView
 * @property {Array<LinkSystem | null> | null} [systems]
 */
/**
 * One system's link shapes, compiled.
 * @typedef {Object} LinkShape
 * @property {string | null} system the system's origin
 * @property {string[]} hosts lower-cased
 * @property {RegExp} item
 * @property {RegExp} file
 */
/**
 * A link's anchor text as it is carried, or why there is none.
 * @typedef {Object} MembershipAnchor
 * @property {string | null} text
 * @property {string | null} why
 * @property {number | null} tier
 */
/**
 * A link's element reference: its page (0-based) and its rect; null where it has none.
 * @typedef {Object} MembershipSource
 * @property {number | null} page
 * @property {number[] | null} rect
 */
/**
 * The members of one link this reads; a link whose target names no `url` is passed over.
 * @typedef {Object} MembershipLink
 * @property {{ url?: unknown, sha256?: unknown, page?: unknown, why?: unknown } | null} [target] the target's members a
 *   link may carry; only `url` is read
 * @property {MembershipAnchor | null} [anchor]
 * @property {MembershipSource | null} [source]
 */
/**
 * A link with a page and a rect of four finite numbers.
 * @typedef {MembershipLink & { source: { page: number, rect: [number, number, number, number] } }} PlacedLink
 */
/**
 * The members of a structure this reads.
 * @typedef {Object} LinkStructure
 * @property {Array<MembershipLink | null> | null} [links]
 */
/**
 * One end of a membership pair: a link's url, anchor and element reference.
 * @typedef {Object} MembershipEnd
 * @property {string | null} url
 * @property {MembershipAnchor} anchor
 * @property {MembershipSource | null} source
 */
/**
 * A link carried in `unplaced`, never assigned, with why.
 * @typedef {MembershipEnd & { kind: "item" | "file", why: "no_page_rect" | "above_the_first_item" }} UnplacedEnd
 */
/**
 * A value read for the label's members by name.
 * @typedef {{ readonly [key: string]: unknown }} Labelled
 */
/**
 * A membership as served or stored, read for the label on it and on each of its items.
 * @typedef {{ readonly [key: string]: unknown, items?: Array<Labelled & { item?: unknown }> }} LabelledMembership
 */
/**
 * The label every membership and every pair in it carries.
 * @typedef {Object} MembershipLabel
 * @property {"containment"} derived
 * @property {"machine"} work
 * @property {"system"} asserted_by
 * @property {"C"} grade
 * @property {"inferred"} standing
 * @property {false} established
 */
/**
 * One item and the files its region contains.
 * @typedef {MembershipLabel & { item: MembershipEnd, region: { from: { page: number, top: number },
 *   to: { page: number, top: number } | null }, files: MembershipEnd[] }} MembershipGroup
 */
/**
 * R52's membership of one document's links.
 * @typedef {MembershipLabel & { system: string | null, basis: string,
 *   counts: { items: number, placed: number, unplaced: number }, items: MembershipGroup[],
 *   unplaced: UnplacedEnd[] }} Membership
 */
/**
 * `deriveMembership`'s answer: the membership, or null with the reason nothing applies.
 * @typedef {{ membership: Membership, why: null } | { membership: null, why: string }} MembershipDerived
 */
/**
 * What `op=pdfstructure` serves beside `links[]`.
 * @typedef {Object} MembershipBeside
 * @property {Membership | null} membership
 * @property {string | null} membershipWhy
 */

/** @type {Readonly<MembershipLabel>} */
export const MEMBERSHIP_LABEL = Object.freeze({
  derived: "containment",
  work: "machine",
  asserted_by: "system",
  grade: "C",
  standing: "inferred",
  established: false,
});

/** @param {LinkPattern | null | undefined} p @returns {RegExp | null} */
const compile = (p) => {
  if (!p || typeof p.re !== "string" || !p.re) return null;
  try { return new RegExp(p.re, String(p.flags || "").replace(/[^iu]/g, "")); } catch { return null; }
};

/** The item and file link shapes the view's systems state: `[{system, hosts, item, file}]`.
 *  @param {LinkView | null | undefined} view
 *  @returns {LinkShape[]} */
export function linkShapesOf(view) {
  const systems = view && Array.isArray(view.systems) ? view.systems : [];
  /** @type {LinkShape[]} */
  const out = [];
  for (const s of systems) {
    const l = s && s.links;
    const item = l && compile(l.item), file = l && compile(l.file);
    const sh = s && s.hosts;
    const hosts = Array.isArray(sh) ? sh.map((h) => String(h).toLowerCase()) : [];
    if (item && file && hosts.length) out.push({ system: s.origin || null, hosts, item, file });
  }
  return out;
}

/** @param {[number, number, number, number]} rect @returns {number} */
const top = (rect) => Math.max(rect[1], rect[3]);
/** @param {[number, number, number, number]} rect @returns {number} */
const left = (rect) => Math.min(rect[0], rect[2]);
/** @param {MembershipLink | null} l @returns {l is PlacedLink} */
const placeable = (l) => !!(l && l.source && Number.isInteger(l.source.page)
  && Array.isArray(l.source.rect) && l.source.rect.length === 4 && l.source.rect.every(Number.isFinite));
/** @param {MembershipLink | null} l @returns {string | null} */
const urlOf = (l) => (l && l.target && typeof l.target.url === "string") ? l.target.url : null;
/** A link's end; called only on a link whose target names a `url`.
 *  @param {MembershipLink} l @returns {MembershipEnd} */
const end = (l) => ({
  url: urlOf(l),
  anchor: l.anchor ?? { text: null, why: "no_anchor_carried", tier: null },
  source: l.source ?? null,
});
/** @param {string} u @returns {{ host: string, pq: string } | null} */
const partsOf = (u) => { try { const x = new URL(u); return { host: x.hostname.toLowerCase(), pq: `${x.pathname}${x.search}` }; } catch { return null; } };

/** R52: the item-to-file membership of a structure's links under the view's link shapes. Answers
 *  `{membership, why}`: the membership, or null with the reason nothing applies.
 *  @param {LinkStructure | null | undefined} structure
 *  @param {LinkView | null | undefined} view
 *  @returns {MembershipDerived} */
export function deriveMembership(structure, view) {
  const links = (structure && Array.isArray(structure.links)) ? structure.links : [];
  const shapes = linkShapesOf(view);
  if (!shapes.length) return { membership: null, why: "no_active_profile_states_item_and_file_link_shapes" };
  /** @param {LinkShape} s @param {string} u @returns {"item" | "file" | null} */
  const kindUnder = (s, u) => {
    const p = partsOf(u);
    if (!p || !s.hosts.includes(p.host)) return null;
    return s.item.test(p.pq) ? "item" : s.file.test(p.pq) ? "file" : null;
  };
  const shape = shapes.find((s) => links.some((l) => { const u = urlOf(l); return u && kindUnder(s, u) === "item"; }));
  if (!shape) return { membership: null, why: "no_item_links_of_a_stated_shape" };

  /** @type {PlacedLink[]} */
  const items = [];
  /** @type {PlacedLink[]} */
  const files = [];
  /** @type {UnplacedEnd[]} */
  const unplaced = [];
  for (const l of links) {
    const u = urlOf(l);
    if (!u || !l) continue;
    const kind = kindUnder(shape, u);
    if (!kind) continue;
    if (!placeable(l)) { unplaced.push({ kind, ...end(l), why: "no_page_rect" }); continue; }
    (kind === "item" ? items : files).push(l);
  }
  /** @param {PlacedLink} a @param {PlacedLink} b @returns {number} */
  const order = (a, b) => (a.source.page - b.source.page)
    || (top(b.source.rect) - top(a.source.rect)) || (left(a.source.rect) - left(b.source.rect));
  items.sort(order);
  files.sort(order);
  /** @param {PlacedLink} l @returns {[number, number]} */
  const at = (l) => [l.source.page, top(l.source.rect)];
  /** @param {[number, number]} p @param {[number, number]} q @returns {boolean} */
  const before = (p, q) => p[0] < q[0] || (p[0] === q[0] && p[1] > q[1]);
  /** @type {MembershipGroup[]} */
  const groups = items.map((it, i, all) => {
    const next = all[i + 1];
    return {
      ...MEMBERSHIP_LABEL,
      item: end(it),
      region: {
        from: { page: at(it)[0], top: at(it)[1] },
        to: next ? { page: at(next)[0], top: at(next)[1] } : null,
      },
      files: [],
    };
  });
  for (const f of files) {
    const p = at(f);
    let g = -1;
    for (const [i, it] of items.entries()) {
      if (before(p, at(it))) break;
      g = i;
    }
    if (g < 0) unplaced.push({ kind: "file", ...end(f), why: "above_the_first_item" });
    else groups[g]?.files.push(end(f));
  }
  return {
    membership: {
      ...MEMBERSHIP_LABEL,
      system: shape.system,
      basis: say("extraction.basis.file_link_assigned"),
      counts: { items: groups.length, placed: groups.reduce((n, g) => n + g.files.length, 0), unplaced: unplaced.length },
      items: groups,
      unplaced,
    },
    why: null,
  };
}

/** R52: the label check: null when the membership and every pair in it carry the label, else the name of the first
 *  property that does not.
 *  @param {LabelledMembership | null | undefined} m a membership as served or stored
 *  @returns {string | null} */
export function checkMembershipLabel(m) {
  if (m == null) return null;
  /** @param {Labelled} o @returns {string | null} */
  const bad = (o) => {
    for (const [k, v] of Object.entries(MEMBERSHIP_LABEL)) if (!o || o[k] !== v) return k;
    return null;
  };
  const head = bad(m);
  if (head) return `membership.${head}`;
  for (const [i, g] of (Array.isArray(m.items) ? m.items : []).entries()) {
    const k = bad(g);
    if (k) return `membership.items[${i}].${k}`;
    if (g.item && Object.prototype.hasOwnProperty.call(g.item, "partition")) return `membership.items[${i}].item.partition`;
  }
  return null;
}

/** R52: what `op=pdfstructure` serves beside `links[]`: the membership, or null with `membershipWhy`.
 *  @param {LinkStructure | null | undefined} structure
 *  @param {LinkView | null | undefined} view
 *  @returns {MembershipBeside} */
export function membershipBeside(structure, view) {
  const d = deriveMembership(structure, view);
  const bad = checkMembershipLabel(d.membership);
  if (bad) return { membership: null, membershipWhy: `label_check_failed: ${bad}` };
  return { membership: d.membership, membershipWhy: d.membership ? null : d.why };
}
