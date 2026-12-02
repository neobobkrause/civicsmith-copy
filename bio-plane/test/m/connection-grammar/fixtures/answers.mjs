/* Reads of connection-grammar's answers in its own tests. Many answers are a choice of kinds (a value or a refusal);
   these read what one carries, so a test asserts on it by name. */

/**
 * The refusal an answer carries, `{refused, why}`, or undefined when it carries none (R18).
 * @template T
 * @param {T} a
 * @returns {{refused: string, why: string} | undefined}
 */
export function refusalOf(a) {
  if (typeof a !== "object" || a === null || !("refused" in a) || !("why" in a)) return undefined;
  const { refused, why } = a;
  return typeof refused === "string" && typeof why === "string" ? { refused, why } : undefined;
}

/**
 * The code of the refusal an answer carries, or undefined (R18).
 * @template T
 * @param {T} a
 * @returns {string | undefined}
 */
export const refusedOf = (a) => refusalOf(a)?.refused;

/**
 * Whether an answer says `ok: true`, `ok: false`, or carries no `ok` at all (undefined) (R1, R2).
 * @template T
 * @param {T} a
 * @returns {boolean | undefined}
 */
export function okOf(a) {
  if (typeof a !== "object" || a === null || !("ok" in a)) return undefined;
  const { ok } = a;
  return typeof ok === "boolean" ? ok : undefined;
}

/**
 * Whether an undetermined item's reason is `{key, vars}`, its key a non-empty string and its vars an object
 * (R6, R18; civil-time R30).
 * @template T
 * @param {T} why
 * @returns {boolean}
 */
export function isReason(why) {
  if (typeof why !== "object" || why === null || !("key" in why) || !("vars" in why)) return false;
  const { key, vars } = why;
  return typeof key === "string" && key.length > 0 && typeof vars === "object";
}
