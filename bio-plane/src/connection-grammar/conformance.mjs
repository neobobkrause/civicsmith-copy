// @ts-check
/* connection-grammar: the battery each owner runs in its own job, over its own fixture (R9; B §(b) option (ii)). It
   reads the owner's `neighbours` directly, as `explore` would through the registry, and reports every failure it
   finds, each `{check, why}`. The fixture is metadata over the owner's own data:
     {node, at, kinds?, in, out, undetermined, viewers: {sees, blind}, fenced, expected, scope?, hunch?, hub?: {node, at}}
   each id one of the owner's connections at `node`; `expected` the complete set of ids `sees` gets at `node`/`at`
   within `scope`. An owner may declare what its kinds cannot show (N560): `undated`, they state no `valid`, so the
   fixture names no `in`, `out` or `undetermined`; `group_wide`, it holds no fenced item, so the fixture names no
   `fenced`. A declared check is answered in `inapplicable`, never in `failures`, and the declaration is itself
   checked over the owner's answers, so it cannot hide a dated or a fenced item. */
import { canonicalJson } from '../record-grammar/index.mjs';
import { createRegistry } from './registry.mjs';
import { answerFailures, isRefusal } from './reads.mjs';
import { hubBoundOf } from './bounds.mjs';
import { word, localize } from '../setup-words/index.mjs';
import { membersOf, entriesOf, textOf } from './decode.mjs';

/** @import { KindDecl, NeighboursArgs, NeighboursRead } from './registry.mjs' */
/** @import { Failure } from './reads.mjs' */
/**
 * An owner's fixture (R9): metadata over its own data, each id one of its connections at `node`.
 * @typedef {Object} Fixture
 * @property {string} node
 * @property {unknown} at `civil-time`'s date-time
 * @property {string[]} [kinds] the kinds asked; all the owner's when absent
 * @property {string} [in] in at the date
 * @property {string} [out] out at the date
 * @property {string} [undetermined] undetermined at the date
 * @property {{sees: unknown, blind?: unknown}} viewers one who may see the fenced item, one who may not
 * @property {string} [fenced]
 * @property {string[]} expected the complete set of ids `sees` gets
 * @property {string | null} [scope] the working inquiry
 * @property {string} [hunch] a hunch held in that inquiry
 * @property {{node: string, at?: unknown}} [hub] a node answered as a hub
 */
/**
 * What an owner may declare its kinds cannot show (R9, N560).
 * @typedef {Object} Declares
 * @property {boolean} [undated]
 * @property {boolean} [group_wide]
 */
/**
 * What the battery is handed: the owner, its read and kinds, its fixture, and what it declares. Each is judged: a
 * missing or malformed one is a failure, never a throw (R9).
 * @typedef {Object} ConformanceArg
 * @property {string} owner
 * @property {NeighboursRead | undefined} [neighbours]
 * @property {KindDecl[]} kinds
 * @property {Fixture | null | undefined} [fixture]
 * @property {unknown} [declares] a `Declares`
 */
/**
 * The battery's answer (R9): `inapplicable` is stated only when a declaration made a check so (K1733).
 * @typedef {{ok: boolean, failures: Failure[]} | {ok: boolean, failures: Failure[], inapplicable: Failure[]}} Conformance
 */
/** @typedef {import('./decode.mjs').Members} Item one item of an answer, read member by member */

/** The most pages the battery follows before it calls the paging unbounded. */
const PAGE_LIMIT = 10000;
const OTHER_SCOPE = 'not-the-fixture-inquiry';
/** What an owner may declare its kinds cannot show (R9, N560). */
const DECLARATIONS = Object.freeze(['undated', 'group_wide']);

/** @param {readonly unknown[]} a */
const sorted = (a) => [...a].sort();
/** @param {readonly unknown[]} a @param {readonly unknown[]} b */
const sameSet = (a, b) => canonicalJson(sorted(a)) === canonicalJson(sorted(b));
/** @param {unknown} valid */
const statesDates = (valid) => {
  const v = membersOf(valid);
  return !!v && ((v.from !== null && v.from !== undefined) || (v.to !== null && v.to !== undefined));
};
/** The items of an answer that keeps the contract, each read member by member. @param {unknown} answer */
const itemsOf = (answer) => {
  /** @type {Item[]} */
  const items = [];
  for (const i of entriesOf(membersOf(answer)?.items) ?? []) { const m = membersOf(i); if (m) items.push(m); }
  return items;
};

/**
 * R6, R10: the kinds whose items, over pages joined, exceed that kind's hub bound: a hub shown as items.
 * @param {Item[]} items
 * @returns {string[]}
 */
function hubsShown(items) {
  const n = new Map(/** @type {[unknown, number][]} */ ([]));
  for (const i of items) n.set(i.kind, (n.get(i.kind) ?? 0) + 1);
  return [...n].filter(([k, c]) => c > hubBoundOf(k)).map(([k, c]) => word('connection-grammar.items_hub_bound', { count: String(c), key: String(k), key_2: String(hubBoundOf(k)) }));
}

/**
 * @param {ConformanceArg} [arg]
 * @returns {Conformance}
 */
export function ownerConformance(arg) {
  /** @type {Failure[]} */
  const failures = [];
  /** @type {Failure[]} */
  const inapplicable = [];
  /** @param {string} check @param {string} why */
  const fail = (check, why) => { failures.push({ check, why }); };
  // The inapplicable checks are stated only when a declaration made one so; else the answer is {ok, failures} (K1733).
  /** @returns {Conformance} */
  const done = () => (inapplicable.length ? { ok: failures.length === 0, failures, inapplicable } : { ok: failures.length === 0, failures });
  const a = arg !== null && typeof arg === 'object' && !Array.isArray(arg) ? arg : undefined;
  const owner = a?.owner, neighbours = a?.neighbours, kinds = a?.kinds, fx = a?.fixture, declares = a?.declares;

  if (declares !== undefined) {
    const d = membersOf(declares);
    const stray = d ? Object.keys(d).find((k) => !DECLARATIONS.includes(k)) : undefined;
    const bad = !d ? 'is not an object'
      : stray !== undefined ? `names ${stray.slice(0, 40)}, which is not one of ${DECLARATIONS.join(', ')}`
      : Object.values(d).some((v) => v !== undefined && typeof v !== 'boolean') ? 'gives a value that is neither true nor false'
      : null;
    if (bad) { fail('declares', `the declaration {undated?, group_wide?} ${bad}`); return done(); }
  }
  const undated = membersOf(declares)?.undated === true;
  const groupWide = membersOf(declares)?.group_wide === true;
  if (undated) inapplicable.push({ check: 'at', why: word('connection-grammar.why.declares_kinds_undated', { owner: String(owner) }) });
  if (groupWide) inapplicable.push({ check: 'sight', why: word('connection-grammar.why.declares_holds_fenced', { owner: String(owner) }) });

  const reg = createRegistry();
  const r = reg.registerOwner({ owner, kinds, neighbours });
  if ('refused' in r) { fail('registration', `${r.refused}: ${r.why}`); return done(); }
  // A registration the registry accepts names a read and a list of kinds.
  if (typeof neighbours !== 'function' || !Array.isArray(kinds)) return done();
  if (!fx || !membersOf(fx) || !textOf(fx.node) || fx.at === undefined || !membersOf(fx.viewers) || !Array.isArray(fx.expected)) {
    fail('fixture', 'the fixture names {node, at, viewers: {sees, blind}, expected, in, out, undetermined, fenced}');
    return done();
  }
  const ownKinds = kinds.map((k) => k.kind);
  const asked = Array.isArray(fx.kinds) ? fx.kinds : ownKinds;
  const scope = fx.scope ?? null;
  /** @param {string} node @param {unknown} sc */
  const ctx = (node, sc) => ({ owner: r.owner, ownKinds, kinds: asked, node, at: fx.at, scope: sc, kindOf: reg.kindOf });

  /** One raw call; a throw is a failure, never the battery's crash. @param {NeighboursArgs} args @returns {unknown} */
  const call = (args) => {
    try { return neighbours(args); } catch (e) { fail('answer', `neighbours threw: ${String(e instanceof Error ? e.message : e).slice(0, 200)}`); return null; }
  };

  /**
   * Every page for one viewer and scope, joined; null when a page fails.
   * @param {unknown} viewer @param {unknown} sc @param {string} [node] @param {unknown} [at] @param {string[]} [ks]
   * @returns {{items: Item[], last: unknown} | null}
   */
  const collect = (viewer, sc, node = fx.node, at = fx.at, ks = asked) => {
    /** @type {Item[]} */
    const items = [];
    /** @type {unknown} */
    let page;
    /** @type {Set<unknown>} */
    const pages = new Set();
    for (let i = 0; i < PAGE_LIMIT; i++) {
      const a = call({ node, kinds: ks, at, page, viewer, scope: sc });
      if (a === null) return null;
      const m = membersOf(a);
      if (isRefusal(a)) { fail('answer', localize('connection-grammar.conformance.refused_refused_for_viewer_string', 'refused {refused} for viewer {String}: {why}', { refused: String(m?.refused), String: String(String(viewer)), why: String(m?.why) })); return null; }
      const f = answerFailures(a, { ...ctx(node, sc), at, kinds: ks });
      if (f.length) { failures.push(...f); return null; }
      items.push(...itemsOf(a));
      const next = m?.next;
      if (next === undefined || next === null) return { items, last: a };
      const key = canonicalJson(next);
      if (pages.has(key)) { fail('paging', 'next repeats a page already read'); return null; }
      pages.add(key);
      page = next;
    }
    fail('paging', localize('connection-grammar.conformance.paging_did_not_end_within', 'paging did not end within {PAGE_LIMIT} pages', { PAGE_LIMIT: String(PAGE_LIMIT) }));
    return null;
  };

  // R7: a missing viewer is refused, never read as an administrator or the public.
  const nobody = call({ node: fx.node, kinds: asked, at: fx.at, viewer: undefined, scope });
  if (!isRefusal(nobody) || membersOf(nobody)?.refused !== 'VIEWER_MISSING') fail('sight', 'a read with no viewer is not refused VIEWER_MISSING');

  // Determinism: two identical calls give identical answers.
  const once = () => call({ node: fx.node, kinds: asked, at: fx.at, viewer: fx.viewers.sees, scope });
  const a1 = once(), a2 = once();
  let same = false;
  try { same = canonicalJson(a1) === canonicalJson(a2); } catch { same = false; }
  if (!same) fail('determinism', 'two identical calls gave different answers');

  const sees = collect(fx.viewers.sees, scope);
  if (sees) for (const why of hubsShown(sees.items)) fail('hub', localize('connection-grammar.conformance.node_is_a_hub_shown', '{node} is a hub shown as items: {why}; a hub is named, never shown', { node: String(fx.node), why: String(why) }));
  if (sees) {
    const ids = sees.items.map((i) => i.id);
    if (new Set(ids).size !== ids.length) fail('paging', 'an item is answered on two pages');
    if (!sameSet(ids, fx.expected)) fail('paging', localize('connection-grammar.conformance.the_pages_joined_length_items', 'the pages joined ({length} items) are not the complete set the fixture expects ({length_2})', { length: String(ids.length), length_2: String(fx.expected.length) }));
    const byId = new Map(sees.items.map((i) => [i.id, i]));
    // R6: the date rule, one connection in, one out, one undetermined; unless the owner declares its kinds undated.
    if (undated) {
      const dated = sees.items.find((i) => statesDates(i.valid));
      if (dated) fail('declares', localize('connection-grammar.conformance.owner_declares_its_kinds_undated', '{owner} declares its kinds undated, yet {id} states a valid bound', { owner: String(owner), id: String(dated.id) }));
    } else {
      if (!byId.has(fx.in) || byId.get(fx.in)?.undetermined !== undefined) fail('at', localize('connection-grammar.conformance.in_in_at_the_date', '{in} (in at the date) is not returned unmarked', { in: String(fx.in) }));
      if (byId.has(fx.out) || !textOf(fx.out)) fail('at', localize('connection-grammar.conformance.out_out_at_the_date', '{out} (out at the date) is returned, or the fixture names none', { out: String(fx.out) }));
      if (!byId.has(fx.undetermined) || !membersOf(byId.get(fx.undetermined)?.undetermined)) fail('at', localize('connection-grammar.conformance.undetermined_undetermined_at_the_date', '{undetermined} (undetermined at the date) is not returned marked undetermined', { undetermined: String(fx.undetermined) }));
    }
    // R7: the fenced item reaches the viewer who may see it, and nothing of it reaches the one who may not; unless the
    // owner declares it holds no fenced item, when the other viewer gets the complete set. The missing viewer is
    // checked above either way.
    if (groupWide) {
      if (fx.viewers.blind !== undefined) {
        const other = collect(fx.viewers.blind, scope);
        if (other && !sameSet(other.items.map((i) => i.id), fx.expected)) fail('declares', localize('connection-grammar.conformance.owner_declares_it_holds_no', '{owner} declares it holds no fenced item, yet the other viewer\'s pages are not the complete set', { owner: String(owner) }));
      }
    } else {
      if (!byId.has(fx.fenced)) fail('sight', localize('connection-grammar.conformance.fenced_fenced_is_not_returned', '{fenced} (fenced) is not returned to the viewer who may see it', { fenced: String(fx.fenced) }));
      const blind = collect(fx.viewers.blind, scope);
      if (blind) {
        const bids = blind.items.map((i) => i.id);
        if (bids.includes(fx.fenced)) fail('sight', localize('connection-grammar.conformance.fenced_fenced_is_returned_to', '{fenced} (fenced) is returned to the viewer who may not see it', { fenced: String(fx.fenced) }));
        if (!sameSet(bids, fx.expected.filter((x) => x !== fx.fenced))) fail('sight', 'the other viewer\'s pages are not the complete set less the fenced item');
      }
    }
  }

  // R6: kinds limited to those asked, each read asking one kind alone.
  for (const k of asked) {
    const got = collect(fx.viewers.sees, scope, fx.node, fx.at, [k]);
    if (got && sees && !sameSet(got.items.map((i) => i.id), sees.items.filter((i) => i.kind === k).map((i) => i.id))) {
      fail('kinds', localize('connection-grammar.conformance.asking_k_alone_does_not', 'asking {k} alone does not give exactly the {k_2} items of the whole set', { k: String(k), k_2: String(k) }));
    }
  }

  // R8: a hunch only within the working inquiry that holds it.
  if (kinds.some((k) => k.class === 'hunch')) {
    if (!textOf(fx.hunch) || !textOf(fx.scope)) fail('scope', 'an owner of hunch kinds names a hunch and its working inquiry in its fixture');
    else {
      if (sees && !sees.items.some((i) => i.id === fx.hunch)) fail('scope', localize('connection-grammar.conformance.hunch_hunch_is_not_returned', '{hunch} (hunch) is not returned within its inquiry', { hunch: String(fx.hunch) }));
      for (const sc of [null, OTHER_SCOPE]) {
        const got = collect(fx.viewers.sees, sc);
        if (got && got.items.some((i) => typeof i.kind === 'string' && reg.kindOf(i.kind)?.class === 'hunch')) fail('scope', localize('connection-grammar.conformance.a_hunch_is_returned_with', 'a hunch is returned with scope {sc}', { sc: String(sc) }));
      }
    }
  }

  // R6: a hub is named by its set size, with no items.
  if (fx.hub !== undefined) {
    const hub = membersOf(fx.hub) ? fx.hub : null;
    const h = hub ? call({ node: hub.node, kinds: asked, at: hub.at ?? fx.at, viewer: fx.viewers.sees, scope }) : null;
    if (!membersOf(h) || isRefusal(h) || !membersOf(membersOf(h)?.hub)) fail('hub', 'the fixture\'s hub node is not answered as a hub');
    if (hub && membersOf(h) && !isRefusal(h)) failures.push(...answerFailures(h, { ...ctx(hub.node, scope), at: hub.at ?? fx.at }));
    // R6, R10: the bound is per kind. Asked one kind alone, a hub answer is judged against that kind's own bound.
    if (hub && asked.length > 1) {
      for (const k of asked) {
        const one = call({ node: hub.node, kinds: [k], at: hub.at ?? fx.at, viewer: fx.viewers.sees, scope });
        if (membersOf(one) && !isRefusal(one) && membersOf(one)?.hub !== undefined) {
          failures.push(...answerFailures(one, { ...ctx(hub.node, scope), at: hub.at ?? fx.at, kinds: [k] }).filter((f) => f.check === 'hub'));
        }
      }
    }
  }
  return done();
}
