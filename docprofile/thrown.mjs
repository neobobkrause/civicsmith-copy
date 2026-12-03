/* What a thrown value says, as this module has always written it (R5, R13, R19, R35): a thrown object's `message` when it
 * carries a non-empty one, else the thrown value itself as text. */

/**
 * @param {unknown} e what was thrown
 * @returns {string}
 */
export function thrownText(e) {
  if (e instanceof Error) return String(e.message || e);
  const message = e !== null && (typeof e === "object" || typeof e === "function") && "message" in e ? e.message : undefined;
  return String(message || e);
}
