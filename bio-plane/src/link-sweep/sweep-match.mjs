/* link-sweep — a sweep's terms (requirements: `build/requirements/link-sweep.md`, R1, R2; K1036). Pure: no record, no
 * clock, no network. Moved from `monitoring` (its R53, R54) with N506 (K1159), unchanged but for the ids.
 *
 * A term is a literal, or a regular expression written between slashes; both match without regard to case. A regular
 * expression is never handed to JavaScript's backtracking `RegExp`: banning backreferences and lookaround does not make
 * a backtracking engine linear, because `(a|a)*` and `(a+)+` still blow up (the Suggestion's reason). It is parsed here
 * and compiled to a Thompson NFA, which is simulated over the text one character at a time with the set of live
 * states, so its time is the text's length times the program's size, and the program's size is bounded at compile
 * time (`TERM_PROGRAM_MAX`). What it refuses (a backreference, a lookahead, a lookbehind, a construct it does not read,
 * a program past the bound) it names, for C-18.5's `SWEEP_TERM_REFUSED`. */

import { normalizeAddress } from "../subresources.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** A list of prefixes as a caller hands it, each member not yet read. @typedef {readonly unknown[]} Prefixes */
/** @param {unknown} v @returns {v is Prefixes} */
const isList = (v) => Array.isArray(v);

/** R1: whether `address` is in scope of `sources`: its normalised form (`subresources.normalizeAddress`) equals a
 *  prefix's, or continues one at a `/`. The one rule C-18.5, a run, a redirect and R12's check read.
 *  @param {unknown} address a locator; one that is not a string, or does not normalise, is in no scope
 *  @param {unknown} sources the prefixes; not a list is none, and an entry that is not a nonempty string, or does not
 *  normalise, holds nothing
 *  @returns {boolean} */
export function inScope(address, sources) {
  if (typeof address !== "string" || !isList(sources)) return false;
  /** @type {string} */
  let a;
  try { a = normalizeAddress(address); } catch { return false; }
  return sources.some((p) => {
    if (typeof p !== "string" || !p) return false;
    /** @type {string} */
    let n;
    try { n = normalizeAddress(p); } catch { return false; }
    return a === n || (a.startsWith(n) && (n.endsWith("/") || a[n.length] === "/"));
  });
}

/** R2: the longest term.
 *  @type {number}
 *  @bound 200 */
export const TERM_MAX = 200;
/** R2: the most characters of a link's text or decoded address a term reads.
 *  @type {number}
 *  @bound 2048 */
export const MATCH_TEXT_MAX = 2048;
/** R2: the most states a compiled term may hold (a counted repetition is expanded).
 *  @type {number} */
export const TERM_PROGRAM_MAX = 4000;
/** R2: the largest count of a counted repetition.
 *  @type {number} */
export const TERM_REPEAT_MAX = 100;

/** @param {string} c @returns {string} */
const fold = (c) => { const l = c.toLowerCase(); return l.length === 1 ? l : c; };
/** @param {string} c @returns {string} */
const unfold = (c) => { const u = c.toUpperCase(); return u.length === 1 ? u : c; };
/** @param {string | undefined} c @returns {boolean} */
const isWord = (c) => c !== undefined && /^[A-Za-z0-9_]$/.test(c);
/** A test of one character. @typedef {(c: string) => boolean} CharTest */
/** The class escapes a term reads, by their lower-case letter. @type {Map<string, CharTest>} */
const CLASS = new Map([["d", (c) => c >= "0" && c <= "9"], ["w", isWord], ["s", (c) => /^\s$/u.test(c)]]);
/** The control escapes a term reads, by their letter. @type {Map<string, string>} */
const CONTROL = new Map([["n", "\n"], ["r", "\r"], ["t", "\t"], ["f", "\f"], ["v", "\v"], ["0", "\0"]]);

class Refused extends Error {
  /** @param {string} construct what was refused @param {string} detail why */
  constructor(construct, detail) {
    super(detail);
    /** @type {string} */
    this.construct = construct;
  }
}

/* The parser: alternation of sequences of quantified atoms. Nodes: {t: "char", test}, {t: "assert", k}, {t: "seq", xs},
   {t: "alt", xs}, {t: "rep", x, min, max}. */
/** @typedef {{t: "char", test: CharTest}} CharNode */
/** @typedef {{t: "assert", k: string}} AssertNode */
/** @typedef {{t: "seq", xs: TermNode[]}} SeqNode */
/** @typedef {{t: "alt", xs: [TermNode, ...TermNode[]]}} AltNode */
/** @typedef {{t: "rep", x: TermNode, min: number, max: number}} RepNode */
/** A parsed term. @typedef {CharNode | AssertNode | SeqNode | AltNode | RepNode} TermNode */
/** What an escape reads as: a class's test, a word-boundary assertion, or one character.
 *  @typedef {CharTest | {assert: string} | string} Escaped */

/** @param {string} src @returns {TermNode} */
function parse(src) {
  const cs = Array.from(src);
  let i = 0;
  /** @returns {string | undefined} */
  const peek = () => cs[i];
  /** @returns {string | undefined} */
  const eat = () => cs[i++];
  /** @param {boolean} inClass @returns {Escaped} */
  const escape = (inClass) => {
    const c = eat();
    if (c === undefined) throw new Refused(localize("link-sweep.sweep-match.a_trailing_backslash", "a trailing backslash"), localize("link-sweep.sweep-match.the_expression_ends_with_a", "the expression ends with a backslash"));
    if (/[1-9]/.test(c) || c === "k") throw new Refused(localize("link-sweep.sweep-match.a_backreference", "a backreference"), localize("link-sweep.sweep-match.escape_refers_back_to_a", "\\{c} refers back to a group, and a backreference cannot be matched in linear time", { c }));
    const low = c.toLowerCase();
    const f = CLASS.get(low);
    if (f) return c === low ? f : (x) => !f(x);
    if (!inClass && (c === "b" || c === "B")) return { assert: c };
    const ctl = CONTROL.get(c);
    if (ctl !== undefined) return ctl;
    if (c === "x" || c === "u") {
      const n = c === "x" ? 2 : 4, h = cs.slice(i, i + n).join("");
      if (!new RegExp(`^[0-9a-fA-F]{${n}}$`).test(h)) throw new Refused(localize("link-sweep.sweep-match.escape_without_hex_digits", "\\{c} without {n} hex digits", { c, n }), localize("link-sweep.sweep-match.escape_needs_hex_digits", "\\{c} needs {n} hex digits", { c, n }));
      i += n;
      return String.fromCharCode(parseInt(h, 16));
    }
    if (/[A-Za-z]/.test(c)) throw new Refused(localize("link-sweep.sweep-match.the_escape", "the escape \\{c}", { c }), localize("link-sweep.sweep-match.escape_a_term_reads", "\\{c} is not an escape a term reads", { c }));
    return c;
  };
  /** @returns {CharNode} */
  const klass = () => {
    const neg = peek() === "^" && !!eat();
    /** @type {Array<Escaped | [string, string]>} */
    const items = [];
    let first = true;
    for (;;) {
      let c = eat();
      if (c === undefined) throw new Refused(localize("link-sweep.sweep-match.an_unclosed_class", "an unclosed class"), localize("link-sweep.sweep-match.a_has_no_closing", "a [ has no closing ]"));
      if (c === "]" && !first) break;
      first = false;
      let lo = c === "\\" ? escape(true) : c;
      if (typeof lo === "string" && peek() === "-" && cs[i + 1] !== undefined && cs[i + 1] !== "]") {
        eat();
        c = eat();
        const hi = c === "\\" ? escape(true) : c;
        if (typeof hi !== "string" || hi < lo) throw new Refused(localize("link-sweep.sweep-match.a_reversed_or_open", "a reversed or open range"), localize("link-sweep.sweep-match.a_range_in_a_class", "a range in a class runs backwards or ends in a class"));
        items.push([lo, hi]);
        continue;
      }
      items.push(lo);
    }
    /** @param {string} c @returns {boolean} */
    const hit = (c) => items.some((x) => (typeof x === "function" ? x(c) : Array.isArray(x) ? c >= x[0] && c <= x[1] : c === x));
    return { t: "char", test: (c) => (hit(c) || hit(unfold(c)) || hit(fold(c))) !== neg };
  };
  /** @param {string} c the atom's first character, eaten by the caller @returns {TermNode} */
  const atom = (c) => {
    if (c === "(") {
      if (peek() === "?") {
        eat();
        const k = eat();
        if (k === "=" || k === "!") throw new Refused(localize("link-sweep.sweep-match.a_lookahead", "a lookahead"), localize("link-sweep.sweep-match.k_looks_ahead_which_a", "(?{k} looks ahead, which a term may not", { k: String(k) }));
        if (k === "<" && (peek() === "=" || peek() === "!")) throw new Refused(localize("link-sweep.sweep-match.a_lookbehind", "a lookbehind"), localize("link-sweep.sweep-match.k_looks_behind_which", "(?<{k} looks behind, which a term may not", { k: String(peek()) }));
        if (k === "<") { while (peek() !== undefined && peek() !== ">") eat(); if (eat() !== ">") throw new Refused(localize("link-sweep.sweep-match.an_unclosed_group_name", "an unclosed group name"), localize("link-sweep.sweep-match.a_named_group_s", "a named group's name has no closing >")); }
        else if (k !== ":") throw new Refused(localize("link-sweep.sweep-match.the_group_k", "the group (?{k}", { k: String(k ?? "") }), localize("link-sweep.sweep-match.v1_is_not_a_group", "(?{v1} is not a group a term reads", { v1: String(k ?? "") }));
      }
      const x = alt();
      if (eat() !== ")") throw new Refused(localize("link-sweep.sweep-match.an_unclosed_group", "an unclosed group"), localize("link-sweep.sweep-match.a_paren_has_no_closing", "a ( has no closing )"));
      return x;
    }
    if (c === "[") return klass();
    if (c === ".") return { t: "char", test: (x) => x !== "\n" && x !== "\r" };
    if (c === "^" || c === "$") return { t: "assert", k: c };
    if (c === "\\") {
      const e = escape(false);
      if (typeof e === "object") return { t: "assert", k: e.assert };
      return typeof e === "function" ? { t: "char", test: e } : lit(e);
    }
    if ("*+?{".includes(c)) throw new Refused(localize("link-sweep.sweep-match.a_quantifier_with_nothing", "a quantifier with nothing to repeat"), localize("link-sweep.sweep-match.c_repeats_nothing", "{c} repeats nothing", { c }));
    if (c === ")") throw new Refused(localize("link-sweep.sweep-match.an_unopened_group", "an unopened group"), localize("link-sweep.sweep-match.a_closes_no_group", "a ) closes no group"));
    return lit(c);
  };
  /** @param {string} ch @returns {CharNode} */
  const lit = (ch) => { const f = fold(ch); return { t: "char", test: (x) => fold(x) === f }; };
  /** @param {TermNode} x @returns {TermNode} */
  const quant = (x) => {
    /** @type {number} */
    let min;
    /** @type {number} */
    let max;
    const c = peek();
    if (c === "*") { min = 0; max = Infinity; }
    else if (c === "+") { min = 1; max = Infinity; }
    else if (c === "?") { min = 0; max = 1; }
    else if (c === "{") {
      const m = /^\{(\d+)(,(\d*))?\}/.exec(cs.slice(i, i + 12).join(""));
      if (!m) return x;   // a brace that opens no count is a literal, as JavaScript reads it
      min = Number(m[1]); max = m[2] ? (m[3] === "" ? Infinity : Number(m[3])) : min;
      if (min > TERM_REPEAT_MAX || (max !== Infinity && max > TERM_REPEAT_MAX) || max < min)
        throw new Refused(localize("link-sweep.sweep-match.a_count_past_the_bound", "a count past the bound"), localize("link-sweep.sweep-match.a_count_is_at_most", "a count is at most {TERM_REPEAT_MAX} and never runs backwards", { TERM_REPEAT_MAX: String(TERM_REPEAT_MAX) }));
      i += m[0].length - 1;
    } else return x;
    eat();
    if (peek() === "?") eat();   // a lazy quantifier matches the same texts
    if (x.t === "assert") throw new Refused(localize("link-sweep.sweep-match.a_repeated_assertion", "a repeated assertion"), localize("link-sweep.sweep-match.an_anchor_or_word", "an anchor or word boundary cannot be repeated"));
    return quant({ t: "rep", x, min, max });
  };
  /** @returns {SeqNode} */
  const seq = () => {
    /** @type {TermNode[]} */
    const xs = [];
    for (let c = peek(); c !== undefined && c !== "|" && c !== ")"; c = peek()) { eat(); xs.push(quant(atom(c))); }
    return { t: "seq", xs };
  };
  /** @returns {TermNode} */
  const alt = () => {
    const first = seq();
    /** @type {[TermNode, ...TermNode[]]} */
    const xs = [first];
    while (peek() === "|") { eat(); xs.push(seq()); }
    return xs.length === 1 ? first : { t: "alt", xs };
  };
  const tree = alt();
  if (i < cs.length) throw new Refused(localize("link-sweep.sweep-match.an_unopened_group", "an unopened group"), localize("link-sweep.sweep-match.a_closes_no_group", "a ) closes no group"));
  return tree;
}

/* Thompson's construction into a flat program: {op: "char", test, next} | {op: "split", a, b} | {op: "assert", k, next}
   | {op: "match"}. `emit` answers [entry, holes], where holes patch, each, a state's dangling exit later. */
/** @typedef {{op: "char", test: CharTest, next: number}} CharState */
/** @typedef {{op: "split", a: number, b: number}} SplitState */
/** @typedef {{op: "assert", k: string, next: number}} AssertState */
/** @typedef {{op: "match"}} MatchState */
/** A state of a compiled term. @typedef {CharState | SplitState | AssertState | MatchState} TermState */
/** A dangling exit, set to the state it leads to. @typedef {(to: number) => void} Hole */
/** A compiled piece: its entry, and its dangling exits. @typedef {[number, Hole[]]} Piece */
/** A compiled term. @typedef {{prog: TermState[], start: number}} TermProgram */

/** @param {TermNode} tree @returns {TermProgram} */
function compile(tree) {
  /** @type {TermState[]} */
  const prog = [];
  /** @param {TermState} s @returns {number} */
  const add = (s) => { if (prog.length >= TERM_PROGRAM_MAX) throw new Refused(localize("link-sweep.sweep-match.an_expression_past_the_bound", "an expression past the bound"), localize("link-sweep.sweep-match.the_term_compiles_to_more", "the term compiles to more than {TERM_PROGRAM_MAX} states", { TERM_PROGRAM_MAX: String(TERM_PROGRAM_MAX) })); prog.push(s); return prog.length - 1; };
  /** @param {Hole[]} holes @param {number} to */
  const patch = (holes, to) => { for (const set of holes) set(to); };
  /** @returns {Piece} an empty piece: one split whose two exits both dangle */
  const empty = () => {
    /** @type {SplitState} */
    const st = { op: "split", a: -1, b: -1 };
    const s = add(st);
    return [s, [(to) => { st.a = to; }, (to) => { st.b = to; }]];
  };
  /** @param {TermNode} n @returns {Piece} */
  const emit = (n) => {
    if (n.t === "char") {
      /** @type {CharState} */
      const st = { op: "char", test: n.test, next: -1 };
      const s = add(st);
      return [s, [(to) => { st.next = to; }]];
    }
    if (n.t === "assert") {
      /** @type {AssertState} */
      const st = { op: "assert", k: n.k, next: -1 };
      const s = add(st);
      return [s, [(to) => { st.next = to; }]];
    }
    if (n.t === "seq") {
      const [x0, ...rest] = n.xs;
      if (x0 === undefined) return empty();
      let [entry, holes] = emit(x0);
      for (const x of rest) { const [e, h] = emit(x); patch(holes, e); holes = h; }
      return [entry, holes];
    }
    if (n.t === "alt") {
      const [x0, ...rest] = n.xs;
      let [entry, holes] = emit(x0);
      for (const x of rest) {
        const [e, h] = emit(x);
        entry = add({ op: "split", a: entry, b: e });
        holes = [...holes, ...h];
      }
      return [entry, holes];
    }
    /* rep: `min` copies, then either `max - min` optional copies or one starred copy. */
    /** @type {Piece[]} */
    const parts = [];
    for (let k = 0; k < n.min; k++) parts.push(emit(n.x));
    if (n.max === Infinity) {
      const [e, h] = emit(n.x);
      /** @type {SplitState} */
      const st = { op: "split", a: e, b: -1 };
      const s = add(st);
      patch(h, s);
      parts.push([s, [(to) => { st.b = to; }]]);
    } else for (let k = n.min; k < n.max; k++) {
      const [e, h] = emit(n.x);
      /** @type {SplitState} */
      const st = { op: "split", a: e, b: -1 };
      const s = add(st);
      parts.push([s, [...h, (to) => { st.b = to; }]]);
    }
    const [p0, ...more] = parts;
    if (p0 === undefined) return empty();
    let [entry, holes] = p0;
    for (const [e, h] of more) { patch(holes, e); holes = h; }
    return [entry, holes];
  };
  const [start, holes] = emit(tree);
  patch(holes, add({ op: "match" }));
  return { prog, start };
}

/* The simulation: every live state advances on each character together, so no state is visited twice at one position
   and the work is at most the text's length times the program's size. An unanchored search adds the start at every
   position. */
/** @param {TermProgram} program @param {string[]} chars @returns {boolean} */
function run({ prog, start }, chars) {
  const mark = new Int32Array(prog.length).fill(-1);
  let gen = 0;
  /** @param {CharState[]} list @param {number} s @param {number} pos @returns {boolean} */
  const closure = (list, s, pos) => {
    const stack = [s];
    for (let x = stack.pop(); x !== undefined; x = stack.pop()) {
      const st = prog[x];
      if (st === undefined || mark[x] === gen) continue;
      mark[x] = gen;
      if (st.op === "split") { stack.push(st.b, st.a); continue; }
      if (st.op === "assert") {
        const before = chars[pos - 1], after = chars[pos];
        const ok = st.k === "^" ? pos === 0 : st.k === "$" ? pos === chars.length
          : (isWord(before) !== isWord(after)) === (st.k === "b");
        if (ok) stack.push(st.next);
        continue;
      }
      if (st.op === "match") return true;
      list.push(st);
    }
    return false;
  };
  /** @type {CharState[]} */
  let live = [];
  for (let pos = 0; ; pos++) {
    gen++;
    /** @type {CharState[]} */
    const next = [];
    for (const st of live) if (closure(next, st.next, pos)) return true;
    if (closure(next, start, pos)) return true;
    const c = chars[pos];
    if (c === undefined) return false;
    live = next.filter((st) => st.test(c));
  }
}

/** R2: a term compiled: either `{ok: true, kind, test(text)}`, `test` reading at most MATCH_TEXT_MAX characters of
 *  `text` (a text that is not a string is empty), or `{ok: false, construct, detail}` naming what was refused.
 *  @typedef {{ok: true, kind: "literal" | "regex", test: (text: unknown) => boolean}
 *          | {ok: false, construct: string, detail: string}} CompiledTerm */

/** R2: compile one term. A literal is a case-insensitive substring; a term written `/…/` is a regular expression.
 *  Answers `{ok: true, kind, test(text)}`, `test` reading at most MATCH_TEXT_MAX characters, or `{ok: false,
 *  construct, detail}` naming what was refused. Never throws.
 *  @param {unknown} term
 *  @returns {CompiledTerm}
 *  @bound term: a single line of 1 to TERM_MAX (200) characters, else refused; test reads at most MATCH_TEXT_MAX
 *  (2,048) characters of a text, the rest unread */
export function compileTerm(term) {
  if (typeof term !== "string" || !term.length || term.length > TERM_MAX || /[\r\n]/.test(term))
    return { ok: false, construct: word("link-sweep.construct.term"), detail: localize("link-sweep.sweep-match.a_term_is_a_single", "a term is a single line of 1 to {TERM_MAX} characters", { TERM_MAX: String(TERM_MAX) }) };
  const regex = term.length >= 2 && term.startsWith("/") && term.endsWith("/");
  if (!regex) {
    const needle = Array.from(term, fold).join("");
    return { ok: true, kind: "literal", test: (text) => Array.from(cut(text), fold).join("").includes(needle) };
  }
  try {
    const m = compile(parse(term.slice(1, -1)));
    return { ok: true, kind: "regex", test: (text) => run(m, Array.from(cut(text))) };
  } catch (e) {
    if (e instanceof Refused) return { ok: false, construct: e.construct, detail: e.message };
    const message = (typeof e === "object" || typeof e === "function") && e !== null && "message" in e ? e.message : undefined;
    return { ok: false, construct: word("link-sweep.construct.expression_compile"), detail: String(e && message || e).slice(0, 160) };
  }
}

/** R2: at most MATCH_TEXT_MAX characters of `text` (code points), the rest unread.
 *  @param {unknown} text not a string is empty
 *  @returns {string}
 *  @bound at most MATCH_TEXT_MAX (2,048) characters */
export function cut(text) {
  const s = typeof text === "string" ? text : "";
  if (s.length <= MATCH_TEXT_MAX) return s;
  return Array.from(s).slice(0, MATCH_TEXT_MAX).join("");
}

/** R2: whether `text` is longer than a term reads (the run counts the links it cut).
 *  @type {(text: unknown) => boolean} */
export const isCut = (text) => typeof text === "string" && text.length > MATCH_TEXT_MAX && Array.from(text).length > MATCH_TEXT_MAX;
