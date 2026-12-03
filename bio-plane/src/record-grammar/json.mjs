// @ts-check
/* record-grammar: canonical JSON (R12). Moved from the check catalogue at T18. */

/** Any object's members, read by name: what each string key holds, unknown until read.
 *  @typedef {{[key: string]: unknown}} Members */

/* What `JSON.stringify` leaves out of an object and writes as `null` in an array. */
/** @param {unknown} x @returns {boolean} */
const unstorable = (x) => x === undefined || typeof x === 'function' || typeof x === 'symbol';

/* The two shapes canonicalJson walks into, told apart as before: a list (`Array.isArray`), then any other object. */
/** @typedef {ReadonlyArray<unknown>} List a list whose items are unknown until read */
/** @param {unknown} x @returns {x is List} */
const isList = (x) => Array.isArray(x);
/** @param {unknown} x @returns {x is Members} */
const isObject = (x) => x !== null && typeof x === 'object';

/** Canonicalize a parsed JSON value: recursively sorted keys, compact output. A member JSON cannot hold (`undefined`,
 *  a function, a symbol) is omitted from an object and is `null` in an array, as `JSON.stringify` has it, so the
 *  answer is always JSON (R12). No stored digest was taken over the old `"k":undefined` spelling (T18's job record).
 *  A top-level `undefined`, function or symbol answers `undefined`, as `JSON.stringify` does; every value JSON can
 *  hold answers its text.
 *  @param {unknown} v
 *  @returns {string|undefined} */
export function canonicalJson(v) {
  if (isList(v)) return '[' + v.map((x) => (unstorable(x) ? 'null' : canonicalJson(x))).join(',') + ']';
  if (isObject(v)) {
    return '{' + Object.keys(v).filter((k) => !unstorable(v[k])).sort()
      .map(k => JSON.stringify(k) + ':' + canonicalJson(v[k])).join(',') + '}';
  }
  return JSON.stringify(v);
}
