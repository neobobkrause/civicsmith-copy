/* What a caught error says, read only after `instanceof Error` (the coding standard, S4): the sentence a fetch of a member set on
   it (`fleetWhy`, members.mjs), its message, or any other thrown value as text. */
/**
 * @param {unknown} e what a call threw
 * @returns {string} an `Error`'s message; any other thrown value as text
 */
export const messageOf = (e) => (e instanceof Error ? e.message : String(e));
/**
 * @param {unknown} e what a step of a member threw
 * @returns {string | null} the sentence `fetchVerified` set on it; null when it set none
 */
export const fleetWhyOf = (e) => (e instanceof Error && "fleetWhy" in e && typeof e.fleetWhy === "string" && e.fleetWhy ? e.fleetWhy : null);
/**
 * @param {unknown} e what a step of a member threw
 * @returns {string} in words: its `fleetWhy`, else its message, else the thrown value as text
 */
export const whyOf = (e) => fleetWhyOf(e) ?? (e instanceof Error && e.message ? e.message : String(e));
