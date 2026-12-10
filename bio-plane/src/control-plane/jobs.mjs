/* control-plane R130 (fix round 9, G126a-c; K4811 (6), K4835 (2); plane R97, R98): THE REGISTERED JOB ROW, and a registration that fails is never swallowed.
   The door registers a document's `reading` row (and an archive's `unpack` row) through the store-internal route `pendingadd`, which answers plane's registrar
   (`registerJob`) as `{ok: true}` or `{ok: false, reason}` (`PENDING_NOT_KEPT`, `PENDING_MALFORMED`). The answer is READ. A throw, a silence or a refusal is
   tried once more through a fresh stub (`env.STORE.get(id)` again: a stub a reset has broken stays broken, G98), and when the row still cannot be written the
   caller is told so (`{ok: false, reason}`) and says no `reading_pending`, which is true exactly while a row is held. Each failed try writes
   `{event: "pendsha_failed", kind, sha, name, message}` BEFORE the retry, so a long await never loses the line (R-LOG); no line holds a secret: a kind, a
   digest, the registrar's reason, a short message of the error. */
import { storeStub } from "../store-place.mjs";
import { doAnswer } from "../answer-envelope/index.mjs";
/** @import { StoreEnv } from "../store-place.mjs" */

/** The record object's stub as the registrar asks it: its `fetch`, at the store-internal route `pendingadd`.
 *  @typedef {{fetch: (req: Request) => Promise<Response>}} JobStub */
/** The Worker's environment the retry's stub is made from (`storeStub`): the record-object binding and its place.
 *  @typedef {StoreEnv<unknown, JobStub>} JobEnv */
/** The environment as the registrar is handed it: one whose namespace hands a stub, or one whose namespace cannot (then there is no retry).
 *  @typedef {JobEnv | {readonly STORE?: unknown}} RegistrarEnv */
/** The line a failed try writes (R-LOG): a kind, a digest, the document's name (cut to 120), the registrar's reason or a short message.
 *  @typedef {{event: "pendsha_failed", kind: string, sha: string, name: string | null, message: string}} PendFailedLine */
/** One try's outcome: kept, or not, with the registrar's reason (cut to 80) and a short message (cut to 160).
 *  @typedef {{ok: true} | {ok: false, reason: string, message: string}} Asked */
/** A registration's outcome: kept (`retried` when the fresh stub kept it), or not, with the last reason.
 *  @typedef {{ok: true, retried?: true, reason?: undefined} | {ok: false, reason: string, retried?: undefined}} Registered */
/** `register(sha, kind, name, project)`: `sha` a digest (64 lowercase hex), `kind` one of `reading`, `ocr`, `unpack`, `keep` (absent is `reading`), anything
 *  else `JOB_SHA_INVALID` with no call; `name` the document's (for the log line; anything but a string is none), `project` the row's.
 *  @typedef {(sha: unknown, kind?: unknown, name?: unknown, project?: string | null) => Promise<Registered>} Register */
/** What `jobRegistrar` is handed: the request's own stub, the environment a fresh one is made from (none: no retry), the store's name and the log.
 *  @typedef {Object} RegistrarArgs
 *  @property {JobStub} stub
 *  @property {RegistrarEnv | null} [env]
 *  @property {string} [storeName] absent is `bio`
 *  @property {(line: PendFailedLine) => void} [log] absent writes the line to `console.log`
 */

const SHA = /^[0-9a-f]{64}$/;
/** @type {readonly string[]} */
const KINDS = Object.freeze(["reading", "ocr", "unpack", "keep"]);

/** Whether the namespace can hand a stub: its `idFromName` and `get` are functions. `storeStub` over any other throws, which is no retry.
 *  @param {RegistrarEnv} env @returns {env is JobEnv} */
function handsStubs(env) {
  const ns = env.STORE;
  return !!ns && (typeof ns === "object" || typeof ns === "function") && "idFromName" in ns && typeof ns.idFromName === "function"
    && "get" in ns && typeof ns.get === "function";
}

/** @param {JobStub} stub @param {string} kind @param {string} sha @param {string} storeName @param {string | null} [project] @returns {Promise<Asked>} */
async function ask(stub, kind, sha, storeName, project = null) {
  try {
    const a = await doAnswer(stub.fetch(new Request(`http://do/pendingadd?kind=${kind}&sha=${sha}&store=${encodeURIComponent(storeName)}${project ? `&project=${encodeURIComponent(project)}` : ""}`, { method: "POST" })));
    /* the registrar's answer is an object: any other JSON value states no `ok`, `reason` or `detail` */
    const res = a.result;
    const got = res && typeof res === "object" && !Array.isArray(res) ? res : null;
    if (a.answered && got && got.ok === true) return { ok: true };
    const body = a.refused ? a.reply.body : null;
    const refusal = body && "reason" in body ? body.reason : undefined;
    const said = got?.reason;
    const reason = a.answered ? (typeof said === "string" ? said : "PENDING_NOT_KEPT")
      : a.refused ? (typeof refusal === "string" ? refusal : "PENDING_REFUSED") : "STORE_DID_NOT_ANSWER";
    return { ok: false, reason: reason.slice(0, 80), message: String(got?.detail ?? "").slice(0, 160) };
  } catch (e) {
    return { ok: false, reason: "REGISTER_THREW", message: String((e instanceof Error && e.message) || e).slice(0, 160) };
  }
}

/** `jobRegistrar({stub, env, storeName, log})` -> `async register(sha, kind = "reading", name = null) -> {ok: true, retried?: true} | {ok: false, reason}`. `stub` is
 *  the request's own stub; the retry's is made again from `env` (`storeStub`), so a stub that stays broken is not asked twice. `log` writes one JSON line (default
 *  `console.log`).
 *  @param {RegistrarArgs} args
 *  @returns {Register} */
export function jobRegistrar({ stub, env, storeName = "bio", log = (line) => console.log(JSON.stringify(line)) }) {
  return async function register(sha, kind = "reading", name = null, project = null) {
    if (typeof sha !== "string" || !SHA.test(sha) || typeof kind !== "string" || !KINDS.includes(kind)) return { ok: false, reason: "JOB_SHA_INVALID" };
    /** @param {{reason: string, message: string}} r */
    const failed = (r) => { try { log({ event: "pendsha_failed", kind, sha, name: typeof name === "string" ? name.slice(0, 120) : null, message: r.message || r.reason }); } catch { /* a log is status */ } };
    let r = await ask(stub, kind, sha, storeName, project);
    if (r.ok) return { ok: true };
    failed(r);
    /** @type {JobStub | null} */
    let fresh = null;
    try { fresh = env && handsStubs(env) ? storeStub(env, storeName) : null; } catch { fresh = null; }
    if (!fresh) return { ok: false, reason: r.reason };
    r = await ask(fresh, kind, sha, storeName, project);
    if (r.ok) return { ok: true, retried: true };
    failed(r);
    return { ok: false, reason: r.reason };
  };
}
