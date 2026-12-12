/* signin-door: THE SUBSCRIPTION SIGN-IN DOOR (R1–R6; T47-91; N1001; connect §3), split by copy from `control-plane`
   (its R65, R78, R85–R87; K617, K624). This file is the door's Worker half: what `control-plane` calls when it routes
   `subscriptionsignin`, `subscriptiondisconnect`, `signintrace`, a member's revocation and an ask's or draft's answer.
   The store's half (the in-plane `credentials` calls and the bounded trace) is `ops.mjs`, a store-internal map.

   R1 (was control-plane R65; N708, DEC-156): A MEMBER'S OWN CLAUDE SIGN-IN, RELAYED TO THEIR OWN RUNNER. A step reaches
   agent-worker's `POST /signin` through the `AGENT_WORKER` binding as `{member, step, code?}`: `member` the door's stamp
   (the session's `by`), never a value the caller sends; `step` and `code` the request body's alone. Who reaches the op
   (a member's own session only) is `admission`'s, before this module is asked. `start` and `code` are refused while the
   group keeps its material away (`ai-accounts.aiKeptAway()`, its R7, asked through the store-internal `aikeptaway`), nothing
   sent. The runner's answer is relayed as given, status and body; a `code` answer carrying `connected: true` for that
   member and no token is recorded through `ai-accounts.subscriptionConnected` (its R18; `subscriptionconnected`), and only then.
   The member's own `subscriptiondisconnect` and their revocation send `step: "signout"` for that member, and a runner
   that cannot be reached changes neither act's answer. The code is never logged, stored, echoed or answered here.
   `agent-worker`'s `RUNNER_NOT_CONFIGURED` is relayed unchanged, with a `translation` read by key.
   R2 (was R78; N981, K231): `start` is refused `DISCLOSURE_DUE` as `ai-accounts.disclosureDue({member})` answers it (its R23),
   relayed as given, after the keep-away refusal and before anything is sent; this module holds no row for the code.
   R3 (was R85): each request gets a `trace`, sent with `member_ref` in headers; one log line `signin.door`; `trace` in
   every answer.
   R4 (was R86; K3060 D10): on `code` the door sends `hold: true`; a `token` answered is handed to
   `ai-accounts.subscriptionTokenHold` (its R19) and its result read; `token` and `valid_for` never leave this module; the answer
   says `held: true`, or `held: false` with the fact's code. `state` is answered from
   `ai-accounts.accountReferenceState`'s `subscription` (nothing sent to the runner). Disconnect and revocation drop the
   token through `ai-accounts` (its own acts, R18, R27, R19) and send `signout`. An ask or draft answered
   `SIGNIN_TOKEN_REFUSED` calls `ai-accounts.subscriptionTokenRefused`.
   R5 (was R87): on a test instance only, a bounded trace answers `op=signintrace`; elsewhere `SIGNINTRACE_NOT_TEST`.

   THE INTERFACE. `store(path, init)` is the caller's ask of its record store, answered in `answer-envelope`'s
   `doAnswer` shape (`{answered, refused, result, reply, correlation}`); every answer here is `{status, body}`, which the
   door sends as JSON (`answer-envelope` decorates a refusal with its row). `log(line)` writes one log line (default
   `console.log` of the JSON). Nothing here throws. */
import { storeSilent } from "../answer-envelope/index.mjs";
import { hasWord, localize, word } from "../setup-words/index.mjs";

/** A value as JSON carries it. @typedef {string | number | boolean | null | JsonList | JsonRecord} Json */
/** @typedef {Json[]} JsonList */
/** A JSON object, by field; a field holding `undefined` is left out when it is written. @typedef {{[field: string]: Json | undefined}} JsonRecord */
/** An answer of the door's: its status, and the body sent as JSON. @typedef {{status: number, body: JsonRecord}} DoorAnswer */
/** A store's reply as `answer-envelope`'s `doAnswer` keeps it: its HTTP status, and its envelope, a JSON object the door
 *  reads by field. @typedef {{status: number, body: object}} StoreReply */
/**
 * What the caller's store answers (`answer-envelope`'s `doAnswer` shape, each of its three arms): `answered` with its
 * `result`; `refused` with the store's own refusal in `reply`; or neither, a silence, with the store's `correlation`
 * where one was read. A member a given arm does not carry may be absent or `undefined`.
 * @typedef {Object} StoreAnswer
 * @property {boolean} answered
 * @property {boolean | undefined} [refused]
 * @property {Json | undefined} [result]
 * @property {StoreReply | undefined} [reply]
 * @property {string | undefined} [correlation]
 */
/** A request to the store: its method, and a JSON body where one is sent. @typedef {{method: string, headers?: {[name: string]: string}, body?: string}} StoreInit */
/**
 * The caller's ask of its record store, by route and query (`<route>?<query>`); a throw, or no answer, is a silence.
 * @typedef {(path: string, init: StoreInit) => (StoreAnswer | null | undefined | Promise<StoreAnswer | null | undefined>)} AskStore
 */
/** What `agent-worker` answered: its status, and its body as JSON. @typedef {{status: number, json: () => Promise<unknown>}} RunnerResponse */
/**
 * The `AGENT_WORKER` service binding: answers a step posted to `/signin`.
 * @typedef {{fetch: (url: string, init: {method: string, headers: {[name: string]: string}, body: string}) => Promise<RunnerResponse>}} AgentWorkerBinding
 */
/**
 * The Worker environment the door reads: `agent-worker`'s binding and the test-instance pair (R5); each absent where
 * not bound.
 * @typedef {Object} DoorEnv
 * @property {AgentWorkerBinding | null} [AGENT_WORKER]
 * @property {unknown} [CIVICSMITH_TEST_INSTANCE]
 * @property {unknown} [INSTANCE_NAME]
 */
/** A field a trace line may hold (R5). @typedef {"event" | "at" | "trace" | "step" | "member_ref" | "outcome" | "code" | "status" | "ms_total" | "ms_agent_worker" | "held"} TraceField */
/** One `signin.door` log line (R3), only `TRACE_FIELDS`. @typedef {{[field: string]: Json}} TraceLine */
/** Writes one log line. @typedef {(line: TraceLine) => void} DoorLog */

/** @type {readonly string[]} */
export const SIGNIN_STEPS = Object.freeze(["start", "code", "state", "signout"]);
/* R1 (K2200 (9)): the steps that start or complete a sign-in, refused under keep-away. */
const KEPT_AWAY_STEPS = Object.freeze(["start", "code"]);
/* R2: the step refused while the disclosure is due. */
const DISCLOSURE_STEPS = Object.freeze(["start"]);
/* R1: the door's member words under the UX stream's keys, read by key until `words.json` holds them. */
/** @type {Readonly<{[key: string]: string}>} */
export const SIGNIN_WORDS = Object.freeze({
  "ai.refused.signinabsent": hasWord("ai.refused.signinabsent") ? word("ai.refused.signinabsent")
    : localize("signin-door.index.signing_in_with_claude_is", "Signing in with Claude is not installed in your team's Civicsmith yet. Whoever installed your team's Civicsmith can add it."),
});
/* R6 (K5046 (c); op-declarations R80, R81): the one op this door answers and declares, beside its function; `control-plane`
   no longer declares it. `step` is required: `agent-worker` R66's `BAD_STEP` is relayed as R1 relays it. */
/**
 * @typedef {Object} DeclaredOp one op's declaration (R6; op-declarations R80, R81)
 * @property {string[]} classes the credential classes it admits
 * @property {string[]} machineClasses the machine classes it admits
 * @property {boolean} mutating
 * @property {string[]} stamps
 * @property {null} needs
 * @property {string} weight
 * @property {string} description its row's words
 * @property {{accepts: string[], requires: string[]}} fields every field it reads, and each it refuses without
 */
/** @type {Readonly<{subscriptionsignin: DeclaredOp}>} */
export const DECLARED_OPS = Object.freeze({
  subscriptionsignin: Object.freeze({ classes: ["admin", "member"], machineClasses: [], mutating: true, stamps: ["viewer", "by"], needs: null,
    weight: "credential", description: localize("signin-door.declared.subscriptionsignin", "credential: a member's own sign-in to their own Claude subscription, in their own runner; no login held here; moves no bundle"),
    fields: { accepts: ["step", "code", "attempt"], requires: ["step"] } }),
});
/* R3 (`agent-worker` R83): the two headers the door sends, and no other of its own. */
/** @type {"x-civicsmith-trace"} */
export const TRACE_HEADER = "x-civicsmith-trace";
/** @type {"x-civicsmith-member-ref"} */
export const MEMBER_REF_HEADER = "x-civicsmith-member-ref";
/* R3: how many hex characters of the digest name a member in a log. */
/** @type {12} */
export const MEMBER_REF_HEX = 12;
/* R5: how many lines the trace keeps. */
/** @type {200} */
export const SIGNIN_TRACE_MAX = 200;
/* R5: the fields a trace line may hold, and no other (no token, secret or code can be one of them). */
/** @type {readonly TraceField[]} */
export const TRACE_FIELDS = Object.freeze(["event", "at", "trace", "step", "member_ref", "outcome", "code", "status",
  "ms_total", "ms_agent_worker", "held"]);
/* The store-internal routes of `ops.mjs` this half asks, and `credentials`' own `accountreference`. */
/** @type {Readonly<{keptAway: string, connected: string, disclosureDue: string, hold: string, refused: string, traceKeep: string, traceRead: string, state: string, disconnect: string}>} */
export const STORE_ROUTES = Object.freeze({ keptAway: "aikeptaway", connected: "subscriptionconnected",
  disclosureDue: "signindisclosuredue", hold: "signintokenhold", refused: "signintokenrefused",
  traceKeep: "signintracekeep", traceRead: "signintraceread", state: "accountreference",
  disconnect: "subscriptiondisconnect" });
/* agent-worker R66's refusal when it holds no runner, relayed in member words. */
const RUNNER_ABSENT = "RUNNER_NOT_CONFIGURED";
/* R4: Anthropic's refusal of a held token, as agent-worker relays it (`SIGNIN_CODES`). */
/** @type {"SIGNIN_TOKEN_REFUSED"} */
export const TOKEN_REFUSED = "SIGNIN_TOKEN_REFUSED";
/* R4 (`agent-worker` R85): a start's attempt id, passed with a code when the body's is a string this long or shorter. */
const ATTEMPT_MAX = 200;
/* R4: the fields of a runner's answer that never leave this module. */
/** @type {readonly ("token" | "valid_for")[]} */
const TOKEN_FIELDS = Object.freeze(["token", "valid_for"]);

/** @type {(v: unknown) => v is JsonRecord} */
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** `isObject` of a value already read as JSON. @type {(v: Json | undefined) => v is JsonRecord} */
const isRecord = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** A store reply's envelope, by field: any object's own fields, as `merged` copies them and `codeOf` reads them.
 *  @param {object} body @returns {JsonRecord} */
function fieldsOf(body) {
  /** @type {unknown} */
  const v = body;
  return hasFields(v) ? v : {};
}
/** @type {(v: unknown) => v is JsonRecord} */
const hasFields = (v) => v !== null && typeof v === "object";
/** @type {DoorLog} */
const defaultLog = (line) => { try { console.log(JSON.stringify(line)); } catch { /* a log never changes an answer */ } };
/** @type {(b: Json | undefined) => string | null} */
const codeOf = (b) => (isRecord(b) ? (typeof b.code === "string" ? b.code : typeof b.reason === "string" ? b.reason : null) : null);

/** R5, R3: whether this is a test instance, a fact of the deployment alone (`ai-runs` R78's): the Worker environment's
 *  `CIVICSMITH_TEST_INSTANCE` a string equal to its `INSTANCE_NAME`, both non-empty; false when either cannot be read.
 *  @param {DoorEnv | null | undefined} env
 *  @returns {boolean} */
export function testInstanceOf(env) {
  try {
    const flag = env?.CIVICSMITH_TEST_INSTANCE, name = env?.INSTANCE_NAME;
    return typeof flag === "string" && typeof name === "string" && flag !== "" && name !== "" && flag === name;
  } catch { return false; }
}

/** R3: a fresh trace for one request.
 *  @returns {string} */
export function mintTrace() {
  return crypto.randomUUID();
}

/** R3: how a log names a member: the first 12 hex characters of `sha256(instance salt + by)`, the salt the instance's
 *  name (`INSTANCE_NAME`, empty when unset); the bare `by` on a test instance. Null for no member.
 *  @param {DoorEnv | null | undefined} env
 *  @param {unknown} by the member, a non-empty string; anything else names none
 *  @returns {Promise<string | null>} */
export async function memberRefOf(env, by) {
  if (typeof by !== "string" || by === "") return null;
  if (testInstanceOf(env)) return by;
  const salt = typeof env?.INSTANCE_NAME === "string" ? env.INSTANCE_NAME : "";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + by));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, MEMBER_REF_HEX);
}

/** A store answer that is not an answer, as the door answers one (`answer-envelope` R3), `trace` added.
 *  @param {string} op
 *  @param {StoreAnswer} out
 *  @param {string | undefined} trace
 *  @returns {Promise<DoorAnswer>} */
async function unreadAnswer(op, out, trace) {
  if (out && out.refused && out.reply) return answerOf(out.reply.status, merged(fieldsOf(out.reply.body), { trace }));
  /** @type {unknown} */
  let read;
  try { read = await storeSilent(op, out?.correlation).json(); } catch { read = { ok: false, reason: "STORE_DID_NOT_ANSWER", op }; }
  const body = isObject(read) ? read : {};
  return answerOf(502, merged(body, { trace }));
}

/** Ask the store, never throwing: a throw is a silence.
 *  @param {AskStore} store
 *  @param {string} path
 *  @param {StoreInit} [init]
 *  @returns {Promise<StoreAnswer>} */
async function ask(store, path, init = { method: "POST", body: "{}" }) {
  try { return (await store(path, init)) || { answered: false }; } catch { return { answered: false }; }
}

/** An answer of the door's. @type {(status: number, body: JsonRecord) => DoorAnswer} */
const answerOf = (status, body) => ({ status, body });
/** The fields of each record in turn, a later one's over an earlier one's, as a spread copies them.
 *  @param {...JsonRecord} parts @returns {JsonRecord} */
function merged(...parts) {
  /** @type {JsonRecord} */
  const out = {};
  for (const part of parts) for (const k of Object.keys(part)) out[k] = part[k];
  return out;
}

/** @returns {DoorAnswer} */
const unbound = () => ({ status: 503, body: { ok: false, reason: "AGENT_WORKER_UNBOUND",
  detail: localize("signin-door.index.your_teams_civicsmith_has_no", "your team's Civicsmith has no assistant bound to it, so nothing was sent to your sign-in.") } });
/** @param {string} why @returns {DoorAnswer} */
const silent = (why) => ({ status: 502, body: { ok: false, reason: "AGENT_WORKER_SILENT",
  detail: `the assistant member ${why}. Nothing was kept.` } });

/** One step sent to agent-worker's `/signin` (R1, R3): `{status, body}` as the runner answered it, or the door's own.
 *  @param {DoorEnv | null | undefined} env
 *  @param {JsonRecord} payload
 *  @param {{[name: string]: string}} headers
 *  @returns {Promise<DoorAnswer>} */
async function send(env, payload, headers) {
  const w = env && env.AGENT_WORKER;
  if (!w || typeof w.fetch !== "function") return unbound();
  /** @type {RunnerResponse} */
  let res;
  /** @type {{[name: string]: string}} */
  const sent = { "content-type": "application/json" };
  for (const [k, v] of Object.entries(headers)) sent[k] = v;
  try {
    res = await w.fetch("https://agent-worker/signin", { method: "POST", headers: sent, body: JSON.stringify(payload) });
  } catch { return silent("did not answer"); }
  /** @type {unknown} */
  let body;
  try { body = await res.json(); } catch { return silent("answered no JSON"); }
  if (!isObject(body)) return silent("answered no JSON object");
  if (body.ok === false && codeOf(body) === RUNNER_ABSENT && body.translation === undefined)
    return answerOf(res.status, merged(body, { translation: SIGNIN_WORDS["ai.refused.signinabsent"] }));
  return answerOf(res.status, body);
}

/** R3, R5: write the request's one `signin.door` line, and keep it on a test instance (best effort).
 *  @param {{env: DoorEnv | null | undefined, store: AskStore, log: DoorLog | null | undefined, line: JsonRecord}} args
 *  @returns {Promise<void>} */
async function writeLine({ env, store, log, line }) {
  /** @type {TraceLine} */
  const kept = {};
  for (const k of TRACE_FIELDS) { const v = line[k]; if (v !== undefined) kept[k] = v; }
  try { (log || defaultLog)(kept); } catch { /* a log never changes an answer */ }
  if (testInstanceOf(env))
    await ask(store, STORE_ROUTES.traceKeep, { method: "POST", headers: { "content-type": "application/json" },
                                               body: JSON.stringify({ line: kept }) });
}

/** `op=subscriptionsignin` (R1–R4). `member` is the door's stamp (the session's `by`), sent and asked as it is given
 *  (a caller with none, which admission lets reach no step, is named as its text, `null` or `undefined`); `asked` the
 *  request's parsed body (the address is never read); `store(path, init)` the caller's store. Answers `{status, body}`,
 *  `body.trace` always set.
 *  @param {{env: DoorEnv | null | undefined, member: string | null | undefined, asked: unknown, store: AskStore, log?: DoorLog}} args
 *  @returns {Promise<DoorAnswer>} */
export async function subscriptionSignin({ env, member, asked, store, log = defaultLog }) {
  const t0 = Date.now();
  const trace = mintTrace();
  const a = isObject(asked) ? asked : {};
  const step = typeof a.step === "string" && SIGNIN_STEPS.includes(a.step) ? a.step : null;
  const memberRef = await memberRefOf(env, member);
  const by = encodeURIComponent(`${member}`);   /* the member in a store route's query */
  /** @type {number | undefined} */
  let msAgent;
  /** @type {(answer: DoorAnswer, outcome: string, extra?: JsonRecord) => Promise<DoorAnswer>} */
  const done = async (answer, outcome, extra = {}) => {
    const body = merged(answer.body, { trace });
    for (const k of TOKEN_FIELDS) delete body[k];
    const line = merged({ event: "signin.door", at: new Date().toISOString(), trace, step,
      member_ref: memberRef, outcome, code: body.ok === false ? codeOf(body) ?? undefined : undefined,
      status: answer.status, ms_total: Date.now() - t0, ms_agent_worker: msAgent }, extra);
    await writeLine({ env, store, log, line });
    return answerOf(answer.status, body);
  };

  if (step !== null && KEPT_AWAY_STEPS.includes(step)) {
    /* fail closed: a store that refuses the question or does not answer sends nothing */
    const kept = await ask(store, STORE_ROUTES.keptAway);
    if (kept.refused || !kept.answered) return done(await unreadAnswer("subscriptionsignin", kept, trace), "refused_local");
    const k = kept.result;
    if (!isRecord(k) || k.ok !== true) return done(answerOf(403, merged({ ok: false }, isRecord(k) ? k : {})), "refused_local");
  }
  if (step !== null && DISCLOSURE_STEPS.includes(step)) {
    /* R2: `credentials.disclosureDue`'s answer, as given; fail closed as the keep-away question is */
    const due = await ask(store, `${STORE_ROUTES.disclosureDue}?by=${by}`);
    if (due.refused || !due.answered) return done(await unreadAnswer("subscriptionsignin", due, trace), "refused_local");
    const d = due.result;
    if (!isRecord(d) || d.ok !== true) return done(answerOf(409, merged({ ok: false }, isRecord(d) ? d : {})), "refused_local");
  }
  if (step === "state") {
    /* R4: answered from credentials, nothing sent to the runner; a failed read is said, never "not connected" */
    const q = by;
    const st = await ask(store, `${STORE_ROUTES.state}?member=${q}&viewer=${q}`, { method: "GET" });
    if (st.refused || !st.answered) return done(await unreadAnswer("subscriptionsignin", st, trace), "refused_local");
    const r = st.result;
    if (!isRecord(r) || r.ok !== true) return done(answerOf(403, merged({ ok: false }, isRecord(r) ? r : {})), "refused_local");
    /** @type {JsonRecord} */
    const sub = isRecord(r.subscription) ? r.subscription : { connected: false, since: null, held: false };
    return done(answerOf(200, merged({ ok: true, step: "state", member }, sub)), "answered");
  }

  /* agent-worker R66 judges `step` and `code` (BAD_STEP, BAD_CODE); the door sends `code` only for its step */
  /** @type {JsonRecord} */
  const payload = { member, step: a.step ?? null };
  if (step === "code") {
    payload.code = a.code;
    payload.hold = true;   /* R4 (agent-worker R81) */
    if (typeof a.attempt === "string" && a.attempt.length <= ATTEMPT_MAX) payload.attempt = a.attempt;
  }
  /** @type {{[name: string]: string}} */
  const headers = { [TRACE_HEADER]: trace };
  if (memberRef) headers[MEMBER_REF_HEADER] = memberRef;
  const tSend = Date.now();
  const out = await send(env, payload, headers);
  msAgent = Date.now() - tSend;
  const b = out.body;
  const own = b.member === undefined || b.member === member;

  if (step === "code" && b.ok === true && Object.hasOwn(b, "token")) {
    /* R4: the token is handed to the hold and nowhere else; its result is read */
    const { token, valid_for: validFor, ...rest } = b;
    let held = false;
    /** @type {JsonRecord | undefined} */
    let fact;
    if (!own) fact = { code: "NOT_THIS_MEMBER" };
    else {
      const h = await ask(store, `${STORE_ROUTES.hold}?by=${by}`, { method: "POST",
        headers: { "content-type": "application/json" }, body: JSON.stringify({ token, validFor: validFor ?? null }) });
      if (h.answered && isRecord(h.result) && h.result.ok === true) { held = true; if (h.result.since) rest.since = h.result.since; }
      else fact = { code: h.answered && isRecord(h.result) ? codeOf(h.result) ?? "SIGNIN_NOT_HELD"
                                                           : h.refused ? codeOf(h.reply ? fieldsOf(h.reply.body) : undefined) ?? "STORE_DID_NOT_ANSWER" : "STORE_DID_NOT_ANSWER" };
    }
    const heldBody = merged(rest, { held });
    if (!held) heldBody.fact = fact;
    return done(answerOf(out.status, heldBody), "relayed", { held });
  }
  if (step === "code" && b.ok === true && b.connected === true && own) {
    /* R1 (ai-accounts R18): the fact only, the member alone; a record that fails changes nothing of the answer */
    await ask(store, `${STORE_ROUTES.connected}?by=${by}`);
  }
  return done(out, out.body.reason === "AGENT_WORKER_UNBOUND" || out.body.reason === "AGENT_WORKER_SILENT" ? "refused_local" : "relayed");
}

/** The member a store answer of the door's forward signs out (R1, R4): the session's own member on its own
 *  `subscriptiondisconnect`, the revoked member on `memberset` to `revoked` and on a carried `adminremove`; else null.
 *  `asked` is the request's body, `result` the store's answered result, `by` the door's stamp for the caller.
 *  @param {string} op
 *  @param {unknown} asked
 *  @param {unknown} result
 *  @param {unknown} by
 *  @returns {string | null} */
export function leaverOf(op, asked, result, by) {
  if (!isObject(result) || result.ok !== true) return null;
  const a = isObject(asked) ? asked : {};
  /** @type {(id: Json | undefined) => string | null} */
  const memberOf = (id) => (typeof id === "string" && id.trim() !== "" ? (id.startsWith("member:") ? id : `member:${id}`) : null);
  if (op === "subscriptiondisconnect") return typeof by === "string" && by ? by : null;
  if (op === "memberset" && a.status === "revoked") return memberOf(result.memberId ?? a.memberId);
  if (op === "adminremove" && result.removed === true) return memberOf(result.memberId ?? a.memberId);
  return null;
}

/** R1, R4: `step: "signout"` for a member who left (`leaverOf`), best effort: nothing it answers reaches the act's
 *  caller. The token was dropped by `ai-accounts`' own act (disconnection R18, revocation R27; its R19).
 *  @param {DoorEnv | null | undefined} env
 *  @param {string | null | undefined} member
 *  @returns {Promise<void>} */
export async function signoutLeaver(env, member) {
  if (!member) return;
  try {
    const trace = mintTrace(), ref = await memberRefOf(env, member);
    /** @type {{[name: string]: string}} */
    const headers = { [TRACE_HEADER]: trace };
    if (ref) headers[MEMBER_REF_HEADER] = ref;
    await send(env, { member, step: "signout" }, headers);
  } catch { /* never changes the act's answer */ }
}

/** `op=subscriptiondisconnect` (R1, R4): the member's own act, reaching `ai-accounts.subscriptionDisconnect` (which
 *  drops the held token, its R19) through the store's `subscriptiondisconnect` with `by` the door's stamp; when it
 *  succeeds, `signout` is sent for that member. Answers the store's answer as `doAnswer` read it, for the door to relay
 *  as every store answer is.
 *  @param {{env: DoorEnv | null | undefined, member: string | null | undefined, store: AskStore}} args
 *  @returns {Promise<StoreAnswer>} */
export async function subscriptionDisconnect({ env, member, store }) {
  const out = await ask(store, `${STORE_ROUTES.disconnect}?by=${encodeURIComponent(`${member}`)}`);
  if (out.answered && leaverOf("subscriptiondisconnect", {}, out.result, member)) await signoutLeaver(env, member);
  return out;
}

/** R4: an ask's or a draft's answer naming `SIGNIN_TOKEN_REFUSED` (at the top level or in `result`) for `member`'s
 *  held sign-in: `ai-accounts.subscriptionTokenRefused` drops it (the store's `signintokenrefused`). Answers whether it
 *  was asked; never changes the answer it reads, never throws.
 *  @param {{member: string | null | undefined, answer: unknown, store: AskStore}} args
 *  @returns {Promise<boolean>} */
export async function tokenRefusedSeen({ member, answer, store }) {
  const b = isObject(answer) ? answer : null;
  /** @type {(x: Json | undefined) => boolean} */
  const refusedHere = (x) => isRecord(x) && x.ok === false && codeOf(x) === TOKEN_REFUSED;
  if (!member || !b || !(refusedHere(b) || refusedHere(b.result))) return false;
  await ask(store, `${STORE_ROUTES.refused}?by=${encodeURIComponent(member)}`);
  return true;
}

/** `op=signintrace` (R5; its handler, named as the op): on a test instance the trace's last lines, as the store's `signintraceread` answers them;
 *  elsewhere `SIGNINTRACE_NOT_TEST` and nothing asked. Who reaches the op is admission's (an administrator's session).
 *  @param {{env: DoorEnv | null | undefined, store: AskStore}} args
 *  @returns {Promise<DoorAnswer>} */
export async function signintrace({ env, store }) {
  /* DEC-49 REGION is-signintrace-test-instance
     C-69.7 (`answer-envelope`'s DISPATCH_CHECKS row, K3143): the one site of the code (K231). */
  if (!testInstanceOf(env))
    return { status: 403, body: { ok: false, reason: "SIGNINTRACE_NOT_TEST", detail: localize("signin-door.index.the_sign_in_trace_is", "the sign-in trace is kept only on a test instance of Civicsmith, and your team's Civicsmith is not one. Nothing was read.") } };
  /* END DEC-49 REGION is-signintrace-test-instance */
  const out = await ask(store, STORE_ROUTES.traceRead, { method: "GET" });
  if (out.refused || !out.answered) return unreadAnswer("signintrace", out, undefined);
  return answerOf(200, isRecord(out.result) ? out.result : { ok: true, lines: [] });
}
