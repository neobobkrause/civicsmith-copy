/* duties: occurrences derived on read (R9–R12) and their trigger sources (R16). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, E, BOB, CAROL, MACHINE, evt, ZONE } from "./fixture.mjs";
import { DUTIES_CHECKS, Duties, NEVER_SAID, LEVEL_SEARCHED } from "../../../src/duties/index.mjs";
import { OBSERVATION_LEVELS } from "../../../src/observation-log/index.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
/** @import { AdoptAnswer, Adopted, Occurrence, Derived, FieldsIn, ListenerAnswer, EvidenceArgs, EvidenceItem } from "../../../src/duties/index.mjs" */
/** @import { DateTime } from "../../../src/civil-time/kinds.mjs" */
/** @import { DayValue } from "./fixture.mjs" */
/** A test world. @typedef {ReturnType<typeof world>} World */

/** duties' refusal rows, by code, for a code read as text. */
const CHECKS = new Map(Object.entries(DUTIES_CHECKS));
/** Asserts an answer is the refusal `code`, with its row's check where duties holds the row; each member read as
 *  absent where the answer has none. @param {object} r @param {string} code */
const row = (r, code) => {
  assert.equal("ok" in r ? r.ok : undefined, false, `${code}: ${JSON.stringify(r).slice(0, 300)}`);
  assert.equal("reason" in r ? r.reason : undefined, code);
  const c = CHECKS.get(code);
  if (c) assert.equal("check" in r ? r.check : undefined, c.check);
};
/** @param {string} value @returns {DayValue} */
const day = (value) => ({ value, precision: "day", zone: ZONE });
const AS_OF = "2026-03-09T12:00:00Z";
/** A declaration's answer, asserted an adoption. @param {AdoptAnswer} a @returns {Adopted} */
const adopted = (a) => {
  assert.ok("tracked" in a && a.ok === true, `not adopted: ${JSON.stringify(a).slice(0, 300)}`);
  return a;
};
/** The item at `i`, asserted present. @template T @param {readonly T[]} xs @param {number} [i] @returns {T} */
const nth = (xs, i = 0) => {
  const x = xs[i];
  assert.ok(x !== undefined, `no item ${i}`);
  return x;
};
/** A registration's refusal code, asserted refused. @param {ListenerAnswer} r */
const reasonOf = (r) => {
  assert.ok(r.ok === false, `not refused: ${JSON.stringify(r)}`);
  return r.reason;
};
/** An occurrence's due, asserted determined. @param {Occurrence} o */
const dueOf = (o) => {
  const d = o.due;
  assert.ok("date" in d, `undetermined due: ${JSON.stringify(d).slice(0, 300)}`);
  return d;
};
/** An occurrence's due date, asserted one date. @param {Occurrence} o @returns {DateTime} */
const dueDay = (o) => {
  const d = dueOf(o).date;
  assert.ok(typeof d === "object" && "value" in d, `not one date: ${JSON.stringify(d)}`);
  return d;
};

/* A records-response duty triggered by each request (a `communication` concerning the clerk), over real events: the
   requests, the responses and an event dated only to its month. `X` maps each name to its real event id. */
/** @type {{ req1: string, req2: string, req3: string, resp1: string, resp2: string, band: string }} */
let X = { req1: "", req2: "", req3: "", resp1: "", resp2: "", band: "" };
/** @param {World} w @returns {string} */
function requests(w) {
  /** @param {string} v @returns {DayValue} */
  const day = (v) => ({ value: v, precision: "day", zone: ZONE });
  X = {
    req1: w.event({ value: day("2026-02-02"), concerns: [E.clerk] }),
    req2: w.event({ value: day("2026-02-16"), concerns: [E.clerk] }),
    req3: w.event({ value: day("2026-03-02"), concerns: [E.clerk] }),
    resp1: w.event({ value: day("2026-02-10"), concerns: [E.group] }),
    resp2: w.event({ value: day("2026-02-27"), concerns: [E.group] }),
    band: w.event({ value: { value: "2026-02", precision: "edtf", zone: ZONE }, concerns: [E.group] }),
  };
  const a = adopted(w.declare({ trigger: { kind: "event", event_kind: "communication", entity: E.clerk },
                        exceptions: [{ statement: "a request for exempt records", citation: "s7927" }] }));
  return a.duty_id;
}
/** A duty's occurrences in the window, asserted answered.
 *  @param {World} w @param {string} id @param {string} [asOf] @param {string} [from] @param {string} [to] */
const occ = (w, id, asOf = AS_OF, from = "2026-01-01", to = "2026-03-31") => {
  const r = w.duties.occurrencesOf({ dutyId: id, asOf, from, to, viewer: BOB });
  assert.ok(r.ok === true, `refused: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** The occurrences by their trigger's reference. @param {Derived} o */
const byRef = (o) => {
  /** @type {{ [ref: string]: Occurrence }} */
  const r = {};
  for (const x of o.occurrences) r[String(x.trigger.ref)] = x;
  return r;
};
/** The occurrence triggered by `ref`, asserted present. @param {{ readonly [ref: string]: Occurrence }} r @param {string} ref @returns {Occurrence} */
const occOf = (r, ref) => {
  const o = r[ref];
  assert.ok(o !== undefined, `no occurrence for ${ref}`);
  return o;
};

test("R9 each occurrence: a deterministic key, its trigger dated by the event (never a capture), its due date by civil-time with basis and trace; asOf required", () => {
  const w = world();
  const id = requests(w);
  row(w.duties.occurrencesOf({ dutyId: id, from: "2026-01-01", to: "2026-03-31", viewer: BOB }), "NO_AS_OF");
  row(w.duties.occurrencesOf({ dutyId: id, asOf: "2026-03-09", viewer: BOB }), "NO_AS_OF");
  row(w.duties.occurrencesOf({ dutyId: "", asOf: AS_OF, viewer: BOB }), "NO_DUTY");
  row(w.duties.occurrencesOf({ dutyId: "DUT-2026-0099", asOf: AS_OF, viewer: BOB }), "NO_SUCH_DUTY");
  const o = occ(w, id);
  const r = byRef(o);
  assert.deepEqual(Object.keys(r).sort(), [X.req1, X.req2, X.req3].sort());
  assert.equal(occOf(r, X.req1).key, Duties.occurrenceKey(id, 1, "event", X.req1));
  assert.equal(nth(occ(w, id).occurrences).key, nth(o.occurrences).key, "the same key on every read");
  assert.match(occOf(r, X.req1).key, /^OCC-[0-9a-f]{32}$/);
  assert.deepEqual(occOf(r, X.req1).trigger.date, day("2026-02-02"), "the event's own date");
  assert.deepEqual(dueOf(occOf(r, X.req1)).date, day("2026-02-12"));
  assert.equal(dueOf(occOf(r, X.req1)).basis_kind, "rule");
  assert.equal(dueOf(occOf(r, X.req1)).trace.citation, "Test Code §7922");
  /* the roll: 2026-03-02 + 10 = 03-12 (a Thursday); 02-16 + 10 = 02-26 */
  assert.deepEqual(dueOf(occOf(r, X.req3)).date, day("2026-03-12"));
  /* a recurrence's instances through civil-time's expandRecurrence, each its own key */
  const m = adopted(w.declare({ trigger: { kind: "recurrence", rrule: "FREQ=MONTHLY;BYMONTHDAY=15", dtstart: "2026-01-15" }, time: { basis: "commitment" } }));
  const mo = occ(w, m.duty_id);
  assert.deepEqual(mo.occurrences.map((x) => x.trigger.ref), ["2026-01-15", "2026-02-15", "2026-03-15"]);
  assert.equal(new Set(mo.occurrences.map((x) => x.key)).size, 3);
  /* a revision is a new version: the keys follow it */
  w.duties.revise({ dutyId: m.duty_id, performance: { act: "post the report" }, reason: "reworded", by: BOB });
  assert.notEqual(nth(occ(w, m.duty_id).occurrences).key, nth(mo.occurrences).key);
  /* only the trigger's entity and kind: a communication concerning another entity, or a vote, starts nothing */
  w.event({ value: day("2026-02-05"), concerns: [E.council] });
  w.event({ kind: "vote", value: day("2026-02-06"), concerns: [E.clerk] });
  assert.equal(occ(w, id).occurrences.length, 3);
});

test("R10 the states: met, met_late, discharged, pending, overdue and undetermined, each with why", () => {
  const w = world();
  const id = requests(w);
  const before = byRef(occ(w, id));
  w.duties.matchEvent({ dutyId: id, occurrenceKey: occOf(before, X.req1).key, eventId: X.resp1, reason: "the response", by: BOB });
  w.duties.matchEvent({ dutyId: id, occurrenceKey: occOf(before, X.req2).key, eventId: X.resp2, reason: "the late response", by: BOB });
  w.duties.matchEvent({ dutyId: id, occurrenceKey: occOf(before, X.req3).key, exception: 0, reason: "the records asked are exempt", by: BOB });
  const r = byRef(occ(w, id));
  assert.equal(occOf(r, X.req1).state, "met");
  assert.equal(occOf(r, X.req2).state, "met_late");
  assert.equal(occOf(r, X.req3).state, "discharged");
  /* a trigger with no date (a source item the record places nowhere) leaves its occurrence undetermined */
  w.duties.registerTriggerSource("actions", () => [{ ref: "ACT-2026-0009-undated" }]);
  const nowhere = adopted(w.declare({ trigger: { kind: "source", source: "actions" } }));
  const u = nth(occ(w, nowhere.duty_id).occurrences);
  assert.equal(u.state, "undetermined");
  assert.ok(typeof u.why === "string", "why is a sentence");
  assert.match(u.why, /placed nowhere/);
  for (const o of Object.values(r)) assert.ok(typeof o.why === "string" && o.why.length > 10, String(o.state));
  /* pending and overdue, on the day asked */
  const fresh = world();
  const fid = requests(fresh);
  const early = byRef(occ(fresh, fid, "2026-02-11T12:00:00Z"));
  assert.equal(occOf(early, X.req1).state, "pending");
  const late = byRef(occ(fresh, fid, "2026-02-13T12:00:00Z"));
  assert.equal(occOf(late, X.req1).state, "overdue");
  /* on the due day's local evening the occurrence is still due that day (local day, not UTC) */
  assert.equal(occOf(byRef(occ(fresh, fid, "2026-02-13T02:00:00Z")), X.req1).state, "pending", "22:00 on the 12th in Halifax");
  /* a match whose date straddles the due date at its precision is undetermined */
  fresh.duties.matchEvent({ dutyId: fid, occurrenceKey: occOf(early, X.req1).key, eventId: X.band, reason: "a response dated only February", by: BOB });
  const band = occOf(byRef(occ(fresh, fid)), X.req1);
  assert.equal(band.state, "undetermined");
  assert.ok(typeof band.why === "string", "why is a sentence");
  assert.match(band.why, /not settled/);
});

test("R10 an uncertain due date: a body is overdue only after the latest candidate, possibly overdue between (K1444 (i))", () => {
  const w = world();
  const a = adopted(w.declare({ trigger: { kind: "date", date: "2026-01-31" }, time: { basis: "rule", rule: "monthly_report", applies_to: "claim" } }));
  /** @param {string} asOf */
  const at = (asOf) => nth(occ(w, a.duty_id, asOf).occurrences);
  const o = at("2026-03-01T16:00:00Z");
  const date = dueOf(o).date;
  assert.ok(typeof date === "object" && "candidates" in date, "an uncertain date's candidates");
  assert.deepEqual(date.candidates.map((c) => c.value), ["2026-02-28", "2026-03-01"]);
  assert.equal(o.state, "undetermined");
  assert.ok(typeof o.why === "object", "why is a reason");
  assert.equal(o.why.key, "civil-time.rules.possibly_overdue_day");
  assert.equal(at("2026-02-28T16:00:00Z").state, "pending");
  assert.equal(at("2026-03-02T16:00:00Z").state, "overdue");
});

test("R10 a missed dependency date is a fact about sequence, never a legal deadline; a missing rule leaves the due undetermined", () => {
  const w = world();
  w.event({ kind: "vote", value: day("2026-03-10"), concerns: [E.council] });
  const dep = adopted(w.declare({ obligor: E.council, source: { kind: "dependency", why: "the report must precede the vote" },
                          trigger: { kind: "event", event_kind: "vote", entity: E.council },
                          time: { basis: "dependency", lead: 3, why: "published three days before the vote" } }));
  const o = nth(occ(w, dep.duty_id).occurrences);
  assert.deepEqual(dueOf(o).date, day("2026-03-07"));
  assert.equal(dueOf(o).law_set, false);
  assert.equal(o.state, "overdue");
  assert.ok(typeof o.question === "string", "a question");
  assert.match(o.question, /^A fact about sequence/);
  assert.match(o.question, /not a deadline the law sets/);
  assert.ok(o.derivation, "its derivation");
  assert.equal(o.derivation.law_set, false);
  const nr = adopted(w.declare({ time: { basis: "rule", rule: "no_such_rule" } }));
  const u = nth(occ(w, nr.duty_id).occurrences);
  assert.equal(u.state, "undetermined");
  assert.ok(typeof u.why === "string", "why is a sentence");
  assert.match(u.why, /hold no rule no_such_rule/);
});

test("R11 overdue is answered as a question with its derivation; met with the same derivation; never as a violation", () => {
  const w = world();
  const id = requests(w);
  const keys = byRef(occ(w, id));
  w.duties.matchEvent({ dutyId: id, occurrenceKey: occOf(keys, X.req1).key, eventId: X.resp1, reason: "the response", by: BOB });
  const r = byRef(occ(w, id));
  const over = occOf(r, X.req3);
  assert.equal(occOf(r, X.req2).state, "overdue");
  for (const o of [occOf(r, X.req1), occOf(r, X.req2)]) {
    assert.ok(o.derivation, "its derivation");
    assert.deepEqual(Object.keys(o.derivation).sort(), ["basis_kind", "due_date", "law_set", "level_says", "level_searched", "source_in_force", "trigger_date"]);
    assert.equal(o.derivation.level_searched, LEVEL_SEARCHED);
    assert.ok(LEVEL_SEARCHED in OBSERVATION_LEVELS, "a level of observation-log's vocabulary");
    assert.equal(o.derivation.source_in_force.state, "in_force");
    assert.deepEqual(o.derivation.trigger_date, o.trigger.date);
  }
  const q2 = occOf(r, X.req2).question;
  assert.ok(typeof q2 === "string", "a question");
  assert.match(q2, /^Was "respond to the records request" done by 2026-02-26\?/);
  assert.match(q2, /a question, not a finding/);
  assert.equal(occOf(r, X.req1).question, undefined);
  assert.equal(over.state, "pending");
  const text = JSON.stringify(occ(w, id)).toLowerCase();
  for (const word of NEVER_SAID) assert.ok(!text.includes(word), word);
});

test("R12 matchEvent is a member's act, recorded with who, when and why, and correctable by a later act that keeps the earlier", () => {
  const w = world();
  const id = requests(w);
  const k = occOf(byRef(occ(w, id)), X.req1).key;
  /** @type {FieldsIn} */
  const base = { dutyId: id, occurrenceKey: k, eventId: X.resp1, reason: "the response", by: BOB };
  /** @param {FieldsIn} over */
  const m = (over) => w.duties.matchEvent({ ...base, ...over });
  row(m({ by: MACHINE }), "DUTY_MEMBER_ACT_ONLY");
  row(m({ reason: "" }), "DUTY_NO_REASON");
  row(m({ dutyId: "DUT-2026-0077" }), "NO_SUCH_DUTY");
  row(m({ eventId: evt("nothing") }), "NO_SUCH_EVENT");
  row(m({ occurrenceKey: "OCC-0000" }), "NO_SUCH_OCCURRENCE");
  row(m({ exception: 5, eventId: null }), "NO_SUCH_EVENT");
  assert.equal(nth(w.sqlRows(`SELECT COUNT(*) AS n FROM duty_matches`)).n, 0, "refusals write nothing");
  w.at("2026-03-03T12:00:00.000Z");
  const first = m({ eventId: X.resp2, reason: "the first reading" });
  assert.deepEqual(first, { ok: true, duty_id: id, occurrence_key: k, event_id: X.resp2, exception: null, by: BOB,
                            at: "2026-03-03T12:00:00Z", reason: "the first reading" });
  assert.equal(occOf(byRef(occ(w, id)), X.req1).state, "met_late");
  w.at("2026-03-04T12:00:00.000Z");
  m({ by: CAROL, reason: "the earlier letter is the response" });
  const now = occOf(byRef(occ(w, id)), X.req1);
  assert.equal(now.state, "met");
  const ev0 = nth(now.evidence);
  assert.ok(ev0.kind === "event", "a matched event");
  assert.equal(ev0.by, CAROL);
  assert.equal(ev0.corrects.length, 1, "the earlier act is kept and named");
  assert.equal(nth(w.sqlRows(`SELECT COUNT(*) AS n FROM duty_matches`)).n, 2);
  /* as known on an earlier day, the earlier act governs, and before any act none does */
  assert.equal(occOf(byRef(occ(w, id, "2026-03-03T18:00:00Z")), X.req1).state, "met_late");
  assert.equal(occOf(byRef(occ(w, id, "2026-03-02T18:00:00Z")), X.req1).state, "overdue");
});

test("R12 registerOccurrenceEvidence: once per module; measured evidence read as a match and cited as such", () => {
  const w = world();
  const id = requests(w);
  assert.equal(reasonOf(w.duties.registerOccurrenceEvidence("", () => [])), "LISTENER_MALFORMED");
  /* not a function, as a caller outside the checker could hand it: the parameter's type is set aside on purpose */
  const notAFunction = /** @type {(args: EvidenceArgs) => (EvidenceItem | readonly EvidenceItem[] | null | undefined)} */ (/** @type {unknown} */ ("nope"));
  assert.equal(reasonOf(w.duties.registerOccurrenceEvidence("calculations", notAFunction)), "LISTENER_MALFORMED");
  /** @type {[string, string][]} */
  const seen = [];
  assert.equal(w.duties.registerOccurrenceEvidence("calculations", ({ duty, occurrence }) => {
    seen.push([duty.duty_id, occurrence.key]);
    return occurrence.trigger.ref === X.req2 ? [{ evidence: "CALC-2026-0001", when: "2026-02-20" }] : [];
  }).ok, true);
  assert.equal(reasonOf(w.duties.registerOccurrenceEvidence("calculations", () => [])), "LISTENER_DECLARED");
  w.duties.registerOccurrenceEvidence("workbooks", () => { throw new Error("no workbook"); });
  const r = byRef(occ(w, id));
  assert.equal(occOf(r, X.req2).state, "met");
  assert.deepEqual(nth(occOf(r, X.req2).evidence), { kind: "measured", source: "calculations", evidence: "CALC-2026-0001", when: day("2026-02-20"),
                                                 says: localize("duties.says.measured_evidence_cited", "measured evidence, cited as such") });
  assert.ok(occOf(r, X.req1).evidence.some((e) => "source" in e && e.source === "workbooks" && "error" in e && /no workbook/.test(e.error)));
  assert.equal(occOf(r, X.req1).state, "overdue", "a source that throws is not a match");
  assert.ok(seen.length >= 3);
});

test("R16 registerTriggerSource: once per module; its items trigger occurrences; one that throws is answered beside them", () => {
  const w = world();
  /* no module named, as a caller outside the checker could hand it: the parameter's type is set aside on purpose */
  const noModule = /** @type {string} */ (/** @type {unknown} */ (null));
  assert.equal(reasonOf(w.duties.registerTriggerSource(noModule, () => [])), "LISTENER_MALFORMED");
  assert.equal(w.duties.registerTriggerSource("actions", ({ from, to }) => [{ ref: "ACT-2026-0001-req", date: "2026-02-02", from, to }]).ok, true);
  assert.equal(reasonOf(w.duties.registerTriggerSource("actions", () => [])), "LISTENER_DECLARED");
  w.duties.registerTriggerSource("filings", () => { throw new Error("filings unreadable"); });
  const a = adopted(w.declare({ trigger: { kind: "source", source: "actions" } }));
  const b = adopted(w.declare({ trigger: { kind: "source", source: "filings" } }));
  const c = adopted(w.declare({ trigger: { kind: "source", source: "escalation" } }));
  const oa = occ(w, a.duty_id);
  assert.deepEqual(oa.occurrences.map((o) => [o.trigger.ref, dueDay(o).value, o.state]), [["ACT-2026-0001-req", "2026-02-12", "overdue"]]);
  const ob = occ(w, b.duty_id);
  assert.deepEqual(ob.occurrences, []);
  assert.deepEqual(ob.source_errors, [{ source: "filings", error: "filings unreadable" }]);
  assert.deepEqual(occ(w, c.duty_id).source_errors, [{ source: "escalation", error: localize("duties.index.trigger_source_unregistered", "no module has registered this trigger source") }]);
});
