// @ts-check
/* connection-grammar: how this module reads a value its caller hands it to judge against its own shapes (R1, R6, R9,
   R12–R15, R19). The judges take any value and never throw on one (R1, R18), so each reads a member only through
   these, and a value of no stated kind is given a shape here alone. */

/** @typedef {{readonly [member: string]: unknown}} Members a value read member by member */

/**
 * The members of a plain object, or null for anything else (null, a list, a string, a function).
 * @param {unknown} v
 * @returns {Members | null}
 */
export function membersOf(v) {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return null;
  return /** @type {Members} reads a plain object's members */ (v);
}

/**
 * A list's entries, or null for anything that is not a list.
 * @param {unknown} v
 * @returns {readonly unknown[] | null}
 */
export function entriesOf(v) {
  return Array.isArray(v) ? v : null;
}

/**
 * A string with something in it besides spaces, or null for anything else.
 * @param {unknown} v
 * @returns {string | null}
 */
export function textOf(v) {
  return typeof v === 'string' && v.trim() !== '' ? v : null;
}
