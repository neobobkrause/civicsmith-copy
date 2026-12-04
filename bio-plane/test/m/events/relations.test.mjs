/* events: cited relations (R17–R20) and ACT- aliases (R21), at the interface. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, MEMBER, MACHINE } from "./fixture.mjs";
import { RELATION_KINDS } from "../../../src/events/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";

/** @import { ReadEventAnswer, EventView, CreateAnswer } from "../../../src/events/index.mjs" */

const doc = { kind: "document" };
/* What an answer holds, read where it holds it: an act's answer is a union of its written and refused kinds, so a
   refusal's code (or a repeat's `already`) is read only from an answer that has one, and is undefined from any other. */
/** @param {object} a @returns {unknown} */
const why = (a) => ("reason" in a ? a.reason : undefined);
/** @param {object} a @returns {unknown} */
const alreadyOf = (a) => ("already" in a ? a.already : undefined);
/** @param {CreateAnswer} a @returns {string} the written event's id (a refusal fails the test) */
function written(a) {
  if (!("event_id" in a) || !a.ok) assert.fail(`refused: ${JSON.stringify(a)}`);
  return a.event_id;
}
/** @param {ReadEventAnswer} r @returns {EventView} the event read (a refusal or an event not found fails the test) */
function eventIn(r) {
  if (!r.ok || !r.found) assert.fail(`readEvent answered no event: ${JSON.stringify(r)}`);
  return r.event;
}

test("R17 relate refuses in order UNKNOWN_RELATION, NO_ENDS, SELF_RELATION, NO_SUCH_EVENT naming the end, NO_ATTESTATION; held with two grades, the assertion's and its ends'", () => {
  const w = world();
  const a = written(w.event({ kind: "adoption", value: "2026-01-10" }));
  const b = written(w.event({ kind: "enactment", value: "2026-01-12" }));
  const s = w.capture("r17", { fetched: false });
  /** @param {object} x */
  const rel = (x) => w.ev.relate({ from: a, to: b, kind: "authorises", attestation: { captureSha: s, extent: doc }, by: MEMBER, ...x });
  assert.deepEqual(RELATION_KINDS, ["authorises", "answers", "amends", "reverses", "stated_cause", "within", "precedes"]);
  assert.equal(why(rel({ kind: "caused", from: "" })), "UNKNOWN_RELATION");
  assert.equal(why(rel({ from: "" })), "NO_ENDS");
  assert.equal(why(rel({ to: a })), "SELF_RELATION");
  const ne = rel({ to: "EVT-2026-aaaaaaaaaaaaaaaa", attestation: null });
  assert.ok("end" in ne);
  assert.deepEqual([ne.reason, ne.end], ["NO_SUCH_EVENT", "to"]);
  assert.equal(why(rel({ attestation: null })), "NO_ATTESTATION");
  const r = rel({});
  assert.equal(r.ok, true);
  assert.ok(r.ok && "relation" in r);
  assert.deepEqual(r.relation.grade, { assertion: w.prov.captureGrade(s).grade ?? null, ends: ["B", "B"] });
  assert.equal(alreadyOf(rel({})), true);
  const v = eventIn(w.ev.readEvent({ eventId: b, viewer: MEMBER })).relations[0];
  assert.ok(v);
  assert.deepEqual([v.kind, v.direction, v.from], ["authorises", "in", a]);
  const read = eventIn(w.ev.readEvent({ eventId: a, viewer: MEMBER }));
  assert.ok(read.when && typeof read.when === "object");
  assert.equal(read.when.value, "2026-01-10", "a relation's citation never governs an event's when");
});

test("R18 stated_cause is held only as a named source's claim: testimony refused CAUSE_NEEDS_SOURCE, a machine CAUSE_NOT_MACHINE; read as '<source> states'", () => {
  const w = world();
  const a = written(w.event({ value: "2026-02-01" })), b = written(w.event({ value: "2026-02-05" }));
  const s = w.capture("r18");
  assert.equal(why(w.ev.relate({ from: a, to: b, kind: "stated_cause", attestation: { testimony: "I think A led to B" }, by: MEMBER })), "CAUSE_NEEDS_SOURCE");
  assert.equal(why(w.ev.relate({ from: a, to: b, kind: "stated_cause", attestation: { captureSha: s, extent: doc }, by: MACHINE })), "CAUSE_NOT_MACHINE");
  const r = w.ev.relate({ from: a, to: b, kind: "stated_cause", attestation: { captureSha: s, extent: doc }, by: MEMBER });
  assert.equal(r.ok, true);
  assert.ok(r.ok && "relation" in r);
  for (const v of [r.relation, eventIn(w.ev.readEvent({ eventId: a, viewer: MEMBER })).relations[0]]) {
    assert.ok(v);
    assert.equal(v.says, word("events.says.states_caused", { source: word("events.text.document_sha", { sha: s.slice(0, 12) }) }));
    assert.equal(v.asserted_by_record, false);
  }
});

test("R19 within holds a sub-event in a larger one; a within chain that would loop is refused WITHIN_CYCLE", () => {
  const w = world();
  const meeting = written(w.event({ value: "2026-03-01" }));
  const item = written(w.event({ kind: "vote" }));
  const sub = written(w.event({ kind: "statement" }));
  const s = w.capture("r19");
  const att = { captureSha: s, extent: doc };
  assert.equal(w.ev.relate({ from: item, to: meeting, kind: "within", attestation: att, by: MEMBER }).ok, true);
  assert.equal(w.ev.relate({ from: sub, to: item, kind: "within", attestation: att, by: MEMBER }).ok, true);
  assert.equal(why(w.ev.relate({ from: meeting, to: sub, kind: "within", attestation: att, by: MEMBER })), "WITHIN_CYCLE");
  assert.equal(why(w.ev.relate({ from: meeting, to: item, kind: "within", attestation: att, by: MEMBER })), "WITHIN_CYCLE");
  assert.deepEqual(eventIn(w.ev.readEvent({ eventId: item, viewer: MEMBER })).within, [meeting]);
  /* the machine writes within and nothing else (R41) */
  const x = written(w.event({ kind: "publication" }));
  assert.equal(w.ev.relate({ from: x, to: meeting, kind: "within", attestation: att, by: MACHINE }).ok, true);
  assert.equal(why(w.ev.relate({ from: x, to: meeting, kind: "answers", attestation: att, by: MACHINE })), "RELATION_NOT_MACHINE");
});

test("R20 withdrawRelation refuses NO_REASON and NO_SUCH_RELATION; a repeat answers already; a withdrawn relation remains, shown withdrawn with who, when and why", () => {
  const w = world();
  const a = written(w.event({ value: "2026-04-01" })), b = written(w.event({ value: "2026-04-02" }));
  const s = w.capture("r20");
  const held = w.ev.relate({ from: a, to: b, kind: "amends", attestation: { captureSha: s, extent: doc }, by: MEMBER });
  assert.ok(held.ok && "relation" in held);
  const id = held.relation.relation_id;
  assert.equal(why(w.ev.withdrawRelation({ relationId: id, reason: "", by: MEMBER })), "NO_REASON");
  assert.equal(why(w.ev.withdrawRelation({ relationId: 999, reason: "r", by: MEMBER })), "NO_SUCH_RELATION");
  const r = w.ev.withdrawRelation({ relationId: id, reason: "it amends another", by: "member:bob" });
  assert.ok(r.ok && r.relation.withdrawn);
  assert.deepEqual([r.relation.withdrawn.by, r.relation.withdrawn.reason], ["member:bob", "it amends another"]);
  assert.equal(alreadyOf(w.ev.withdrawRelation({ relationId: id, reason: "again", by: MEMBER })), true);
  const v = eventIn(w.ev.readEvent({ eventId: a, viewer: MEMBER })).relations;
  assert.equal(v.length, 1);
  assert.ok(v[0]?.withdrawn);
  assert.ok(v[0].withdrawn.at);
  assert.equal(w.rows(`SELECT * FROM event_relations`).length, 1, "nothing deleted");
});

test("R21 aliasAct refuses NO_ACT, NO_SUCH_EVENT, then ACT_ALIASED; eventForAct answers the event or found: false and never throws", () => {
  const w = world();
  const a = written(w.event({ value: "2026-05-01" })), b = written(w.event({ value: "2026-05-02" }));
  assert.equal(why(w.ev.aliasAct({ actId: "EVT-2026-0001", eventId: a, by: MEMBER })), "NO_ACT");
  assert.equal(why(w.ev.aliasAct({ actId: "ACT-2026-0001", eventId: "EVT-2026-aaaaaaaaaaaaaaaa", by: MEMBER })), "NO_SUCH_EVENT");
  assert.equal(w.ev.aliasAct({ actId: "ACT-2026-0001", eventId: a, by: MEMBER }).ok, true);
  assert.equal(alreadyOf(w.ev.aliasAct({ actId: "ACT-2026-0001", eventId: a, by: MEMBER })), true);
  assert.equal(why(w.ev.aliasAct({ actId: "ACT-2026-0001", eventId: b, by: MEMBER })), "ACT_ALIASED");
  assert.deepEqual(w.ev.eventForAct("ACT-2026-0001"), { ok: true, found: true, act_id: "ACT-2026-0001", event_id: a });
  assert.equal(w.ev.eventForAct("ACT-2026-0002").found, false);
  for (const x of [null, undefined, 7, {}, ""]) assert.equal(w.ev.eventForAct(x).found, false);
  /* through a merge, the act names the kept event */
  w.ev.mergeEvents({ keep: b, absorb: a, reason: "same", by: MEMBER });
  const kept = w.ev.eventForAct("ACT-2026-0001");
  assert.ok(kept.found);
  assert.equal(kept.event_id, b);
});
