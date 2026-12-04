/* events as a connection owner (R35), T37-11: a hub's vote events read in pages, not node by node. A walk reads a
   member's pages and then asks each vote on them in turn; the votes a page names are answered together, and every answer
   kept between reads is the one the node asked alone gets, and only while the store is unchanged. A read inside a
   transaction keeps nothing, so it is the reference: each node computed alone. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, metered, MEMBER, OUTSIDER, ZONE } from "./fixture.mjs";
import { BOUNDS, hubBoundOf } from "../../../src/connection-grammar/index.mjs";
/** @import { CreateAnswer, DatedFactAnswer } from "../../../src/events/index.mjs" */
/** @import { Events } from "../../../src/events/index.mjs" */
/** @import { OwnerAnswer } from "../../../src/events/owner.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */

const doc = { kind: "document" };
const AT = { value: "2026", precision: "edtf", zone: ZONE };
/** A dated fact's answer, held: its id. @param {DatedFactAnswer} a @returns {string} */
function heldFact(a) { assert.ok(a.ok, "the dated fact is held"); return a.dated_fact.dated_fact_id; }
/** An act's answer, the event written: its id. @param {CreateAnswer} a @returns {string} */
function written(a) { assert.ok("ok" in a && a.ok, "the event is written"); return a.event_id; }

/** A member with `n` votes, each with a second voter, every tenth within a meeting and every hundredth answered by an award. */
/** @param {number} n */
function voters(n) {
  const w = world();
  const voter = w.entity("Vic Voter"), other = w.entity("Olive Other");
  const s = w.capture("term");
  /** @type {string[]} */
  const facts = [];
  for (let d = 0; d < 28; d++)
    facts.push(heldFact(w.ev.recordDatedFact({ captureSha: s, extent: doc, kind: "meeting", value: `2026-02-${String(d + 1).padStart(2, "0")}`, method: "m", by: MEMBER })));
  const firstValue = w.ev.view().vocabulary?.vote_values?.[0];
  assert.ok(firstValue, "the view names a vote value");
  const value = firstValue.value;
  const meeting = written(w.ev.createEvent({ kind: "meeting", attestations: [{ datedFactId: facts[0] }], by: MEMBER }));
  /** @type {string[]} */
  const votes = [];
  for (let i = 0; i < n; i++) {
    const r = written(w.ev.createEvent({ kind: "vote", attestations: [{ datedFactId: facts[i % 28] }], by: MEMBER,
      participants: [{ entityId: voter, role: "voted", voteValue: value, attestation: 0 }, { entityId: other, role: "voted", voteValue: value, attestation: 0 }] }));
    votes.push(r);
    if (i % 10 === 0) w.ev.relate({ from: r, to: meeting, kind: "within", attestation: { captureSha: s, extent: doc }, by: MEMBER });
  }
  return { w, voter, votes, meeting, s };
}
/** What a read is asked beside its node: a page, a time. @typedef {{page?: number, at?: object}} Extra */
/** A node's neighbours, as a member asks them, answered. @param {{ev: Events}} w @param {unknown} node @param {Extra} [extra] @returns {OwnerAnswer} */
const ask = (w, node, extra = {}) => {
  const r = w.ev.neighbours({ node, at: AT, viewer: MEMBER, scope: null, ...extra });
  assert.ok(r && "items" in r, "the node is answered");
  return r;
};
/** `fn`'s answer, read inside a transaction. @template T @param {{record: RecordCore}} w @param {() => T} fn @returns {T} */
const alone = (w, fn) => {
  /** @type {{value: T}[]} */
  const out = [];
  w.record.transact(() => { out.push({ value: fn() }); return { ok: true }; });
  const [only] = out;
  if (!only) throw new Error("the transaction ran its work");
  return only.value;
};

/* N1063 (K3228): the walk's cost is bounded as the work it does in the store (statements run, rows read), which no
   machine load changes, rather than by a clock, which failed under 8-way concurrency; the time is a diagnostic only.
   Asked alone, a vote node costs 20 statements; answered from its page's batch, about 3. The bounds below hold the
   batched walk to its measured work with a sixth of headroom, so a walk that fell back to node-by-node reads fails. */
const PER_VOTE_STATEMENTS = 6, PER_VOTE_ROWS = 20;

test("R35 a hub's vote events read in pages (T37-11): at the 4,000-vote shape a member's four pages and then each of its 4,000 votes, asked one node at a time, are answered from the pages within a bounded work per vote, a fraction of each node asked alone, each answer equal to the one the node asked alone gets", (t) => {
  const { w, voter, votes } = voters(hubBoundOf("event_voted"));
  const t0 = performance.now();
  /** @type {OwnerAnswer[]} */
  const pages = [];
  const walk = metered(w, () => {
    /** @type {number | undefined} */
    let page = 0;
    do { const r = ask(w, voter, { page }); assert.equal(r.hub, undefined); pages.push(r); page = r.next; } while (page !== undefined);
    return votes.map((v) => ask(w, v));
  });
  const answers = walk.value;
  t.diagnostic(`4,000 votes: pages and 4,000 vote nodes ${(performance.now() - t0).toFixed(0)} ms (the budget is ${BOUNDS.time_budget_ms} ms); `
    + `${walk.statements} statements, ${walk.rows} rows`);
  assert.equal(pages.length, 4);
  assert.deepEqual(pages.flatMap((p) => p.items).map((i) => i.to), votes, "the pages joined are every vote, in order");
  assert.ok(walk.statements <= PER_VOTE_STATEMENTS * votes.length, `the walk ran ${walk.statements} statements; at most ${PER_VOTE_STATEMENTS} a vote`);
  assert.ok(walk.rows <= PER_VOTE_ROWS * votes.length, `the walk read ${walk.rows} rows; at most ${PER_VOTE_ROWS} a vote`);
  /* each vote answered from its page costs a fraction of the same node asked alone (computed inside a transaction) */
  const sample = votes.slice(0, 100);
  const one = metered(w, () => alone(w, () => sample.map((v) => ask(w, v))));
  assert.ok(walk.statements / votes.length <= one.statements / sample.length / 3,
    `a vote cost ${(walk.statements / votes.length).toFixed(1)} statements in the walk, ${(one.statements / sample.length).toFixed(1)} alone`);
  /* the reference: inside a transaction nothing is kept, so every node is computed alone */
  const ref = alone(w, () => ({ pages: [0, 1000, 2000, 3000].map((p) => ask(w, voter, { page: p })), votes: votes.map((v) => ask(w, v)) }));
  assert.deepEqual(pages, ref.pages);
  assert.deepEqual(answers, ref.votes);
  assert.ok(answers.every((a) => a.items.filter((i) => i.kind === "event_voted").length === 2));
  assert.equal(answers.filter((a) => a.items.some((i) => i.kind === "event_within")).length, votes.length / 10);
});

test("R35 R40 R10 an answer kept between reads lasts only while the store is unchanged: a new relation, a sight withdrawn by membership's table, a stale when_cache; a read inside a transaction rolled back keeps nothing; identical calls give identical answers a caller cannot change", () => {
  const { w, voter, votes, meeting, s } = voters(30);
  const v = votes[1];
  ask(w, voter);
  const first = ask(w, v);
  assert.deepEqual(ask(w, v), first, "identical calls, identical answers");
  first.items.length = 0;
  Object.assign(first.items, [{ forged: true }]);
  assert.notDeepEqual(ask(w, v), first, "a caller's change to its answer is not kept");
  assert.ok(!ask(w, v).items.some((i) => i.kind === "event_within"));

  /* a write by this module: a new relation shows at once */
  w.ev.relate({ from: v, to: meeting, kind: "within", attestation: { captureSha: s, extent: doc }, by: MEMBER });
  assert.ok(ask(w, v).items.some((i) => i.kind === "event_within"));

  /* a read inside a transaction rolled back keeps nothing */
  const v2 = votes[2];
  ask(w, v2);
  const inside = alone(w, () => {
    /** @type {OwnerAnswer | undefined} */
    let seen;
    w.record.transact(() => {
      w.ev.relate({ from: v2, to: meeting, kind: "authorises", attestation: { captureSha: s, extent: doc }, by: MEMBER });
      seen = ask(w, v2);
      return { ok: false, reason: "UNDONE" };
    });
    return seen;
  });
  assert.ok(inside);
  assert.ok(inside.items.some((i) => i.kind === "event_authorises"), "seen inside the transaction");
  assert.ok(!ask(w, v2).items.some((i) => i.kind === "event_authorises"), "gone once rolled back");

  /* sight changed by another module's table: a vote attested by a fenced capture */
  w.project("PROJ-2026-0001-f", "alice");
  const fenced = w.capture("fenced", { bundleId: "INFO-2026-0003-f", project: "PROJ-2026-0001-f" });
  const f = heldFact(w.ev.recordDatedFact({ captureSha: fenced, extent: doc, kind: "meeting", value: "2026-02-10", method: "m", by: MEMBER }));
  const hidden = written(w.ev.createEvent({ kind: "vote", attestations: [{ datedFactId: f }], by: MEMBER,
    participants: [{ entityId: voter, role: "present", attestation: 0 }] }));
  assert.equal(ask(w, hidden).items.length, 1);
  const outsider = w.ev.neighbours({ node: hidden, at: AT, viewer: OUTSIDER, scope: null });
  assert.ok(outsider && "items" in outsider);
  assert.equal(outsider.items.length, 0, "the viewer is part of what is asked");
  w.st.sql.exec(`DELETE FROM project_participants WHERE project_id=?`, "PROJ-2026-0001-f");
  assert.equal(ask(w, hidden).items.length, 0, "a sight withdrawn shows at once");

  /* R10: a when_cache made stale answers undetermined at once */
  const v3 = votes[3];
  /** @type {Extra} */
  const day = { at: { value: "2026-02-04", precision: "day", zone: ZONE } };
  assert.ok(ask(w, v3, day).items.length && ask(w, v3, day).items.every((i) => !i.undetermined), "its own day: in");
  w.st.sql.exec(`UPDATE event_when_cache SET value='2020-01-01' WHERE event_id=?`, v3);
  assert.ok(ask(w, v3, day).items.length && ask(w, v3, day).items.every((i) => i.undetermined), "a stale cache fails closed");

  /* the reference agrees with every answer kept */
  for (const n of [voter, ...votes, hidden, meeting]) assert.deepEqual(ask(w, n), alone(w, () => ask(w, n)), n);
  assert.deepEqual(ask(w, v3, day), alone(w, () => ask(w, v3, day)));
});
