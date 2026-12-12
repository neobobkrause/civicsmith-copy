// @ts-check
/* explore: the timeline over a set (R13). It composes `events.timeline` over the set a caller passes with the payers
   and payees of the money facts concerning those events (`money`), each item cited, in `events`' order, the lanes
   "what they did" (`world`) and "what we did" (`ours`) kept apart exactly as `events` answers them. It reads no project or inquiry; the
   caller resolves the set (R-3 I-6). */
import { refuse, isObj, isRefusal, listOf, membersOf, viewerRefusal } from './answer.mjs';
import { word, localize } from '../setup-words/index.mjs';
/** @import { Ctx } from './answer.mjs' */
/** @import { Refusal, EventReads } from './index.mjs' */

/**
 * The money facts concerning one event, each cited (R13), or the money reader's refusal for it.
 * @typedef {{event: string, refused: unknown, why: unknown} | {event: string, facts: MoneyFact[], truncated?: true}} EventMoney
 */
/**
 * One money fact as R13 composes it: its payer and payee, kind and phase, and its citation, as `money` answers them.
 * @typedef {{fact_id: unknown, payer: unknown, payee: unknown, kind: unknown, phase: unknown, stage?: unknown, source: unknown, citation: unknown, grade: unknown}} MoneyFact
 */
/**
 * The timeline over a set (R13): `events`' answer whole, and the money facts concerning its events.
 * @typedef {{ok: true, set: readonly unknown[], timeline: unknown, money: EventMoney[], money_note?: string}} TimelineAnswer
 */

/** The refusal when the group's Civicsmith holds no events record (R13): read by the timeline and its tests alike. */
export const NO_EVENTS_RECORD = localize('explore.timeline.no_events_record', 'your team\'s Civicsmith has no events record connected, so no timeline can be read');

const EVENT_ID = /^EVT-/;

/** The event ids of the world's lane, in `events`' order (`events` R28, R29: `world.items`, then those placed nowhere). @param {unknown} lane @returns {string[]} */
function eventIdsOf(lane) {
  const items = isObj(lane) ? [...listOf(lane.items), ...listOf(lane.placed_nowhere)] : [];
  /** @type {string[]} */
  const ids = [];
  for (const it of items) {
    const id = isObj(it) ? it.event_id : null;
    if (typeof id === 'string' && EVENT_ID.test(id) && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

/**
 * timelineOver({set, from?, to?, viewer}).
 * @param {Ctx} ctx @param {unknown} arg
 * @returns {TimelineAnswer | Refusal | unknown} the events reader's own refusal is answered as it is
 */
export function timelineOver(ctx, arg) {
  const a = membersOf(arg);
  const v = viewerRefusal(a.viewer);
  if (v) return v;
  const set = listOf(a.set);
  if (!Array.isArray(a.set) || set.length === 0) return refuse('NO_SET', localize('explore.timeline.set_is_over', 'a timeline is over a set of record ids the caller names'));
  const events = typeof ctx.events === 'function' ? ctx.events() : ctx.events;
  const money = typeof ctx.money === 'function' ? ctx.money() : ctx.money;
  if (!events || typeof events.timeline !== 'function') return refuse('NOT_AVAILABLE', NO_EVENTS_RECORD);
  // `events.timeline` states no parameter types yet, so it is read as the reader R13 calls (waits on events).
  const reader = /** @type {EventReads} the reads R13 makes of events */ (events);
  const t = reader.timeline ? reader.timeline({ set, from: a.from ?? null, to: a.to ?? null, viewer: a.viewer }) : undefined;
  if (isRefusal(t) || (isObj(t) && t.ok === false)) return t;
  /** @type {EventMoney[]} */
  const out = [];
  const wired = !!money && typeof money.moneyOf === 'function';
  if (money && typeof money.moneyOf === 'function') {
    for (const event of eventIdsOf(membersOf(t).world)) {
      const got = money.moneyOf({ entity: event, viewer: a.viewer });
      const m = membersOf(got);
      if (isRefusal(got) || (isObj(got) && m.ok === false)) { out.push({ event, refused: m.refused ?? m.reason, why: m.why ?? m.detail }); continue; }
      const facts = [...listOf(m.facts), ...listOf(m.undetermined)];
      if (!facts.length) continue;
      out.push({ event, facts: facts.map(membersOf).map((f) => ({ fact_id: f.fact_id, payer: f.from, payee: f.to, kind: f.kind, phase: f.phase,
        ...(f.stage ? { stage: f.stage } : null), source: f.source, citation: f.citation, grade: f.grade })), ...(m.truncated ? { truncated: /** @type {true} */ (true) } : null) });
    }
  }
  return { ok: true, set, timeline: t, money: out, ...(wired ? {} : { money_note: word('explore.money_note') }) };
}
