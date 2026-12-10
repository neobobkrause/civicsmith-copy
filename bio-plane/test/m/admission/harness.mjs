/* admission's test harness: a fake `env` whose `STORE` is shaped like a Durable Object namespace and records every
   inner request, the reader the door passes in (`doAnswer`'s contract: `{answered, result, correlation?}`), the
   callers, and a `gate` driver that runs the gates in the door's order (R1, R20's address gate, R17/R19's query gate,
   R6's lookup, R2, R3, then `admit` and R12) and answers the first refusal, silence or admission. Every test drives the module at its interface. */
import { createHash, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
/** @import { AdmissionEnv, AiCredential, AiPresented, Caller, DoAnswer, GateRefusal, GatedSpec, PresentedCredential, SessionTables,
 *    Silence, StoreRead, StoreResult, NamespaceUnknown, NamespacePinned, NamespaceConfined, CredentialInAddress, AdmitRefusal,
 *    OperatorTokenCannotGovern, GroupIdentityNeedsSession } from "../../../src/admission/index.mjs" */
/** @import { AdmissionWindow, TableDeclarer } from "../../../src/admission/window.mjs" */
/** @import { DoorbellContext, DoorbellEnv, DoorbellSql, DoorbellStorage } from "../../../src/doorbell/index.mjs" */
/** @import { TableEntry } from "../../../src/record-core/index.mjs" */
const { doorbellOf } = await import("../../../src/doorbell/index.mjs");

export const A = await import("../../../src/admission/index.mjs");
export const C = await import("../../../src/admission/checks.mjs");
export const O = await import("../../../src/op-declarations/index.mjs");

/** @param {string | null | undefined} s @returns {string} */
export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
/** @returns {string} */
export const hex64 = () => randomBytes(32).toString("hex");
/** @returns {string} */
export const aik = () => `aik-${hex64()}`;
export const PLACES = /\b(oakland|alameda|berkeley|california|san francisco|bay area|emeryville|contra costa)\b/i;

/* The door's reader of a store reply, by its contract (control-plane R23, R25): `ok: true` is an answer; anything
   else, unreadable included, is not, and the store's internal error carries its correlation id. The envelope is this
   file's fake store's own (or a test's own `answer`), so it is decoded here: its `result` is the route's, read by the
   gates as admission's `StoreResult`. */
/** @param {Promise<Response>} res @returns {Promise<StoreRead>} */
export async function doAnswer(res) {
  /** @type {Response | null} */
  let r = null;
  /** @type {unknown} */
  let out = null;
  try { r = await res; out = await r.json(); } catch { out = null; }
  if (!out || typeof out !== "object" || Array.isArray(out)) return { answered: false, result: undefined };
  if ("ok" in out && out.ok === true)
    return { answered: true, result: /** @type {StoreResult | undefined} decoded: the fake store's own envelope */ ("result" in out ? out.result : undefined) };
  if ("correlation" in out && typeof out.correlation === "string") return { answered: false, result: undefined, correlation: out.correlation };
  return { answered: false, result: undefined };
}

/** The store's envelope around `result`, which this fake relays unread. @param {unknown} result @returns {Response} */
const ok = (result) => new Response(JSON.stringify({ ok: true, result }));

/* credentials' REAUTH_DUE answer as its `reauthDue` gives it (its R66, R71 (2)): its check id, read from its checks; the
   sentence is credentials' and this module relays it unread, so a fixture stands for it */
const { ACCOUNT_CHECKS } = await import("../../../src/credentials/checks.mjs");
export const REAUTH_DUE_ANSWER = Object.freeze({ ok: false, reason: "REAUTH_DUE", code: "REAUTH_DUE",
  check: ACCOUNT_CHECKS.REAUTH_DUE.check, translation: "credentials' sentence, relayed as it gives it",
  detail: "this act asks for the password again, and it was not given in the last 5 minutes. Nothing was changed." });

/** One of the four binding tokens a world may leave out. @typedef {"ADMIN_TOKEN" | "MEMBER_TOKEN" | "PROBE_TOKEN" | "DAEMON_TOKEN"} BindingName */
/**
 * One inner request as the fake store records it: the store's id (as `idFromName` gave it), the route, the query, the
 * address, the method, the body (parsed; null for none or unreadable), its text and its `x-bio-` headers.
 * @typedef {Object} StoreCall
 * @property {unknown} ns
 * @property {string} route
 * @property {{[name: string]: string}} params
 * @property {string} href
 * @property {string} method
 * @property {unknown} body
 * @property {string} raw
 * @property {{[name: string]: string}} headers
 */
/**
 * What the fake store's `fetch` reads of a request's options when it is handed an address in place of a request: its
 * method, its body when a text, and its headers.
 * @typedef {{readonly method?: string, readonly body?: unknown, readonly headers?: Headers | {[name: string]: string}}} StoreInit
 */
/** A test's own answer for a route, or none (falsy) for the fake's own. @typedef {(call: StoreCall) => Response | null | undefined | Promise<Response | null | undefined>} StoreAnswer */
/**
 * A session row the fake store relays unread as credentials' `session` answers one; the fake itself reads only
 * `locked` and `reauthUntil` (for `reauthdue`), and a test may hand a malformed row on purpose.
 * @typedef {{readonly role?: unknown, readonly locked?: unknown, readonly reauthUntil?: unknown, readonly capabilities?: unknown,
 *   readonly administer?: unknown, readonly rootOfTrust?: unknown, readonly handle?: unknown}} SessionStandIn
 */
/** Session rows by their 64-hex token. @typedef {{readonly [token: string]: SessionStandIn}} SessionRows */
/** Agent credential rows by their `aik-` value. @typedef {{readonly [value: string]: AiCredential}} CredentialRows */
/**
 * The fake env: admission's `AdmissionEnv`, its four binding tokens (each may be left out) and the inner requests made.
 * @typedef {AdmissionEnv & {ADMIN_TOKEN?: string, MEMBER_TOKEN?: string, PROBE_TOKEN?: string, DAEMON_TOKEN?: string,
 *   readonly calls: StoreCall[]}} TestEnv
 */
/**
 * @typedef {Object} EnvAsk
 * @property {SessionRows} [sessions]
 * @property {CredentialRows} [creds]
 * @property {StoreAnswer | null | undefined} [answer]
 * @property {readonly BindingName[] | undefined} [omit]
 */

/** A fake env. `sessions` maps a 64-hex token to its session row; `creds` maps an `aik-` value to its credential row
 *  (looked up by SHA-256, as the module asks). Each inner request is recorded with its route, query, body and `x-bio-`
 *  headers. `answer(call)` may return a Response to override a route.
 *  @param {EnvAsk} [asked] @returns {TestEnv} */
export function makeEnv({ sessions = {}, creds = {}, answer = null, omit = [] } = {}) {
  /** @type {StoreCall[]} */
  const calls = [];
  const bySha = new Map(Object.entries(creds).map(([v, c]) => [sha(v), c]));
  /** @type {TestEnv} */
  const env = {
    ADMIN_TOKEN: hex64(), MEMBER_TOKEN: hex64(), PROBE_TOKEN: hex64(), DAEMON_TOKEN: hex64(),
    calls,
    STORE: {
      idFromName(n) { return n; },
      get(id) {
        return {
          /** @param {Request | string} input @param {StoreInit} [init] @returns {Promise<Response>} */
          async fetch(input, init) {
            const isReq = typeof input === "object" && input !== null && typeof input.url === "string";
            const u = new URL(isReq ? input.url : String(input));
            const method = (isReq ? input.method : init?.method) || "GET";
            /** @type {string | null} */
            let raw = null;
            try { raw = isReq ? await input.clone().text() : (typeof init?.body === "string" ? init.body : null); } catch { raw = null; }
            /** @type {unknown} */
            let body = null;
            try { body = raw ? JSON.parse(raw) : null; } catch { body = null; }
            const hs = isReq ? input.headers : new Headers(init?.headers || {});
            const headers = Object.fromEntries([...hs].filter(([k]) => k.startsWith("x-bio-")));
            /** @type {StoreCall} */
            const call = { ns: id, route: u.pathname.slice(1), params: Object.fromEntries(u.searchParams), href: u.href,
                           method, body, raw: raw ?? "", headers };
            calls.push(call);
            if (answer) { const r = await answer(call); if (r) return r; }
            /* store-door's hand-over (its R9, K2038): `x-bio-session` reaches credentials' map as `t`,
               `x-bio-credential-sha` as `sha`, on the in-process URL; the request's own address carries neither */
            const HAND = { t: "x-bio-session", sha: "x-bio-credential-sha" };
            /** @param {"t" | "sha"} k @returns {string | null} */
            const arg = (k) => headers[HAND[k]] ?? null;
            /* a missing header names the row keyed "null", as indexing by null does */
            if (call.route === "session") return ok({ session: sessions[String(arg("t"))] ?? null });
            /* (T47) credentials' `reauthDue` by the internal route its R71 (2) is asked through (K3084): null while the
               session named is unlocked and its `reauthUntil` is ahead, else its REAUTH_DUE row (ACCOUNT_CHECKS') */
            if (call.route === "reauthdue") {
              const s = sessions[String(arg("t"))];
              return ok({ due: s && s.locked !== true && Number(s.reauthUntil) > Date.now() ? null : REAUTH_DUE_ANSWER });
            }
            if (call.route === "aicredentiallook") {
              const named = arg("sha");
              const c = named === null ? undefined : bySha.get(named);
              return ok(c ? { found: true, credential: c } : { found: false });
            }
            return ok({ ok: true });
          },
        };
      },
    },
  };
  for (const k of omit) delete env[k];
  return env;
}

/**
 * A session row as credentials answers one, with the role's halves the tests read; it is neither locked nor holds a
 * re-ask window until a test sets one beside it.
 * @typedef {{role: string, capabilities: readonly string[], administer: boolean, rootOfTrust: boolean, handle: string,
 *   readonly locked?: undefined, readonly reauthUntil?: undefined}} SessionFixture
 */
/** @param {readonly string[]} [caps] @returns {SessionFixture} */
export const founder = (caps = []) => ({ role: "admin", capabilities: caps, administer: true, rootOfTrust: true, handle: "founder" });
/** @param {string} id @param {readonly string[]} [caps] @returns {SessionFixture} */
export const member = (id, caps = []) => ({ role: `member:${id}`, capabilities: caps, administer: false, rootOfTrust: false, handle: id });
/**
 * The members of an agent credential's row a test sets beside the defaults.
 * @typedef {Object} CredentialFields
 * @property {string} [tokenId]
 * @property {string} [principal]
 * @property {string} [taskScope]
 * @property {readonly string[]} [writes]
 * @property {boolean} [revoked]
 * @property {string | null} [revokedAt]
 * @property {string | null} [revokedBy]
 * @property {boolean} [expired]
 * @property {string | null} [expiresAt]
 * @property {string | null} [confinedTo]
 * @property {string | null} [run]
 * @property {string | null} [project]
 */
/** An agent credential's row as credentials' `aiCredentialLook` answers it. @param {CredentialFields} [extra] @returns {AiCredential} */
export const cred = (extra = {}) => ({ tokenId: "agent-1", principal: "member:ann", writes: [], revoked: false,
                                       confinedTo: null, taskScope: "t", ...extra });

/**
 * @typedef {Object} WorldAsk
 * @property {readonly string[]} [caps] the signed-in callers' capabilities
 * @property {SessionRows} [sessions] more sessions
 * @property {CredentialRows} [creds] more agent credentials
 * @property {readonly string[]} [writes] the scope of `K.ann`
 * @property {StoreAnswer | null} [answer]
 * @property {readonly BindingName[]} [omit]
 */
/**
 * @typedef {Object} World
 * @property {TestEnv} env
 * @property {{founder: string, ann: string, bare: string, admin: string}} S
 * @property {{ann: string, revoked: string, confined: string, org: string}} K
 */
/** Every kind of caller: sessions S, agent credentials K, and the four bindings on `env`.
 *  @param {WorldAsk} [opts] @returns {World} */
export function world(opts = {}) {
  const allCaps = opts.caps ?? ["contribute", "publish", "create_projects"];
  const S = { founder: hex64(), ann: hex64(), bare: hex64(), admin: hex64() };
  const K = { ann: aik(), revoked: aik(), confined: aik(), org: aik() };
  /* (T47; R25) each signed-in caller here has given its password again within the window (credentials R66), so an
     act op-declarations' REAUTH_ACTS names reaches the gates the other tests judge; t47.test.mjs drives the window shut */
  const open = { reauthUntil: Date.now() + 60 * 60e3 };
  /** @type {SessionRows} */
  const sessions = { [S.founder]: { ...founder(allCaps), reauthUntil: open.reauthUntil },
                     [S.ann]: { ...member("ann", allCaps), reauthUntil: open.reauthUntil },
                     [S.bare]: { ...member("bea", []), reauthUntil: open.reauthUntil }, ...(opts.sessions || {}),
                     /* an enrolled administrator (R29): a member's session whose roster row reads admin */
                     [S.admin]: { ...member("ada", allCaps), administer: true, reauthUntil: open.reauthUntil } };
  /** @type {CredentialRows} */
  const creds = {
    [K.ann]: cred({ tokenId: "agent-ann", principal: "member:ann", writes: opts.writes ?? [] }),
    [K.revoked]: cred({ tokenId: "agent-old", revoked: true, revokedAt: "2026-09-01", revokedBy: "ann" }),
    [K.confined]: cred({ tokenId: "agent-sandbox", confinedTo: "scratch" }),
    [K.org]: cred({ tokenId: "agent-org", principal: "class:ai" }),
    ...(opts.creds || {}),
  };
  const env = makeEnv({ sessions, creds, answer: opts.answer, omit: opts.omit });
  return { env, S, K };
}

/** The door's `presentedCredential` answer for `token` sent in a JSON body, for the gates called on their own.
 *  @param {string | null | undefined} token @returns {PresentedCredential} */
export const presenting = (token) => A.presentedCredential({ body: token === undefined ? null : { token } });

/** An address's query parameters, by name; an undefined one is left out. @typedef {{readonly [name: string]: string | undefined}} QueryParams */
/** A JSON body's fields, by name. @typedef {{[field: string]: unknown}} BodyFields */
/** @param {QueryParams} [params] @returns {URL} */
export const urlOf = (params = {}) => {
  const u = new URL("https://plane.example/api");
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, v);
  return u;
};

/**
 * @typedef {Object} RequestAsk
 * @property {string | undefined} [token]
 * @property {QueryParams} [params]
 * @property {string} [via] "header", "body" or "query"; any other sends no token
 * @property {string} [method]
 * @property {{readonly [field: string]: unknown}} [extraBody]
 */
/** @typedef {{url: URL, req: Request, body: BodyFields | null}} RequestMade */
/** A request carrying `token`: `via` "header" (`Authorization: Bearer`, the default), "body" (a JSON body's `token`)
 *  or "query" (the address, which R20 refuses). Answers `{ url, req, body }`.
 *  @param {RequestAsk} [asked] @returns {RequestMade} */
export function requestOf({ token, params = {}, via = "header", method = "POST", extraBody = {} } = {}) {
  /** @type {{[name: string]: string | undefined}} */
  const query = { ...params };
  if (via === "query") query.token = token;
  const url = urlOf(query);
  const headers = new Headers();
  if (via === "header" && token !== undefined && token !== null && token !== "") headers.set("authorization", `Bearer ${token}`);
  /** @type {BodyFields | null} */
  let body = null;
  if (method !== "GET") {
    /** @type {BodyFields} */
    const fields = { ...extraBody };
    if (via === "body" && token !== undefined) fields.token = token;
    body = fields;
  }
  const req = body ? new Request(url, { method, headers, body: JSON.stringify(body) }) : new Request(url, { method, headers });
  return { url, req, body };
}

/** Every refusal a gate on the door's way answers. @typedef {NamespaceUnknown | CredentialInAddress | NamespaceConfined | NamespacePinned | AdmitRefusal
 *  | OperatorTokenCannotGovern | GroupIdentityNeedsSession} GateRefusalBody */
/**
 * What `gate` answers: a refusal, a silence, a public op past R1–R3, or an admitted caller.
 * @typedef {{readonly refusal: GateRefusal<GateRefusalBody>, readonly silent?: undefined, readonly public?: undefined,
 *     readonly caller?: undefined, readonly url?: undefined, readonly credential?: undefined}
 *   | {readonly silent: Silence, readonly refusal?: undefined, readonly public?: undefined, readonly caller?: undefined,
 *     readonly url?: undefined, readonly credential?: undefined}
 *   | {readonly public: true, readonly url: URL, readonly credential: PresentedCredential, readonly refusal?: undefined,
 *     readonly silent?: undefined, readonly caller?: undefined}
 *   | {readonly caller: Caller, readonly url: URL, readonly credential: PresentedCredential, readonly refusal?: undefined,
 *     readonly silent?: undefined, readonly public?: undefined}} GateAnswer
 */
/**
 * What `gate` is asked: the op and the token, and the request's parts as `requestOf` takes them; `tables`,
 * `reauthActs` and `background` are handed to `admit` when given.
 * @typedef {Object} GateAsk
 * @property {string} op
 * @property {string | undefined} [token]
 * @property {QueryParams} [params]
 * @property {string} [method]
 * @property {SessionTables | undefined} [tables]
 * @property {string} [via]
 * @property {{readonly [field: string]: unknown}} [extraBody]
 * @property {unknown} [reauthActs]
 * @property {boolean | undefined} [background]
 */
/**
 * `admit`'s request, as its block states it.
 * @typedef {Object} AdmitAsk
 * @property {URL} url
 * @property {AdmissionEnv} env
 * @property {string} op
 * @property {GatedSpec} spec
 * @property {string} [method]
 * @property {AiPresented | null} [presented]
 * @property {DoAnswer} doAnswer
 * @property {SessionTables} [tables]
 * @property {PresentedCredential | null} [credential]
 * @property {unknown} [body]
 * @property {boolean} [background]
 * @property {unknown} [reauthActs]
 */
/** The gates in the door's order, for a request naming `op` with `token` and `params`. Answers one of
 *  `{ refusal }`, `{ silent }`, `{ public: true, url }` (a public op past R1–R3) or `{ caller, url, credential }`.
 *  `via` sends the credential: "header" by default, "body", or "query" (refused by R20's gate).
 *  @param {AdmissionEnv} env @param {GateAsk} asked @returns {Promise<GateAnswer>} */
export async function gate(env, { op, token, params = {}, method = "POST", tables, via = "header", extraBody = {},
                                  reauthActs, background }) {
  const { url, req, body } = requestOf({ token, params, via, method, extraBody });
  const spec = Object.hasOwn(O.OPS, op) ? O.OPS[op] : undefined;
  assert.ok(spec, `test asks an op with a spec: ${op}`);
  const ns = A.namespaceGate(url);
  if (ns) return { refusal: ns };
  const credential = A.presentedCredential({ req, url, body });
  const inAddress = A.credentialAddressGate(url, credential);
  if (inAddress) return { refusal: inAddress };
  A.queryGate(url, op, credential);
  const presented = await A.aiCredentialPresented(url, env, doAnswer, { credential, op });
  if (presented.silent) return { silent: presented.silent };
  const confined = A.confinedNamespaceGate(url, presented.cred);
  if (confined) return { refusal: confined };
  const pinned = A.pinnedNamespaceGate(url, op, spec);
  if (pinned) return { refusal: pinned };
  if (spec.classes === null) return { public: true, url, credential };
  /* the gated spec admit takes: the row's own members, its classes a list here */
  /** @type {GatedSpec} */
  const gated = spec.machineClasses === undefined ? { classes: spec.classes, mutating: spec.mutating }
    : { classes: spec.classes, machineClasses: spec.machineClasses, mutating: spec.mutating };
  /** @type {AdmitAsk} */
  const asked = { url, env, op, spec: gated, method, presented, doAnswer, credential, body };
  if (tables) asked.tables = tables;
  if (reauthActs) asked.reauthActs = reauthActs;
  if (background !== undefined) asked.background = background;
  const a = await A.admit(asked);
  /* admit answers `{refusal}`, `{silent}` or `{caller}`; the first two are answered as they are */
  if (!a.caller) {
    if (a.refusal) return { refusal: a.refusal };
    return { silent: a.silent };
  }
  const fence = A.bearerFence(op, a.caller);
  if (fence) return { refusal: fence };
  return { caller: a.caller, url, credential };
}

/** Session tables of op-declarations' shape, arranged from its own (which are frozen) by `edit(member, admin, decided)`.
 *  @param {(member: Set<string>, admin: Set<string>, decided: {[op: string]: string}) => unknown} edit @returns {SessionTables} */
export function arranged(edit) {
  /** @type {Set<string>} */
  const member = new Set(O.SESSION_OPS.member);
  /** @type {Set<string>} */
  const admin = new Set(O.SESSION_OPS.admin);
  /** @type {{[op: string]: string}} */
  const decided = { ...O.UNATTENDED_BY_DECISION };
  edit(member, admin, decided);
  return { SESSION_OPS: { member, admin }, UNATTENDED_BY_DECISION: decided };
}

/** The members of a refusal's body `refused` reads. @typedef {{readonly ok: boolean, readonly reason: string, readonly code: string, readonly check: string, readonly translation: string}} RefusalBodyRead */
/** A refusal as the module answers one: its status, `ok:false`, the code as `reason` and `code`, its C-number and row's
 *  sentence, and no credential value anywhere in it (R15). Answers the refusal's body, of the kind its gate states.
 *  @template {RefusalBodyRead} B
 *  @param {{readonly refusal?: GateRefusal<B> | null | undefined} | null | undefined} r
 *  @param {number} status @param {string} code @param {string} check
 *  @param {readonly (string | null | undefined)[]} [secrets] @returns {B} */
export function refused(r, status, code, check, secrets = []) {
  assert.ok(r && r.refusal, `${code}: expected a refusal, got ${JSON.stringify(r).slice(0, 300)}`);
  const { status: st, body } = r.refusal;
  assert.equal(st, status, `${code}: ${JSON.stringify(body).slice(0, 300)}`);
  assert.equal(body.ok, false);
  assert.equal(body.reason, code);
  assert.equal(body.code, code);
  assert.equal(body.check, check);
  assert.equal(typeof body.translation, "string");
  assert.ok(body.translation.length > 0);
  const text = JSON.stringify(body);
  for (const s of secrets) if (s) assert.equal(text.includes(s), false, `${code} carries a credential`);
  assert.doesNotMatch(text, PLACES);
  return body;
}

/** The inner requests that are not the credential lookups. @param {{readonly calls: readonly StoreCall[]}} env @returns {StoreCall[]} */
export const opCalls = (env) => env.calls.filter((c) => c.route !== "session" && c.route !== "aicredentiallook"
                                                    && c.route !== "reauthdue");

/* R21's store side (`window.mjs`) over a real SQLite database (node:sqlite): a storage, a record-core stub that registers
   declarations as record-core R21 does, and the doorbell over the same storage (T43; K2708, K2710): `doorbellOf` creates
   its own tables by its declared schema, `knock_key` among them, so the unbound key is the doorbell's instance key (its
   R12). Its `env` is the storage's (`env` here), handed in as the stand-in `capture` doorbell R25 reads `env` from, so
   admission's tests reach nothing of `capture`. */
export const W = await import("../../../src/admission/window.mjs");
/** @typedef {{module: string, entries: TableEntry[]}} Declared */
/**
 * @param {{env?: DoorbellEnv, flushMs?: number | undefined}} [asked] the storage's `env` as capture would hand it, and the
 *   window's write interval
 */
export function storeWorld({ env = {}, flushMs } = {}) {
  const db = new DatabaseSync(":memory:");
  /* node:sqlite judges each binding itself, as the platform's storage does: they are handed on unread and unstated */
  const sql = {
    /** @param {string} q */
    exec(q, ...a) { const st = db.prepare(q); return st.columns().length ? st.all(...a).map((r) => ({ ...r })) : (st.run(...a), []); } };
  /** @type {DoorbellSql} */
  const storageSql = sql;
  /** @type {DoorbellStorage} */
  const storage = { sql: storageSql, /** @template T @param {() => T} fn @returns {T} */ transactionSync(fn) {
    db.exec("SAVEPOINT t");
    try { const r = fn(); db.exec("RELEASE t"); return r; } catch (e) { db.exec("ROLLBACK TO t"); db.exec("RELEASE t"); throw e; }
  } };
  /** @type {DoorbellContext} */
  const ctx = { storage };
  const doorbell = doorbellOf(ctx, { capture: { env } });
  /** @type {Declared[]} */
  const declared = [];
  /** @type {TableDeclarer} */
  const record = { declareTable(module, entries) { declared.push({ module, entries }); return { ok: true }; } };
  const a = W.admissionOf(ctx, { record, flushMs });
  /** @param {unknown} body */
  const ops = (body) => W.admissionOps(a, new URL("http://do/doorwindow"), body);
  const rows = () => { a.flush(); return sql.exec(`SELECT * FROM ${W.DOOR_WINDOW_TABLE} ORDER BY source, bucket`); };
  return { db, sql, ctx, doorbell, declared, record, a, ops, rows };
}

/**
 * @typedef {Object} BridgeAsk
 * @property {StoreAnswer | null} [answer]
 * @property {{readonly KNOCK_FINGERPRINT_KEY?: unknown}} [env] the Worker's bindings beside the fake's
 * @property {SessionRows} [sessions]
 * @property {CredentialRows} [creds]
 */
/** The Worker's env, whose store answers `doorwindow` through the store side's own map (as `store-door` would).
 *  @param {{readonly a: AdmissionWindow}} w `storeWorld`'s answer: its window
 *  @param {BridgeAsk} [asked] */
export function bridged(w, asked = {}) {
  const { answer = null, env = {}, sessions = {}, creds = {} } = asked;
  const e = makeEnv({ sessions, creds, answer: async (call) => {
    if (answer) { const r = await answer(call); if (r) return r; }
    if (call.route !== "doorwindow") return null;
    const route = W.admissionOps(w.a, new URL(call.href), call.body).doorwindow;
    return new Response(JSON.stringify({ ok: true, result: await route() }));
  } });
  return Object.assign(e, env);
}
