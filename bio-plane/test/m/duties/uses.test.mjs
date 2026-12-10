/* duties, T35 (T35-34): a power held, linked to the events that use it (R27), over the real `events` (its R43–R46). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, E, BOB, CAROL, MACHINE, ZONE, evt } from "./fixture.mjs";
import { DUTIES_CHECKS, NEVER_SAID, noSuchDuty, dutiesOps } from "../../../src/duties/index.mjs";
/** @import { FieldsIn, FieldsOut, AdoptAnswer, Adopted, ProposeAnswer, Proposed, ExtentRefusal, ProposalRead, ReadDutyAnswer, DutyView, OccurrencesAnswer, Occurrence, DutiesOfAnswer, UsesAnswer, OpsUrl, Given } from "../../../src/duties/index.mjs" */
/** @import { CheckRow } from "../../../src/duties/checks.mjs" */
/** @import { JsonValue } from "../../../src/record-core/index.mjs" */
/** @import { NeighboursAnswer, Nonconforming } from "../../../src/connection-grammar/index.mjs" */

/** @param {string} value */
const day = (value) => ({ value, precision: "day", zone: ZONE });
const AT = day("2026-03-01");
/** What an answer says at `ok`, where it says it. @param {object} r @returns {unknown} */
const okOf = (r) => ("ok" in r ? r.ok : undefined);
/** What an answer says at `reason`, where it says it. @param {object} r @returns {unknown} */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** The row a refusal's code has, where it has one. @param {string} code @returns {CheckRow | undefined} */
const checkRow = (code) => Object.entries(DUTIES_CHECKS).find(([k]) => k === code)?.[1];
/** The duty an act adopted, or the test fails. @param {AdoptAnswer} r @returns {Adopted} */
const adopted = (r) => { if (!("tracked" in r) || r.ok !== true) assert.fail(`adopted: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** The proposal stored, or the test fails. @param {ProposeAnswer | ExtentRefusal | ProposalRead | null} r @returns {Proposed} */
const proposed = (r) => { if (!r || !("label" in r)) assert.fail(`proposed: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** The duty read, or the test fails. @param {ReadDutyAnswer} r @returns {DutyView} */
const dutyOf = (r) => { if (!("duty" in r)) assert.fail(`a duty: ${JSON.stringify(r).slice(0, 300)}`); return r.duty; };
/** A duty's occurrences read, or the test fails. @param {OccurrencesAnswer} r */
const occs = (r) => { if (!("occurrences" in r)) assert.fail(`occurrences: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** A list of duties, or the test fails. @param {DutiesOfAnswer} r */
const listed = (r) => { if (!("count" in r)) assert.fail(`a list: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** An occurrence's due date's value, where it has one. @param {Occurrence | undefined} o */
const dueValue = (o) => (o && "date" in o.due && typeof o.due.date === "object" && "value" in o.due.date ? o.due.date.value : undefined);
/** `fields` with `words` laid on top, as a spread lays them. @param {FieldsOut} fields @param {FieldsIn} words @returns {FieldsOut} */
const plus = (fields, words) => { for (const [k, v] of Object.entries(words)) fields[k] = v; return fields; };
/** An answer refused with `code` and its row. @param {object | null} r @param {string} code */
const row = (r, code) => {
  if (r === null) assert.fail(`${code}: no answer`);
  assert.equal(okOf(r), false, `${code}: ${JSON.stringify(r).slice(0, 300)}`);
  assert.equal(reasonOf(r), code);
  const c = checkRow(code);
  if (c) assert.deepEqual(["check" in r ? r.check : undefined, "translation" in r ? r.translation : undefined], [c.check, c.translation]);
};
/** What an answer says at `already`, where it says it. @param {object} r @returns {unknown} */
const alreadyOf = (r) => ("already" in r ? r.already : undefined);
/** A power's uses read, or the test fails. @param {UsesAnswer} r */
const usesIn = (r) => { if (!("items" in r)) assert.fail(`uses: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** A list's item at `i`, or the test fails. @template T @param {readonly T[]} list @param {number} i @returns {T} */
const nth = (list, i) => { const x = list[i]; if (x === undefined) assert.fail(`an item at ${i}`); return x; };
/** A neighbours answer that keeps the contract, or the test fails. @param {NeighboursAnswer | Nonconforming | { refused: string, why: string }} r @returns {NeighboursAnswer} */
const kept = (r) => { if (!("items" in r)) assert.fail(`neighbours: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** How a connection's first evidence says it is linked, where it says. @param {{ readonly evidence: readonly object[] }} c @returns {unknown} */
const linkedOf = (c) => { const e = c.evidence[0]; return e && "linked" in e ? e.linked : undefined; };
/** A list's length, where the value is one. @param {unknown} v @returns {number | undefined} */
const lengthOf = (v) => (typeof v === "object" && v !== null && "length" in v && typeof v.length === "number" ? v.length : undefined);
/** A record's member, where the value is a record that has it. @param {unknown} v @param {string} k @returns {unknown} */
const memberOf = (v, k) => (typeof v === "object" && v !== null ? Object.entries(v).find(([n]) => n === k)?.[1] : undefined);

/* The clerk's power under a charter section; uses linked by provision (the section, a part of it), one recorded with
   no provision, and uses that are not of this power. */
function powers() {
  const w = world();
  const charter = w.standard({ cite: "Test Code § 502", portion: "s502" });
  const power = adopted(w.declare({ modality: "power", obligee: null, performance: { act: "grant variances" },
                            source: { kind: "standard", standard: charter, portion: "s502" }, time: { basis: "window" } })).duty_id;
  const U = {
    byClerk: w.use({ provision: { standard: charter, portion: "s502" }, decider: E.clerk, subject: E.group, value: day("2026-02-02") }),
    waiver: w.use({ kind: "waiver", provision: { standard: charter, portion: "s502/b" }, decider: E.filer, value: day("2026-02-10") }),
    otherPart: w.use({ provision: { standard: charter, portion: "s9" }, decider: E.clerk, value: day("2026-02-12") }),
    unrecorded: w.use({ decider: E.council, value: day("2026-02-15") }),
    nowhere: w.use({ kind: "assessment", provision: { standard: charter, portion: "s502" }, decider: E.auditor }),
    otherLaw: w.use({ provision: { standard: "STD-2026-0099-other", portion: "s502" }, decider: E.clerk, value: day("2026-02-20") }),
  };
  return { w, charter, power, U };
}

test("R27 usesOfPower answers the uses linked by provision (the source's portion, or a part of it), each with the event as events answers it and whether its decider is the obligor, as a fact, never a judgment", () => {
  const { w, power, U } = powers();
  const r = w.duties.usesOfPower({ dutyId: power, viewer: BOB });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  if (!("items" in r)) assert.fail("uses");
  assert.deepEqual(r.items.map((x) => x.event_id), [U.byClerk, U.waiver]);
  assert.deepEqual(r.placed_nowhere.map((x) => x.event_id), [U.nowhere], "an undated use answered apart, never dropped");
  for (const x of [...r.items, ...r.placed_nowhere]) assert.deepEqual(x.linked, ["provision"]);
  const asEvents = w.ev.readEvent({ eventId: U.byClerk, viewer: BOB });
  assert.ok("event" in asEvents && asEvents.event, JSON.stringify(asEvents).slice(0, 300));
  assert.equal(nth(r.items, 0).event.event_id, U.byClerk);
  assert.deepEqual(memberOf(nth(r.items, 0).event.use, "provision"), memberOf(memberOf(asEvents.event, "use"), "provision"));

  /* the decider: the office itself; a person with no holding of the office held; no decider */
  assert.equal(nth(r.items, 0).decider_is_obligor, true);
  assert.equal(nth(r.items, 1).decider_is_obligor, "undetermined");
  assert.match(nth(r.items, 1).decider_why ?? assert.fail("a why"), /^the decider is a person, and no holding of the office at the event's date is held/);
  assert.equal(nth(r.placed_nowhere, 0).decider_is_obligor, false, "the auditor's office is not the clerk's");
  assert.match(r.says, /a population, not a census/);
  const text = JSON.stringify(r).toLowerCase();
  for (const word of NEVER_SAID) assert.ok(!text.includes(word), word);
  /* a person decider is the obligor's holder where a holding of the office at the event's date is held (lines.holderAt) */
  assert.equal(okOf(w.lines.recordLine({ kind: "holds", from: E.filer, to: E.clerk, capacity: "appointed", basis: { statement: "appointed clerk" },
    valid: { from: "2026-01-01", to: "2026-12-31", precision: "day", zone: ZONE }, by: BOB })), true);
  const held = nth(usesIn(w.duties.usesOfPower({ dutyId: power, viewer: BOB })).items, 1);
  assert.deepEqual([held.event_id, held.decider_is_obligor, held.decider_why], [U.waiver, true, undefined]);
  /* paged as events pages: limit, after, truncated */
  const one = usesIn(w.duties.usesOfPower({ dutyId: power, limit: 1, viewer: BOB }));
  assert.deepEqual([one.items.map((x) => x.event_id), one.truncated, one.limit], [[U.byClerk], true, 1]);
  const two = usesIn(w.duties.usesOfPower({ dutyId: power, limit: 1, after: U.byClerk, viewer: BOB }));
  assert.deepEqual([two.items.map((x) => x.event_id), two.truncated], [[U.waiver], false]);
  /* from/to bound the placed uses, as events.usesOf bounds them */
  assert.deepEqual(usesIn(w.duties.usesOfPower({ dutyId: power, from: "2026-02-05", to: "2026-02-28", viewer: BOB })).items.map((x) => x.event_id), [U.waiver]);
  /* a power whose source names no portion is used by every portion of its standard */
  const whole = adopted(w.declare({ modality: "power", obligee: null, performance: { act: "act under the charter" },
                            source: { kind: "standard", standard: dutyOf(w.duties.readDuty({ dutyId: power, viewer: BOB })).source?.standard }, time: { basis: "window" } }));
  assert.deepEqual(usesIn(w.duties.usesOfPower({ dutyId: whole.duty_id, viewer: BOB })).items.map((x) => x.event_id), [U.byClerk, U.waiver, U.otherPart]);
});

test("R27 usesOfPower refuses NO_SUCH_DUTY (absent or unseen, alike) and NOT_A_POWER", () => {
  const { w } = powers();
  assert.deepEqual(w.duties.usesOfPower({ dutyId: "DUT-2026-0099", viewer: BOB }), noSuchDuty("DUT-2026-0099"));
  const hidden = adopted(w.declare({ modality: "power", obligee: null, project: w.project("bob"), time: { basis: "window" } })).duty_id;
  assert.deepEqual(w.duties.usesOfPower({ dutyId: hidden, viewer: CAROL }), noSuchDuty(hidden));
  assert.equal(w.duties.usesOfPower({ dutyId: hidden, viewer: BOB }).ok, true);
  const obligation = adopted(w.declare()).duty_id;
  const r = w.duties.usesOfPower({ dutyId: obligation, viewer: BOB });
  row(r, "NOT_A_POWER");
  assert.equal("modality" in r ? r.modality : undefined, "duty");
});

test("R27 linkUse and unlinkUse are a member's acts: refusals in order, a repeat already, an unlink keeping the link shown unlinked; a member's link joins the uses", () => {
  const { w, power, U } = powers();
  const obligation = adopted(w.declare()).duty_id;
  const comm = w.event({ concerns: [E.clerk] });
  /** @param {FieldsIn} [over] */
  const link = (over = {}) => w.duties.linkUse(plus(plus({}, { dutyId: power, eventId: U.unrecorded, reason: "the minutes say it was under s502", by: BOB }), over));
  const count = () => w.sqlRows(`SELECT COUNT(*) AS n FROM duty_use_links`)[0]?.n;
  row(link({ by: MACHINE }), "DUTY_MEMBER_ACT_ONLY");
  row(link({ by: "" }), "DUTY_MEMBER_ACT_ONLY");
  assert.deepEqual(link({ dutyId: "DUT-2026-0099" }), noSuchDuty("DUT-2026-0099"));
  row(link({ dutyId: obligation }), "NOT_A_POWER");
  assert.equal(reasonOf(link({ eventId: evt("nothing") })), "NO_SUCH_EVENT");
  const notUse = link({ eventId: comm });
  assert.equal(reasonOf(notUse), "NO_SUCH_EVENT");
  if (!("why" in notUse) || typeof notUse.why !== "string") assert.fail("a why");
  assert.match(notUse.why, /not one of discretion, waiver, assessment/);
  row(link({ reason: " " }), "DUTY_NO_REASON");
  assert.equal(count(), 0, "refusals write nothing");
  w.at("2026-03-03T12:00:00.000Z");
  const a = link();
  assert.deepEqual(a, { ok: true, duty_id: power, event_id: U.unrecorded, act: "link", by: BOB, at: "2026-03-03T12:00:00Z", reason: "the minutes say it was under s502" });
  assert.equal(alreadyOf(link({ by: CAROL })), true);
  assert.equal(count(), 1);
  const uses = usesIn(w.duties.usesOfPower({ dutyId: power, viewer: BOB }));
  const linked = uses.items.find((x) => x.event_id === U.unrecorded);
  if (!linked?.link) assert.fail("a member's link");
  assert.deepEqual([linked.linked, linked.link.by, linked.decider_is_obligor], [["member"], BOB, false]);
  assert.deepEqual(uses.items.map((x) => x.event_id), [U.byClerk, U.waiver, U.unrecorded], "in events' own order");
  /* a member may also link a use the provision already links: both are said */
  w.duties.linkUse({ dutyId: power, eventId: U.byClerk, reason: "also named in the decision", by: BOB });
  assert.deepEqual(nth(usesIn(w.duties.usesOfPower({ dutyId: power, viewer: BOB })).items, 0).linked, ["provision", "member"]);
  /* unlink: a member's act, kept beside the link */
  row(w.duties.unlinkUse({ dutyId: power, eventId: U.unrecorded, reason: "r", by: MACHINE }), "DUTY_MEMBER_ACT_ONLY");
  w.at("2026-03-04T12:00:00.000Z");
  const u = w.duties.unlinkUse({ dutyId: power, eventId: U.unrecorded, reason: "the minutes were misread", by: CAROL });
  assert.deepEqual([u.ok, "act" in u ? u.act : undefined, "by" in u ? u.by : undefined], [true, "unlink", CAROL]);
  assert.equal(alreadyOf(w.duties.unlinkUse({ dutyId: power, eventId: U.unrecorded, reason: "again", by: BOB })), true);
  assert.ok(!usesIn(w.duties.usesOfPower({ dutyId: power, viewer: BOB })).items.some((x) => x.event_id === U.unrecorded));
  const rows = w.sqlRows(`SELECT act, by_member, reason FROM duty_use_links WHERE event_id=? ORDER BY seq`, U.unrecorded);
  assert.deepEqual(rows.map((x) => [x.act, x.by_member]), [["link", BOB], ["unlink", CAROL]], "the link is kept, shown unlinked");
  row(w.record.storeGate("duties", "duty_use_links", { table: "duty_use_links" }, "update"), "APPEND_ONLY");
  /* a use events withdraws leaves the population (events R45) */
  w.duties.linkUse({ dutyId: power, eventId: U.unrecorded, reason: "relinked", by: BOB });
  assert.equal(w.ev.withdrawUse({ eventId: U.unrecorded, reason: "recorded wrongly", by: BOB }).ok, true);
  assert.ok(!usesIn(w.duties.usesOfPower({ dutyId: power, viewer: BOB })).items.some((x) => x.event_id === U.unrecorded));
});

test("R27 readDuty and powersOf answer each power's count of uses; R18 'used in' connects a power to each use, derived with how it is linked", () => {
  const { w, power, U } = powers();
  w.duties.linkUse({ dutyId: power, eventId: U.unrecorded, reason: "the minutes", by: BOB });
  const expected = usesIn(w.duties.usesOfPower({ dutyId: power, viewer: BOB }));
  const n = expected.items.length + expected.placed_nowhere.length;
  assert.equal(n, 4);
  assert.equal(dutyOf(w.duties.readDuty({ dutyId: power, viewer: BOB })).uses, n);
  assert.equal(dutyOf(w.duties.readDuty({ dutyId: adopted(w.declare()).duty_id, viewer: BOB })).uses, undefined, "an obligation has no uses");
  const p = w.duties.powersOf({ office: E.clerk, at: "2026-03-01", viewer: BOB });
  if (!("powers" in p)) assert.fail("powers");
  assert.equal(p.powers.find((x) => x.duty_id === power)?.uses, n);
  /* R18 */
  const fromPower = kept(w.registry.neighbours({ owner: "duties", node: power, kinds: ["used_in"], at: AT, viewer: BOB, scope: null }));
  assert.deepEqual(fromPower.items.map((i) => i.to).sort(), [U.byClerk, U.waiver, U.unrecorded, U.nowhere].sort());
  for (const i of fromPower.items) {
    assert.equal(i.kind, "used_in");
    assert.equal(i.from, power);
    assert.equal(w.registry.checkConnection(i).ok, true, JSON.stringify(i));
    const n1 = lengthOf(linkedOf(i));
    assert.ok(n1 !== undefined && n1 >= 1);
  }
  const fromEvent = kept(w.registry.neighbours({ owner: "duties", node: U.unrecorded, kinds: ["used_in"], at: AT, viewer: BOB, scope: null }));
  assert.deepEqual(fromEvent.items.map((i) => [i.from, linkedOf(i)]), [[power, ["member"]]]);
  assert.equal(kept(w.registry.neighbours({ owner: "duties", node: U.otherLaw, kinds: ["used_in"], at: AT, viewer: BOB, scope: null })).items.length, 0);
});

test("R19 the uses ops: poweruses, uselink, useunlink, with the control plane's stamps", () => {
  const { w, power, U } = powers();
  /** @param {string} q @param {Given} [body] */
  const ops = (q, body) => {
    const u = new URL(`http://x/?${q}`);
    /** @type {OpsUrl} */
    const url = { searchParams: { get: (name) => u.searchParams.get(name) } };
    return dutiesOps(w.duties, url, body);
  };
  assert.equal(usesIn(ops(`id=${power}&limit=1&viewer=member:bob`).poweruses()).items.length, 1);
  const byStamp = ops("by=member:bob&viewer=member:bob", { dutyId: power, eventId: U.unrecorded, reason: "r", by: "member:mallory" }).uselink();
  assert.equal("by" in byStamp ? byStamp.by : undefined, BOB);
  row(ops(`by=${MACHINE}&viewer=${MACHINE}`, { dutyId: power, eventId: U.unrecorded, reason: "r" }).useunlink(), "DUTY_MEMBER_ACT_ONLY");
  const unlinked = ops("by=member:bob&viewer=member:bob", { dutyId: power, eventId: U.unrecorded, reason: "r" }).useunlink();
  assert.equal("act" in unlinked ? unlinked.act : undefined, "unlink");
});
