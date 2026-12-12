/* `op=queue`'s door half (R6, R17, R37), moved from the control plane's `src/index.mjs` at T19: driven at its interface
   with the control plane's helpers stood in for (`json`, `doAnswer`, `storeRefusal`, `storeSilent`) and a store stub
   that answers by route, so what reaches the store and what the caller is answered are both observed. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { QUEUE_DOOR_OPS, queueOp, queueFeedOp } from "../../../src/queue/door.mjs";
import { decorate } from "../../../src/affordances.mjs";
/** @import { DoorStamps, DoorStore, DoorBody, DoorEnvelope } from "../../../src/queue/door.mjs" */
/** @import { FeedList, DecoratedFeedList, QueueItem, DecoratedItem, QueueOption } from "../../../src/queue/index.mjs" */
/** @import { QueueRefusal } from "../../../src/queue/checks.mjs" */
/** @import { JsonRecord } from "../../../src/record-core/index.mjs" */

/** What the control plane's `json` writes, as this test's stand-in keeps it. @typedef {{body: DoorBody, status: number}} Written */
/**
 * The control plane's response as this test's helpers write it: what `json` writes, the store's refusal relayed, or a
 * silence with its correlation.
 * @typedef {Written | {refusal: DoorEnvelope} | {silent: string, correlation: string | null}} Reply
 */

/**
 * What `json` wrote, failing loudly where the door relayed a refusal or a silence.
 * @param {Reply | null} r
 * @returns {Written}
 */
function writtenOf(r) {
  if (r === null || !("status" in r)) assert.fail(`not what json writes: ${JSON.stringify(r)}`);
  return r;
}
/**
 * The feed the door wrote into its body, failing loudly where the body holds no list of items.
 * @param {DoorBody} body
 * @returns {JsonRecord | FeedList | DecoratedFeedList | QueueRefusal}
 */
function feedIn(body) {
  const r = body.result;
  if (typeof r !== "object" || r === null || Array.isArray(r) || !("items" in r)) assert.fail(`no feed in the body: ${JSON.stringify(body).slice(0, 300)}`);
  return r;
}
/**
 * A feed's first item, failing loudly where it has none.
 * @param {JsonRecord | FeedList | DecoratedFeedList | QueueRefusal} feed
 * @returns {JsonRecord | QueueItem | DecoratedItem}
 */
function firstItemOf(feed) {
  const items = feed.items;
  if (!Array.isArray(items)) assert.fail(`no items: ${JSON.stringify(feed).slice(0, 300)}`);
  const first = items[0];
  if (typeof first !== "object" || first === null || Array.isArray(first)) assert.fail(`no first item: ${JSON.stringify(feed).slice(0, 300)}`);
  return first;
}

const GATE = { needs: (/** @type {string} */ op) => (op === "linkproject" ? "contribute" : null), mode: () => "session" };

/** A door over a stub store: `answers` maps a route (`queue`) to the envelope `doAnswer` reads. */
function door(answers) {
  /** @type {URL[]} */
  const asked = [];
  /** @type {DoorStore<string>} */
  const store = { fetch: (u) => { asked.push(new URL(u)); return new URL(u).pathname.slice(1); } };
  /** @type {DoorStamps<Reply, string>} */
  const helpers = {
    json: (body, status) => ({ body, status }),
    doAnswer: async (route) => answers[route] ?? { answered: false, correlation: `c-${route}` },
    storeRefusal: (out) => ({ refusal: out }),
    storeSilent: (op, correlation) => ({ silent: op, correlation: correlation ?? null }),
    gate: GATE, storeName: "bio", cls: "admin", member: "alice", viewer: "member:alice",
  };
  return { asked, store, helpers };
}

/** The one item's options, as the store derives them (R12). @type {QueueOption[]} */
const OPTIONS = [{ id: "linkproject", label: "Link", weight: "single" }];
const FEED = { ok: true, member: "alice", limit: 200, item_count: 1, truncated: false,
  items: [{ id: "T-1", class: "OBLIGATION", kind: "authority-undetermined", options: OPTIONS }] };

test("R6, R37, R53: the store is asked for the feed with the control plane's member and viewer, and only limit from the caller: a request's now is not passed on", async () => {
  const d = door({ queue: { answered: true, result: FEED } });
  const url = new URL("http://plane/?op=queue&now=123&limit=7&member=mallory&viewer=class%3Aadmin&store=x");
  const out = await queueOp("queue", url, () => d.store, d.helpers);
  assert.equal(writtenOf(out).status, 200);
  const q = d.asked[0];
  assert.equal(q.pathname, "/queue");
  assert.deepEqual(Object.fromEntries(q.searchParams), { viewer: "member:alice", member: "alice", limit: "7" });
  assert.equal(d.asked.length, 1, "one store call: no actionkinds (R17; K1863)");
  /* A machine credential's stamps: member empty, viewer its class. Absent now and limit are not sent. */
  const m = door({ queue: { answered: true, result: FEED } });
  await queueOp("queue", new URL("http://plane/?op=queue"), () => m.store, { ...m.helpers, member: "", viewer: "class:admin" });
  assert.deepEqual(Object.fromEntries(m.asked[0].searchParams), { viewer: "class:admin", member: "" });
});

test("R17: every option is decorated through affordances.decorate with the gate, in the envelope, with no vocabularies and no actionkinds call", async () => {
  const kinds = ["complaint"];
  const d = door({ queue: { answered: true, result: FEED }, actionkinds: { answered: true, result: { kinds } } });
  // negative control: an actionkinds route is offered and never asked
  const out = writtenOf(await queueFeedOp(new URL("http://plane/?op=queue"), d.store, d.helpers));
  assert.equal(out.status, 200);
  assert.equal(out.body.ok, true);
  assert.equal(out.body.store, "bio");
  assert.equal(out.body.tokenClass, "admin");
  assert.deepEqual(firstItemOf(feedIn(out.body)).options, FEED.items[0].options.map((a) => decorate(a, GATE)));
  assert.equal("vocabularies" in feedIn(out.body), false, "op=affordances publishes them once (K1717, K1863)");
  assert.deepEqual(d.asked.map((u) => u.pathname), ["/queue"]);
  assert.equal(feedIn(out.body).member, "alice");
});

test("R17: a store refusal of the feed is passed through with status 400", async () => {
  const refused = { ok: false, reason: "NO_SUCH_KIND", code: "NO_SUCH_KIND", check: "C-31.2" };
  const d = door({ queue: { answered: true, result: refused } });
  const out = await queueFeedOp(new URL("http://plane/?op=queue"), d.store, d.helpers);
  assert.deepEqual(out, { status: 400, body: { ...refused, ok: false, store: "bio", tokenClass: "admin" } });
  assert.equal(d.asked.length, 1);
});

test("R17 (REC-52): a silence or an envelope refusal is the control plane's own answer, never an empty feed", async () => {
  const url = new URL("http://plane/?op=queue");
  /* The feed unanswered: silent with its correlation. */
  let d = door({});
  assert.deepEqual(await queueFeedOp(url, d.store, d.helpers), { silent: "queue", correlation: "c-queue" });
  assert.equal(d.asked.length, 1);
  /* Answered with nothing: silent, no correlation. */
  d = door({ queue: { answered: true, result: null } });
  assert.deepEqual(await queueFeedOp(url, d.store, d.helpers), { silent: "queue", correlation: null });
  /* The store's envelope refused: relayed. */
  d = door({ queue: { refused: true, reason: "X" } });
  assert.deepEqual(await queueFeedOp(url, d.store, d.helpers), { refusal: { refused: true, reason: "X" } });
  /* Answered: the feed alone was asked, with nothing after it. */
  d = door({ queue: { answered: true, result: FEED } });
  assert.equal(writtenOf(await queueFeedOp(url, d.store, d.helpers)).status, 200);
  assert.equal(d.asked.length, 1);
});

test("R6: the door answers op=queue only; any other op is not its own", async () => {
  assert.deepEqual([...QUEUE_DOOR_OPS], ["queue"]);
  const d = door({});
  for (const op of ["queuemute", "queuesnooze", "proposedispose", "affordances"])
    assert.equal(await queueOp(op, new URL("http://plane/"), () => d.store, d.helpers), null);
  assert.equal(d.asked.length, 0);
});
