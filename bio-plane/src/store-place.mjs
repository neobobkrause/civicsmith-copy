/* Where the platform keeps the team's room (runtime-limits R27, R28; fix round 7 G83, K4746, K4747, K4752, K4754).
 *
 * Cloudflare creates a record object wherever its first get() runs and never moves it afterwards, so every
 * place that names or obtains the team's room goes through this file: the hint (a plain-text binding,
 * STORE_LOCATION) is passed at every get(), and a generation (STORE_GENERATION) names a development copy's
 * new room without touching the old one. A hint is where the hosting platform runs the room, never a
 * jurisdiction (R25). Pure over `env`; nothing at load beyond the frozen list. */

/** The part of the environment the room's place is read from: both plain-text bindings, either absent.
 * @typedef {{readonly STORE_LOCATION?: unknown, readonly STORE_GENERATION?: unknown}} PlaceEnv */
/** The record-object binding as this file uses it, the id and stub kinds being the host binding's own.
 * @template Id, Stub
 * @typedef {Object} StoreBinding
 * @property {(name: string) => Id} idFromName
 * @property {(id: Id, options?: {locationHint: string}) => Stub} get
 */
/** The environment that holds the record-object binding `STORE` beside the place's bindings.
 * @template Id, Stub
 * @typedef {PlaceEnv & {readonly STORE: StoreBinding<Id, Stub>}} StoreEnv
 */

/** @type {readonly string[]} */
export const STORE_HINTS = Object.freeze(["wnam", "enam", "sam", "weur", "eeur", "apac", "apac-ne", "apac-se", "oc", "afr", "me"]);

/** @param {PlaceEnv | null | undefined} env @returns {string | null} one of `STORE_HINTS`, or null */
export const storeHint = (env) => {
  const v = env?.STORE_LOCATION;
  return typeof v === "string" && STORE_HINTS.includes(v) ? v : null;
};

/* The grammar is /^[1-9][0-9]*$/ (K4754): "02", "2.0" and " 2" are not a second room. 1 is the room as it
   always was; a number past a safe integer is no generation. */
/** @param {PlaceEnv | null | undefined} env @returns {number} a whole number, 1 or more
 *  @bound the answer: a safe whole number, 1 or more */
export const storeGeneration = (env) => {
  const v = env?.STORE_GENERATION;
  if (typeof v !== "string" || !/^[1-9][0-9]*$/.test(v)) return 1;
  const n = Number(v);
  return Number.isSafeInteger(n) && n >= 2 ? n : 1;
};

/* The suffix is on the object's name only; the logical names (`bio`, `scratch`, a `store=` value, an R2 prefix) stay. */
/** @param {PlaceEnv} env @param {string} name @returns {string} */
const roomName = (env, name) => {
  const g = storeGeneration(env);
  return g === 1 ? name : `${name}~g${g}`;
};

/** @template Id, Stub @param {StoreEnv<Id, Stub>} env @param {string} name @returns {Id} */
export const storeId = (env, name) => env.STORE.idFromName(roomName(env, name));

/** @template Id, Stub @param {StoreEnv<Id, Stub>} env @param {string} name @returns {Stub} */
export const storeStub = (env, name) => {
  const id = storeId(env, name);
  const hint = storeHint(env);
  return hint ? env.STORE.get(id, { locationHint: hint }) : env.STORE.get(id);
};
