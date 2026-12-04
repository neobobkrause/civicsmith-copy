/* events: the ops map (R36) and no place in behaviour, defaults or outward text (R42), at the interface. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, MEMBER } from "./fixture.mjs";
import { eventsOps } from "../../../src/events/index.mjs";
/** @import { Events, EventsOps, Given, AttestAnswer, GoverningAnswer, ParticipantAnswer, CorrectionAnswer, SplitAnswer, RelateAnswer, WithdrawRelationAnswer, CreateArgs } from "../../../src/events/index.mjs" */
/** A dated fact's arguments, as `recordDatedFact` reads them. @typedef {{captureSha?: unknown, extent?: unknown, kind?: unknown, value?: unknown, method?: unknown, question?: unknown, by?: unknown}} DatedFactArgs */

/** What the ops map is built over: a world's events. @typedef {{ev: Events}} EventsWorld */
/**
 * The ops map over a request to `url` carrying `query`, with `body` the act's arguments.
 * @param {EventsWorld} w @param {{readonly [param: string]: string}} [query] @param {Given} [body]
 * @returns {EventsOps}
 */
const arms = (w, query = {}, body = undefined) => {
  const url = new URL("https://plane.test/op");
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  return eventsOps(w.ev, url, body);
};

test("R36 eventsOps: one arm per act and read, parameters from the url (the control plane's stamps), an act's arguments from the body, its author always the url's stamp", () => {
  const w = world();
  const ops = Object.keys(eventsOps(w.ev, new URL("https://plane.test/"), {})).sort();
  assert.deepEqual(ops, ["actalias", "datedfact", "datedfacts", "editacts", "event", "eventattest", "eventcreate", "eventforact",
    "eventgovern", "eventimport", "eventmerge", "eventrelate", "eventrelationwithdraw", "eventsfor", "eventsplit", "participantadd",
    "participantcorrect", "proceedingstatus", "readoptin", "registerimport", "sequence", "statementsof", "timeline", "whowassent",
    "discretionrecord", "assessmentrecord", "usewithdraw", "usesof"].sort());
  const s = w.capture("ops");
  const f = arms(w, { by: MEMBER }, { captureSha: s, extent: { kind: "document" }, kind: "meeting", value: "2026-02-02", method: "m", by: "member:forged" }).datedfact();
  assert.ok(f.ok);
  assert.equal(f.dated_fact.by, MEMBER, "the body's own author is never read");
  const unstamped = arms(w, {}, { captureSha: s, extent: { kind: "document" }, kind: "issued", value: "2026-02-03", method: "m", by: MEMBER }).datedfact();
  assert.ok(unstamped.ok);
  assert.equal(unstamped.dated_fact.by, null, "with no stamp, a body's by is still not read");
  const p = w.entity("Ola");
  const e = arms(w, { by: MEMBER }, { kind: "meeting", attestations: [{ datedFactId: f.dated_fact.dated_fact_id }],
                                                     participants: [{ entityId: p, role: "present", attestation: 0 }] }).eventcreate();
  if (!("ok" in e) || !e.ok) assert.fail("eventcreate refused");
  assert.equal(e.ok, true);
  const read = arms(w, { id: e.event_id, viewer: MEMBER }).event();
  assert.ok(read.ok && read.found);
  assert.equal(read.event.by, MEMBER);
  const unseen = arms(w, { id: e.event_id }).event();
  assert.ok(unseen.ok);
  assert.equal(unseen.found, false, "no viewer stamp, nothing seen");
  const forP = arms(w, { entity: p, viewer: MEMBER, limit: "5" }).eventsfor();
  assert.ok(forP.ok);
  assert.equal(forP.events.length, 1);
  const line = arms(w, { set: p, viewer: MEMBER, lanes: "world" }).timeline();
  assert.ok(line.ok && line.world);
  assert.equal(line.world.items.length, 1);
  const facts = arms(w, { sha256: s, viewer: MEMBER }).datedfacts();
  assert.ok(facts.ok);
  assert.equal(facts.count, 2);
  const sent = arms(w, { id: e.event_id, viewer: MEMBER }).whowassent();
  assert.ok("participants" in sent);
  assert.equal(sent.participants.length, 1);
  const stated = arms(w, { entity: p, viewer: MEMBER }).statementsof();
  assert.ok(stated.ok);
  assert.equal(stated.count, 0);
  assert.equal(arms(w, { by: MEMBER }, { actId: "ACT-2026-0007", eventId: e.event_id }).actalias().ok, true);
  const forAct = arms(w, { act: "ACT-2026-0007" }).eventforact();
  assert.ok(forAct.found);
  assert.equal(forAct.event_id, e.event_id);
  const made = w.event({ value: "2026-02-05" });
  if (!("ok" in made) || !made.ok) assert.fail("w.event refused");
  const e2 = made.event_id;
  assert.equal(arms(w, { a: e.event_id, b: e2 }).sequence().answer, "before");
  const merge = arms(w, { by: "class:daemon" }, { keep: e.event_id, absorb: e2, reason: "r" }).eventmerge();
  assert.ok(!merge.ok);
  assert.equal(merge.reason, "MEMBER_ACT_ONLY");
  const status = arms(w, { proceeding: p, at: "2026-02-02", viewer: MEMBER }).proceedingstatus();
  assert.ok(!status.ok);
  assert.equal(status.reason, "NOT_A_PROCEEDING");
  const optIn = arms(w, { by: MEMBER }, { captureClasses: [] }).readoptin();
  assert.ok(!optIn.ok);
  assert.equal(optIn.reason, "NOT_AN_ADMIN");
  const imported = arms(w, { by: "class:daemon" }, {}).eventimport();
  assert.ok(!("written" in imported));
  assert.equal(imported.reason, "NO_BODY");
  const registered = arms(w, { by: "class:daemon" }, {}).registerimport();
  assert.ok(!("written" in registered));
  assert.equal(registered.reason, "NO_ENTITY");
  const edits = arms(w, { by: MEMBER }, {}).editacts();
  assert.ok(!edits.ok);
  assert.equal(edits.reason, "NO_SHA");
  /** Each act's arm, asked with no body. @type {[string, () => object][]} */
  const unbodied = [
    ["eventattest", () => arms(w, { by: MEMBER }, undefined).eventattest()],
    ["eventgovern", () => arms(w, { by: MEMBER }, undefined).eventgovern()],
    ["participantadd", () => arms(w, { by: MEMBER }, undefined).participantadd()],
    ["participantcorrect", () => arms(w, { by: MEMBER }, undefined).participantcorrect()],
    ["eventsplit", () => arms(w, { by: MEMBER }, undefined).eventsplit()],
    ["eventrelate", () => arms(w, { by: MEMBER }, undefined).eventrelate()],
    ["eventrelationwithdraw", () => arms(w, { by: MEMBER }, undefined).eventrelationwithdraw()],
  ];
  for (const [op, arm] of unbodied) {
    const r = arm();
    assert.ok("ok" in r, `${op} answers ok`);
    assert.equal(r.ok, false, `${op} with no body refuses`);
  }
});

test("R42 no place is named in the module's behaviour, defaults or outward text; zones, vote values and flows come from the profile", () => {
  /* every refusal and answer the module gives, over a store with no profile, names no place */
  const w = world({ view: { id: "", name: "", covers: [], test: false, profiles: [] }, profiles: false });   // the view of no profile, as combine([]) gives it
  const s = w.capture("noplace");
  /** @type {string[]} */
  const out = [];
  /** @template T @param {T} x @returns {T} */
  const say = (x) => { out.push(JSON.stringify(x)); return x; };
  const f = say(w.ev.recordDatedFact({ captureSha: s, extent: { kind: "document" }, kind: "meeting", value: "2026-02-02", method: "m", by: MEMBER }));
  /** Each bad field, as a dated fact's arguments. @type {DatedFactArgs[]} */
  const bads = [{ kind: "x" }, { value: "2026-02-31" }, { method: "" }, { extent: null }];
  for (const bad of bads)
    say(w.ev.recordDatedFact({ captureSha: s, extent: { kind: "document" }, kind: "meeting", value: "2026-02-02", method: "m", by: MEMBER, ...bad }));
  assert.ok(f.ok);
  const created = say(w.ev.createEvent({ kind: "meeting", attestations: [{ datedFactId: f.dated_fact.dated_fact_id }], by: MEMBER }));
  if (!("ok" in created) || !created.ok) assert.fail("createEvent refused");
  const e = created.event_id;
  /** Each bad field, as an event's arguments. @type {CreateArgs[]} */
  const badCreates = [{ kind: "x" }, { status: "x" }, { attestations: [] }];
  for (const x of badCreates) say(w.ev.createEvent({ kind: "meeting", attestations: [{ captureSha: s, extent: { kind: "document" } }], by: MEMBER, ...x }));
  say(w.ev.addParticipant({ eventId: e, entityId: w.entity("Pia"), role: "payer", attestation: 1, by: MEMBER }));
  say(w.ev.relate({ from: e, to: e, kind: "stated_cause", attestation: { testimony: "t" }, by: MEMBER }));
  say(w.ev.readEvent({ eventId: e, viewer: MEMBER }));
  say(w.ev.followedImport({}));
  say(w.ev.timeline({ set: [] }));
  const text = out.join("\n");
  assert.ok(!/oakland|alameda|california|los angeles|america\/|port ellery|marlow|halifax/i.test(text), "no place in outward text");
  /* with no profile, nothing local is assumed: no zone, so a date's span is not placed */
  assert.equal(f.dated_fact.zone, null);
  const read = w.ev.readEvent({ eventId: e, viewer: MEMBER });
  assert.ok(read.ok && read.found);
  const v = read.event;
  assert.ok(v.when && v.when !== "undetermined");
  assert.deepEqual([v.when.start, v.when.end, v.when.zone], [null, null, null]);
  assert.equal(w.ev.sequence({ a: e, b: e }).answer, "undetermined");
  /* the zone is the governing zone (K5292): the team's stated zone over the profile's, so another statement, another zone */
  const w2 = world({ view: { id: "", name: "", covers: [], test: false, profiles: [] } });
  assert.equal(w2.record.setSetting("team_time_zone", "UTC", MEMBER).ok !== false, true);
  const s2 = w2.capture("utc");
  const f2 = w2.ev.recordDatedFact({ captureSha: s2, extent: { kind: "document" }, kind: "meeting", value: "2026-02-02", method: "m", by: MEMBER });
  assert.ok(f2.ok);
  assert.equal(f2.dated_fact.zone, "UTC");
});
