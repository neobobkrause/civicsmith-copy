/* events as a connection owner (R35), at the interface: connection-grammar's owner battery over this module's own
   fixture, the default registry's read with and without a host (K1563 (1)), and the hub bound. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, metered, MEMBER, OUTSIDER, ZONE } from "./fixture.mjs";
import { ownerConformance, owners, kindOf, neighbours as registryRead, BOUNDS, hubBoundOf } from "../../../src/connection-grammar/index.mjs";
/** @import { CreateAnswer, DatedFactAnswer } from "../../../src/events/index.mjs" */
/** @import { FixtureStorage } from "./fixture.mjs" */

const doc = { kind: "document" };
const AT = { value: "2026-03-10", precision: "day", zone: ZONE };
/* The event an act wrote, the dated fact one held: else the test fails on the answer. */
/** @param {CreateAnswer} r @returns {string} */
const written = (r) => { if (!("ok" in r) || !r.ok) assert.fail(JSON.stringify(r)); return r.event_id; };
/** @param {DatedFactAnswer} r @returns {string} */
const factId = (r) => { if (!r.ok) assert.fail(JSON.stringify(r)); return r.dated_fact.dated_fact_id; };

test("R35 R51 registered once as owner events with took part (one per role), concerns, within and the six event links (precedes among them); neighbours answers in connection-grammar's shape with evidence and both grade axes, valid at the event's time, and passes ownerConformance", () => {
  const w = world();
  const mine = owners().find((o) => o.owner === "events");
  assert.ok(mine, "registered in the default registry");
  const kinds = mine.kinds.map((k) => k.kind);
  for (const role of ["actor", "organizer", "mover", "seconder", "voted", "present", "speaker", "sender", "recipient", "copied",
                      "signatory", "decider", "author", "implementer", "party", "subject"]) assert.ok(kinds.includes(`event_${role}`), role);
  for (const k of ["concerns", "within", "authorises", "answers", "amends", "reverses", "stated_cause", "precedes"]) assert.ok(kinds.includes(`event_${k}`), k);
  assert.equal(kinds.length, 24);
  const mover = kindOf("event_mover"); assert.ok(mover, "event_mover is a kind"); assert.equal(mover.owner, "events");
  assert.ok(mine.kinds.every((k) => k.class === "evidentiary" && k.word));

  const p = w.entity("Moe");
  w.project("PROJ-2026-0001-f", "alice");
  const hidden = w.capture("fenced", { bundleId: "INFO-2026-0003-f", project: "PROJ-2026-0001-f" });
  const part = [{ entityId: p, role: "present", attestation: 0 }];
  const inside = written(w.event({ value: "2026-03-10", participants: part }));
  const out = written(w.event({ value: "2026-03-20", participants: part }));
  const undated = written(w.event({ participants: part }));
  const fenced = written(w.ev.createEvent({ kind: "meeting", by: MEMBER, participants: part,
    attestations: [{ datedFactId: factId(w.ev.recordDatedFact({ captureSha: hidden, extent: doc, kind: "meeting", value: "2026-03-10", method: "m", by: MEMBER })) }] }));
  /** @param {string} e */
  const id = (e) => { const row = w.one(`SELECT participant_id FROM event_participants WHERE event_id=?`, e); assert.ok(row, e);
    return `events:event_present:${row.participant_id}`; };
  const OWN = mine.kinds;
  /* the battery over this owner's own kinds, through a fresh registry (connection-grammar R5) */
  const battery = ownerConformance({ owner: "events", neighbours: (a) => w.ev.neighbours(a), kinds: OWN, fixture: {
    node: p, at: AT, in: id(inside), out: id(out), undetermined: id(undated), fenced: id(fenced),
    viewers: { sees: MEMBER, blind: OUTSIDER }, expected: [id(inside), id(undated), id(fenced)] } });
  assert.deepEqual(battery.failures, []);
  assert.equal(battery.ok, true);
  /* the shape: evidence and both grade axes */
  const near = w.ev.neighbours({ node: p, at: AT, viewer: MEMBER, scope: null });
  assert.ok(near && "items" in near, JSON.stringify(near));
  const items = near.items;
  const it = items.find((i) => i.id === id(inside));
  assert.ok(it, "the connection inside");
  assert.deepEqual([it.from, it.to, it.kind, it.owner], [p, inside, "event_present", "events"]);
  assert.ok(it.evidence[0], "its evidence");
  assert.match(it.evidence[0].source, /^capture:[0-9a-f]{64}$/);
  assert.deepEqual(Object.keys(it.grade).sort(), ["assertion", "ends"]);
  assert.equal(it.grade.ends.length, 2);
  /* an event node: its participants, concerns and relations, read from both ends */
  const s = w.capture("rel");
  w.ev.relate({ from: undated, to: inside, kind: "within", attestation: { captureSha: s, extent: doc }, by: MEMBER });
  const read = w.ev.neighbours({ node: inside, at: AT, viewer: MEMBER, scope: null });
  assert.ok(read && "items" in read, JSON.stringify(read));
  const around = read.items.map((i) => i.kind).sort();
  assert.deepEqual(around, ["event_present", "event_within"]);
});

test("R35 the registry's read takes an optional host it passes through, else the isolate's one instance, else OWNER_HOST_AMBIGUOUS (K1563 (1))", () => {
  const w1 = world(), w2 = world();
  const p = w1.entity("Ned");
  w1.event({ value: "2026-03-10", participants: [{ entityId: p, role: "actor", attestation: 0 }] });
  /** @param {{host?: {storage: FixtureStorage}, viewer?: undefined, kinds?: never, page?: never}} x the host and viewer asked with; never kinds or a page */
  const ask = (x) => registryRead({ owner: "events", node: p, kinds: ["event_actor"], at: AT, viewer: MEMBER, scope: null, ...x });
  const a1 = ask({ host: w1.host }); assert.ok("items" in a1, JSON.stringify(a1)); assert.equal(a1.items.length, 1);
  const a2 = ask({ host: w2.host }); assert.ok("items" in a2, JSON.stringify(a2)); assert.equal(a2.items.length, 0);
  const a3 = ask({}); assert.ok("refused" in a3, "this isolate holds several instances"); assert.equal(a3.refused, "OWNER_HOST_AMBIGUOUS", "this isolate holds several instances");
  const a4 = ask({ viewer: undefined, host: w1.host }); assert.ok("refused" in a4, JSON.stringify(a4)); assert.equal(a4.refused, "VIEWER_MISSING");
});

test("R35 a node with more than the hub bound of connections is answered hub with no items; pages of at most the fan-out", () => {
  const w = world();
  const p = w.entity("Hub");
  const s = w.capture("hub");
  const f = factId(w.ev.recordDatedFact({ captureSha: s, extent: doc, kind: "meeting", value: "2026-03-10", method: "m", by: MEMBER }));
  for (let i = 0; i <= BOUNDS.hub; i++)
    w.ev.createEvent({ kind: "meeting", attestations: [{ datedFactId: f }], participants: [{ entityId: p, role: "present", attestation: 0 }], by: MEMBER });
  const r = w.ev.neighbours({ node: p, at: AT, viewer: MEMBER, scope: null });
  assert.ok(r && "items" in r, JSON.stringify(r));
  assert.deepEqual(r.items, []);
  assert.ok(r.hub, "a hub");
  assert.equal(r.hub.set_size, BOUNDS.hub + 1);
  const outsider = w.ev.neighbours({ node: p, at: AT, viewer: OUTSIDER, scope: null });
  assert.ok(outsider && "hub" in outsider && outsider.hub, JSON.stringify(outsider));
  assert.equal(outsider.hub.set_size, BOUNDS.hub + 1);
  const nobody = w.ev.neighbours({ node: p, at: AT, viewer: "member:nobody-at-all", scope: null });
  assert.ok(nobody && "hub" in nobody && nobody.hub, JSON.stringify(nobody));
  assert.equal(nobody.hub.set_size, BOUNDS.hub + 1);
});

test("R35 a hub is judged per kind with connection-grammar's hubBoundOf (T36-14, K2079): 1,500 event_voted connections are answered in pages, 1,500 of another kind answered hub, never the whole set against BOUNDS.hub", () => {
  const w = world();
  const voter = w.entity("Vera Voter"), attendee = w.entity("Pat Present");
  const s = w.capture("votes");
  const f = factId(w.ev.recordDatedFact({ captureSha: s, extent: doc, kind: "meeting", value: "2026-03-10", method: "m", by: MEMBER }));
  const value = w.ev.view().vocabulary?.vote_values?.[0]?.value; assert.ok(value, "the profile names a vote value");
  const N = 1500;
  assert.ok(N > BOUNDS.hub && N > hubBoundOf("event_present") && N <= hubBoundOf("event_voted") && N > BOUNDS.fanout);
  for (let i = 0; i < N; i++) {
    w.ev.createEvent({ kind: "vote", attestations: [{ datedFactId: f }], participants: [{ entityId: voter, role: "voted", voteValue: value, attestation: 0 }], by: MEMBER });
    w.ev.createEvent({ kind: "meeting", attestations: [{ datedFactId: f }], participants: [{ entityId: attendee, role: "present", attestation: 0 }], by: MEMBER });
  }
  /* the vote kind's bound (4,000) is not reached: the set is paged at the fan-out, pages joined equal the whole */
  /** @param {string} node @param {number} [page] */
  const ask = (node, page) => w.ev.neighbours({ node, at: AT, viewer: MEMBER, scope: null, ...(page !== undefined ? { page } : {}) });
  const p1 = ask(voter);
  assert.ok(p1 && "items" in p1, JSON.stringify(p1));
  assert.equal(p1.hub, undefined);
  assert.equal(p1.items.length, BOUNDS.fanout);
  assert.equal(p1.next, BOUNDS.fanout);
  const p2 = ask(voter, p1.next);
  assert.ok(p2 && "items" in p2, JSON.stringify(p2));
  assert.equal(p2.items.length, N - BOUNDS.fanout);
  assert.equal(p2.next, undefined);
  const ids = [...p1.items, ...p2.items].map((i) => i.id);
  assert.equal(new Set(ids).size, N);
  assert.ok([...p1.items, ...p2.items].every((i) => i.kind === "event_voted"));
  /* through the registry, which judges each kind against its own bound (connection-grammar R19), it passes whole */
  const viaRegistry = registryRead({ owner: "events", node: voter, kinds: ["event_voted"], at: AT, viewer: MEMBER, scope: null, host: w.host });
  assert.equal("refused" in viaRegistry ? viaRegistry.refused : undefined, undefined);
  assert.ok("items" in viaRegistry, JSON.stringify(viaRegistry)); assert.equal(viaRegistry.items.length, BOUNDS.fanout);
  /* another kind over its bound of 1,000 is a hub, named with its set size and no items */
  const h = ask(attendee);
  assert.ok(h && "items" in h, JSON.stringify(h));
  assert.deepEqual(h.items, []);
  assert.ok(h.hub, "a hub");
  assert.equal(h.hub.set_size, N);
  assert.match(h.hub.why, /event_present/);
  /* a node holding both: the kind over its bound makes it a hub; asked the vote kind alone, it is paged */
  w.ev.createEvent({ kind: "vote", attestations: [{ datedFactId: f }], participants: [{ entityId: attendee, role: "voted", voteValue: value, attestation: 0 }], by: MEMBER });
  const both = ask(attendee);
  assert.ok(both && "hub" in both && both.hub, JSON.stringify(both));
  assert.equal(both.hub.set_size, N);
  const only = w.ev.neighbours({ node: attendee, kinds: ["event_voted"], at: AT, viewer: MEMBER, scope: null });
  assert.ok(only && "items" in only, JSON.stringify(only));
  assert.deepEqual([only.hub, only.items.length], [undefined, 1]);
});

test("R35 a page costs its slice (T36-14, K2119): a member with 4,000 event_voted connections, the vote kind's own bound, is answered in four pages of the fan-out, within a bounded work per vote (N1063: statements and rows, not a clock); a kind not asked reads nothing of the vote set; one more vote makes the member a hub", (t) => {
  const w = world();
  const voter = w.entity("Vic Voter");
  const s = w.capture("term");
  const f = factId(w.ev.recordDatedFact({ captureSha: s, extent: doc, kind: "meeting", value: "2026-03-10", method: "m", by: MEMBER }));
  const value = w.ev.view().vocabulary?.vote_values?.[0]?.value; assert.ok(value, "the profile names a vote value");
  const N = hubBoundOf("event_voted");
  assert.equal(N, 4000);
  const vote = () => w.ev.createEvent({ kind: "vote", attestations: [{ datedFactId: f }], participants: [{ entityId: voter, role: "voted", voteValue: value, attestation: 0 }], by: MEMBER });
  for (let i = 0; i < N; i++) vote();
  const t0 = Date.now();
  /** @type {string[]} */
  const ids = [];
  /** @type {number | undefined} */
  let page = 0;
  let pages = 0;
  /* N1063: four pages cost about 2 statements and 7 rows a vote, measured; bounded with headroom, at any load */
  const read = metered(w, () => {
    do {
      const r = w.ev.neighbours({ node: voter, kinds: ["event_voted"], at: AT, viewer: MEMBER, scope: null, page });
      assert.ok(r && "items" in r, JSON.stringify(r));
      assert.equal(r.hub, undefined);
      assert.ok(r.items.length <= BOUNDS.fanout);
      ids.push(...r.items.map((i) => i.id));
      pages++;
      page = r.next;
    } while (page !== undefined);
  });
  t.diagnostic(`four pages: ${Date.now() - t0} ms (the walk's budget is ${BOUNDS.time_budget_ms} ms); ${read.statements} statements, ${read.rows} rows`);
  assert.equal(pages, N / BOUNDS.fanout);
  assert.equal(new Set(ids).size, N, "the pages joined are the whole set");
  assert.ok(read.statements <= 3 * N, `four pages ran ${read.statements} statements; at most 3 a vote`);
  assert.ok(read.rows <= 9 * N, `four pages read ${read.rows} rows; at most 9 a vote`);
  /* a kind not asked costs nothing of the vote set: filtered in the store, it reads no vote row */
  const none = metered(w, () => w.ev.neighbours({ node: voter, kinds: ["event_present"], at: AT, viewer: MEMBER, scope: null }));
  assert.ok(none.value && "items" in none.value, JSON.stringify(none.value));
  assert.deepEqual(none.value.items, []);
  assert.ok(none.statements <= 5 && none.rows <= 5, `a kind not asked ran ${none.statements} statements and read ${none.rows} rows`);
  vote();
  const hub = w.ev.neighbours({ node: voter, at: AT, viewer: MEMBER, scope: null });
  assert.ok(hub && "hub" in hub && hub.hub, JSON.stringify(hub));
  assert.equal(hub.hub.set_size, N + 1);
});
