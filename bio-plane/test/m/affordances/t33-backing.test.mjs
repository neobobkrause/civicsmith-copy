/* affordances: R19's backing for every op T33 grades `reasoned` (op-grades R13), each driven at its owning module's own interface
   over that module's own fixture: called well-formed but without its authored account (reason, note, cause, evidence,
   purpose or basis), it is refused with its owner's code, which is in JUSTIFICATION_REFUSALS; called with it, it is
   accepted. The last test holds the list driven here to the ops `t33.mjs` grades `reasoned`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { JUSTIFICATION_REFUSALS, RUNGS } from "../../../src/op-grades/index.mjs";
import { T33_RUNGS } from "../../../src/op-grades/t33.mjs";
/* Every op t33.mjs grades, written out so each of its rungs is read by a name the checker reads (S3); the list test
   holds it to t33.mjs's own keys. */
/** @type {Array<keyof typeof T33_RUNGS>} */
const T33_OPS = ["eventgovern", "participantcorrect", "eventmerge", "eventsplit", "eventrelate",
  "eventrelationwithdraw", "linerecord", "linewithdraw", "moneyrecord", "moneywithdraw", "moneysetinclude",
  "moneysetexclude", "moneydetectorswitch", "dutyadopt", "dutydeclare", "dutyrevise", "dutywithdraw", "dutymatch",
  "dutytransition", "identityclaim", "identitywithdraw", "personfact", "personfactwithdraw", "personexpunge",
  "membertie", "membertiewithdraw", "sourcepersonlink", "interestcheckswitch", "hypothesishold", "hypothesisrevise",
  "hypothesiswithdraw", "moneyingest", "patternswitch", "workbookbind", "workbookunbind", "workbooklintexplain",
  "workbookmethodnote", "followbody", "followregister", "followpersonquery", "followportal", "unfollow",
  "permeetingbody", "lawrelate", "lawwithdraw", "courtlink", "courttreat", "entityidentify", "clockpropose",
  "airunverify", "capturerequestplatformmark", "capturerequestplatformunmark"];

/* Each op driven below, by its owner, is recorded as it is driven; the last test holds the ops driven to those `t33.mjs` grades
   `reasoned`, so no list of them is held here and a new `reasoned` op in the table that no test drives is seen. */
/** @type {Set<string>} */
const DRIVEN = new Set();

/** What an owner's answer carries under `ok`, `code` and `reason`, each as a plain read of it gives it.
 *  @param {object} a */
const readOf = (a) => ({ ok: "ok" in a ? a.ok : undefined, code: "code" in a ? a.code : undefined,
                         reason: "reason" in a ? a.reason : undefined });

/* The backing of one op: graded `reasoned`; without its account refused with `code`, in the family; with it accepted. */
/** @param {string} op the op driven, written out at each call @param {string} code its owner's refusal
 *  @param {object} refused the owner's answer without the account @param {object} accepted its answer with it */
function backed(op, code, refused, accepted) {
  DRIVEN.add(op);
  assert.equal(RUNGS[op], "reasoned", op);
  const r = refused;
  const no = readOf(r);
  const got = no.code ?? no.reason;
  assert.notEqual(no.ok, true, `${op}: accepted without its account: ${JSON.stringify(r).slice(0, 300)}`);
  assert.equal(got, code, `${op}: ${JSON.stringify(r).slice(0, 300)}`);
  assert.ok(JUSTIFICATION_REFUSALS.includes(got), `${op}: ${got} is not in JUSTIFICATION_REFUSALS`);
  assert.equal(readOf(accepted).ok, true, `${op}: refused with its account: ${JSON.stringify(accepted).slice(0, 300)}`);
}

/* ---- events (R13, R14, R20) ---- */
import * as evFix from "../events/fixture.mjs";

test("R19: events' participantcorrect, eventmerge, eventsplit and eventrelationwithdraw, graded `reasoned` (op-grades R13), are refused without their reason with a code in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const M = evFix.MEMBER, doc = { kind: "document" };
  /* participantcorrect */
  {
    const w = evFix.world();
    const a = w.entity("Xan"), b = w.entity("Yolanda");
    w.event({ value: "2026-02-02", participants: [{ entityId: a, role: "mover", attestation: 0 }] });
    const pid = w.rows(`SELECT participant_id FROM event_participants`)[0].participant_id;
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.ev.correctParticipant({ participantId: pid, entityId: b, by: M }) : w.ev.correctParticipant({ participantId: pid, entityId: b, by: M, reason }));
    backed("participantcorrect", "NO_REASON", call(), call("the minutes name Yolanda"));
  }
  /* eventmerge */
  {
    const w = evFix.world();
    const keep = w.event({ value: "2026-03-03" }), absorb = w.event({ value: "2026-03-02" });
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.ev.mergeEvents({ keep: keep.event_id, absorb: absorb.event_id, by: M }) : w.ev.mergeEvents({ keep: keep.event_id, absorb: absorb.event_id, by: M, reason }));
    backed("eventmerge", "NO_REASON", call(), call("one meeting, two notices"));
  }
  /* eventsplit */
  {
    const w = evFix.world();
    const keep = w.event({ value: "2026-03-03" }), absorb = w.event({ value: "2026-03-02" });
    assert.equal(w.ev.mergeEvents({ keep: keep.event_id, absorb: absorb.event_id, reason: "one meeting", by: M }).ok, true);
    const read = w.ev.readEvent({ eventId: keep.event_id, viewer: M });
    if (!("event" in read)) assert.fail(JSON.stringify(read).slice(0, 300));
    const second = read.event.attestations[1];
    if (!second) assert.fail(JSON.stringify(read).slice(0, 300));
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.ev.splitEvent({ eventId: keep.event_id, attestations: [second.attestation_id], by: M })
      : w.ev.splitEvent({ eventId: keep.event_id, attestations: [second.attestation_id], by: M, reason }));
    backed("eventsplit", "NO_REASON", call(), call("two meetings after all"));
  }
  /* eventrelationwithdraw */
  {
    const w = evFix.world();
    const a = w.event({ value: "2026-04-01" }).event_id, b = w.event({ value: "2026-04-02" }).event_id;
    const s = w.capture("t33-r20");
    const id = w.ev.relate({ from: a, to: b, kind: "amends", attestation: { captureSha: s, extent: doc }, by: M }).relation.relation_id;
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.ev.withdrawRelation({ relationId: id, by: M }) : w.ev.withdrawRelation({ relationId: id, by: M, reason }));
    backed("eventrelationwithdraw", "NO_REASON", call(), call("it amends another"));
  }
});

/* ---- lines (R8) ---- */
import * as lnFix from "../lines/fixture.mjs";

test("R19: lines' linewithdraw, graded `reasoned` (op-grades R13), is refused without its reason with a code in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const w = lnFix.world();
  const p = w.ent("person", "Ada Example"), o = w.ent("office", "Harbour Master");
  const h = w.say("holds", p, o, { capacity: "elected", valid: { from: "2020-01-01", to: "2024-12-31" } });
  /** @param {string} [reason] the reason as the member gave it, or none */
  const call = (reason) => (reason === undefined ? w.l.withdrawLine({ lineId: h, by: lnFix.ANN }) : w.l.withdrawLine({ lineId: h, by: lnFix.ANN, reason }));
  backed("linewithdraw", "NO_REASON", call(), call("the source was misread"));
});

/* ---- money (R7, R12) ---- */
import * as mnFix from "../money/fixture.mjs";

test("R19: money's moneywithdraw, moneysetinclude and moneysetexclude, graded `reasoned` (op-grades R13), are refused without their reason with a code in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const A = mnFix.ANN;
  {
    const s = mnFix.seeded();
    const id = s.rec();
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? s.m.withdrawFact({ factId: id, by: A }) : s.m.withdrawFact({ factId: id, by: A, reason }));
    backed("moneywithdraw", "NO_REASON", call(), call("the page was misread"));
  }
  /** @type {[string, string][]} */
  const sets = [["moneysetinclude", "include"], ["moneysetexclude", "exclude"]];
  for (const [op, act] of sets) {
    const s = mnFix.seeded();
    const created = s.m.createSet({ purpose: "trail", label: "harbour money trail", by: A });
    if (created.ok !== true) assert.fail(JSON.stringify(created).slice(0, 300));
    const set = created.set_id;
    const f = s.rec();
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (act === "include"
      ? (reason === undefined ? s.m.include({ setId: set, factId: f, by: A }) : s.m.include({ setId: set, factId: f, by: A, reason }))
      : (reason === undefined ? s.m.exclude({ setId: set, factId: f, by: A }) : s.m.exclude({ setId: set, factId: f, by: A, reason })));
    backed(op, "NO_REASON", call(), call("follows the transfer"));
  }
});

/* ---- duties (R6, R12, R13): DUTY_NO_REASON since duties' re-key (N608; K1805) ---- */
import * as duFix from "../duties/fixture.mjs";

test("R19: duties' dutyrevise, dutywithdraw, dutymatch and dutytransition, graded `reasoned` (op-grades R13), are refused without their reason (or, for a transition, its cause) with a code in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const B = duFix.BOB, ZONE = duFix.ZONE, E = duFix.E;
  {
    const w = duFix.world();
    const a = w.declare({ trigger: { kind: "recurrence", rrule: "FREQ=MONTHLY;BYMONTHDAY=1", dtstart: "2026-01-01" }, time: { basis: "commitment" } });
    const dutyId = "duty_id" in a ? a.duty_id : undefined;
    if (typeof dutyId !== "string") assert.fail(JSON.stringify(a).slice(0, 300));
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.duties.revise({ dutyId, performance: { act: "post the minutes" }, by: B }) : w.duties.revise({ dutyId, performance: { act: "post the minutes" }, by: B, reason }));
    backed("dutyrevise", "DUTY_NO_REASON", call(), call("the clause says minutes"));
  }
  {
    const w = duFix.world();
    const a = w.declare({ trigger: { kind: "recurrence", rrule: "FREQ=MONTHLY;BYMONTHDAY=1", dtstart: "2026-01-01" }, time: { basis: "commitment" } });
    const dutyId = "duty_id" in a ? a.duty_id : undefined;
    if (typeof dutyId !== "string") assert.fail(JSON.stringify(a).slice(0, 300));
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.duties.withdraw({ dutyId, by: B }) : w.duties.withdraw({ dutyId, by: B, reason }));
    backed("dutywithdraw", "DUTY_NO_REASON", call(), call("repealed by the council"));
  }
  {
    const w = duFix.world();
    /** @param {string} v */
    const day = (v) => ({ value: v, precision: "day", zone: ZONE });
    const req1 = w.event({ value: day("2026-02-02"), concerns: [E.clerk] });
    const resp1 = w.event({ value: day("2026-02-10"), concerns: [E.group] });
    const declared = w.declare({ trigger: { kind: "event", event_kind: "communication", entity: E.clerk } });
    const id = "duty_id" in declared ? declared.duty_id : undefined;
    if (typeof id !== "string") assert.fail(JSON.stringify(declared).slice(0, 300));
    const occ = w.duties.occurrencesOf({ dutyId: id, asOf: "2026-03-09T12:00:00Z", from: "2026-01-01", to: "2026-03-31", viewer: B });
    if (!("occurrences" in occ)) assert.fail(JSON.stringify(occ).slice(0, 300));
    const first = occ.occurrences.find((o) => o.trigger.ref === req1);
    if (!first) assert.fail(JSON.stringify(occ).slice(0, 300));
    const k = first.key;
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.duties.matchEvent({ dutyId: id, occurrenceKey: k, eventId: resp1, by: B }) : w.duties.matchEvent({ dutyId: id, occurrenceKey: k, eventId: resp1, by: B, reason }));
    backed("dutymatch", "DUTY_NO_REASON", call(), call("the response"));
  }
  {
    const w = duFix.world();
    const a = w.declare({ trigger: { kind: "date", date: "2026-02-02" } });
    const dutyId = "duty_id" in a ? a.duty_id : undefined;
    if (typeof dutyId !== "string") assert.fail(JSON.stringify(a).slice(0, 300));
    const occ = w.duties.occurrencesOf({ dutyId, asOf: "2026-03-02T00:00:00Z", viewer: B });
    if (!("occurrences" in occ) || !occ.occurrences[0]) assert.fail(JSON.stringify(occ).slice(0, 300));
    const key = occ.occurrences[0].key;
    /** @param {string} [cause] the cause as the member gave it, or none */
    const call = (cause) => (cause === undefined ? w.duties.recordTransition({ dutyId, occurrenceKey: key, state: "met", asOf: "2026-03-01T00:00:00Z", by: B })
      : w.duties.recordTransition({ dutyId, occurrenceKey: key, state: "met", asOf: "2026-03-01T00:00:00Z", by: B, cause }));
    backed("dutytransition", "NO_CAUSE", call(), call("the clerk's letter of 10 February"));
  }
});

/* ---- people (R1, R4, R11, R12, R20, R21) ---- */
import * as ppFix from "../people/fixture.mjs";

test("R19: people's identityclaim, identitywithdraw, personfactwithdraw, personexpunge, membertie, membertiewithdraw and sourcepersonlink, graded `reasoned` (op-grades R13; membertie is op-grades' R47 `reversible`, read not pinned), are refused without their reason, note or evidence with a code in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const A = ppFix.ANN, doc = ppFix.doc;
  const valid = { from: "2020-01-01", to: "2030-12-31", precision: "day", zone: "America/Los_Angeles" };
  {
    const w = ppFix.world();
    const p = w.person("Ola Berg"), q = w.person("Ola Berg");
    /** @param {string} [note] the note as the member gave it, or none */
    const call = (note) => (note === undefined ? w.p.claimIdentity({ a: p, b: q, kind: "same_as", basis: "testimony", by: A }) : w.p.claimIdentity({ a: p, b: q, kind: "same_as", basis: "testimony", by: A, note }));
    backed("identityclaim", "NO_NOTE", call(), call("the same signature on both"));
  }
  {
    const w = ppFix.world();
    const p = w.person("Ola Berg"), q = w.person("Ola Berg");
    const c = w.p.claimIdentity({ a: p, b: q, kind: "same_as", basis: "testimony", note: "n", by: A });
    assert.equal(c.ok, true, JSON.stringify(c).slice(0, 300));
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.p.withdrawIdentityClaim({ claimId: c.claim_id, by: A }) : w.p.withdrawIdentityClaim({ claimId: c.claim_id, by: A, reason }));
    backed("identitywithdraw", "NO_REASON", call(), call("wrong filer"));
  }
  {
    const w = ppFix.world();
    const p = w.person("Lea Ng");
    const f = w.p.recordPersonFact({ person: p, kind: "birth", value: "1970-01-01", valid, citation: doc(w.capture("c")), by: A });
    /** @param {string} [reason] the reason as the member gave it, or none */
    if (!("fact_id" in f)) assert.fail(JSON.stringify(f).slice(0, 300));
    const factId = f.fact_id;
    const call = (reason) => (reason === undefined ? w.p.withdrawPersonFact({ factId, by: A }) : w.p.withdrawPersonFact({ factId, by: A, reason }));
    backed("personfactwithdraw", "NO_REASON", call(), call("misread the year"));
  }
  {
    const w = ppFix.world();
    const p = w.person("Ola Berg");
    const fact = w.p.recordPersonFact({ person: p, kind: "address", value: "9 Hill Rd", valid, citation: doc(w.capture("c")), by: A });
    /** @param {string} [reason] the reason as the member gave it, or none */
    if (!("fact_id" in fact)) assert.fail(JSON.stringify(fact).slice(0, 300));
    const id = fact.fact_id;
    const call = (reason) => (reason === undefined ? w.p.expunge({ id, ground: "unlawful", by: ppFix.BOSS }) : w.p.expunge({ id, ground: "unlawful", by: ppFix.BOSS, reason }));
    backed("personexpunge", "NO_REASON", call(), call("held unlawfully"));
  }
  {
    /* membertie's grade is op-grades' (R47: `reversible`, its withdrawal takes it back), read here and never pinned; its note is
       people R20's shape, not a reason, so it is accepted with or without a reason and is taken back by membertiewithdraw */
    const w = ppFix.world();
    const co = w.entity("institution", "Harbour Co");
    const t = w.p.declareTie({ entity: co, kind: "employer", attribution: "cover", note: "I worked there 2019", by: A });
    assert.equal(t.ok, true, JSON.stringify(t).slice(0, 300));
    assert.equal(RUNGS.membertie, T33_RUNGS.membertie);
    assert.notEqual(RUNGS.membertie, "reasoned");
    assert.equal(RUNGS.membertiewithdraw, "reasoned");
  }
  {
    const w = ppFix.world();
    const aunt = w.person("Pat Lee");
    const t = w.p.declareTie({ entity: aunt, kind: "relative", note: "my aunt", attribution: "group", by: A });
    assert.equal(t.ok, true, JSON.stringify(t).slice(0, 300));
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.p.withdrawTie({ tieId: t.tie_id, by: A }) : w.p.withdrawTie({ tieId: t.tie_id, by: A, reason }));
    backed("membertiewithdraw", "NO_REASON", call(), call("she moved away"));
  }
  {
    const w = ppFix.world();
    const p = w.person("Quinn Roe");
    w.S.add("SRC-2026-1234abcd");
    /** @param {string} [evidence] the evidence as the member gave it, or none */
    const call = (evidence) => (evidence === undefined ? w.p.linkSourceToPerson({ source: "SRC-2026-1234abcd", person: p, sight: ["member:ann"], by: A })
      : w.p.linkSourceToPerson({ source: "SRC-2026-1234abcd", person: p, sight: ["member:ann"], by: A, evidence }));
    backed("sourcepersonlink", "NO_EVIDENCE", call(), call("the same handwriting"));
  }
});

/* ---- hypotheses (R2): HYPOTHESIS_NO_REASON (R43; K1807) ---- */
import * as hyFix from "../hypotheses/fixture.mjs";

test("R19: hypotheses' hypothesisrevise and hypothesiswithdraw, graded `reasoned` (op-grades R13), are refused without their reason with a code in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const A = hyFix.ANN;
  {
    const w = hyFix.world();
    w.bundle(hyFix.INQ);
    const id = w.hold();
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.h.revise({ hypothesisId: id, statement: "They act together, through E3.", by: A }) : w.h.revise({ hypothesisId: id, statement: "They act together, through E3.", by: A, reason }));
    backed("hypothesisrevise", "HYPOTHESIS_NO_REASON", call(), call("A new filing."));
  }
  {
    const w = hyFix.world();
    w.bundle(hyFix.INQ);
    const id = w.hold();
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.h.withdraw({ hypothesisId: id, by: A }) : w.h.withdraw({ hypothesisId: id, by: A, reason }));
    backed("hypothesiswithdraw", "HYPOTHESIS_NO_REASON", call(), call("The filing was misread."));
  }
});

/* ---- calculations (R14) ---- */
import * as clFix from "../calculations/fixture.mjs";

test("R19: calculations' moneyingest, graded `reasoned` (op-grades R13), is refused for every row of a binding without its reason with a code in JUSTIFICATION_REFUSALS, and accepted with it; named rows ask no reason", async () => {
  const w = clFix.seeded();
  const B = clFix.V("bob");
  const t = await w.table("payer,payee,amount\nP001,P002,5\n", [{ name: "payer", type: "string" }, { name: "payee", type: "string" }, { name: "amount", type: "number" }],
    { roles: { payer: { role: "payer", scheme: "ellery_person" }, payee: { role: "payee", scheme: "ellery_person" }, amount: { role: "amount" } } });
  w.person("Pat Quill", "P001");
  w.person("Lee Quill", "P002");
  const b = w.c.adoptBinding({ table: t.sha, roles: { amount: "amount", payer: "payer", payee: "payee", kind: { value: "payment" }, phase: { value: "actual" },
    stage: { value: "paid" }, basis: { value: "cash" }, currency: { value: "USD" }, period: { value: "2025-07-01/2026-06-30" } }, by: B });
  assert.equal(b.ok, true, JSON.stringify(b).slice(0, 300));
  /** @param {string} [reason] the reason as the member gave it, or none */
  const call = (reason) => (reason === undefined ? w.c.ingestMoney({ binding: b.binding, rows: "all", by: B }) : w.c.ingestMoney({ binding: b.binding, rows: "all", by: B, reason }));
  backed("moneyingest", "NO_REASON", await call(), await call("the whole ledger is the request's subject"));
  /* named rows ask none */
  const named = await w.c.ingestMoney({ binding: b.binding, rows: [0], by: B });
  assert.equal(named.ok, true, JSON.stringify(named).slice(0, 300));
  assert.notEqual("reason" in named ? named.reason : undefined, "NO_REASON");
});

/* ---- workbooks (R3, R9, R10) ---- */
import * as wbFix from "../workbooks/fixture.mjs";

test("R19: workbooks' workbookunbind, workbooklintexplain and workbookmethodnote, graded `reasoned` (op-grades R13), are refused without their reason, note or purpose with a code in JUSTIFICATION_REFUSALS, and accepted with it", async () => {
  const B = wbFix.V("bob");
  {
    const book = wbFix.xlsx([
      { name: "Model", cells: {
        A1: { s: "item" }, B1: { s: "amount" },
        A2: { s: "rent" }, B2: { n: "1200.50" }, A3: { s: "power" }, B3: { n: "300" }, A4: { s: "water" }, B4: { n: "99.5" },
        B5: { f: "SUM(B2:B4)", v: "1600" }, D1: { s: `tag ${Math.random()}` } } },
    ]);
    const w = await wbFix.seeded({}, book);
    const t = await w.table([["amount", "number"], ["note", "string"]], [["1200.50", "a"], ["300", "b"], ["99.5", "c"]]);
    const bound = await w.wb.bind({ captureSha: w.at.captureSha, project: w.at.project, range: "Model!B2:B4",
                                    input: { table: t, range: "A1:A3" }, by: B });
    assert.equal("ok" in bound ? bound.ok : undefined, true, JSON.stringify(bound).slice(0, 300));
    /* workbooks states `bind`'s answer as `object`: the binding it answers is read narrowed (waits on workbooks' stated answer) */
    const binding = "binding" in bound ? bound.binding : undefined;
    if (!binding || typeof binding !== "object" || !("binding_id" in binding) || typeof binding.binding_id !== "number")
      assert.fail(JSON.stringify(bound).slice(0, 300));
    const bindingId = binding.binding_id;
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.wb.unbind({ bindingId, by: B }) : w.wb.unbind({ bindingId, by: B, reason }));
    backed("workbookunbind", "NO_REASON", await call(), await call("the wrong year's table"));
  }
  {
    const w = await wbFix.seeded();
    const finding = { kind: "constant_in_formula", cell: "Model!B6" };
    const { captureSha, project } = w.at;
    /** @param {string} [note] the note as the member gave it, or none */
    const call = (note) => (note === undefined ? w.wb.explainLint({ captureSha, project, finding, by: B }) : w.wb.explainLint({ captureSha, project, finding, by: B, note }));
    backed("workbooklintexplain", "NO_NOTE", await call(), await call("the 10% markup the council adopted"));
  }
  {
    const w = await wbFix.seeded();
    const NOTE = { sources: ["the FY2025 adopted budget", "the census"], steps: "Sum the three lines; divide by residents.",
                   limitations: "One year; the census is a 2020 count." };
    const { captureSha, project } = w.at, { sources, steps, limitations } = NOTE;
    /** @param {string} [purpose] the purpose as the member gave it, or none */
    const call = (purpose) => (purpose === undefined
      ? w.wb.recordMethodNote({ captureSha, project, sources, steps, limitations, by: B })
      : w.wb.recordMethodNote({ captureSha, project, sources, steps, limitations, by: B, purpose }));
    backed("workbookmethodnote", "NO_PURPOSE", await call(), await call("The cost of the service per resident."));
  }
});

/* ---- standards (R23, R26, R27) ---- */
import * as stFix from "../standards/fixture.mjs";
/** @import { StandardDeclared } from "../../../src/standards/index.mjs" */

test("R19: standards' lawrelate, lawwithdraw, courtlink and courttreat, graded `reasoned` (op-grades R13), are refused without their reason with a code in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const B = stFix.V("bob"), REASON = stFix.REASON, who = { author: B, viewer: B };
  /** Two standards, each with a passage; `at` the first's passage. @param {stFix.World<StandardDeclared>} w */
  const two = (w) => {
    const at = w.passage().contentId, bt = w.passage().contentId;
    const aD = w.declare({ cite: "PEBL § 10", text: [at], portion: { path: "10(a)", content_id: at } });
    if (aD.ok !== true) assert.fail(JSON.stringify(aD).slice(0, 300));
    const a = aD.id;
    const bD = w.declare({ cite: "PEBL § 20", text: [bt], portion: { path: "20(b)", content_id: bt } });
    if (bD.ok !== true) assert.fail(JSON.stringify(bD).slice(0, 300));
    const b = bD.id;
    return { a, b, at };
  };
  {
    const w = stFix.seeded();
    const { a, b, at } = two(w);
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined
      ? w.s.lawRelate({ type: "amends", from: { standard: a, portion: "10(a)" }, to: { standard: b, portion: "20(b)" },
                        citation: at, effective: "2021-01-01", author: who.author, viewer: who.viewer })
      : w.s.lawRelate({ type: "amends", from: { standard: a, portion: "10(a)" }, to: { standard: b, portion: "20(b)" },
                        citation: at, effective: "2021-01-01", author: who.author, viewer: who.viewer, reason }));
    backed("lawrelate", "STANDARD_NO_REASON", call(), call(REASON));
  }
  {
    const w = stFix.seeded();
    const { a, b, at } = two(w);
    const rel = w.s.lawRelate({ type: "refers_to", from: a, to: b, citation: at, reason: REASON, author: who.author,
                                viewer: who.viewer });
    assert.equal(rel.ok, true, JSON.stringify(rel).slice(0, 300));
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined ? w.s.lawWithdraw({ relation: rel.relation.id, author: B }) : w.s.lawWithdraw({ relation: rel.relation.id, author: B, reason }));
    backed("lawwithdraw", "STANDARD_NO_REASON", call(), call("It cites the wrong section."));
  }
  {
    const w = stFix.seeded();
    const ct = w.passage().contentId, st = w.passage().contentId;
    const courtD = w.declare({ cite: "12 Marlow 340", kind: "court", issuer: "Marlow Court", text: [ct] });
    if (courtD.ok !== true) assert.fail(JSON.stringify(courtD).slice(0, 300));
    const court = courtD.id;
    const statuteD = w.declare({ text: [st], portion: { path: "12(a)", content_id: st } });
    if (statuteD.ok !== true) assert.fail(JSON.stringify(statuteD).slice(0, 300));
    const statute = statuteD.id;
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined
      ? w.s.courtLink({ type: "interprets", from: court, to: { standard: statute, portion: "12(a)" }, citation: ct,
                        author: who.author, viewer: who.viewer })
      : w.s.courtLink({ type: "interprets", from: court, to: { standard: statute, portion: "12(a)" }, citation: ct,
                        author: who.author, viewer: who.viewer, reason }));
    backed("courtlink", "STANDARD_NO_REASON", call(), call(REASON));
  }
  {
    const w = stFix.seeded();
    /** @param {string} cite @param {string} from */
    const d = (cite, from) => {
      const t = w.passage().contentId;
      const declared = w.declare({ cite, kind: "court", issuer: "Court", text: [t], period: { from, to: null } });
      if (declared.ok !== true) assert.fail(JSON.stringify(declared).slice(0, 300));
      return { id: declared.id, t };
    };
    const lower = d("1 Marlow 1", "2010-05-01"), affirm = d("4 Marlow 4", "2011-01-01");
    /** @param {string} [reason] the reason as the member gave it, or none */
    const call = (reason) => (reason === undefined
      ? w.s.courtTreat({ decision: lower.id, treatment: "affirmed", by_decision: affirm.id, citation: affirm.t,
                         author: who.author, viewer: who.viewer })
      : w.s.courtTreat({ decision: lower.id, treatment: "affirmed", by_decision: affirm.id, citation: affirm.t,
                         author: who.author, viewer: who.viewer, reason }));
    backed("courttreat", "STANDARD_NO_REASON", call(), call(REASON));
  }
});

/* ---- entities (R43) ---- */
import * as enFix from "../entities/fixture.mjs";

test("R19: entities' entityidentify (addIdentifier), graded `reasoned` (op-grades R13), is refused by a member without its basis with a code in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const w = enFix.world({ profiles: ["test-port-ellery"] });
  const pat = w.e.createEntity({ note: "a subject the test registers", kind: "person", label: "Pat Quill" }).entity_id;
  /** @param {string} [basis] the basis as the member gave it, or none */
  const call = (basis) => (basis === undefined ? w.e.addIdentifier({ entityId: pat, scheme: "marlow_bar", id: "bar 12345", by: "member:ann" })
    : w.e.addIdentifier({ entityId: pat, scheme: "marlow_bar", id: "bar 12345", by: "member:ann", basis }));
  backed("entityidentify", "NO_BASIS", call(), call("the bar's published roll"));
});

/* ---- ai-runs (run-rules R19) ---- */
import * as arFix from "../ai-runs/world.mjs";

test("R19: ai-runs' airunverify (verificationRecord), graded `reasoned` (op-grades R13), is refused without the verifying member's evidence with a code in JUSTIFICATION_REFUSALS, and accepted with it", async () => {
  const w = arFix.world({ deployedModes: ["check", "investigate"] });
  await w.group("ann", "bob");
  w.bundle(arFix.INQ);
  assert.equal((await w.runs.open(arFix.OPEN({ run: "C1" }))).started, true);
  /** @param {string[]} [evidence] the evidence as the member gave it, or none */
  const call = (evidence) => (evidence === undefined ? w.runs.verificationRecord({ mode: "check", run: "C1", by: "member:ann", at: arFix.T0 })
    : w.runs.verificationRecord({ mode: "check", run: "C1", by: "member:ann", at: arFix.T0, evidence }));
  backed("airunverify", "AI_RUN_VERIFICATION_UNFIT", call(),
         call(["the run's log read end to end", "its one suggestion checked against the capture"]));
});

/* ---- the list ---- */
test("R19: every op T33 grades (op-grades R13) `reasoned` is driven here", () => {
  assert.deepEqual(T33_OPS, Object.keys(T33_RUNGS), "every op t33.mjs grades is named here");
  const graded = T33_OPS.filter((op) => T33_RUNGS[op] === "reasoned").sort();
  assert.deepEqual([...DRIVEN].sort(), graded);
});
