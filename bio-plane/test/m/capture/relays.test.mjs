/* capture R64 (N339, N349, K421, K444): the three handlers that relay a store answer (`linksOp`, `archiveLookupOp`,
   `acquireOp`; `knockOp`'s relay is `doorbell`'s since T42) answer the store's own refusal with its status, code and
   sentence, and only a reply that is no answer as the silence, carrying the store's correlation id when it gave one.
   The control plane's helpers are stand-ins that behave as its R23, R25 and R30 state them (`doAnswer`, `storeSilent`, `storeRefusal`); each relay is
   exercised with `storeRefusal` handed in and without it (the plane's door hands it; a caller handing only
   `{json, storeSilent, doAnswer}`, as the retired legacy-index's did, is still answered alike), and the answers must
   be the same. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { linksOp, archiveLookupOp, acquireOp, relayUnanswered } from "../../../src/capture/ops.mjs";
/** @import { ReplyValue, ReplyRecord, StoreRead, CaptureStub, DoAnswer, JsonReply, StoreSilent, StoreRefusal } from "../../../src/capture/ops.mjs" */
/** The control plane's helpers as a relay is handed them. @typedef {{json: JsonReply<Response>, storeSilent: StoreSilent<Response>, storeRefusal?: StoreRefusal<Response>, doAnswer: DoAnswer}} Handed */

/** What `v.<path…>` reads, as a plain read gives it; reading through null or undefined fails the test, as the plain read throws.
 *  @param {unknown} v @param {...string} path @returns {unknown} */
const pick = (v, ...path) => path.reduce((/** @type {unknown} */ o, k) => {
  if (o === null || o === undefined) return assert.fail(`cannot read ${k} of ${String(o)}`);
  return Reflect.get(Object(o), k);
}, v);
/** Whether `v` is JSON as parsed: text, a number, a boolean, null, or a list or record of such (what `json()` answers always is).
 *  @param {unknown} v @returns {v is ReplyValue} */
const isReply = (v) => v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean" ||
  (Array.isArray(v) ? v.every(isReply) : typeof v === "object" && Object.values(v).every(isReply));
/** @param {ReplyValue} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
/** @param {string} op @param {string} error */
const storageAbsent = (op, error) => json({ ok: false, reason: "EVIDENCE_STORAGE_NOT_CONFIGURED", op, error }, 503);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/* control-plane R23, R25: a reply with `ok: false` below 500 is the store's own refusal, `refused` with its `reply`;
   at 500 or above it is a silence, carrying the correlation of the store's own STORE_INTERNAL_ERROR only. */
/** @param {Promise<Response> | Response} res the reply, or its promise as a relay hands it @returns {Promise<StoreRead>} */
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
  const correlation = out.reason === "STORE_INTERNAL_ERROR" && typeof out.correlation === "string" && UUID.test(out.correlation)
    ? out.correlation : undefined;
  return correlation ? { answered: false, result: undefined, correlation } : { answered: false, result: undefined };
};
/* control-plane R25, R30: the silence names the op and never echoes the store's envelope (its `error` is a stack). */
/** @param {string} op @param {string | undefined} [correlation] */
const storeSilent = (op, correlation = undefined) =>
  json({ ok: false, reason: "STORE_DID_NOT_ANSWER", code: "STORE_DID_NOT_ANSWER", op, detail: "the store did not answer", correlation }, 502);
/** @param {StoreRead} out @param {ReplyRecord} [extra] */
const storeRefusal = (out, extra = {}) => {
  const reply = out.reply ?? assert.fail("a refusal carries the store's reply");
  return json(Object.assign({}, reply.body, extra), reply.status);
};

const CORRELATION = "0f8fad5b-d9cb-469f-a165-70867728950e";
const STACK = "Error: boom\n    at Store.fetch (store.mjs:10:5)";
/** @param {ReplyValue} body @param {number} status */
const stub = (body, status) => ({ calls: 0, async fetch() { this.calls++; return json(body, status); } });

/* Each relay, called as the control plane calls it, answering a Response. */
/** A relay as the control plane calls it. @typedef {(store: CaptureStub, h: Handed) => Promise<Response | undefined>} Relay */
/** @type {{links: Relay, archivelookup: Relay, acquire: Relay}} */
const RELAYS = {
  links: (store, h) => linksOp(new URL("https://p/?op=links&address=https://t.example/u"), store, { ...h, viewer: "class:admin" }),
  archivelookup: (store, h) => archiveLookupOp(new Request("https://p/?op=archivelookup", { method: "POST", body: JSON.stringify({ address: "https://t.example/d" }) }),
                                               new URL("https://p/?op=archivelookup"), store, h),
  acquire: async (store, h) => (await acquireOp(new Request("https://p/?op=acquire", { method: "POST", body: JSON.stringify({ locator: "https://t.example/d" }) }),
                                                { CAPTURES: { put() {}, get() {} } }, store,
                                                { ...h, storageAbsent, cls: "member", member: true, sessMember: "m1", storeName: "bio" })).response,
};
/** @type {{"with storeRefusal": Handed, "without it": Handed}} */
const handed = { "with storeRefusal": { json, storeSilent, storeRefusal, doAnswer }, "without it": { json, storeSilent, doAnswer } };
/** @param {Response | undefined} r */
const read = async (r) => { assert.ok(r, "the relay answers a Response"); return { status: r.status, text: await r.text() }; };

test("R64 (N339): each relay answers the store's own refusal (ok false below 500) with the store's status, code and sentence, never as STORE_DID_NOT_ANSWER, whether or not storeRefusal is handed", async () => {
  /** @type {Array<[ReplyValue, number]>} */
  const refusals = [
    // fixtures-contract: store-door store-replies
    [{ ok: false, reason: "BAD_JSON", error: "the body is not JSON" }, 400],
    // fixtures-contract: answer-envelope door-helpers
    [{ ok: false, reason: "UNKNOWN_OP", code: "UNKNOWN_OP", error: "unknown op: links", translation: "t" }, 404],
    [{ ok: false, error: "unknown op: acquire" }, 404],
  ];
  for (const [name, relay] of Object.entries(RELAYS))
    for (const [label, h] of Object.entries(handed))
      for (const [body, status] of refusals) {
        const store = stub(body, status);
        const r = await read(await relay(store, h));
        assert.equal(store.calls, 1, `${name}: the store was asked`);
        assert.equal(r.status, status, `${name} ${label}: the store's status`);
        assert.deepEqual(JSON.parse(r.text), body, `${name} ${label}: the store's code and sentence, as the store gave them`);
      }
});

test("R64: a relay handed storeRefusal answers through it, and its answer is byte for byte the one composed without it", async () => {
  for (const [name, relay] of Object.entries(RELAYS)) {
    /** @type {number[]} */
    const seen = [];
    /** @param {StoreRead} out */
    const spy = (out) => { seen.push((out.reply ?? assert.fail("a refusal carries the store's reply")).status); return storeRefusal(out); };
    // fixtures-contract: store-door store-replies
    const body = { ok: false, reason: "BAD_JSON", error: "the body is not JSON" };
    const via = await read(await relay(stub(body, 400), { json, storeSilent, storeRefusal: spy, doAnswer }));
    const own = await read(await relay(stub(body, 400), { json, storeSilent, doAnswer }));
    assert.deepEqual(seen, [400], `${name}: the refusal went through storeRefusal once`);
    assert.deepEqual(via, own, `${name}: the same answer either way`);
  }
});

test("R64 (N349): a reply that is no answer is 502 STORE_DID_NOT_ANSWER naming the op: a 500 with a stack carries no stack; the store's STORE_INTERNAL_ERROR carries its correlation id, and one without an id gets no correlation key", async () => {
  for (const [name, relay] of Object.entries(RELAYS))
    for (const [label, h] of Object.entries(handed)) {
      const stack = await read(await relay(stub({ ok: false, error: STACK }, 500), h));
      const sb = JSON.parse(stack.text);
      assert.deepEqual([stack.status, pick(sb, "reason"), pick(sb, "op")], [502, "STORE_DID_NOT_ANSWER", name], `${name} ${label}: a 500 is a silence`);
      assert.ok(!stack.text.includes("Store.fetch") && !("error" in Object(sb)), `${name} ${label}: no stack`);
      assert.equal("correlation" in Object(sb), false, `${name} ${label}: no correlation where the store gave none`);
      // fixtures-contract: store-door store-replies
      const withId = JSON.parse((await read(await relay(stub({ ok: false, reason: "STORE_INTERNAL_ERROR", correlation: CORRELATION }, 500), h))).text);
      assert.deepEqual([pick(withId, "reason"), pick(withId, "op"), pick(withId, "correlation")], ["STORE_DID_NOT_ANSWER", name, CORRELATION], `${name} ${label}: the store's correlation`);
      const noId = await read(await relay(stub({ ok: false, reason: "STORE_INTERNAL_ERROR" }, 500), h));
      assert.equal(noId.status, 502);
      assert.equal("correlation" in Object(JSON.parse(noId.text)), false, `${name} ${label}: no correlation key without an id`);
      for (const bad of [{ fetch: async () => new Response("not json", { status: 200 }) }, { fetch: async () => { throw new Error("down"); } },
                         stub({ ok: false, reason: "BAD_JSON" }, 503)]) {
        const s = await read(await relay(bad, h));
        assert.deepEqual([s.status, pick(JSON.parse(s.text), "reason")], [502, "STORE_DID_NOT_ANSWER"], `${name} ${label}: no answer is a silence`);
      }
    }
});

test("R64: relayUnanswered answers null for an answer, so an answered store's result is still the relay's own to answer", async () => {
  const out = await doAnswer(json({ ok: true, result: { x: 1 } }));
  assert.equal(relayUnanswered(out, "links", { json, storeSilent, storeRefusal }), null);
  const answered = await RELAYS.links({ fetch: async () => json({ ok: true, result: { count: 0 } }) }, handed["without it"]);
  assert.ok(answered, "the relay answers a Response");
  const links = await answered.json();
  assert.deepEqual(links, { ok: true, count: 0 });
});
