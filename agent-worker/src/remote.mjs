/* R109, R110, R111 — THE ONE ROAD TO A MEMBER'S ASSISTANT: THE REMOTE SESSION, AND WHETHER IT MAY BE TAKEN YET
 * (N1196; K3607–K3611, K3615; DEC-301).
 *
 * The assistant runs in a Claude Code cloud session that `agent-runner`'s second class (bound here as `REMOTE`, a
 * Durable Object namespace with no container) creates on the member's own sign-in. Every path of this member that
 * reaches a runner (`/ask`, `/run`, `/draft` in every task, `/transcribe` and `/signin`) reaches it through `remoteOf`,
 * which answers `env.REMOTE` and nothing else: the local container binding (`RUNNER`) is not declared, not read and
 * not named by any code here (R109). The binding is passed to `agent-model` as the `runner` it already takes, because
 * `REMOTE` accepts the conversation's connection and request unchanged (`agent-runner` R36).
 *
 * WHETHER IT MAY BE TAKEN (R110; K3610: until the remote path works on a copy, that copy's assistant does not run).
 * `remoteVersion` asks the remote class its `GET /remote/version` (`agent-runner` R40) on an instance named
 * `VERSION_INSTANCE`, there being no member in that question. `remoteReady` is true exactly when that answered and the
 * member's check record, kept in this member's own storage (`CheckRecord`, bound `CHECKS`, one instance per member; BOB's
 * K3693), states a passed check at that very version (R111's `check` step writes it with `recordCheck`). A check from
 * another version is no check, and a copy with no `CHECKS` binding has none. Nothing here throws, and nothing here keeps
 * anything but that one record, a version and a time (R36): each answer is asked of the instances and used once. */

/** An instance's id, as its namespace names it, handed back only to that namespace's `get`.
 *  @typedef {object} InstanceId */
/** A Durable Object instance: it answers a request.
 *  @typedef {Object} Instance
 *  @property {(url: string, init?: {method: string, headers: {[name: string]: string}, body: string}) => Promise<Response>} fetch */
/** A Durable Object namespace that names its instances (R109).
 *  @typedef {Object} Namespace
 *  @property {(name: string) => InstanceId} idFromName
 *  @property {(id: InstanceId) => Instance} get */
/** The bindings this member's paths read: the plane (R1), the remote class (R109) and the check records (R110). Any of
 *  them may be absent or of another shape, which each path judges itself.
 *  @typedef {Object} Env
 *  @property {{fetch?: unknown} | null} [PLANE]
 *  @property {unknown} [REMOTE]
 *  @property {unknown} [CHECKS] */
/** A plain object read from JSON.
 *  @typedef {{[key: string]: unknown}} Obj */

/** @import { Usage } from "../../agent-model/src/outcome.mjs" */
/** @import { Json } from "../../agent-harness/src/harness.mjs" */

/* THE SHELL'S PIECES: what `agent-worker`'s shell (its index.mjs) hands each path's handler as `deps`, as the paths
 * use them: one route to the plane, one refusal helper, one account judgement, and `agent-model`'s conversation. */
/** The reference a conversation runs under (`agent-model` R16): an API key, or a member's own sign-in.
 *  @typedef {{kind: "apikey", key: string} | {kind: "signin", member: string, secret: string}} ModelReference */
/** The account that serves the member's act (R6, R71, R82), as the shell has judged it. The paths read its kind, level
 *  and member, and its switch only as `suggestions === true` (R56); its secret and project they never read, but hand
 *  the whole account on to the shell's cascade, which judges them itself (a secret that is no non-empty string is
 *  refused there, 409 `NO_ACCOUNT`).
 *  @typedef {Object} Account
 *  @property {string} kind
 *  @property {string} level
 *  @property {string} member
 *  @property {unknown} [secret]
 *  @property {Json} [suggestions] the account's own switch, as it arrived in the body
 *  @property {unknown} [project] */
/** A read's arguments: plain values by name (R55).
 *  @typedef {{[name: string]: string | number | boolean}} ReadArgs */
/** What the plane answered the one call: its status and body, or the binding's silence.
 *  @typedef {{reached: true, status: number, body: unknown} | {reached: false, detail: string}} PlaneAsked */
/** A plane refusal as `planeAnswer` reads it: its code and the plane's own body.
 *  @typedef {Object} PlaneRefused
 *  @property {unknown} code
 *  @property {unknown} plane */
/** A plane answer read for what it says: refused, or its result.
 *  @typedef {Object} PlaneAnswer
 *  @property {PlaneRefused} [refused]
 *  @property {unknown} [result] */
/** A published skill pack (R48): its version, resident layer and disclosed layers.
 *  @typedef {Object} Pack
 *  @property {string} version
 *  @property {object} resident
 *  @property {Obj} disclosed */
/** @typedef {{ok: true, pack: Pack, why?: never} | {ok: false, why: string, pack?: never}} Published */
/** A conversation's meter (`agent-model`'s `segmentMeter`): the turns it has counted.
 *  @typedef {Object} Meter
 *  @property {number} turns
 *  @property {number} turnsBound
 *  @property {number} bytes
 *  @property {number} bytesBound
 *  @property {string | null} stopped */
/** One message of a conversation's transcript: words, or the content blocks the provider reads.
 *  @typedef {{role: "user" | "assistant", content: string | object[]}} Message */
/** A tool offered to the model.
 *  @typedef {Object} Tool
 *  @property {string} name
 *  @property {string} description
 *  @property {object} input_schema */
/** What a tool call answers the model: its content (an error when `error`), or content blocks.
 *  @typedef {{content: string | object, error?: true, blocks?: never} | {blocks: object[], content?: never}} ToolAnswer */
/** A conversation's ending (`agent-model` R6): the final tool's input, or how it stopped, with what it used.
 *  @typedef {Object} Conversation
 *  @property {unknown} [answer]
 *  @property {Usage | null} [usage]
 *  @property {number | null} [calls]
 *  @property {string} [stopped]
 *  @property {boolean} [exhausted]
 *  @property {{detail?: unknown}} [silent]
 *  @property {{status?: unknown, type?: unknown, message?: unknown}} [refused] */
/** One conversation's arguments (`agent-model`'s `converse`).
 *  @typedef {Object} ConverseArgs
 *  @property {ModelReference} reference
 *  @property {Namespace | null} runner
 *  @property {string} mode
 *  @property {Meter} meter
 *  @property {string} system
 *  @property {Message[]} messages
 *  @property {ReadonlyArray<Tool>} tools
 *  @property {string} finalTool
 *  @property {number} maxTurns
 *  @property {(name: string, input: unknown) => Promise<ToolAnswer>} onTool
 *  @property {string} [trace]
 *  @property {string} [memberRef] */
/** The usage of one conversation, kept until it is reported (ai-runs R48).
 *  @typedef {Object} Spent
 *  @property {unknown} model
 *  @property {unknown} usage
 *  @property {unknown} calls */
/** An ask's model half (`agent-steps`' `modelHalf`): the runner, the switch, the pack and its loadable layers, and the
 *  usage it keeps.
 *  @typedef {Object} ModelHalf
 *  @property {Namespace | null} runner
 *  @property {boolean} suggestions
 *  @property {Pack | null} pack
 *  @property {string[]} layers
 *  @property {(got: Conversation, mode: string) => void} spent
 *  @property {() => Spent[]} drain */
/** The shell's one refusal helper: the code, the member's words, the status and what it adds.
 *  @typedef {(code: string, detail: string, status: number, extra?: object) => Response} Refusal */
/** The two answer helpers every path takes.
 *  @typedef {Object} ReplyDeps
 *  @property {Refusal} refusal
 *  @property {(obj: object, status?: number) => Response} json */
/** `/signin`'s pieces: the helpers, and the clock, the log and the trace's minting, each its own when not handed in.
 *  @typedef {ReplyDeps & {now?: () => number, log?: (line: string) => void, mint?: () => string}} SigninDeps */
/** The pieces every path that runs model turns takes.
 *  @typedef {Object} TurnPieces
 *  @property {(body: Obj) => Promise<{refusal: Response, account?: never} | {account: Account, refusal?: never}>} accountOf
 *  @property {(account: Account) => Promise<{reference: ModelReference}>} cascadeToken
 *  @property {(args: ConverseArgs) => Promise<Conversation>} converse
 *  @property {(bounds: {turnsBound: number, bytesBound: number}) => Meter} segmentMeter
 *  @property {number} DEFAULT_MAX_SEGMENT_BYTES
 *  @property {(env: Env, account: Account) => Promise<Response | null>} assistantReady */
/** @typedef {ReplyDeps & TurnPieces} TurnDeps */
/** The pieces a path that reaches the plane takes besides.
 *  @typedef {Object} PlanePieces
 *  @property {(env: Env, op: string, credential: string | null, store: string | null, query?: ReadArgs | null, body?: object | null) => Promise<PlaneAsked>} askPlane
 *  @property {(asked: PlaneAsked, at: string) => PlaneAnswer} planeAnswer
 *  @property {(answer: unknown) => Published} publishedPack
 *  @property {() => number} [now] */
/** @typedef {TurnDeps & PlanePieces} DraftDeps */
/** The pieces only an ask takes besides.
 *  @typedef {Object} AskPieces
 *  @property {(args: {reference: ModelReference, runner: Namespace | null, meter: Meter, suggestions: boolean | undefined}) => ModelHalf} modelHalf
 *  @property {(pack: Pack, suggestionsOn: boolean) => string[]} loadableLayers
 *  @property {(model: ModelHalf, input: unknown) => ToolAnswer} loadLayer
 *  @property {ReadonlyArray<string>} NAMESPACES */
/** @typedef {DraftDeps & AskPieces} AskDeps */

/** A value that is an object and not a list.
 *  @param {unknown} v
 *  @returns {v is Obj} */
export const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/* A binding ignores the host; this names the request, it does not route it (as `agent-model`'s `RUNNER_URL`). */
const REMOTE_ORIGIN = "https://agent-runner";
export const REMOTE_VERSION_URL = `${REMOTE_ORIGIN}/remote/version`;
/** R110: the instance `GET /remote/version` is asked of, there being no member in `GET /version`'s question. */
export const VERSION_INSTANCE = "version";

/** A binding that names instances: one whose `idFromName` and `get` are functions.
 *  @param {unknown} v
 *  @returns {v is Namespace} */
const isNamespace = (v) => (typeof v === "object" || typeof v === "function") && v !== null
  && "idFromName" in v && typeof v.idFromName === "function" && "get" in v && typeof v.get === "function";
/** @param {unknown} v @returns {Namespace | null} */
const namespaceOf = (v) => (v && isNamespace(v) ? v : null);

/** R109 — the one function that answers a runner: `env.REMOTE` as a namespace that names instances, else null.
 *  @param {Env | null | undefined} env
 *  @returns {Namespace | null} */
export const remoteOf = (env) => namespaceOf(env?.REMOTE);

/** @typedef {{answered: true, version: string} | {answered: false, why: "absent" | "silent"}} RemoteVersion */

/** R110 — `{answered: true, version}` when the remote class answers `GET /remote/version` as `agent-runner` R5's shape
 *  (`{ok: true, version, …}`), else `{answered: false}`. Never throws. */
/** @param {Env | null | undefined} env @returns {Promise<RemoteVersion>} */
export async function remoteVersion(env) {
  const ns = remoteOf(env);
  if (!ns) return { answered: false, why: "absent" };
  try {
    const res = await ns.get(ns.idFromName(VERSION_INSTANCE)).fetch(REMOTE_VERSION_URL);
    if (!res || res.status !== 200) return { answered: false, why: "silent" };
    /** @type {unknown} */
    const body = await res.json();
    if (!isObject(body) || body.ok !== true || typeof body.version !== "string" || !body.version) return { answered: false, why: "silent" };
    return { answered: true, version: body.version };
  } catch {
    return { answered: false, why: "silent" };
  }
}

/* The check record's address: a binding ignores the host, this names the request. */
const CHECK_URL = "http://check/check";
/** One instance per member, named for the member (the record is the member's own act). */
/** @param {string} member @returns {string} */
const checkInstance = (member) => `member:${member}`;

/** R110 — the member's check record: `{checked, version}` as `CheckRecord` states it, or null when `CHECKS` is not bound
 *  or does not answer. Never throws.
 *  @param {Env | null | undefined} env @param {string} member
 *  @returns {Promise<{checked: boolean, version: string | null} | null>} */
async function checkRecord(env, member) {
  const ns = namespaceOf(env?.CHECKS);
  if (!ns) return null;
  try {
    const res = await ns.get(ns.idFromName(checkInstance(member))).fetch(CHECK_URL);
    if (!res || res.status !== 200) return null;
    /** @type {unknown} */
    const body = await res.json();
    return isObject(body) && body.ok === true ? { checked: body.checked === true, version: typeof body.version === "string" ? body.version : null } : null;
  } catch {
    return null;
  }
}

/** R111 — records that the member's check passed at `version`; true when `CheckRecord` took it. Never throws.
 *  @param {Env | null | undefined} env @param {string} member @param {unknown} version
 *  @returns {Promise<boolean>} */
export async function recordCheck(env, member, version) {
  const ns = namespaceOf(env?.CHECKS);
  if (!ns || typeof version !== "string" || !version) return false;
  try {
    const res = await ns.get(ns.idFromName(checkInstance(member))).fetch(CHECK_URL, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ version }) });
    return !!res && res.status === 200;
  } catch {
    return false;
  }
}

/** R110 — `{ready: true}` exactly when the remote class answers its version and the member's check record states a
 *  passed check at that version; else `{ready: false, why}`, `why` one of `absent`, `silent`, `unchecked`. Never throws.
 *  @param {Env | null | undefined} env @param {string} member
 *  @returns {Promise<{ready: true, version: string} | {ready: false, why: "absent" | "silent" | "unchecked"}>} */
export async function remoteReady(env, member) {
  const v = await remoteVersion(env);
  if (!v.answered) return { ready: false, why: v.why };
  const record = await checkRecord(env, member);
  return record && record.checked && record.version === v.version
    ? { ready: true, version: v.version } : { ready: false, why: "unchecked" };
}
