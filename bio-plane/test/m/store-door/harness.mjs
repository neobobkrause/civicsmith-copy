/* store-door's test harness: `cloudflare:workers`, which a module this door routes to imports (`src/queuestate.mjs`) and
   plain node cannot resolve, answered by an in-thread resolve hook with a stand-in `DurableObject` class; and `quietly`,
   which runs a call with `console.error` captured, so R6's log line is read rather than printed. Nothing else is stubbed;
   every test drives the module at its interface. */
import { registerHooks } from "node:module";
/** @import { ExistenceReader } from "../../../src/store-door/dispatch.mjs" */

/** What node's module loader hands a resolve hook beside the specifier (module.html, "Hooks"): read here by no member.
 *  @typedef {{readonly parentURL?: string}} ResolveContext */
/** What a resolve hook answers: the module's URL, and whether the chain stops here. @typedef {{url: string, shortCircuit?: boolean}} Resolved */
/**
 * The store the door is asked over, as `dispatch(req, store)` reads it: the route map for the request (R1; the URL with
 * the headers' credentials handed on, the parsed body, and the ask's grant, R9, R11), and, each read only where a request
 * needs it, membership for a read naming a project (R2; a store whose requests never name one need not hand it, as the
 * door's own `DoorStore` states), the object's own name and `actions`' hold reader at a purge (R4), and the grant's read
 * log (R11).
 * @typedef {Object} DoorStore
 * @property {(url: URL, body: unknown, grant: string | null) => {readonly [op: string]: () => unknown}} routes
 * @property {() => DoorMembership} [membership]
 * @property {() => unknown} [namespace]
 * @property {(args: {bundleId: string | null}) => unknown} [purgeHeld]
 * @property {(entry: {grant: string, op: string, args: {readonly [name: string]: unknown}, answer: unknown, viewer: string | undefined}) => unknown} [logRead]
 */
/** membership as the door's R2 asks it: the sight index's setting for an id, then C-70.1's existence answer (the door's
 *  own `ExistenceReader`). @typedef {ExistenceReader} DoorMembership */
/** A request's method, headers and body, as a test asks the door (the rest of a request's init, which no test sets, as
 *  `Request` takes it). @typedef {{method?: string, headers?: {readonly [name: string]: string}, body?: string | Uint8Array | ArrayBuffer | ArrayBufferView | Blob | ReadableStream | URLSearchParams | null, signal?: AbortSignal, redirect?: string}} DoorInit */
/** A value JSON text parses to. @typedef {null | boolean | number | string | JsonList | JsonObject} Json */
/** A JSON object, member by member. @typedef {{readonly [member: string]: Json}} JsonObject */
/** A JSON list. @typedef {Json[]} JsonList */
/** The door's answer as a test reads it: the status, and the body parsed as JSON, always an object as the door builds it
 *  (R1's envelope, R4's and R6's refusals, a route's own refusal). @typedef {{status: number, json: JsonObject}} DoorReply */

registerHooks({
  /** @param {string} spec @param {ResolveContext} ctx @param {(spec: string, ctx: ResolveContext) => Resolved} next @returns {Resolved} */
  resolve(spec, ctx, next) {
    if (spec === "cloudflare:workers")
      return { url: "data:text/javascript,export class DurableObject{constructor(c,e){this.ctx=c;this.env=e}};export const env={};",
               shortCircuit: true };
    return next(spec, ctx);
  },
});

/** This module's door, `dispatch.mjs`, loaded after the hook above. */
export const D = await import("../../../src/store-door/dispatch.mjs");
/** A correlation id as R6 mints it: a UUID, lower-case hex. @type {RegExp} */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Runs `fn` with `console.error` captured; answers its value and the lines logged.
 *  @template T @param {() => Promise<T> | T} fn @returns {Promise<{value: T, logged: string[]}>} */
export async function quietly(fn) {
  /** @type {string[]} */
  const logged = [];
  const orig = console.error;
  console.error = (/** @type {unknown[]} */ ...a) => logged.push(a.join(" "));
  try { return { value: await fn(), logged }; } finally { console.error = orig; }
}

/** Asks the door at `path`, with `init` (method, body, headers); answers the status and the parsed answer.
 *  @param {DoorStore} store @param {string} path @param {DoorInit} [init] @returns {Promise<DoorReply>} */
export async function go(store, path, init) {
  /** @type {Response} */
  const r = await D.dispatch(new Request(`http://do/${path}`, init), store);
  return { status: r.status, json: /** @type {JsonObject} this module's own answer, a JSON object as the door builds it */ (await r.json()) };
}
