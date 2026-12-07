// @ts-check
/* explore: re-deriving a derived connection (R12, R19). The owner recomputes it, read through the registry as of its
   `as_of`; this module answers whether its deterministic id (`connection-grammar.derivedId`) equals the id asked,
   with the hops it rests on and whether any is declared or a hunch. The derivation's ends, and the hops its inputs
   name, are read with the leg's inquiry as `scope`, so a hunch of that inquiry the viewer may see is reported as a
   hunch; an input naming a hop that is not read is undetermined, and the answer is then never a match. It never
   guesses and writes nothing. Over a `chain` (R23), each derived step is re-derived so, and each other step cited. */
import { derivedId, isRecordId, chainLabel, DECLARED_LABEL, HUNCH_LABEL } from '../connection-grammar/index.mjs';
import { kindsByOwner, makeReader } from './reader.mjs';
import { isObj, filled, textOf, listOf, membersOf, refuse, viewerRefusal, nodeRefusal } from './answer.mjs';
import { word, localize } from '../setup-words/index.mjs';
/** @import { Registry } from '../connection-grammar/index.mjs' */
/** @import { Connection, Derived } from '../connection-grammar/shape.mjs' */
/** @import { Ctx, Refusal, Members } from './answer.mjs' */
/** @import { Reader } from './reader.mjs' */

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

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The refusal when a chain's step names neither form (R23), by its step number. @param {number} step @returns {string} */
export const stepNeitherWhy = (step) => localize('explore.rederive.step_is_neither', 'step {step} is neither a derived connection\'s parameters {kind, from, to, as_of, method, id} nor a step of another class {id, kind, owner}', { step: String(step) });
/** The refusal when two steps share no record (R23): the step and the one before it. @param {number} v1 @param {number} i @returns {string} */
export const sharesNoRecordWhy = (v1, i) => localize('explore.rederive.step_v1_shares_no_record', 'step {v1} shares no record with step {i}', { v1: String(v1), i: String(i) });
const DERIVED_ID = /^[0-9a-f]{64}$/;
/** @param {string} why @param {{recomputed_id?: string}} [extra] @returns {NoMatch} */
const no = (why, extra = {}) => ({ ok: true, matches: false, why, ...extra });

/** Why an input naming a hop is not read: one reason, whether it is not held, withheld or a hunch outside scope (R7, R19). */
export const INPUT_NOT_READ = word('explore.input_not_read');

/**
 * rederive({kind, from, to, as_of, method, id, scope?, viewer}).
 * @param {Ctx} ctx @param {unknown} arg
 * @returns {Rederived | NoMatch | ChainAnswer | Refusal}
 */
export function rederive(ctx, arg) {
  const a = membersOf(arg);
  if (a.chain !== undefined) return rederiveChain(ctx, a);
  return rederiveOne(ctx, a);
}

/** One derived connection (R12, R19). @param {Ctx} ctx @param {Members} a @returns {Rederived | NoMatch | Refusal} */
function rederiveOne(ctx, a) {
  const r0 = viewerRefusal(a.viewer) || nodeRefusal(a.from, 'from', true) || nodeRefusal(a.to, 'to', true);
  if (r0) return r0;
  if (a.scope !== undefined && a.scope !== null && !(isObj(a.scope) && filled(a.scope.inquiry))) {
    return refuse('BAD_SCOPE', localize('explore.rederive.scope_derived', 'a scope names one inquiry: the inquiry the leg naming the derived connection belongs to'));
  }
  const scope = isObj(a.scope) ? textOf(a.scope.inquiry) : null;
  for (const f of ['kind', 'as_of', 'method', 'id']) if (!filled(a[f])) return no(word('explore.no.stated_derivation_recomputed', { f: String(f) }));
  // Each is now a filled string, and each end a record id.
  const kind = String(a.kind), as_of = String(a.as_of), method = String(a.method), from = String(a.from), to = String(a.to);
  const entry = ctx.registry.kindOf(kind);
  if (!entry) return no(word('explore.no.owner_registered_kind', { kind: String(a.kind) }));
  if (entry.class !== 'derived') return no(word('explore.no.class_derived_kind', { kind: String(a.kind), class: String(entry.class) }));
  const recomputed = derivedId({ kind, from, to, as_of, method });
  // The owner is read as of the derivation's own date: a day is read in UTC, an instant as it is.
  const at = DAY.test(as_of) ? { value: as_of, precision: 'day', zone: 'UTC' } : as_of;
  const reader = makeReader(ctx, { at, viewer: a.viewer, scope });
  const items = reader.read(entry.owner, from, [kind]);
  if (!items) {
    const refused = reader.s.refusals[0], hub = reader.s.hubs[0];
    const why = refused ? `${entry.owner} refused: ${refused.why}` : hub ? `${a.from} is ${hub.words}` : word('explore.text.read_used_time');
    return no(why, { recomputed_id: recomputed });
  }
  const held = items.find((h) => h.kind === a.kind && isObj(h.derived) && h.derived.method === a.method && h.derived.as_of === a.as_of
    && ((h.from === a.from && h.to === a.to) || (h.from === a.to && h.to === a.from)));
  if (!held) return no(word('explore.no.holds_between', { owner: String(entry.owner), kind: String(a.kind), from: String(a.from), to: String(a.to), method: String(a.method), as_of: String(a.as_of) }), { recomputed_id: recomputed });
  const rests = restsOn(ctx, reader, held, [from, to]);
  const undetermined = rests.filter((r) => r.undetermined);
  const idsMatch = recomputed === a.id && held.id === recomputed;
  const matches = idsMatch && !undetermined.length;
  const why = !idsMatch ? (recomputed !== a.id ? word('explore.text.id_asked_id') : word('explore.text.owner_held_id'))
    : undetermined.length ? word('explore.text.hops_rests_read', { undetermined: String(undetermined.length), are: String(undetermined.length === 1 ? 'is' : 'are') }) : null;
  return {
    ok: true, matches, recomputed_id: recomputed, id: a.id, held_id: held.id, derivation: held.derived, scope: a.scope ?? null, rests_on: rests,
    declared_or_hunch: rests.some((r) => r.class === 'declared' || r.class === 'hunch'),
    ...(undetermined.length ? { undetermined: /** @type {true} */ (true) } : null),
    ...(why ? { why } : null),
  };
}

/**
 * What one input names (R19): an end of the derivation, a cited record or value, or a hop. An object input names a hop
 * by its `connection` or `id`; any other object (`{entity}`, `{end, capture}`, `{source}`) a record. A string input
 * names a hop when it is a record id or a derived id; any other string (an occurrence key) is a value the method names.
 * @param {unknown} input @param {string[]} ends
 * @returns {{id: string | null, hop: boolean}}
 */
function inputOf(input, ends) {
  if (isObj(input)) {
    const id = [input.connection, input.id].find(filled);
    return typeof id === 'string' ? { id, hop: !ends.includes(id) } : { id: null, hop: false };
  }
  const text = textOf(input);
  if (text === null) return { id: null, hop: false };
  if (ends.includes(text)) return { id: text, hop: false };
  return { id: text, hop: isRecordId(text) || DERIVED_ID.test(text) };
}

/**
 * The inputs a derivation names, each hop read among the connections at its two ends with the reader's scope (R12, R19).
 * @param {Ctx} ctx @param {Reader} reader @param {Connection} held @param {string[]} ends
 * @returns {Rest[]}
 */
function restsOn(ctx, reader, held, ends) {
  const inputs = listOf(held.derived ? held.derived.inputs : undefined);
  /** @type {Map<string, Connection>} */
  const byId = new Map(/** @type {[string, Connection][]} */ ([]));
  const kinds = ctx.registry.owners().flatMap((o) => o.kinds.map((k) => k.kind));
  for (const node of ends) {
    for (const [owner, ks] of kindsByOwner(ctx.registry, kinds)) {
      for (const h of reader.read(owner, node, ks) ?? []) byId.set(h.id, h);
    }
  }
  return inputs.map((input) => {
    const { id, hop } = inputOf(input, ends);
    const h = id ? byId.get(id) : undefined;
    if (h) return { input: id, connection: h, class: ctx.registry.kindOf(h.kind)?.class ?? null };
    if (hop) return { input: id, class: null, undetermined: /** @type {true} */ (true), why: INPUT_NOT_READ };
    return { input: id ?? input, class: null };
  });
}

/** The most hops a chain may hold (R23): a path's depth at most. */
export const CHAIN_MAX = 10;
const DERIVED_FIELDS = ['kind', 'from', 'to', 'as_of', 'method', 'id'];

/**
 * One hop of a chain, by its form (R23): a derived connection's parameters, a hop of another class, or neither.
 * @param {Registry} registry @param {unknown} h
 * @returns {'derived' | 'other' | null}
 */
function formOf(registry, h) {
  if (!isObj(h)) return null;
  const cls = filled(h.kind) ? registry.kindOf(h.kind)?.class ?? null : null;
  if (filled(h.method) || filled(h.as_of)) {
    return DERIVED_FIELDS.every((f) => filled(h[f])) && isRecordId(h.from) && isRecordId(h.to) ? 'derived' : null;
  }
  if (!filled(h.id) || !filled(h.kind) || !filled(h.owner) || cls === 'derived') return null;
  return 'other';
}

/**
 * rederive over a chain (R23): each derived hop re-derived as R12 and R19 say, with the scope passed to every owner;
 * each other hop cited, not recomputed. A match only when every derived hop matches and none is undetermined.
 * @param {Ctx} ctx @param {Members} a
 * @returns {ChainAnswer | Refusal}
 */
function rederiveChain(ctx, a) {
  const v = viewerRefusal(a.viewer);
  if (v) return v;
  if (a.scope !== undefined && a.scope !== null && !(isObj(a.scope) && filled(a.scope.inquiry))) {
    return refuse('BAD_SCOPE', localize('explore.rederive.scope_chain', 'a scope names one inquiry: the inquiry the leg naming the chain belongs to'));
  }
  const given = a.chain;
  const steps = listOf(given);
  if (!Array.isArray(given) || steps.length < 1 || steps.length > CHAIN_MAX) {
    return refuse('BAD_CHAIN', localize('explore.rederive.a_chain_is_a_paths', 'a chain is a path\'s steps in order, 1 to {CHAIN_MAX}', { CHAIN_MAX: String(CHAIN_MAX) }));
  }
  const forms = steps.map((h) => formOf(ctx.registry, h));
  const bad = forms.indexOf(null);
  if (bad !== -1) {
    return refuse('BAD_CHAIN', stepNeitherWhy(bad + 1));
  }
  // Each step is now a plain object (formOf), read member by member.
  const chain = steps.map(membersOf);
  for (let i = 1; i < chain.length; i++) {
    const p = membersOf(chain[i - 1]), h = membersOf(chain[i]);
    if (![p.from, p.to, h.from, h.to].every(filled)) continue; // a step that states no ends cannot be shown apart
    if (![p.from, p.to].some((n) => n === h.from || n === h.to)) {
      return refuse('CHAIN_BROKEN', sharesNoRecordWhy(i + 1, i));
    }
  }
  /** @type {ChainHop[]} */
  const hops = chain.map((h, i) => {
    if (forms[i] === 'derived') {
      const { kind, from, to, as_of, method, id } = h;
      const one = { rederived: /** @type {true} */ (true), ...rederiveOne(ctx, { kind, from, to, as_of, method, id, scope: a.scope ?? null, viewer: a.viewer }) };
      return one;
    }
    const k = ctx.registry.kindOf(h.kind);
    if (!k) return { id: h.id, rederived: false, class: null, undetermined: /** @type {true} */ (true), why: word('explore.no.owner_registered_kind', { kind: String(String(h.kind).slice(0, 60)) }) };
    if (k.owner !== h.owner) return { id: h.id, rederived: false, class: k.class, undetermined: /** @type {true} */ (true), why: word('explore.why.kind', { kind: String(h.kind), owner: String(k.owner), owner3: String(String(h.owner).slice(0, 60)) }) };
    return { id: h.id, rederived: false, class: k.class };
  });
  const labelled = chain.map((h, i) => {
    const cls = forms[i] === 'derived' ? 'derived' : ctx.registry.kindOf(h.kind)?.class;
    return { id: h.id, label: cls === 'declared' ? DECLARED_LABEL : cls === 'hunch' ? HUNCH_LABEL : null };
  });
  const lead = membersOf(chainLabel(labelled)).label === 'lead';
  const undetermined = hops.some((h) => membersOf(h).undetermined === true);
  const matches = !undetermined && hops.every((h) => !h.rederived || ('matches' in h && h.matches === true));
  return { ok: true, matches, lead, hops, scope: a.scope ?? null, ...(undetermined ? { undetermined: /** @type {true} */ (true) } : null) };
}
