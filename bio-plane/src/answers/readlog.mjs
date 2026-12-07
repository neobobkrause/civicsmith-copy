/* The read log (Suggestions 3; K1450, K1505 (14); J1 (4)): the reads the plane served under one grant, each with its op,
 * its arguments and what it answered (after R2's scrub), and the rule services' answers given under it (R7), each with
 * the `rule_id` a rule item cites. It is held in memory for the grant's life and never written to a table (R14). R4's
 * checks read it: which addresses it answered, the object each address was answered in, and its rule answers. */

/** A record read member by member, each member unknown until it is checked. @typedef {{[key: string]: unknown}} LogRecord */
/**
 * One read the log holds: its op, its arguments and what it answered, with when.
 * @typedef {{seq: number, op: string, args: unknown, answer: unknown, at: string | null}} LogEntry
 */
/**
 * A rule service's answer as the log holds it (R7), under the `rule_id` a rule item cites.
 * @typedef {{[key: string]: unknown, rule_id: string, service?: unknown}} HeldRule
 */
/**
 * What a read log is opened with: the grant, its member, when it opened and the grant's use (R30).
 * @typedef {{grant?: string | null, viewer?: string | null, at?: string | null, use?: string}} LogOpening
 */

/** @param {unknown} v @returns {v is LogRecord} */
const plain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** An empty map of the kinds stated. @template K, V @returns {Map<K, V>} */
const emptyMap = () => new Map(/** @type {[K, V][]} */ ([]));
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
const SEP = "\u0000";

/** Every string leaf of a value, in order. @param {unknown} v @param {string[]} [out] @returns {string[]} */
function stringsOf(v, out = []) {
  if (typeof v === "string") out.push(v);
  else if (isList(v)) for (const x of v) stringsOf(x, out);
  else if (plain(v)) for (const x of Object.values(v)) stringsOf(x, out);
  return out;
}

/** The text an object was answered with: its string leaves joined by a separator no quote holds, so a quote is a
 *  byte-exact substring of one field, never a seam between two. */
export const textOf = (/** @type {unknown} */ v) => stringsOf(v).join(SEP);

export class ReadLog {
  /** @param {LogOpening} [opening] */
  constructor({ grant = null, viewer = null, at = null, use = "ask" } = {}) {
    /** @type {string | null} */
    this.grant = grant;
    /** @type {string} */
    this.use = use;   /* R30: the grant's use (`ask`, `draft`, `standing`), whose kept-away projects its reads drop */
    /** @type {string | null} */
    this.viewer = viewer;
    /** @type {string | null} */
    this.opened = at;
    /** @type {LogEntry[]} */
    this.entries = [];
    /** @type {Map<string, HeldRule>} */
    const rules = emptyMap();
    /** @type {Map<string, LogRecord[]>} */
    const index = emptyMap();
    /** @type {Map<string, HeldRule>} */
    this.rules = rules;
    /** @type {Map<string, LogRecord[]>} */
    this.index = index;
    /** When the log ends, in milliseconds (the grant's life), or null while a caller holds it. @type {number | null} */
    this.expires = null;
  }

  /** @returns {boolean} */
  get empty() { return this.entries.length === 0 && this.rules.size === 0; }

  /** @param {unknown} node @returns {void} */
  #indexObject(node) {
    if (isList(node)) { for (const x of node) this.#indexObject(x); return; }
    if (!plain(node)) return;
    for (const v of Object.values(node)) {
      const vals = typeof v === "string" ? [v] : isList(v) ? v.filter((x) => typeof x === "string") : [];
      for (const s of vals) {
        if (!s.trim()) continue;
        let list = this.index.get(s);
        if (!list) { list = []; this.index.set(s, list); }
        if (!list.includes(node)) list.push(node);
      }
      if (plain(v) || isList(v)) this.#indexObject(v);
    }
  }

  /** A read served under the grant, recorded as answered.
   *  @param {string} op @param {unknown} args @param {unknown} answer @param {string | null} [at] @returns {LogEntry} */
  add(op, args, answer, at = null) {
    const entry = { seq: this.entries.length + 1, op, args: args ?? null, answer, at };
    this.entries.push(entry);
    this.#indexObject(answer);
    return entry;
  }

  /** R7: a rule service's answer, recorded under the next `rule_id`.
   *  @param {LogRecord} answer @param {string | null} [at] @returns {HeldRule} */
  addRule(answer, at = null) {
    const rule_id = `rule:${this.rules.size + 1}`;
    const held = { ...answer, rule_id };
    this.rules.set(rule_id, held);
    this.add("rule", { service: answer.service ?? null }, held, at);
    return held;
  }

  /** @param {unknown} id @returns {HeldRule | null} */
  rule(id) { return (typeof id === "string" && this.rules.get(id)) || null; }

  /** The objects the log answered `address` in (every object holding it as one of its own values).
   *  @param {unknown} address @returns {LogRecord[]} */
  objectsAt(address) { return typeof address === "string" ? this.index.get(address) || [] : []; }

  /** @param {unknown} address @returns {boolean} */
  answered(address) { return this.objectsAt(address).length > 0; }
}
