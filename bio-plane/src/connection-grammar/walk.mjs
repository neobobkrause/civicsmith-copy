// @ts-check
/* connection-grammar: what a path means, as pure reads over a list of connections from start to end (R12–R14).
   The weakest hop governs; nothing averages, scores or ranks how connected anything is (K1442, K1471; R17). No walker
   lives here: `explore` walks and builds on these (R16). */
import { compare } from '../civil-time/index.mjs';
import { BASIS_GRADES } from '../record-grammar/index.mjs';
import { DECLARED_LABEL, HUNCH_LABEL, LOWEST_GRADE } from './shape.mjs';
import { word } from '../setup-words/index.mjs';
import { membersOf, entriesOf, membersListOf } from './decode.mjs';

/** @import { Refusal } from './shape.mjs' */
/** @import { When } from '../civil-time/kinds.mjs' */
/** @import { ChainGrade, UngradedChain, Hop, Path } from './index.mjs' */

/** @param {unknown} g */
const rank = (g) => (typeof g === 'string' ? BASIS_GRADES.indexOf(g) : -1);
/** @param {string | undefined} a @param {string | undefined} b */
const weaker = (a, b) => (rank(a) >= rank(b) ? a : b);
/** @param {unknown} g @returns {string | undefined} */
const letter = (g) => (typeof g === 'string' ? g : undefined);

/**
 * The hops of a path that is a non-empty list of connections, the same list read member by member; else null.
 * @param {unknown} path
 * @returns {readonly Hop[] | null}
 */
function hopsIn(path) {
  const hops = membersListOf(path);
  return hops && hops.length > 0 ? hops : null;
}

/**
 * The hops of one of `orderPaths`' paths: the path itself when it is a list, else its `hops` when it is
 * `{hops, quantities}`; null when they are not a non-empty list of connections.
 * @param {unknown} p
 */
const hopsOf = (p) => hopsIn(entriesOf(p) ?? entriesOf(membersOf(p)?.hops));

/**
 * The grade of a chain: the weakest assertion grade and the weakest end grade over its hops (R12).
 * @param {unknown} path
 * @returns {ChainGrade | UngradedChain | Refusal}
 */
export function chainGrade(path) {
  const hops = hopsIn(path);
  if (!hops) return { refused: 'PATH_EMPTY', why: word('connection-grammar.why.path_non_empty') };
  let assertion = BASIS_GRADES[0], end = BASIS_GRADES[0];
  for (const hop of hops) {
    if (hop.label === HUNCH_LABEL) {
      return { assertion: null, end: null, why: word('connection-grammar.why.hop_hunch_carries', { id: String(hop.id) }) };
    }
    if (hop.label === DECLARED_LABEL) { assertion = end = LOWEST_GRADE; continue; }
    const g = membersOf(hop.grade);
    const ends = g && rank(g.assertion) >= 0 ? entriesOf(g.ends) : null;
    if (!g || !ends || ends.length !== 2 || ends.some((x) => rank(x) < 0)) {
      return { refused: 'GRADE_INVALID', why: word('connection-grammar.why.hop_carries_grade', { id: String(hop.id), basis_grades: String(BASIS_GRADES.join(' ')) }) };
    }
    assertion = weaker(assertion, letter(g.assertion));
    end = weaker(end, weaker(letter(ends[0]), letter(ends[1])));
  }
  return { assertion, end };
}

/**
 * `lead` when any hop is declared or a hunch, naming those hops by their ids; otherwise `evidenced` (R13). A lead is
 * never a basis for a finding (K1467, K1487).
 * @param {unknown} path
 * @returns {{label: 'lead', hops: unknown[], basis_for_finding: false} | {label: 'evidenced'} | Refusal}
 */
export function chainLabel(path) {
  const all = hopsIn(path);
  if (!all) return { refused: 'PATH_EMPTY', why: word('connection-grammar.why.path_non_empty') };
  const hops = all.filter((h) => h.label === DECLARED_LABEL || h.label === HUNCH_LABEL).map((h) => h.id);
  return hops.length ? { label: 'lead', hops, basis_for_finding: false } : { label: 'evidenced' };
}

/**
 * Where a hop's validity starts: its `valid.from` as a civil-time value, an event bound's resolved `at`, or null when
 * it states none.
 * @param {Hop} hop
 * @returns {unknown}
 */
function fromOf(hop) {
  const v = membersOf(hop.valid);
  if (!v) return null;
  let b = v.from;
  const event = membersOf(b);
  if (event) b = event.at === undefined ? null : event.at;
  if (b === null || b === undefined) return null;
  return typeof b === 'string' ? { value: b, precision: v.precision, zone: v.zone } : b;
}

/**
 * A validity's start as `civil-time` compares it: an instant string, or a `{value, precision, zone}` of strings built
 * from the hop's own parts. Anything else is refused as `compare` refuses it, with a TypeError (R14).
 * @param {unknown} x
 * @returns {When}
 * @throws {TypeError} when `x` is neither
 */
function whenOf(x) {
  if (typeof x === 'string') return x;
  const m = membersOf(x);
  const value = m?.value, precision = m?.precision, zone = m?.zone;
  if (typeof value !== 'string' || typeof precision !== 'string' || typeof zone !== 'string') {
    throw new TypeError("a date-time is an object {value, precision, zone} or an instant string");
  }
  return { value, precision, zone };
}

/** @param {unknown} a @param {unknown} b */
const same = (a, b) => {
  const x = membersOf(a), y = membersOf(b);
  return x?.value === y?.value && x?.precision === y?.precision && x?.zone === y?.zone;
};

/** The earliest `valid.from` over a path, or null when its hops do not settle one (R14). @param {readonly Hop[]} hops */
function earliestFrom(hops) {
  const froms = hops.map(fromOf);
  if (froms.some((f) => f === null)) return null;
  return froms.find((f) => froms.every((o) => o === f || same(f, o) || compare(whenOf(f), whenOf(o)) === 'before')) ?? null;
}

/** @param {readonly Hop[]} hops */
const idKey = (hops) => hops.map((h) => String(h.id)).join('\u0000');
/** @param {string} a @param {string} b */
const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Orders paths by hop count, then the earliest `valid.from` (undetermined last), then the hops' ids; with `by`, by
 * that stated quantity first, descending. No other order or score is offered (R14, K1471).
 * @param {unknown} paths each a non-empty list of connections, or `{hops, quantities}`
 * @param {{by?: unknown}} [opts]
 * @returns {Path[] | Refusal} the same paths, in order
 */
export function orderPaths(paths, opts = {}) {
  const list = entriesOf(paths);
  /** @type {Path[]} */
  const given = [];
  for (const p of list ?? []) {
    const path = membersListOf(p) ?? membersOf(p);
    if (path) given.push(path);
  }
  if (!list || list.some((p) => !hopsOf(p)) || given.length !== list.length) {
    return { refused: 'PATHS_INVALID', why: 'paths is a list, each a non-empty list of connections or {hops, quantities}' };
  }
  const by = opts?.by;
  if (by !== undefined && (typeof by !== 'string' || by === '')) return { refused: 'BY_INVALID', why: word('connection-grammar.why.names_quantity_carried') };
  const rows = given.map((p) => {
    const hops = hopsOf(p) ?? [];
    const q = by !== undefined && !Array.isArray(p) ? membersOf(membersOf(p)?.quantities)?.[by] : undefined;
    return { p, hops, ids: idKey(hops), q: typeof q === 'number' && Number.isFinite(q) ? q : null, start: earliestFrom(hops) };
  });
  rows.sort((a, b) => cmpStr(a.ids, b.ids));
  rows.sort((a, b) => {
    if (by !== undefined) {
      if (a.q !== null && b.q !== null && a.q !== b.q) return b.q - a.q;
      if ((a.q === null) !== (b.q === null)) return a.q === null ? 1 : -1;
    }
    if (a.hops.length !== b.hops.length) return a.hops.length - b.hops.length;
    if ((a.start === null) !== (b.start === null)) return a.start === null ? 1 : -1;
    if (a.start && b.start && !same(a.start, b.start)) {
      const c = compare(whenOf(a.start), whenOf(b.start));
      if (c === 'before') return -1;
      if (c === 'after') return 1;
    }
    return cmpStr(a.ids, b.ids);
  });
  return rows.map((r) => r.p);
}
