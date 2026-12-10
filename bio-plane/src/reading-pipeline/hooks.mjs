/* reading-pipeline R25–R27 (T33-23; B1a.4; K1468, D177): the opt-in after-read hook. A later module registers, once,
   at start, a hook for the capture classes it opted into (`onRead`); the module that commits a reading calls
   `afterRead` once the reading's transaction has committed, and each matching hook runs then, one at a time, in the
   modules' total order (`membership.MODULE_ORDER`, its R83). The registry is held in memory, one per storage as every
   listener slot is (K31's pattern; `extractionOf` keys its instances the same way), so this module still owns no
   table and one storage's hooks never run for another's reading. Nothing here is reached from `read` (R27): a reading
   is the same whatever is registered, and a hook's writes are its own module's, in its own transaction, after the
   commit. Moving a hook into the promote transaction waits on M-V4's measured cost (plan T33-T4). */
import { listenerRefusal, MODULE_ORDER } from "../membership/index.mjs";
/** @import { ListenerRefused } from "../member-roster/index.mjs" */

/* The kinds this module states (S4). What a caller hands `onRead`, `wants`, `afterRead` and `readHooksOf` is taken as
   `unknown` and checked here (R2: this module's own channel, the arguments of its own items); membership's
   `listenerRefusal` answers each refusal. */

/**
 * What `afterRead` hands each hook (R26): the capture's digest and class as the committing module named them, and the
 * hook's own copy of the reading.
 * @typedef {object} ReadFacts
 * @property {unknown} captureSha
 * @property {unknown} captureClass
 * @property {unknown} reading
 */
/** @typedef {(facts: ReadFacts) => unknown} ReadHook a registered hook: what it returns or resolves to is not read */
/**
 * One registered hook: its module, function and classes, its place in `MODULE_ORDER` (Infinity outside it) and its
 * place among the registrations.
 * @typedef {object} HookEntry
 * @property {string} module
 * @property {ReadHook} fn
 * @property {string[]} classes
 * @property {number} rank
 * @property {number} seq
 */
/**
 * What `onRead` answers for a registration it records (R25).
 * @typedef {object} ReadRegistered
 * @property {true} ok
 * @property {string} module
 * @property {string[]} captureClasses a copy of the classes registered
 */
/**
 * What `onRead` reads of its third argument (R25).
 * @typedef {object} ReadOptions
 * @property {unknown} [captureClasses] the capture classes: a non-empty list of non-empty strings, anything else malformed
 */
/**
 * What `afterRead` reads (R26). A member left out reads as absent: no commit, so nothing runs.
 * @typedef {object} AfterReadArgs
 * @property {unknown} [captureSha] handed to each hook as it is
 * @property {unknown} [captureClass] a hook runs only when its classes hold this (a string)
 * @property {unknown} [reading] each hook is handed its own copy
 * @property {unknown} [committed] only `true` runs the hooks
 */
/**
 * A hook that threw or rejected (R26): its module, and the error's message (or the value thrown), at most 200 characters.
 * @typedef {object} HookFailure
 * @property {string} module
 * @property {string} error
 */
/**
 * What `afterRead` answers (R26): the modules whose hook returned or resolved, in the order run, and, once committed,
 * each hook that failed.
 * @typedef {object} AfterReadAnswer
 * @property {string[]} ran
 * @property {HookFailure[]} [failed] absent when nothing was committed
 */

/** @typedef {readonly unknown[]} List a caller's list read entry by entry */
/** @typedef {readonly string[]} ClassList capture classes: a non-empty list of non-empty strings */

/** A list, read entry by entry (`Array.isArray`). @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);
/** A non-empty list of non-empty strings. @param {unknown} v @returns {v is ClassList} */
const isClassList = (v) => isList(v) && v.length > 0 && v.every((c) => typeof c === "string" && c.length > 0);

const errorText = (e) => {
  try { return String(e && e.message ? e.message : e).slice(0, 200); } catch { return "the hook failed"; }
};

/* Each hook is handed its own copy of the reading, so no hook changes what a later hook, or the caller, holds. */
/** @param {unknown} reading @returns {unknown} */
const copyOf = (reading) => {
  try { return structuredClone(reading); } catch { return reading; }
};

export class ReadHooks {
  /** @type {HookEntry[]} */
  #hooks = [];

  /** R25: registers, once per module, at start, `fn` for the capture classes `captureClasses` names (a non-empty list
   *  of non-empty strings). Every refusal is membership's `listenerRefusal` (its R81): a malformed registration, an
   *  empty or non-list `captureClasses` among them, `LISTENER_MALFORMED`; a second by the same module
   *  `LISTENER_DECLARED` naming it. A refused registration records nothing.
   *  @param {unknown} module the registering module's name
   *  @param {unknown} fn the hook, called as a `ReadHook`
   *  @param {ReadOptions} [options] absent has no classes, so the registration is malformed
   *  @returns {ListenerRefused | ReadRegistered} */
  onRead(module, fn, { captureClasses } = {}) {
    const refused = listenerRefusal(this.#hooks, module, isClassList(captureClasses) ? fn : null, { slot: "onRead" });
    if (refused) return refused;
    /* `listenerRefusal` answers null only for a non-empty string `module` and a function `fn` (membership's R81), and
       `fn` reached it only with a class list: the arguments of this module's own item, checked (R2). */
    const named = /** @type {string} checked by `listenerRefusal` */ (module);
    const hook = /** @type {ReadHook} checked by `listenerRefusal` */ (fn);
    const classes = /** @type {ClassList} checked by `isClassList` */ (captureClasses);
    const i = MODULE_ORDER.indexOf(named);
    this.#hooks.push({ module: named, fn: hook, classes: [...classes], rank: i === -1 ? Infinity : i, seq: this.#hooks.length });
    this.#hooks.sort((a, b) => (a.rank - b.rank) || (a.seq - b.seq));
    return { ok: true, module: named, captureClasses: [...classes] };
  }

  /** R43: true exactly when some registered hook's classes include `captureClass`; false for null, a non-string or a
   *  class no hook holds. It runs nothing and changes nothing.
   *  @param {unknown} captureClass
   *  @returns {boolean} */
  wants(captureClass) {
    return typeof captureClass === "string" && this.#hooks.some((h) => h.classes.includes(captureClass));
  }

  /** R26: called by the module that commits a reading, once its transaction has committed (`committed: true`; any
   *  other value runs nothing and answers `{ran: []}`). Each hook whose classes hold `captureClass` is called, one at
   *  a time, in `MODULE_ORDER`, with `{captureSha, captureClass, reading}`; a hook for another class is not. Answers
   *  `{ran, failed}`: `ran` the modules whose hook returned or resolved, `failed` each `{module, error}` whose hook threw
   *  or rejected, which never undoes the reading, stops a later hook, or leaves `afterRead`. Never rejects.
   *  @param {AfterReadArgs} [args] absent is no commit
   *  @returns {Promise<AfterReadAnswer>} */
  async afterRead({ captureSha, captureClass, reading, committed } = {}) {
    if (committed !== true) return { ran: [] };
    /** @type {string[]} */
    const ran = [];
    /** @type {HookFailure[]} */
    const failed = [];
    for (const h of [...this.#hooks]) {
      /* Every class held is a string, so a class that is no string is held by none. */
      if (!(typeof captureClass === "string" && h.classes.includes(captureClass))) continue;
      try {
        await h.fn({ captureSha, captureClass, reading: copyOf(reading) });
        ran.push(h.module);
      } catch (e) {
        failed.push({ module: h.module, error: errorText(e) });
      }
    }
    return { ran, failed };
  }
}

/** @type {WeakMap<object, ReadHooks>} each storage's registry */
const instances = new WeakMap();

/** The registry of a storage: one `ReadHooks` per `ctx.storage` (or `ctx` itself), as `extractionOf` keys its
 *  instances. A registering module calls `readHooksOf(ctx).onRead(…)` at its start; the committing module calls
 *  `readHooksOf(ctx).afterRead(…)` after its commit. A ctx that is no object has no registry to share and gets a
 *  fresh, empty one.
 *  @param {unknown} ctx a context whose `storage` keys the registry, or the storage itself
 *  @returns {ReadHooks} */
export function readHooksOf(ctx) {
  const key = ctx && typeof ctx === "object" && "storage" in ctx && ctx.storage && typeof ctx.storage === "object" ? ctx.storage : ctx;
  if (!key || (typeof key !== "object" && typeof key !== "function")) return new ReadHooks();
  let h = instances.get(key);
  if (!h) { h = new ReadHooks(); instances.set(key, h); }
  return h;
}
