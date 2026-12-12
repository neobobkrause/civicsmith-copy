/* events: the reads (R26–R34) and sight (R40), at the interface. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, testView, refusalReason, notAFunction, answered, refusalOf, MEMBER, OUTSIDER } from "./fixture.mjs";
import { LIMIT_MAX, eventsOps } from "../../../src/events/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { reasonText } from "../../../src/events/reasons.mjs";

const doc = { kind: "document" };

/** @import { ReadEventAnswer, FoundEvent, TimelineAnswer, SourceLane } from "../../../src/events/index.mjs" */
/** @import { Reason } from "../../../src/events/reasons.mjs" */

/** A readEvent the test arranged to find its event: its found branch; a refusal or found: false fails the test here.
 * @param {ReadEventAnswer} r @returns {FoundEvent} */
const found = (r) => { const a = answered(r); if (!a.found) throw new Error("readEvent found no event"); return a; };
/** A why the test expects as a keyed reason; a string or no why fails the test here.
 * @param {Reason | string | undefined} why @returns {Reason} */
const keyed = (why) => { if (!why || typeof why === "string") throw new Error("the why is no keyed reason"); return why; };
/** The world's lane of a timeline the test arranged to answer it. @param {TimelineAnswer} r */
const worldOf = (r) => { const l = answered(r).world; if (!l) throw new Error("the timeline answered no world lane"); return l; };
/** The "what we did" lanes of a timeline the test arranged to answer them. @param {TimelineAnswer} r */
const oursOf = (r) => { const l = answered(r).ours; if (!l) throw new Error("the timeline answered no lanes of ours"); return l; };
/** The items of a source's lane the test arranged to answer them. @param {SourceLane | undefined} s */
const itemsOf = (s) => { if (!s || !("items" in s)) throw new Error("the source's lane holds no items"); return s.items; };
/** The error of a source's lane the test arranged to throw. @param {SourceLane | undefined} s */
const errorOf = (s) => { if (!s || !("error" in s)) throw new Error("the source's lane holds no error"); return s.error; };

test("R26 readEvent: NO_EVENT for an empty id, found: false for an absent one, an alias answers its kept event; it answers kind, status, when, where, concerns, within, attestations with grades, participants with superseded rows, relations in and out, merges and splits", () => {
  const w = world();
  assert.equal(refusalOf(w.ev.readEvent({ eventId: "", viewer: MEMBER })).reason, "NO_EVENT");
  assert.deepEqual(w.ev.readEvent({ eventId: "EVT-2026-aaaaaaaaaaaaaaaa", viewer: MEMBER }), { ok: true, found: false, event_id: "EVT-2026-aaaaaaaaaaaaaaaa" });
  const p = w.entity("Ada"), q = w.entity("Bea");
  const meeting = w.event({ value: "2026-04-01", where: "the town hall", concerns: [p], participants: [{ entityId: p, role: "present", attestation: 0 }] }).event_id;
  const item = w.event({ kind: "vote" }).event_id;
  const s = w.capture("r26");
  w.ev.relate({ from: item, to: meeting, kind: "within", attestation: { captureSha: s, extent: doc }, by: MEMBER });
  const pid = w.rows(`SELECT participant_id FROM event_participants`)[0].participant_id;
  w.ev.correctParticipant({ participantId: pid, entityId: q, reason: "misread", by: MEMBER });
  const dup = w.event({ value: "2026-04-01" }).event_id;
  w.ev.mergeEvents({ keep: meeting, absorb: dup, reason: "same meeting", by: MEMBER });
  const v = found(w.ev.readEvent({ eventId: dup, viewer: MEMBER }));
  assert.equal(v.alias_of, meeting);
  const e = v.event;
  for (const k of ["kind", "status", "when", "where", "concerns", "within", "attestations", "participants", "relations", "merges_and_splits"]) assert.ok(k in e, k);
  assert.equal(e.where, "the town hall");
  assert.deepEqual(e.concerns, [p]);
  assert.ok(e.attestations.every((a) => "grade" in a));
  assert.equal(e.participants.filter((x) => x.superseded).length, 1);
  assert.deepEqual(e.relations.map((r) => [r.kind, r.direction, r.from]), [["within", "in", item]]);
  assert.deepEqual(found(w.ev.readEvent({ eventId: item, viewer: MEMBER })).event.within, [meeting]);
  assert.equal(e.merges_and_splits[0].kind, "merged_in");
});

test("R27 eventsFor: the events an entity takes part in or that concern it, in R31's order with its roles; limit clamped 1–500 (default 100), truncated by reading one past", () => {
  const w = world();
  const p = w.entity("Cal");
  assert.equal(refusalOf(w.ev.eventsFor({ entity: "", viewer: MEMBER })).reason, "NO_ENTITY");
  for (const d of ["2026-03-03", "2026-01-01", "2026-02-02"]) w.event({ value: d, participants: [{ entityId: p, role: "speaker", attestation: 0 }] });
  const c = w.event({ value: "2026-01-15", concerns: [p] }).event_id;
  w.event({ value: "2026-01-16" });
  const r = answered(w.ev.eventsFor({ entity: p, viewer: MEMBER }));
  assert.deepEqual(r.events.map((e) => e.when.value), ["2026-01-01", "2026-01-15", "2026-02-02", "2026-03-03"]);
  assert.deepEqual(r.events.find((e) => e.event_id === c).roles, []);
  assert.equal(r.events.find((e) => e.event_id === c).concerns, true);
  assert.deepEqual(r.events[0].roles, ["speaker"]);
  assert.equal(r.limit, 100);
  const two = answered(w.ev.eventsFor({ entity: p, limit: 2, viewer: MEMBER }));
  assert.deepEqual([two.events.length, two.truncated, two.limit], [2, true, 2]);
  assert.equal(answered(w.ev.eventsFor({ entity: p, limit: 9999, viewer: MEMBER })).limit, LIMIT_MAX);
  assert.equal(answered(w.ev.eventsFor({ entity: p, limit: 0, viewer: MEMBER })).limit, 100);
  assert.equal(answered(w.ev.eventsFor({ entity: p, limit: -4, viewer: MEMBER })).limit, 1);
  assert.equal(answered(w.ev.eventsFor({ entity: p, kinds: ["vote"], viewer: MEMBER })).events.length, 0);
  assert.deepEqual(answered(w.ev.eventsFor({ entity: p, from: "2026-01-10", to: "2026-02-28", viewer: MEMBER })).events.map((e) => e.when.value), ["2026-01-15", "2026-02-02"]);
});

test("R28 R30 timeline: an explicit set (NO_SET when empty), the world's events and, apart, each registered source's items; the lanes never interleaved; a source that throws answered as {source, error} beside the others", () => {
  const w = world();
  const p = w.entity("Dee");
  assert.equal(refusalOf(w.ev.timeline({ set: [], viewer: MEMBER })).reason, "NO_SET");
  w.event({ value: "2026-05-05", participants: [{ entityId: p, role: "actor", attestation: 0 }] });
  assert.equal(w.ev.registerEventSource("actions", (a) => [{ at: "2026-05-06T10:00:00Z", label: "we wrote", ref: "ACTN-2026-0001-x", kind: "letter", set: /** @type {{ set?: unknown }} */ (a).set }]).ok, true);
  assert.equal(w.ev.registerEventSource("escalation", () => { throw new Error("down"); }).ok, true);
  assert.equal(refusalReason(w.ev.registerEventSource("actions", () => [])), "LISTENER_DECLARED");
  assert.equal(refusalReason(w.ev.registerEventSource("docket", notAFunction)), "LISTENER_MALFORMED");
  const t = w.ev.timeline({ set: [p], viewer: MEMBER });
  assert.equal(worldOf(t).label, word("screen.timeline.lane.world"));
  assert.equal(worldOf(t).items.length, 1);
  assert.equal(oursOf(t).label, word("screen.timeline.lane.ours"));
  assert.deepEqual(oursOf(t).sources.map((s) => s.source), ["actions", "escalation"], "MODULE_ORDER");
  assert.deepEqual(itemsOf(oursOf(t).sources[0]).map(({ order, ...x }) => x), [{ at: "2026-05-06T10:00:00Z", label: "we wrote", ref: "ACTN-2026-0001-x", kind: "letter" }]);
  assert.match(errorOf(oursOf(t).sources[1]), /down/);
  assert.ok(!worldOf(t).items.some((i) => "ref" in i), "no item of ours in the world's lane");
  assert.deepEqual(Object.keys(w.ev.timeline({ set: [p], lanes: ["world"], viewer: MEMBER })).sort(), ["ok", "set", "world"]);
});

test("R29 within a lane items in R31's order, undetermined orders shown with their bands, items with no when apart as placed nowhere; a dated read bounds only the placed items and still lists every placed-nowhere item; limit per lane", () => {
  const w = world();
  const p = w.entity("Eve");
  const part = [{ entityId: p, role: "present", attestation: 0 }];
  const day = w.event({ value: "2026-06-10", participants: part }).event_id;
  const minute = w.event({ value: "2026-06-10T14:00", participants: part }).event_id;
  const later = w.event({ value: "2026-06-12", participants: part }).event_id;
  const nowhere = w.event({ participants: part }).event_id;
  const t = worldOf(w.ev.timeline({ set: [p], viewer: MEMBER }));
  assert.deepEqual(t.items.map((i) => i.event_id), [day, minute, later]);
  const d = t.items[0];
  assert.deepEqual([d.order.undetermined, "with" in d.order ? d.order.with : undefined, "band" in d.order ? d.order.band : undefined], [true, [minute], { start: "2026-06-10T03:00:00Z", end: "2026-06-11T03:00:00Z" }]);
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
  assert.equal(refusalOf(w.ev.timeline({ set: [p], from: "2026-02-31", viewer: MEMBER })).reason, "BAD_DATE");
  /* the limit holds per lane for the placed-nowhere list too */
  w.event({ participants: part });
  const cut = worldOf(w.ev.timeline({ set: [p], from: "2026-06-12", limit: 1, viewer: MEMBER }));
  assert.deepEqual([cut.placed_nowhere.length, cut.truncated], [1, true]);
});

test("R30 registerEventSource: each source is asked with the timeline's own viewer, unchanged, so one failing closed without it answers what the reader may see; its lane is truncated when the source says so or the limit cuts it", () => {
  const w = world();
  const p = w.entity("Fen");
  const asked = [];
  /* a source that fails closed: nothing without a viewer, its own items only to the member who may see them */
  w.ev.registerEventSource("docket", (a) => {
    const { viewer, limit } = /** @type {{ viewer?: unknown, limit: number }} */ (a);
    asked.push(viewer);
    if (!viewer) return { items: [] };
    const all = viewer === MEMBER ? [1, 2, 3].map((n) => ({ at: `2026-05-0${n}`, label: `case ${n}`, ref: `CASE-${n}`, kind: "case" })) : [];
    return { items: all.slice(0, limit), truncated: all.length > limit };
  });
  w.ev.registerEventSource("actions", () => ({ items: [{ at: "2026-05-04", label: "one", ref: "A-1", kind: "letter" }], truncated: true }));
  w.ev.registerEventSource("escalation", (a) => [{ at: "2026-05-05", label: String(/** @type {{ viewer?: unknown }} */ (a).viewer), ref: "E-1", kind: "escalation" },
                                                  { at: "2026-05-06", label: "two", ref: "E-2", kind: "escalation" }]);
  const lane = (t, m) => t.ours.sources.find((s) => s.source === m);
  const mine = w.ev.timeline({ set: [p], viewer: MEMBER });
  assert.deepEqual(asked, [MEMBER], "the viewer passed unchanged");
  assert.deepEqual(lane(mine, "docket").items.map((i) => i.ref), ["CASE-1", "CASE-2", "CASE-3"]);
  assert.equal(lane(mine, "docket").truncated, false);
  assert.equal(lane(mine, "escalation").items[0].label, MEMBER);
  assert.equal(itemsOf(oursOf(w.ev.timeline({ set: [p], viewer: OUTSIDER })).sources.find((s) => s.source === "docket")).length, 0);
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
  const a = w.event({ value: "2026-07-01" }).event_id;
  const b = w.event({ value: "2026-07-01T10:00" }).event_id;
  const c = w.event({ value: "2026-07-02T09:00" }).event_id;
  const a2 = w.event({ value: "2026-07-01" }).event_id;
  const n = w.event({}).event_id;
  const s = (x, y) => w.ev.sequence({ a: x, b: y });
  assert.equal(answered(s(a, c)).answer, "before");
  assert.equal(answered(s(c, a)).answer, "after");
  assert.equal(answered(s(b, c)).answer, "before");
  const band = answered(s(a, b));
  assert.equal(band.answer, "undetermined");
  assert.equal(typeof keyed(band.why).key, "string", "the reason is a key with its fills");
  assert.ok(reasonText(keyed(band.why)).length > 0);
  assert.equal(typeof keyed(answered(s(a, a2)).why).key, "string");
  assert.deepEqual(answered(s(a, n)).why, { key: "events.why.placed_nowhere_event", vars: {} });
  assert.equal(word(keyed(answered(s(a, n)).why).key, keyed(answered(s(a, n)).why).vars), word("events.why.placed_nowhere_event"));
  assert.equal(refusalOf(s(a, "EVT-2026-aaaaaaaaaaaaaaaa")).reason, "NO_SUCH_EVENT");
  const stored = w.rows(`SELECT name FROM sqlite_master WHERE type='table'`).map((r) => r.name).filter((x) => typeof x === "string" && !x.startsWith("sqlite_") && /sequence|order/.test(x));
  assert.deepEqual(stored, []);
});

test("R32 whoWasSent: a communication, issuance or meeting's senders, recipients, copied and present, each with its attestation, in the words sent to, copied, present; never knew or saw", () => {
  const w = world();
  const [s1, r1, c1, x1] = ["Fay", "Gus", "Hal", "Ivy"].map((n) => w.entity(n));
  const e = w.event({ kind: "communication", value: "2026-08-01", participants: [
    { entityId: s1, role: "sender", attestation: 0 }, { entityId: r1, role: "recipient", attestation: 0 },
    { entityId: c1, role: "copied", attestation: 0 }, { entityId: x1, role: "subject", attestation: 0 }] }).event_id;
  /** The participants a whoWasSent the test arranged to answer them names. @param {unknown} id */
  const sentOf = (id) => { const x = w.ev.whoWasSent({ eventId: id, viewer: MEMBER }); if (!("participants" in x)) throw new Error("whoWasSent answered no participants"); return x.participants; };
  const r = sentOf(e);
  assert.deepEqual(r.map((p) => [p.entity_id, p.words]), [[s1, word("events.sent.by")], [r1, word("events.sent.to")], [c1, word("events.sent.copied")]]);
  assert.ok(r.every((p) => p.attestation && p.attestation.attestation_id));
  assert.ok(!/\b(knew|saw)\b/.test(JSON.stringify(r)));
  assert.equal(refusalOf(w.ev.whoWasSent({ eventId: w.event({ kind: "payment", value: "2026-08-02" }).event_id, viewer: MEMBER })).reason, "NOT_A_COMMUNICATION");
  const m = w.event({ kind: "meeting", value: "2026-08-03", participants: [{ entityId: x1, role: "present", attestation: 0 }] }).event_id;
  assert.deepEqual(sentOf(m).map((p) => p.words), [word("events.sent.present")]);
});

test("R33 statementsOf: an entity's statement and communication events as speaker, sender, author or actor, in R31's order, bounded as R27", () => {
  const w = world();
  const p = w.entity("Jo");
  w.event({ kind: "statement", value: "2026-09-02", participants: [{ entityId: p, role: "speaker", attestation: 0 }] });
  w.event({ kind: "communication", value: "2026-09-01", participants: [{ entityId: p, role: "author", attestation: 0 }] });
  w.event({ kind: "communication", value: "2026-09-03", participants: [{ entityId: p, role: "recipient", attestation: 0 }] });
  w.event({ kind: "meeting", value: "2026-09-04", participants: [{ entityId: p, role: "speaker", attestation: 0 }] });
  const r = answered(w.ev.statementsOf({ entity: p, viewer: MEMBER }));
  assert.deepEqual(r.statements.map((s) => [s.kind, s.when.value]), [["communication", "2026-09-01"], ["statement", "2026-09-02"]]);
  assert.equal(answered(w.ev.statementsOf({ entity: p, limit: 1, viewer: MEMBER })).truncated, true);
  assert.equal(refusalOf(w.ev.statementsOf({ entity: "", viewer: MEMBER })).reason, "NO_ENTITY");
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
  const st = (at, p = proc) => w.ev.proceedingStatusAt({ proceeding: p, at, viewer: MEMBER });
  /** The answer the test arranged to carry a stage. @param {string} at */
  const statusOf = (at) => { const x = st(at); if (!("stage" in x)) throw new Error("proceedingStatusAt answered no stage"); return x; };
  /** The why of an answer the test arranged undetermined. @param {string} at @param {string} [p] */
  const whyOf = (at, p = proc) => { const x = st(at, p); if (!("why" in x)) throw new Error("proceedingStatusAt answered no why"); return x.why; };
  /** The answer the test arranged to reach a stage, with what it rests on. @param {string} at */
  const reachedOf = (at) => { const x = st(at); if (!("rests_on" in x)) throw new Error("proceedingStatusAt reached no stage"); return x; };
  assert.equal(refusalOf(w.ev.proceedingStatusAt({ proceeding: "", at: "2026-01-01", viewer: MEMBER })).reason, "NO_ENTITY");
  assert.equal(refusalOf(st("2026-01-01", "ENT-2026-9999")).reason, "NO_SUCH_ENTITY");
  assert.equal(refusalOf(st("2026-01-01", person)).reason, "NOT_A_PROCEEDING");
  assert.equal(whyOf("2026-01-01"), word("events.und.held_event_bears"));
  assert.equal(whyOf("2026-01-01", other), word("events.und.active_profile_holds", { kind: "harbour_inquiry" }));
  const filed = w.event({ kind: "filing", value: "2026-02-01", concerns: [proc] }).event_id;
  w.event({ kind: "hearing", value: "2026-03-10", concerns: [proc] });
  assert.equal(whyOf("2026-01-15"), word("events.und.held_event_bears"));
  const a = reachedOf("2026-02-15");
  assert.deepEqual([a.stage, a.label, a.rests_on.map((x) => x.event_id), a.citation], ["filed", "filed", [filed], "Marlow Ct. R. 2"]);
  assert.equal(statusOf("2026-04-01").stage, "heard");
  const und = statusOf("2026-03-10T12:00:00Z");
  assert.equal(und.stage, "undetermined", "a day-precision hearing against an instant inside that day");
  w.event({ kind: "order", concerns: [proc] });
  assert.equal(statusOf("2026-04-01").stage, "undetermined", "an order placed nowhere leaves the later stage undetermined");
});

test("R40 sight: an event, dated fact or relation is answered only through attestations whose capture the viewer may see; one with none visible is neither answered nor counted; testimony inside a hidden project fenced", () => {
  const w = world();
  w.project("PROJ-2026-0001-hidden", "bob");
  const hidden = w.capture("hidden", { bundleId: "INFO-2026-0002-h", project: "PROJ-2026-0001-hidden" });
  const open = w.capture("open");
  const p = w.entity("Lu");
  const onlyHidden = w.ev.createEvent({ kind: "meeting", attestations: [{ captureSha: hidden, extent: doc }],
                                       participants: [{ entityId: p, role: "present", attestation: 0 }], by: "member:bob" }).event_id;
  const mixed = w.ev.createEvent({ kind: "meeting", attestations: [{ captureSha: open, extent: doc }, { captureSha: hidden, extent: doc }],
                                  participants: [{ entityId: p, role: "present", attestation: 1 }], by: "member:bob" }).event_id;
  const fenced = w.ev.createEvent({ kind: "statement", attestations: [{ testimony: "said in our project", project: "PROJ-2026-0001-hidden" }],
                                   participants: [{ entityId: p, role: "speaker", attestation: 0 }], by: "member:bob" }).event_id;
  assert.equal(answered(w.ev.readEvent({ eventId: onlyHidden, viewer: OUTSIDER })).found, false);
  assert.equal(answered(w.ev.readEvent({ eventId: onlyHidden, viewer: "member:bob" })).found, true);
  assert.equal(answered(w.ev.readEvent({ eventId: fenced, viewer: OUTSIDER })).found, false);
  const m = found(w.ev.readEvent({ eventId: mixed, viewer: OUTSIDER })).event;
  assert.equal(m.attestations.length, 1);
  assert.equal(m.participants.length, 0, "a participant resting on a hidden capture is withheld");
  assert.equal(answered(w.ev.eventsFor({ entity: p, viewer: OUTSIDER })).count, 0, "nothing hidden is counted");
  assert.equal(answered(w.ev.eventsFor({ entity: p, viewer: "member:bob" })).count, 3);
  assert.equal(answered(w.ev.readEvent({ eventId: mixed })).found, false, "an absent viewer sees nothing");
  const dOut = w.ev.datedFactsFor({ captureSha: hidden, viewer: OUTSIDER });
  assert.ok("count" in dOut);
  assert.equal(dOut.count, 0);
  /* an attestation of a capture the actor cannot see is refused as absent */
  assert.equal(w.ev.attest({ eventId: mixed, attestation: { captureSha: hidden, extent: doc }, by: OUTSIDER }).reason, "CAPTURE_NOT_HELD");
  /* tables declared with their classes */
  const d = w.record.declaredTables().filter((t) => t.module === "events");
  assert.ok(d.length >= 10);
  assert.equal(d.find((t) => t.name === "event_when_cache").derive, "derived-rebuildable");
  assert.equal(d.find((t) => t.name === "event_attestations").sight, "source");
});

test("R28 R30 audience (T45): \"public\" or absent; any other value refused AUDIENCE_UNKNOWN after NO_SET with nothing read; every registered source receives the same audience unchanged (\"public\", or no audience key), the world's lane answered as without it, each source's lane exactly what the source answers, its public mark carried and never added", () => {
  const w = world();
  const p = w.entity("Gil");
  w.event({ value: "2026-05-05", participants: [{ entityId: p, role: "actor", attestation: 0 }] });
  w.event({ participants: [{ entityId: p, role: "actor", attestation: 0 }] });
  /* stub sources that record what they are asked and answer by the audience, as actions R66 and docket R26 do */
  const asked = { actions: [], docket: [], escalation: [] };
  const all = [{ at: "2026-05-06", label: "we wrote", ref: "A-1", kind: "letter" }, { at: "2026-05-07", label: "kept inside", ref: "A-2", kind: "note" }];
  w.ev.registerEventSource("actions", (a) => {
    asked.actions.push(a);
    return a.audience === "public" ? [{ ...all[0], public: true }] : all;
  });
  w.ev.registerEventSource("docket", (a) => { asked.docket.push(a); return { items: [{ at: "2026-05-08", label: "filed", ref: "D-1", kind: "entry", public: "yes" }] }; });
  w.ev.registerEventSource("escalation", (a) => { asked.escalation.push(a); return []; });
  const calls = () => Object.values(asked).reduce((n, l) => n + l.length, 0);
  const lane = (t, m) => t.ours.sources.find((s) => s.source === m);

  /* refusals: NO_SET first, then AUDIENCE_UNKNOWN for every other value, nothing read (no source asked, no world read: a bad date is never reached) */
  assert.equal(refusalOf(w.ev.timeline({ set: [], audience: "secret", viewer: MEMBER })).reason, "NO_SET");
  for (const bad of ["private", "", "PUBLIC", " public", "members", 1, true, false, {}, ["public"]]) {
    const r = w.ev.timeline({ set: [p], audience: bad, from: "2026-02-31", viewer: MEMBER });
    assert.deepEqual([r.ok, "reason" in r ? r.reason : undefined], [false, "AUDIENCE_UNKNOWN"], JSON.stringify(bad));
    assert.match(refusalOf(r).detail, /public/);
    assert.ok(!("world" in r) && !("ours" in r));
  }
  assert.equal(calls(), 0, "a refused audience asks no source");

  /* control: under "public" every source records audience "public"; otherwise no audience key at all */
  const pub = w.ev.timeline({ set: [p], audience: "public", viewer: MEMBER });
  assert.equal(pub.ok, true);
  for (const m of Object.keys(asked)) {
    assert.equal(asked[m].length, 1, m);
    assert.equal(asked[m][0].audience, "public", m);
    assert.equal(asked[m][0].viewer, MEMBER, "the viewer still passed unchanged");
  }
  const plain = w.ev.timeline({ set: [p], viewer: MEMBER });
  const nulled = w.ev.timeline({ set: [p], audience: null, viewer: MEMBER });
  const undef = w.ev.timeline({ set: [p], audience: undefined, viewer: MEMBER });
  for (const m of Object.keys(asked)) {
    assert.equal(asked[m].length, 4, m);
    for (const a of asked[m].slice(1)) assert.ok(!("audience" in a), `${m}: no audience key when the timeline was called without it`);
  }
  /* the world's lane is answered as without it */
  assert.deepEqual(worldOf(pub), worldOf(plain));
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
  const url = (q) => { const u = new URL("https://plane.test/op"); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v); return u; };
  const before = asked.actions.length;
  assert.equal(eventsOps(w.ev, url({ set: p, viewer: MEMBER, audience: "public" })).timeline().ok, true);
  assert.equal(asked.actions.at(-1).audience, "public");
  eventsOps(w.ev, url({ set: p, viewer: MEMBER })).timeline();
  assert.ok(!("audience" in asked.actions.at(-1)));
  assert.equal(eventsOps(w.ev, url({ set: p, viewer: MEMBER, audience: "everyone" })).timeline().reason, "AUDIENCE_UNKNOWN");
  assert.equal(asked.actions.length, before + 2);
});
