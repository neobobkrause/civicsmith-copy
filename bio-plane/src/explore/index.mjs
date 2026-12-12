// @ts-check
/* explore (layer 5; T33-37; K1442, K1469, K1470, K1471, K1486, K1487): the one read across every owner of a
   relationship. A bounded, as-of exploration from a node over the owners registered with `connection-grammar`, each
   hop cited and graded in the one connection shape, the weakest hop governing; presets as kind sets; overlaps
   between two persons; the connection graph's read, a centre two rings out (R21); re-deriving a derived connection or
   a chain; a timeline over a set. It writes nothing, asserts no connection, ranks nothing and records no one's
   exploring (R9, R16). The walk is synchronous on the instance's one thread, so its time budget is checked between
   owner calls. */
import { BOUNDS, defaultRegistry } from '../connection-grammar/index.mjs';
import { checkWalkArgs, walk } from './walk.mjs';
import { presets, chain, flowsFrom, relationsOf, pathBetween, overlaps } from './presets.mjs';
import { rederive } from './rederive.mjs';
import { timelineOver } from './timeline.mjs';
import { neighbourhood } from './graph.mjs';
import { eventsOf } from '../events/index.mjs';
import { moneyOf } from '../money/index.mjs';
import { entitiesOf } from '../entities/index.mjs';
import { membersOf } from './answer.mjs';

export { exploreOps } from './ops.mjs';
export { PRESET_RULES, OVERLAP_SENTENCE } from './presets.mjs';
export { PATH_ORDER, QUANTITY_OF_PATH, DEPTH_SENTENCE, AT_DEPTH_MAX, STEP_SOURCE } from './walk.mjs';
export { STOPPED_SENTENCE, RINGS } from './graph.mjs';
export { HUB_WORDS } from './reader.mjs';
export { LEAD_SENTENCE } from './answer.mjs';
export { INPUT_NOT_READ, CHAIN_MAX } from './rederive.mjs';
/** @import { Registry } from '../connection-grammar/index.mjs' */
/** @import { EntitiesHost } from '../entities/index.mjs' */
/** @import { Ctx } from './answer.mjs' */
/** @import { Events } from '../events/index.mjs' */
/** @import { Money } from '../money/index.mjs' */
/** @import { Entities } from '../entities/index.mjs' */
/** @import { WalkAnswer } from './walk.mjs' */
/** @import { GraphAnswer } from './graph.mjs' */
/** @import { PresetEntry, PresetAnswer, OverlapsAnswer } from './presets.mjs' */
/** @import { Connection, Derived } from '../connection-grammar/shape.mjs' */

/* The kinds the instance's reads take and answer (R1, R6, R13, R25, R29), stated here in the interface file; the
   module's other files read them from here. */
/**
 * A refusal: which kind of no, and why (R1).
 * @typedef {Object} Refusal
 * @property {string} refused
 * @property {string} why
 */
/**
 * A scope: the working inquiry whose hunch hops may be walked (Terms, R6).
 * @typedef {Object} Scope
 * @property {string} inquiry
 */
/**
 * The documents reader R29 names `INFO-` nodes through: `titlesOf({ids, viewer})` answers `{titles: {[id]: title}}`, or
 * the map itself. It is handed in by the host that wires the instance; none leaves document nodes unnamed.
 * @typedef {Object} Documents
 * @property {(arg: {ids: string[], viewer: unknown}) => unknown} titlesOf
 */
/**
 * A reader of events handed in instead of `events`' instance: the reads R13 and R29 make of it, `readEvent` (an
 * event's kind and date) and `timeline` (R13), each answer read member by member.
 * @typedef {Object} EventReads
 * @property {(arg: {eventId: string, viewer: unknown}) => unknown} [readEvent]
 * @property {(arg: {set: readonly unknown[], from: unknown, to: unknown, viewer: unknown}) => unknown} [timeline]
 */
/**
 * A reader of money handed in instead of `money`'s instance: the money facts concerning an event (R13).
 * @typedef {Object} MoneyReads
 * @property {(arg: {entity: string, viewer: unknown}) => unknown} [moneyOf]
 */
/**
 * A reader of names handed in instead of `entities`' instance: the canonical labels of at most 500 entity ids (R25,
 * R26), `{labels: {[id]: {label, kind}}}` or the map itself.
 * @typedef {Object} EntityLabels
 * @property {(arg: {ids: string[], viewer: unknown}) => unknown} [labelsOf]
 */
/**
 * What one input of a derivation rests on (R12, R19): the hop it names as read, a cited record or value, or an input
 * naming a hop that is not read, undetermined.
 * @typedef {Object} Rest
 * @property {unknown} input
 * @property {Connection} [connection]
 * @property {string | null} class
 * @property {true} [undetermined]
 * @property {string} [why]
 */
/**
 * A derivation that does not re-derive, with why (R12): never a guess.
 * @typedef {{ok: true, matches: false, why: string, recomputed_id?: string}} NoMatch
 */
/**
 * A derivation re-derived through its owner (R12, R19).
 * @typedef {Object} Rederived
 * @property {true} ok
 * @property {boolean} matches
 * @property {string} recomputed_id
 * @property {unknown} id
 * @property {string} held_id
 * @property {Derived | null} derivation
 * @property {unknown} scope
 * @property {Rest[]} rests_on
 * @property {boolean} declared_or_hunch
 * @property {true} [undetermined]
 * @property {string} [why]
 */
/**
 * One hop of a chain as R23 answers it: a derived hop re-derived, or another hop cited.
 * @typedef {({rederived: true} & (Rederived | NoMatch | Refusal)) | {id: unknown, rederived: false, class: string | null, undetermined?: true, why?: string}} ChainHop
 */
/**
 * A chain re-derived (R23).
 * @typedef {{ok: true, matches: boolean, lead: boolean, hops: ChainHop[], scope: unknown, undetermined?: true}} ChainAnswer
 */
/**
 * What `exploreOf` is handed beside the host (K1563 (1)).
 * @typedef {Object} ExploreDeps
 * @property {Registry} [registry] the owner registry; the plane's default when absent
 * @property {Events | EventReads | (() => Events | EventReads)} [events] `events`' instance, whose `timeline` R13 composes and whose `readEvent` names R29's event nodes
 * @property {Money | MoneyReads | (() => Money | MoneyReads)} [money] `money`'s instance, whose `moneyOf` R13 composes
 * @property {Entities | EntityLabels | (() => Entities | EntityLabels)} [entities] `entities`' instance, whose `labelsOf` names R25's nodes
 * @property {Documents | (() => Documents)} [documents] the reader whose `titlesOf` names R29's document nodes
 * @property {() => number} [now] a clock in milliseconds
 * @property {number} [budget_ms] lowers the budget, never raises it
 */
/**
 * An explore instance (R1–R29): every read it offers. Each writes nothing (R9).
 * @typedef {Object} Explore
 * @property {(arg: unknown) => WalkAnswer | Refusal} explore explore({from, to?, kinds?, at, depth?, sortBy?, scope?, viewer}) (R1–R9)
 * @property {(arg: unknown) => GraphAnswer | Refusal} neighbourhood neighbourhood({centre, at, rings?, kinds?, scope?, viewer}) (R21)
 * @property {() => PresetEntry[]} presets presets() (R10)
 * @property {(arg: unknown) => PresetAnswer | Refusal} chain chain({from, at, viewer}) (R10)
 * @property {(arg: unknown) => PresetAnswer | Refusal} flowsFrom flowsFrom({from, at, period?, viewer}) (R10)
 * @property {(arg: unknown) => PresetAnswer | Refusal} relationsOf relationsOf({event, at, viewer}) (R10)
 * @property {(arg: unknown) => PresetAnswer | Refusal} pathBetween pathBetween({from, to, at, depth?, viewer}) (R10)
 * @property {(arg: unknown) => OverlapsAnswer | Refusal} overlaps overlaps({a, b, at | period, kinds?, viewer}) (R11)
 * @property {(arg: unknown) => Rederived | NoMatch | ChainAnswer | Refusal} rederive rederive({kind, from, to, as_of, method, id, scope?, viewer} | {chain, scope?, viewer}) (R12, R19, R23)
 * @property {(arg: unknown) => unknown} timelineOver timelineOver({set, from?, to?, viewer}) (R13): `events`' answer whole, with the money facts concerning its events, or `events`' own refusal as it answers it
 */

/** The time budget every exploration answers with (R5): connection-grammar's default, provisional until M-X1b. */
export const TIME_BUDGET_MS = BOUNDS.time_budget_ms;

/**
 * The explore instance for one host (K1563 (1)): `host` is passed to every owner's `neighbours` unchanged. `deps`:
 * `registry` the owner registry (the plane's default when absent); `events` and `money` the instances whose
 * `timeline` and `moneyOf` R13 composes (by default `eventsOf(host)` and `moneyOf(host)`, reached on first use), `entities` the instance whose `labelsOf` names R25's nodes (by default `entitiesOf(host)`), `documents` the reader whose `titlesOf({ids, viewer})` names R29's document nodes (none by default: they stay unnamed); `now` a clock in milliseconds; `budget_ms` lowers the budget, never raises it.
 * @param {unknown} [host] the host every owner is handed unchanged; the plane's is a Durable Object's state or its storage
 * @param {ExploreDeps} [deps]
 * @returns {Explore}
 */
export function exploreOf(host, deps = {}) {
  const budget = typeof deps.budget_ms === 'number' && deps.budget_ms > 0 ? Math.min(deps.budget_ms, TIME_BUDGET_MS) : TIME_BUDGET_MS;
  /** @type {Ctx} */
  const c = { host, registry: deps.registry ?? defaultRegistry, now: deps.now ?? (() => performance.now()), budget_ms: budget };
  // The instances made on first use read the host as the store the plane wires (K1563 (1)).
  const store = /** @type {EntitiesHost} a host the plane wires is a Durable Object's state or its storage */ (host);
  const events = deps.events ?? (host ? () => eventsOf(store) : undefined);
  const money = deps.money ?? (host ? () => moneyOf(store) : undefined);
  const entities = deps.entities ?? (host ? () => entitiesOf(store) : undefined);
  if (events) c.events = events;
  if (money) c.money = money;
  if (entities) c.entities = entities;
  if (deps.documents) c.documents = deps.documents;
  const instance = {
    /** explore({from, to?, kinds?, at, depth?, sortBy?, scope?, viewer}) (R1–R9). @param {unknown} arg */
    explore(arg) {
      const k = checkWalkArgs(c.registry, arg);
      if (k.refusal) return k.refusal;
      const x = membersOf(arg);
      return walk(c, { from: k.from, to: k.to ?? null, at: x.at, sortBy: k.sortBy ?? null, scope: k.scope, viewer: x.viewer, kinds: k.kinds, depth: k.depth, direction: null });
    },
    /** neighbourhood({centre, at, rings?, kinds?, scope?, viewer}) (R21): the connection graph's read. @param {unknown} a */
    neighbourhood: (a) => neighbourhood(c, a),
    presets: () => presets(c.registry),
    /** @param {unknown} a */
    chain: (a) => chain(c, a),
    /** @param {unknown} a */
    flowsFrom: (a) => flowsFrom(c, a),
    /** @param {unknown} a */
    relationsOf: (a) => relationsOf(c, a),
    /** @param {unknown} a */
    pathBetween: (a) => pathBetween(c, a),
    /** @param {unknown} a */
    overlaps: (a) => overlaps(c, a),
    /** @param {unknown} a */
    rederive: (a) => rederive(c, a),
    /** @param {unknown} a */
    timelineOver: (a) => timelineOver(c, a),
  };
  Object.freeze(instance);
  return instance;
}
