// @ts-check
/* connection-grammar: the owner registry (R2–R5, B §(b) option (ii)). Every owner of a kind of relationship, at any
   layer, registers its kinds with the members' words and its `neighbours` read, so `explore` walks one registry. The
   registry is in memory and holds no relationship (R16); its `neighbours` passes one read to one owner and judges the
   answer, and walks nothing. */
import { CLASSES, connectionErrors } from './shape.mjs';
import { answerFailures, isRefusal } from './reads.mjs';
import { localize } from '../setup-words/index.mjs';
import { membersOf, entriesOf, textOf, readOf } from './decode.mjs';

/** @import { KindEntry, Refusal } from './shape.mjs' */
/** @import { KindDecl, NeighboursRead, NeighboursCall, NeighboursAnswer, Nonconforming, Checked, Registry } from './index.mjs' */

/** Words no kind may carry: none offers a measure of how connected a node is, or suspicion (R3, R17; K1486). */
export const FORBIDDEN_WORDS = Object.freeze(['knows', 'network', 'conflict', 'suspicious', 'most connected', 'centrality', 'score']);

/** @param {string} refused @param {string} why @returns {Refusal} */
const refuse = (refused, why) => ({ refused, why });

/**
 * A fresh registry: registering in one never changes another (R5).
 * @returns {Readonly<Registry>}
 */
export function createRegistry() {
  const byOwner = new Map(/** @type {[string, {owner: string, kinds: Readonly<KindDecl>[], neighbours: NeighboursRead}][]} */ ([]));
  const byKind = new Map(/** @type {[string, KindEntry][]} */ ([]));

  /** @param {unknown} kind @returns {KindEntry | null} */
  const kindOf = (kind) => {
    const e = typeof kind === 'string' ? byKind.get(kind) : undefined;
    return e ? { owner: e.owner, word: e.word, class: e.class } : null;
  };

  /**
   * Registers an owner once, or refuses with nothing registered (R2, R3). It judges whatever it is handed: an
   * `OwnerRegistration` is what it registers.
   * @param {unknown} arg
   * @returns {{ok: true, owner: string} | Refusal}
   */
  function registerOwner(arg) {
    const a = arg !== null && typeof arg === 'object' ? membersOf(arg) ?? {} : undefined;
    const owner = textOf(a?.owner), kinds = entriesOf(a?.kinds), neighbours = readOf(a?.neighbours);
    if (!owner) return refuse('OWNER_MISSING', 'an owner is named by a non-empty string');
    if (byOwner.has(owner)) return refuse('OWNER_DUPLICATE', `${owner} is already registered`);
    if (!neighbours) return refuse('NEIGHBOURS_MISSING', `${owner} registers no neighbours read`);
    if (!kinds || kinds.length === 0) return refuse('KINDS_MISSING', `${owner} registers no kind`);
    /** @type {Set<string>} */
    const mine = new Set();
    /** @type {KindDecl[]} */
    const declared = [];
    for (const raw of kinds) {
      const k = raw !== null && typeof raw === 'object' ? membersOf(raw) ?? {} : null;
      const kind = k && textOf(k.kind);
      if (!k || !kind) return refuse('KIND_MISSING', `a kind of ${owner} is not named`);
      const held = byKind.get(kind);
      if (held) return refuse('KIND_TAKEN', `kind ${kind} is held by ${held.owner}`);
      if (mine.has(kind)) return refuse('KIND_TAKEN', `kind ${kind} is listed twice by ${owner}`);
      mine.add(kind);
      const cls = typeof k.class === 'string' && CLASSES.includes(k.class) ? k.class : null;
      if (!cls) return refuse('CLASS_UNKNOWN', `kind ${kind}'s class ${String(k.class).slice(0, 40)} is not one of ${CLASSES.join(', ')}`);
      const word = textOf(k.word);
      if (!word) return refuse('WORD_MISSING', `kind ${kind} has no members' word`);
      const lower = word.toLowerCase();
      const bad = FORBIDDEN_WORDS.find((w) => lower.includes(w));
      if (bad) return refuse('WORD_FORBIDDEN', `kind ${kind}'s word "${word}" says "${bad}", which no kind's word may say`);
      declared.push({ kind, word, class: cls });
    }
    const entry = { owner, kinds: declared.map((k) => Object.freeze({ kind: k.kind, word: k.word, class: k.class })), neighbours };
    byOwner.set(owner, entry);
    for (const k of entry.kinds) byKind.set(k.kind, { owner, word: k.word, class: k.class });
    return { ok: true, owner };
  }

  /**
   * Every registered owner and its kinds, in registration order (R4).
   * @returns {{owner: string, kinds: KindDecl[]}[]}
   */
  const owners = () => [...byOwner.values()].map((e) => ({ owner: e.owner, kinds: e.kinds.map((k) => ({ kind: k.kind, word: k.word, class: k.class })) }));

  /**
   * Checks one connection against the shape and this registry (R1). Never throws.
   * @param {unknown} c
   * @returns {Checked}
   */
  function checkConnection(c) {
    /** @type {{field: string, why: string}[]} */
    let errors;
    try { errors = connectionErrors(c, kindOf); } catch (e) { errors = [{ field: 'connection', why: `unreadable: ${String(e instanceof Error ? e.message : e)}` }]; }
    return errors.length ? { ok: false, errors } : { ok: true };
  }

  /**
   * One owner's read, its arguments passed unchanged, its answer judged at the interface (R6–R8). A missing viewer
   * is refused before any owner is called; an answer that breaks the contract is refused whole, never trimmed.
   * @param {NeighboursCall} arg
   * @returns {NeighboursAnswer | Refusal | Nonconforming}
   */
  function neighbours(arg) {
    const a = arg !== null && typeof arg === 'object' ? arg : undefined;
    if (a === undefined || a.viewer === undefined || a.viewer === null || a.viewer === '') {
      return refuse('VIEWER_MISSING', localize('connection-grammar.registry.viewer_missing', 'a read names the member reading; an absent viewer is neither an administrator nor the public'));
    }
    const e = byOwner.get(a.owner);
    if (!e) return refuse('OWNER_UNKNOWN', `${String(a.owner).slice(0, 60)} is not a registered owner`);
    const { owner: _o, ...args } = a;
    /** @type {unknown} */
    let answer;
    try { answer = e.neighbours(args); } catch (err) {
      return refuse('OWNER_FAILED', `${e.owner}'s read threw: ${String(err instanceof Error ? err.message : err).slice(0, 200)}`);
    }
    if (isRefusal(answer)) return /** @type {Refusal} the owner's own refusal, handed on unchanged */ (answer);
    const failures = answerFailures(answer, { owner: e.owner, ownKinds: e.kinds.map((k) => k.kind), kinds: a.kinds,
      node: a.node, at: a.at, scope: a.scope, kindOf });
    const [first] = failures;
    if (first) {
      return { refused: 'OWNER_NONCONFORMING', why: localize('connection-grammar.registry.owner_s_answer_breaks_the', '{owner}\'s answer breaks the neighbours contract: {check}: {why}', { owner: String(e.owner), check: String(first.check), why: String(first.why) }), failures };
    }
    return /** @type {NeighboursAnswer} an answer that keeps the contract, judged above (R19) */ (answer);
  }

  return Object.freeze({ registerOwner, owners, kindOf, checkConnection, neighbours });
}
