/* queue — the op handler the control plane routes to (layers.md ruling 2, K3), moved from `legacy-index` at T19
 * (`draft-T19.md` layer 11): `op=queue`'s door half (R6, R17). Routing, authentication, the two stamps and the response
 * envelope stay the control plane's: `json`, `doAnswer` (the one reader of a Durable Object's envelope, N247, REC-52),
 * `storeRefusal` (control-plane R23's relay of the store's own refusal) and `storeSilent` are passed in, with the stamps
 * it decided (`member`, `viewer`) and its act gate (`gate`, the tables that actually gate the call). `getStore` answers
 * the Durable Object stub the op is scoped to. connections' `linkProjectOp` is the precedent. */
import { queueAnswer } from "./index.mjs";

/** @import { JsonValue } from "../record-core/index.mjs" */
/** @import { QueueFeedAnswer, StoredFeedList, DecoratedFeedList } from "./index.mjs" */
/** @import { Gate } from "../affordances.mjs" */

/**
 * The Durable Object stub the op is scoped to: `fetch` asks it for a route and answers what the control plane's `doAnswer`
 * takes (`P`: the store's reply, or a promise of it), which this module hands on unread.
 * @template P
 * @typedef {{fetch: (route: string) => P}} DoorStore
 */
/** A store's reply as the control plane's `doAnswer` keeps it: its HTTP status and its JSON envelope. @typedef {{status: number, body: object}} DoorReply */
/**
 * The store answered: `result` is its envelope's result as it parsed (any JSON value, or none), which this module reads as
 * its own Durable Object's answer to `op=queue` (R17); the `reply` a relay would re-wrap is not read here.
 * @typedef {{answered: true, refused?: undefined, result?: unknown, reply?: DoorReply | undefined, correlation?: undefined}} DoorAnswered
 */
/** The store's own refusal: its `reply`, which the control plane's `storeRefusal` relays at its status. @typedef {{answered: false, refused: true, result?: undefined, reply: DoorReply, correlation?: undefined}} DoorRefused */
/** The store did not answer: no reply, and the `correlation` of its internal error where it gave one. @typedef {{answered: false, refused?: undefined, result?: undefined, reply?: undefined, correlation?: string | undefined}} DoorSilence */
/**
 * The store's envelope as the control plane's `doAnswer` reads it: `refused` (the store's own refusal, with its reply), else
 * `answered` with its `result` (`op=queue`'s answer), else a silence with its `correlation`.
 * @typedef {DoorAnswered | DoorRefused | DoorSilence} DoorEnvelope
 */
/** What the door answers the caller with, as the control plane's `json` writes it. @typedef {{readonly [field: string]: JsonValue | QueueFeedAnswer | DecoratedFeedList | undefined}} DoorBody */
/**
 * What the control plane hands the door (layers.md ruling 2): its envelope helpers, each answering the control plane's
 * response `R` (`doAnswer` taking what the store's `fetch` answers, `P`), the stamps it decided (`member`, `viewer`), its
 * act gate, and the store's name and the caller's token class.
 * @template R
 * @template P
 * @typedef {{json: (body: DoorBody, status: number) => R, doAnswer: (pending: P) => DoorEnvelope | Promise<DoorEnvelope>,
 *   storeRefusal: (out: DoorRefused) => R, storeSilent: (op: string, correlation?: string) => R, gate?: Gate | null,
 *   member: string, viewer: string, storeName?: string, cls?: string}} DoorStamps
 */

/* The ops `queueOp` answers, which the control plane routes here (host-governor's `GOVERNOR_OPS` precedent). The
   personal half and the dispose act reach the store through the control plane's generic forward (`queueOps`). */
/** @type {readonly string[]} */
export const QUEUE_DOOR_OPS = Object.freeze(["queue"]);

/** op=queue (REC-20, ruled by DEC-16). The member's ONE feed: OBLIGATIONs from `tasks` and the items `queue-producers`
 *  derives, in one contract, each with the case set it belongs to and the acts available on its subject.
 *
 *  Composed the way op=affordances is, and for the same reason: the store derives the ITEMS and the homes (it holds the
 *  edges and the D-15 predicate), and the act metadata is added HERE through `queueAnswer` (R17), which decorates every
 *  option with affordances' `decorate` over the control plane's gate — the SAME function op=affordances uses, so the
 *  two answers cannot drift.
 *
 *  TWO server-side stamps, both decided by the control plane before anything of the caller's is read, because either
 *  one taken from the request would defeat the other (R37):
 *    - `member` decides WHOSE obligations these are. A caller who could name the member could read anyone's queue.
 *    - `viewer` decides which case names the answer may contain. D-15 has exactly one compilation point; the store
 *      fails closed, so a missing stamp yields an ungrouped feed rather than an unfiltered one.
 *  A machine credential has no member behind it, so it is stamped `member` empty and receives the whole live set —
 *  the operator view the token exists for, and the same carve-out D-15 makes for a machine viewer. `limit` and `sort`
 *  (R49) are the only arguments taken from the caller: R53 (N983) judges the feed at the server's instant, since an
 *  item's presence and its options may gate an act, so a `now` the caller sends is not passed on.
 *
 *  REC-52: a store silence is `storeSilent`, never `NO_QUEUE` or an empty feed — the plane inventing a word the store
 *  never said. A store refusal (`ok` not true) is passed through with status 400 (R17). One store call: the
 *  vocabularies are `op=affordances`' alone (R17; K1717, K1863), so `actions`' kinds are not asked here.
 *  @template R
 *  @template P
 *  @param {URL} url the caller's request @param {DoorStore<P>} store @param {DoorStamps<R, P>} stamps
 *  @returns {Promise<R>} */
export async function queueFeedOp(url, store, { json, doAnswer, storeRefusal, storeSilent, gate, member, viewer,
                                               storeName, cls }) {
  const inner = new URL("http://do/queue");
  inner.searchParams.set("viewer", viewer);
  inner.searchParams.set("member", member);
  for (const k of ["limit", "sort", "muted", "answered", "aside", "after", "count"]) {
    const v = url.searchParams.get(k);
    if (v !== null) inner.searchParams.set(k, v);
  }
  const qOut = await doAnswer(store.fetch(inner.toString()));
  if (qOut.refused) return storeRefusal(qOut);
  if (!qOut.answered) return storeSilent("queue", qOut.correlation);
  if (!qOut.result) return storeSilent("queue");
  /* R17: this module's own Durable Object's answer to `op=queue`, read from its own channel (the store's envelope). */
  const r = /** @type {QueueFeedAnswer | StoredFeedList} */ (qOut.result);
  const a = queueAnswer(r, { gate });
  if (a.status !== 200) return json({ ok: false, ...a.refusal, store: storeName, tokenClass: cls }, a.status);
  return json({ ok: true, result: a.result, store: storeName, tokenClass: cls }, 200);
}

/** The control plane's dispatch of this module's door op, moved out of `src/index.mjs` with the stamps it hands, which
 *  stay the control plane's. Answers the op's response, or null for an op that is not this module's.
 *  @template R
 *  @template P
 *  @param {string} op @param {URL} url @param {() => DoorStore<P>} getStore @param {DoorStamps<R, P>} stamps
 *  @returns {Promise<R | null>} */
export async function queueOp(op, url, getStore, stamps) {
  if (op === "queue") return queueFeedOp(url, getStore(), stamps);
  return null;
}
