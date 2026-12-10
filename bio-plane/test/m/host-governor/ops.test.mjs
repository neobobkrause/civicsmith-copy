/* host-governor's two ops (R18, R19): the handlers at the module's interface over a stand-in store, and then through
   the whole plane (Miniflare, the real Worker and Durable Object), by every token class and every kind of session,
   because who reaches an op is decided where the op is declared. No network: the outbound service answers nothing. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { governorOp, governorOpResponse, governorRoutes, GOVERNOR_OPS } from "../../../src/host-governor/index.mjs";
import { world } from "./fixture.mjs";
/** @import { GovernorBody, GovernorPlane, GovernorRoutes, GovernorStore, HostGovernor, OpAnswer, OpRefused, OpSilent, StateAnswer }
    from "../../../src/host-governor/index.mjs" */

/* ------------------------------------------------------------------ reading what the ops answer
 *
 * The ops' answers, the store's and the plane's are this module's own (R2, case 6): read member by member, as the plain
 * reads they replace read them. */
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** One member of a value that is not null or undefined, as the language reads it for the values JSON holds: an
 *  object's member, a text's length or character, and nothing of a number or a boolean.
 *  @param {unknown} at @param {string | number} k @returns {unknown} */
const member = (at, k) => isMembers(at) ? at[k]
  : typeof at === "string" ? (k === "length" ? at.length : typeof k === "number" ? at[k] : undefined) : undefined;
/** `v.a.b`: a step from null or undefined throws a TypeError, as that read would.
 *  @param {unknown} v @param {...(string | number)} path @returns {unknown} */
const get = (v, ...path) => {
  let at = v;
  for (const k of path) {
    if (at === null || at === undefined) throw new TypeError(`Cannot read properties of ${at} (reading '${k}')`);
    at = member(at, k);
  }
  return at;
};
/** `v?.a`: a step from null or undefined reads undefined. @param {unknown} v @param {string} k @returns {unknown} */
const opt = (v, k) => v === null || v === undefined ? undefined : member(v, k);
/** A list read by item. @typedef {unknown[]} Items */
/** @param {unknown} v @returns {v is Items} */
const isList = (v) => Array.isArray(v);
/** A list the code below calls `what` on; anything else throws a TypeError, as calling it would.
 *  @param {unknown} v @param {string} what @returns {unknown[]} */
const list = (v, what) => {
  if (!isList(v)) throw new TypeError(`${what} is not a function`);
  return v;
};
/** `k in r`, as the language reads it: a value that is no object throws a TypeError. @param {unknown} r @param {string} k
 *  @returns {boolean} */
const has = (r, k) => {
  if (!isMembers(r)) throw new TypeError(`Cannot use 'in' operator to search for '${k}' in ${String(r)}`);
  return k in r;
};
/** `a + b` as the language reads it on JSON values: an object or list is read as its text; then a text on either side
 *  joins them, else both are read as numbers and added. @param {unknown} a @param {unknown} b @returns {string | number} */
const plus = (a, b) => {
  const pa = isMembers(a) ? String(a) : a, pb = isMembers(b) ? String(b) : b;
  return typeof pa === "string" || typeof pb === "string" ? String(pa) + String(pb) : Number(pa) + Number(pb);
};
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). The relay below is the control
   plane's, whose reads carry the store's reply beside host-governor's `StoreRead`, and whose `result` is the store's
   JSON as it came. */
/** @param v */
const unstated = (v) => v;

/** @param {string} q @returns {URL} */
const url = (q) => new URL(`http://x/api/?${q}`);
/** The route a store path names, of the governor's four; any other path names no function, as indexing the routes by
 *  it found none. @param {GovernorRoutes} routes @param {string} name @returns {() => unknown} */
const routeOf = (routes, name) => {
  if (name === "governoradmit" || name === "governorreport" || name === "governorconfig" || name === "governorstate")
    return routes[name];
  throw new TypeError("governorRoutes(...)[where.pathname.slice(1)] is not a function");
};
/** The store's calls, each its path and query and the body it was sent. @typedef {Array<[string, unknown]>} StoreCalls */
/* A stand-in Durable Object stub over a real governor, answering as the plane store does (its route map, `{ok, result}`). */
/** @param {HostGovernor} g @param {StoreCalls} [calls] @returns {GovernorStore} */
const storeOver = (g, calls = []) => ({ async fetch(u, init) {
  const where = new URL(u);
  /** @type {unknown} */
  const parsed = init && init.body ? JSON.parse(init.body) : null;
  calls.push([where.pathname + where.search, parsed]);
  /* The body the op sent is the object it wrote, or none. */
  const body = parsed && typeof parsed === "object" ? parsed : null;
  return Response.json({ ok: true, result: routeOf(governorRoutes(g, where, body), where.pathname.slice(1))() });
} });
/** @type {GovernorStore[]} */
const silent = [{ fetch: async () => { throw new Error("no store"); } }, { fetch: async () => new Response("<html>") },
                { fetch: async () => Response.json({ ok: false }) }];

test("R18: op=governorstate answers {ok: true, hosts} for one host or all, and a store that does not answer is silence", async () => {
  const w = world();
  w.g.governorReport({ host: "b.example", status: 429 });
  w.g.governorAdmit({ host: "a.example" });
  /** @type {StoreCalls} */
  const calls = [];
  const all = await governorOp("governorstate", url("op=governorstate"), storeOver(w.g, calls));
  assert.deepEqual(all, { status: 200, body: { ok: true, hosts: w.g.governorState({}).hosts } });
  assert.deepEqual(list(get(all, "body", "hosts"), "all.body.hosts.map").map((r) => get(r, "host")), ["a.example", "b.example"]);
  const one = await governorOp("governorstate", url("op=governorstate&host=b.example"), () => storeOver(w.g, calls));
  assert.deepEqual(list(get(one, "body", "hosts"), "one.body.hosts.map").map((r) => get(r, "host")), ["b.example"]);
  assert.equal(get(one, "body", "hosts", 0, "last_refusal_status"), 429);
  const none = await governorOp("governorstate", url("op=governorstate&host=zzz.example"), storeOver(w.g));
  assert.deepEqual(none, { status: 200, body: { ok: true, hosts: [] } });
  assert.equal(w.count(), 2);                                         // a read never creates a host
  for (const st of silent) assert.deepEqual(await governorOp("governorstate", url("op=governorstate"), st), { silent: true });
  assert.equal(await governorOp("links", url("op=links"), storeOver(w.g)), null);   // any other op is not this module's
});

test("R19: op=governorconfig refuses NEED_HOST and BAD_APPETITE, sets or clears, and a store that does not answer is silence", async () => {
  const w = world();
  /** @type {StoreCalls} */
  const calls = [];
  const st = storeOver(w.g, calls);
  const need = await governorOp("governorconfig", url("op=governorconfig&appetite_per_min=5"), st);
  assert.equal(get(need, "status"), 400);
  assert.equal(get(need, "body", "reason"), "NEED_HOST");
  for (const bad of ["0", "-4", "abc", "Infinity", "1e999"]) {
    const r = await governorOp("governorconfig", url(`op=governorconfig&host=h.example&appetite_per_min=${bad}`), st);
    assert.equal(get(r, "status"), 400, bad);
    assert.equal(get(r, "body", "reason"), "BAD_APPETITE");
    assert.equal(get(r, "body", "check"), "host-governor.R12");          // the one refusal R12 names, not a second wording
    assert.deepEqual(get(r, "body"), w.g.governorConfig({ host: "h.example", appetite_per_min: bad }));
  }
  assert.deepEqual(calls, []);                                 // nothing reached the store
  assert.equal(w.count(), 0);
  const set = await governorOp("governorconfig", url("op=governorconfig&host=h.example&appetite_per_min=9"), st);
  assert.deepEqual(set, { status: 200, body: { ok: true, configured: true, host: "h.example", appetite_per_min: 9 } });
  assert.equal(get(w.row("h.example"), "appetite_per_min"), 9);
  for (const q of ["op=governorconfig&host=h.example", "op=governorconfig&host=h.example&appetite_per_min="]) {
    w.g.governorConfig({ host: "h.example", appetite_per_min: 9 });
    const cleared = await governorOp("governorconfig", url(q), st);
    assert.deepEqual(get(cleared, "body"), { ok: true, configured: true, host: "h.example", appetite_per_min: null });
    assert.equal(get(w.row("h.example"), "appetite_per_min"), null);
  }
  for (const s of silent)
    assert.deepEqual(await governorOp("governorconfig", url("op=governorconfig&host=h.example&appetite_per_min=3"), s), { silent: true });
});

/* R27: the relay the control plane hands (`control-plane` R23, R25, R30), as its `doAnswer`, `storeRefusal`, `storeSilent`
   and `json` answer, so the caller below composes the reply the plane would send. */
/** @param {unknown} body @param {number} [status] @returns {Response} */
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** The store's reply as the relay keeps it. @typedef {{ status: number, body: Members }} RelayReply */
/** What the relay read of one store call.
 * @typedef {Object} RelayRead
 * @property {boolean} answered
 * @property {unknown} result
 * @property {RelayReply} [reply]
 * @property {boolean} [refused]
 * @property {string} [correlation]
 */
/** @param {Promise<Response>} res @returns {Promise<RelayRead>} */
const doAnswer = async (res) => {
  /** @type {Response | null} */
  let r = null;
  /** @type {unknown} */
  let out = null;
  try { r = await res; out = await r.json(); } catch { out = null; }
  if (!isMembers(out) || Array.isArray(out)) return { answered: false, result: undefined };
  const status = get(r, "status");
  const reply = { status: typeof status === "number" ? status : 200, body: out };
  if (out.ok === true) return { answered: true, result: out.result, reply };
  if (out.ok === false && reply.status < 500) return { answered: false, refused: true, result: undefined, reply };
  const named = out.correlation;
  const correlation = out.reason === "STORE_INTERNAL_ERROR" && typeof named === "string" && UUID.test(named)
    ? named : undefined;
  if (correlation) return { answered: false, result: undefined, correlation };
  return { answered: false, result: undefined };
};
/** The reply a read kept; none throws the TypeError reading its body did. @param {RelayRead} out @returns {RelayReply} */
const replyOf = (out) => {
  if (out.reply === undefined) throw new TypeError("Cannot read properties of undefined (reading 'body')");
  return out.reply;
};
/** @param {RelayRead} out @param {Members} [extra] @returns {Response} */
const storeRefusal = (out, extra = {}) => json({ ...replyOf(out).body, ...extra }, replyOf(out).status);
/** @param {string} op @param {string | undefined} [correlation] @returns {Response} */
const storeSilent = (op, correlation = undefined) =>
  json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op, detail: "this instance could not consult its own record", correlation }, 502);
/** The Worker's reply, which this suite's relay makes a Response; none throws the TypeError reading its status did.
 *  @param {object | null} r @returns {Response} */
const replied = (r) => {
  if (r instanceof Response) return r;
  throw new TypeError(`Cannot read properties of ${String(r)} (reading 'status')`);
};
/** What a relayed call came back as: the handler's answer, and the Worker's reply's status and body.
 * @typedef {{ g: OpAnswer | OpRefused | OpSilent | null, status: number, body: unknown }} Relayed */
/* The Worker's arm, `governorOpResponse`, with the plane's relay handed as the control plane hands it; `g` is what
   `governorOp` answered under the same relay, so each reply is checked against the handler's answer too. */
/** @param {string} op @param {string} q @param {GovernorStore | (() => GovernorStore)} store @param {RelayRead[]} [opened]
 *  @returns {Promise<Relayed>} */
const relayed = async (op, q, store, opened = []) => {
  /** @param {Promise<Response>} res */
  const spy = async (res) => { const out = await doAnswer(res); opened.push(out); return out; };
  const res = await governorOpResponse(op, url(q), store,
                                       { json, doAnswer: unstated(spy), storeRefusal: unstated(storeRefusal), storeSilent });
  const g = await governorOp(op, url(q), store, { doAnswer: unstated(doAnswer), storeRefusal: unstated(storeRefusal) });
  const reply = replied(res);
  return { g, status: reply.status, body: await reply.json() };
};
/** @param {number} status @param {unknown} body @returns {GovernorStore} */
const stubStore = (status, body) => ({ fetch: async () => (typeof body === "string" ? new Response(body, { status })
                                                                                   : Response.json(body, { status })) });
/** @type {Array<[string, string]>} */
const RELAYS = [["governorstate", "op=governorstate"], ["governorstate", "op=governorstate&host=h.example"],
                ["governorconfig", "op=governorconfig&host=h.example&appetite_per_min=4"],
                ["governorconfig", "op=governorconfig&host=h.example"]];

test("R27: behind each relay, the store's own refusal (ok: false below 500) is answered with its status, code and sentence", async () => {
  // fixtures-contract: store-door store-replies
  for (const [op, q] of RELAYS) {
    /** @type {Array<[number, unknown]>} */
    const replies = [[400, { ok: false, reason: "BAD_JSON", detail: "the request body is not valid JSON" }],
                     [400, { ok: false, error: "unknown op: governorstate" }],
                     [409, { ok: false, reason: "NOT_ELIGIBLE", code: "NOT_ELIGIBLE", translation: "words" }]];
    for (const [status, body] of replies) {
      /** @type {RelayRead[]} */
      const opened = [];
      const r = await relayed(op, q, stubStore(status, body), opened);
      assert.equal(get(r.g, "refused"), true, `${q} ${status}`);
      assert.equal(r.status, status, q);
      assert.deepEqual(r.body, body, q);                 // the store's envelope, nothing added and nothing lost
      assert.equal(opened.length, 1, q);                  // read through the plane's doAnswer, once
      assert.equal(get(opened[0], "refused"), true, q);
    }
  }
});

test("R27: a reply that is no answer is STORE_DID_NOT_ANSWER, with the store's correlation id when it gave one and never its stack", async () => {
  const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
  for (const [op, q] of RELAYS) {
    // the store's catch at 500: silence, the stack never relayed (control-plane R30), no correlation key
    const stack = { ok: false, error: "Error: boom\n    at Store.fetch (store.mjs:1:1)" };
    const s = await relayed(op, q, stubStore(500, stack));
    assert.equal(s.status, 502, q);
    assert.equal(get(s.body, "reason"), "STORE_DID_NOT_ANSWER", q);
    assert.equal(get(s.body, "op"), op, q);
    assert.doesNotMatch(JSON.stringify(s.body), /boom|store\.mjs|at Store/, q);
    assert.equal(has(s.body, "correlation"), false, q);
    assert.deepEqual(s.g, { silent: true }, q);
    // the store's internal error with a correlation id: carried on
    const c = await relayed(op, q, stubStore(500, { ok: false, reason: "STORE_INTERNAL_ERROR", correlation: id }));
    assert.deepEqual([c.status, get(c.body, "reason"), get(c.body, "correlation")], [502, "STORE_DID_NOT_ANSWER", id], q);
    assert.deepEqual(c.g, { silent: true, correlation: id }, q);
    // without one (or with one that is not an id): no correlation key
    // fixtures-contract: store-door store-replies
    for (const body of [{ ok: false, reason: "STORE_INTERNAL_ERROR" }, { ok: false, reason: "STORE_INTERNAL_ERROR", correlation: "x" }]) {
      const n = await relayed(op, q, stubStore(500, body));
      assert.deepEqual([n.status, get(n.body, "reason"), has(n.body, "correlation")], [502, "STORE_DID_NOT_ANSWER", false], q);
    }
    // no reply at all, a reply that is not JSON, a JSON reply that is no envelope, a store call that throws at once
    // (`{ok: false}` below 500 is the store's refusal, R23, relayed above, not a silence)
    /** @type {GovernorStore[]} */
    const stores = [...silent.slice(0, 2), stubStore(200, "<html>"), stubStore(200, [1, 2]),
                    { fetch: () => { throw new Error("thrown before any reply"); } }];
    for (const st of stores) {
      const x = await relayed(op, q, st);
      assert.deepEqual([x.status, get(x.body, "reason"), has(x.body, "correlation")], [502, "STORE_DID_NOT_ANSWER", false], q);
      assert.deepEqual(x.g, { silent: true }, q);
    }
  }
});

test("R27, R18, R19: with the relay handed, an answer is answered as before, and the governor's own R12 inside it at 400", async () => {
  const w = world();
  w.g.governorReport({ host: "b.example", status: 429 });
  /** @type {RelayRead[]} */
  const opened = [];
  const all = await relayed("governorstate", "op=governorstate", storeOver(w.g), opened);
  assert.deepEqual([all.status, all.body], [200, { ok: true, hosts: w.g.governorState({}).hosts }]);
  assert.deepEqual(await governorOp("governorstate", url("op=governorstate"), () => storeOver(w.g),
                                   { doAnswer: unstated(doAnswer), storeRefusal: unstated(storeRefusal) }),
                   { status: 200, body: { ok: true, hosts: w.g.governorState({}).hosts } });
  const set = await relayed("governorconfig", "op=governorconfig&host=h.example&appetite_per_min=9", storeOver(w.g), opened);
  assert.deepEqual([set.status, set.body], [200, { ok: true, configured: true, host: "h.example", appetite_per_min: 9 }]);
  assert.equal(get(w.row("h.example"), "appetite_per_min"), 9);
  assert.equal(opened.length, 2);
  assert.ok(opened.every((o) => o.answered === true));
  // an answer carrying the governor's own refusal is an answer: relayed at 400, never as the store's refusal or a silence
  /** @type {GovernorStore} */
  const inBand = { fetch: async () => Response.json({ ok: true, result: w.g.governorConfig({ host: "h.example", appetite_per_min: -1 }) }) };
  const r = await relayed("governorconfig", "op=governorconfig&host=h.example&appetite_per_min=4", inBand);
  assert.deepEqual([r.status, get(r.body, "reason"), get(r.body, "check")], [400, "BAD_APPETITE", "host-governor.R12"]);
  // the refusals decided before the store is asked never reach it
  /** @type {GovernorStore} */
  const untouched = { fetch: async () => { throw new Error("asked the store"); } };
  assert.equal(get((await relayed("governorconfig", "op=governorconfig&appetite_per_min=4", untouched)).body, "reason"), "NEED_HOST");
  assert.equal(get((await relayed("governorconfig", "op=governorconfig&host=h.example&appetite_per_min=0", untouched)).body, "reason"), "BAD_APPETITE");
  assert.equal(await governorOp("links", url("op=links"), untouched, { doAnswer: unstated(doAnswer), storeRefusal: unstated(storeRefusal) }), null);
  // a relay missing either function is no relay: the call answers as a caller handing none
  for (const partial of [{ doAnswer }, { storeRefusal }, {}]) {
    const g = await governorOp("governorstate", url("op=governorstate"), stubStore(400, { ok: false, reason: "BAD_JSON" }), unstated(partial));
    assert.deepEqual(g, { silent: true });
  }
});

/* R28: instants a caller might send, in every spelling a reader of `now` would take: far past, far future, text. */
const INSTANTS = ["0", "1", "99999999999999", "-5", "2026-10-12T00:00:00Z", "abc", ""];

test("R28: op=governorstate takes no instant from the request: a `now` or `nowMs` in the query answers as the same request without it, and none reaches the store", async () => {
  const w = world();
  const reported = w.g.governorReport({ host: "held.example", status: 429 });   // held until T0 + 60 s
  const until = "cooloff_until" in reported ? reported.cooloff_until : undefined;
  w.g.governorAdmit({ host: "free.example" });
  w.step(5_000);                                                 // the module's own clock, inside the hold
  for (const hostQ of ["", "&host=held.example", "&host=free.example", "&host=zzz.example"]) {
    /** @type {StoreCalls} */
    const plainCalls = [];
    const plain = await governorOp("governorstate", url(`op=governorstate${hostQ}`), storeOver(w.g, plainCalls));
    const plainRelayed = await relayed("governorstate", `op=governorstate${hostQ}`, storeOver(w.g));
    for (const t of INSTANTS) for (const key of ["now", "nowMs"]) {
      const q = `op=governorstate${hostQ}&${key}=${encodeURIComponent(t)}`;
      /** @type {StoreCalls} */
      const calls = [];
      assert.deepEqual(await governorOp("governorstate", url(q), storeOver(w.g, calls)), plain, q);
      assert.deepEqual(calls, plainCalls, q);                   // the store is asked exactly as without it
      const r = await relayed("governorstate", q, storeOver(w.g));
      assert.deepEqual([r.status, r.body], [plainRelayed.status, plainRelayed.body], q);
    }
    const both = `op=governorstate${hostQ}&now=99999999999999&nowMs=0`;
    assert.deepEqual(await governorOp("governorstate", url(both), storeOver(w.g)), plain, both);
  }
  // the rows are as recorded: the hold a caller's instant would have lapsed is still answered as recorded
  const held = await governorOp("governorstate", url(`op=governorstate&host=held.example&now=${Number(until) + 1}`), storeOver(w.g));
  assert.deepEqual(get(held, "body", "hosts"), [w.row("held.example")]);
});

test("R28: the Durable Object's governorstate route never reads a `now` or `nowMs` from the body or the query, and answers as without them", () => {
  const w = world();
  w.g.governorReport({ host: "held.example", status: 503 });
  w.g.governorAdmit({ host: "free.example" });
  const before = w.g.governorState({}).hosts;
  /** A route's body: the governor's, with the instants a caller might add.
   * @typedef {GovernorBody & { now?: unknown, nowMs?: unknown }} TimedBody */
  /** @param {string} u @param {TimedBody | null} body @returns {StateAnswer} */
  const route = (u, body) => governorRoutes(w.g, new URL(u), body).governorstate();
  /* A body whose instants throw when read: any read of them fails the call. */
  /** @param {TimedBody} fields @returns {TimedBody} */
  const trap = (fields) => {
    const o = { ...fields };
    for (const key of ["now", "nowMs"])
      Object.defineProperty(o, key, { enumerable: true, get() { throw new Error(`R28: the route read the body's \`${key}\``); } });
    return o;
  };
  for (const host of [undefined, "held.example", "free.example", "zzz.example"]) {
    /** @type {TimedBody} */
    const fields = host === undefined ? {} : { host };
    const plain = route("http://x/governorstate", fields);
    assert.deepEqual(route("http://x/governorstate", trap(fields)), plain, String(host));
    for (const t of INSTANTS) {
      assert.deepEqual(route("http://x/governorstate", { ...fields, now: t, nowMs: t }), plain, `${host} ${t}`);
      assert.deepEqual(route("http://x/governorstate", { ...fields, now: Number(t), nowMs: Number(t) }), plain, `${host} ${t}`);
      const hq = host === undefined ? "" : `host=${host}&`;
      assert.deepEqual(route(`http://x/governorstate?${hq}now=${encodeURIComponent(t)}&nowMs=${encodeURIComponent(t)}`, null),
                       route(`http://x/governorstate${host === undefined ? "" : `?host=${host}`}`, null), `${host} ${t} (query)`);
    }
    // the module's own clock moving changes nothing either: the rows judge no instant
    w.step(3_600_000);
    assert.deepEqual(route("http://x/governorstate", fields), plain, `${host}, an hour on`);
  }
  assert.deepEqual(w.g.governorState({}).hosts, before);          // a read, with or without an instant, writes nothing
});

test("R18, R19: the Worker's arm answers exactly the two ops, and null for any other, asking the store nothing", async () => {
  assert.deepEqual([...GOVERNOR_OPS], ["governorstate", "governorconfig"]);
  /** @type {GovernorStore} */
  const untouched = { fetch: async () => { throw new Error("asked the store"); } };
  /** @type {GovernorPlane} */
  const plane = { json, doAnswer: unstated(doAnswer), storeRefusal: unstated(storeRefusal), storeSilent };
  for (const op of ["links", "governoradmit", "governorreport", "", "GOVERNORSTATE"])
    assert.equal(await governorOpResponse(op, url(`op=${op}`), untouched, plane), null, op);
  const w = world();
  w.g.governorReport({ host: "b.example", status: 503 });
  const res = await governorOpResponse("governorstate", url("op=governorstate"), () => storeOver(w.g), plane);
  assert.deepEqual([replied(res).status, await replied(res).json()], [200, { ok: true, hosts: w.g.governorState({}).hosts }]);
});

/* ---- through the whole plane ---- */
const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));   // plane R6's entry (K846)
/** @type {Miniflare | undefined} */
let mf;
/** The plane, once `before` has made it; before then, the TypeError reading a member of it threw.
 *  @param {string} what @returns {Miniflare} */
const planeOf = (what) => {
  if (mf === undefined) throw new TypeError(`Cannot read properties of undefined (reading '${what}')`);
  return mf;
};
/* The few members of Miniflare this suite uses past the op (the tool's description of `miniflare` leaves the
   namespace's kind unresolved): a Durable Object namespace by its binding, a stub by an id from a name, and the stub's
   fetch, whose answer's JSON is read here. */
/** @typedef {{json(): Promise<unknown>}} StubAnswer */
/** @typedef {{fetch(url: string, init: {method: string, body: string}): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => isMembers(v) && typeof v.get === "function" && typeof v.idFromName === "function";
/** The store's namespace, as Miniflare answers it; one that is none throws the TypeError calling it did.
 *  @returns {Promise<Namespace>} */
const storeNamespace = async () => {
  /** @type {unknown} Miniflare's answer, whose kind its description leaves unresolved: guarded below */
  const ns = await planeOf("getDurableObjectNamespace").getDurableObjectNamespace("STORE");
  if (!isNamespace(ns)) throw new TypeError("ns.idFromName is not a function");
  return ns;
};
const T = { admin: "hg-adm", probe: "hg-prb" };
/* The credential travels in the Authorization header, never the address (admission R20, C-38.10). Each request is a
   literal handed straight to dispatchFetch, so no value of an open kind is handed into it (R6). */
/** @param {string} q @param {unknown} [tok] @param {unknown} [body] @returns {Promise<unknown>} */
const call = async (q, tok, body) => {
  const plane = planeOf("dispatchFetch"), at = `http://x/api/?${q}`, sent = JSON.stringify(body ?? {});
  const res = tok === undefined ? await plane.dispatchFetch(at, { method: "POST", body: sent, headers: {} })
    : await plane.dispatchFetch(at, { method: "POST", body: sent, headers: { authorization: `Bearer ${tok}` } });
  /** @type {unknown} */
  const j = await res.json();
  return (j && typeof j === "object" && "result" in j) ? j.result : j;
};
/** The sessions `before` signs in, each the token its sign-in answered.
 * @type {{ ruth?: unknown, gus?: unknown, cai?: unknown, dee?: unknown, founder?: unknown }} */
const S = {};

before(async () => {
  mf = new Miniflare({
    modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
    modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Store", useSQLite: true } },
    r2Buckets: ["CAPTURES", "PUBLISHED"],
    bindings: { ADMIN_TOKEN: T.admin, PROBE_TOKEN: T.probe, VERSION: "test" },
    outboundService() { return new Response("unscripted", { status: 500 }); },
  });
  /* Two enrolled administrators and two ordinary members, then the founder's claim and session (Membership
     Architecture 4.2/4.3: the first two administrators are enrolled before anyone else). Each signs in by its
     handle, the founder's `admin` (membership's sign-in since T47; N1052). */
  /** @param {string} id @param {string} role @param {string[]} capabilities @returns {Promise<unknown>} */
  const enrol = async (id, role, capabilities) => {
    const add = await call(`op=memberadd`, T.admin, { memberId: id, cover: `cover for ${id}`, role, capabilities });
    if (!opt(add, "invite")) throw new Error(`memberadd ${id}: ${JSON.stringify(add)}`);
    const en = await call("op=enroll", undefined, { invite: get(add, "invite"), handle: id, password: `${id}-passphrase-hg` });
    if (!opt(en, "ok")) throw new Error(`enroll ${id}: ${JSON.stringify(en)}`);
    const lg = await call("op=login", undefined, { handle: id, password: `${id}-passphrase-hg` });
    if (!opt(lg, "token")) throw new Error(`login ${id}: ${JSON.stringify(lg)}`);
    return get(lg, "token");
  };
  S.ruth = await enrol("ruth", "admin", ["contribute"]);
  S.gus = await enrol("gus", "admin", ["contribute"]);
  S.cai = await enrol("cai", "member", []);
  S.dee = await enrol("dee", "member", []);   // the member class retired (C-38.11): a member reaches an op by session
  const claimed = await call("op=claim", undefined, { bootstrapToken: T.admin, password: "founder-passphrase-hg" });
  if (!opt(claimed, "ok")) throw new Error(`claim: ${JSON.stringify(claimed)}`);
  const fl = await call("op=login", undefined, { handle: "admin", password: "founder-passphrase-hg" });
  if (!opt(fl, "token")) throw new Error(`founder login: ${JSON.stringify(fl)}`);
  S.founder = get(fl, "token");
});
after(async () => { if (mf) await mf.dispose(); });

test("R18: op=governorstate is reached by the admin and probe classes and by every session, a member's among them", async () => {
  const setup = await call(`op=governorconfig&host=state.example&appetite_per_min=7`, T.admin);
  assert.equal(get(setup, "ok"), true);
  const probeSetup = await call(`op=governorconfig&host=state.example&appetite_per_min=5`, T.probe);
  assert.equal(get(probeSetup, "ok"), true);
  /** @type {Array<[string, unknown, number]>} */
  const callers = [["admin", T.admin, 7], ["another member's session", S.dee, 7], ["probe (its own namespace)", T.probe, 5],
                   ["the founder's session", S.founder, 7], ["an enrolled administrator's session", S.ruth, 7],
                   ["a member's session", S.cai, 7]];
  for (const [who, tok, want] of callers) {
    const r = await call(`op=governorstate&host=state.example`, tok);
    assert.equal(get(r, "ok"), true, `${who}: ${JSON.stringify(r)}`);
    assert.deepEqual(list(get(r, "hosts"), "r.hosts.map").map((h) => [get(h, "host"), get(h, "appetite_per_min")]), [["state.example", want]], who);
    const all = await call(`op=governorstate`, tok);
    assert.equal(get(all, "ok"), true, who);
    assert.ok(list(get(all, "hosts"), "all.hosts.some").some((h) => get(h, "host") === "state.example"), who);
  }
  const anon = await call("op=governorstate&host=state.example");
  assert.equal(get(anon, "ok"), false);                              // no credential, no state
});

test("R19: op=governorconfig is reached by the admin and probe classes and the founder's session alone", async () => {
  /** @param {string} h @returns {Promise<unknown>} */
  const appetiteOf = async (h) => get(get(await call(`op=governorstate&host=${h}`, T.admin), "hosts", 0) || {}, "appetite_per_min") ?? null;
  /** @type {Array<[string, unknown]>} */
  const allowed = [["admin", T.admin], ["the founder's session", S.founder]];
  let n = 11;
  for (const [who, tok] of allowed) {
    const r = await call(`op=governorconfig&host=cfg.example&appetite_per_min=${n}`, tok);
    assert.deepEqual([get(r, "ok"), get(r, "appetite_per_min")], [true, n], `${who}: ${JSON.stringify(r)}`);
    assert.equal(await appetiteOf("cfg.example"), n, who);
    n++;
  }
  const p = await call(`op=governorconfig&host=cfg-probe.example&appetite_per_min=3`, T.probe);
  assert.deepEqual([get(p, "ok"), get(p, "appetite_per_min")], [true, 3]);
  assert.equal(get(await call(`op=governorstate&host=cfg-probe.example`, T.probe), "hosts", 0, "appetite_per_min"), 3);
  /** @type {Array<[string, unknown]>} */
  const refused = [["another member's session", S.dee], ["an enrolled administrator's session", S.ruth],
                   ["another enrolled administrator's session", S.gus], ["a member's session", S.cai]];
  for (const [who, tok] of refused) {
    const r = await call(`op=governorconfig&host=cfg-refused.example&appetite_per_min=2`, tok);
    assert.equal(get(r, "ok"), false, `${who}: ${JSON.stringify(r)}`);
  }
  assert.equal(await appetiteOf("cfg-refused.example"), null);   // nothing a refused caller asked for landed
  const need = await call(`op=governorconfig&appetite_per_min=2`, T.admin);
  assert.deepEqual([get(need, "ok"), get(need, "reason")], [false, "NEED_HOST"]);
  for (const bad of ["0", "-4", "abc"]) {
    const r = await call(`op=governorconfig&host=cfg.example&appetite_per_min=${bad}`, T.admin);
    assert.deepEqual([get(r, "ok"), get(r, "reason"), get(r, "check")], [false, "BAD_APPETITE", "host-governor.R12"], bad);
  }
  assert.equal(await appetiteOf("cfg.example"), 12);
  const cleared = await call(`op=governorconfig&host=cfg.example`, T.admin);
  assert.deepEqual([get(cleared, "ok"), get(cleared, "appetite_per_min")], [true, null]);
  assert.equal(await appetiteOf("cfg.example"), null);
});

test("R18, R14: through the whole plane, a refusal reported to the Durable Object's route is the hold op=governorstate answers (queue-conditions' share)", async () => {
  const ns = await storeNamespace();
  const obj = ns.get(ns.idFromName("bio"));
  /** @param {string} path @param {unknown} body @returns {Promise<unknown>} */
  const route = async (path, body) => get(await (await obj.fetch(`http://x/${path}`, { method: "POST", body: JSON.stringify(body) })).json(), "result");
  const held = await route("governorreport", { host: "held.example", status: 429 });
  assert.deepEqual([get(held, "recorded"), get(held, "refusals"), Number(get(held, "cooloff_ms")) >= 60_000], [true, 1, true]);
  const r = await call(`op=governorstate&host=held.example`, T.admin);
  assert.equal(get(r, "ok"), true);
  assert.deepEqual([get(r, "hosts", 0, "cooloff_until"), get(r, "hosts", 0, "refusals"), get(r, "hosts", 0, "last_refusal_status")],
                   [get(held, "cooloff_until"), 1, 429]);
  assert.equal(get(await route("governoradmit", { host: "held.example" }), "reason"), "cooling_off");
  const again = await call(`op=governorstate&host=held.example`, T.admin);
  assert.deepEqual([get(again, "hosts", 0, "refused_total"), get(again, "hosts", 0, "granted")], [1, 0]);
});

test("R28: through the whole plane, op=governorstate carrying a `now` or `nowMs` in its query or body answers exactly as the same request without it", async () => {
  const ns = await storeNamespace();
  const obj = ns.get(ns.idFromName("bio"));
  const held = get(await (await obj.fetch("http://x/governorreport", { method: "POST",
    body: JSON.stringify({ host: "r28.example", status: 429 }) })).json(), "result");
  assert.equal(get(held, "recorded"), true);
  for (const tok of [T.admin, S.founder, S.cai]) {
    for (const hostQ of ["&host=r28.example", ""]) {
      const plain = await call(`op=governorstate${hostQ}`, tok);
      assert.equal(get(plain, "ok"), true);
      for (const t of ["0", String(plus(get(held, "cooloff_until"), 1)), "99999999999999", "2026-10-12T00:00:00Z", "abc"]) {
        const e = encodeURIComponent(t);
        /** @type {Array<[string, unknown]>} */
        const asks = [[`op=governorstate${hostQ}&now=${e}`, undefined], [`op=governorstate${hostQ}&nowMs=${e}`, undefined],
                      [`op=governorstate${hostQ}`, { now: t, nowMs: t }], [`op=governorstate${hostQ}`, { now: Number(t), nowMs: Number(t) }],
                      [`op=governorstate${hostQ}&now=${e}&nowMs=${e}`, { now: t, nowMs: t }]];
        for (const [q, body] of asks)
          assert.deepEqual(await call(q, tok, body), plain, `${q} ${JSON.stringify(body)}`);
      }
    }
  }
  const one = await call(`op=governorstate&host=r28.example&now=${plus(get(held, "cooloff_until"), 1)}`, T.admin);
  assert.deepEqual([get(one, "hosts", 0, "cooloff_until"), get(one, "hosts", 0, "refusals")], [get(held, "cooloff_until"), 1]);   // as recorded
});
