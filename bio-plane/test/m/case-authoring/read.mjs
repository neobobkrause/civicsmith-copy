/* The guards case-authoring's tests read its own answers through: what `publishCase`, `publishPreflight` and the ops
 * hand back is this module's own channel (ARCH's decision on unknown values a module reads from its own channel, case 6),
 * so a test shapes it with these guards, never with another module's kind. Each tells apart exactly what the plain
 * `x && typeof x === "object"` and `Array.isArray(x)` reads always did. */

/** Any value's members, read by name: what each key holds, unknown until read. @typedef {{readonly [key: string]: unknown}} Members */
/** A list whose items are unknown until read. @typedef {ReadonlyArray<unknown>} List */

/** `x && typeof x === "object" && !Array.isArray(x)`: an object that is not a list. @param {unknown} x @returns {x is Members} */
export const isRecord = (x) => !!x && typeof x === "object" && !Array.isArray(x);
/** `Array.isArray(x)`. @param {unknown} x @returns {x is List} */
export const isList = (x) => Array.isArray(x);
/** The value's members when it is an object that is not a list, else an empty set of members: what `x?.k` reads, for any
 *  `k`, on a value that may be no object. @param {unknown} x @returns {Members} */
export const membersOf = (x) => (isRecord(x) ? x : {});
/** The value's items when it is a list, else none. @param {unknown} x @returns {List} */
export const itemsOf = (x) => (isList(x) ? x : []);
