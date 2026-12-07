/* duties: the acts that hold a duty (R1–R6) and the reads of it (R7, R8). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, E, BOB, CAROL, MACHINE, SHA, mny, ent, fictionalView } from "./fixture.mjs";
import { DUTIES_CHECKS, MODALITIES, LIST_MAX } from "../../../src/duties/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { FieldsIn, FieldsOut, AdoptAnswer, Adopted, ProposeAnswer, Proposed, ReadDutyAnswer, DutyView, OccurrencesAnswer, Occurrence, DutiesOfAnswer, TransitionsRecorded, InForce, Given } from "../../../src/duties/index.mjs" */
/** @import { DutiesRefusal, CheckRow } from "../../../src/duties/checks.mjs" */

/** What an answer says at `ok`, where it says it. @param {object} r @returns {unknown} */
const okOf = (r) => ("ok" in r ? r.ok : undefined);
/** What an answer says at `reason`, where it says it. @param {object} r @returns {unknown} */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** The row a refusal's code has, where it has one. @param {string} code @returns {CheckRow | undefined} */
const checkRow = (code) => Object.entries(DUTIES_CHECKS).find(([k]) => k === code)?.[1];
/** An answer refused with `code` and its row. @param {object} r @param {string} code @param {string} [why] for people: what the refusal shows */
const row = (r, code, why) => {
  assert.equal(okOf(r), false, `${code}: ${JSON.stringify(r).slice(0, 300)}`);
  assert.equal(reasonOf(r), code);
  assert.equal("code" in r ? r.code : undefined, code);
  const c = checkRow(code);
  if (c) {
    assert.equal("check" in r ? r.check : undefined, c.check);
    assert.equal("translation" in r ? r.translation : undefined, c.translation);
  }
};
/** @param {{ sqlRows(q: string, ...a: (string | number | null)[]): { readonly [column: string]: string | number | bigint | null }[] }} w */
const count = (w) => {
  const [a] = w.sqlRows(`SELECT COUNT(*) AS n FROM duties`), [b] = w.sqlRows(`SELECT COUNT(*) AS n FROM duty_proposals`);
  if (typeof a?.n !== "number" || typeof b?.n !== "number") assert.fail("two counts");
  return a.n + b.n;
};
/** The duty an act adopted, or the test fails. @param {AdoptAnswer} r @returns {Adopted} */
const adopted = (r) => { if (!("tracked" in r) || r.ok !== true) assert.fail(`adopted: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** The proposal stored, or the test fails. @param {ProposeAnswer} r @returns {Proposed} */
const proposed = (r) => { if (!("label" in r)) assert.fail(`proposed: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** The duty read, or the test fails. @param {ReadDutyAnswer} r @returns {DutyView} */
const dutyOf = (r) => { if (!("duty" in r)) assert.fail(`a duty: ${JSON.stringify(r).slice(0, 300)}`); return r.duty; };
/** A duty's occurrences read, or the test fails. @param {OccurrencesAnswer} r */
const occs = (r) => { if (!("occurrences" in r)) assert.fail(`occurrences: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** A list of duties, or the test fails. @param {DutiesOfAnswer} r */
const listed = (r) => { if (!("count" in r)) assert.fail(`a list: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** The scheduler's pass recorded, or the test fails. @param {DutiesRefusal | TransitionsRecorded} r @returns {TransitionsRecorded} */
const recorded = (r) => { if (!("duties_read" in r)) assert.fail(`a pass: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** A record a value is, its members copied, or the test fails. @param {Given} v @returns {FieldsOut} */
const recordIn = (v) => {
  if (typeof v !== "object" || v === null) assert.fail("a record");
  /** @type {FieldsOut} */
  const out = {};
  for (const [k, x] of Object.entries(v)) out[k] = x;
  return out;
};
/** `fields` with `words` laid on top, as a spread lays them. @param {FieldsOut} fields @param {FieldsIn} words @returns {FieldsOut} */
const plus = (fields, words) => { for (const [k, v] of Object.entries(words)) fields[k] = v; return fields; };
/** An occurrence's due date's value, where it has one. @param {Occurrence} o */
const dueValue = (o) => ("date" in o.due && typeof o.due.date === "object" && "value" in o.due.date ? o.due.date.value : undefined);
/** A why that is a sentence, or the test fails. @param {InForce} f @returns {string} */
const whyOf = (f) => { if (typeof f.why !== "string") assert.fail(`a why: ${JSON.stringify(f)}`); return f.why; };

test("R1 refusals for a duty's fields, in order, each writing nothing, with a passing control for each", () => {
  const w = world();
  /** @param {FieldsIn} over */
  const d = (over) => w.duties.declare(plus(w.fields(over), { clause: "the clause", by: BOB }));
  /* modality first, even over a missing obligor */
  row(d({ modality: "advice", obligor: null }), "UNKNOWN_MODALITY");
  for (const m of MODALITIES) assert.equal(okOf(d({ modality: m })), true, m);
  /* obligor */
  row(d({ obligor: null, source: { kind: "nowhere" } }), "NO_OBLIGOR");
  row(d({ obligor: ent(99) }), "NO_SUCH_ENTITY");
  const noEnt = d({ obligor: ent(99) });
  assert.equal("entity_id" in noEnt ? noEnt.entity_id : undefined, ent(99));
  row(d({ obligee: ent(98) }), "NO_SUCH_ENTITY");
  row(d({ enforcer: ent(97) }), "NO_SUCH_ENTITY");
  /* a person owes only where a held law or court order binds them by name or role */
  row(d({ obligor: E.filer, source: { kind: "practice", statement: "they usually file" } }), "PERSON_OBLIGOR_NEEDS_LAW");
  row(d({ obligor: E.filer }), "PERSON_OBLIGOR_NEEDS_LAW", "a law cited but naming no name or role it binds");
  assert.equal(okOf(d({ obligor: E.filer, source: plus(recordIn(w.fields().source), { binds: "every filer of a statement of interests" }) })), true);
  /* an organisation outside government needs a line to a public body, then an enforcer */
  row(d({ obligor: E.private }), "NOT_ACTING_FOR_PUBLIC");
  row(d({ obligor: E.undet }), "NOT_ACTING_FOR_PUBLIC", "a sector never guessed: undetermined is not government");
  row(d({ obligor: E.parcel }), "NOT_ACTING_FOR_PUBLIC");
  w.line({ kind: "contracts_with", from: E.council, to: E.contractor });
  row(d({ obligor: E.contractor }), "NO_ENFORCER");
  assert.equal(okOf(d({ obligor: E.contractor, enforcer: E.auditor })), true);
  assert.equal(okOf(d({ obligor: E.council })), true, "a government body needs no line");
  /* a withdrawn line does not count */
  w.line({ kind: "acts_for", from: E.private, to: E.council, withdrawn: true });
  row(d({ obligor: E.private, enforcer: E.auditor }), "NOT_ACTING_FOR_PUBLIC");
  /* the source */
  row(d({ source: { kind: "rumour" } }), "UNKNOWN_SOURCE_KIND");
  const law = recordIn(w.fields().source).standard;
  row(d({ source: { kind: "standard", standard: "STD-2026-0099-none" } }), "NO_SUCH_STANDARD");
  row(d({ source: { kind: "standard", standard: law, portion: "s9999" } }), "NO_PORTION");
  assert.equal(okOf(d({ source: { kind: "standard", standard: law, portion: "s7922/a" } })), true);
  const later = w.standard({ period: { from: "2027-01-01", to: "2099-12-31" } });   /* the same section's later version */
  const other = w.standard({ cite: "Test Code § 1", portion: "s1" });
  row(d({ source: { kind: "standard", standard: law, version: other } }), "VERSION_NOT_HELD");
  row(d({ source: { kind: "standard", standard: law, version: "STD-2026-0099-none" } }), "VERSION_NOT_HELD");
  assert.equal(okOf(d({ source: { kind: "standard", standard: law, version: later } })), true);
  row(d({ source: { kind: "court", standard: law } }), "UNKNOWN_SOURCE_KIND", "a court source names a court standard");
  const decree = w.standard({ kind: "court", cite: "Decree ¶ 4", portion: null });
  assert.equal(okOf(d({ source: { kind: "court", standard: decree } })), true);
  assert.equal(okOf(d({ source: { kind: "practice", statement: "posted within a week, measured" } })), true);
  assert.equal(okOf(d({ source: { kind: "dependency", why: "the budget must precede its year" } })), true);
  /* the trigger */
  row(d({ trigger: { kind: "whim" } }), "UNKNOWN_TRIGGER");
  row(d({ trigger: { kind: "date", date: "2026-02-31" } }), "UNKNOWN_TRIGGER");
  row(d({ trigger: { kind: "event", event_kind: "communication", entity: ent(96) } }), "NO_SUCH_ENTITY");
  row(d({ trigger: { kind: "recurrence", rrule: "FREQ=DAILY", dtstart: "2026-01-05" } }), "BAD_RECURRENCE");
  row(d({ trigger: { kind: "recurrence", rrule: "FREQ=MONTHLY;BYHOUR=9", dtstart: "2026-01-05" } }), "BAD_RECURRENCE");
  assert.equal(okOf(d({ trigger: { kind: "recurrence", rrule: "FREQ=MONTHLY;BYMONTHDAY=15", dtstart: "2026-01-15" } })), true);
  /* the basis kind */
  row(d({ time: { basis: "hunch" } }), "UNKNOWN_BASIS_KIND");
  for (const time of [{ basis: "commitment", date: "2026-04-01" }, { basis: "window" }, { basis: "dependency", lead: 3, why: "before the vote" }])
    assert.equal(okOf(d({ time })), true, time.basis);
  /* amounts: never held; a pay duty cites money facts */
  row(d({ performance: { act: "pay the grant", amount: "5000.00" } }), "HOLDS_AMOUNT");
  row(d({ performance: { act: "pay", terms: [{ total: "1" }] } }), "HOLDS_AMOUNT");
  const nope = d({ performance: { act: "pay the grant", money_facts: [mny("nope")] } });
  assert.deepEqual([reasonOf(nope), "check" in nope ? nope.check : undefined], ["NO_SUCH_FACT", undefined], "money's one answer (K1569)");
  assert.equal("fact_id" in nope ? nope.fact_id : undefined, mny("nope"));
  const grant = w.fact({ amount: "5000.00" });
  assert.equal(okOf(d({ performance: { act: "pay the grant", money_facts: [grant] } })), true);
  /* the reported status, from the profile's response vocabulary only */
  const c1 = w.passage().contentId;
  row(d({ reported_status: [{ status: "done", extent: c1 }] }), "UNKNOWN_REPORTED_STATUS");
  assert.equal(okOf(d({ reported_status: [{ status: "implemented", extent: c1 }] })), true);
  const bare = world({ view: fictionalView({ vocabulary: {} }) });
  const bc = bare.passage().contentId;
  const none = bare.duties.declare(plus(bare.fields({ reported_status: [{ status: "implemented", extent: bc }] }), { clause: "c", by: BOB }));
  row(none, "UNKNOWN_REPORTED_STATUS");
  if (!("detail" in none)) assert.fail("a detail");
  assert.match(none.detail, /hold no response vocabulary/);
  /* nothing refused was written: count the accepted ones */
  assert.equal(w.sqlRows(`SELECT COUNT(*) AS n FROM duties`)[0]?.n, 17);
});

test("R2 a proposed duty is stored apart and labelled, never tracked until a member adopts it in one act naming the clause", () => {
  const w = world();
  const p = proposed(w.duties.propose(plus(w.fields(), { by: MACHINE, why: "a stated reason" })));
  assert.equal(p.ok, true);
  assert.deepEqual(p.label, { by: MACHINE, machine_work: true, state: "machine_proposed" });
  assert.equal(p.tracked, false);
  assert.equal(w.sqlRows(`SELECT COUNT(*) AS n FROM duties`)[0]?.n, 0, "a proposal is not a duty");
  assert.equal(listed(w.duties.dutiesOf({ entity: E.clerk, viewer: BOB })).count, 0);
  assert.equal(recorded(w.duties.recordTransitions({ asOf: "2026-03-02T12:00:00Z" })).duties_read, 0, "never tracked");
  /* a proposal is checked as R1 says */
  row(w.duties.propose(plus(w.fields({ modality: "maybe" }), { by: MACHINE })), "UNKNOWN_MODALITY");
  /* the machine never adopts or declares */
  row(w.duties.adopt({ proposalId: p.proposal_id, clause: "s1", by: MACHINE }), "DUTY_MEMBER_ACT_ONLY");
  row(w.duties.adopt({ proposalId: p.proposal_id, clause: "s1", by: "" }), "DUTY_MEMBER_ACT_ONLY");
  row(w.duties.declare(plus(w.fields(), { clause: "s1", by: MACHINE })), "DUTY_MEMBER_ACT_ONLY");
  row(w.duties.adopt({ proposalId: p.proposal_id, clause: "  ", by: BOB }), "NO_CLAUSE");
  row(w.duties.adopt({ proposalId: 999, clause: "s1", by: BOB }), "DUTY_NO_SUCH_PROPOSAL");
  const a = adopted(w.duties.adopt({ proposalId: p.proposal_id, clause: "s7922(a)", by: BOB }));
  assert.equal(a.ok, true);
  assert.equal(a.duty_id, "DUT-2026-0001");
  const again = w.duties.adopt({ proposalId: p.proposal_id, clause: "s7922(a)", by: CAROL });
  row(again, "ALREADY_ADOPTED");
  assert.equal("duty_id" in again ? again.duty_id : undefined, "DUT-2026-0001");
  const read = dutyOf(w.duties.readDuty({ dutyId: a.duty_id, viewer: BOB }));
  assert.deepEqual(read.proposal, { proposal_id: p.proposal_id, by: MACHINE, machine_work: true, state: "machine_proposed",
                                     why: "a stated reason", at: "2026-03-02T12:00:00Z" });
  assert.deepEqual(read.adoption, { by: BOB, at: "2026-03-02T12:00:00Z", clause: "s7922(a)" });
  /* a member's proposal is labelled the member's */
  assert.deepEqual(proposed(w.duties.propose(plus(w.fields(), { by: CAROL }))).label, { by: CAROL, machine_work: false, state: "member_proposed" });
});

test("R3 a declaration is its adoption: DUT-<year>-NNNN with who, when and the clause, tracked and told once whatever its basis kind", () => {
  const w = world();
  /** @type {string[]} */
  const ids = [];
  for (const time of [{ basis: "rule", rule: "records_response" }, { basis: "commitment", date: "2026-02-20" },
                      { basis: "dependency", lead: 2, why: "before the hearing" }, { basis: "window", date: "2026-02-25" }]) {
    const r = adopted(w.declare({ time }));
    assert.equal(r.ok, true);
    assert.equal(r.adopted_by, BOB);
    assert.equal(r.at, "2026-03-02T12:00:00Z");
    assert.equal(r.tracked, true);
    ids.push(r.duty_id);
  }
  assert.deepEqual(ids, ["DUT-2026-0001", "DUT-2026-0002", "DUT-2026-0003", "DUT-2026-0004"]);
  const t = recorded(w.duties.recordTransitions({ asOf: "2026-03-02T12:00:00Z" }));
  assert.equal(t.duties_read, 4, "every adopted duty is tracked, whatever its basis kind");
  assert.equal(recorded(w.duties.recordTransitions({ asOf: "2026-03-02T12:00:00Z" })).recorded, 0, "told once: nothing new on a second pass");
  w.at("2027-03-02T12:00:00.000Z");
  assert.equal(adopted(w.declare()).duty_id, "DUT-2027-0001", "the year is the adoption's");
});

test("R4 a duty arising in a proceeding or report names it, and carries reported statuses only as quotes of cited extents", () => {
  const w = world();
  const report = w.passage("grand-jury-report");          /* a captured report, held in its bundle */
  const response = w.passage("response");                 /* the body's response: its quoted passage */
  row(w.declare({ arising_in: ent(55) }), "ARISING_IN_NOT_HELD");
  row(w.declare({ arising_in: E.clerk }), "ARISING_IN_NOT_HELD", "an entity that is not a proceeding");
  row(w.declare({ arising_in: SHA("a capture never held") }), "ARISING_IN_NOT_HELD", "arising_in not held");
  row(w.declare({ arising_in: E.case, reported_status: [{ status: "implemented", extent: SHA("no such passage") }] }), "EXTENT_NOT_HELD");
  const a = adopted(w.declare({ arising_in: E.case, reported_status: [{ status: "will_not_implement", extent: response.contentId }] }));
  assert.equal(a.ok, true);
  assert.equal(okOf(w.declare({ arising_in: report.capSha })), true);
  const d = dutyOf(w.duties.readDuty({ dutyId: a.duty_id, viewer: BOB }));
  assert.equal(d.arising_in, E.case);
  assert.deepEqual(d.reported_status, [{ status: "will_not_implement", extent: response.contentId }],
    "the status is the quote's, from the vocabulary, with its extent; nothing in the record's own words");
});

test("R5 a profile deadline is held as a generic duty of the office the rule names, one occurrence per item of a registered source", () => {
  const w = world();
  const sent = [{ ref: "ACT-2026-0001-request", date: "2026-02-02", label: "records request sent" },
                { ref: "ACT-2026-0002-request", date: "2026-02-20", label: "second request" }];
  w.duties.registerTriggerSource("actions", ({ duty }) => (duty.obligor === E.clerk ? sent : []));
  const law = w.standard();
  row(w.duties.proposeFromRule({ rule: "no_such_rule", office: E.clerk, by: MACHINE }), "BAD_TIME");
  const p = proposed(w.duties.proposeFromRule({ rule: "records_response", applies_to: "records_request", office: E.clerk, obligee: E.group,
    source: { kind: "standard", standard: law, portion: "s7922" }, trigger_source: "actions", by: MACHINE }));
  assert.equal(p.ok, true);
  assert.equal(p.label.machine_work, true);
  const a = adopted(w.duties.adopt({ proposalId: p.proposal_id, clause: "the agency asked responds within 10 days", by: BOB }));
  const o = occs(w.duties.occurrencesOf({ dutyId: a.duty_id, asOf: "2026-03-02T12:00:00Z", from: "2026-01-01", to: "2026-03-01", viewer: BOB }));
  assert.equal(o.occurrences.length, 2, "one occurrence per request of the one generic duty");
  assert.deepEqual(o.occurrences.map((x) => x.trigger.ref), sent.map((s) => s.ref));
  assert.deepEqual(o.occurrences.map(dueValue), ["2026-02-12", "2026-03-02"]);
  assert.ok(o.occurrences.every((x) => "basis_kind" in x.due && x.due.basis_kind === "rule" && x.due.law_set === true));
  const read = dutyOf(w.duties.readDuty({ dutyId: a.duty_id, viewer: BOB }));
  assert.equal(read.obligor, E.clerk);
  assert.deepEqual(read.trigger, { kind: "source", source: "actions" });
});

test("R6 revise writes a new version with who, when and why, re-checking R1; withdraw keeps the duty, shown withdrawn, deriving no further occurrences", () => {
  const w = world();
  const a = adopted(w.declare({ trigger: { kind: "recurrence", rrule: "FREQ=MONTHLY;BYMONTHDAY=1", dtstart: "2026-01-01" }, time: { basis: "commitment" } }));
  row(w.duties.revise({ dutyId: a.duty_id, performance: { act: "post minutes" }, reason: "the clause says minutes", by: MACHINE }), "DUTY_MEMBER_ACT_ONLY");
  row(w.duties.revise({ dutyId: a.duty_id, performance: { act: "post minutes" }, reason: "", by: BOB }), "DUTY_NO_REASON");
  row(w.duties.revise({ dutyId: "DUT-2026-0099", reason: "x", by: BOB }), "NO_SUCH_DUTY");
  row(w.duties.revise({ dutyId: a.duty_id, modality: "wish", reason: "x", by: BOB }), "UNKNOWN_MODALITY");
  w.at("2026-03-05T00:00:00.000Z");
  const r = w.duties.revise({ dutyId: a.duty_id, performance: { act: "post the minutes" }, reason: "the clause says minutes", by: CAROL });
  assert.deepEqual(r, { ok: true, duty_id: a.duty_id, version: 2, prior_version: 1, by: CAROL, at: "2026-03-05T00:00:00Z", reason: "the clause says minutes" });
  const d = dutyOf(w.duties.readDuty({ dutyId: a.duty_id, viewer: BOB }));
  assert.equal(d.performance?.act, "post the minutes");
  assert.deepEqual(d.versions.map((v) => [v.version, v.by, v.at, v.reason, v.fields?.performance?.act]), [
    [1, BOB, "2026-03-02T12:00:00Z", null, "respond to the records request"],
    [2, CAROL, "2026-03-05T00:00:00Z", "the clause says minutes", "post the minutes"]]);
  /* withdraw */
  row(w.duties.withdraw({ dutyId: a.duty_id, reason: " ", by: BOB }), "DUTY_NO_REASON");
  row(w.duties.withdraw({ dutyId: a.duty_id, reason: "repealed", by: MACHINE }), "DUTY_MEMBER_ACT_ONLY");
  const before = occs(w.duties.occurrencesOf({ dutyId: a.duty_id, asOf: "2026-06-02T00:00:00Z", from: "2026-01-01", to: "2026-06-01", viewer: BOB }));
  assert.equal(before.occurrences.length, 6);
  w.at("2026-03-15T00:00:00.000Z");
  const x = w.duties.withdraw({ dutyId: a.duty_id, reason: "repealed by the council", by: BOB });
  assert.equal(x.ok, true);
  assert.deepEqual(w.duties.withdraw({ dutyId: a.duty_id, reason: "again", by: CAROL }),
    { ok: true, already: true, duty_id: a.duty_id, withdrawn_at: "2026-03-15T00:00:00Z", withdrawn_by: BOB });
  const after = occs(w.duties.occurrencesOf({ dutyId: a.duty_id, asOf: "2026-06-02T00:00:00Z", from: "2026-01-01", to: "2026-06-01", viewer: BOB }));
  assert.deepEqual(after.occurrences.map((o) => o.trigger.ref), ["2026-01-01", "2026-02-01", "2026-03-01"], "none triggered after the withdrawal");
  assert.deepEqual(after.withdrawn, { at: "2026-03-15T00:00:00Z", by: BOB, reason: "repealed by the council" });
  assert.deepEqual(dutyOf(w.duties.readDuty({ dutyId: a.duty_id, viewer: BOB })).withdrawn, { at: "2026-03-15T00:00:00Z", by: BOB, reason: "repealed by the council" });
  row(w.duties.revise({ dutyId: a.duty_id, performance: { act: "y" }, reason: "x", by: BOB }), "DUTY_WITHDRAWN");
});

test("R7 readDuty answers every field, its versions, proposal, adoption and in_force; dutiesOf by place, bounded 1–500 with truncated", () => {
  const w = world();
  row(w.duties.readDuty({ dutyId: "", viewer: BOB }), "NO_DUTY");
  assert.deepEqual(w.duties.readDuty({ dutyId: "DUT-2026-0042", viewer: BOB }), { ok: true, found: false, duty_id: "DUT-2026-0042" });
  w.line({ kind: "acts_for", from: E.contractor, to: E.council });
  const a = adopted(w.declare({ obligor: E.contractor, enforcer: E.auditor, observed_by: E.group, exceptions: [{ statement: "unless exempt", citation: "s7927" }] }));
  const d = dutyOf(w.duties.readDuty({ dutyId: a.duty_id, viewer: BOB, at: "2026-03-01" }));
  for (const k of ["duty_id", "modality", "obligor", "obligee", "performance", "source", "trigger", "time", "exceptions", "enforcer", "observed_by",
                   "version", "versions", "proposal", "adoption", "withdrawn", "in_force"])
    assert.ok(k in d, k);
  assert.deepEqual([d.in_force.date, d.in_force.state], ["2026-03-01", "in_force"]);
  assert.match(whyOf(d.in_force), /lies within the period in force/);
  assert.equal(d.words, "obligation");
  for (let i = 0; i < 4; i++) w.declare({ obligee: E.council });
  assert.equal(listed(w.duties.dutiesOf({ entity: E.clerk, viewer: BOB })).count, 4);
  assert.equal(listed(w.duties.dutiesOf({ entity: E.council, as: "obligee", viewer: BOB })).count, 4);
  assert.equal(listed(w.duties.dutiesOf({ entity: E.auditor, as: "enforcer", viewer: BOB })).count, 1);
  const two = listed(w.duties.dutiesOf({ entity: E.clerk, limit: 2, viewer: BOB }));
  assert.deepEqual([two.count, two.limit, two.truncated], [2, 2, true]);
  const big = listed(w.duties.dutiesOf({ entity: E.clerk, limit: 100000, viewer: BOB }));
  assert.deepEqual([big.limit, big.truncated], [LIST_MAX, false]);
  assert.equal(listed(w.duties.dutiesOf({ entity: E.clerk, limit: 0, viewer: BOB })).limit, 1);
  assert.equal(listed(w.duties.dutiesOf({ entity: E.clerk, limit: 4, viewer: BOB })).truncated, false);
  assert.equal(reasonOf(w.duties.dutiesOf({ entity: "", viewer: BOB })), "NO_ENTITY");
  assert.equal(reasonOf(w.duties.dutiesOf({ entity: E.clerk, as: "friend", viewer: BOB })), "BAD_PLACE");
  /* the index the read uses */
  assert.ok(w.sqlRows(`EXPLAIN QUERY PLAN SELECT * FROM duties WHERE obligor=? ORDER BY duty_id`, E.clerk).some((r) => /duties_obligor/.test(String(r.detail))));
});

test("R8 in_force is derived on each read, never stored: a standard's or court's through standards.inForceAt; practice and dependency held as such", () => {
  const w = world();
  const oldStd = w.standard({ period: { from: "2000-01-01", to: "2025-12-31" } });
  const openStd = w.standard({ cite: "Test Code § 8", period: { from: "2020-01-01", to: null } });
  const old = adopted(w.declare({ source: { kind: "standard", standard: oldStd } }));
  const open = adopted(w.declare({ source: { kind: "standard", standard: openStd } }));
  const prac = adopted(w.declare({ source: { kind: "practice", statement: "minutes posted within a week, measured over a year" } }));
  const dep = adopted(w.declare({ source: { kind: "dependency", why: "the report precedes the vote" } }));
  /** @param {string} id @param {string} at */
  const f = (id, at) => dutyOf(w.duties.readDuty({ dutyId: id, viewer: BOB, at })).in_force;
  assert.deepEqual([f(old.duty_id, "2025-06-01").state, f(old.duty_id, "2025-06-01").date], ["in_force", "2025-06-01"]);
  assert.equal(f(old.duty_id, "2026-06-01").state, "not_in_force");
  const u = f(open.duty_id, "2026-06-01");
  assert.equal(u.state, "undetermined");
  assert.match(whyOf(u), /does not state when it ceased to be in force/, "an undetermined answer carries its reason");
  assert.equal(f(prac.duty_id, "2026-06-01").state, word("duties.state.held_practice"));
  assert.equal(f(dep.duty_id, "2026-06-01").state, word("duties.state.held_dependency"));
  /* never stored: no column holds it, and no version holds it in its fields */
  assert.ok(!w.sqlRows(`PRAGMA table_info(duties)`).some((c) => /in_?force/.test(String(c.name))));
  assert.ok(w.sqlRows(`SELECT fields_json FROM duty_versions`).every((r) => !/in_force|not_in_force/.test(String(r.fields_json))));
});
