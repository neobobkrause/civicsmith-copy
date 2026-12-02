// @ts-check
/* connection-grammar: what an owner's `neighbours` answer must be, checked at the interface (R6, R8, R20). A registry's
   `neighbours` and the conformance battery (R9) judge every answer by the same rules. Sight (R7) depends on the
   owner's own visibility, so only the battery, over the owner's fixture, can check it. */
import { validAt, reasonText } from '../civil-time/index.mjs';
import { BOUNDS, hubBoundOf } from './bounds.mjs';
import { connectionErrors } from './shape.mjs';
import { word, localize, hasWord } from '../setup-words/index.mjs';
import { membersOf, entriesOf, textOf } from './decode.mjs';

/** @import { KindEntry } from './shape.mjs' */
/**
 * What an answer is judged against: whose it is, the owner's kinds, what was asked, and the registry's reader of kinds.
 * @typedef {Object} AnswerContext
 * @property {string} owner
 * @property {string[]} ownKinds
 * @property {unknown} [kinds] the kinds asked; not a list when none were
 * @property {unknown} node
 * @property {unknown} at
 * @property {unknown} scope
 * @property {(kind: string) => (KindEntry | null)} kindOf
 */
/**
 * One way an answer breaks the contract: the check it fails, and why.
 * @typedef {Object} Failure
 * @property {string} check
 * @property {string} why
 */

const ID = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)+$/;

/** @param {unknown} v */
const isThenable = (v) => v !== null && (typeof v === 'object' || typeof v === 'function')
  && typeof /** @type {{then?: unknown}} the member a thenable is known by */ (v).then === 'function';

/** R6 (civil-time R30): an undetermined `why` is a `{key, vars}`, its key a word the list fills with those vars, or
 *  a localize id (any dotted id, not held by the list), with vars an object. Never throws.
 *  @param {unknown} why */
function reasonFills(why) {
  const r = membersOf(why);
  const key = r && textOf(r.key);
  const vars = r && key && ID.test(key) ? membersOf(r.vars) : null;
  if (!key || !vars) return false;
  if (!hasWord(key)) return true;
  try { word(key, vars); return true; } catch { return false; }
}

/**
 * Whether an answer is a refusal `{refused, why}`.
 * @param {unknown} a
 * @returns {boolean}
 */
export const isRefusal = (a) => !!textOf(membersOf(a)?.refused);

/**
 * The failures of one answer of an owner's `neighbours`, each `{check, why}`; empty when it conforms.
 * @param {unknown} answer
 * @param {AnswerContext} ctx
 * @returns {Failure[]}
 */
export function answerFailures(answer, ctx) {
  /** @type {Failure[]} */
  const out = [];
  /** @param {string} check @param {string} why */
  const fail = (check, why) => { out.push({ check, why }); };
  if (isThenable(answer)) return [{ check: 'answer', why: 'neighbours must answer synchronously' }];
  const a = membersOf(answer);
  const items = a ? entriesOf(a.items) : null;
  if (!a || !items) return [{ check: 'answer', why: 'an answer is {items, next?, truncated?, hub?, unread?}' }];
  // R20: what the owner holds for the node as a table and did not read, each {what, why}; optional.
  if (a.unread !== undefined) {
    const u = entriesOf(a.unread);
    if (!u || u.some((e) => { const m = membersOf(e); return !m || !textOf(m.what) || !textOf(m.why); })) {
      fail('unread', localize('connection-grammar.reads.unread_shape', 'unread is a list of entries, each with a non-empty what and a non-empty why'));
    }
  }
  if (items.length > BOUNDS.fanout) fail('fanout', localize('connection-grammar.reads.a_page_holds_at_most', 'a page holds at most {fanout} items; this one holds {length}', { fanout: String(BOUNDS.fanout), length: String(items.length) }));
  const asked = entriesOf(ctx.kinds);
  if (a.hub !== undefined) {
    // R6, R10: a hub is a node whose set of one kind exceeds that kind's bound. The answer names no kind, so its set
    // must exceed the least bound of the owner's kinds that were asked.
    const h = membersOf(a.hub);
    const mine = ctx.ownKinds.filter((k) => !asked || asked.includes(k));
    const pool = mine.length ? mine : ctx.ownKinds;
    const bound = pool.length ? Math.min(...pool.map((k) => hubBoundOf(k))) : BOUNDS.hub;
    const size = h && typeof h.set_size === 'number' && Number.isInteger(h.set_size) ? h.set_size : null;
    if (!h || size === null || !textOf(h.why)) fail('hub', 'a hub is answered {set_size, why}');
    else if (size <= bound) fail('hub', localize('connection-grammar.reads.a_hubs_set_of_one', 'a hub\'s set of one kind exceeds that kind\'s bound, here at least {bound}; {set_size} does not', { bound: String(bound), set_size: String(size) }));
    if (items.length) fail('hub', localize('connection-grammar.reads.hub_with_items', 'a hub is answered with no items, never a partial set shown as whole'));
  }
  /** @type {Set<unknown>} */
  const seen = new Set();
  for (const item of items) {
    const it = membersOf(item);
    /** @type {string} */
    const name = (it && textOf(it.id)) ?? word('connection-grammar.item_without');
    const errors = connectionErrors(item, ctx.kindOf);
    for (const e of errors) {
      const check = e.field === 'label' ? 'label' : e.field === 'id' && /derivedId/.test(e.why) ? 'derived_id' : 'shape';
      fail(check, `${name}: ${e.why}`);
    }
    if (!it) continue;
    if (seen.has(it.id)) fail('paging', localize('connection-grammar.reads.name_is_answered_twice_on', '{name} is answered twice on one page', { name: String(name) }));
    seen.add(it.id);
    const kind = it.kind;
    if (it.owner !== ctx.owner || !(typeof kind === 'string' && ctx.ownKinds.includes(kind))) fail('kinds', localize('connection-grammar.reads.name_is_not_of_owner', '{name} is not of {owner}\'s own kinds', { name: String(name), owner: String(ctx.owner) }));
    else if (asked && !asked.includes(kind)) fail('kinds', localize('connection-grammar.reads.name_is_of_kind_kind', '{name} is of kind {kind}, which was not asked', { name: String(name), kind: String(kind) }));
    if (it.from !== ctx.node && it.to !== ctx.node) fail('node', localize('connection-grammar.reads.name_does_not_have_the', '{name} does not have the node at either end', { name: String(name) }));
    if (errors.some((e) => e.field === 'valid')) continue;
    let v;
    try { v = validAt({ valid: it.valid, basis: it.basis }, ctx.at); } catch (e) { v = { undetermined: true, why: String(e instanceof Error ? e.message : e) }; }
    const marked = membersOf(it.undetermined);
    if (v === 'out') fail('at', localize('connection-grammar.reads.name_is_out_at_the', '{name} is out at the date asked, so it is not returned', { name: String(name) }));
    else if (v === 'in') { if (it.undetermined !== undefined) fail('at', localize('connection-grammar.reads.name_is_in_at_the', '{name} is in at the date asked, yet marked undetermined', { name: String(name) })); }
    else if (!marked) fail('at', localize('connection-grammar.reads.name_is_undetermined_at_the', '{name} is undetermined at the date asked and is not marked undetermined: {why}', { name: String(name), why: reasonText(v.why) }));
    else if (!reasonFills(marked.why)) fail('at', localize('connection-grammar.reads.reason_not_filled', '{name} is marked undetermined, but its reason is not a key with the vars the word list fills, nor a localize id', { name: String(name) }));
    if (typeof kind === 'string' && ctx.kindOf(kind)?.class === 'hunch' && (ctx.scope === null || ctx.scope === undefined || it.scope !== ctx.scope)) {
      fail('scope', localize('connection-grammar.reads.name_is_a_hunch_returned', '{name} is a hunch returned outside the working inquiry that holds it', { name: String(name) }));
    }
  }
  return out;
}
