/* The personal half at its interface: queueMute (R19, R20, R26), queueSnooze (R21), the re-notify consumer (R22), and
   the boundary between a preference and a record act (R30). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, NOW, iso } from "./world.mjs";
import { QUEUE_ACT_CHECKS } from "../../../src/queue/index.mjs";
import { QUEUE_CONDITION_KINDS, QUEUE_FINDING_KINDS } from "../../../src/queuestate.mjs";
/** @import { Queue, QueueFeedAnswer, FeedList, MuteAnswer, QueueMuteAsk, ItemMuted, CaseMuted, PlainRefusal, QueueSnoozeAsk, SnoozeAnswer, SnoozeDone } from "../../../src/queue/index.mjs" */
/** @import { JsonValue } from "../../../src/record-core/index.mjs" */

/**
 * The feed an `op=queue` answer holds, failing loudly where it is a refusal or another list.
 * @param {QueueFeedAnswer} r
 * @returns {FeedList}
 */
function feedOf(r) {
  if (!r.ok || !("items" in r)) assert.fail(`not a feed: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/**
 * The refusal an `op=queuemute` answer holds, failing loudly where it muted.
 * @param {MuteAnswer} r
 * @returns {PlainRefusal}
 */
function muteRefusalOf(r) {
  if (r.ok) assert.fail(`not a refusal: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/**
 * An item muted, failing loudly where the answer is a refusal or a case's kinds.
 * @param {MuteAnswer} r
 * @returns {ItemMuted}
 */
function itemMutedOf(r) {
  if (!r.ok || !("form" in r)) assert.fail(`not an item muted: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/**
 * A case's kinds muted, failing loudly where the answer is a refusal or an item.
 * @param {MuteAnswer} r
 * @returns {CaseMuted}
 */
function caseMutedOf(r) {
  if (!r.ok || !("muted_kinds" in r)) assert.fail(`not a case's kinds muted: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/**
 * The refusal an `op=queuesnooze` answer holds, failing loudly where it snoozed.
 * @param {SnoozeAnswer} r
 * @returns {PlainRefusal}
 */
function snoozeRefusalOf(r) {
  if (r.ok) assert.fail(`not a refusal: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/**
 * A snooze recorded or cleared, failing loudly where the answer is a refusal.
 * @param {SnoozeAnswer} r
 * @returns {SnoozeDone}
 */
function snoozedOf(r) {
  if (!r.ok) assert.fail(`not a snooze: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/**
 * A field a refusal names as words, failing loudly where it is not text.
 * @param {JsonValue | undefined} v
 * @returns {string}
 */
function textOf(v) {
  if (typeof v !== "string") assert.fail(`not text: ${JSON.stringify(v)}`);
  return v;
}

const mutable = [...Object.keys(QUEUE_CONDITION_KINDS), ...Object.keys(QUEUE_FINDING_KINDS)];

function setup() {
  const w = world();
  w.member("alice"); w.member("bob");
  w.bundle("INQ-1", "inquiry"); w.bundle("PRJ-1", "project"); w.bundle("PRJ-H", "project"); w.bundle("INF-1");
  w.join("PRJ-1", "alice"); w.join("PRJ-H", "bob");
  w.task("TASK-2026-0001-a", "INF-1");
  return w;
}
/** Alice's mute. @param {{q: Queue}} w @param {QueueMuteAsk} a */
const mute = (w, a) => w.q.queueMute({ member: "alice", viewer: "member:alice", ...a });

test("R19: refusals in order: NO_MEMBER; BAD_KIND for an item beside a case or kinds; NO_CASE, NO_SUCH_CASE, NOT_A_CASE, NO_KINDS", () => {
  const w = setup();
  assert.equal(muteRefusalOf(w.q.queueMute({ member: "", case: "INQ-1", kinds: ["render-deferred"], viewer: "member:alice" })).reason, "NO_MEMBER");
  assert.equal(muteRefusalOf(mute(w, { item: "FINDING::p::s", kinds: ["render-deferred"] })).reason, "BAD_KIND");
  assert.equal(muteRefusalOf(mute(w, { item: "FINDING::p::s", case: "INQ-1" })).reason, "BAD_KIND");
  assert.equal(muteRefusalOf(mute(w, { kinds: ["render-deferred"] })).reason, "NO_CASE");
  assert.equal(muteRefusalOf(mute(w, { case: "NOPE", kinds: ["render-deferred"] })).reason, "NO_SUCH_CASE");
  const hidden = muteRefusalOf(mute(w, { case: "PRJ-H", kinds: ["render-deferred"] }));
  assert.equal(hidden.reason, "NO_SUCH_CASE", "invisible and absent answer alike");
  assert.equal(hidden.detail, muteRefusalOf(mute(w, { case: "NOPE", kinds: ["render-deferred"] })).detail);
  assert.equal(muteRefusalOf(mute(w, { case: "INF-1", kinds: ["render-deferred"] })).reason, "NOT_A_CASE");
  const nk = muteRefusalOf(mute(w, { case: "INQ-1", kinds: [] }));
  assert.equal(nk.reason, "NO_KINDS"); assert.deepEqual(nk.available, mutable);
});

test("R19: then per kind or item: a comma BAD_KIND; unclassifiable UNKNOWN_KIND (with the mutable kinds); an OBLIGATION KIND_NOT_PERSONAL with its sentence", () => {
  const w = setup();
  assert.equal(muteRefusalOf(mute(w, { case: "INQ-1", kinds: ["a,b"] })).reason, "BAD_KIND");
  const u = muteRefusalOf(mute(w, { case: "INQ-1", kinds: ["no-such-kind"] }));
  assert.equal(u.reason, "UNKNOWN_KIND"); assert.deepEqual(u.available, mutable);
  assert.equal(muteRefusalOf(mute(w, { item: "nothing-here" })).reason, "UNKNOWN_KIND");
  for (const r of [mute(w, { case: "INQ-1", kinds: ["authority-undetermined"] }), mute(w, { item: "TASK-2026-0001-a" })].map(muteRefusalOf)) {
    assert.equal(r.reason, "KIND_NOT_PERSONAL"); assert.equal(r.kind_class, "OBLIGATION");
    assert.equal(r.check, "C-33.27"); assert.equal(r.translation, QUEUE_ACT_CHECKS.KIND_NOT_PERSONAL.translation);
    assert.match(textOf(r.detail), /^a to-do is something a named person must do/);
  }
  assert.equal(w.all(`SELECT count(*) c FROM queue_state`)[0].c + w.all(`SELECT count(*) c FROM queue_item_mutes`)[0].c, 0, "nothing written");
});

test("R19, R33: an item id of a task the viewer may not see is UNKNOWN_KIND, alike to an absent one (N374)", () => {
  const w = setup();
  w.task("TASK-2026-0002-hid", "PRJ-H");
  const hidden = muteRefusalOf(mute(w, { item: "TASK-2026-0002-hid" }));
  const absent = mute(w, { item: "TASK-2026-9999-none" });
  assert.equal(hidden.reason, "UNKNOWN_KIND");
  assert.deepEqual({ ...hidden, item: null }, { ...absent, item: null }, "the refusal says nothing a hidden task could leak");
  // bob sees PRJ-H: for him the same id is his obligation, refused as one
  const bob = muteRefusalOf(w.q.queueMute({ member: "bob", viewer: "member:bob", item: "TASK-2026-0002-hid" }));
  assert.deepEqual([bob.reason, bob.kind_class], ["KIND_NOT_PERSONAL", "OBLIGATION"]);
  assert.equal(w.all(`SELECT count(*) c FROM queue_item_mutes`)[0].c, 0);
});

test("R26: an OBLIGATION muted by its published id OBLIGATION::bias-debt::<run> is KIND_NOT_PERSONAL, not UNKNOWN_KIND", () => {
  const w = setup();
  const r = muteRefusalOf(mute(w, { item: "OBLIGATION::bias-debt::run-1" }));
  assert.equal(r.reason, "KIND_NOT_PERSONAL"); assert.equal(r.kind_class, "OBLIGATION"); assert.equal(r.check, "C-33.27");
});

test("R20: the item form records or removes one mute; the case form adds to the set and removes named kinds, keeping the snooze", () => {
  const w = setup();
  /** @type {ItemMuted | CaseMuted} */
  let r = itemMutedOf(mute(w, { item: "CONDITION::governor-holding-host::h.example", at: iso(NOW) }));
  assert.deepEqual([r.ok, r.form, r.item_class, r.muted_items, r.added, r.removed, r.at],
    [true, "item", "CONDITION", ["CONDITION::governor-holding-host::h.example"], ["CONDITION::governor-holding-host::h.example"], [], iso(NOW)]);
  assert.equal(r.wrote.queue_item_mutes, 1); assert.equal(r.wrote.tasks, 0); assert.equal(r.wrote.proposal_dispositions, 0); assert.equal(r.wrote.bundles, 0);
  r = itemMutedOf(mute(w, { item: "CONDITION::governor-holding-host::h.example", unmute: true }));
  assert.deepEqual([r.muted_items, r.added, r.removed], [[], [], ["CONDITION::governor-holding-host::h.example"]]);
  const until = iso(NOW + 86400000);
  assert.equal(w.q.queueSnooze({ member: "alice", case: "INQ-1", until, viewer: "member:alice" }).ok, true);
  r = caseMutedOf(mute(w, { case: "INQ-1", kinds: ["render-deferred"] }));
  assert.deepEqual([r.muted_kinds, r.added], [["render-deferred"], ["render-deferred"]]);
  r = caseMutedOf(mute(w, { case: "INQ-1", kinds: ["governor-holding-host", "render-deferred"] }));
  assert.deepEqual([r.muted_kinds, r.added], [["governor-holding-host", "render-deferred"], ["governor-holding-host"]], "added to, never replaced");
  r = caseMutedOf(mute(w, { case: "INQ-1", kinds: ["render-deferred"], unmute: true }));
  assert.deepEqual([r.muted_kinds, r.removed], [["governor-holding-host"], ["render-deferred"]]);
  assert.deepEqual(Object.keys(r.wrote).filter((k) => r.wrote[k] > 0), ["queue_state"]);
  assert.equal(w.all(`SELECT snoozed_until FROM queue_state WHERE member_id='alice' AND case_id='INQ-1'`)[0].snoozed_until,
    new Date(Date.parse(until)).toISOString(), "the snooze is kept");
});

test("R21: NO_MEMBER, the case refusals, NO_UNTIL, BAD_UNTIL, UNTIL_IN_PAST; records or clears the snooze, keeping the mutes", () => {
  const w = setup();
  /** Alice's snooze. @param {QueueSnoozeAsk} a */
  const s = (a) => w.q.queueSnooze({ member: "alice", viewer: "member:alice", ...a });
  assert.equal(snoozeRefusalOf(w.q.queueSnooze({ case: "INQ-1", until: iso(NOW + 5000) })).reason, "NO_MEMBER");
  assert.equal(snoozeRefusalOf(s({ until: iso(NOW + 5000) })).reason, "NO_CASE");
  assert.equal(snoozeRefusalOf(s({ case: "PRJ-H", until: iso(NOW + 5000) })).reason, "NO_SUCH_CASE");
  assert.equal(snoozeRefusalOf(s({ case: "INF-1", until: iso(NOW + 5000) })).reason, "NOT_A_CASE");
  assert.equal(snoozeRefusalOf(s({ case: "INQ-1" })).reason, "NO_UNTIL");
  assert.equal(snoozeRefusalOf(s({ case: "INQ-1", until: "tomorrow-ish" })).reason, "BAD_UNTIL");
  assert.equal(snoozeRefusalOf(s({ case: "INQ-1", until: iso(NOW - 1000) })).reason, "UNTIL_IN_PAST");
  mute(w, { case: "INQ-1", kinds: ["render-deferred"] });
  let r = snoozedOf(s({ case: "INQ-1", until: iso(NOW + 5000) }));
  assert.equal(r.ok, true); assert.equal(r.snoozed_until, new Date(NOW + 5000).toISOString());
  r = snoozedOf(s({ case: "INQ-1", clear: true }));
  assert.equal(r.snoozed_until, null);
  const row = w.all(`SELECT * FROM queue_state WHERE member_id='alice' AND case_id='INQ-1'`)[0];
  assert.deepEqual([row.muted_kinds, row.snoozed_until], ["render-deferred", null]);
  assert.equal(w.all(`SELECT count(*) c FROM tasks`)[0].c, 1);
});

test("R22: the queue-renotify consumer is due when a snooze has expired, wakes at the earliest future one, and writes nothing", () => {
  const w = setup();
  const c = w.q.renotifyConsumer();
  assert.equal(c.name, "queue-renotify");
  assert.equal(c.due(NOW), null); assert.equal(c.wake(NOW), null);
  w.run(`INSERT INTO queue_state (member_id, case_id, snoozed_until) VALUES ('alice','INQ-1',?), ('bob','INQ-1',?), ('alice','PRJ-1',?)`,
    new Date(NOW + 5000).toISOString(), new Date(NOW + 9000).toISOString(), new Date(NOW - 1).toISOString());
  const before = JSON.stringify(w.all(`SELECT * FROM queue_state ORDER BY member_id, case_id`));
  assert.equal(c.due(NOW), NOW); assert.equal(c.wake(NOW), NOW + 5000);
  assert.deepEqual(c.tick(NOW), { queuerenotify: { expired: 1, next: NOW + 5000 } });
  assert.equal(JSON.stringify(w.all(`SELECT * FROM queue_state ORDER BY member_id, case_id`)), before);
});

test("R30: a mute writes only this member's rows and moves no other member's feed; a resolution or disposition never writes a mute", () => {
  const w = setup();
  w.bundle("INFO-2026-0001-doc"); w.leg("INQ-1", "INFO-2026-0001-doc"); w.task("TASK-2026-0002-b", "INFO-2026-0001-doc");
  mute(w, { case: "INQ-1", kinds: ["render-deferred"] });
  mute(w, { item: "FINDING::p::s" });
  assert.deepEqual(w.all(`SELECT DISTINCT member_id FROM queue_state UNION SELECT DISTINCT member_id FROM queue_item_mutes`).map((r) => r.member_id), ["alice"]);
  const bob = feedOf(w.feed("bob"));
  assert.equal(bob.mute.suppressed.length, 0); assert.deepEqual(bob.mute.cases, []);
  const n = () => w.all(`SELECT (SELECT count(*) FROM queue_state) + (SELECT count(*) FROM queue_item_mutes) AS c`)[0].c;
  const had = n();
  assert.equal(w.tasks.taskResolve({ id: "TASK-2026-0002-b", actor: "alice" }).ok, true);
  w.bundle("PRJ-2", "project"); w.join("PRJ-2", "alice");
  assert.equal(w.q.proposeDispose({ project: "PRJ-2", finding: "FINDING::x::y", to: "dismissed", reason: "no", decidedBy: "alice",
                                    viewer: "member:alice", identity: "member:alice" }).ok, true);
  assert.equal(n(), had);
});
