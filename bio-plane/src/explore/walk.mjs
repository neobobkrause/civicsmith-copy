// @ts-check
/* explore: the one walk across every owner of a relationship (R2–R9, R15). Breadth-first from a node over the owners
   registered with `connection-grammar`, as of a stated date, within its bounds; each hop is the owner's answer,
   unchanged; a path's grade is its weakest hop's; it writes nothing and records no one's exploring (R9). A declared
   step with an attached source is walked as that source (R24); a walk stopped at its depth says so (R22). Every preset
   and the connection graph's read are this walk over a kind set (R10, R21). */
import { BOUNDS, chainGrade, chainLabel, orderPaths, exhausted } from '../connection-grammar/index.mjs';
import { OBSERVATION_STATES } from '../observation-log/index.mjs';
import { kindsByOwner, makeReader } from './reader.mjs';
import { nameEnds } from './labels.mjs';
import {
  refuse, isObj, filled, textOf, listOf, membersOf, viewerRefusal, nodeRefusal, dateRefusal, depthOrRefusal, dateText,
  LEAD_SENTENCE, DECLARED_MARK, HUNCH_MARK, NOT_ASSERTED,
} from './answer.mjs';
import { word, localize } from '../setup-words/index.mjs';
/** @import { Registry, Exhausted, ChainGrade, UngradedChain } from '../connection-grammar/index.mjs' */
/** @import { Connection, Derived } from '../connection-grammar/shape.mjs' */
/** @import { Ctx, Members } from './answer.mjs' */
/** @import { Refusal, Scope } from './index.mjs' */
/** @import { Reader, Hub, Fanout, OwnerRefusal, Unread } from './reader.mjs' */

/**
 * A hop as the walk answers it (R3, R24): the connection as its owner answered it; a step source that stands for a
 * declared hop names that hop's id in `backs`.
 * @typedef {Connection & {backs?: string}} Step
 */
/**
 * A hop of a path in an answer: the step with its two ends' names (R26).
 * @typedef {Step & {from_label: string | null, to_label: string | null}} NamedStep
 */
/**
 * What the walk marks on a path's hops (R6): a declared hop, a hunch with no grade, a derived hop with its derivation.
 * @typedef {{hop: string, mark: string, grade?: null, derivation?: Derived | null}} Mark
 */

/** What a path's stated quantity is, when an answer is ordered by one (R3). */
export const QUANTITY_OF_PATH = word('explore.quantity_of_path');
/** The order every answer states (R3, connection-grammar R14). */
export const PATH_ORDER = word('explore.path_order');

/**
 * The given paths in `connection-grammar.orderPaths`' order (R3): each is handed to it whole and answered as the same
 * value, so each comes back as it was given.
 * @template T
 * @param {readonly T[]} paths @param {{by?: string}} [opts]
 * @returns {T[]}
 */
export function inOrder(paths, opts = {}) {
  /** @type {Map<unknown, T>} */
  const given = new Map(/** @type {[unknown, T][]} */ (paths.map((p) => [p, p])));
  const ordered = orderPaths(paths, opts);
  if (!Array.isArray(ordered)) throw new TypeError(ordered.why);
  return ordered.flatMap((p) => { const t = given.get(p); return t === undefined ? [] : [t]; });
}

/**
 * The kinds a walk is asked over: each must be registered (UNKNOWN_KIND, naming it); absent means every registered
 * kind (R1, R2).
 * @param {Registry} registry @param {unknown} kinds
 * @returns {{kinds: string[], refusal?: undefined} | {refusal: Refusal, kinds?: undefined}}
 */
export function resolveKinds(registry, kinds) {
  if (kinds === undefined || kinds === null) return { kinds: registry.owners().flatMap((o) => o.kinds.map((k) => k.kind)) };
  const list = listOf(kinds);
  if (!Array.isArray(kinds)) return { refusal: refuse('UNKNOWN_KIND', localize('explore.walk.kinds_is_list', 'kinds is a list of the kinds owners registered')) };
  /** @type {string[]} */
  const named = [];
  for (const entry of list) {
    const k = textOf(entry);
    if (k === null) return { refusal: refuse('UNKNOWN_KIND', localize('explore.walk.kinds_is_list', 'kinds is a list of the kinds owners registered')) };
    named.push(k);
  }
  const unknown = named.find((k) => registry.kindOf(k) === null);
  if (unknown !== undefined) return { refusal: refuse('UNKNOWN_KIND', word('explore.no.owner_registered_kind', { kind: String(String(unknown).slice(0, 60)) })) };
  return { kinds: [...new Set(named)] };
}

/**
 * The arguments every walk checks, in R1's order after the viewer (which fails closed before anything is read).
 * @param {Registry} registry @param {unknown} a @param {string} [fromName] what the start is called in refusals (R21: `centre`)
 * @returns {Checked | {refusal: Refusal, kinds?: undefined, depth?: undefined}}
 */
export function checkWalkArgs(registry, a, fromName = 'from') {
  const arg = membersOf(a);
  const r = viewerRefusal(arg.viewer) || nodeRefusal(arg.from, fromName, true) || nodeRefusal(arg.to, 'to', false) || dateRefusal(arg.at);
  if (r) return { refusal: r };
  const k = resolveKinds(registry, arg.kinds);
  if (k.refusal) return { refusal: k.refusal };
  const d = depthOrRefusal(arg.depth);
  if ('refusal' in d) return { refusal: d.refusal };
  if (arg.sortBy !== undefined && arg.sortBy !== null && !filled(arg.sortBy)) return { refusal: refuse('UNKNOWN_QUANTITY', localize('explore.walk.sort_by_names', 'sortBy names a quantity a step states')) };
  if (arg.scope !== undefined && arg.scope !== null && !(isObj(arg.scope) && filled(arg.scope.inquiry))) {
    return { refusal: refuse('BAD_SCOPE', localize('explore.walk.scope_names_one', 'a scope names one inquiry: the working inquiry whose hunch steps may be walked')) };
  }
  const inquiry = isObj(arg.scope) ? textOf(arg.scope.inquiry) : null;
  const scope = isObj(arg.scope) && inquiry !== null ? { ...arg.scope, inquiry } : null;
  return { kinds: k.kinds, depth: d.depth, from: String(arg.from), to: arg.to === undefined || arg.to === null ? undefined : String(arg.to),
    sortBy: arg.sortBy === undefined || arg.sortBy === null ? undefined : String(arg.sortBy), scope };
}
/**
 * A walk's arguments once checked (R1): the kinds and depth resolved, the ends record ids, `sortBy` a name, `scope` one
 * inquiry or none.
 * @typedef {Object} Checked
 * @property {string[]} kinds
 * @property {number} depth
 * @property {string} from
 * @property {string | undefined} to
 * @property {string | undefined} sortBy
 * @property {Scope | null} scope
 * @property {undefined} [refusal]
 */

/** The kind an attached source of a declared step is registered as (`connections` R69; R24). */
export const STEP_SOURCE = 'step_source';
/** What a walk stopped at its depth says (R22): the nodes there were not asked about. */
export const DEPTH_SENTENCE = word('explore.depth_sentence');
/** How many nodes at the depth an answer names (R22). */
export const AT_DEPTH_MAX = 500;

/** The declared hop a step source stands for: its first citation's `relation` (`connections` R69). @param {Connection} h @returns {string | undefined} */
const relationOf = (h) => {
  const rel = membersOf(listOf(h.evidence)[0]).relation;
  return typeof rel === 'string' ? rel : undefined;
};

/**
 * A declared step backed by a standing attached source the viewer may see is walked as that source (R24): the
 * `step_source` hop whose `evidence[0].relation` is the declared hop's id takes its place, carrying `backs`. The
 * sources are read at the node through the registry even when the asked kinds do not name them, so a sourced step is
 * never shown as a lead; one the viewer may not see is never answered by its owner, so the declared hop stands (R6, R7).
 * @param {Registry} registry @param {Reader} r @param {string} node @param {Step[]} items @param {string[]} kinds
 * @returns {Step[]}
 */
function sourcedSteps(registry, r, node, items, kinds) {
  const sk = registry.kindOf(STEP_SOURCE);
  if (!sk) return items;
  const declared = new Set(items.filter((h) => registry.kindOf(h.kind)?.class === 'declared').map((h) => h.id));
  if (!declared.size) return items;
  const asked = kinds.includes(STEP_SOURCE);
  const sources = asked ? items.filter((h) => h.kind === STEP_SOURCE) : (r.read(sk.owner, node, [STEP_SOURCE]) ?? []);
  /** @type {{h: Step, rel: string}[]} */
  const backing = [];
  for (const h of sources) { const rel = relationOf(h); if (rel !== undefined && declared.has(rel)) backing.push({ h, rel }); }
  if (!backing.length) return items;
  const backed = new Set(backing.map((b) => b.rel));
  /** @type {Map<Step, Step>} */
  const marked = new Map(/** @type {[Step, Step][]} */ ([]));
  for (const { h, rel } of backing) marked.set(h, { ...h, backs: rel });
  /** @type {Step[]} */
  const out = [];
  for (const h of items) {
    if (backed.has(h.id) && registry.kindOf(h.kind)?.class === 'declared') continue;
    out.push(marked.get(h) ?? h);
  }
  if (!asked) out.push(...marked.values());
  return out;
}

/**
 * A walk over already-checked arguments.
 * @typedef {Object} WalkSpec
 * @property {string} from
 * @property {string | null} to null: every path found
 * @property {string[]} kinds
 * @property {unknown} at
 * @property {number} depth
 * @property {string | null} sortBy null: R3's order
 * @property {Scope | null} scope
 * @property {unknown} viewer
 * @property {'out' | null} direction `out`: a money trail, payer to payee
 */
/**
 * What the traversal hands its answers (R2, R22).
 * @typedef {Object} Traversal
 * @property {Reader} r
 * @property {Map<string, number>} level
 * @property {Map<string, Step[]>} best
 * @property {Step[][]} found
 * @property {number} visited
 * @property {string[]} atDepth
 * @property {boolean} reachedTo
 */

/**
 * The one traversal (R2, R4, R5, R7, R15, R24): breadth-first from `from` to `depth`, each node read once per owner of
 * the asked kinds. It answers the reader's state, the level each node was reached at, every path found, how many nodes
 * were visited, and the nodes at the last level reached and whether that level is the depth (R22).
 * @param {Ctx} ctx
 * @param {WalkSpec} w
 * @returns {Traversal}
 */
export function traverse(ctx, w) {
  const { registry } = ctx;
  const scope = w.scope ? w.scope.inquiry : null;
  const byOwner = kindsByOwner(registry, w.kinds);
  const r = makeReader(ctx, { at: w.at, viewer: w.viewer, scope });
  /** @type {Map<string, number>} */
  const level = new Map([[w.from, 0]]);
  /** @type {Map<string, Step[]>} */
  const best = new Map(/** @type {[string, Step[]][]} */ ([[w.from, []]]));
  /** @type {Step[][]} */
  const found = [];
  let visited = 1;

  /** Paths into each node of a level: one per step into it, after the best path to its parent. @param {string[]} nodes @param {Map<string, {parent: string, hop: Step}[]>} into */
  const settle = (nodes, into) => {
    for (const v of nodes) {
      const cands = (into.get(v) ?? []).map(({ parent, hop }) => [...(best.get(parent) ?? []), hop]);
      const ordered = inOrder(cands);
      const first = ordered[0];
      if (first !== undefined) best.set(v, first);
      for (const hops of ordered) found.push(hops);
    }
  };

  /** @type {string[]} */
  let frontier = [w.from];
  let levels = 0, reachedTo = false;
  for (let d = 0; d < w.depth && frontier.length && !r.s.stop; d++) {
    /** @type {string[]} */
    const next = [];
    /** @type {Map<string, {parent: string, hop: Step}[]>} */
    const into = new Map(/** @type {[string, {parent: string, hop: Step}[]][]} */ ([]));
    level: for (const node of frontier) {
      /** @type {Step[]} */
      let items = [];
      for (const [owner, kinds] of byOwner) {
        const got = r.read(owner, node, kinds);
        if (r.s.stop) break level;
        if (got) items.push(...got);
      }
      items = sourcedSteps(registry, r, node, items, w.kinds);
      if (r.s.stop) break level;
      for (const hop of items) {
        if (w.direction === 'out' && hop.from !== node) continue; // a money trail follows payer to payee
        const other = hop.from === node ? hop.to : hop.from;
        if (other === node) continue;
        const lv = level.get(other);
        if (lv !== undefined && lv <= d) continue; // reached already by a shorter path
        if (lv === undefined) {
          if (visited >= BOUNDS.nodes) { r.s.stop = 'nodes'; r.s.stop_node = node; break level; }
          level.set(other, d + 1);
          visited++;
          next.push(other);
          into.set(other, []);
        }
        into.get(other)?.push({ parent: node, hop });
      }
    }
    // A level cut short by a bound still answers the paths it found: each is whole, and the answer says the set is not.
    settle(next, into);
    frontier = next;
    levels = d + 1;
    if (w.to !== undefined && w.to !== null && level.has(w.to)) { reachedTo = true; break; } // every shortest path into `to` is found
  }
  // The nodes at the depth were reached and never asked about (R22), in the order of their best paths (R3).
  const atDepth = levels === w.depth && frontier.length
    ? inOrder(frontier.map((n) => ({ n, hops: best.get(n) }))).map((x) => x.n)
    : [];
  return { r, level, best, found, visited, atDepth, reachedTo };
}

/**
 * What every walk answers about its depth (R22).
 * @typedef {{depth_stopped: false} | {depth_stopped: true, at_depth: string[], at_depth_truncated?: true, depth_sentence: string}} DepthStop
 */
/** What every walk answers about its depth (R22). @param {string[]} atDepth @returns {DepthStop} */
export function depthStop(atDepth) {
  if (!atDepth.length) return { depth_stopped: false };
  return { depth_stopped: true, at_depth: atDepth.slice(0, AT_DEPTH_MAX), ...(atDepth.length > AT_DEPTH_MAX ? { at_depth_truncated: /** @type {true} */ (true) } : null), depth_sentence: DEPTH_SENTENCE };
}

/**
 * One path as an answer gives it (R3, R4, R6).
 * @template H
 * @typedef {Object} PathOf
 * @property {H[]} hops
 * @property {ChainGrade | UngradedChain | Refusal} grade
 * @property {string | undefined} label `lead` or `evidenced`
 * @property {{hops: unknown[], sentence: string}} [lead]
 * @property {Mark[]} marks
 * @property {'undetermined' | 'in'} at_date
 * @property {{hops: string[], why: {hop: string, why: unknown}[]}} [undetermined]
 * @property {{[quantity: string]: number | null}} [quantities]
 */
/** @typedef {PathOf<NamedStep>} Path */
/**
 * What an answer with no path states (R8, D59).
 * @typedef {Object} Absence
 * @property {'meaning'} level
 * @property {'LOOKED_ABSENT' | 'LOOKED_INDETERMINATE'} state
 * @property {string} meaning
 * @property {string} searched
 * @property {string} reach
 * @property {Unread[]} unread
 */
/**
 * A walk's answer (R2–R9, R22).
 * @typedef {Object} WalkAnswerBase
 * @property {true} ok
 * @property {string} from
 * @property {string} [to]
 * @property {unknown} at
 * @property {string[]} kinds
 * @property {Scope | null} scope
 * @property {{by: string} | {by: string, quantity: string, then: string}} order
 * @property {Path[]} paths
 * @property {Hub[]} hubs
 * @property {Fanout[]} fanout_truncated
 * @property {OwnerRefusal[]} owner_refusals
 * @property {number} visited
 * @property {number} depth
 * @property {number} budget_ms
 * @property {number} elapsed_ms
 * @property {number} owner_calls
 * @property {boolean} complete
 * @property {string} note
 * @property {true} [truncated]
 * @property {true} [undetermined]
 * @property {string} [why]
 * @property {Absence} [absence]
 * @property {Unread[]} [unread]
 */
/** @typedef {WalkAnswerBase & DepthStop} WalkAnswer */

/**
 * The walk itself, over already-checked arguments.
 * @param {Ctx} ctx
 * @param {WalkSpec} w
 * @returns {WalkAnswer | Refusal}
 */
export function walk(ctx, w) {
  const { registry, budget_ms } = ctx;
  const { r, found, visited, atDepth } = traverse(ctx, w);
  const elapsed_ms = r.elapsed();
  const { hubs, fanout, refusals, unread, stop } = r.s;
  const by = w.sortBy;
  let described = found.map((hops) => describePath(registry, hops, by));
  const to = w.to;
  if (to !== undefined && to !== null) described = described.filter((p) => { const last = p.hops[p.hops.length - 1]; return last !== undefined && (last.from === to || last.to === to); });
  if (by) {
    const stated = found.some((hops) => hops.some((h) => { const qs = membersOf(h).quantities; return isObj(qs) && typeof qs[by] === 'number'; }));
    if (!stated) return refuse('UNKNOWN_QUANTITY', localize('explore.walk.no_step_in_the_walk', 'no step in the walk states the quantity {sortBy}', { sortBy: String(by) }));
  }
  described = by ? inOrder(described, { by }) : inOrder(described);
  // Each hop of each path answered carries its two ends' names, read once for the distinct ends (R26).
  const named = nameEnds(ctx, described.flatMap((p) => p.hops), w.viewer);
  /** @type {Path[]} */
  const paths = described.map(({ hops, ...p }) => ({ hops: hops.map(named), ...p }));
  const complete = r.complete();
  const ex = stop ? exhausted({ visited, reason: stop }) : null;
  const answer = {
    ok: /** @type {true} */ (true), from: w.from, ...(w.to ? { to: w.to } : null), at: w.at, kinds: w.kinds, scope: w.scope ?? null,
    order: by ? { by, quantity: QUANTITY_OF_PATH, then: PATH_ORDER } : { by: PATH_ORDER },
    paths, hubs, fanout_truncated: fanout, owner_refusals: refusals,
    visited, depth: w.depth, ...depthStop(atDepth), budget_ms, elapsed_ms, owner_calls: r.s.calls, complete, note: NOT_ASSERTED,
    ...(ex && 'truncated' in ex ? ex : null),
    ...(!paths.length ? { absence: absence(w, complete, unread) } : unread.length ? { unread } : null),
  };
  return answer;
}

/**
 * One path as the answer gives it: its hops as their owners answered them, its grade (the weakest hop's on each
 * axis), its label, and what holds at the date (R3, R4, R6).
 * @template {Step} H
 * @param {Registry} registry @param {H[]} hops @param {string | null} [by]
 * @returns {PathOf<H>}
 */
export function describePath(registry, hops, by) {
  /** @type {Mark[]} */
  const marks = [];
  for (const h of hops) {
    const cls = registry.kindOf(h.kind)?.class;
    if (cls === 'declared') marks.push({ hop: h.id, mark: DECLARED_MARK });
    else if (cls === 'hunch') marks.push({ hop: h.id, mark: HUNCH_MARK, grade: null });
    else if (cls === 'derived') marks.push({ hop: h.id, mark: 'derived', derivation: h.derived });
  }
  const label = chainLabel(hops);
  const kind = 'label' in label ? label.label : undefined;
  /** @type {{hop: string, why: unknown}[]} */
  const undet = [];
  for (const h of hops) if (isObj(h.undetermined)) undet.push({ hop: h.id, why: h.undetermined.why });
  const last = hops[hops.length - 1];
  const q = by && last !== undefined ? membersOf(membersOf(last).quantities)[by] : undefined;
  /** @type {'undetermined' | 'in'} */
  const at_date = undet.length ? 'undetermined' : 'in';
  const path = {
    hops, grade: chainGrade(hops), label: kind, ...('hops' in label ? { lead: { hops: label.hops, sentence: LEAD_SENTENCE } } : null),
    marks, at_date,
    ...(undet.length ? { undetermined: { hops: undet.map((u) => u.hop), why: undet } } : null),
    ...(by ? { quantities: { [by]: last !== undefined && isObj(membersOf(last).quantities) && typeof q === 'number' ? q : null } } : null),
  };
  return path;
}

/** An answer with no path states its level and what it could not read (R8, D59). @param {WalkSpec} w @param {boolean} complete @param {Unread[]} unread @returns {Absence} */
function absence(w, complete, unread) {
  const state = complete ? 'LOOKED_ABSENT' : 'LOOKED_INDETERMINATE';
  return {
    level: 'meaning', state, meaning: OBSERVATION_STATES[state],
    searched: word('explore.searched', { kinds: String(w.kinds.length), s: String(w.kinds.length === 1 ? '' : 's'), at: String(dateText(w.at)), depth: String(w.depth), from: String(w.from), to: String(w.to ? ` toward ${w.to}` : '') }),
    reach: word('explore.reach'),
    unread,
  };
}
