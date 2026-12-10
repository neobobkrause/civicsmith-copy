/* T45's kinds at queue's interface (N855, N881, N890; Actions D6d, D14, D27; v0.2 rules 17, 18, 20), over a stubbed
   `queue-producers.feedItems` minting each as `action-producers` R9, R10 and R12 key it: the three OBLIGATIONs pass the
   mint (R1, R11), each names the door it leaves by (R12, R28) and is never muted (R19, R26, R31); `member-left-items` is a
   FINDING its recipient quiets for themselves (R12, R14, R20). And R1's moved kinds keep their classes, the litigation
   hold's sentence reaching a docket mark and a pressure record. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, byId, NOW, iso } from "./world.mjs";
import { Queue, QUEUE_ACT_CHECKS } from "../../../src/queue/index.mjs";
import { classOfKind, QUEUE_OBLIGATION_KINDS, QUEUE_FINDING_KINDS, QUEUE_CONDITION_KINDS } from "../../../src/queuestate.mjs";
/** @import { FeedAsk, QueueFeedAnswer, FeedList, MuteAnswer, ItemMuted, CaseMuted, DisposeAnswer, PlainRefusal, QueueItem, Disposition } from "../../../src/queue/index.mjs" */
/** @import { QueueRefusal } from "../../../src/queue/checks.mjs" */
/** @import { JsonRecord } from "../../../src/record-core/index.mjs" */
/** @import { NoSuchProjectRefusal, NotTheOwnerRefusal } from "../../../src/membership/index.mjs" */

/**
 * One item as the stub keys it: its subject's bundle, and, for a to-do, the door it leaves by and the words that name it.
 * @typedef {{id: string, class: string, kind: string, subject: string, door?: string, says?: RegExp}} Planned
 */

/** The feed list an answer is; fails where it is a count, another list or a refusal. @param {QueueFeedAnswer} r @returns {FeedList} */
function listOf(r) {
  if (!r.ok || !("items" in r)) return assert.fail(`not the feed list: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/** The refusal a feed answer is; fails where it answered. @param {QueueFeedAnswer} r @returns {QueueRefusal} */
function feedRefusalOf(r) {
  if (r.ok) return assert.fail(`not a refusal: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/** The refusal a mute answer is; fails where it muted. @param {MuteAnswer} r @returns {PlainRefusal} */
function muteRefusalOf(r) {
  if (r.ok) return assert.fail(`not a refusal: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/** The item form's answer; fails where it is the case form's or a refusal. @param {MuteAnswer} r @returns {ItemMuted} */
function itemMutedOf(r) {
  if (!r.ok || !("form" in r)) return assert.fail(`not an item muted: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/** The case form's answer; fails where it is the item form's or a refusal. @param {MuteAnswer} r @returns {CaseMuted} */
function caseMutedOf(r) {
  if (!r.ok || !("muted_kinds" in r)) return assert.fail(`not kinds muted on a case: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/** The refusal a dispose answer is that names the item's kind (this module's, or one with fields beside its own); fails
 *  where it was decided or is a refusal that names none.
 *  @param {DisposeAnswer} r @returns {PlainRefusal | NoSuchProjectRefusal<string> | NotTheOwnerRefusal} */
function bridgeRefusalOf(r) {
  if (!("kind" in r) || r.ok) return assert.fail(`not the bridge's refusal: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/** The item `id` of a feed's items by id; fails where it holds none. @param {{[id: string]: QueueItem}} m @param {string} id
 *  @returns {QueueItem} */
function itemIn(m, id) {
  const it = m[id];
  if (!it) return assert.fail(`no item ${id}`);
  return it;
}
/** An item's disposition, which the mint sets on every item; fails where it has none. @param {QueueItem} it @returns {Disposition} */
function dispositionOf(it) {
  if (!it.disposition) return assert.fail(`${it.id} carries no disposition`);
  return it.disposition;
}

const ITEMS = {
  watch:  { id: "OBLIGATION::watch-keep-or-stop::LNK-1", class: "OBLIGATION", kind: "watch-keep-or-stop", subject: "PLN-1",
            door: "watchanswer", says: /keeping the watch until a date or stopping it \(op=watchanswer\)/ },
  review: { id: "OBLIGATION::plan-review-due::PLN-1::2026-09-01", class: "OBLIGATION", kind: "plan-review-due", subject: "PLN-1",
            door: "planreviewrecord", says: /records a review of the plan \(op=planreviewrecord\)/ },
  look:   { id: "OBLIGATION::plan-look-again::PLN-2::2026-09-01", class: "OBLIGATION", kind: "plan-look-again", subject: "PLN-2",
            door: "planresume", says: /resumes the plan \(op=planresume\) or closes it/ },
  left:   { id: "FINDING::member-left-items::PRJ-1::carol", class: "FINDING", kind: "member-left-items", subject: "PLN-1" },
};
/** @type {("watch" | "review" | "look")[]} */
const OBLIGATIONS = ["watch", "review", "look"];
const FACTS = { objective_gap: { bound: 50, truncated: false }, unattributed: { count: 0, inquiries: [] },
                contradiction: { bound: 50, truncated: false }, dispositions: [] };
/** @param {Planned[]} list */
const stub = (list) => ({ producers: { feedItems: (/** @type {FeedAsk} */ a) => ({ facts: FACTS, items: list.map(({ door, says, subject, ...it }) => ({
  ...it, case: a.homesOf([subject]), subject: { kind: "bundle", id: subject }, summary: it.kind, detail: null,
  basis: { source: "action-producers", detail: "stubbed as its requirement keys it" },
  age: { state: "determined", since: iso(NOW - 1000), ms: 1000 }, assignee: "alice", assignee_role: null,
  options: a.optionsOf([subject]) })) }) } });

/** @param {Planned[]} [list] */
function withPlans(list = Object.values(ITEMS)) {
  const w = world(stub(list));
  w.member("alice"); w.member("bob");
  w.bundle("PRJ-1", "project"); w.join("PRJ-1", "alice"); w.join("PRJ-1", "bob");
  for (const id of ["PLN-1", "PLN-2"]) { w.bundle(id); w.cite("PRJ-1", id); }
  return w;
}

test("R1: watch-keep-or-stop, plan-review-due and plan-look-again are OBLIGATIONs and member-left-items a FINDING, each with its sentence; the moved kinds keep theirs", () => {
  /** @type {{[kind: string]: [{readonly [kind: string]: string}, RegExp]}} */
  const SAYS = {
    "watch-keep-or-stop": [QUEUE_OBLIGATION_KINDS, /a plan that set a watch running has closed, or every promise it watched is met: keep the watch until a date, or stop it/],
    "plan-review-due": [QUEUE_OBLIGATION_KINDS, /a review day your team set for a plan has come; record a review/],
    "plan-look-again": [QUEUE_OBLIGATION_KINDS, /a paused plan's look-again date has come; look again, resume it .* or close it/],
    "member-left-items": [QUEUE_FINDING_KINDS, /a member who left had items of this project routed to them; take up the ones you choose/],
  };
  for (const [k, [vocab, says]] of Object.entries(SAYS)) {
    assert.equal(classOfKind(k), vocab === QUEUE_FINDING_KINDS ? "FINDING" : "OBLIGATION", k);
    const sentence = vocab[k];
    if (sentence === undefined) assert.fail(`${k} has no sentence`);
    assert.match(sentence, says, k);
    assert.match(sentence, /LIVE: action-producers R(9|10|12)\b/, `${k} names its producer`);
  }
  // the litigation hold's sentence reaches a docket entry's legal mark and a legal pressure record (action-producers R5)
  assert.match(QUEUE_OBLIGATION_KINDS["litigation-hold"], /a legal mark on a docket entry, or a legal pressure record, asks the same/);
  // the kinds moved to action-producers keep their classes, and each sentence names its producer there
  const MOVED = { "action-clock-overdue": ["CONDITION", "R1"], "plan-checkpoint-due": ["OBLIGATION", "R2"],
                  "escalation-stage-proposed": ["OBLIGATION", "R3"], "action-reminder": ["OBLIGATION", "R4"],
                  "litigation-hold": ["OBLIGATION", "R5"], "template-review-requested": ["OBLIGATION", "R6"],
                  "local-fact-due": ["OBLIGATION", "R7"], "litigation-hold-released": ["FINDING", "R8"] };
  /** @type {{readonly [kind: string]: string}} */
  const all = { ...QUEUE_OBLIGATION_KINDS, ...QUEUE_FINDING_KINDS, ...QUEUE_CONDITION_KINDS };
  for (const [k, [cls, r]] of Object.entries(MOVED)) {
    assert.equal(classOfKind(k), cls, k);
    const sentence = all[k];
    if (sentence === undefined) assert.fail(`${k} has no sentence`);
    assert.match(sentence, new RegExp(`LIVE: action-producers ${r}\\b`), k);
    assert.doesNotMatch(sentence, /LIVE: queue-producers/, k);
  }
  // negative control: near-misses of the new kinds are outside the vocabulary
  for (const v of ["watch-keep", "watch-keep-or-stop ", "WATCH-KEEP-OR-STOP", "plan-review", "plan-reviews-due",
                   "plan_look_again", "plan-look", "member-left", "member-left-item", "OBLIGATION::plan-review-due",
                   "FINDING::member-left-items"])
    assert.equal(classOfKind(v), null, v);
});

test("R1, R11, R12: the three to-dos pass the mint, each naming its own door, never taskresolve; member-left-items is quieted, not disposed", () => {
  const w = withPlans();
  const r0 = w.feed("alice");
  assert.equal(r0.ok, true, JSON.stringify(r0).slice(0, 300));
  const f = listOf(r0);
  const items = byId(f);
  for (const k of OBLIGATIONS) {
    const { id, door, says } = ITEMS[k];
    const d = dispositionOf(itemIn(items, id));
    assert.deepEqual([itemIn(items, id).class, d.available, d.op, d.scope, d.key, d.reason, d.instead],
      ["OBLIGATION", false, null, null, null, "an_obligation_is_resolved_not_disposed", door], id);
    assert.match(d.detail, says, id);
    assert.deepEqual(itemIn(items, id).case.ancestors.map((a) => a.id), ["PRJ-1"], "homed by R7's walk");
  }
  const left = itemIn(items, ITEMS.left.id), leftD = dispositionOf(left);
  assert.deepEqual(left.case.ancestors.map((a) => a.id), ["PRJ-1"], "homed under its project, yet no set-aside");
  assert.deepEqual([left.class, leftD.available, leftD.op, leftD.scope, leftD.key,
                    leftD.instead, leftD.reason],
    ["FINDING", false, null, null, null, "queuemute", "a_departure_is_taken_up_not_disposed"]);
  assert.equal(leftD.requires, undefined, "it asks for no project and no finding");
  assert.match(leftD.detail, /take up the items you choose .* quiet it for yourself \(op=queuemute, naming this item\)/);
  assert.equal(f.counts.obligation, 3);
  assert.equal(f.counts.finding, 1);
  // negative control: a kind the catalogue does not name is refused whole; a new kind minted in another class is misclassed
  /** @type {[Planned, string][]} */
  const refusedWhole = [[{ ...ITEMS.watch, id: "OBLIGATION::watch-keep::LNK-1", kind: "watch-keep" }, "NO_SUCH_KIND"],
                        [{ ...ITEMS.review, class: "FINDING", id: "FINDING::plan-review-due::PLN-1" }, "KIND_MISCLASSED"],
                        [{ ...ITEMS.left, class: "CONDITION", id: "CONDITION::member-left-items::PRJ-1" }, "KIND_MISCLASSED"]];
  for (const [it, reason] of refusedWhole) {
    const r = feedRefusalOf(withPlans([it]).feed("alice"));
    assert.deepEqual([r.ok, r.reason, r.id], [false, reason, it.id], it.id);
  }
});

test("R12, R19, R26, R31: watch-keep-or-stop, plan-review-due and plan-look-again muted are refused KIND_NOT_PERSONAL, by kind and by id, and no row suppresses them", () => {
  const w = withPlans();
  for (const k of OBLIGATIONS) {
    const { id, kind } = ITEMS[k];
    for (const r of [w.q.queueMute({ member: "alice", viewer: "member:alice", case: "PRJ-1", kinds: [kind] }),
                     w.q.queueMute({ member: "alice", viewer: "member:alice", item: id })]) {
      const n = muteRefusalOf(r);
      assert.deepEqual([n.ok, n.reason, n.kind_class, n.check, n.translation],
        [false, "KIND_NOT_PERSONAL", "OBLIGATION", "C-33.27", QUEUE_ACT_CHECKS.KIND_NOT_PERSONAL.translation], id);
    }
    w.run(`INSERT INTO queue_item_mutes (member_id, item_id, item_class, muted_at) VALUES ('alice', ?, 'OBLIGATION', ?)`, id, iso(NOW));
  }
  assert.equal(w.all(`SELECT count(*) c FROM queue_state`)[0].c, 0, "a refusal writes nothing");
  w.run(`INSERT INTO queue_state (member_id, case_id, muted_kinds) VALUES ('alice','PRJ-1','plan-look-again,plan-review-due,watch-keep-or-stop')`);
  const f = listOf(w.feed("alice"));
  assert.equal(f.counts.obligation, 3, "rows naming them suppress none");
  assert.ok(f.mute.suppressed.every((s) => s.class !== "OBLIGATION"));
  const available = muteRefusalOf(w.q.queueMute({ member: "alice", viewer: "member:alice", case: "PRJ-1", kinds: [] })).available;
  if (!Array.isArray(available)) assert.fail("the refusal names no kinds a member may quiet");
  for (const k of OBLIGATIONS) assert.ok(!available.includes(ITEMS[k].kind), ITEMS[k].kind);
  assert.ok(available.includes("member-left-items"), "the FINDING is among the kinds a member may quiet");
});

test("R12, R28: the bridge refuses each to-do CLASS_NOT_DISPOSED naming the door its item names; member-left-items is a noticed item with no project scope", () => {
  const w = withPlans();
  const items = byId(listOf(w.feed("alice")));
  const pd = (/** @type {string} */ key) => w.q.proposeDispose({ key, to: "deferred", reason: "r", decidedBy: "alice", viewer: "member:alice",
                                          identity: "member:alice" });
  for (const k of OBLIGATIONS) {
    const { id, kind } = ITEMS[k];
    const door = dispositionOf(itemIn(items, id)).instead;
    for (const key of [id, id.replace(/^OBLIGATION::/, "")]) {
      const r = bridgeRefusalOf(pd(key));
      assert.deepEqual([r.ok, r.reason, r.class, r.kind, r.instead, r.check, r.translation],
        [false, "CLASS_NOT_DISPOSED", "OBLIGATION", kind, door, "C-33.44", QUEUE_ACT_CHECKS.CLASS_NOT_DISPOSED.translation], key);
    }
  }
  const r = bridgeRefusalOf(pd(ITEMS.left.id));
  assert.deepEqual([r.ok, r.reason, r.kind], [false, "NO_PROJECT_SCOPE", "member-left-items"]);
  assert.equal(w.all(`SELECT count(*) c FROM finding_dispositions`)[0].c, 0, "nothing written");
});

test("R12, R14, R20, R30: member-left-items is quieted by its recipient, by its id or by kind on its case; another owner still sees it", () => {
  const w = withPlans([ITEMS.left]);
  const byItem = itemMutedOf(w.q.queueMute({ member: "alice", viewer: "member:alice", item: ITEMS.left.id }));
  assert.deepEqual([byItem.ok, byItem.form, byItem.item_class, byItem.wrote.queue_item_mutes, byItem.wrote.tasks],
    [true, "item", "FINDING", 1, 0]);
  let f = listOf(w.feed("alice"));
  assert.equal(byId(f)[ITEMS.left.id], undefined);
  assert.deepEqual(f.mute.suppressed.map((s) => [s.id, s.scope]), [[ITEMS.left.id, "item"]]);
  assert.ok(byId(listOf(w.feed("bob")))[ITEMS.left.id], "a mute is personal");
  w.q.queueMute({ member: "alice", viewer: "member:alice", item: ITEMS.left.id, unmute: true });
  const byKind = caseMutedOf(w.q.queueMute({ member: "alice", viewer: "member:alice", case: "PRJ-1", kinds: ["member-left-items"] }));
  assert.deepEqual([byKind.ok, byKind.muted_kinds], [true, ["member-left-items"]]);
  f = listOf(w.feed("alice"));
  assert.deepEqual(f.mute.suppressed.map((s) => [s.id, s.scope, s.case]), [[ITEMS.left.id, "case", "PRJ-1"]]);
  assert.ok(byId(listOf(w.feed("bob")))[ITEMS.left.id], "still on another owner's feed");
});

test("R8, R12 (T45): queue hands following, planWork and actionHolds on; a fake following's question reaches the real action-producers R10 and mints with its door; answering none, no item", () => {
  for (const k of ["actionHolds", "following", "planWork"]) assert.ok(Queue.PRODUCER_DEPS.includes(k), k);
  /** @type {unknown[]} */
  const asked = [];
  /** @param {JsonRecord[]} questions */
  const following = (questions) => ({ watchQuestions: (/** @type {{viewer?: unknown}} */ a) => { asked.push(a.viewer);
    return { ok: true, questions, truncated: false, cursor: null }; } });
  const q = { link: "LNK-1", plan: "PLN-1", watch: { kind: "address", id: "MON-1", ends: null }, cause: "closed",
              due_at: iso(NOW - 5000), recipients: ["alice"], offered: ["keep", "stop"] };
  /** @param {JsonRecord[]} questions */
  const make = (questions) => {
    const w = world({ following: following(questions),
                      actionPlans: { planRead: () => ({ ok: true, project: "PRJ-1" }) } });
    w.member("alice"); w.bundle("PRJ-1", "project"); w.join("PRJ-1", "alice"); w.bundle("PLN-1");
    return w;
  };
  const f = make([q]).feed("alice");
  assert.equal(f.ok, true, JSON.stringify(f).slice(0, 300));
  /** @type {{[id: string]: QueueItem}} */
  const m = byId(listOf(f));
  const it = m["OBLIGATION::watch-keep-or-stop::LNK-1"];
  assert.ok(it, "the fake's question reached action-producers R10 and the mint accepted it");
  const d = dispositionOf(it);
  assert.deepEqual([it.class, d.available, d.instead], ["OBLIGATION", false, "watchanswer"]);
  assert.equal(it.options[0] && it.options[0].id, "watchanswer", "its door leads its options (action-producers R11)");
  assert.ok(asked.includes("member:alice"));
  // negative control: answering no question, the same feed carries none
  const g = make([]).feed("alice");
  assert.equal(g.ok, true);
  assert.equal(listOf(g).items.filter((i) => i.kind === "watch-keep-or-stop").length, 0);
});
