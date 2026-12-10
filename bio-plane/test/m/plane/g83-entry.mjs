/* plane R95 (fix round 7, G83), the platform check L: the plane's own Worker and `Store` booted on workerd by `g83-location.test.mjs` under Miniflare, with `env.STORE`
   handed to the plane's default export as a RECORDING proxy over the real binding: every `get()` the Worker makes is noted with its arguments (the id's name and the second
   argument, or none). `/__g83/calls` answers the record, `/__g83/reset` clears it; every other request is the plane's own door. The object (`Store`) is the plane's, and gets
   the real env. */
import plane from "../../../src/plane/index.mjs";
export { Store } from "../../../src/plane/store.mjs";
/** @import { WatchdogController } from "../../../src/plane/watchdog.mjs" */

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: the recorded bindings handed to
   the plane's `scheduled`, which states the watchdog's bindings (`WatchdogEnv`, store-place's `StoreEnv`) where this entry
   holds the Worker's bindings as workerd hands them, each member unknown; it waits on store-place's reader of its bindings. */
/** @param v */
const unstated = (v) => v;
/** The members of the Worker's bindings, of its record-object binding and of an id the Worker made, each read as the
 *  runtime hands it (this entry's own Worker's bindings, R2). @typedef {{readonly [key: string | symbol]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member of an answer by its path, read as `v.a.b` reads it: of undefined or null it throws a `TypeError`, as reading a
 *  member of either did (the plane's own answer, read back by its own tests, R2). @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (x === undefined || x === null) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = isThere(x) ? x[k] : undefined;   /* past the line above there is a value, so its member is read */
  }
  return x;
};
/** @param {unknown} v @returns {v is (...args: unknown[]) => unknown} */
const isCall = (v) => typeof v === "function";
/** One `get()` the Worker made of the recorded namespace: the id's name, the number of arguments and the second one.
 *  @typedef {{name: unknown, argc: number, options: unknown}} GetCall */

/** @type {GetCall[]} */
const calls = [];
/** The bindings, their record-object binding recording each `get()` (a value that is not an object throws the `TypeError`
 *  a proxy of it threw). @param {unknown} env @returns {Members} */
const recording = (env) => new Proxy(/** @type {Members} the Worker's own bindings (R2) */ (env), { get(target, key) {
  const v = target[key];
  if (key !== "STORE") return isCall(v) ? v.bind(target) : v;
  return new Proxy(/** @type {Members} the record-object binding of the Worker's own bindings (R2) */ (v), { get(ns, p) {
    const f = ns[p];
    if (p === "get") return (/** @type {unknown[]} */ ...a) => {
      calls.push({ name: a[0] && at(a[0], "name"), argc: a.length, options: a[1] });
      const get = ns.get;
      if (!isCall(get)) throw new TypeError("ns.get is not a function");
      return get.apply(ns, a);
    };
    return isCall(f) ? f.bind(ns) : f;
  } });
} });
/** @param {unknown} v */
const json = (v) => new Response(JSON.stringify(v), { headers: { "content-type": "application/json" } });

export default {
  /** @param {Request} req @param {unknown} env @param {unknown} ctx @returns {Promise<Response>} */
  async fetch(req, env, ctx) {
    const path = new URL(req.url).pathname;
    if (path === "/__g83/calls") return json(calls);
    if (path === "/__g83/reset") { calls.splice(0); return json({ ok: true }); }   /* every call noted is dropped */
    return plane.fetch(req, recording(env), ctx);
  },
  /* the plane's `scheduled` takes the controller and the bindings; the runtime's context is not handed on (it read only two) */
  /** @param {WatchdogController | null | undefined} controller @param {unknown} env @param {unknown} ctx @returns {Promise<void>} */
  async scheduled(controller, env, ctx) { return plane.scheduled(controller, unstated(recording(env))); },
};
