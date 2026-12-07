// @ts-check
/* explore: one owner's read of one node, every page, through the registry's `neighbours` (connection-grammar R19),
   which passes `viewer`, `scope` and `host` unchanged (K1563 (1)) and refuses a non-conforming answer whole. One node per call, so no
   owner call binds more than one node (R2). A kind's set is read to its end within that kind's own hub bound
   (`connection-grammar.hubBoundOf`), never cut at one page (R5); a hub is judged per kind, so a hub answer to a call
   naming several kinds is asked again for each kind alone (R20). What the reads met on the way (hubs, fan-out, owners'
   refusals, tables held but not read) is gathered for the answer (R5, R8). Hidden items are never returned by an owner,
   so nothing here can count them (R7). */
import { hubBoundOf } from '../connection-grammar/index.mjs';
import { isObj, isRefusal } from './answer.mjs';
import { word, localize } from '../setup-words/index.mjs';
/** @import { Registry } from '../connection-grammar/index.mjs' */
/** @import { Connection } from '../connection-grammar/shape.mjs' */
/** @import { Ctx } from './answer.mjs' */

/**
 * A node an owner answered as a hub for a kind (R5, R20): named, not expanded for that kind.
 * @typedef {Object} Hub
 * @property {string} node
 * @property {string} owner
 * @property {string} kind
 * @property {number} bound
 * @property {number} set_size
 * @property {string} why
 * @property {string} words
 */
/**
 * A node whose answer was cut (R5): by the owner's own `truncated`, or for a kind past its bound.
 * @typedef {Object} Fanout
 * @property {string} node
 * @property {string} owner
 * @property {string} why
 * @property {string} [kind]
 * @property {number} [bound]
 */
/**
 * An owner's refusal met on the way (R5), or its paging repeating a page.
 * @typedef {Object} OwnerRefusal
 * @property {string} owner
 * @property {string} node
 * @property {string} refused
 * @property {string} why
 */
/**
 * What an owner reports as held as a table, not read, for a node visited (R8).
 * @typedef {Object} Unread
 * @property {string} owner
 * @property {string} node
 * @property {string} what
 * @property {string} why
 */
/**
 * What the reads met on the way, gathered for the answer (R5, R8), and why the walk stopped, if it did.
 * @typedef {Object} ReadState
 * @property {Hub[]} hubs
 * @property {Fanout[]} fanout
 * @property {OwnerRefusal[]} refusals
 * @property {Unread[]} unread
 * @property {number} calls
 * @property {string | null} stop
 * @property {string | null} stop_node
 */
/**
 * A reader for one exploration (R2, R5, R20).
 * @typedef {Object} Reader
 * @property {(owner: string, node: string, kinds: string[], at?: unknown) => Connection[] | null} read
 * @property {ReadState} s
 * @property {() => number} elapsed
 * @property {() => boolean} complete
 */

/** What a hub is called in an answer (R5). */
export const HUB_WORDS = word('explore.hub_words');

/** Group kinds by their owner, in the order asked. @param {Registry} registry @param {string[]} kinds @returns {Map<string, string[]>} */
export function kindsByOwner(registry, kinds) {
  /** @type {Map<string, string[]>} */
  const by = new Map(/** @type {[string, string[]][]} */ ([]));
  for (const kind of kinds) {
    const e = registry.kindOf(kind);
    if (!e) continue;
    const list = by.get(e.owner) ?? [];
    if (!by.has(e.owner)) by.set(e.owner, list);
    list.push(kind);
  }
  return by;
}

/**
 * A reader for one exploration: as of `at`, for `viewer`, within `scope`, against the time budget.
 * @param {Ctx} ctx
 * @param {{at: unknown, viewer: unknown, scope: string|null}} q
 * @returns {Reader}
 */
export function makeReader(ctx, q) {
  const { registry, now, budget_ms } = ctx;
  const t0 = now();
  /** @type {ReadState} */
  const s = { hubs: [], fanout: [], refusals: [], unread: [], calls: 0, stop: null, stop_node: null };
  const elapsed = () => Math.max(0, Math.round(now() - t0));

  /** @type {Set<string>} */
  const unreadSeen = new Set();
  /** @param {string} node @param {string} owner @param {string} kind @param {{set_size: number, why: string}} h @returns {Hub} */
  const hub = (node, owner, kind, h) => ({ node, owner, kind, bound: hubBoundOf(kind), set_size: h.set_size, why: h.why, words: HUB_WORDS });

  /**
   * Every page of one owner's answer for one node and the kinds asked: `{items}`, `{hub}`, or null when the owner
   * refused or the time ran out (`s.stop` then says `time`). Paging stops once it has passed every asked kind's bound,
   * since nothing beyond a kind's bound is walked (R5); the time budget bounds an owner whose paging never ends.
   * @param {string} owner @param {string} node @param {string[]} kinds @param {unknown} at
   * @returns {{items: Connection[], hub?: undefined} | {hub: {set_size: number, why: string}} | null}
   */
  function pages(owner, node, kinds, at) {
    /** @type {Connection[]} */
    const items = [];
    /** @type {Set<string>} */
    const seenPages = new Set();
    const most = kinds.reduce((n, k) => n + hubBoundOf(k), 0);
    /** @type {unknown} */
    let page;
    for (;;) {
      if (now() - t0 > budget_ms) { s.stop = 'time'; s.stop_node = node; return null; }
      s.calls++;
      // The host goes to the owner unchanged beside the call connection-grammar states (K1563 (1)).
      const call = { owner, node, kinds, at, page, viewer: q.viewer, scope: q.scope, host: ctx.host };
      const a = registry.neighbours(call);
      if (isRefusal(a)) { s.refusals.push({ owner, node, refused: a.refused, why: a.why }); return null; }
      if (Array.isArray(a.unread)) for (const u of a.unread) {
        if (!isObj(u)) continue;
        const e = { owner, node, what: String(u.what ?? ''), why: String(u.why ?? '') };
        const key = JSON.stringify(e);
        if (!unreadSeen.has(key)) { unreadSeen.add(key); s.unread.push(e); }
      }
      if (a.hub) return { hub: a.hub };
      items.push(...a.items);
      if (a.truncated) s.fanout.push({ node, owner, why: word('explore.why.answered_part_node', { owner: String(owner) }) });
      if (a.next === undefined || a.next === null) break;
      if (items.length > most) break; // past every asked kind's bound: the rest would not be walked
      const key = JSON.stringify(a.next);
      if (seenPages.has(key)) { s.refusals.push({ owner, node, refused: 'PAGING_REPEATS', why: localize('explore.reader.owner_s_paging_repeats_a', '{owner}\'s paging repeats a page', { owner: String(owner) }) }); return null; }
      seenPages.add(key);
      page = a.next;
    }
    return { items };
  }

  /** The items of each kind within that kind's bound; the node and kind named where an owner paged beyond it (R5). */
  /** @param {string} owner @param {string} node @param {Connection[]} items @returns {Connection[]} */
  function withinBounds(owner, node, items) {
    /** @type {Map<string, number>} */
    const perKind = new Map(/** @type {[string, number][]} */ ([]));
    /** @type {Set<string>} */
    const over = new Set();
    /** @type {Connection[]} */
    const kept = [];
    for (const it of items) {
      const n = (perKind.get(it.kind) ?? 0) + 1;
      perKind.set(it.kind, n);
      if (n <= hubBoundOf(it.kind)) kept.push(it); else over.add(it.kind);
    }
    for (const kind of over) {
      const bound = hubBoundOf(kind);
      s.fanout.push({ node, owner, kind, bound, why: word('explore.why.connections_first_order', { bound: String(bound), kind: String(kind), owner: String(owner) }) });
    }
    return kept;
  }

  /**
   * One owner's read of one node over the kinds asked of it: the items to walk, or null when the owner refused, the
   * one kind asked is a hub, or the time ran out. A hub answer names no kind, so when the call named several, each is
   * asked again alone (R20): a kind answered in items is walked, and only a kind answered as a hub alone is named.
   * @param {string} owner @param {string} node @param {string[]} kinds @param {unknown} [at]
   * @returns {Connection[] | null}
   */
  function read(owner, node, kinds, at = q.at) {
    const a = pages(owner, node, kinds, at);
    if (!a) return null;
    if (!a.hub) return withinBounds(owner, node, a.items);
    const only = kinds.length === 1 ? kinds[0] : undefined;
    if (only !== undefined) { s.hubs.push(hub(node, owner, only, a.hub)); return null; }
    /** @type {Connection[]} */
    const items = [];
    for (const kind of kinds) {
      const one = pages(owner, node, [kind], at);
      if (s.stop) return null;
      if (!one) continue; // this kind refused, named in owner_refusals; the others are still walked
      if (one.hub) s.hubs.push(hub(node, owner, kind, one.hub));
      else items.push(...one.items);
    }
    return withinBounds(owner, node, items);
  }

  return { read, s, elapsed, complete: () => !s.stop && !s.hubs.length && !s.fanout.length && !s.refusals.length };
}
