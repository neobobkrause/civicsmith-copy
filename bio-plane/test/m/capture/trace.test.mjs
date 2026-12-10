/* capture R99 (T51; K4234; plane R55): the door's `trace`, handed to the `acquire` op in process, reaches the store's
   acquire as the header `x-civicsmith-trace` (never in the query or the body), so the object can hold that acquire's
   timings under it (plane #44). At the module's interface through `captureOp`, the door's call, with a store stub that
   records the request it is sent. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { captureOp } from "../../../src/capture/ops.mjs";
import { unreached } from "./fixture.mjs";

/** @import { OpEnv, Answered, Handlers } from '../../../src/capture/ops.mjs' */
/** @param {unknown} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/* control-plane R23, R25: as `relays.test.mjs` states them: a reply with `ok: false` below 500 is the store's own refusal */
/** @param {Promise<Response>} res @returns {Promise<Answered>} */
const doAnswer = async (res) => {
  /** @type {Response | null} */
  let r = null;
  /** @type {unknown} */
  let out = null;
  try { r = await res; out = await r.json(); } catch { out = null; }
  if (!out || typeof out !== "object" || Array.isArray(out)) return { answered: false };
  const reply = { status: typeof r?.status === "number" ? r.status : 200, body: out };
  if ("ok" in out && out.ok === true) {
    /* the envelope this module's own Durable Object answered: decoded here, as the control plane's reader decodes it */
    const result = /** @type {{status?: number, body?: unknown} & {[k: string]: unknown} | undefined} */ ("result" in out ? out.result : undefined);
    if (result === undefined) return { answered: true, reply };
    return { answered: true, result, reply };
  }
  if ("ok" in out && out.ok === false && reply.status < 500) return { answered: false, refused: true, reply };
  return { answered: false };
};
// fixtures-contract: answer-envelope door-helpers
/** @param {string} op */
const storeSilent = (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", code: "STORE_DID_NOT_ANSWER", op }, 502);
/** @param {string} op */
const storageAbsent = (op) => json({ ok: false, reason: "EVIDENCE_STORAGE_NOT_CONFIGURED", op }, 503);
/* the arm checks only that `put` is a function; nothing of the bucket is called */
/** @type {OpEnv} */
const env = { CAPTURES: { async put() {}, async get() { return null; }, async head() { return null; } } };
const TRACE = "trace_7f3a9c21";

/* a store that records each request it is sent and answers a refusal, so the arm ends before any reading */
/** @typedef {{url: string, headers: {[k: string]: string}, body: string | undefined}} Sent */
const recordingStore = () => {
  /** @type {Sent[]} */
  const sent = [];
  /** @param {string} url @param {{method?: string, headers?: {[k: string]: string}, body?: string}} [init] */
  const fetch = async (url, init = {}) => { sent.push({ url: String(url), headers: init.headers ?? {}, body: init.body }); return json({ ok: false, reason: "X", code: "X" }, 400); };
  return { sent, fetch };
};
/** @param {{trace?: unknown}} [extra] @returns {Handlers} */
const handlerParts = (extra = {}) => ({ json, storeSilent, doAnswer, storageAbsent, cls: "member", member: true, sessMember: "member:ann",
                                        storeName: "bio", requiredArgument: unreached("requiredArgument"), key: unreached("key"), readAcquired: unreached("readAcquired"),
                                        trace: extra.trace });
const acquireReq = () => new Request("https://p/?op=acquire", { method: "POST", body: JSON.stringify({ locator: "https://t.example/d" }) });
const url = new URL("https://p/?op=acquire");

test("R99 (T51; K4234): the acquire op sends the door's trace given as the x-civicsmith-trace header of the store's acquire, and in neither its query nor its body", async () => {
  const store = recordingStore();
  await captureOp("acquire", acquireReq(), url, env, () => store, handlerParts({ trace: TRACE }));
  assert.equal(store.sent.length, 1);
  const first = store.sent[0];
  assert.ok(first !== undefined);
  const { url: sentUrl, headers, body } = first;
  assert.equal(headers["x-civicsmith-trace"], TRACE, "the door's trace reaches the store's acquire");
  assert.equal(sentUrl.includes(TRACE), false, "the trace is not in the query");
  assert.equal(String(body).includes(TRACE), false, "the trace is not in the body");
});

test("R99 (T51; K4234): with no trace handed in, or one that is not a printable string, the store's acquire carries no trace header (control)", async () => {
  for (const trace of [undefined, null, "", "has a space", "x".repeat(201), 42]) {
    const store = recordingStore();
    await captureOp("acquire", acquireReq(), url, env, () => store, handlerParts({ trace }));
    assert.equal(store.sent.length, 1, `one request for ${JSON.stringify(trace)}`);
    const first = store.sent[0];
    assert.ok(first !== undefined);
    assert.equal(Object.hasOwn(first.headers, "x-civicsmith-trace"), false, `no header for ${JSON.stringify(trace)}`);
  }
});
