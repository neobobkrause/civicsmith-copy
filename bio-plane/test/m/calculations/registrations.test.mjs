/* calculations: the registrations it fills (R19, R20) and the machine's patterns (R22, R23). */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, world, V, MACHINE, R } from "./fixture.mjs";
import { progressionsOf } from "../../../src/progressions/index.mjs";
import { PATTERNS, GATE_MAX_RATE } from "../../../src/calculations/index.mjs";
/** @import { OccurrenceEvidence, PatternResult, PatternResultsAnswer } from "../../../src/calculations/index.mjs" */
/** @import { Denominator } from "../../../src/calculations/patterns.mjs" */
/** @import { Duties, OccurrencesAnswer } from "../../../src/duties/index.mjs" */
/** @import { DutyArgs, DutyMade, EventMade, ProgressionsStandIn } from "./fixture.mjs" */
/** A provider's answer, or a value past its stated kind, read as it is: its kind left unstated until the provider takes what this file
 *  reads (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;
/** The part of a world `lateness` reads. @typedef {{ entity(label: string, kind?: string): string, duties: Duties, progressions: ProgressionsStandIn,
 *    event(kind: string, value: string, opts?: { concerns?: string[], dkind?: string }): EventMade, within(inner: EventMade, outer: EventMade): unknown,
 *    project(title: string, owner: string): string, duty(args?: DutyArgs): DutyMade, transition(d: DutyMade, state: string, asOf: string): unknown }} LatenessWorld */
/** A list's member at `i`, there. @template T @param {readonly T[]} list @param {number} i @returns {T} */
const nth = (list, i) => { const v = list.at(i); assert.ok(v !== undefined); return v; };
/** A value there, not null. @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => { assert.ok(v != null); return v; };
/** An occurrence list duties answers, not refused. @param o */
const occurrencesOf = (o) => { if (!o.ok) assert.fail("duties answers the occurrences"); return o.occurrences; };
/** An evidence answered whole, not withheld. @param {OccurrenceEvidence} e */
const whole = (e) => { if ("withheld" in e) assert.fail("answered whole"); return e; };
/** The patterns `patternResults` answers, not refused. @param {PatternResultsAnswer} r */
const patternsOf = (r) => { if (r.ok === false) assert.fail("the patterns are answered"); return r.patterns; };
/** The first pattern `patternResults` answers. @param {PatternResultsAnswer} r */
const firstPattern = (r) => nth(patternsOf(r), 0);

/** An answer's refusal code, or "ok". @param {{ readonly ok?: unknown, readonly reason?: unknown } | null | undefined} r @returns {unknown} */
const code = (r) => (r && r.ok === false ? r.reason : "ok");
const PERIOD = { from: "2025-07-01", to: "2026-06-30" };

test("R19 at start it registers with duties.registerOccurrenceEvidence; asked {duty, occurrence}, an accepted calculation naming that occurrence in evidences is answered as its evidence with its results and grade facts; a stale or withheld one is answered as such", async () => {
  const w = seeded();
  const office = w.entity("Town Clerk", "office");
  const d = w.duty({ obligor: office });
  const occ = () => nth(occurrencesOf(w.duties.occurrencesOf({ dutyId: d.dutyId, asOf: "2026-06-01T00:00:00Z", viewer: V("bob") })), 0);
  const measured = () => occ().evidence.filter((e) => e.kind === "measured" && e.source === "calculations");
  const t = await w.table("days\n3\n", [{ name: "days", type: "integer" }]);
  const sumDays = R([{ op: "sum", from: "t", field: "days", as: "s" }], "s");
  const c = await w.c.create({ question: "Days to post the minutes?", terms: { met_on: "2026-01-08" }, period: PERIOD, kind: "span",
    inputs: [{ name: "t", table: t.sha }], recipe: sumDays, evidences: [{ duty: d.dutyId, occurrence: d.key }], by: V("bob") });
  assert.deepEqual(measured(), [], "not yet accepted: no evidence");
  assert.equal(occ().state, "overdue");
  if (c.ok === false) assert.fail("answered, not refused");
  await w.c.accept({ calcId: c.calc_id, by: V("carol") });
  const got = measured();
  assert.equal(got.length, 1, "registered at start, and asked by duties' own read");
  assert.equal(nth(got, 0).evidence.calc_id, c.calc_id);
  assert.equal(nth(got, 0).evidence.results.output.value, "3");
  assert.equal(nth(got, 0).evidence.grade.grade, "B");
  assert.equal(nth(got, 0).evidence.state, "current");
  assert.equal(occ().state, "met", "duties reads the measured evidence as the match (its R10)");
  const other = w.duty({ obligor: office, trigger: "2026-02-02", due: "2026-02-09" });
  assert.deepEqual(nth(occurrencesOf(w.duties.occurrencesOf({ dutyId: other.dutyId, asOf: "2026-06-01T00:00:00Z", viewer: V("bob") })), 0).evidence.filter((e) => "source" in e && e.source === "calculations"), [], "another occurrence");
  /* stale */
  const f = w.fact({ amount: "3" });
  const m = await w.c.create({ question: "Q", period: PERIOD, kind: "total", inputs: [{ name: "t", money: [f] }], recipe: R([{ op: "sum", from: "t", field: "amount", as: "s" }], "s"),
    evidences: [{ duty: other.dutyId, occurrence: other.key }], by: V("bob") });
  if (m.ok === false) assert.fail("answered, not refused");
  await w.c.accept({ calcId: m.calc_id, by: V("carol") });
  w.fact({ adjusts: f, amount: "1", sign: "-" });
  assert.equal(whole(nth(w.c.occurrenceEvidence({ duty: other.dutyId, occurrence: other.key }), 0)).state, "stale");
  /* withheld from a viewer who may not see an input */
  const P = w.project("Closed", "alice");
  const hidden = await w.table("days\n4\n", [{ name: "days", type: "integer" }], { by: V("alice") }, { project: P });
  const h = await w.c.create({ question: "Q", period: PERIOD, kind: "span", inputs: [{ name: "t", table: hidden.sha }], recipe: sumDays, evidences: [{ duty: d.dutyId, occurrence: d.key }], by: V("alice") });
  if (h.ok === false) assert.fail("answered, not refused");
  await w.c.accept({ calcId: h.calc_id, by: V("alice") });
  /* R19 states no order: the answers are matched by what they are, never by place */
  const seen = w.c.occurrenceEvidence({ duty: d.dutyId, occurrence: d.key, viewer: V("carol") });
  assert.equal(seen.length, 2);
  assert.deepEqual(seen.filter((x) => !x.withheld).map((x) => x.calc_id), [c.calc_id], "carol sees the one resting on what she may see");
  const withheld = seen.filter((x) => x.withheld);
  assert.equal(withheld.length, 1, "and the other is answered withheld");
  assert.equal("results" in nth(withheld, 0), false, "withheld whole");
  assert.equal("calc_id" in nth(withheld, 0), false, "not even named");
  assert.deepEqual(w.c.occurrenceEvidence({ duty: d.dutyId, occurrence: d.key, viewer: V("alice") }).map((x) => x.calc_id).sort(), [c.calc_id, h.calc_id].sort(),
    "alice sees both");
});

test("R20 at start it registers with people.registerRosterSource: for an organisation and a date it answers the rows of tables with roster roles valid at that date, by person key, with the table's sha, and reads no row into a line", async () => {
  const w = seeded();
  /* asked through people's own read (its R18), which calls each registered roster source synchronously */
  /** @param {{ organisation: string, at: string, viewer?: string }} args */
  const source = ({ organisation, at, viewer = V("carol") }) => {
    const st = w.people.staffingAt({ organisation, at, viewer });
    assert.equal(st.ok, true, JSON.stringify(st).slice(0, 300));
    const mine = st.rosters.filter((x) => x.source === "calculations");
    assert.equal(mine.length, 1);
    assert.equal(mine[0].level, "held as a table, read by calculations");
    return mine[0].answer;
  };
  const fields = [{ name: "person", type: "string" }, { name: "org", type: "string" }, { name: "post", type: "string" }];
  const pw = w.entity("Public Works", "body"), lib = w.entity("Library", "body");
  const cw = await w.table(`code,entity\nPW,${pw}\nLIB,${lib}\n`, [{ name: "code", type: "string" }, { name: "entity", type: "string" }],
    { roles: { code: { role: "crosswalk_from" }, entity: { role: "crosswalk_to" } } });
  const roles = { person: { role: "roster_person", space: "person" }, org: { role: "roster_organisation", crosswalk: { table: cw.sha, from: "code", to: "entity" } }, post: { role: "roster_post" } };
  const a = await w.table("person,org,post\nP001,PW,Director\nP002,LIB,Librarian\nP003,PW,Engineer\nP004,??,Clerk\n", fields, { roles, vintage: { key: "roster", valid: { from: "2025-01-01", to: "2025-12-31" } } });
  const b = await w.table("person,org,post\nP009,PW,Director\n", fields, { roles, vintage: { key: "roster", valid: { from: "2026-01-01", to: "2026-12-31" } } });
  const c = await w.table("person,org,post\nP010,PW,Intern\n", fields, { roles });
  const lines = w.count("calc_tables");
  const r = source({ organisation: pw, at: "2025-06-01" });
  assert.deepEqual(r.rows.map((x) => [x.person_key, x.post, x.table]), [["P001", "Director", a.sha], ["P003", "Engineer", a.sha]]);
  assert.deepEqual(r.tables, [a.sha], "the table valid at that date, by its sha; the later vintage is not read");
  assert.ok(r.not_read.some((x) => x.table === c.sha && /no vintage/.test(x.why)), "a table stating no vintage is not read, and says why");
  assert.ok(r.not_read.some((x) => x.table === a.sha && x.row === 3), "an organisation value that resolves to none is stated");
  assert.equal(source({ organisation: pw, at: "2026-03-01" }).rows[0].table, b.sha);
  assert.equal(w.count("calc_tables"), lines, "no row is read into a line, nor anything written");
  assert.match(r.says, /never copied into lines/);
});

/* The duty fixture the lateness patterns read: three occurrences of the clerk's duty, one met late by 5 days. */
/** @param {LatenessWorld} w */
function lateness(w) {
  const office = w.entity("Town Clerk", "office"), proceeding = w.entity("The harbour bond", "proceeding");
  const meeting = w.event("meeting", "2026-01-15T18:00", { concerns: [office] });
  const posting = w.event("publication", "2026-01-13T09:00", { concerns: [office], dkind: "published" });
  w.within(posting, meeting);
  const P = w.project("Clerk's ledger", "alice");
  const late = w.duty({ obligor: office, arising_in: proceeding, trigger: "2026-01-05", due: "2026-01-10" });
  const onTime = w.duty({ obligor: office, arising_in: proceeding, trigger: "2026-02-01", due: "2026-02-10" });
  const hidden = w.duty({ obligor: office, trigger: "2026-03-01", due: "2026-03-10", project: P });
  const open = w.duty({ obligor: office, trigger: "2026-03-02", due: "2026-03-11" });
  const m = w.duties.matchEvent({ dutyId: late.dutyId, occurrenceKey: late.key, eventId: meeting.eventId, reason: "posted at the meeting", by: V("alice") });
  if (!m.ok) throw new Error(JSON.stringify(m));
  w.transition(late, "met_late", "2026-01-20T00:00:00Z");
  w.transition(onTime, "met", "2026-02-20T00:00:00Z");
  w.transition(hidden, "met", "2026-03-20T00:00:00Z");
  w.transition(open, "overdue", "2026-03-20T00:00:00Z");
  w.progressions.feed.instances = [
    { progression_key: "contracting", entity_id: "ENT-2026-0300", findings: [{ kind: "out_of_order", stage_key: "payment", after_stage: "award", placements: [{ bundle_id: null }] }] },
    { progression_key: "contracting", entity_id: "ENT-2026-0301", findings: [{ kind: "missing_predecessor", stage_key: "award" }] },
  ];
  return { office, proceeding, meeting, posting, late, onTime, hidden, open };
}

test("R22 the shipped, data-defined patterns (sequence anomalies, lateness per occurrence and per meeting's posting, and patterns about an office and across proceedings) each carry a denominator and cited derivation; runPatterns evaluates them within the budget into their own result table, never onto a person or entity row, and answers {evaluated, remaining}", async () => {
  const w = seeded();
  const L = lateness(w);
  assert.deepEqual(PATTERNS.map((p) => p.pattern), ["flow_out_of_order", "duty_lateness", "posting_lateness", "office_lateness", "proceeding_lateness"]);
  for (const p of PATTERNS) assert.ok(p.denominator && p.method && p.label && Number.isInteger(p.version), p.pattern);
  /* a budget that runs out: one pattern per call when the clock moves past it */
  let calls = 0;
  const before = w.snapshot();
  const first = await w.c.runPatterns({ budgetMs: 1 });
  calls++;
  assert.equal(first.ok, true);
  assert.ok(first.evaluated >= 1);
  let last = first;
  while (last.remaining) { w.clock.ms += 10; last = await w.c.runPatterns({ budgetMs: 1 }); calls++; assert.ok(calls < 20); }
  assert.equal(last.remaining, false);
  const after = w.snapshot();
  for (const k of Object.keys(after)) if (!k.startsWith("calc_pattern")) assert.deepEqual(after[k], before[k], `${k}: no person, entity or other row written`);
  const res = w.rows(`SELECT * FROM calc_pattern_results ORDER BY pattern, result_key`);
  /** A pattern's stored results, each value decoded (the module's own rows). @param {string} p */
  const of = (p) => res.filter((r) => r.pattern === p).map((r) => ({ subject: r.subject, value: JSON.parse(String(r.value_json)),
    d: /** @type {Denominator} the module's own stored denominator */ (JSON.parse(String(r.denominator_json))), der: JSON.parse(String(r.derivation_json)), rests: JSON.parse(String(r.rests_on_json)) }));
  const flow = of("flow_out_of_order");
  assert.equal(flow.length, 1);
  assert.equal(nth(flow, 0).subject, "ENT-2026-0300");
  assert.equal(nth(flow, 0).d.n, 2, "the denominator: the instances read");
  assert.equal(nth(flow, 0).d.share_out_of_order.denominator.value, "2");
  const late = of("duty_lateness");
  assert.equal(late.length, 1);
  assert.deepEqual(nth(late, 0).value.days_late, { value: "5", sign: "+", precision: "exact", unit: "days" }, "days late, through calc-grammar's span");
  assert.equal(nth(late, 0).d.n, 3, "over the occurrences recorded met or met late");
  assert.deepEqual(nth(late, 0).rests, [L.late.dutyId, L.meeting.eventId], "its cited derivation");
  const posting = of("posting_lateness");
  assert.equal(posting.length, 1);
  assert.equal(nth(posting, 0).value.hours_before.value, "57");
  const office = of("office_lateness");
  assert.deepEqual(office.map((o) => [o.subject, o.value.share_met_late.numerator.value, o.value.share_met_late.denominator.value]), [[L.office, "1", "3"]]);
  const proc = of("proceeding_lateness");
  assert.deepEqual(proc.map((o) => [o.subject, o.value.share_met_late.numerator.value, o.value.share_met_late.denominator.value]), [[L.proceeding, "1", "2"]]);
  /* the flow pattern over the real progressions (merged): its feed's shape read as is; none threaded, none counted */
  const real = world({ construct: false });
  const prog = progressionsOf(real.host, unstated({ record: real.record, entities: real.entities, events: real.events, standards: real.standards }));
  if (typeof prog.migrate === "function") prog.migrate();
  real.c = real.build({ progressions: prog });
  await real.c.runPatterns({ budgetMs: 100000 });
  const run = real.rows(`SELECT denominator_json FROM calc_pattern_runs WHERE pattern='flow_out_of_order'`).map((r) => /** @type {Denominator} the module's own stored denominator */ (JSON.parse(String(r.denominator_json))));
  assert.deepEqual(run.map((d) => d.n), [0], "the real feed, with no instance threaded: a denominator of none, no result");
  /* every run is recorded with its denominator */
  assert.equal(new Set(w.rows(`SELECT pattern FROM calc_pattern_runs`).map((r) => r.pattern)).size, 5);
});

test("R23 a pattern's results are answered only once its gate is recorded at a false-alarm rate of at most 20% by an administrator; until then {gated: true, reason}; each result is the machine's, layer hypothesis, Noticed, switchable off per project; onPatternResult tells notice-producers once per new result; a result resting on a row the viewer may not see is withheld whole and not counted", async () => {
  const w = seeded();
  lateness(w);
  /** @type {PatternResult[]} */
  const told = [];
  assert.equal(code(w.c.onPatternResult("", () => {})), "LISTENER_MALFORMED");
  assert.equal(w.c.onPatternResult("notice-producers", (r) => told.push(r)).ok, true);
  assert.equal(code(w.c.onPatternResult("notice-producers", () => {})), "LISTENER_DECLARED");
  await w.c.runPatterns({ budgetMs: 100000 });
  const gated = await w.c.patternResults({ pattern: "office_lateness", viewer: V("alice") });
  assert.equal(firstPattern(gated).gated, true);
  assert.match(present(firstPattern(gated).reason), /not been measured/);
  assert.equal("results" in firstPattern(gated), false);
  assert.equal(told.length, 0, "nothing is told before the gate opens");
  /* the gate: an administrator's act, with its refusals */
  assert.equal(code(await w.c.recordPatternGate({ pattern: "office_lateness", goldSet: "desk-2026", falseAlarmRate: 0.1, by: V("bob") })), "NOT_AN_ADMIN");
  assert.equal(code(await w.c.recordPatternGate({ pattern: "office_lateness", goldSet: "desk-2026", falseAlarmRate: 0.1, by: MACHINE })), "NOT_AN_ADMIN");
  assert.equal(code(await w.c.recordPatternGate({ pattern: "verdicts", goldSet: "g", falseAlarmRate: 0.1, by: V("alice") })), "NO_SUCH_PATTERN");
  assert.equal(code(await w.c.recordPatternGate({ pattern: "office_lateness", goldSet: " ", falseAlarmRate: 0.1, by: V("alice") })), "NO_GOLD_SET");
  for (const rate of [-0.1, 1.5, "x", null]) assert.equal(code(await w.c.recordPatternGate({ pattern: "office_lateness", goldSet: "g", falseAlarmRate: rate, by: V("alice") })), "BAD_RATE", String(rate));
  const high = await w.c.recordPatternGate({ pattern: "office_lateness", goldSet: "desk-2026", falseAlarmRate: 0.25, by: V("alice") });
  if (high.ok === false) assert.fail("answered, not refused");
  assert.equal(high.open, false, "above 20%: still gated");
  assert.equal(firstPattern(await w.c.patternResults({ pattern: "office_lateness", viewer: V("alice") })).gated, true);
  assert.equal(GATE_MAX_RATE, 0.2);
  const open = await w.c.recordPatternGate({ pattern: "office_lateness", goldSet: "desk-2026", falseAlarmRate: 0.2, by: V("alice") });
  if (open.ok === false) assert.fail("answered, not refused");
  assert.equal(open.open, true, "at 20%: shown");
  assert.equal(told.length, 1, "told once of the new result");
  assert.equal(nth(told, 0).layer, "hypothesis");
  await w.c.runPatterns({ budgetMs: 100000 });
  assert.equal(told.length, 1, "a result already told is not told again");
  const shown = firstPattern(await w.c.patternResults({ pattern: "office_lateness", viewer: V("alice") }));
  assert.equal(shown.gated, false);
  assert.equal(shown.count, 1);
  const r = nth(present(shown.results), 0);
  assert.deepEqual({ layer: r.layer, label: r.label, by: r.by }, { layer: "hypothesis", label: "Noticed", by: "the machine" });
  assert.ok(r.denominator && r.derivation);
  /* a result resting on a duty carol may not see is withheld whole and not counted */
  const forCarol = firstPattern(await w.c.patternResults({ pattern: "office_lateness", viewer: V("carol") }));
  assert.equal(forCarol.count, 0);
  assert.deepEqual(forCarol.results, []);
  /* switched off per project by a member of it */
  const P = w.project("Clerk watch", "bob");
  assert.equal(code(w.c.switchPattern({ pattern: "office_lateness", project: P, on: false, by: V("carol") })), "NO_SUCH_PROJECT", "a project carol cannot see");
  assert.equal(code(w.c.switchPattern({ pattern: "office_lateness", project: P, on: false, by: MACHINE })), "MEMBER_ACT_ONLY");
  assert.equal(code(w.c.switchPattern({ pattern: "office_lateness", project: P, on: "no", by: V("bob") })), "BAD_SWITCH");
  assert.equal(w.c.switchPattern({ pattern: "office_lateness", project: P, on: false, by: V("bob") }).ok, true);
  assert.equal(firstPattern(await w.c.patternResults({ pattern: "office_lateness", project: P, viewer: V("alice") })).switched_off, true);
  assert.equal(firstPattern(await w.c.patternResults({ pattern: "office_lateness", viewer: V("alice") })).count, 1, "on elsewhere");
  w.c.switchPattern({ pattern: "office_lateness", project: P, on: true, by: V("bob") });
  assert.equal(firstPattern(await w.c.patternResults({ pattern: "office_lateness", project: P, viewer: V("alice") })).count, 1);
  /* the other patterns stay gated */
  const all = patternsOf(await w.c.patternResults({ viewer: V("alice") }));
  assert.deepEqual(all.filter((p) => p.gated).map((p) => p.pattern), ["flow_out_of_order", "duty_lateness", "posting_lateness", "proceeding_lateness"]);
});
