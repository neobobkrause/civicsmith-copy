/* plane R6: the Worker's module. Its default export is `control-plane`'s door (`makeFetch`) over the hooks the door takes,
   each composed from the arms' owners' handlers (`door.mjs`); `Store` is the Durable Object class `wrangler.jsonc` binds
   (R1). The published read is handed its plane binding (`bindPublishedPlane`, public-read's) when this module loads. Its
   default export also carries `scheduled`, the watchdog's cron handler (R79, `watchdog.mjs`). A `captureupload` request is stated in a line on
   arrival (`arrival.mjs`, R24 d). No other export. (R105) Each answer
   states the calls its request made to the object, `object-calls;dur=<n>` in its `Server-Timing`. */
import "../store-assembly/index.mjs";   /* store-assembly R83 (was plane R68; T51; K4168): its first import is the start's registration of the owners' op declarations, before control-plane reads the op tables when it loads */
import { makeFetch, PUBLISHED_STORE } from "../control-plane/index.mjs";
import { json, doAnswer, storeSilent, storeRefusal, requiredArgument, STORE_SILENT_REASON,
         STORE_SILENT_DETAIL } from "../answer-envelope/index.mjs";   /* K1907, K2041: the envelope's */
import { bindPublishedPlane } from "../publication/worker.mjs";
import { publicInstanceGroup } from "../setup.mjs";
import { publicOp, gatedOp } from "./door.mjs";
import { watchdog } from "./watchdog.mjs";
import { logArrival } from "./arrival.mjs";

export { Store } from "./store.mjs";
/** @import { ReportEnv } from "../setup.mjs" */
/** @import { WatchdogController, WatchdogEnv } from "./watchdog.mjs" */

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: answer-envelope's `doAnswer`
   and `storeRefusal`, handed to public-read's `bindPublishedPlane` and instance-setup's `publicInstanceGroup`, which state
   a reply and a refusal those two do not take (waits on answer-envelope, public-read and instance-setup); and control-plane's
   door (`makeFetch`), which states no kind for the hooks it takes or the call it answers, called with the runtime's
   context beside the request and the bindings (waits on control-plane). */
/** @param {*} v @returns {*} */
const unstated = (v) => v;

bindPublishedPlane({ json, doAnswer: unstated(doAnswer), storeSilent, storeRefusal: unstated(storeRefusal), requiredArgument, STORE_SILENT_REASON,
                     STORE_SILENT_DETAIL, PUBLISHED_STORE });

const door = makeFetch({ publicOp, gatedOp,
  publicInstanceGroup: /** @param {ReportEnv} env @param {string} storeName @param {string | undefined} projection */
    (env, storeName, projection) => publicInstanceGroup(env, storeName, projection, unstated(doAnswer)) });

/** R105 (fix round 9, G123g; K4848 (2)): the `Server-Timing` entry naming how many calls a request made to the object. */
const OBJECT_CALLS = "object-calls";

/** R105: the members of the Worker's bindings, of its record-object binding and of a stub it hands out, as the count reads
 *  them: the Worker's own bindings (`wrangler.jsonc`, R7), each member read as the runtime hands it.
 *  @typedef {{readonly [key: string | symbol]: unknown}} Members */
/** @param {unknown} v @returns {v is (...args: unknown[]) => unknown} */
const isCall = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is Members} an object, whose members are read as they come */
const isObject = (v) => !!v && typeof v === "object";
/** @param {unknown} v @returns {v is Members} an object or a function, whose members are read as they come */
const isBound = (v) => !!v && (typeof v === "object" || typeof v === "function");

/* R105: the request's `env`, its `STORE` namespace's stubs counting each `fetch` to the object (RPC methods are not route calls and are not
   counted). Every other binding is the env's own. */
/** @param {unknown} env the Worker's bindings @param {{n: number}} tally @returns {unknown} the bindings, counted */
function counted(env, tally) {
  if (!isObject(env)) return env;
  const bindings = env;   /* the Worker's own bindings (R2) */
  const bound = bindings.STORE;
  if (!isBound(bound)) return env;
  const ns = bound;   /* the record-object binding of the Worker's own bindings (R2) */
  if (!isCall(ns.get)) return env;
  const STORE = new Proxy(ns, { get(target, key) {
    const v = target[key];
    if (key !== "get" || !isCall(v)) return isCall(v) ? v.bind(target) : v;
    return (/** @type {unknown[]} */ ...a) => {
      const stub = v.apply(target, a);
      return new Proxy(/** @type {Members} a stub of the Worker's own binding (R2) */ (stub), { get(st, k) {
        const f = st[k];
        if (k === "fetch" && isCall(f)) return (/** @type {unknown[]} */ ...b) => { tally.n++; return f.apply(st, b); };
        return isCall(f) ? f.bind(st) : f;
      } });
    };
  } });
  return new Proxy(bindings, { get(target, key) { return key === "STORE" ? STORE : target[key]; } });
}

/* R105: the answer with `object-calls;dur=<n>` added to its `Server-Timing`, the calls counted until the answer was made; none when the
   request made no call (never 0). Calls after the answer (`waitUntil`) belong to no request. */
/** @param {Response} res the door's answer @param {number} n the calls counted @returns {Response} */
function stated(res, n) {
  if (!(res instanceof Response) || !(n > 0)) return res;
  const entry = `${OBJECT_CALLS};dur=${n}`;
  const was = res.headers.get("server-timing");
  const value = was ? `${was}, ${entry}` : entry;
  try { res.headers.set("server-timing", value); return res; }
  catch {
    const headers = new Headers(res.headers);
    headers.set("server-timing", value);
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  }
}

/** The Worker's `fetch`: the request's arrival stated (R24 d), then control-plane's door over the counted bindings (R105).
 *  @param {Request} req @param {unknown} env the Worker's bindings @param {unknown} ctx the runtime's context
 *  @returns {Promise<Response>} */
const fetch = async function fetch(req, env, ctx) {
  logArrival(req);   /* R24 (d): an upload's arrival, stated before anything is awaited */
  const tally = { n: 0 };
  /** @type {Response} the door's answer */
  const res = await unstated(door)(req, counted(env, tally), ctx);
  return stated(res, tally.n);
};
/* the door's own properties (its `limits`) stay readable on the fetch the Worker exports */
fetch.limits = door.limits;
fetch.limitsStatement = door.limitsStatement;
fetch.cronsStatement = door.cronsStatement;

/** The Worker's `scheduled`: the watchdog's cron handler (R79).
 *  @param {WatchdogController | null | undefined} controller @param {WatchdogEnv} env @returns {Promise<void>} */
const scheduled = (controller, env) => watchdog(controller, env);

export default { fetch, scheduled };
