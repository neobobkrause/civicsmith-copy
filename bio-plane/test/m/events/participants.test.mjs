/* events: participants (R11–R13) and a member's merges and splits (R14), at the interface. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, testView, MEMBER, MACHINE } from "./fixture.mjs";
import { ROLES } from "../../../src/events/index.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
/** @import { EventChange, WhenChange } from "../../../src/events/index.mjs" */
/** What `addParticipant` is asked. @typedef {{eventId?: unknown, entityId?: unknown, role?: unknown, attestation?: unknown, voteValue?: unknown, by?: unknown}} AddArgs */
/** What `mergeEvents` is asked. @typedef {{keep?: unknown, absorb?: unknown, reason?: unknown, by?: unknown}} MergeArgs */
/** What `splitEvent` is asked. @typedef {{eventId?: unknown, attestations?: unknown, reason?: unknown, by?: unknown}} SplitArgs */

const doc = { kind: "document" };

test("R11 addParticipant refuses in order NO_SUCH_EVENT, NO_ENTITY/NO_SUCH_ENTITY, UNKNOWN_ROLE (payer and payee live on the money fact), NO_ATTESTATION, then NO_VOTE_VALUE/UNKNOWN_VOTE_VALUE for voted against the active profiles' vote_values matched on value (an import's source value also exactly on a label, holding the value); with none held a vote is kept as written, unchecked; a repeat answers already", () => {
  /* the test profile's own vote values (jurisdictions R58, R62), read from the view and never from a list of this module's */
  const w = world();
  const { vocabulary } = w.ev.view();
  assert.ok(vocabulary && vocabulary.vote_values);
  const values = vocabulary.vote_values.map((x) => x.value);
  assert.deepEqual(values, ["content", "not_content", "abstains"]);
  const e = w.event({ kind: "vote", value: "2026-01-20" });
  assert.ok("ok" in e && e.ok);
  const p = w.entity("Una");
  /** @param {AddArgs} x */
  const add = (x) => w.ev.addParticipant({ eventId: e.event_id, entityId: p, role: "voted", attestation: e.attestation_ids[0], voteValue: "content", by: MEMBER, ...x });
  assert.deepEqual(ROLES, ["actor", "organizer", "mover", "seconder", "voted", "present", "speaker", "sender", "recipient", "copied",
    "signatory", "decider", "author", "implementer", "party", "subject"]);
  const noEvent = add({ eventId: "EVT-2026-aaaaaaaaaaaaaaaa", entityId: "", role: "payer" });
  assert.ok(!noEvent.ok);
  assert.equal(noEvent.reason, "NO_SUCH_EVENT");
  const noEntity = add({ entityId: "", role: "payer" });
  assert.ok(!noEntity.ok);
  assert.equal(noEntity.reason, "NO_ENTITY");
  const noSuchEntity = add({ entityId: "ENT-2026-9999", role: "payer" });
  assert.ok(!noSuchEntity.ok);
  assert.equal(noSuchEntity.reason, "NO_SUCH_ENTITY");
  const payer = add({ role: "payer", attestation: null });
  assert.ok(!payer.ok);
  assert.equal(payer.reason, "UNKNOWN_ROLE");
  assert.ok("detail" in payer);
  assert.equal(payer.detail, localize("events.index.a_role_is_one_of", "a role is one of {ROLES}; a payer or payee lives on the money fact, never on an event", { ROLES: ROLES.join(", ") }));
  assert.ok(!ROLES.includes("payer") && !ROLES.includes("payee"));
  const noAttestation = add({ attestation: null, voteValue: "" });
  assert.ok(!noAttestation.ok);
  assert.equal(noAttestation.reason, "NO_ATTESTATION");
  const noSuchAttestation = add({ attestation: 999 });
  assert.ok(!noSuchAttestation.ok);
  assert.equal(noSuchAttestation.reason, "NO_SUCH_ATTESTATION");
  const noVote = add({ voteValue: "" });
  assert.ok(!noVote.ok);
  assert.equal(noVote.reason, "NO_VOTE_VALUE");
  /* matched on value: a label, another case or another jurisdiction's word is no value of the profile's */
  for (const bad of ["Content", "Aye", "Maybe"]) {
    const unk = add({ voteValue: bad });
    assert.ok(!unk.ok);
    assert.equal(unk.reason, "UNKNOWN_VOTE_VALUE", bad);
    assert.ok("values" in unk && "detail" in unk);
    assert.deepEqual(unk.values, values, "it names the profile's values");
    const { detail } = unk;
    assert.ok(values.every((v) => detail.includes(v)));
  }
  assert.equal(w.rows(`SELECT * FROM event_participants`).length, 0, "no refusal writes");
  const a = add({});
  assert.equal(a.ok, true);
  const again = add({});
  assert.ok(again.ok);
  assert.equal(again.already, true);
  assert.equal(w.rows(`SELECT * FROM event_participants`).length, 1);
  for (const v of values.slice(1)) assert.equal(add({ voteValue: v, entityId: w.entity(`Voter ${v}`) }).ok, true, v);
  const readR = w.ev.readEvent({ eventId: e.event_id, viewer: MEMBER });
  assert.ok(readR.ok && readR.found);
  const read = readR.event.participants;
  assert.deepEqual(read.map((x) => [x.vote_value, x.vote_value_checked]), values.map((v) => [v, true]));
  /* a participant on a fresh attestation, given here */
  const s = w.capture("r11b");
  const b = w.ev.addParticipant({ eventId: e.event_id, entityId: p, role: "present", attestation: { captureSha: s, extent: doc }, by: MEMBER });
  assert.equal(b.ok, true);
  assert.ok(b.ok);
  assert.notEqual(b.attestation_id, e.attestation_ids[0]);
  /* another profile's values are that profile's: the module holds no list of its own */
  const w3 = world({ view: testView({ votes: [{ value: "aye", label: "Aye", citation: "c", basis: "TEST" }] }) });
  const e3 = w3.event({ kind: "vote", value: "2026-01-20" });
  assert.ok("ok" in e3 && e3.ok);
  const voter = w3.entity("Wim");
  const asContent = w3.ev.addParticipant({ eventId: e3.event_id, entityId: voter, role: "voted", attestation: e3.attestation_ids[0], voteValue: "content", by: MEMBER });
  assert.ok(!asContent.ok);
  assert.equal(asContent.reason, "UNKNOWN_VOTE_VALUE");
  const asLabel = w3.ev.addParticipant({ eventId: e3.event_id, entityId: voter, role: "voted", attestation: e3.attestation_ids[0], voteValue: "Aye", by: MEMBER });
  assert.ok(!asLabel.ok);
  assert.equal(asLabel.reason,
    "UNKNOWN_VOTE_VALUE", "a member's act matches on value alone, never on a label (K1788)");
  assert.equal(w3.ev.addParticipant({ eventId: e3.event_id, entityId: voter, role: "voted", attestation: e3.attestation_ids[0], voteValue: "aye", by: MEMBER }).ok, true);
  /* with no vote values in the active profiles, a vote is kept as written and says it was not checked (never a default list) */
  const w2 = world({ view: testView({ votes: "none" }) });
  const e2 = w2.event({ kind: "vote", value: "2026-01-20" });
  assert.ok("ok" in e2 && e2.ok);
  const q = w2.entity("Vic");
  assert.equal(w2.ev.addParticipant({ eventId: e2.event_id, entityId: q, role: "voted", attestation: e2.attestation_ids[0], voteValue: "Abstain", by: MEMBER }).ok, true);
  const read2 = w2.ev.readEvent({ eventId: e2.event_id, viewer: MEMBER });
  assert.ok(read2.ok && read2.found);
  const v = read2.event.participants[0];
  assert.ok(v);
  assert.deepEqual([v.vote_value, v.vote_value_checked], ["Abstain", false]);
  assert.deepEqual(v.vote_value_why, { key: "events.vote_value_why", vars: {} });
  const blank = w2.ev.addParticipant({ eventId: e2.event_id, entityId: w2.entity("Xo"), role: "voted", attestation: e2.attestation_ids[0], voteValue: " ", by: MEMBER });
  assert.ok(!blank.ok);
  assert.equal(blank.reason, "NO_VOTE_VALUE");
});

test("R12 each participant answers its entity's resolution grade in the attesting capture, the strongest, beside its attestation's grade: two axes, never one combined", () => {
  const w = world();
  const p = w.entity("Wanda Example");
  const s = w.capture("r12", { extra: { entities: [] } });
  w.x.writeReading({ bundleId: "INFO-2026-0001-a", captureSha: s, composed: true,
    reading: { content_type: "text/html", reader_version: 1, found: true, at: "2026-09-27T00:00:00Z",
               entities: [{ kind: "person", key: "p1", label: "Wanda Example" }] } });
  w.ents.resolve({ captureSha: s, resolvedBy: MACHINE });
  const e = w.ev.createEvent({ kind: "meeting", attestations: [{ captureSha: s, extent: doc }], participants: [{ entityId: p, role: "speaker", attestation: 0 }], by: MEMBER });
  assert.ok("ok" in e && e.ok);
  const readE = w.ev.readEvent({ eventId: e.event_id, viewer: MEMBER });
  assert.ok(readE.ok && readE.found);
  const part = readE.event.participants[0];
  assert.ok(part);
  assert.deepEqual(part.grades, { attestation: "B", resolution: "C" });
  assert.ok(!("grade" in part), "no one combined grade");
  /* testimony has no capture to resolve in */
  const t = w.ev.createEvent({ kind: "meeting", attestations: [{ testimony: "Wanda spoke" }], participants: [{ entityId: p, role: "speaker", attestation: 0 }], by: MEMBER });
  assert.ok("ok" in t && t.ok);
  const readT = w.ev.readEvent({ eventId: t.event_id, viewer: MEMBER });
  assert.ok(readT.ok && readT.found);
  const told = readT.event.participants[0];
  assert.ok(told);
  assert.deepEqual(told.grades, { attestation: "D", resolution: null });
});

test("R13 correctParticipant refuses NO_REASON and NO_SUCH_PARTICIPANT; the corrected row stays superseded with who, when and why, the new row keeps role and attestation; nothing is deleted", () => {
  const w = world();
  const a = w.entity("Xan"), b = w.entity("Yolanda");
  const e = w.event({ value: "2026-02-02", participants: [{ entityId: a, role: "mover", attestation: 0 }] });
  assert.ok("ok" in e && e.ok);
  const [held] = w.rows(`SELECT participant_id FROM event_participants`);
  assert.ok(held);
  const pid = held.participant_id;
  const noReason = w.ev.correctParticipant({ participantId: pid, entityId: b, reason: " ", by: MEMBER });
  assert.ok(!noReason.ok);
  assert.equal(noReason.reason, "NO_REASON");
  const noSuch = w.ev.correctParticipant({ participantId: 999, entityId: b, reason: "r", by: MEMBER });
  assert.ok(!noSuch.ok);
  assert.equal(noSuch.reason, "NO_SUCH_PARTICIPANT");
  const noEntity = w.ev.correctParticipant({ participantId: pid, entityId: "ENT-2026-9999", reason: "r", by: MEMBER });
  assert.ok(!noEntity.ok);
  assert.equal(noEntity.reason, "NO_SUCH_ENTITY");
  const c = w.ev.correctParticipant({ participantId: pid, entityId: b, reason: "the minutes name Yolanda", by: "member:bob" });
  assert.equal(c.ok, true);
  const readE = w.ev.readEvent({ eventId: e.event_id, viewer: MEMBER });
  assert.ok(readE.ok && readE.found);
  const parts = readE.event.participants;
  assert.equal(parts.length, 2);
  const old = parts.find((p) => p.entity_id === a), now = parts.find((p) => p.entity_id === b);
  assert.ok(old && old.superseded && now);
  assert.deepEqual([old.superseded.by, old.superseded.reason, old.superseded.by_row], ["member:bob", "the minutes name Yolanda", now.participant_id]);
  assert.ok(old.superseded.at);
  assert.deepEqual([now.role, now.attestation_id, now.superseded], [old.role, old.attestation_id, null]);
  const superseded = w.ev.correctParticipant({ participantId: pid, entityId: a, reason: "again", by: MEMBER });
  assert.ok(!superseded.ok);
  assert.equal(superseded.reason, "PARTICIPANT_SUPERSEDED");
});

test("R14 only a member merges or splits (MEMBER_ACT_ONLY); NO_REASON and an absent event refused; a merge moves every attestation, participant and relation and leaves an alias; a split moves the named attestations; each recorded, rebuilding every when, telling listeners", async () => {
  const w = world();
  /** @type {string[]} */
  const told = [];
  /** @type {(string | null)[]} */
  const moved = [];
  w.ev.onEventChanged("reevaluation", /** @param {EventChange} x */ (x) => told.push(x.change));
  w.ev.onWhenChanged("lines", /** @param {WhenChange} x */ (x) => moved.push(x.eventId));
  const p = w.entity("Zed");
  const keep = w.event({ value: "2026-03-03", participants: [{ entityId: p, role: "present", attestation: 0 }] });
  const absorb = w.event({ value: "2026-03-02" });
  const other = w.event({ value: "2026-03-01" });
  assert.ok("ok" in keep && keep.ok && "ok" in absorb && absorb.ok && "ok" in other && other.ok);
  const s = w.capture("r14");
  w.ev.relate({ from: absorb.event_id, to: other.event_id, kind: "answers", attestation: { captureSha: s, extent: doc }, by: MEMBER });
  /** @param {MergeArgs} x */
  const m = (x) => w.ev.mergeEvents({ keep: keep.event_id, absorb: absorb.event_id, reason: "one meeting, two notices", by: MEMBER, ...x });
  const byMachine = m({ by: MACHINE });
  assert.ok(!byMachine.ok);
  assert.equal(byMachine.reason, "MEMBER_ACT_ONLY");
  const byNobody = m({ by: null });
  assert.ok(!byNobody.ok);
  assert.equal(byNobody.reason, "MEMBER_ACT_ONLY");
  const noReason = m({ reason: "" });
  assert.ok(!noReason.ok);
  assert.equal(noReason.reason, "NO_REASON");
  const noEvent = m({ absorb: "EVT-2026-aaaaaaaaaaaaaaaa" });
  assert.ok(!noEvent.ok);
  assert.equal(noEvent.reason, "NO_SUCH_EVENT");
  moved.length = 0;
  const r = m({});
  assert.equal(r.ok, true);
  const readV = w.ev.readEvent({ eventId: keep.event_id, viewer: MEMBER });
  assert.ok(readV.ok && readV.found);
  const v = readV.event;
  assert.equal(v.attestations.length, 2);
  assert.equal(v.relations.length, 1);
  const [relation] = v.relations;
  assert.ok(relation);
  assert.equal(relation.from, keep.event_id);
  assert.ok(v.when && v.when !== "undetermined");
  assert.equal(v.when.value, "2026-03-03", "the kept event's governing attestation still governs");
  const alias = w.ev.readEvent({ eventId: absorb.event_id, viewer: MEMBER });
  assert.ok(alias.ok && alias.found);
  assert.deepEqual([alias.found, alias.alias_of, alias.event.event_id], [true, keep.event_id, keep.event_id]);
  assert.deepEqual(v.merges_and_splits.map((c) => [c.kind, c.other, c.reason, c.by]), [["merged_in", absorb.event_id, "one meeting, two notices", MEMBER]]);
  assert.ok(moved.includes(keep.event_id) || w.one(`SELECT 1 AS x FROM event_when_cache WHERE event_id=?`, keep.event_id));
  assert.ok(told.includes("merged"));
  assert.deepEqual(w.record.rebuildAndCompare("events", "event_when_cache"), { same: true });
  /* split */
  const second = v.attestations[1];
  assert.ok(second);
  /** @param {SplitArgs} x */
  const sp = (x) => w.ev.splitEvent({ eventId: keep.event_id, attestations: [second.attestation_id], reason: "two meetings after all", by: MEMBER, ...x });
  const splitByMachine = sp({ by: MACHINE });
  assert.ok("ok" in splitByMachine && !splitByMachine.ok);
  assert.equal(splitByMachine.reason, "MEMBER_ACT_ONLY");
  const splitNoReason = sp({ reason: "" });
  assert.ok("ok" in splitNoReason && !splitNoReason.ok);
  assert.equal(splitNoReason.reason, "NO_REASON");
  const splitNoEvent = sp({ eventId: "EVT-2026-aaaaaaaaaaaaaaaa" });
  assert.ok("ok" in splitNoEvent && !splitNoEvent.ok);
  assert.equal(splitNoEvent.reason, "NO_SUCH_EVENT");
  const splitNoAttestation = sp({ attestations: [9999] });
  assert.ok("ok" in splitNoAttestation && !splitNoAttestation.ok);
  assert.equal(splitNoAttestation.reason, "NO_SUCH_ATTESTATION");
  const splitEmpties = sp({ attestations: v.attestations.map((a) => a.attestation_id) });
  assert.ok("ok" in splitEmpties && !splitEmpties.ok);
  assert.equal(splitEmpties.reason, "SPLIT_EMPTIES");
  moved.length = 0;
  const out = sp({});
  assert.ok("ok" in out);
  assert.equal(out.ok, true);
  assert.ok(out.ok);
  const readN = w.ev.readEvent({ eventId: out.new_event_id, viewer: MEMBER });
  assert.ok(readN.ok && readN.found);
  const n = readN.event;
  assert.ok(n.when && n.when !== "undetermined");
  assert.equal(n.when.value, "2026-03-02");
  assert.equal(n.kind, "meeting");
  const readKept = w.ev.readEvent({ eventId: keep.event_id, viewer: MEMBER });
  assert.ok(readKept.ok && readKept.found);
  assert.equal(readKept.event.attestations.length, 1);
  assert.ok(moved.includes(out.new_event_id), "the new event's when is set and listeners told");
  const [splitFrom] = n.merges_and_splits;
  assert.ok(splitFrom);
  assert.equal(splitFrom.kind, "split_from");
  assert.ok(told.includes("split"));
  assert.deepEqual(w.record.rebuildAndCompare("events", "event_when_cache"), { same: true });
});
