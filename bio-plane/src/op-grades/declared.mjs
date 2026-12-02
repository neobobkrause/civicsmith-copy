/* op-grades — R49, R50 (T51 fix round; K4165, K4168): THE OP DECLARATION, TAKEN FROM ITS OWNER.
 *
 * `registerDeclaredOps(owners)` takes each module's `DECLARED_OPS` (a frozen object from an op's name to its row), as an object
 * from a module id to its rows or a list of `[module id, rows]` pairs, and adds,
 * for every op that has no hand row, the grade the row states to the very tables `./index.mjs` publishes, so `affordances`
 * (R12, R19, R20) and `phoneOf` read it as they read a hand row. An op that has a hand row must agree with its owner's row
 * in weight and description, or the registration is refused naming the op; the hand rows stay until each owner next declares
 * its own (K4168), so a row that agrees changes nothing. A registration is refused whole, and refused when any table was
 * already read: the tables `./index.mjs` exports are guarded (`guard`), and the first read through one closes registration.
 *
 * This file is built by `./index.mjs`, which hands it the raw tables; it imports only `setup-words` (R44), so it closes no
 * cycle (R19, R20). The row's other fields (`classes`, `machineClasses`, `fields`) are `op-declarations`'. */
import { hasWord, word } from "../setup-words/index.mjs";

/** @typedef {Record<string, string>} RungTable an op's name to its rung, or to its reason, or to its machine code */
/**
 * @typedef {Object} Absence
 * @property {string} ground one of `RUNG_ABSENCE_GROUNDS`
 * @property {string} is the op's one-line description
 */
/** @typedef {Record<string, Absence>} AbsenceTable an op's name to its ground and description */
/**
 * @typedef {Object} DeclaredRow
 * @property {boolean} mutating whether the op writes
 * @property {string} weight a rung of the ladder, a ground, or `read`
 * @property {string} description a `setup-words` key, or the sentence itself
 * @property {string} [refusal] the code that refuses the absent reason; only with the rung `reasoned`
 */
/** @typedef {Readonly<Record<string, DeclaredRow>>} DeclaredRows one module's `DECLARED_OPS`: an op's name to its row */
/** @typedef {Readonly<Record<string, DeclaredRows>> | Array<[string, DeclaredRows]>} DeclaredOwners a module id to its rows, or a list of pairs */
/**
 * @typedef {Object} Registration
 * @property {string[]} registered the ops added to the tables
 * @property {string[]} agreed the ops that already had a hand row
 */
/**
 * @typedef {Object} GradingTables the raw tables `./index.mjs` hands in, written by a registration
 * @property {readonly string[]} ladder
 * @property {object} grounds `RUNG_ABSENCE_GROUNDS`, whose own keys are the grounds
 * @property {RungTable} rungs
 * @property {AbsenceTable} absent
 * @property {RungTable} nonActs
 * @property {RungTable} machine
 * @property {string[]} refusals
 */
/** @typedef {Error & {code: string, op: string}} DeclaredOpError */
/** @typedef {(owners: DeclaredOwners) => Registration} RegisterDeclaredOps */
/** @typedef {"rung" | "read" | "ground"} RowKind */

/** @type {DeclaredRows} */
const NO_ROWS = {};
/** @type {Readonly<Record<string, DeclaredRows>>} */
const NO_OWNERS = {};

const KEY = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)+$/;
const CODE = /^[A-Z][A-Z0-9_]+$/;

/* the detail is a token for the developer reading the refusal, never a sentence a member reads */
/**
 * @param {string} code
 * @param {string} op
 * @param {string} detail
 * @returns {DeclaredOpError}
 */
const fail = (code, op, detail) => Object.assign(new Error(`${code}: ${op}${detail ? ` ${detail}` : ""}`), { code, op });

/**
 * @param {GradingTables} tables
 * @returns {{guard: <T extends object>(table: T) => T, register: RegisterDeclaredOps}}
 * @throws {Error} from `register`: `DECLARED_OP_BAD_WEIGHT`, `DECLARED_OP_BAD_DESCRIPTION`, `DECLARED_OP_BAD_REFUSAL`,
 *   `DECLARED_OP_DUPLICATE`, `DECLARED_OP_DISAGREES`, `DECLARED_OPS_LATE`, each with `code` and `op`
 */
export function createDeclaredOps({ ladder, grounds, rungs, absent, nonActs, machine, refusals }) {
  let read = false;
  let registered = false;

  /** The table, read through a proxy that closes registration at its first read (R50 (c)); writes pass through. */
  /**
   * @template {object} T
   * @param {T} table
   * @returns {T}
   */
  const guard = (table) => new Proxy(table, {
    get(target, key, receiver) { read = true; return Reflect.get(target, key, receiver); },
    has(target, key) { read = true; return Reflect.has(target, key); },
    ownKeys(target) { read = true; return Reflect.ownKeys(target); },
    getOwnPropertyDescriptor(target, key) { read = true; return Reflect.getOwnPropertyDescriptor(target, key); },
  });

  /**
   * @param {object} table
   * @param {string} op
   * @returns {boolean}
   */
  const has = (table, op) => Object.hasOwn(table, op);

  /* R49: the row's weight, as a kind, or the code that refuses it. */
  /**
   * @param {string} op
   * @param {DeclaredRow} r
   * @returns {RowKind}
   */
  const kindOf = (op, r) => {
    if (typeof r.mutating !== "boolean") throw fail("DECLARED_OP_BAD_WEIGHT", op, "mutating=missing");
    const w = r.weight;
    /* R54: an irreversible row is taken only where a hand row holds the op in RUNGS; the agreement check below then
       accepts it when that hand row is irreversible too, and refuses it (DECLARED_OP_DISAGREES) otherwise */
    if (w === "irreversible") {
      if (!has(rungs, op) || !r.mutating) throw fail("DECLARED_OP_BAD_WEIGHT", op, "weight=irreversible");
      return "rung";
    }
    if (w === "read") {
      if (r.mutating) throw fail("DECLARED_OP_BAD_WEIGHT", op, "read-but-writes");
      return "read";
    }
    if (typeof w === "string" && ladder.includes(w)) {
      if (!r.mutating) throw fail("DECLARED_OP_BAD_WEIGHT", op, "rung-on-read");
      return "rung";
    }
    if (typeof w === "string" && Object.hasOwn(grounds, w)) {
      if (!r.mutating) throw fail("DECLARED_OP_BAD_WEIGHT", op, "ground-on-read");
      return "ground";
    }
    throw fail("DECLARED_OP_BAD_WEIGHT", op, `weight=${typeof w === "string" ? w : typeof w}`);
  };

  /* R49: the row's description as the sentence the tables hold. */
  /**
   * @param {string} op
   * @param {DeclaredRow} r
   * @returns {string}
   */
  const sentenceOf = (op, r) => {
    const d = r.description;
    if (typeof d !== "string" || d === "") throw fail("DECLARED_OP_BAD_DESCRIPTION", op, "description=missing");
    let sentence = d;
    if (KEY.test(d)) {
      if (!hasWord(d)) throw fail("DECLARED_OP_BAD_DESCRIPTION", op, `word-lacks=${d}`);
      sentence = word(d);
    }
    return sentence;
  };

  /* R50 (b): the weight a hand row states, or null where it states none. */
  /**
   * @param {string} op
   * @returns {string | null | undefined}
   */
  const handWeight = (op) => {
    if (has(rungs, op)) return rungs[op];
    if (has(absent, op)) return absent[op]?.ground;
    if (has(nonActs, op)) return "read";
    return null;
  };
  /**
   * @param {string} op
   * @returns {string | null | undefined}
   */
  const handDescription = (op) => (has(nonActs, op) ? nonActs[op] : has(absent, op) ? absent[op]?.is : null);

  /** @type {RegisterDeclaredOps} */
  function register(owners) {
    const pairs = Array.isArray(owners) ? owners : Object.entries(owners ?? NO_OWNERS);
    const entries = pairs.flatMap(([owner, rows]) => Object.entries(rows ?? NO_ROWS).map(
      /** @returns {[string, string, DeclaredRow]} */ ([op, r]) => [owner, op, r]));
    if (read || registered) throw fail("DECLARED_OPS_LATE", entries[0]?.[1] ?? "(no op)", "late");

    /** @type {Map<string, string>} */
    const seen = new Map([]);
    for (const [owner, op] of entries) {
      if (seen.has(op)) throw fail("DECLARED_OP_DUPLICATE", op, `declared-by=${seen.get(op)},${owner}`);
      seen.set(op, owner);
    }

    /** @type {Array<{op: string, kind: RowKind, weight: string, sentence: string, refusal: string | undefined}>} */
    const plan = [];
    /** @type {string[]} */
    const agreed = [];
    for (const [, op, r] of entries) {
      if (r === null || typeof r !== "object") throw fail("DECLARED_OP_BAD_WEIGHT", op, "row=missing");
      const kind = kindOf(op, r);
      const sentence = sentenceOf(op, r);
      if (r.refusal !== undefined && (r.weight !== "reasoned" || typeof r.refusal !== "string" || !CODE.test(r.refusal))) {
        throw fail("DECLARED_OP_BAD_REFUSAL", op, "refusal");
      }
      const handHolds = has(rungs, op) || has(absent, op) || has(nonActs, op) || has(machine, op);
      if (!handHolds) {
        if (sentence.startsWith("capture-directed:")) throw fail("DECLARED_OP_BAD_DESCRIPTION", op, "capture-prefix");
        plan.push({ op, kind, weight: r.weight, sentence, refusal: r.refusal });
        continue;
      }
      const hw = handWeight(op);
      if (hw !== null && hw !== r.weight) throw fail("DECLARED_OP_DISAGREES", op, `weight hand=${hw} owner=${r.weight}`);
      const hd = handDescription(op);
      if (hd !== null && hd !== sentence) throw fail("DECLARED_OP_DISAGREES", op, "description");
      agreed.push(op);
    }

    for (const { op, kind, weight, sentence, refusal } of plan) {
      if (kind === "rung") rungs[op] = weight;
      else if (kind === "ground") absent[op] = { ground: weight, is: sentence };
      nonActs[op] = sentence;
      if (refusal !== undefined && !refusals.includes(refusal)) refusals.push(refusal);
    }
    registered = true;
    return { registered: plan.map((p) => p.op), agreed };
  }

  return { guard, register };
}
