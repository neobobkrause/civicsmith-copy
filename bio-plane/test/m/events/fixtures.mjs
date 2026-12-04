/* The fixtures events publishes for the modules that use it (K4990, K4993, K4995, K5044). Each is made by events' real
 * code when it is called, over a fresh `world()`, never stored; each is checked by `fixtures.test.mjs`. */
import { world, MEMBER, OUTSIDER, MACHINE } from "./fixture.mjs";
/** @import { CreateAnswer, DatedFactAnswer, EventView } from "../../../src/events/index.mjs" */
/** @import { DiscretionArgs, AssessmentArgs } from "../../../src/events/uses.mjs" */

const doc = { kind: "document" };
/** @param {CreateAnswer} r an event these fixtures create @returns {string} its id */
const eventIdOf = (r) => {
  if (!("ok" in r) || !r.ok) throw new Error(`fixtures: createEvent refused: ${JSON.stringify(r)}`);
  return r.event_id;
};
/** @param {DatedFactAnswer} r a dated fact these fixtures record @returns {string} its id */
const datedFactIdOf = (r) => {
  if (!r.ok) throw new Error(`fixtures: recordDatedFact refused ${r.reason}: ${r.detail}`);
  return r.dated_fact.dated_fact_id;
};

/** events.recordedBy over a capture with an extent that is no extent of a known kind: EXTENT_MALFORMED, whole.
 *  @param {unknown} [malformed] the extent asked about, absent is "page 1" */
export function recordedByMalformedExtent(malformed = "page 1") {
  const w = world();
  const s = w.capture("malformed-extent");
  return w.ev.recordedBy({ captureSha: s, extent: malformed, viewer: MEMBER });
}

/** The real `events.sequence` answers `undetermined` over events that cannot be ordered: `withWhy` as events answers it
 *  (two events on one day at day precision), `withoutWhy` the same answer with the `why` taken off it (a reader that has
 *  none to relay), `disagree` the answer of two standing relations ordering the pair both ways. */
export function sequenceUndetermined() {
  const w = world();
  const a = eventIdOf(w.event({ value: "2026-07-01" })), b = eventIdOf(w.event({ value: "2026-07-01" }));
  const withWhy = w.ev.sequence({ a, b, viewer: MEMBER });
  const { why, ...withoutWhy } = withWhy;
  const s = w.capture("order");
  w.ev.relate({ from: a, to: b, kind: "precedes", attestation: { captureSha: s, extent: doc }, by: MEMBER });
  w.ev.relate({ from: b, to: a, kind: "precedes", attestation: { captureSha: s, extent: doc }, by: MEMBER });
  const disagree = w.ev.sequence({ a, b, viewer: MEMBER });
  return { withWhy, withoutWhy, disagree };
}

/** events.timeline over an empty world: a set naming one entity that has no event answers `{ok, world:{items:[]}, ours:{sources:[]}}`. */
export function timelineAnswer() {
  const w = world();
  return w.ev.timeline({ set: [w.entity("Nobody")], viewer: MEMBER });
}

/** events.timeline's refusals: NO_SET (an empty set) and BAD_DATE (a date that is no date). */
export function timelineRefusal() {
  const w = world();
  const p = w.entity("Dee");
  return { noSet: w.ev.timeline({ set: [], viewer: MEMBER }), badDate: w.ev.timeline({ set: [p], from: "2026-02-31", viewer: MEMBER }) };
}

/** events.usesOf over a world seeded with one use of each kind (discretion, waiver, assessment) recorded through the
 *  real acts, with provision, decider and subject; `refused` is usesOf({kinds:["x"]}), KIND_NOT_DISCRETION. */
export function usesOf() {
  const w = world();
  const s = w.capture("decision", { pages: 3, units: [0, 1, 2].map((i) => ({ seq: i, extent: { kind: "pdf-page", page: i }, text: `Page ${i} of the decision.` })) });
  const decider = w.entity("Dana Director"), subject = w.entity("Owen Owner");
  /** @param {number} n */
  const page = (n) => ({ captureSha: s, extent: { kind: "pdf-page", page: n } });
  const fact = datedFactIdOf(w.ev.recordDatedFact({ captureSha: s, extent: { kind: "pdf-page", page: 0 }, kind: "signed", value: "2026-03-04", method: "read by a member", by: MEMBER }));
  /** @type {DiscretionArgs & AssessmentArgs} what the three uses share, each act reading its own members */
  const common = { provision: { standard: "STD-2026-0001", portion: "§4.2" }, statedReason: page(1), attestations: [{ datedFactId: fact }],
    participants: [{ entityId: decider, role: "decider", attestation: 0 }, { entityId: subject, role: "subject", attestation: 0 }], by: MEMBER };
  const made = {
    discretion: w.ev.recordDiscretion({ ...common, kind: "discretion", outcome: { value: "granted", extent: page(0) } }),
    waiver: w.ev.recordDiscretion({ ...common, kind: "waiver", outcome: { value: "granted", extent: page(0) }, scope: page(2) }),
    assessment: w.ev.recordAssessment({ ...common, unmet: [] }) };
  return { w, decider, subject, made, all: w.ev.usesOf({ viewer: MEMBER }), refused: w.ev.usesOf({ viewer: MEMBER, kinds: ["x"] }) };
}

/** events.timeline over an event no dated attestation places (R50): the item in `world.placed_nowhere`, its `grade_why`
 *  as `{key, vars}`, and the event's own view (`readEvent`) whose `why` is `{key, vars}` too. */
export function timelineUndated() {
  const w = world();
  const p = w.entity("Una");
  const e = eventIdOf(w.ev.createEvent({ kind: "meeting", attestations: [{ captureSha: w.capture("undated"), extent: doc }], by: MEMBER,
    participants: [{ entityId: p, role: "present", attestation: 0 }] }));
  const t = w.ev.timeline({ set: [p], viewer: MEMBER });
  if (!t.ok || !t.world) throw new Error(`fixtures: timeline answered no world: ${JSON.stringify(t)}`);
  const v = w.ev.readEvent({ eventId: e, viewer: MEMBER });
  return { timeline: t, item: t.world.placed_nowhere.find((i) => i.event_id === e), view: "event" in v ? v.event : undefined };
}

/** The event view (`readEvent`) for an event whose governing dated attestation the viewer cannot see (R50): `why` is the
 *  keyed reason `events.why.dated_attestation_see`, `when` null. */
export function timelineDatedHidden() {
  const w = world();
  const p = w.entity("Una");
  const project = "PROJ-2026-0001-f";
  w.project(project, "alice");
  const hidden = w.capture("gov", { bundleId: "INFO-2026-0003-gov", project });
  const hf = datedFactIdOf(w.ev.recordDatedFact({ captureSha: hidden, extent: doc, kind: "meeting", value: "2026-06-01", method: "m", by: MEMBER }));
  const e = eventIdOf(w.ev.createEvent({ kind: "meeting", attestations: [{ datedFactId: hf }, { captureSha: w.capture("seen"), extent: doc }], by: MEMBER,
    participants: [{ entityId: p, role: "present", attestation: 1 }] }));
  /** @param {string} viewer @returns {EventView | undefined} the event's view, as the viewer reads it */
  const view = (viewer) => { const r = w.ev.readEvent({ eventId: e, viewer }); return "event" in r ? r.event : undefined; };
  return { outsider: view(OUTSIDER), member: view(MEMBER) };
}
