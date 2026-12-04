/* events: the reads (R26–R34) and sight (R40), at the interface. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, testView, MEMBER, OUTSIDER } from "./fixture.mjs";
import { LIMIT_MAX, eventsOps } from "../../../src/events/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { reasonText } from "../../../src/events/reasons.mjs";
/** @import { CreateAnswer, ReadEventAnswer, EventsForAnswer, TimelineAnswer, Sequence, NoSuchEvent, WhoWasSentAnswer, StatementsAnswer, ProceedingStatus, Refusal, AttestAnswer, When, SourceQuery } from "../../../src/events/index.mjs" */

const doc = { kind: "document" };

/** The event an act wrote: its answer, which must be one written. @param {CreateAnswer} r */
function written(r) { assert.ok("ok" in r && r.ok); return r; }
/** A read's answer, which must not be refused. @param {ReadEventAnswer} r */
function answered(r) { assert.ok(r.ok); return r; }
/** A read's answer, which must have found the event. @param {ReadEventAnswer} r */
function found(r) { assert.ok(r.ok && r.found); return r; }
/** An entity's events, which must not be refused. @param {EventsForAnswer} r */
function listed(r) { assert.ok(r.ok); return r; }
/** A timeline's world lane, which must be answered. @param {TimelineAnswer} r */
function worldOf(r) { assert.ok(r.ok && r.world); return r.world; }
/**
 * An answer here, which must be a refusal.
 * @param {ReadEventAnswer | EventsForAnswer | TimelineAnswer | Sequence | NoSuchEvent | WhoWasSentAnswer | StatementsAnswer | ProceedingStatus | Refusal | AttestAnswer} r
 */
function refused(r) { assert.ok(!r.ok); return r; }
/** The value of an item's when, which must be held. @param {{when: When | null}} x */
function dateOf(x) { assert.ok(x.when); return x.when.value; }

test("R26 readEvent: NO_EVENT for an empty id, found: false for an absent one, an alias answers its kept event; it answers kind, status, when, where, concerns, within, attestations with grades, participants with superseded rows, relations in and out, merges and splits", () => {
  const w = world();
  assert.equal(refused(w.ev.readEvent({ eventId: "", viewer: MEMBER })).reason, "NO_EVENT");
  assert.deepEqual(w.ev.readEvent({ eventId: "EVT-2026-aaaaaaaaaaaaaaaa", viewer: MEMBER }), { ok: true, found: false, event_id: "EVT-2026-aaaaaaaaaaaaaaaa" });
  const p = w.entity("Ada"), q = w.entity("Bea");
  const meeting = written(w.event({ value: "2026-04-01", where: "the town hall", concerns: [p], participants: [{ entityId: p, role: "present", attestation: 0 }] })).event_id;
  const item = written(w.event({ kind: "vote" })).event_id;
  const s = w.capture("r26");
  w.ev.relate({ from: item, to: meeting, kind: "within", attestation: { captureSha: s, extent: doc }, by: MEMBER });
  const [row] = w.rows(`SELECT participant_id FROM event_participants`);
  assert.ok(row);
  const pid = row.participant_id;
  w.ev.correctParticipant({ participantId: pid, entityId: q, reason: "misread", by: MEMBER });
  const dup = written(w.event({ value: "2026-04-01" })).event_id;
  w.ev.mergeEvents({ keep: meeting, absorb: dup, reason: "same meeting", by: MEMBER });
  const v = w.ev.readEvent({ eventId: dup, viewer: MEMBER });
  assert.ok(v.ok && v.found);
  assert.equal(v.alias_of, meeting);
  const e = v.event;
  for (const k of ["kind", "status", "when", "where", "concerns", "within", "attestations", "participants", "relations", "merges_and_splits"]) assert.ok(k in e, k);
  assert.equal(e.where, "the town hall");
  assert.deepEqual(e.concerns, [p]);
  assert.ok(e.attestations.every((a) => "grade" in a));
  assert.equal(e.participants.filter((x) => x.superseded).length, 1);
  assert.deepEqual(e.relations.map((r) => [r.kind, r.direction, r.from]), [["within", "in", item]]);
  assert.deepEqual(found(w.ev.readEvent({ eventId: item, viewer: MEMBER })).event.within, [meeting]);
  assert.ok(e.merges_and_splits[0]);
  assert.equal(e.merges_and_splits[0].kind, "merged_in");
});

test("R27 eventsFor: the events an entity takes part in or that concern it, in R31's order with its roles; limit clamped 1–500 (default 100), truncated by reading one past", () => {
  const w = world();
  const p = w.entity("Cal");
  assert.equal(refused(w.ev.eventsFor({ entity: "", viewer: MEMBER })).reason, "NO_ENTITY");
  for (const d of ["2026-03-03", "2026-01-01", "2026-02-02"]) w.event({ value: d, participants: [{ entityId: p, role: "speaker", attestation: 0 }] });
  const c = written(w.event({ value: "2026-01-15", concerns: [p] })).event_id;
  w.event({ value: "2026-01-16" });
  const r = w.ev.eventsFor({ entity: p, viewer: MEMBER });
  assert.ok(r.ok);
  assert.deepEqual(r.events.map((e) => dateOf(e)), ["2026-01-01", "2026-01-15", "2026-02-02", "2026-03-03"]);
  const ce = r.events.find((e) => e.event_id === c);
  assert.ok(ce);
  assert.deepEqual(ce.roles, []);
  assert.equal(ce.concerns, true);
  assert.ok(r.events[0]);
  assert.deepEqual(r.events[0].roles, ["speaker"]);
  assert.equal(r.limit, 100);
  const two = w.ev.eventsFor({ entity: p, limit: 2, viewer: MEMBER });
  assert.ok(two.ok);
  assert.deepEqual([two.events.length, two.truncated, two.limit], [2, true, 2]);
  assert.equal(listed(w.ev.eventsFor({ entity: p, limit: 9999, viewer: MEMBER })).limit, LIMIT_MAX);
  assert.equal(listed(w.ev.eventsFor({ entity: p, limit: 0, viewer: MEMBER })).limit, 100);
  assert.equal(listed(w.ev.eventsFor({ entity: p, limit: -4, viewer: MEMBER })).limit, 1);
  assert.equal(listed(w.ev.eventsFor({ entity: p, kinds: ["vote"], viewer: MEMBER })).events.length, 0);
  assert.deepEqual(listed(w.ev.eventsFor({ entity: p, from: "2026-01-10", to: "2026-02-28", viewer: MEMBER })).events.map((e) => dateOf(e)), ["2026-01-15", "2026-02-02"]);
});

test("R28 R30 timeline: an explicit set (NO_SET when empty), the world's events and, apart, each registered source's items; the lanes never interleaved; a source that throws answered as {source, error} beside the others", () => {
  const w = world();
  const p = w.entity("Dee");
  assert.equal(refused(w.ev.timeline({ set: [], viewer: MEMBER })).reason, "NO_SET");
  w.event({ value: "2026-05-05", participants: [{ entityId: p, role: "actor", attestation: 0 }] });
  assert.equal(w.ev.registerEventSource("actions", /** @param {SourceQuery} q */ ({ set }) => [{ at: "2026-05-06T10:00:00Z", label: "we wrote", ref: "ACTN-2026-0001-x", kind: "letter", set }]).ok, true);
  assert.equal(w.ev.registerEventSource("escalation", () => { throw new Error("down"); }).ok, true);
  const declared = w.ev.registerEventSource("actions", () => []);
  assert.ok(!declared.ok);
  assert.equal(declared.reason, "LISTENER_DECLARED");
  const malformed = w.ev.registerEventSource("docket", "x");
  assert.ok(!malformed.ok);
  assert.equal(malformed.reason, "LISTENER_MALFORMED");
  const t = w.ev.timeline({ set: [p], viewer: MEMBER });
  assert.ok(t.ok && t.world && t.ours);
  assert.equal(t.world.label, word("screen.timeline.lane.world"));
  assert.equal(t.world.items.length, 1);
  assert.equal(t.ours.label, word("screen.timeline.lane.ours"));
  assert.deepEqual(t.ours.sources.map((s) => s.source), ["actions", "escalation"], "MODULE_ORDER");
  const [s0, s1] = t.ours.sources;
  assert.ok(s0 && "items" in s0);
  assert.deepEqual(s0.items.map(({ order, ...x }) => x), [{ at: "2026-05-06T10:00:00Z", label: "we wrote", ref: "ACTN-2026-0001-x", kind: "letter" }]);
  assert.ok(s1 && "error" in s1);
  assert.match(s1.error, /down/);
  assert.ok(!t.world.items.some((i) => "ref" in i), "no item of ours in the world's lane");
  assert.deepEqual(Object.keys(w.ev.timeline({ set: [p], lanes: ["world"], viewer: MEMBER })).sort(), ["ok", "set", "world"]);
});

test("R29 within a lane items in R31's order, undetermined orders shown with their bands, items with no when apart as placed nowhere; a dated read bounds only the placed items and still lists every placed-nowhere item; limit per lane", () => {
  const w = world();
  const p = w.entity("Eve");
  const part = [{ entityId: p, role: "present", attestation: 0 }];
  const day = written(w.event({ value: "2026-06-10", participants: part })).event_id;
  const minute = written(w.event({ value: "2026-06-10T14:00", participants: part })).event_id;
  const later = written(w.event({ value: "2026-06-12", participants: part })).event_id;
  const nowhere = written(w.event({ participants: part })).event_id;
  const t = worldOf(w.ev.timeline({ set: [p], viewer: MEMBER }));
  assert.deepEqual(t.items.map((i) => i.event_id), [day, minute, later]);
  const d = t.items[0];
  assert.ok(d);
  assert.ok(d.order.undetermined);
  assert.deepEqual([d.order.undetermined, d.order.with, d.order.band], [true, [minute], { start: "2026-06-10T03:00:00Z", end: "2026-06-11T03:00:00Z" }]);
  assert.ok(t.items[2]);
  assert.equal(t.items[2].order.undetermined, false);
  assert.deepEqual(t.placed_nowhere.map((i) => i.event_id), [nowhere]);
  assert.equal(worldOf(w.ev.timeline({ set: [p], limit: 1, viewer: MEMBER })).truncated, true);
  /* a dated read bounds only the placed items: every placed-nowhere item of the set is still listed apart (N602) */
  for (const [from, to] of [["2026-06-11", null], [null, "2026-06-09"], ["2026-06-12", "2026-06-12"], ["2027-01-01", "2027-12-31"]]) {
    const d2 = worldOf(w.ev.timeline({ set: [p], from, to, viewer: MEMBER }));
    assert.deepEqual(d2.placed_nowhere.map((i) => i.event_id), [nowhere], `${from}..${to}`);
    assert.ok(d2.items.every((i) => i.when), "no unplaced item among the placed");
  }
  assert.deepEqual(worldOf(w.ev.timeline({ set: [p], from: "2026-06-11", viewer: MEMBER })).items.map((i) => i.event_id), [later]);
  assert.deepEqual(worldOf(w.ev.timeline({ set: [p], from: "2027-01-01", viewer: MEMBER })).items, []);
  assert.equal(refused(w.ev.timeline({ set: [p], from: "2026-02-31", viewer: MEMBER })).reason, "BAD_DATE");
  /* the limit holds per lane for the placed-nowhere list too */
  w.event({ participants: part });
  const cut = worldOf(w.ev.timeline({ set: [p], from: "2026-06-12", limit: 1, viewer: MEMBER }));
  assert.deepEqual([cut.placed_nowhere.length, cut.truncated], [1, true]);
});

test("R30 registerEventSource: each source is asked with the timeline's own viewer, unchanged, so one failing closed without it answers what the reader may see; its lane is truncated when the source says so or the limit cuts it", () => {
  const w = world();
  const p = w.entity("Fen");
  /** @type {(string | null)[]} */
  const asked = [];
  /* a source that fails closed: nothing without a viewer, its own items only to the member who may see them */
  w.ev.registerEventSource("docket", /** @param {SourceQuery} q */ ({ viewer, limit }) => {
    asked.push(viewer);
    if (!viewer) return { items: [] };
    const all = viewer === MEMBER ? [1, 2, 3].map((n) => ({ at: `2026-05-0${n}`, label: `case ${n}`, ref: `CASE-${n}`, kind: "case" })) : [];
    return { items: all.slice(0, limit), truncated: all.length > limit };
  });
  w.ev.registerEventSource("actions", () => ({ items: [{ at: "2026-05-04", label: "one", ref: "A-1", kind: "letter" }], truncated: true }));
  w.ev.registerEventSource("escalation", /** @param {SourceQuery} q */ ({ viewer }) => [{ at: "2026-05-05", label: String(viewer), ref: "E-1", kind: "escalation" },
                                                          { at: "2026-05-06", label: "two", ref: "E-2", kind: "escalation" }]);
  /** @param {TimelineAnswer} t @param {string} m */
  const lane = (t, m) => {
    assert.ok(t.ok && t.ours);
    const l = t.ours.sources.find((s) => s.source === m);
    assert.ok(l && "items" in l);
    return l;
  };
  const mine = w.ev.timeline({ set: [p], viewer: MEMBER });
  assert.deepEqual(asked, [MEMBER], "the viewer passed unchanged");
  assert.deepEqual(lane(mine, "docket").items.map((i) => i.ref), ["CASE-1", "CASE-2", "CASE-3"]);
  assert.equal(lane(mine, "docket").truncated, false);
  const firstEscalation = lane(mine, "escalation").items[0];
  assert.ok(firstEscalation);
  assert.equal(firstEscalation.label, MEMBER);
  assert.equal(lane(w.ev.timeline({ set: [p], viewer: OUTSIDER }), "docket").items.length, 0);
  assert.equal(lane(w.ev.timeline({ set: [p] }), "docket").items.length, 0, "no viewer: the source answers nothing");
  assert.equal(asked.at(-1), null);
  /* truncated: the source's own word, or this limit cutting its items */
  const two = w.ev.timeline({ set: [p], limit: 2, viewer: MEMBER });
  assert.deepEqual([lane(two, "docket").items.length, lane(two, "docket").truncated], [2, true], "the source said truncated");
  assert.equal(lane(mine, "actions").truncated, true, "carried even when nothing here was cut");
  const one = w.ev.timeline({ set: [p], limit: 1, viewer: MEMBER });
  assert.deepEqual([lane(one, "escalation").items.length, lane(one, "escalation").truncated], [1, true], "the limit cut a source that said nothing");
  assert.equal(lane(mine, "escalation").truncated, false);
});

test("R31 sequence: before, after or undetermined with why, through civil-time.compare; a day band against a minute in it is undetermined, equal values undetermined, no when placed nowhere; never stored", () => {
  const w = world();
  const a = written(w.event({ value: "2026-07-01" })).event_id;
  const b = written(w.event({ value: "2026-07-01T10:00" })).event_id;
  const c = written(w.event({ value: "2026-07-02T09:00" })).event_id;
  const a2 = written(w.event({ value: "2026-07-01" })).event_id;
  const n = written(w.event({})).event_id;
  /** @param {string} x @param {string} y */
  const s = (x, y) => w.ev.sequence({ a: x, b: y });
  assert.equal(s(a, c).answer, "before");
  assert.equal(s(c, a).answer, "after");
  assert.equal(s(b, c).answer, "before");
  const band = s(a, b);
  assert.equal(band.answer, "undetermined");
  assert.ok(band.why && typeof band.why === "object");
  assert.equal(typeof band.why.key, "string", "the reason is a key with its fills");
  assert.ok(reasonText(band.why).length > 0);
  const same = s(a, a2).why;
  assert.ok(same && typeof same === "object");
  assert.equal(typeof same.key, "string");
  assert.deepEqual(s(a, n).why, { key: "events.why.placed_nowhere_event", vars: {} });
  const nowhere = s(a, n).why;
  assert.ok(nowhere && typeof nowhere === "object");
  assert.equal(word(nowhere.key, nowhere.vars), word("events.why.placed_nowhere_event"));
  assert.equal(refused(s(a, "EVT-2026-aaaaaaaaaaaaaaaa")).reason, "NO_SUCH_EVENT");
  const stored = w.rows(`SELECT name FROM sqlite_master WHERE type='table'`).map((r) => r.name).filter((x) => typeof x === "string" && !x.startsWith("sqlite_") && /sequence|order/.test(x));
  assert.deepEqual(stored, []);
});

test("R32 whoWasSent: a communication, issuance or meeting's senders, recipients, copied and present, each with its attestation, in the words sent to, copied, present; never knew or saw", () => {
  const w = world();
  const [s1, r1, c1, x1] = ["Fay", "Gus", "Hal", "Ivy"].map((n) => w.entity(n));
  assert.ok(s1 && r1 && c1 && x1);
  const e = written(w.event({ kind: "communication", value: "2026-08-01", participants: [
    { entityId: s1, role: "sender", attestation: 0 }, { entityId: r1, role: "recipient", attestation: 0 },
    { entityId: c1, role: "copied", attestation: 0 }, { entityId: x1, role: "subject", attestation: 0 }] })).event_id;
  const r = w.ev.whoWasSent({ eventId: e, viewer: MEMBER });
  assert.ok(r.ok && "participants" in r);
  assert.deepEqual(r.participants.map((p) => [p.entity_id, p.words]), [[s1, word("events.sent.by")], [r1, word("events.sent.to")], [c1, word("events.sent.copied")]]);
  assert.ok(r.participants.every((p) => p.attestation && p.attestation.attestation_id));
  assert.ok(!/\b(knew|saw)\b/.test(JSON.stringify(r.participants)));
  assert.equal(refused(w.ev.whoWasSent({ eventId: written(w.event({ kind: "payment", value: "2026-08-02" })).event_id, viewer: MEMBER })).reason, "NOT_A_COMMUNICATION");
  const m = written(w.event({ kind: "meeting", value: "2026-08-03", participants: [{ entityId: x1, role: "present", attestation: 0 }] })).event_id;
  const sent = w.ev.whoWasSent({ eventId: m, viewer: MEMBER });
  assert.ok(sent.ok && "participants" in sent);
  assert.deepEqual(sent.participants.map((p) => p.words), [word("events.sent.present")]);
});

test("R33 statementsOf: an entity's statement and communication events as speaker, sender, author or actor, in R31's order, bounded as R27", () => {
  const w = world();
  const p = w.entity("Jo");
  w.event({ kind: "statement", value: "2026-09-02", participants: [{ entityId: p, role: "speaker", attestation: 0 }] });
  w.event({ kind: "communication", value: "2026-09-01", participants: [{ entityId: p, role: "author", attestation: 0 }] });
  w.event({ kind: "communication", value: "2026-09-03", participants: [{ entityId: p, role: "recipient", attestation: 0 }] });
  w.event({ kind: "meeting", value: "2026-09-04", participants: [{ entityId: p, role: "speaker", attestation: 0 }] });
  const r = w.ev.statementsOf({ entity: p, viewer: MEMBER });
  assert.ok(r.ok);
  assert.deepEqual(r.statements.map((s) => [s.kind, dateOf(s)]), [["communication", "2026-09-01"], ["statement", "2026-09-02"]]);
  const one = w.ev.statementsOf({ entity: p, limit: 1, viewer: MEMBER });
  assert.ok(one.ok);
  assert.equal(one.truncated, true);
  assert.equal(refused(w.ev.statementsOf({ entity: "", viewer: MEMBER })).reason, "NO_ENTITY");
});

test("R34 proceedingStatusAt refuses NO_ENTITY, NO_SUCH_ENTITY, NOT_A_PROCEEDING; answers the profile flow's stage the held events reach on a date with what it rests on, else undetermined with why, never a stage by default", () => {
  const view = testView();
  view.proceeding_flows = [{ kind: "commitment_suit", stages: [
    { stage: "filed", label: "filed", reached_by: ["filing"] }, { stage: "heard", label: "heard", reached_by: ["hearing"] },
    { stage: "decided", label: "decided", reached_by: ["order"] }], citation: "Marlow Ct. R. 2", basis: "TEST" }];
  const w = world({ view });
  const proc = w.proceeding("Suit one");
  const other = w.proceeding("Inquiry", "harbour_inquiry");
  const person = w.entity("Kim");
  /** @param {string} at @param {string} [p] */
  const st = (at, p = proc) => w.ev.proceedingStatusAt({ proceeding: p, at, viewer: MEMBER });
  assert.equal(refused(w.ev.proceedingStatusAt({ proceeding: "", at: "2026-01-01", viewer: MEMBER })).reason, "NO_ENTITY");
  assert.equal(refused(st("2026-01-01", "ENT-2026-9999")).reason, "NO_SUCH_ENTITY");
  assert.equal(refused(st("2026-01-01", person)).reason, "NOT_A_PROCEEDING");
  const none = st("2026-01-01");
  assert.ok("why" in none);
  assert.equal(none.why, word("events.und.held_event_bears"));
  const unflowed = st("2026-01-01", other);
  assert.ok("why" in unflowed);
  assert.equal(unflowed.why, word("events.und.active_profile_holds", { kind: "harbour_inquiry" }));
  const filed = written(w.event({ kind: "filing", value: "2026-02-01", concerns: [proc] })).event_id;
  w.event({ kind: "hearing", value: "2026-03-10", concerns: [proc] });
  const early = st("2026-01-15");
  assert.ok("why" in early);
  assert.equal(early.why, word("events.und.held_event_bears"));
  const a = st("2026-02-15");
  assert.ok(a.ok && "rests_on" in a);
  assert.deepEqual([a.stage, a.label, a.rests_on.map((x) => x.event_id), a.citation], ["filed", "filed", [filed], "Marlow Ct. R. 2"]);
  const heard = st("2026-04-01");
  assert.ok(heard.ok);
  assert.equal(heard.stage, "heard");
  const und = st("2026-03-10T12:00:00Z");
  assert.ok(und.ok);
  assert.equal(und.stage, "undetermined", "a day-precision hearing against an instant inside that day");
  w.event({ kind: "order", concerns: [proc] });
  const later = st("2026-04-01");
  assert.ok(later.ok);
  assert.equal(later.stage, "undetermined", "an order placed nowhere leaves the later stage undetermined");
});

test("R40 sight: an event, dated fact or relation is answered only through attestations whose capture the viewer may see; one with none visible is neither answered nor counted; testimony inside a hidden project fenced", () => {
  const w = world();
  w.project("PROJ-2026-0001-hidden", "bob");
  const hidden = w.capture("hidden", { bundleId: "INFO-2026-0002-h", project: "PROJ-2026-0001-hidden" });
  const open = w.capture("open");
  const p = w.entity("Lu");
  const onlyHidden = written(w.ev.createEvent({ kind: "meeting", attestations: [{ captureSha: hidden, extent: doc }],
                                       participants: [{ entityId: p, role: "present", attestation: 0 }], by: "member:bob" })).event_id;
  const mixed = written(w.ev.createEvent({ kind: "meeting", attestations: [{ captureSha: open, extent: doc }, { captureSha: hidden, extent: doc }],
                                  participants: [{ entityId: p, role: "present", attestation: 1 }], by: "member:bob" })).event_id;
  const fenced = written(w.ev.createEvent({ kind: "statement", attestations: [{ testimony: "said in our project", project: "PROJ-2026-0001-hidden" }],
                                   participants: [{ entityId: p, role: "speaker", attestation: 0 }], by: "member:bob" })).event_id;
  assert.equal(answered(w.ev.readEvent({ eventId: onlyHidden, viewer: OUTSIDER })).found, false);
  assert.equal(answered(w.ev.readEvent({ eventId: onlyHidden, viewer: "member:bob" })).found, true);
  assert.equal(answered(w.ev.readEvent({ eventId: fenced, viewer: OUTSIDER })).found, false);
  const m = found(w.ev.readEvent({ eventId: mixed, viewer: OUTSIDER })).event;
  assert.equal(m.attestations.length, 1);
  assert.equal(m.participants.length, 0, "a participant resting on a hidden capture is withheld");
  assert.equal(listed(w.ev.eventsFor({ entity: p, viewer: OUTSIDER })).count, 0, "nothing hidden is counted");
  assert.equal(listed(w.ev.eventsFor({ entity: p, viewer: "member:bob" })).count, 3);
  assert.equal(answered(w.ev.readEvent({ eventId: mixed })).found, false, "an absent viewer sees nothing");
  const facts = w.ev.datedFactsFor({ captureSha: hidden, viewer: OUTSIDER });
  assert.ok(facts.ok);
  assert.equal(facts.count, 0);
  /* an attestation of a capture the actor cannot see is refused as absent */
  assert.equal(refused(w.ev.attest({ eventId: mixed, attestation: { captureSha: hidden, extent: doc }, by: OUTSIDER })).reason, "CAPTURE_NOT_HELD");
  /* tables declared with their classes */
  const d = w.record.declaredTables().filter((t) => t.module === "events");
  assert.ok(d.length >= 10);
  const cache = d.find((t) => t.name === "event_when_cache");
  assert.ok(cache);
  assert.equal(cache.derive, "derived-rebuildable");
  const atts = d.find((t) => t.name === "event_attestations");
  assert.ok(atts);
  assert.equal(atts.sight, "source");
});

test("R28 R30 audience (T45): \"public\" or absent; any other value refused AUDIENCE_UNKNOWN after NO_SET with nothing read; every registered source receives the same audience unchanged (\"public\", or no audience key), the world's lane answered as without it, each source's lane exactly what the source answers, its public mark carried and never added", () => {
  const w = world();
  const p = w.entity("Gil");
  w.event({ value: "2026-05-05", participants: [{ entityId: p, role: "actor", attestation: 0 }] });
  w.event({ participants: [{ entityId: p, role: "actor", attestation: 0 }] });
  /* stub sources that record what they are asked and answer by the audience, as actions R66 and docket R26 do */
  /** @type {{actions: SourceQuery[], docket: SourceQuery[], escalation: SourceQuery[]}} */
  const asked = { actions: [], docket: [], escalation: [] };
  const all = [{ at: "2026-05-06", label: "we wrote", ref: "A-1", kind: "letter" }, { at: "2026-05-07", label: "kept inside", ref: "A-2", kind: "note" }];
  w.ev.registerEventSource("actions", /** @param {SourceQuery} a */ (a) => {
    asked.actions.push(a);
    return a.audience === "public" ? [{ ...all[0], public: true }] : all;
  });
  w.ev.registerEventSource("docket", /** @param {SourceQuery} a */ (a) => { asked.docket.push(a); return { items: [{ at: "2026-05-08", label: "filed", ref: "D-1", kind: "entry", public: "yes" }] }; });
  w.ev.registerEventSource("escalation", /** @param {SourceQuery} a */ (a) => { asked.escalation.push(a); return []; });
  /** Each source's name and what it was asked, in the order the record lists them. @type {[string, SourceQuery[]][]} */
  const askedBy = [["actions", asked.actions], ["docket", asked.docket], ["escalation", asked.escalation]];
  const calls = () => askedBy.reduce((n, [, l]) => n + l.length, 0);
  /** @param {TimelineAnswer} t @param {string} m */
  const lane = (t, m) => {
    assert.ok(t.ok && t.ours);
    const l = t.ours.sources.find((s) => s.source === m);
    assert.ok(l && "items" in l);
    return l;
  };

  /* refusals: NO_SET first, then AUDIENCE_UNKNOWN for every other value, nothing read (no source asked, no world read: a bad date is never reached) */
  assert.equal(refused(w.ev.timeline({ set: [], audience: "secret", viewer: MEMBER })).reason, "NO_SET");
  for (const bad of ["private", "", "PUBLIC", " public", "members", 1, true, false, {}, ["public"]]) {
    const r = w.ev.timeline({ set: [p], audience: bad, from: "2026-02-31", viewer: MEMBER });
    assert.ok(!r.ok, JSON.stringify(bad));
    assert.deepEqual([r.ok, r.reason], [false, "AUDIENCE_UNKNOWN"], JSON.stringify(bad));
    assert.match(r.detail, /public/);
    assert.ok(!("world" in r) && !("ours" in r));
  }
  assert.equal(calls(), 0, "a refused audience asks no source");

  /* control: under "public" every source records audience "public"; otherwise no audience key at all */
  const pub = w.ev.timeline({ set: [p], audience: "public", viewer: MEMBER });
  assert.equal(pub.ok, true);
  for (const [m, l] of askedBy) {
    assert.equal(l.length, 1, m);
    assert.ok(l[0], m);
    assert.equal(l[0].audience, "public", m);
    assert.equal(l[0].viewer, MEMBER, "the viewer still passed unchanged");
  }
  const plain = w.ev.timeline({ set: [p], viewer: MEMBER });
  const nulled = w.ev.timeline({ set: [p], audience: null, viewer: MEMBER });
  const undef = w.ev.timeline({ set: [p], audience: undefined, viewer: MEMBER });
  for (const [m, l] of askedBy) {
    assert.equal(l.length, 4, m);
    for (const a of l.slice(1)) assert.ok(!("audience" in a), `${m}: no audience key when the timeline was called without it`);
  }
  /* the world's lane is answered as without it */
  assert.ok(pub.ok && plain.ok);
  assert.deepEqual(pub.world, plain.world);
  assert.deepEqual(nulled, plain);
  assert.deepEqual(undef, plain);
  /* each source's lane is exactly what it answered: its own public items under "public", every item otherwise */
  assert.deepEqual(lane(pub, "actions").items.map(({ order, ...x }) => x), [{ ...all[0], public: true }]);
  assert.deepEqual(lane(plain, "actions").items.map(({ order, ...x }) => x), all, "nothing marked public, nothing added");
  assert.ok(lane(plain, "actions").items.every((i) => !("public" in i)));
  /* a mark that is not true is carried as no mark: this module never invents one */
  assert.ok(lane(pub, "docket").items.every((i) => !("public" in i)));
  assert.deepEqual(lane(pub, "escalation").items, []);
  /* through the ops map: the url's audience is passed, absent when the url names none, refused when it names another */
  /** @param {{readonly [field: string]: string}} q */
  const url = (q) => { const u = new URL("https://plane.test/op"); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v); return u; };
  const before = asked.actions.length;
  assert.equal(eventsOps(w.ev, url({ set: p, viewer: MEMBER, audience: "public" }), undefined).timeline().ok, true);
  const publicAsk = asked.actions.at(-1);
  assert.ok(publicAsk);
  assert.equal(publicAsk.audience, "public");
  eventsOps(w.ev, url({ set: p, viewer: MEMBER }), undefined).timeline();
  const plainAsk = asked.actions.at(-1);
  assert.ok(plainAsk);
  assert.ok(!("audience" in plainAsk));
  assert.equal(refused(eventsOps(w.ev, url({ set: p, viewer: MEMBER, audience: "everyone" }), undefined).timeline()).reason, "AUDIENCE_UNKNOWN");
  assert.equal(asked.actions.length, before + 2);
});
