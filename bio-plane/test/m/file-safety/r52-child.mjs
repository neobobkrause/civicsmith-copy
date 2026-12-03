/* file-safety R52 (fix round 7 G84; K4753): the child that loads the module with the passes over `WORD_ROWS` counted. It wraps
   the array methods and the iterator before `file-safety` is imported, counts each call whose `this` is `WORD_ROWS` (the table is
   frozen, so identity is the test), then prints the count as JSON. Run by `r52-one-pass.test.mjs` in its own process, so no
   other test's loads are counted. */
import { WORD_ROWS, hasWord } from "../../../src/setup-words/index.mjs";

/* setup-words builds its key table once, on its first lookup, by one pass of its own; that is paid whatever file-safety does, so
   the first lookup is made before the count starts and the count is of file-safety's load alone. */
hasWord("weight.reversible.name");
let passes = 0;
/** A method as these wrappers call it: any `this`, any arguments. @typedef {(this: unknown, ...args: unknown[]) => unknown} Method */
/** Whether a value is a function, which a method call may make with any `this` and arguments. @param {unknown} f @returns {f is Method} */
const isMethod = (f) => typeof f === "function";
/** @param {string} name @param {Method} original @returns {Method} */
const counted = (name, original) => /** @this {unknown} @param {...unknown} args */ function (...args) {
  if (this === WORD_ROWS) passes += 1;
  return original.apply(this, args);
};
/* Array.prototype, read as the object it is */
const ARRAY_PROTOTYPE = Reflect.getPrototypeOf([]);
if (!ARRAY_PROTOTYPE) throw new TypeError("an array has no prototype");
/** `Array.prototype[key] = counted(name, Array.prototype[key])`, the key read and written by its own name.
 *  @param {string | symbol} key @param {string} name */
const wrap = (key, name) => {
  /** @type {{value?: unknown}} */
  const own = Object.getOwnPropertyDescriptor(ARRAY_PROTOTYPE, key) ?? {};
  const original = own.value;
  if (!isMethod(original)) throw new TypeError(`Array.prototype has no method ${name}`);
  Reflect.set(ARRAY_PROTOTYPE, key, counted(name, original));
};
for (const name of ["some", "filter", "map", "find", "findIndex", "forEach", "every", "reduce", "includes", "indexOf", "entries", "keys", "values"]) {
  wrap(name, name);
}
wrap(Symbol.iterator, "Symbol.iterator");

await import("../../../src/file-safety/index.mjs");
process.stdout.write(JSON.stringify({ passes }));
