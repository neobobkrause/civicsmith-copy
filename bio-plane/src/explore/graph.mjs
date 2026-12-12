// @ts-check
/* explore: the connection graph's read (R21; N1027, DEC-215 (2), K1469, K1487): what the record joins a centre to, one
   or two rings out. It is the one walk (walk.mjs) from the centre to depth `rings`, never a walker of its own (R15),
   its answer reshaped as nodes and steps: each step with its kind, the members' word for it, its grade and its citation
   as its owner answered them; and every place the walk stopped short, where what lies beyond is undetermined, not
   absent. Nodes and steps are in the order of the paths that reach them, never ranked (R16); nothing hidden from the
   viewer is answered or counted (R7); it writes nothing (R9). */
import { LOWEST_GRADE, exhausted } from '../connection-grammar/index.mjs';
import { checkWalkArgs, traverse, depthStop, inOrder } from './walk.mjs';
import { readEntities, readNodeNames, labelIn, idKindOf } from './labels.mjs';
import { refuse, isObj, membersOf, DECLARED_MARK, HUNCH_MARK, NOT_ASSERTED } from './answer.mjs';
import { word, localize } from '../setup-words/index.mjs';
/** @import { Registry, Exhausted } from '../connection-grammar/index.mjs' */
/** @import { Grade, Derived } from '../connection-grammar/shape.mjs' */
/** @import { Ctx, Members } from './answer.mjs' */
/** @import { Refusal, Scope } from './index.mjs' */
/** @import { Step, DepthStop } from './walk.mjs' */
/** @import { OwnerRefusal } from './reader.mjs' */

/**
 * A node of the graph (R21, R25): its ring, its id's kind, its name and, for an entity, its kind.
 * @typedef {Object} GraphNode
 * @property {string} id
 * @property {number} ring
 * @property {string | null} id_kind
 * @property {string | null} label
 * @property {unknown} entity_kind the entity's kind as `entities` answers it; null for any other node
 */
/**
 * A step of the graph (R21, R24–R26).
 * @typedef {Object} GraphStep
 * @property {string} id
 * @property {string} from
 * @property {string} to
 * @property {string | null} from_label
 * @property {string | null} to_label
 * @property {string} kind
 * @property {string | null} word
 * @property {string | null} class
 * @property {Grade | {assertion: string | undefined, ends: (string | undefined)[]} | null} grade the owner's; a declared step's the lowest
 * @property {{source: string}[]} evidence
 * @property {unknown} valid
 * @property {string} [label]
 * @property {Derived | null} [derived]
 * @property {string} [backs]
 * @property {unknown} [attached_by]
 * @property {unknown} [at]
 * @property {{why: unknown}} [undetermined]
 */
/**
 * A place the walk stopped short (R21).
 * @typedef {{node: string | null, why: string, kind?: string, bound?: number, set_size?: number}} Stop
 */
/**
 * The connection graph's answer (R21).
 * @typedef {Object} GraphAnswerBase
 * @property {true} ok
 * @property {string} centre
 * @property {unknown} at
 * @property {number} rings
 * @property {string[]} kinds
 * @property {unknown} scope
 * @property {GraphNode[]} nodes
 * @property {GraphStep[]} steps
 * @property {Stop[]} stopped
 * @property {string} [stopped_sentence]
 * @property {OwnerRefusal[]} owner_refusals
 * @property {number} visited
 * @property {number} budget_ms
 * @property {number} elapsed_ms
 * @property {number} owner_calls
 * @property {boolean} complete
 * @property {string} note
 * @property {true} [truncated]
 * @property {true} [undetermined]
 * @property {string} [why]
 */
/** @typedef {GraphAnswerBase & DepthStop} GraphAnswer */

/** The sentence every stop carries (R21, K1469). */
export const STOPPED_SENTENCE = word('explore.stopped_sentence');
/** The rings a graph may be asked for (R21). */
export const RINGS = Object.freeze([1, 2]);

/**
 * Each node's `label` and `entity_kind` (R25, R29): an `ENT-` node's canonical label and kind as `entities` answers them,
 * an `EVT-` node's by its kind and date and an `INFO-` node's by its document's title (`readNodeNames`), `null` for any
 * other node and for one the record holds no name for. A node's label is never its id.
 * @param {Map<string, Members>} known @param {{id: string, ring: number, id_kind: string | null}[]} nodes
 * @returns {GraphNode[]}
 */
function named(known, nodes) {
  return nodes.map((n) => ({ ...n, label: labelIn(known, n.id), entity_kind: n.id_kind === 'ENT' ? (known.get(n.id)?.kind ?? null) : null }));
}

/**
 * One step as the graph answers it (R21, R6): the members' word, the class, the grade and the citation as the owner
 * answered them; a declared step at the lowest grade, a hunch with none; its two ends' names (R26).
 * @param {Registry} registry @param {Step} h @param {Map<string, Members>} known
 * @returns {GraphStep}
 */
function stepOf(registry, h, known) {
  const k = registry.kindOf(h.kind);
  const cls = k?.class ?? null;
  const grade = cls === 'declared' ? { assertion: LOWEST_GRADE, ends: [LOWEST_GRADE, LOWEST_GRADE] } : cls === 'hunch' ? null : h.grade;
  const more = membersOf(h);
  /** @type {GraphStep} */
  const step = {
    id: h.id, from: h.from, to: h.to, from_label: labelIn(known, h.from), to_label: labelIn(known, h.to), kind: h.kind, word: k?.word ?? null, class: cls, grade, evidence: h.evidence, valid: h.valid,
  };
  // What a step carries beyond the shape, in this order, only where it holds (R6, R24, R25, R4).
  if (cls === 'declared') step.label = DECLARED_MARK; else if (cls === 'hunch') step.label = HUNCH_MARK;
  if (cls === 'derived') step.derived = h.derived;
  if (h.backs !== undefined) step.backs = h.backs;
  if (more.attached_by !== undefined) step.attached_by = more.attached_by;
  if (more.at !== undefined) step.at = more.at;
  if (h.undetermined && isObj(h.undetermined)) step.undetermined = h.undetermined;
  return step;
}

/**
 * neighbourhood({centre, at, rings?, kinds?, scope?, viewer}) (`op=exploregraph`).
 * @param {Ctx} ctx @param {unknown} arg
 * @returns {GraphAnswer | Refusal}
 */
export function neighbourhood(ctx, arg) {
  const a = membersOf(arg);
  const { centre, rings: _r, ...rest } = a;
  const k = checkWalkArgs(ctx.registry, { ...rest, from: centre, to: undefined, sortBy: undefined, depth: undefined }, 'centre');
  if (k.refusal) return k.refusal;
  const rings = a.rings === undefined || a.rings === null ? 2 : a.rings;
  if (rings !== 1 && rings !== 2) return refuse('BAD_RINGS', localize('explore.graph.rings_is_one_or_two', 'rings is 1 or 2: the graph shows the records one or two steps from the centre'));
  const t = traverse(ctx, { from: k.from, to: null, at: a.at, viewer: a.viewer, scope: k.scope, kinds: k.kinds, depth: rings, sortBy: null, direction: null });
  const s = t.r.s;
  const elapsed_ms = t.r.elapsed();
  const paths = inOrder(t.found);
  /** @type {{id: string, ring: number, id_kind: string | null}[]} */
  const nodes = [{ id: k.from, ring: 0, id_kind: idKindOf(k.from) }];
  const seenNode = new Set([k.from]);
  /** @type {Set<string>} */
  const seenStep = new Set();
  /** @type {Step[]} */
  const hops = [];
  for (const path of paths) {
    for (const h of path) {
      if (!seenStep.has(h.id)) { seenStep.add(h.id); hops.push(h); }
      for (const n of [h.from, h.to]) {
        const ring = t.level.get(n);
        if (seenNode.has(n) || ring === undefined) continue;
        seenNode.add(n);
        nodes.push({ id: n, ring, id_kind: idKindOf(n) });
      }
    }
  }
  // Names are read once for each distinct end of the nodes and steps listed (R25, R26), in bounded reads.
  const known = readEntities(ctx, [...nodes.map((n) => n.id), ...hops.flatMap((h) => [h.from, h.to])], a.viewer);
  const steps = hops.map((h) => stepOf(ctx.registry, h, known));
  /** @type {Map<string, Members>} */
  const nodeNames = new Map([...known, ...readNodeNames(ctx, nodes.map((n) => n.id), a.viewer)]);
  /** @type {Stop[]} */
  const stopped = [];
  for (const node of t.atDepth) stopped.push({ node, why: 'ring' });
  for (const h of s.hubs) stopped.push({ node: h.node, why: 'hub', kind: h.kind, bound: h.bound, set_size: h.set_size });
  for (const f of s.fanout) {
    /** @type {Stop} */
    const stop = { node: f.node, why: 'fanout' };
    if (f.kind) { stop.kind = f.kind; if (f.bound !== undefined) stop.bound = f.bound; }
    stopped.push(stop);
  }
  if (s.stop) stopped.push({ node: s.stop_node, why: s.stop });
  const ex = s.stop ? exhausted({ visited: t.visited, reason: s.stop }) : null;
  const answer = {
    ok: /** @type {true} */ (true), centre: k.from, at: a.at, rings, kinds: k.kinds, scope: a.scope ?? null, nodes: named(nodeNames, nodes), steps, stopped,
    ...(stopped.length ? { stopped_sentence: STOPPED_SENTENCE } : null),
    ...depthStop(t.atDepth), owner_refusals: s.refusals,
    visited: t.visited, budget_ms: ctx.budget_ms, elapsed_ms, owner_calls: s.calls, complete: t.r.complete(), note: NOT_ASSERTED,
    ...(ex && 'truncated' in ex ? ex : null),
  };
  return answer;
}
