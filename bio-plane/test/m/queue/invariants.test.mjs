/* queue's share of the invariants the inbox's move divided (N363, draft §2): the checks it keeps (R35), the tables it
   declares to purge (R36), and the ops' stamps (R37). The inbox's share is `tasks`' (its R7, R8, R10). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, NOW, iso } from "./world.mjs";
import { queueOps, QUEUE_MINT_CHECKS, QUEUE_ACT_CHECKS } from "../../../src/queue/index.mjs";
import { QUEUE_TABLES } from "../../../src/queue/schema.mjs";
/** @import { PlainRefusal, MutedList, QueueMuteAsk, QueueSnoozeAsk, DisposeAsk, QueueFeedAsk } from "../../../src/queue/index.mjs" */
/** @import { Row } from "../../../src/record-core/index.mjs" */
/** The stamps an act was handed, as a spy records them. @typedef {{member?: unknown, viewer?: unknown, identity?: unknown}} Stamped */

test("R35: the checks this module holds carry their ids and words: C-31.1–.3, C-33.27, C-33.44 (and R29's C-33.50, R49's C-33.51)", async () => {
  const rows = { ...QUEUE_MINT_CHECKS, ...QUEUE_ACT_CHECKS };
  assert.deepEqual(Object.fromEntries(Object.entries(rows).map(([k, r]) => [k, r.check])), {
    NO_CLASS: "C-31.1", NO_SUCH_KIND: "C-31.2", KIND_MISCLASSED: "C-31.3", KIND_NOT_PERSONAL: "C-33.27",
    CLASS_NOT_DISPOSED: "C-33.44", NO_PROJECT_SCOPE: "C-33.50", QUEUE_SORT_UNKNOWN: "C-33.51" });
  for (const r of Object.values(rows)) { assert.ok(r.translation.length > 20); assert.match(r.where, /^src\/queue\/index\.mjs /); }
  const mod = await import("../../../src/queue/index.mjs");
  for (const moved of ["QUEUE_MACHINE_CHECKS", "TASK_ACTOR_CHECKS", "QUEUE_INBOX_CHECKS", "checkInboxGrammar"])
    assert.equal(mod[moved], undefined, `${moved} went to tasks`);
});

test("R36: queue_state purges by case_id; queue_item_mutes and finding_dispositions only in the whole-store purge", () => {
  const w = world();
  assert.deepEqual([...QUEUE_TABLES], ["queue_state", "queue_item_mutes", "finding_dispositions"]);
  w.bundle("INQ-1", "inquiry");
  w.run(`INSERT INTO queue_state (member_id, case_id, muted_kinds) VALUES ('a','INQ-1','x'), ('a','INQ-2','x')`);
  w.run(`INSERT INTO queue_item_mutes (member_id, item_id, item_class, muted_at) VALUES ('a','FINDING::x','FINDING',?)`, iso(NOW));
  w.run(`INSERT INTO finding_dispositions VALUES ('P','F','k','dismissed','r','a',?)`, iso(NOW));
  assert.equal(w.record.purge({ bundleId: "INQ-1" }).scope, "INQ-1");
  assert.deepEqual(w.all(`SELECT case_id FROM queue_state`).map((/** @type {Row} */ r) => r.case_id), ["INQ-2"]);
  assert.equal(w.all(`SELECT count(*) c FROM queue_item_mutes`)[0].c + w.all(`SELECT count(*) c FROM finding_dispositions`)[0].c, 2);
  w.record.purge({});
  for (const t of QUEUE_TABLES) assert.equal(w.all(`SELECT count(*) c FROM ${t}`)[0].c, 0, t);
});

test("R37: member and viewer (and identity) come only from the control plane's stamps, never from a body", (t) => {
  /** @type {[string, Stamped][]} */
  const seen = [];
  /* a queue whose four acts are spies: each records what it was handed and answers nothing a test reads */
  const { q } = world();
  /** @type {PlainRefusal} */
  const spied = { ok: false, reason: "SPIED" };
  /** @type {MutedList} */
  const spiedFeed = { ok: true, muted: [], count: 0 };
  t.mock.method(q, "queueMute", (/** @type {QueueMuteAsk | undefined} */ a) => { seen.push(["queueMute", a ?? {}]); return spied; });
  t.mock.method(q, "queueSnooze", (/** @type {QueueSnoozeAsk | undefined} */ a) => { seen.push(["queueSnooze", a ?? {}]); return spied; });
  t.mock.method(q, "proposeDispose", (/** @type {DisposeAsk | undefined} */ a) => { seen.push(["proposeDispose", a ?? {}]); return spied; });
  t.mock.method(q, "queueFeed", (/** @type {QueueFeedAsk | undefined} */ a) => { seen.push(["queueFeed", a ?? {}]); return spiedFeed; });
  const url = new URL("http://do/x?member=alice&viewer=member%3Aalice&identity=member%3Aalice");
  const body = { member: "mallory", viewer: "class:admin", identity: "member:mallory", case: "INQ-1", kinds: ["render-deferred"] };
  const ops = queueOps(q, url, body);
  ops.queuemute(); ops.queuesnooze(); ops.proposedispose(); ops.queue();
  const asked = (/** @type {number} */ i) => { const c = seen[i]; if (!c) assert.fail(`no act was asked as call ${i}`); return c[1]; };
  const m = asked(0), s = asked(1), d = asked(2), f = asked(3);
  assert.deepEqual([m.member, m.viewer, s.member, s.viewer, d.viewer, d.identity, f.member, f.viewer],
    ["alice", "member:alice", "alice", "member:alice", "member:alice", "member:alice", "alice", "member:alice"]);
  assert.deepEqual(Object.keys(ops).sort(), ["proposedispose", "queue", "queuemute", "queuesnooze"], "the task ops are tasks'");
});
