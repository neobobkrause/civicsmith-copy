// @ts-check
/* explore: the presets (R10) and overlaps (R11). Each preset is the one walk (walk.mjs) over a kind set, never a
   walker of its own (R15). A preset's set is a rule over the registry, read on every call, so a kind an owner
   registers later joins the preset that names it with no change here. */
import { checkWalkArgs, walk, resolveKinds } from './walk.mjs';
import { kindsByOwner, makeReader } from './reader.mjs';
import { intersect, spanOfValidity, spanOfWindow } from './intervals.mjs';
import { nameEnds } from './labels.mjs';
import { refuse, isObj, membersOf, viewerRefusal, nodeRefusal, dateRefusal, NOT_ASSERTED } from './answer.mjs';
import { word, localize } from '../setup-words/index.mjs';
/** @import { Registry } from '../connection-grammar/index.mjs' */
/** @import { Connection } from '../connection-grammar/shape.mjs' */
/** @import { Ctx, Members } from './answer.mjs' */
/** @import { Refusal } from './index.mjs' */
/** @import { WalkAnswer } from './walk.mjs' */
/** @import { Reader, Hub, Fanout, OwnerRefusal } from './reader.mjs' */
/** @import { Span, Shared } from './intervals.mjs' */

/**
 * A preset's rule over the registry (R10): an owner's kinds named, every kind of an owner, or every kind.
 * @typedef {{owner?: string, kinds?: readonly string[], every?: boolean}} PresetRule
 */
/** A preset: its words and its rules (R10). @typedef {{readonly words: string, readonly rules: readonly PresetRule[]}} Preset */
/** A preset as `presets()` answers it (R10). @typedef {{name: string, words: string, kinds: string[]}} PresetEntry */
/** A preset walk's answer (R10): the walk's, naming the preset. @typedef {WalkAnswer & {preset: string, preset_note?: string}} PresetAnswer */
/**
 * How many others hold a step of the kind to the node in the span (R11), or the hub that node is for the kind.
 * @typedef {{hub: true, kind: string, bound: number, set_size: number, words: string} | {held: null, why: string} | {held: number, undetermined: number, words: string, at_least?: true}} Others
 */
/**
 * What the two persons' steps to one node share (R11).
 * @typedef {{holds: 'in' | 'out' | 'undetermined', from: string | null, to: string | null, why?: string | {hop: string, why: unknown}[]}} Intersection
 */
/**
 * Whether two steps and the window share an instant, with why where it is not settled (R11).
 * @typedef {{holds: 'in' | 'out' | 'undetermined', from: string | null, to: string | null, why: string | {hop: string, why: unknown}[] | null}} Holds
 */
/**
 * One overlap (R11): the node both reach in one step of the same kind, both steps, their shared span, and the others.
 * @typedef {Object} Overlap
 * @property {string} node
 * @property {string} kind
 * @property {string | undefined} word
 * @property {(Connection & {from_label: string | null, to_label: string | null})[]} hops
 * @property {Intersection} intersection
 * @property {Others} others
 * @property {string} sentence
 */
/**
 * The overlaps' answer (R11): as of `at`, or within `period`.
 * @typedef {OverlapsBase & ({at: unknown} | {period: unknown})} OverlapsAnswer
 */
/**
 * @typedef {Object} OverlapsBase
 * @property {true} ok
 * @property {unknown} a
 * @property {unknown} b
 * @property {string[]} kinds
 * @property {Overlap[]} overlaps
 * @property {Hub[]} hubs
 * @property {Fanout[]} fanout_truncated
 * @property {OwnerRefusal[]} owner_refusals
 * @property {number} owner_calls
 * @property {number} budget_ms
 * @property {number} elapsed_ms
 * @property {boolean} complete
 * @property {string} note
 * @property {true} [truncated]
 * @property {true} [undetermined]
 * @property {string} [why]
 */

/** The words of a span's others held, and how many of them are not settled (R11). @param {number} held @param {number} settled @returns {string} */
export const othersWords = (held, settled) => localize('explore.presets.others_held', 'with {held} others held{settled}', { held: String(held), settled: settled ? localize('explore.presets.others_not_settled', ' (and {settled} not settled)', { settled: String(settled) }) : '' });

/** The rules of each preset's kind set (R10): an owner's kinds named, or every kind of an owner (K1563 (8): duties' power kind). */
/** @type {Readonly<{chain: Preset, flowsFrom: Preset, relationsOf: Preset, pathBetween: Preset, overlaps: Preset}>} */
export const PRESET_RULES = Object.freeze({
  chain: Object.freeze({ words: 'organisation chains', rules: [
    { owner: 'lines', kinds: ['line:part_of', 'line:reports_to', 'line:oversees', 'line:appoints', 'line:funds'] },
    { owner: 'duties', kinds: ['holds_power'] },
  ] }),
  flowsFrom: Object.freeze({ words: 'money trails', rules: [{ owner: 'money' }] }),
  relationsOf: Object.freeze({ words: 'event links', rules: [
    { owner: 'events', kinds: ['event_authorises', 'event_answers', 'event_amends', 'event_reverses', 'event_stated_cause', 'event_within'] },
  ] }),
  pathBetween: Object.freeze({ words: word('explore.words.path_between_two'), rules: [{ every: true }] }),
  overlaps: Object.freeze({ words: 'overlaps', rules: [{ every: true }] }),
});

/** The kinds a preset names now, in registration order. @param {Registry} registry @param {keyof typeof PRESET_RULES} name @returns {string[]} */
export function presetKinds(registry, name) {
  const p = PRESET_RULES[name];
  /** @type {string[]} */
  const out = [];
  for (const o of registry.owners()) {
    for (const k of o.kinds) {
      const hit = p.rules.some((r) => r.every || (r.owner === o.owner && (r.kinds ? r.kinds.includes(k.kind) : true)));
      if (hit) out.push(k.kind);
    }
  }
  return out;
}

/** The presets' names, in order (R10). @type {readonly (keyof typeof PRESET_RULES)[]} */
const PRESET_NAMES = ['chain', 'flowsFrom', 'relationsOf', 'pathBetween', 'overlaps'];

/** Each preset by name with its kind set as registered now (R10). @param {Registry} registry @returns {PresetEntry[]} */
export function presets(registry) {
  return PRESET_NAMES.map((name) => ({ name, words: PRESET_RULES[name].words, kinds: presetKinds(registry, name) }));
}

/**
 * The one walk over a preset's set.
 * @param {Ctx} ctx @param {keyof typeof PRESET_RULES} name @param {Members} a @param {{direction?: 'out'}} [extra]
 * @returns {PresetAnswer | Refusal}
 */
function presetWalk(ctx, name, a, extra = {}) {
  const kinds = presetKinds(ctx.registry, name);
  const c = checkWalkArgs(ctx.registry, { ...a, kinds });
  if (c.refusal) return c.refusal;
  const ans = walk(ctx, { from: c.from, to: c.to ?? null, at: a.at, viewer: a.viewer, direction: extra.direction ?? null, kinds: c.kinds, depth: c.depth, sortBy: null, scope: null });
  if ('refused' in ans) return ans;
  const answer = { preset: name, ...ans, ...(kinds.length ? null : { preset_note: word('explore.preset_note', { name: String(name) }) }) };
  return answer;
}

/** @param {unknown} a @returns {Members} */
const argOf = (a) => membersOf(a);

/** chain({from, at, viewer}): organisation chains (R10). @param {Ctx} ctx @param {unknown} a @returns {PresetAnswer | Refusal} */
export const chain = (ctx, a) => { const x = argOf(a); return presetWalk(ctx, 'chain', { from: x.from, at: x.at, viewer: x.viewer }); };

/** flowsFrom({from, at, period?, viewer}): money trails from payer to payee, as of `period` when one is stated (R10). @param {Ctx} ctx @param {unknown} a @returns {PresetAnswer | Refusal} */
export const flowsFrom = (ctx, a) => {
  const x = argOf(a);
  const at = x.period !== undefined && x.period !== null ? x.period : x.at;
  return presetWalk(ctx, 'flowsFrom', { from: x.from, at, viewer: x.viewer }, { direction: 'out' });
};

/** relationsOf({event, at, viewer}): an event's links (R10). @param {Ctx} ctx @param {unknown} a @returns {PresetAnswer | Refusal} */
export const relationsOf = (ctx, a) => { const x = argOf(a); return presetWalk(ctx, 'relationsOf', { from: x.event, at: x.at, viewer: x.viewer }); };

/** pathBetween({from, to, at, depth?, viewer}): every registered kind, with `to` given (R10). @param {Ctx} ctx @param {unknown} a @returns {PresetAnswer | Refusal} */
export const pathBetween = (ctx, a) => {
  const x = argOf(a);
  const v = viewerRefusal(x.viewer);
  if (v) return v;
  if (x.to === undefined || x.to === null || x.to === '') return refuse('NO_NODE', localize('explore.presets.no_to_named', 'no to is named: a path between two records names both'));
  return presetWalk(ctx, 'pathBetween', { from: x.from, to: x.to, at: x.at, depth: x.depth, viewer: x.viewer });
};

/** The sentence every overlap carries (R11, R16). */
export const OVERLAP_SENTENCE = word('explore.overlap_sentence');

/**
 * overlaps({a, b, at | period, kinds?, viewer}) (R11): each record both reach in one step of the same kind whose two
 * validities meet at `at` or within `period`, three-valued, with both steps, the shared span, and how many others
 * hold a step of that kind to that record in that span.
 * @param {Ctx} ctx @param {unknown} arg
 * @returns {OverlapsAnswer | Refusal}
 */
export function overlaps(ctx, arg) {
  const a = argOf(arg);
  const r0 = viewerRefusal(a.viewer) || nodeRefusal(a.a, 'a', true) || nodeRefusal(a.b, 'b', true);
  if (r0) return r0;
  const window = a.at !== undefined && a.at !== null ? a.at : a.period;
  const rd = dateRefusal(window, a.at !== undefined && a.at !== null ? 'at' : 'at or period');
  if (rd) return rd;
  const k = resolveKinds(ctx.registry, a.kinds ?? presetKinds(ctx.registry, 'overlaps'));
  if (k.refusal) return k.refusal;
  const kinds = k.kinds;
  const byOwner = kindsByOwner(ctx.registry, kinds);
  const reader = makeReader(ctx, { at: window, viewer: a.viewer, scope: null });
  const win = spanOfWindow(window);

  /** Each one-step neighbour of a person: `kind|node` → hops. @param {string} person @returns {Map<string, Connection[]>} */
  const reach = (person) => {
    /** @type {Map<string, Connection[]>} */
    const m = new Map(/** @type {[string, Connection[]][]} */ ([]));
    for (const [owner, ks] of byOwner) {
      const items = reader.read(owner, person, ks);
      if (!items) continue;
      for (const h of items) {
        const other = h.from === person ? h.to : h.from;
        if (other === a.a || other === a.b) continue;
        const key = `${h.kind}\u0000${other}`;
        const list = m.get(key) ?? [];
        if (!m.has(key)) m.set(key, list);
        list.push(h);
      }
    }
    return m;
  };
  const ra = reach(String(a.a)), rb = reach(String(a.b));
  /** @type {{node: string, kind: string, word: string | undefined, hops: Connection[], intersection: Intersection, others: Others, sentence: string}[]} */
  const found = [];
  const keys = [...ra.keys()].filter((key) => rb.has(key)).sort();
  for (const key of keys) {
    if (reader.s.stop) break;
    const [kind = '', node = ''] = key.split('\u0000');
    for (const ha of ra.get(key) ?? []) for (const hb of rb.get(key) ?? []) {
      const both = [spanOfValidity(ha.valid), spanOfValidity(hb.valid)];
      /** @type {Holds} */
      let x = intersect([...both, win]);
      if (x.holds === 'out') continue;
      const span = { start: x.from, end: x.to };
      const pair = intersect(both);
      if (x.holds === 'in' && (isObj(ha.undetermined) || isObj(hb.undetermined))) {
        /** @type {{hop: string, why: unknown}[]} */
        const why = [];
        for (const h of [ha, hb]) if (isObj(h.undetermined)) why.push({ hop: h.id, why: h.undetermined.why });
        x = { holds: 'undetermined', from: x.from, to: x.to, why };
      }
      // The shared span is the two steps' own; whether it holds is judged at the date or within the period.
      /** @type {Intersection} */
      const intersection = { holds: x.holds, from: pair.from, to: pair.to };
      if (x.why) intersection.why = x.why;
      found.push({ node, kind, word: ctx.registry.kindOf(kind)?.word, hops: [ha, hb], intersection,
        others: sharedSet(ctx, reader, { kind, node, span, a: a.a, b: a.b }), sentence: OVERLAP_SENTENCE });
    }
  }
  const named = nameEnds(ctx, found.flatMap((o) => o.hops), a.viewer);
  /** @type {Overlap[]} */
  const answered = found.map((o) => ({ node: o.node, kind: o.kind, word: o.word, hops: o.hops.map(named), intersection: o.intersection, others: o.others, sentence: o.sentence }));
  const s = reader.s;
  return {
    ok: true, a: a.a, b: a.b, ...(a.at !== undefined && a.at !== null ? { at: a.at } : { period: a.period }), kinds, overlaps: answered,
    hubs: s.hubs, fanout_truncated: s.fanout, owner_refusals: s.refusals, owner_calls: s.calls,
    budget_ms: ctx.budget_ms, elapsed_ms: reader.elapsed(), complete: reader.complete(), note: NOT_ASSERTED,
    ...(s.stop ? { truncated: /** @type {true} */ (true), undetermined: /** @type {true} */ (true), why: word('explore.why.read_used_time') } : null),
  };
}

/**
 * How many others hold a step of `kind` to `node` in the span, counted from the owner's answer read whole within the
 * kind's bound (R5), `at_least` when the owner held more than it; a hub by its set size, judged for the kind alone (R20).
 * @param {Ctx} ctx @param {Reader} reader @param {{kind: string, node: string, span: Span, a: unknown, b: unknown}} q
 * @returns {Others}
 */
function sharedSet(ctx, reader, { kind, node, span, a, b }) {
  const owner = ctx.registry.kindOf(kind)?.owner;
  const hubsBefore = reader.s.hubs.length, cutBefore = reader.s.fanout.length;
  const items = reader.read(String(owner), node, [kind]);
  if (!items) {
    const hub = reader.s.hubs.length > hubsBefore ? reader.s.hubs[reader.s.hubs.length - 1] : undefined;
    if (hub) return { hub: true, kind: hub.kind, bound: hub.bound, set_size: hub.set_size, words: word('explore.words.others_held', { set_size: String(hub.set_size), words: String(hub.words) }) };
    return { held: null, why: word('explore.why.owner_did_answer') };
  }
  /** @type {Set<string>} */
  const held = new Set();
  /** @type {Set<string>} */
  const undetermined = new Set();
  for (const h of items) {
    const other = h.from === node ? h.to : h.from;
    if (other === a || other === b || other === node) continue;
    const x = intersect([spanOfValidity(h.valid), span]);
    if (x.holds === 'in' && !isObj(h.undetermined)) held.add(other);
    else if (x.holds !== 'out') undetermined.add(other);
  }
  for (const o of held) undetermined.delete(o);
  return { held: held.size, undetermined: undetermined.size, words: othersWords(held.size, undetermined.size),
    ...(reader.s.fanout.length > cutBefore ? { at_least: /** @type {true} */ (true) } : null) };
}
