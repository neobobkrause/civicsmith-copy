/* events (T48-19): the timeline's world items carry their participants and grades (R50); a cited `precedes` relation
   records which came first when no date settles it, read by `sequence` (R51); a role is answered only through an
   attestation in sight (R40), at the interface. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, MEMBER, OUTSIDER, MACHINE, ZONE } from "./fixture.mjs";
import { ITEM_PARTICIPANTS_MAX } from "../../../src/events/index.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
/** @import { Events, CreateAnswer, DatedFactAnswer, RelateAnswer, ReadEventAnswer, TimelineAnswer, WorldItem, EventItem, EventView, RelationView, ParticipantView } from "../../../src/events/index.mjs" */
/** @import { SqlRow } from "../../../src/membership/index.mjs" */
/** What `relate` is asked. @typedef {{from?: unknown, to?: unknown, kind?: unknown, attestation?: unknown, by?: unknown}} RelateArgs */
/**
 * A world (fixture.mjs's `world`), by the members these helpers use.
 * @typedef {{one: (q: string, ...a: string[]) => SqlRow | null, project: (id: string, participant?: string) => string, capture: (name: string, options?: {bundleId?: string, project?: string}) => string, event: (options?: {value?: string | null}) => CreateAnswer, ev: Events}} World
 */

const doc = { kind: "document" };
const PROJ = "PROJ-2026-0001-f";
/* The event an act wrote, the dated fact one held, the relation one recorded, the event view one read: else the test
   fails on the answer. */
/** @param {CreateAnswer} r @returns {string} */
const written = (r) => { if (!("ok" in r) || !r.ok) assert.fail(JSON.stringify(r)); return r.event_id; };
/** @param {DatedFactAnswer} r @returns {string} */
const factId = (r) => { if (!r.ok) assert.fail(JSON.stringify(r)); return r.dated_fact.dated_fact_id; };
/** @param {RelateAnswer} r @returns {RelationView} */
const relation = (r) => { if (!r.ok || !("relation" in r)) assert.fail(JSON.stringify(r)); return r.relation; };
/** @param {ReadEventAnswer} r @returns {EventView} */
const eventOf = (r) => { if (!r.ok || !r.found) assert.fail(JSON.stringify(r)); return r.event; };
/* A capture fenced in a project alice belongs to and the outsider does not (membership R43). */
/** @param {World} w @param {string} name @returns {string} */
const fenced = (w, name) => { if (!w.one(`SELECT 1 AS x FROM bundles WHERE bundle_id=?`, PROJ)) w.project(PROJ, "alice");
  return w.capture(name, { bundleId: `INFO-2026-0003-${name}`, project: PROJ }); };
/** @param {TimelineAnswer} t @param {string} id @returns {WorldItem} */
const item = (t, id) => { if (!t.ok || !t.world) assert.fail(JSON.stringify(t));
  const it = [...t.world.items, ...t.world.placed_nowhere].find((i) => i.event_id === id); assert.ok(it, id); return it; };
/* R50: an item's participants are R26's, superseded rows left out, at most the bound, in R26's order */
/** @param {World} w @param {string} id @param {string} viewer @returns {ParticipantView[]} */
const asRead = (w, id, viewer) => eventOf(w.ev.readEvent({ eventId: id, viewer })).participants.filter((p) => !p.superseded);

test("R50 a world item answers its participants as R26 answers them (entity, role, vote value, attestation, both grades) with participants_total and participants_truncated, and grade, its governing attestation's grade: a meeting with a mover and two voted participants answers all three", () => {
  const w = world();
  const value = w.ev.view().vocabulary?.vote_values?.[0]?.value; assert.ok(value, "the profile names a vote value");
  const [mo, v1, v2] = ["Mo Mover", "Val Voter", "Vera Voter"].map((l) => w.entity(l));
  assert.ok(mo && v1 && v2);
  const e = written(w.event({ value: "2026-03-10", participants: [{ entityId: mo, role: "mover", attestation: 0 },
    { entityId: v1, role: "voted", voteValue: value, attestation: 0 }, { entityId: v2, role: "voted", voteValue: value, attestation: 0 }] }));
  const it = item(w.ev.timeline({ set: [mo], viewer: MEMBER }), e);
  assert.deepEqual(it.participants, asRead(w, e, MEMBER));
  assert.deepEqual(it.participants.map((p) => [p.entity_id, p.role, p.vote_value ?? null]), [[mo, "mover", null], [v1, "voted", value], [v2, "voted", value]]);
  for (const p of it.participants) assert.deepEqual(Object.keys(p.grades).sort(), ["attestation", "resolution"], "two axes, never one grade");
  assert.deepEqual([it.participants_total, it.participants_truncated], [3, false]);
  const v = eventOf(w.ev.readEvent({ eventId: e, viewer: MEMBER }));
  const gov = v.attestations.find((a) => a.attestation_id === v.governing); assert.ok(gov, "the governing attestation");
  assert.equal(it.grade, gov.grade);
  assert.equal(it.grade, "B");
  assert.equal(it.grade_why, undefined);
  /* the item keeps its kind, when, roles and concerns beside them */
  assert.ok(it.when, "the item's when");
  assert.deepEqual([it.kind, it.when.value, it.roles], ["meeting", "2026-03-10", ["mover"]]);
  /* an event of the set itself answers the same */
  assert.deepEqual(item(w.ev.timeline({ set: [e], viewer: MEMBER }), e).participants, it.participants);
});

test("R50 R40 only what the viewer may see is answered or counted: a participant attested only in a hidden capture is absent and uncounted (control: a viewer who may see it is answered it)", () => {
  const w = world();
  const a = w.entity("Ann"), b = w.entity("Ben");
  const open = w.capture("open"), hidden = fenced(w, "hid");
  const f = factId(w.ev.recordDatedFact({ captureSha: open, extent: doc, kind: "meeting", value: "2026-04-01", method: "m", by: MEMBER }));
  const e = written(w.ev.createEvent({ kind: "meeting", attestations: [{ datedFactId: f }, { captureSha: hidden, extent: doc }], by: MEMBER,
    participants: [{ entityId: a, role: "present", attestation: 0 }, { entityId: b, role: "present", attestation: 1 }] }));
  const out = item(w.ev.timeline({ set: [a], viewer: OUTSIDER }), e);
  assert.deepEqual(out.participants.map((p) => p.entity_id), [a]);
  assert.deepEqual([out.participants_total, out.participants_truncated], [1, false]);
  const ins = item(w.ev.timeline({ set: [a], viewer: MEMBER }), e);
  assert.deepEqual(ins.participants.map((p) => p.entity_id), [a, b], "control: the viewer who may see it");
  assert.equal(ins.participants_total, 2);
  assert.deepEqual(ins.participants, asRead(w, e, MEMBER));
});

test("R50 superseded rows are left out; at most 50 participants per item in R26's order with the total and truncated; the 'what we did' lanes are unchanged", () => {
  const w = world();
  const s = w.capture("big");
  const f = factId(w.ev.recordDatedFact({ captureSha: s, extent: doc, kind: "meeting", value: "2026-05-01", method: "m", by: MEMBER }));
  const people = Array.from({ length: ITEM_PARTICIPANTS_MAX + 2 }, /** @param {unknown} _ @param {number} i */ (_, i) => w.entity(`P${i}`));
  const e = written(w.ev.createEvent({ kind: "meeting", attestations: [{ datedFactId: f }], by: MEMBER,
    participants: people.map((entityId) => ({ entityId, role: "present", attestation: 0 })) }));
  const firstRow = w.rows(`SELECT participant_id FROM event_participants WHERE event_id=? ORDER BY participant_id`, e)[0];
  assert.ok(firstRow, "the event's first participant row");
  const first = firstRow.participant_id;
  const fixed = w.entity("Corrected");
  w.ev.correctParticipant({ participantId: first, entityId: fixed, reason: "the minutes name another", by: MEMBER });
  w.ev.registerEventSource("actions", () => ({ items: [{ at: "2026-05-02", label: "we wrote", ref: "ACT-1", kind: "letter" }] }));
  const t = w.ev.timeline({ set: [people[1]], viewer: MEMBER });
  const it = item(t, e);
  assert.equal(ITEM_PARTICIPANTS_MAX, 50);
  assert.equal(it.participants.length, 50);
  assert.deepEqual([it.participants_total, it.participants_truncated], [ITEM_PARTICIPANTS_MAX + 2, true]);
  assert.deepEqual(it.participants, asRead(w, e, MEMBER).slice(0, 50), "R26's order");
  assert.ok(!it.participants.some((p) => p.participant_id === Number(first) || p.superseded), "the superseded row is left out");
  assert.ok(asRead(w, e, MEMBER).some((p) => p.entity_id === fixed), "its replacement stands");
  assert.ok(t.ok && t.ours, "the timeline answers the lane of what we did");
  assert.deepEqual(t.ours.sources.map((x) => { assert.ok("items" in x, x.source); return [x.source, x.truncated, x.items.map(({ order, ...i }) => i)]; }),
    [["actions", false, [{ at: "2026-05-02", label: "we wrote", ref: "ACT-1", kind: "letter" }]]]);
  const lane = t.ours.sources[0]; assert.ok(lane && "items" in lane, "the actions lane");
  assert.ok(lane.items.every((i) => !("participants" in i) && !("grade" in i)), "a source's items gain nothing");
});

test("R50 an item placed nowhere answers grade null with grade_why saying no attestation dates it; so does one whose dated attestation the viewer cannot see, and one whose cache is stale says so", () => {
  const w = world();
  const p = w.entity("Una");
  const part = [{ entityId: p, role: "present", attestation: 0 }];
  const undated = written(w.event({ participants: part }));
  const hidden = fenced(w, "gov");
  const hf = factId(w.ev.recordDatedFact({ captureSha: hidden, extent: doc, kind: "meeting", value: "2026-06-01", method: "m", by: MEMBER }));
  const half = written(w.ev.createEvent({ kind: "meeting", attestations: [{ datedFactId: hf }, { captureSha: w.capture("seen"), extent: doc }], by: MEMBER,
    participants: [{ entityId: p, role: "present", attestation: 1 }] }));
  const t = w.ev.timeline({ set: [p], viewer: OUTSIDER });
  assert.ok(t.ok && t.world, "the timeline answers the world lane");
  for (const id of [undated, half]) {
    const it = item(t, id);
    assert.ok(t.world.placed_nowhere.includes(it), id);
    assert.equal(it.grade, null);
    assert.deepEqual(it.grade_why, { key: "events.why.grade_placed_nowhere", vars: {} });
    assert.equal(it.participants_total, 1);
  }
  /* control: the member who may see the governing attestation is answered its grade */
  assert.equal(item(w.ev.timeline({ set: [p], viewer: MEMBER }), half).grade, "B");
  const dated = written(w.event({ value: "2026-06-02", participants: part }));
  w.st.sql.exec(`UPDATE event_when_cache SET value='2020-01-01' WHERE event_id=?`, dated);
  const stale = item(w.ev.timeline({ set: [p], viewer: MEMBER }), dated);
  assert.deepEqual([stale.grade, stale.why], [null, { key: "events.why.cache_stale", vars: {} }]);
  assert.deepEqual(stale.grade_why, { key: "events.why.grade_time_unread", vars: {} });
});

test("R40 a role is answered only through an attestation in sight: a role resting on a hidden capture is not answered beside a visible one (eventsFor, timeline)", () => {
  const w = world();
  const p = w.entity("Rho");
  const open = w.capture("r-open"), hidden = fenced(w, "r-hid");
  const e = written(w.ev.createEvent({ kind: "meeting", attestations: [{ captureSha: open, extent: doc }, { captureSha: hidden, extent: doc }], by: MEMBER,
    participants: [{ entityId: p, role: "present", attestation: 0 }, { entityId: p, role: "speaker", attestation: 1 }] }));
  /** @param {string} viewer */
  const roles = (viewer) => {
    const listed = w.ev.eventsFor({ entity: p, viewer }), drawn = w.ev.timeline({ set: [p], viewer });
    if (!listed.ok || !drawn.ok || !drawn.world) assert.fail(JSON.stringify([listed, drawn]));
    /** @type {EventItem[][]} */
    const lists = [[...listed.events, ...listed.placed_nowhere], [...drawn.world.items, ...drawn.world.placed_nowhere]];
    return lists.map((xs) => { const i = xs.find((x) => x.event_id === e); assert.ok(i, e); return i.roles; });
  };
  assert.deepEqual(roles(OUTSIDER), [["present"], ["present"]]);
  assert.deepEqual(roles(MEMBER), [["present", "speaker"], ["present", "speaker"]], "control: the viewer who may see both");
});

/* ---- R51 ---- */

/* Two events on the same day at day precision: their dates leave the order undetermined (R31). */
/** @param {World} w @param {string} [day] @returns {[string, string]} */
function sameDay(w, day = "2026-07-01") {
  return [written(w.event({ value: day })), written(w.event({ value: day }))];
}

test("R51 two meetings with day-precision whens on the same day, related precedes from a cited extent, answer before with basis cited, the relation's id and its two grades, never as computed from dates; the pair asked the other way answers after", () => {
  const w = world();
  const [a, b] = sameDay(w);
  assert.equal(w.ev.sequence({ a, b, viewer: MEMBER }).answer, "undetermined");
  const s = w.capture("order");
  const r = w.ev.relate({ from: a, to: b, kind: "precedes", attestation: { captureSha: s, extent: doc }, by: MEMBER });
  assert.equal(r.ok, true);
  assert.ok(r.ok && "relation" in r, JSON.stringify(r));
  assert.deepEqual(r.relation.grade, { assertion: "B", ends: ["B", "B"] }, "held with its two grades");
  const q = w.ev.sequence({ a, b, viewer: MEMBER });
  assert.ok(q.ok, JSON.stringify(q));
  assert.deepEqual([q.answer, q.basis, q.relation_id], ["before", "cited", r.relation.relation_id]);
  assert.deepEqual(q.grade, r.relation.grade);
  assert.ok(q.dates_why && typeof q.dates_why === "object", "why the dates do not settle it, a key with its fills");
  assert.equal(typeof q.dates_why.key, "string", "why the dates do not settle it, a key with its fills");
  const back = w.ev.sequence({ a: b, b: a, viewer: MEMBER });
  assert.deepEqual([back.answer, back.basis, back.relation_id], ["after", "cited", r.relation.relation_id]);
  /* testimony is a citation too, graded D (R17) */
  const [c, d] = sameDay(w, "2026-07-02");
  const t = w.ev.relate({ from: c, to: d, kind: "precedes", attestation: { testimony: "I saw the first end before the second began" }, by: MEMBER });
  assert.ok(t.ok && "relation" in t, JSON.stringify(t));
  assert.equal(t.relation.grade.assertion, "D");
  assert.equal(w.ev.sequence({ a: c, b: d, viewer: MEMBER }).basis, "cited");
});

test("R51 the same act on two events on different days is refused ORDER_ALREADY_DATED naming R31's answer, after R17's refusals; a machine stamp is refused MEMBER_ACT_ONLY; nothing is written", () => {
  const w = world();
  const a = written(w.event({ value: "2026-07-01" })), b = written(w.event({ value: "2026-07-03" }));
  const s = w.capture("dated");
  /** @param {RelateArgs} x */
  const rel = (x) => w.ev.relate({ from: a, to: b, kind: "precedes", attestation: { captureSha: s, extent: doc }, by: MEMBER, ...x });
  const [c, d] = sameDay(w);
  const before = w.rows(`SELECT * FROM event_relations`).length + w.rows(`SELECT * FROM event_attestations`).length;
  const r = rel({});
  assert.ok(!r.ok && "answer" in r, JSON.stringify(r));
  assert.deepEqual([r.ok, r.reason, r.answer], [false, "ORDER_ALREADY_DATED", "before"]);
  assert.match(r.detail, /before/);
  const back = rel({ from: b, to: a }); assert.ok("answer" in back, JSON.stringify(back));
  assert.equal(back.answer, "after");
  /* R17's refusals come first */
  const self = rel({ to: a }); assert.ok(!self.ok, "SELF_RELATION"); assert.equal(self.reason, "SELF_RELATION");
  const none = rel({ to: "EVT-2026-aaaaaaaaaaaaaaaa" }); assert.ok(!none.ok, "NO_SUCH_EVENT"); assert.equal(none.reason, "NO_SUCH_EVENT");
  const unattested = rel({ attestation: null }); assert.ok(!unattested.ok, "NO_ATTESTATION"); assert.equal(unattested.reason, "NO_ATTESTATION");
  const unextended = rel({ attestation: { captureSha: s } }); assert.ok(!unextended.ok, "NO_EXTENT"); assert.equal(unextended.reason, "NO_EXTENT");
  /* R41: only a member records an order */
  for (const by of [MACHINE, null]) {
    const m = w.ev.relate({ from: c, to: d, kind: "precedes", attestation: { captureSha: s, extent: doc }, by });
    assert.ok(!m.ok, "MEMBER_ACT_ONLY"); assert.equal(m.reason, "MEMBER_ACT_ONLY");
  }
  assert.equal(w.rows(`SELECT * FROM event_relations`).length + w.rows(`SELECT * FROM event_attestations`).length, before, "a refusal writes nothing");
  /* control: the same member act on an undetermined pair is held */
  assert.equal(w.ev.relate({ from: c, to: d, kind: "precedes", attestation: { captureSha: s, extent: doc }, by: MEMBER }).ok, true);
});

test("R51 two standing relations ordering the pair both ways answer undetermined, \"the cited orders disagree\", with both ids; no order is inferred through a chain; a withdrawn relation or one the viewer cannot see orders nothing", () => {
  const w = world();
  const [a, b] = sameDay(w);
  const c = written(w.event({ value: "2026-07-01" }));
  const s = w.capture("both"), t = w.capture("other");
  const ab = relation(w.ev.relate({ from: a, to: b, kind: "precedes", attestation: { captureSha: s, extent: doc }, by: MEMBER })).relation_id;
  const bc = relation(w.ev.relate({ from: b, to: c, kind: "precedes", attestation: { captureSha: s, extent: doc }, by: MEMBER })).relation_id;
  const chain = w.ev.sequence({ a, b: c, viewer: MEMBER });
  assert.equal(chain.answer, "undetermined", "a precedes b precedes c says nothing of a and c");
  assert.equal(chain.basis, undefined);
  const ba = relation(w.ev.relate({ from: b, to: a, kind: "precedes", attestation: { captureSha: t, extent: doc }, by: MEMBER })).relation_id;
  const q = w.ev.sequence({ a, b, viewer: MEMBER });
  assert.deepEqual([q.answer, q.why, q.relation_ids], ["undetermined", { key: "events.why.cited_orders_disagree", vars: {} }, [ab, ba]]);
  w.ev.withdrawRelation({ relationId: ba, reason: "the second source misread it", by: MEMBER });
  assert.deepEqual([w.ev.sequence({ a, b, viewer: MEMBER }).answer, w.ev.sequence({ a, b, viewer: MEMBER }).relation_id], ["before", ab]);
  w.ev.withdrawRelation({ relationId: ab, reason: "withdrawn", by: MEMBER });
  assert.equal(w.ev.sequence({ a, b, viewer: MEMBER }).answer, "undetermined", "a withdrawn relation orders nothing");
  /* sight: a relation cited from a capture the viewer cannot see orders nothing for that viewer */
  const hid = fenced(w, "o-hid");
  w.ev.relate({ from: b, to: c, kind: "precedes", attestation: { captureSha: hid, extent: doc }, by: MEMBER });
  w.ev.withdrawRelation({ relationId: bc, reason: "superseded by the fenced source", by: MEMBER });
  assert.equal(w.ev.sequence({ a: b, b: c, viewer: MEMBER }).basis, "cited");
  assert.equal(w.ev.sequence({ a: b, b: c, viewer: OUTSIDER }).answer, "undetermined");
  assert.equal(w.ev.sequence({ a: b, b: c, viewer: null }).answer, "undetermined", "an absent viewer sees no cited order");
});

test("R51 when an attestation later dates the pair, the dates govern and the relation is answered beside with agrees true or false; it is never withdrawn by the module; sequence is computed on each read and stores nothing", () => {
  const w = world();
  const [a, b] = sameDay(w);
  const s = w.capture("later");
  const id = relation(w.ev.relate({ from: a, to: b, kind: "precedes", attestation: { captureSha: s, extent: doc }, by: MEMBER })).relation_id;
  /** @param {string} e @param {string} value */
  const date = (e, value) => {
    const f = factId(w.ev.recordDatedFact({ captureSha: s, extent: doc, kind: "meeting", value, method: "m", by: MEMBER }));
    const attested = w.ev.attest({ eventId: e, attestation: { datedFactId: f }, by: MEMBER }); assert.ok(attested.ok, JSON.stringify(attested));
    const att = attested.attestation_id;
    w.ev.chooseGoverning({ eventId: e, attestationId: att, reason: "a closer reading", by: MEMBER });
  };
  date(a, "2026-07-01T09:00");
  date(b, "2026-07-01T14:00");
  const agree = w.ev.sequence({ a, b, viewer: MEMBER });
  assert.ok(agree.ok && agree.cited, JSON.stringify(agree));
  assert.deepEqual([agree.answer, agree.basis], ["before", "dates"]);
  assert.deepEqual(agree.cited.map((c) => [c.relation_id, c.agrees]), [[id, true]]);
  date(b, "2026-07-01T08:00");
  const disagree = w.ev.sequence({ a, b, viewer: MEMBER });
  assert.ok(disagree.ok && disagree.cited, JSON.stringify(disagree));
  assert.deepEqual([disagree.answer, disagree.basis, disagree.cited.map((c) => c.agrees)], ["after", "dates", [false]]);
  const held = w.one(`SELECT withdrawn_at FROM event_relations WHERE relation_id=?`, id); assert.ok(held, "the relation's row");
  assert.equal(held.withdrawn_at, null, "never withdrawn by the module");
  /* nothing stored: a read writes no row anywhere */
  const count = () => w.rows(`SELECT name FROM sqlite_master WHERE type='table'`)
    .map((t) => { const n = w.one(`SELECT COUNT(*) AS n FROM "${t.name}"`); assert.ok(n, `${t.name}`); return n.n; }).join(",");
  const was = count();
  w.ev.sequence({ a, b, viewer: MEMBER });
  assert.equal(count(), was);
  /* control: a pair the dates order with no relation answers no cited list */
  const x = written(w.event({ value: "2026-01-01" }));
  assert.equal(w.ev.sequence({ a: x, b: a, viewer: MEMBER }).cited, undefined);
});

test("R51 R35 precedes is one of the event links: neighbours answers it as an event_precedes connection with its evidence and both grade axes; readEvent answers it among the relations", () => {
  const w = world();
  const [a, b] = sameDay(w);
  const s = w.capture("link");
  const rid = relation(w.ev.relate({ from: a, to: b, kind: "precedes", attestation: { captureSha: s, extent: doc }, by: MEMBER })).relation_id;
  const n = w.ev.neighbours({ node: a, kinds: ["event_precedes"], at: { value: "2026-07-01", precision: "day", zone: ZONE }, viewer: MEMBER, scope: null });
  assert.ok(n && "items" in n, JSON.stringify(n));
  assert.deepEqual(n.items.map((i) => [i.id, i.from, i.to, i.kind]), [[`events:event_precedes:${rid}`, a, b, "event_precedes"]]);
  assert.ok(n.items[0], "the precedes connection");
  assert.deepEqual(n.items[0].evidence, [{ source: `capture:${s}`, extent: doc }]);
  assert.deepEqual(n.items[0].grade, { assertion: "B", ends: ["B", "B"] });
  const v = eventOf(w.ev.readEvent({ eventId: b, viewer: MEMBER })).relations;
  assert.deepEqual(v.map((r) => [r.kind, r.direction, r.from]), [["precedes", "in", a]]);
});

/* ---- R52 ---- */

test("R52 R34's NOT_A_PROCEEDING is entities.notAProceeding's answer (its R53): code, catalogue row and sentence, with the entity asked; through the op too; nothing written (control: a proceeding is not refused)", async () => {
  const { notAProceeding } = await import("../../../src/entities/index.mjs");
  const { eventsOps } = await import("../../../src/events/index.mjs");
  const w = world();
  const person = w.entity("Kim");
  const r = w.ev.proceedingStatusAt({ proceeding: person, at: "2026-01-01", viewer: MEMBER });
  assert.deepEqual(r, notAProceeding(localize("events.index.status_as_of_a_date", "status as of a date is read of an entity of kind proceeding"), { entity_id: person }));
  assert.ok("entity_id" in r, JSON.stringify(r));
  assert.deepEqual([r.ok, r.reason, r.code, r.entity_id], [false, "NOT_A_PROCEEDING", "NOT_A_PROCEEDING", person]);
  assert.equal(r.translation, notAProceeding().translation);
  assert.equal(r.check, notAProceeding().check);
  const url = new URL(`https://x.test/?proceeding=${person}&at=2026-01-01&viewer=${MEMBER}`);
  assert.deepEqual(eventsOps(w.ev, url, {}).proceedingstatus(), r);
  assert.equal(w.rows(`SELECT * FROM events`).length, 0);
  const proc = w.proceeding("Suit one");
  const status = w.ev.proceedingStatusAt({ proceeding: proc, at: "2026-01-01", viewer: MEMBER });
  assert.notEqual("reason" in status ? status.reason : undefined, "NOT_A_PROCEEDING");
});

test("R50 the event view's why for a dated attestation the viewer cannot see is {key, vars}, key events.why.dated_attestation_see; control: a viewer who may see it is given no why", () => {
  const w = world();
  const p = w.entity("Una");
  const hidden = fenced(w, "gov");
  const hf = factId(w.ev.recordDatedFact({ captureSha: hidden, extent: doc, kind: "meeting", value: "2026-06-01", method: "m", by: MEMBER }));
  const half = written(w.ev.createEvent({ kind: "meeting", attestations: [{ datedFactId: hf }, { captureSha: w.capture("seen"), extent: doc }], by: MEMBER,
    participants: [{ entityId: p, role: "present", attestation: 1 }] }));
  const seen = eventOf(w.ev.readEvent({ eventId: half, viewer: OUTSIDER }));
  assert.equal(seen.when, null);
  assert.deepEqual(seen.why, { key: "events.why.dated_attestation_see", vars: {} });
  assert.equal(eventOf(w.ev.readEvent({ eventId: half, viewer: MEMBER })).why, undefined);
});
