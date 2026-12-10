/* control-plane's test harness: the module loaded under plain node, a fake `env` whose `STORE` is shaped like a Durable
   Object namespace and records every inner request, and a driver that calls `makeFetch(hooks)`'s `fetch` and reads the
   answer. Plane's `src/plane/store.mjs` (the class some suites construct) imports `cloudflare:workers`, which plain
   node cannot resolve, so the one specifier is answered here by an in-thread resolve hook with a stand-in
   `DurableObject` class; nothing else is stubbed and no shared helper is touched. Every test drives the module at its
   interface. */
import "./register-declared.mjs";
import { registerHooks } from "node:module";
import { createHash, webcrypto } from "node:crypto";
import assert from "node:assert/strict";
/** @import { StoreAnswer } from "../../../src/answer-envelope/index.mjs" */

/** What node's module loader hands a resolve hook beside the specifier (module.html, "Hooks"): read here by no member.
 *  @typedef {{readonly parentURL?: string}} ResolveContext */
/** What a resolve hook answers: the module's URL, and whether the chain stops here. @typedef {{url: string, shortCircuit?: boolean}} Resolved */

/** A value JSON text parses to. @typedef {null | boolean | number | string | JsonList | JsonObject} Json */
/** A JSON object, member by member. @typedef {{readonly [member: string]: Json}} JsonObject */
/** A JSON list. @typedef {Json[]} JsonList */
/** A value sent as JSON text: a JSON value whose members may be absent (undefined, which the text leaves out).
 *  @typedef {null | boolean | number | string | undefined | SendList | SendObject} Sendable */
/** An object sent as JSON. @typedef {{readonly [member: string]: Sendable}} SendObject */
/** A list sent as JSON. @typedef {Sendable[]} SendList */
/** Text by name: a query's parameters, or a request's headers. @typedef {{readonly [name: string]: string}} Named */
/**
 * An inner request the module made of the store, as the fake namespace records it: the name of the object it was asked
 * of, the route (the path without its slash), the address, the query's parameters, the body parsed as JSON (its text
 * where it is not JSON; null where there is none), the method, and the headers.
 * @typedef {Object} StoreCall
 * @property {string} ns
 * @property {string} route
 * @property {URL} url
 * @property {Named} params
 * @property {Json} body
 * @property {string} method
 * @property {Named} headers
 */
/** A store's own answer to an inner request in place of the fake's (a falsy answer lets the fake's run).
 *  @typedef {(call: StoreCall) => Response | null | undefined | false | Promise<Response | null | undefined | false>} StoreAnswerer */
/** What `get` is handed beside the id: the object's location hint (G83). @typedef {{readonly locationHint?: string}} StubOptions */
/** One `get()` of the namespace: the id, its options as handed (none: undefined), and the stack it was asked from.
 *  @typedef {{id: string, opts: StubOptions | undefined, at: string | undefined}} StubGet */
/** A request's init as a stub's `fetch` takes it. @typedef {{method?: string, headers?: Headers | Named, body?: string | Uint8Array | ArrayBuffer | ReadableStream | null}} StubInit */
/** A stub of the store, as the fake namespace hands one. @typedef {{fetch: (input: string | URL | Request, init?: StubInit) => Promise<Response>}} FakeStub */
/**
 * The fake Durable Object namespace: the id of a name is the name itself; `get` records itself and hands a stub that
 * records each request and answers it.
 * @typedef {Object} FakeNamespace
 * @property {(name: string) => string} idFromName
 * @property {(id: string, opts?: StubOptions) => FakeStub} get
 */
/**
 * The fake Worker environment: the four door tokens and the version (each absent where `omit` names it), the inner
 * requests recorded (the op's own; the public window's, R21; the security tally's, R22), the namespace's `get`s, the
 * store's namespace, and any binding a test adds.
 * @typedef {Object} EnvMembers
 * @property {string} [ADMIN_TOKEN]
 * @property {string} [MEMBER_TOKEN]
 * @property {string} [PROBE_TOKEN]
 * @property {string} [DAEMON_TOKEN]
 * @property {string} [VERSION]
 * @property {StoreCall[]} calls
 * @property {StoreCall[]} windowCalls
 * @property {StoreCall[]} countCalls
 * @property {StubGet[]} gets
 * @property {FakeNamespace} STORE
 */
/** The fake env, with any further binding a test sets on it by name. @typedef {EnvMembers & {[binding: string]: unknown}} FakeEnv */
/**
 * What `makeEnv` is given: the session rows by their 64-hex token, the credential rows by their `aik-` value, an
 * answerer that may override any route, the members to leave out of the env, and the group's public identity.
 * @typedef {Object} EnvOptions
 * @property {{readonly [token: string]: JsonObject}} [sessions]
 * @property {{readonly [aik: string]: JsonObject}} [creds]
 * @property {StoreAnswerer | null | undefined} [answer]
 * @property {readonly string[] | undefined} [omit]
 * @property {JsonObject | null | undefined} [group]
 */
/**
 * A session row, as `founder` and `member` make one: the role, the capabilities, whether it administers, whether it is
 * the root of trust, the handle, and any further member a test adds.
 * @typedef {{role: string, capabilities: string[], administer: boolean, rootOfTrust: boolean, handle: string, readonly [member: string]: Json}} SessionRow
 */
/**
 * A machine credential's row, as `cred` makes one: its token id, principal, the ops it may write, whether revoked, the
 * store it is confined to, its task scope, and any further member a test adds.
 * @typedef {{tokenId: string, principal: string, writes: string[], revoked: boolean, confinedTo: string | null, taskScope: string, readonly [member: string]: Json}} CredRow
 */
/** What the door hands a test's hook, as the hooks here read it: the op asked and, for a gated op, its class.
 *  @typedef {{readonly op: string, readonly cls?: string | undefined}} HookContext */
/** What reached a recording hook: its kind (`public`, `gated`, `group`), the op, the class, the store and projection.
 *  @typedef {{kind: string, op?: string, cls?: string | undefined, ns?: string, projection?: string}} HookEntry */
/**
 * The hooks `defaultHooks` makes: the log of what reached them; `publicOp`, which answers every public op (ok, naming
 * it); `gatedOp`, which declines so the generic forward runs; and instance-setup's public read of the group.
 * @typedef {Object} DefaultHooks
 * @property {HookEntry[]} log
 * @property {(ctx: HookContext) => Promise<Response>} publicOp
 * @property {(ctx: HookContext) => Promise<undefined>} gatedOp
 * @property {(env: {STORE: FakeNamespace}, storeName: string, projection: string) => Promise<StoreAnswer>} publicInstanceGroup
 */
/**
 * What `call` asks the door: the op, the credential and where it travels (`header`, `query`, `body`), the query's
 * parameters (a `secret` among them moves to the body of a POST unless `secretIn` is `query`), the method, the body
 * (a text as given, any other JSON value as its JSON), the path, further headers, the hooks `makeFetch` is made with
 * (`defaultHooks()` when none), and the platform's `request.cf`.
 * @typedef {Object} CallOptions
 * @property {string | undefined} [op]
 * @property {string | undefined} [token]
 * @property {{readonly [name: string]: string | number | boolean | null}} [params]
 * @property {string} [method]
 * @property {Sendable} [body]
 * @property {string} [path]
 * @property {Named} [headers]
 * @property {object} [hooks]
 * @property {string} [tokenIn]
 * @property {string} [secretIn]
 * @property {JsonObject | null} [cf]
 */
/** The door's answer as a test reads it: the status, the headers, the raw text, and the text parsed as JSON (null
 *  where it is not JSON). @typedef {{status: number, headers: Headers, text: string, json: Json}} CallReply */
/**
 * What `world` is given: the capabilities of its sessions, the ops ann's agent may write, more sessions and credentials
 * beside its own, and `makeEnv`'s answerer, members to leave out and group.
 * @typedef {Object} WorldOptions
 * @property {string[]} [caps]
 * @property {string[]} [writes]
 * @property {{readonly [token: string]: JsonObject}} [sessions]
 * @property {{readonly [aik: string]: JsonObject}} [creds]
 * @property {StoreAnswerer | null} [answer]
 * @property {readonly string[]} [omit]
 * @property {JsonObject | null} [group]
 */
/**
 * A standard world: its env, the session tokens (the founder, ann, and bare bea with no capability), and the agent
 * credentials (ann's, a revoked one, one confined to `scratch`, and the AI class's).
 * @typedef {Object} World
 * @property {FakeEnv} env
 * @property {{founder: string, ann: string, bare: string}} S
 * @property {{ann: string, revoked: string, confined: string, org: string}} A
 */

registerHooks({
  /** @param {string} spec @param {ResolveContext} ctx @param {(spec: string, ctx: ResolveContext) => Resolved} next @returns {Resolved} */
  resolve(spec, ctx, next) {
    if (spec === "cloudflare:workers")
      return { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}};export const env={};",
               shortCircuit: true };
    return next(spec, ctx);
  },
});

/* The door's own names, with the envelope's beside them (answer-envelope, since the split, K1974), as the suites read both. */
export const M = { ...(await import("../../../src/answer-envelope/index.mjs")), ...(await import("../../../src/control-plane/index.mjs")) };
export const O = await import("../../../src/op-declarations/index.mjs");
export const { makeFetch } = M;
export const { OPS, SESSION_OPS, NEEDS } = O;

/** The SHA-256 of a value's text, as hex. @param {Json | undefined} s @returns {string} */
export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
/** 32 random bytes as 64 hex digits. @returns {string} */
export const hex64 = () => Array.from(webcrypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
/** A fresh agent credential's value. @returns {string} */
export const aik = () => `aik-${hex64()}`;

/* The stamp fields R17 names: the query ones and the body ones. */
/** @type {string[]} */
export const QUERY_STAMPS = ["viewer", "identity", "author", "by", "actor", "who", "origin", "administer"];
/** @type {string[]} */
export const BODY_STAMPS = ["actorIdentity", "actorViewer", "actorMemberId", "ownerMemberId", "assistantPrincipal",
                            "migrationReplay"];
/** @type {string} */
export const FORGED = "member:forged-by-caller";

/** @param {Sendable} result @param {number} [status] @returns {Response} */
const ok = (result, status = 200) => new Response(JSON.stringify({ ok: true, result }), { status });

/** A member of a JSON value as a plain read gives it: an object's own member, and none of a text, number, flag or list
 *  (a list's members are read through `listOf`); a read of null or nothing throws, as a plain read does.
 *  @param {Json | undefined} v @param {string} k @returns {Json | undefined} */
export function at(v, k) {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${k}')`);
  return typeof v === "object" && !Array.isArray(v) ? v[k] : undefined;
}
/** A JSON value read as the object a test relies on it being. @param {Json | undefined} v @returns {JsonObject} */
export function obj(v) {
  assert.ok(v !== null && typeof v === "object" && !Array.isArray(v), `an object: ${JSON.stringify(v)}`);
  return v;
}
/** A JSON value read as the list a test relies on it being. @param {Json | undefined} v @returns {JsonList} */
export function listOf(v) {
  assert.ok(Array.isArray(v), `a list: ${JSON.stringify(v)}`);
  return v;
}
/** A JSON value read as the text a test relies on it being. @param {Json | undefined} v @returns {string} */
export function str(v) {
  assert.ok(typeof v === "string", `a text: ${JSON.stringify(v)}`);
  return v;
}

/** A fake env. `sessions` maps a 64-hex session token to its session row; `creds` maps an `aik-` value to its credential
 *  row (looked up by SHA-256, as the module asks). `answer(call)` may return a Response to override any route.
 *  @param {EnvOptions} [options] @returns {FakeEnv} */
export function makeEnv({ sessions = {}, creds = {}, answer = null, omit = [], group = null } = {}) {
  /** @type {StoreCall[]} */
  const calls = [];
  /* every `get()` of the namespace: the id it was given and its options (G83: a location hint is the second argument) */
  /** @type {StubGet[]} */
  const gets = [];
  /* admission R21: the public ops' window, asked of bio's store before the op; kept apart from the op's own calls */
  /** @type {StoreCall[]} */
  const windowCalls = [];
  /* admission R22 (K2166): the security tally's counts, written through the store's internal `securitycount` after a
     refusal is composed; kept apart from the op's own calls, as the window's are */
  /** @type {StoreCall[]} */
  const countCalls = [];
  const bySha = new Map(/** @type {Array<[string, JsonObject]>} */ ([]));
  for (const [v, c] of Object.entries(creds)) bySha.set(sha(v), c);
  /** @type {FakeEnv} */
  const env = {
    ADMIN_TOKEN: hex64(), MEMBER_TOKEN: hex64(), PROBE_TOKEN: hex64(), DAEMON_TOKEN: hex64(), VERSION: "9.8.7",
    calls, windowCalls, countCalls, gets,
    STORE: {
      idFromName(n) { return n; },
      get(id, opts) {
        gets.push({ id, opts, at: new Error().stack });
        return {
          async fetch(input, init) {
            const req = input instanceof Request ? input : new Request(String(input), init);
            const u = new URL(req.url);
            const text = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
            /** @type {Json} */
            let body = null;
            /* the module's own request to its store (R2: its own channel), read as the JSON it sends */
            try { body = text ? /** @type {Json} the module's own request body, JSON as it writes it */ (JSON.parse(text)) : null; } catch { body = text; }
            const route = u.pathname.slice(1);
            /** @type {StoreCall} */
            const call = { ns: id, route, url: u, params: Object.fromEntries(u.searchParams), body, method: req.method,
                           headers: Object.fromEntries(req.headers) };
            if (route === "securitycount") { countCalls.push(call); return ok({ ok: true, counted: true }); }
            if (route === "doorwindow") { windowCalls.push(call); if (answer) { const r = await answer(call); if (r) return r; } return ok({ source: "src-test" }); }
            calls.push(call);
            if (answer) { const r = await answer(call); if (r) return r; }
            /* admission R6, R20 (K2038): a lookup's credential travels in a header, as store-door R9 hands it on */
            if (route === "session") return ok({ session: sessions[String(req.headers.get("x-bio-session") ?? u.searchParams.get("t"))] ?? null });
            if (route === "aicredentiallook") {
              const shaOf = req.headers.get("x-bio-credential-sha") ?? u.searchParams.get("sha");
              const c = shaOf === null ? undefined : bySha.get(shaOf);
              return ok(c ? { found: true, credential: c } : { found: false });
            }
            if (route === "groupidentitypublic" || route === "instancegrouppublic")
              return ok(group ?? { slug: null });
            if (route === "claim") return ok({ ok: true, claimed: true });
            /* (T47; admission R25, credentials R71 (2)) the re-ask window, open by default: a test that wants it shut
               answers `reauthdue` itself */
            if (route === "reauthdue") return ok({ due: null });
            return ok({ ok: true, echo: route });
          },
        };
      },
    },
  };
  for (const k of omit) delete env[k];
  return env;
}

/* Callers. */
/** The founder's session row. @param {string[]} [caps] @returns {SessionRow} */
export const founder = (caps = []) => ({ role: "admin", capabilities: caps, administer: true, rootOfTrust: true, handle: "founder" });
/** A member's session row, with any further member given. @param {string} id @param {string[]} [caps] @param {JsonObject} [extra] @returns {SessionRow} */
export const member = (id, caps = [], extra = {}) => ({ role: `member:${id}`, capabilities: caps, administer: false,
                                                        rootOfTrust: false, handle: id, ...extra });
/** An agent credential's row, with any member given in place of its default. @param {JsonObject} [extra] @returns {CredRow} */
export const cred = (extra = {}) => ({ tokenId: "agent-1", principal: "member:ann", writes: [], revoked: false,
                                       confinedTo: null, taskScope: "t", ...extra });

/** The members a JSON value spreads into an object: an object's own, a list's by index, none of anything else.
 *  @param {Sendable} v @returns {SendObject} */
const membersOf = (v) => (v && typeof v === "object" ? (Array.isArray(v) ? Object.fromEntries(Object.entries(v)) : v) : {});

/** Drive the Worker entry. Returns status, headers, raw text and parsed JSON (null if not JSON). The credential is sent as
 *  R59 (admission R20) has it, in an `Authorization: Bearer` header; `tokenIn: "query"` sends it in the address instead
 *  (T35's deprecated form), `tokenIn: "body"` as a JSON body's `token`.
 *  @param {FakeEnv} env @param {CallOptions} [options] @returns {Promise<CallReply>} */
export async function call(env, { op, token, params = {}, method = "GET", body, path = "/api", headers = {},
                                  hooks, tokenIn = "header", secretIn = "body", cf = null } = {}) {
  const u = new URL(`https://plane.example${path}`);
  if (op !== undefined) u.searchParams.set("op", op);
  if (token !== undefined && tokenIn === "query") u.searchParams.set("token", token);
  if (token !== undefined && tokenIn === "header") headers = { authorization: `Bearer ${token}`, ...headers };
  if (token !== undefined && tokenIn === "body") body = { ...membersOf(body), token };
  /* R59 (R20, R44; admission R20): a review or template grant's secret goes in the JSON body of a POST, unless the address
     form (T35's deprecated one) is asked for with `secretIn: "query"` */
  if (Object.hasOwn(params, "secret") && secretIn === "body") {
    const { secret, ...rest } = params;
    params = rest;
    method = "POST";
    body = secret === undefined ? { ...membersOf(body) } : { ...membersOf(body), secret };
  }
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  const init = body === undefined ? { method, headers } : { method, headers, body: typeof body === "string" ? body : JSON.stringify(body) };
  const fetch = makeFetch(hooks ?? defaultHooks());
  const request = new Request(u, init);
  /* Cloudflare's `request.cf` (its `country`), as the platform sets it */
  if (cf) Object.defineProperty(request, "cf", { value: cf });
  const res = await fetch(request, env);
  const text = await res.text();
  /** @type {Json} */
  let json = null;
  /* the door's own answer (R2, case 6: this module's own channel), read as the JSON it writes */
  try { json = /** @type {Json} the door's own answer, JSON as it writes it */ (JSON.parse(text)); } catch { json = null; }
  return { status: res.status, headers: res.headers, text, json };
}

/* Hooks that record what reached them: every public op is answered by `publicOp` (ok, naming the op), and `gatedOp`
   declines so the generic forward runs. */
/** @param {HookEntry[]} [log] @returns {DefaultHooks} */
export function defaultHooks(log = []) {
  return {
    log,
    async publicOp(ctx) { log.push({ kind: "public", op: ctx.op }); return M.json({ ok: true, publicOp: ctx.op }); },
    async gatedOp(ctx) { log.push({ kind: "gated", op: ctx.op, cls: ctx.cls }); return undefined; },
    /* instance-setup's public read, as plane's hooks hand it over: the store's projection, opened through doAnswer */
    async publicInstanceGroup(env, storeName, projection) {
      log.push({ kind: "group", ns: storeName, projection });
      return M.doAnswer(env.STORE.get(env.STORE.idFromName(storeName)).fetch(`http://do/${projection}`));
    },
  };
}

/** The inner requests that are not the credential lookups (session, aicredentiallook) or admission's re-ask read (reauthdue).
 *  @param {FakeEnv} env @returns {StoreCall[]} */
export const opCalls = (env) => env.calls.filter((c) => c.route !== "session" && c.route !== "aicredentiallook"
                                                   && c.route !== "reauthdue");

/** A standard world: every kind of caller. @param {WorldOptions} [opts] @returns {World} */
export function world(opts = {}) {
  const allCaps = opts.caps ?? ["contribute", "publish", "create_projects"];
  const S = { founder: hex64(), ann: hex64(), bare: hex64() };
  const A = { ann: aik(), revoked: aik(), confined: aik(), org: aik() };
  const sessions = {
    [S.founder]: founder(allCaps),
    [S.ann]: member("ann", allCaps),
    [S.bare]: member("bea", []),
    ...(opts.sessions || {}),
  };
  const creds = {
    [A.ann]: cred({ tokenId: "agent-ann", principal: "member:ann", writes: opts.writes ?? [] }),
    [A.revoked]: cred({ tokenId: "agent-old", revoked: true, revokedAt: "2026-09-01", revokedBy: "ann" }),
    [A.confined]: cred({ tokenId: "agent-sandbox", confinedTo: "scratch" }),
    [A.org]: cred({ tokenId: "agent-org", principal: "class:ai" }),
    ...(opts.creds || {}),
  };
  const env = makeEnv({ sessions, creds, answer: opts.answer, omit: opts.omit, group: opts.group });
  return { env, S, A };
}

/** A refusal as the module answers one: status, `ok:false`, the code as `reason` and `code`, its C-number, a sentence.
 *  @param {CallReply} r @param {number} status @param {string} code @param {string} check */
export function refused(r, status, code, check) {
  assert.equal(r.status, status, `${code}: ${r.text.slice(0, 300)}`);
  assert.equal(r.json !== null && typeof r.json === "object" && !Array.isArray(r.json) ? r.json.ok : undefined, false);
  const json = obj(r.json);
  assert.equal(json.reason, code);
  assert.equal(json.code, code);
  assert.equal(json.check, check);
  assert.equal(typeof json.translation, "string");
  assert.ok(str(json.translation).length > 0);
  assert.equal(r.headers.get("access-control-allow-origin"), "*");
}
