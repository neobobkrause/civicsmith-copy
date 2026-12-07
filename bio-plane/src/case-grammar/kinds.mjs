/* case-grammar — the module's shared kinds and guards (requirements: `build/requirements/case-grammar.md` R1). The case
 * document's front matter, rows and blocks are this module's own format: its requirements make it their reader, so a
 * value handed in (`fm`, a block's rows, a document's text) is read as `unknown` and given a shape only by the guards
 * here, the module's own channel (ARCH: "Formats a module reads by its own requirements"; "Unknown values a module reads
 * from its own channel", case 4). Each guard is the test the module's files already wrote, held once: none changes what
 * any of them answers. `./index.mjs` does not re-export this file. Pure; nothing here throws. */

/**
 * A value read back from its canonical JSON (`unexact`, `./facts.mjs`), as `JSON.parse` builds it.
 * @typedef {null | boolean | number | string | JsonList | JsonMap} JsonValue
 */
/** A JSON list. @typedef {JsonValue[]} JsonList */
/** A JSON object. @typedef {{[key: string]: JsonValue}} JsonMap */
/** A row of a block, or any object handed in, read member by member, each member unknown until it is checked.
 *  @typedef {{[key: string]: unknown}} Row */
/** A list handed in, its members not yet read. @typedef {readonly unknown[]} List */

/** A list: `Array.isArray`.
 *  @param {unknown} v
 *  @returns {v is List} */
export const isList = (v) => Array.isArray(v);

/** A plain object: not null, of type `"object"`, not a list (the module's `isObj` and `plain`).
 *  @param {unknown} v
 *  @returns {v is Row} */
export const isRow = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Any object, a list included (the module's `v && typeof v === "object"`): a list is read member by member as a row
 *  whose named members are all absent.
 *  @param {unknown} v
 *  @returns {v is Row} */
export const isObject = (v) => v !== null && typeof v === "object";

/** The plain objects of a list, in order; none when `xs` is not a list (the module's `objects`).
 *  @param {unknown} xs
 *  @returns {Row[]} */
export const objects = (xs) => (isList(xs) ? xs.filter(isRow) : []);

/** The objects of a list, lists among them, in order; none when `xs` is not a list (the module's
 *  `xs.filter((x) => x && typeof x === "object")`).
 *  @param {unknown} xs
 *  @returns {Row[]} */
export const objectsOrLists = (xs) => (isList(xs) ? xs.filter(isObject) : []);

/** A non-empty string, else null (the module's `str`).
 *  @param {unknown} v
 *  @returns {string | null} */
export const textOrNull = (v) => (typeof v === "string" && v ? v : null);
