/* capture R99 (T51; K4234; plane R55): the door's `trace`, handed to the `acquire` op in process, reaches the store's
   acquire as the header `x-civicsmith-trace` (never in the query or the body), so the object can hold that acquire's
   timings under it (plane #44). At the module's interface through `captureOp`, the door's call, with a store stub that
   records the request it is sent. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { captureOp } from "../../../src/capture/ops.mjs";
/** @import { ReplyValue, StoreRead, StorePost, CaptureEnv, CaptureHandlers } from "../../../src/capture/ops.mjs" */

/** @param {ReplyValue} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/* control-plane R23, R25: as `relays.test.mjs` states them: a reply with `ok: false` below 500 is the store's own refusal */
/** Whether `v` is JSON as parsed: text, a number, a boolean, null, or a list or record of such (what `json()` answers always is).
 *  @param {unknown} v @returns {v is ReplyValue} */
const isReply = (v) => v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean" ||
  (Array.isArray(v) ? v.every(isReply) : typeof v === "object" && Object.values(v).every(isReply));
/** @param {Promise<Response>} res @returns {Promise<StoreRead>} */
const doAnswer = async (res) => {
  /** @type {Response | null} */
  let r = null;
  /** @type {ReplyValue} the store's JSON, as parsed */
  let out = null;
  try { r = await res; const parsed = await r.json(); out = isReply(parsed) ? parsed : null; } catch { out = null; }
  if (!out || typeof out !== "object" || Array.isArray(out)) return { answered: false, result: undefined };
  const reply = { status: typeof r?.status === "number" ? r.status : 200, body: out };
  if (out.ok === true) return { answered: true, result: out.result, reply };
  if (out.ok === false && reply.status < 500) return { answered: false, refused: true, result: undefined, reply };
  return { answered: false, result: undefined };
};
// fixtures-contract: answer-envelope door-helpers
/** @param {string} op */
const storeSilent = (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", code: "STORE_DID_NOT_ANSWER", op }, 502);
/** @param {string} op */
const storageAbsent = (op) => json({ ok: false, reason: "EVIDENCE_STORAGE_NOT_CONFIGURED", op }, 503);
const env = /** @type {CaptureEnv} the part these tests use: a bound bucket, its `put` and `get` stubbed */ (/** @type {unknown} */ ({ CAPTURES: { put() {}, get() {} } }));
const TRACE = "trace_7f3a9c21";

/* a store that records each request it is sent and answers a refusal, so the arm ends before any reading */
const recordingStore = () => {
  /** @type {Array<{url: string, headers: {[name: string]: string}, body: string | undefined}>} */
  const sent = [];
  return { sent, fetch: async (/** @type {string} */ url, /** @type {StorePost | undefined} */ init) => { sent.push({ url: String(url), headers: init?.headers ?? {}, body: init?.body }); return json({ ok: false, reason: "X", code: "X" }, 400); } };
};
/** @param {{trace?: unknown}} [extra] */
const handlerParts = (extra = {}) => /** @type {CaptureHandlers<Response>} the part op=acquire reaches before the store's refusal ends it: no requiredArgument, key or reader */ (/** @type {unknown} */ ({
  json, storeSilent, doAnswer, storageAbsent, cls: "member", member: true, sessMember: "member:ann", storeName: "bio", readAcquired: null, ...extra }));
const acquireReq = () => new Request("https://p/?op=acquire", { method: "POST", body: JSON.stringify({ locator: "https://t.example/d" }) });
const url = new URL("https://p/?op=acquire");

test("R99 (T51; K4234): the acquire op sends the door's trace given as the x-civicsmith-trace header of the store's acquire, and in neither its query nor its body", async () => {
  const store = recordingStore();
  await captureOp("acquire", acquireReq(), url, env, () => store, handlerParts({ trace: TRACE }));
  assert.equal(store.sent.length, 1);
  const [first] = store.sent;
  assert.ok(first);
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
    const [first] = store.sent;
    assert.ok(first);
    assert.equal(Object.hasOwn(first.headers, "x-civicsmith-trace"), false, `no header for ${JSON.stringify(trace)}`);
  }
});
