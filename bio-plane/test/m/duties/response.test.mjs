/* duties, T45 (T45-8; N855, N882; Actions D6d, D7): duties proposed from a body's reply or a report (R30), the duties
   arising in named captures and whether every one reads met (R31), and the fifth basis kind refused (R23); over the
   real modules. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, fictionalView, E, BOB, CAROL, MACHINE, ZONE, SHA } from "./fixture.mjs";
import { DUTIES_CHECKS, CAPTURES_MAX, STATED_BASIS, BASIS_KINDS } from "../../../src/duties/index.mjs";
import { LocalFacts } from "../../../src/local-facts/index.mjs";
/** @import { AdoptAnswer, ArisingAnswer, DutiesOpts, GivenRecord, StandardsServices, LocalFactsServices, DutyView, FieldsOut, Given, Occurrence, OccurrencesAnswer, ProposeAnswer, ExtentRefusal, ProposalRead, ReadDutyAnswer, Viewer } from "../../../src/duties/index.mjs" */
/** @import { CheckRow } from "../../../src/duties/checks.mjs" */
/** @import { Due, When } from "../../../src/civil-time/kinds.mjs" */
/** @import { Deadline } from "../../../../jurisdictions/types.mjs" */
/** @import { DayValue, FictionalView, WorldOptions } from "./fixture.mjs" */
/** A world's rows, as `written` counts them. @typedef {{ sqlRows: (q: string, ...a: (string | number | null)[]) => { readonly [column: string]: string | number | bigint | null }[] }} HasRows */
/** What `dutiesArisingIn` reads. @typedef {{ captures?: Given, asOf?: Given, viewer?: Viewer }} ArisingArgs */
/** What `proposeFromResponse` answers. @typedef {ProposeAnswer | ExtentRefusal | ProposalRead | null} FromResponse */

const AS_OF = "2026-03-02T12:00:00Z";
/** @param {string} value @returns {DayValue} */
const day = (value) => ({ value, precision: "day", zone: ZONE });
/** Each refusal's row, by its code. @type {Readonly<{ [code: string]: CheckRow }>} */
const CHECKS = DUTIES_CHECKS;
/** @param {object | null} r @param {string} code */
const row = (r, code) => {
  assert.ok(r, `${code}: ${JSON.stringify(r).slice(0, 300)}`);
  assert.equal("ok" in r ? r.ok : undefined, false, `${code}: ${JSON.stringify(r).slice(0, 300)}`);
  assert.equal("reason" in r ? r.reason : undefined, code);
  assert.equal("code" in r ? r.code : undefined, code);
  const c = CHECKS[code];
  if (c) assert.deepEqual(["check" in r ? r.check : undefined, "translation" in r ? r.translation : undefined], [c.check, c.translation]);
};
/** @param {HasRows} w */
const written = (w) => ["duties", "duty_proposals", "duty_versions", "duty_matches", "duty_transitions"]
  .map((t) => at(w.sqlRows(`SELECT COUNT(*) AS n FROM ${t}`)).n).join();
/** A list's item, there. @template T @param {readonly T[]} list @param {number} [i] @returns {T} */
const at = (list, i = 0) => {
  const x = list[i];
  assert.ok(x !== undefined, `item ${i} of ${list.length}`);
  return x;
};
/** A value that is there. @template T @param {T | null | undefined} x @param {string} what @returns {T} */
const must = (x, what) => {
  assert.ok(x !== undefined && x !== null, what);
  return x;
};
/** An adopted duty's id. @param {AdoptAnswer} a @returns {string} */
const idOf = (a) => {
  assert.ok("ok" in a && a.ok === true && "duty_id" in a, JSON.stringify(a).slice(0, 300));
  return a.duty_id;
};
/** A proposal stored. @param {ProposeAnswer | FromResponse} p */
const proposed = (p) => {
  assert.ok(p && "ok" in p && p.ok === true && "proposal_id" in p, JSON.stringify(p).slice(0, 300));
  return p;
};
/** A duty read. @param {ReadDutyAnswer} r @returns {DutyView} */
const dutyOf = (r) => {
  assert.ok(r.ok === true && r.found === true, JSON.stringify(r).slice(0, 300));
  return r.duty;
};
/** A read's occurrences. @param {OccurrencesAnswer} r @returns {Occurrence[]} */
const occurrencesOf = (r) => {
  assert.ok(r.ok === true, JSON.stringify(r).slice(0, 300));
  return r.occurrences;
};
/** What `dutiesArisingIn` answered, read. @param {ArisingAnswer} r */
const arisen = (r) => {
  assert.ok(r.ok === true, JSON.stringify(r).slice(0, 300));
  return r;
};
/** An occurrence's due, held. @param {Occurrence} o */
const heldDue = (o) => {
  const due = o.due;
  assert.ok("date" in due, `a due held: ${JSON.stringify(due).slice(0, 300)}`);
  return due;
};
/** A due's day, where it is one date-time. @param {Due | When} date @returns {string | undefined} */
const dayOf = (date) => (typeof date === "object" && "value" in date ? date.value : undefined);
/** An occurrence's why, as text. @param {Occurrence} o @returns {string} */
const whyText = (o) => {
  const why = o.why;
  assert.ok(typeof why === "string", `why as text: ${JSON.stringify(why)}`);
  return why;
};
/** An answer's code, the answer there. @param {FromResponse} x @returns {unknown} */
const reasonOf = (x) => {
  assert.ok(x, "an answer");
  return "reason" in x ? x.reason : undefined;
};
/** A duty's response quote, held as a record. @param {DutyView} d */
const quoteOf = (d) => {
  const quote = must(d.response, "a response").quote;
  assert.ok(quote && typeof quote === "object" && !Array.isArray(quote), `a quote: ${JSON.stringify(quote)}`);
  return quote;
};
/** `over` laid on top of `base`, as a spread lays it. @param {FieldsOut} base @param {FieldsOut} over @returns {FieldsOut} */
const laid = (base, over) => {
  for (const [k, v] of Object.entries(over)) base[k] = v;
  return base;
};

/* A reply captured as its own document, and duties arising in it, each a promise dated `date` (its own trigger). */
function replyWorld() {
  const w = world();
  const reply = w.passage("reply");
  const other = w.passage("other-reply");
  /** @param {string} date @param {FieldsOut} [over] */
  const promise = (date, over = {}) => w.declare(laid({ arising_in: reply.capSha, trigger: { kind: "date", date },
                                                    time: { basis: "commitment" } }, over));
  /** @param {string} id @param {string} value */
  const meet = (id, value) => {
    const key = at(occurrencesOf(w.duties.occurrencesOf({ dutyId: id, asOf: AS_OF, from: "2026-01-01", to: "2026-03-31", viewer: BOB }))).key;
    const ev = w.event({ value: day(value), concerns: [E.clerk] });
    const r = w.duties.matchEvent({ dutyId: id, occurrenceKey: key, eventId: ev, reason: "the body did it", by: BOB });
    assert.equal(r.ok, true, JSON.stringify(r));
  };
  /** @param {ArisingArgs} [over] */
  const arising = (over = {}) => w.duties.dutiesArisingIn({ captures: [reply.capSha], asOf: AS_OF, viewer: BOB, ...over });
  return { w, reply, other, promise, meet, arising };
}

test("R31 dutiesArisingIn refuses a bad capture list and a missing asOf, writing nothing; the control reads", () => {
  const { w, reply, arising } = replyWorld();
  const before = written(w);
  row(arising({ captures: [] }), "BAD_CAPTURES");
  row(arising({ captures: undefined }), "BAD_CAPTURES");
  row(arising({ captures: "abc" }), "BAD_CAPTURES");
  row(arising({ captures: ["not a sha"] }), "BAD_CAPTURES");
  row(arising({ captures: Array.from({ length: CAPTURES_MAX + 1 }, (_, i) => SHA(i)) }), "BAD_CAPTURES");
  assert.equal(CAPTURES_MAX, 200);
  assert.equal(arising({ captures: Array.from({ length: CAPTURES_MAX }, (_, i) => (i ? SHA(i) : reply.capSha)) }).ok, true, "200 ids read");
  row(arising({ asOf: undefined }), "NO_AS_OF");
  row(arising({ asOf: "2026-03-02" }), "NO_AS_OF");
  const ok = arising();
  assert.ok(ok.ok === true);
  assert.deepEqual([ok.ok, ok.count, ok.all_met, ok.partial], [true, 0, false, undefined], "no duty: never all met");
  assert.equal(written(w), before, "a read writes nothing");
});

test("R31 all_met is true exactly when there is a duty, each has an occurrence and every occurrence reads met or met_late", () => {
  const { w, reply, other, promise, meet, arising } = replyWorld();
  const a = idOf(promise("2026-02-02"));
  const b = idOf(promise("2026-02-10"));
  w.declare({ arising_in: other.capSha, trigger: { kind: "date", date: "2026-02-02" }, time: { basis: "commitment" } });
  w.declare({});                                                         /* arising in nothing */
  let r = arisen(arising());
  assert.deepEqual(r.duties.map((d) => d.duty_id), [a, b], "only the duties arising in the named capture");
  assert.deepEqual(r.duties.map((d) => d.occurrences.map((o) => o.state)), [["overdue"], ["overdue"]]);
  assert.equal(r.all_met, false);
  meet(a, "2026-02-01");                                                 /* on time */
  r = arisen(arising());
  assert.deepEqual([at(at(r.duties).occurrences).state, r.all_met], ["met", false], "one still overdue");
  meet(b, "2026-02-20");                                                 /* late: a promise kept late is kept */
  r = arisen(arising());
  assert.deepEqual(r.duties.map((d) => at(d.occurrences).state), ["met", "met_late"]);
  assert.equal(r.all_met, true);
  for (const d of r.duties) assert.deepEqual(d.arising_in, reply.capSha);
  /* each occurrence as R9 derives it, as of the day asked */
  const o = at(occurrencesOf(w.duties.occurrencesOf({ dutyId: a, asOf: AS_OF, viewer: BOB })));
  assert.deepEqual(at(at(r.duties).occurrences), { key: o.key, trigger: o.trigger, due: o.due, state: o.state, why: o.why });
  assert.equal(arisen(arising({ asOf: "2026-02-15T12:00:00Z" })).all_met, false, "as known before the late match, not all met");
  /* several captures in one read */
  const both = arisen(w.duties.dutiesArisingIn({ captures: [reply.capSha, other.capSha, reply.capSha], asOf: AS_OF, viewer: BOB }));
  assert.deepEqual([both.count, both.all_met], [3, false]);
  /* a duty with no occurrence yet (its date after the day asked) is not met */
  const c = idOf(promise("2026-06-01"));
  r = arisen(arising());
  assert.deepEqual([must(r.duties.find((d) => d.duty_id === c), "the later duty").occurrences.length, r.all_met], [0, false]);
  /* a withdrawn duty is neither answered nor counted */
  assert.equal(w.duties.withdraw({ dutyId: c, reason: "the body withdrew the promise", by: BOB }).ok, true);
  r = arisen(arising());
  assert.deepEqual([r.duties.map((d) => d.duty_id), r.all_met], [[a, b], true]);
  /* a proposal is not adopted: never answered */
  w.duties.propose(laid(w.fields({ arising_in: reply.capSha, trigger: { kind: "date", date: "2026-02-03" }, time: { basis: "commitment" } }), { by: MACHINE }));
  assert.equal(arisen(arising()).count, 2);
});

test("R31 sight: a duty the viewer may not see is neither answered nor counted, all_met is over the visible ones, with partial", () => {
  const { w, promise, meet, arising } = replyWorld();
  const a = idOf(promise("2026-02-02"));
  meet(a, "2026-02-01");
  const hid = idOf(promise("2026-02-03", { project: w.project("bob") }));
  const bob = arisen(arising());
  assert.deepEqual([bob.count, bob.all_met, bob.partial], [2, false, undefined], "bob sees the unmet hidden one");
  const carol = arisen(arising({ viewer: CAROL }));
  assert.deepEqual([carol.duties.map((d) => d.duty_id), carol.count, carol.all_met, carol.partial], [[a], 1, true, true]);
  assert.ok(!JSON.stringify(carol).includes(hid), "never named");
  const none = arisen(arising({ viewer: undefined }));
  assert.deepEqual([none.count, none.all_met, none.partial], [0, false, true], "an absent viewer sees nothing");
});

test("R31 writes nothing and never throws: a throwing trigger source, a hostile argument", () => {
  const { w, reply, arising } = replyWorld();
  w.duties.registerTriggerSource("actions", () => { throw new Error("actions down"); });
  w.declare({ arising_in: reply.capSha, trigger: { kind: "source", source: "actions" } });
  const before = written(w);
  const r = arising();
  assert.equal(r.ok, true);
  assert.ok(r.ok === true);
  assert.deepEqual([r.count, r.all_met, at(r.duties).source_errors], [1, false, [{ source: "actions", error: "actions down" }]]);
  for (const bad of [null, 7, "x", [], new Proxy({}, { get() { throw new Error("boom"); } })])
    assert.doesNotThrow(() => w.duties.dutiesArisingIn(bad));
  assert.equal(written(w), before);
  /* the route arm */
  const op = w.ops(`captures=${reply.capSha}&as_of=${AS_OF}&viewer=member:bob`).dutiesarising();
  assert.ok(op.ok === true);
  assert.deepEqual([op.ok, op.count], [true, 1]);
});

test("R23 the fifth basis kind, the other side's stated deadline, is a deadline on the group: refused UNKNOWN_BASIS_KIND naming the four; a commitment is accepted", () => {
  const w = world();
  const before = written(w);
  for (const r of [w.declare({ time: { basis: STATED_BASIS, date: "2026-04-01" } }),
                   w.duties.propose(laid(w.fields({ time: { basis: STATED_BASIS, date: "2026-04-01" } }), { by: MACHINE }))]) {
    row(r, "UNKNOWN_BASIS_KIND");
    assert.ok("ok" in r && r.ok === false && r.reason !== "MINT_EXHAUSTED" && "bases" in r && "detail" in r, JSON.stringify(r).slice(0, 300));
    assert.deepEqual(r.bases, ["rule", "commitment", "dependency", "window"]);
    const bases = r.bases;
    assert.ok(Array.isArray(bases));
    for (const b of bases) { assert.ok(typeof b === "string"); assert.ok(r.detail.includes(b), b); }
    assert.match(r.detail, /a deadline on the team/);
  }
  assert.equal(STATED_BASIS, "stated", "action-clocks' spelling (its R7)");
  assert.ok(!BASIS_KINDS.includes(STATED_BASIS));
  assert.equal(written(w), before, "nothing written");
  /* the control */
  const ok = w.declare({ time: { basis: "commitment", date: "2026-04-01" } });
  assert.ok("ok" in ok);
  assert.equal(ok.ok, true, JSON.stringify(ok));
  /* any other unknown kind is refused alike, without the group's-deadline words */
  const other = w.declare({ time: { basis: "hunch" } });
  row(other, "UNKNOWN_BASIS_KIND");
  assert.ok("detail" in other && typeof other.detail === "string");
  assert.doesNotMatch(other.detail, /deadline on the group/);
});

/* ---- R30 ---- */

const GJ = "Test Grand Jury";
/** @param {string} rule @param {number} amount @param {{ owed_by?: string, starter?: { role: string, body: string } }} [over] @returns {Deadline} */
const gjRule = (rule, amount, over = {}) => {
  /** @type {Deadline} */
  const d = { rule, applies_to: "claim", units: "days", amount, count: "calendar", starts: "third_party",
    starter: { role: GJ, body: GJ }, owed_by: "body", citation: `Test Penal Code §933(c) (${rule})`, status: "researched", basis: "TEST" };
  /* `over` laid on top, as a spread lays it */
  if (over.owed_by !== undefined) d.owed_by = over.owed_by;
  if (over.starter !== undefined) d.starter = over.starter;
  return d;
};

/* A world over the real modules; `proposalRead: false` takes standards' R54 read away, to show duties fails closed. */
/** @param {{ view?: FictionalView | null, proposalRead?: boolean }} [opts] */
function responseWorld({ view = null, proposalRead = true } = {}) {
  /** @type {{ standards: StandardsServices } | null} */
  let made = null;
  const standards = proposalRead ? undefined
    : () => new Proxy(must(made, "the world").standards, { get: (o, k) => (k === "standardProposalRead" ? undefined
      : typeof Reflect.get(o, k) === "function" ? Reflect.get(o, k).bind(o) : Reflect.get(o, k)) });
  /** @type {DutiesOpts} */
  const deps = {};
  if (standards) deps.standards = standards;
  /** @type {WorldOptions} */
  const opts = { deps };
  if (view) opts.view = view;
  const w = world(opts);
  made = w;
  /** @param {string} name @param {string} text */
  const words = (name, text) => {
    const p = w.passage(name, { text });
    /** @type {GivenRecord} */
    const cite = { captureSha: p.capSha, extent: { kind: "pdf-page", page: 0 } };
    return { ...p, cite };
  };
  const reply = words("reply", "We will publish the audit response by June 30, 2026.");
  const vague = words("vague-reply", "We will publish it by spring.");
  const report = words("report", "Recommendation R1: the Town Clerk shall respond within the period the law sets.");
  const commitment = w.sw.declare({ cite: "Clerk's letter of 3 March 2026", kind: "commitment", issuer: "Town Clerk", text: [reply.contentId] });
  assert.equal(commitment.ok, true, JSON.stringify(commitment).slice(0, 300));
  const gj = w.sw.declare({ cite: "Grand Jury Report 2026-01", kind: "court", issuer: GJ, text: [report.contentId], period: { from: "2026-01-15", to: null } });
  assert.equal(gj.ok, true, JSON.stringify(gj).slice(0, 300));
  /** @param {FieldsOut} [over] */
  const propose = (over = {}) => w.duties.proposeFromResponse(laid({ kind: "promise", arisingIn: reply.capSha, quote: reply.cite, obligor: E.clerk,
    performance: "publish the audit response", standard: commitment.id, by: MACHINE }, over));
  /** @param {FieldsOut} [over] */
  const required = (over = {}) => w.duties.proposeFromResponse(laid({ kind: "required_response", arisingIn: report.capSha, quote: report.cite,
    obligor: E.council, performance: "respond to Recommendation R1", standard: gj.id, by: MACHINE }, over));
  return { w, reply, vague, report, commitment: commitment.id, gj: gj.id, propose, required };
}

test("R30 refusals, in order, each writing nothing, with the control landing", () => {
  const { w, reply, vague, report, propose } = responseWorld();
  const before = written(w);
  row(propose({ by: "" }), "DUTY_MEMBER_ACT_ONLY");
  row(propose({ kind: "rumour" }), "RESPONSE_KIND_UNKNOWN");
  row(propose({ kind: undefined }), "RESPONSE_KIND_UNKNOWN");
  row(propose({ arisingIn: SHA("never captured") }), "ARISING_IN_NOT_HELD");
  row(propose({ arisingIn: "not a sha" }), "ARISING_IN_NOT_HELD");
  /* content's extent refusals, then the quote's capture */
  assert.equal(reasonOf(propose({ quote: undefined })), "NO_SHA");
  assert.equal(reasonOf(propose({ quote: { captureSha: reply.capSha } })), "NO_EXTENT");
  const out = propose({ quote: { captureSha: reply.capSha, extent: { kind: "pdf-page", page: 9 } } });
  assert.ok(out && "extent_refusal" in out, JSON.stringify(out).slice(0, 300));
  const extentRefusal = out.extent_refusal;
  assert.deepEqual([out.reason, extentRefusal && typeof extentRefusal === "object" && "code" in extentRefusal ? extentRefusal.code : undefined],
    ["EXTENT_NOT_IN_CAPTURE", "CONTENT_EXTENT_OUT_OF_RANGE"]);
  row(propose({ quote: report.cite }), "RESPONSE_EXTENT_NOT_IN");
  /* a promise's words state one whole date or are kept as written */
  const unread = propose({ arisingIn: vague.capSha, quote: vague.cite });
  row(unread, "PROMISE_DATE_UNREAD");
  assert.ok(unread && "words" in unread && "detail" in unread && typeof unread.detail === "string");
  assert.equal(unread.words, "We will publish it by spring.", "kept as written, never completed");
  assert.ok(unread.detail.includes("by spring"));
  const blank = propose({ quote: { captureSha: reply.capSha, extent: { kind: "pdf-page", page: 1 } } });
  row(blank, "PROMISE_DATE_UNREAD");
  assert.ok(blank && "words" in blank);
  assert.equal(blank.words, null);
  /* the source: a held commitment, of that kind */
  assert.equal(reasonOf(propose({ standard: undefined })), "NO_SUCH_STANDARD");
  assert.equal(reasonOf(propose({ standard: "STD-2026-0099-none" })), "NO_SUCH_STANDARD");
  row(propose({ standard: w.standard() }), "UNKNOWN_SOURCE_KIND");
  /* R1's and R29's refusals apply */
  assert.equal(reasonOf(propose({ obligor: "ENT-2026-0099" })), "NO_SUCH_ENTITY");
  row(propose({ obligor: E.private }), "NOT_ACTING_FOR_PUBLIC");
  row(propose({ performance: "" }), "NO_PERFORMANCE");
  assert.equal(written(w), before, "nothing written");
  const ok = propose();
  assert.equal(ok && "ok" in ok ? ok.ok : undefined, true, JSON.stringify(ok).slice(0, 300));
  const stored = proposed(ok);
  assert.deepEqual([stored.tracked, stored.label.machine_work], [false, true], "a proposal (R2): stored apart, labelled, never tracked");
  const pass = w.duties.recordTransitions({ asOf: AS_OF });
  assert.ok(pass.ok === true, JSON.stringify(pass).slice(0, 300));
  assert.equal(pass.duties_read, 0);
});

test("R30 a promise: commitment basis, its date the quote's whole date, arising in the reply, the quote held as cited; tracked once adopted", () => {
  const { w, reply, commitment, propose } = responseWorld();
  const p = proposed(propose());
  const a = w.duties.adopt({ proposalId: p.proposal_id, clause: "the clerk's reply: by June 30, 2026", by: BOB });
  assert.ok("ok" in a);
  assert.equal(a.ok, true, JSON.stringify(a));
  const d = dutyOf(w.duties.readDuty({ dutyId: idOf(a), viewer: BOB }));
  const time = must(d.time, "a time");
  assert.deepEqual([d.modality, d.obligor, d.performance, d.source, d.trigger, time.basis, d.arising_in],
    ["duty", E.clerk, { act: "publish the audit response" }, { kind: "standard", standard: commitment }, { kind: "date", date: "2026-06-30" }, "commitment", reply.capSha]);
  assert.equal(must(d.response, "a response").kind, "promise");
  const quote = quoteOf(d);
  assert.deepEqual([quote.capture_sha, quote.extent], [reply.capSha, reply.cite.extent]);
  assert.equal(w.content.passageText(quote.content_id), "We will publish the audit response by June 30, 2026.", "the quote, never paraphrased");
  assert.equal(time.citation, quote.content_id);
  const o = at(occurrencesOf(w.duties.occurrencesOf({ dutyId: idOf(a), asOf: "2026-07-02T12:00:00Z", viewer: BOB })));
  const due = heldDue(o);
  assert.deepEqual([due.date, due.basis_kind, due.law_set, o.state], [day("2026-06-30"), "commitment", false, "overdue"]);
  /* R31 answers it with its kind */
  const r = arisen(w.duties.dutiesArisingIn({ captures: [reply.capSha], asOf: AS_OF, viewer: BOB }));
  assert.deepEqual(r.duties.map((x) => x.response_kind), ["promise"]);
  /* a member's own call is a proposal too */
  assert.deepEqual(proposed(propose({ by: CAROL })).label.state, "member_proposed");
});

test("R30 a promise on a standards proposal: adoption refused DUTY_SOURCE_NOT_HELD until that proposal is adopted, then naming the adopted standard", () => {
  const { w, reply, propose } = responseWorld();
  const sp = w.standards.standardPropose({ cite: "Clerk's spoken promise, confirmed in writing", kind: "commitment", issuer: "Town Clerk", text: [reply.contentId],
    why: "the clerk's reply states it", proposer: MACHINE, viewer: MACHINE });
  assert.equal(sp.ok, true, JSON.stringify(sp).slice(0, 300));
  const p = propose({ standard: undefined, standardProposal: sp.proposal.id });
  assert.equal(p && "ok" in p ? p.ok : undefined, true, JSON.stringify(p).slice(0, 300));
  const before = written(w);
  const refused = w.duties.adopt({ proposalId: proposed(p).proposal_id, clause: "the reply", by: BOB });
  row(refused, "DUTY_SOURCE_NOT_HELD");
  assert.ok("standard_proposal" in refused);
  assert.equal(refused.standard_proposal, sp.proposal.id);
  assert.equal(written(w), before, "nothing written");
  /* a duty declared on the pending proposal is refused alike: only a proposal may rest on it */
  row(w.declare({ source: { kind: "standard", standard_proposal: sp.proposal.id }, time: { basis: "commitment" } }), "DUTY_SOURCE_NOT_HELD");
  /* an unknown standards proposal is standards' own answer */
  assert.equal(reasonOf(propose({ standard: undefined, standardProposal: "STDP-2026-0099" })), "STANDARD_NO_SUCH_PROPOSAL");
  /* the member adopts the commitment as a standard; the duty then adopts, naming it */
  const std = w.standards.standardAdopt({ proposal: sp.proposal.id, reason: "the clerk's written reply confirms it", period: { from: "2026-03-03", to: null },
    author: BOB, viewer: BOB });
  assert.equal(std.ok, true, JSON.stringify(std).slice(0, 300));
  const a = w.duties.adopt({ proposalId: proposed(p).proposal_id, clause: "the reply", by: BOB });
  assert.ok("ok" in a);
  assert.equal(a.ok, true, JSON.stringify(a));
  const d = dutyOf(w.duties.readDuty({ dutyId: idOf(a), viewer: BOB }));
  assert.deepEqual(d.source, { kind: "standard", standard: std.id, adopted_from: sp.proposal.id });
  /* proposing on an adopted proposal names its standard at once */
  const again = propose({ standard: undefined, standardProposal: sp.proposal.id });
  const ad = w.duties.adopt({ proposalId: proposed(again).proposal_id, clause: "c", by: BOB });
  assert.equal(must(dutyOf(w.duties.readDuty({ dutyId: idOf(ad), viewer: BOB })).source, "a source").standard, std.id);
  /* a proposal of another kind is refused */
  const pol = w.standards.standardPropose({ cite: "A policy", kind: "policy", text: [reply.contentId], why: "w", proposer: MACHINE, viewer: MACHINE });
  assert.ok(pol.ok === true, JSON.stringify(pol).slice(0, 300));
  row(propose({ standard: undefined, standardProposal: pol.proposal.id }), "UNKNOWN_SOURCE_KIND");
});

test("R30 a promise on a standards proposal fails closed where standards cannot answer whether it was adopted", () => {
  const { w, reply, propose } = responseWorld({ proposalRead: false });
  const sp = w.standards.standardPropose({ cite: "c", kind: "commitment", text: [reply.contentId], why: "w", proposer: MACHINE, viewer: MACHINE });
  assert.ok(sp.ok === true, JSON.stringify(sp).slice(0, 300));
  row(
propose({ standard: undefined, standardProposal: sp.proposal.id }), "DUTY_SOURCE_NOT_HELD");
});

test("R30 a required response: a court source, a rule basis by the governing view's rule for a body answering the report, else undetermined, never defaulted", () => {
  const one = fictionalView({ deadlines: [...fictionalView().deadlines, gjRule("gj_body_comment", 90)] });
  const { w, report, gj, required } = responseWorld({ view: one });
  const before = written(w);
  row(required({ standard: w.standard() }), "UNKNOWN_SOURCE_KIND");
  assert.equal(reasonOf(required({ standard: undefined })), "NO_SUCH_STANDARD");
  const undated = w.sw.declare({ cite: "Undated report", kind: "court", issuer: GJ, text: [report.contentId], period: { from: null, to: null } });
  assert.equal(undated.ok, true, JSON.stringify(undated).slice(0, 300));
  row(required({ standard: undated.id }), "UNKNOWN_TRIGGER");
  row(required({ rule: "no_such_rule" }), "BAD_TIME");
  assert.equal(written(w), before);
  const p = required();
  assert.equal(p && "ok" in p ? p.ok : undefined, true, JSON.stringify(p).slice(0, 300));
  const a = idOf(w.duties.adopt({ proposalId: proposed(p).proposal_id, clause: "the report's Recommendation R1", by: BOB }));
  const d = dutyOf(w.duties.readDuty({ dutyId: a, viewer: BOB }));
  assert.deepEqual([d.source, d.trigger, must(d.time, "a time").basis, must(d.response, "a response").kind, d.arising_in],
    [{ kind: "court", standard: gj }, { kind: "date", date: "2026-01-15" }, "rule", "required_response", report.capSha]);
  const o = at(occurrencesOf(w.duties.occurrencesOf({ dutyId: a, asOf: AS_OF, viewer: BOB })));
  const due = heldDue(o);
  assert.deepEqual([dayOf(due.date), due.basis_kind, due.law_set, due.trace.citation], ["2026-04-15", "rule", true, "Test Penal Code §933(c) (gj_body_comment)"]);
  /* two rules a body owes the report: none chosen, undetermined naming them, unless the call names one */
  const two = fictionalView({ deadlines: [...one.deadlines, gjRule("gj_officer_comment", 60)] });
  w.setView(two);
  const u = at(occurrencesOf(w.duties.occurrencesOf({ dutyId: a, asOf: AS_OF, viewer: BOB })));
  assert.equal(u.state, "undetermined");
  assert.match(whyText(u), /hold 2 deadlines a body owes in response to Test Grand Jury \(gj_body_comment, gj_officer_comment\)/);
  const named = w.duties.adopt({ proposalId: proposed(required({ rule: "gj_officer_comment" })).proposal_id, clause: "c", by: BOB });
  assert.equal(dayOf(heldDue(at(occurrencesOf(w.duties.occurrencesOf({ dutyId: idOf(named), asOf: AS_OF, viewer: BOB })))).date), "2026-03-16");
  /* none: undetermined, never a default */
  w.setView(fictionalView());
  const none = at(occurrencesOf(w.duties.occurrencesOf({ dutyId: a, asOf: AS_OF, viewer: BOB })));
  assert.deepEqual([none.state, "undetermined" in none.due ? none.due.undetermined : undefined], ["undetermined", true]);
  assert.match(whyText(none), /hold no deadline a body owes in response to Test Grand Jury/);
  /* a deadline the group owes, or one another issuer starts, is never the body's */
  w.setView(fictionalView({ deadlines: [gjRule("ours", 5, { owed_by: "group" }), gjRule("theirs", 5, { starter: { role: "Auditor", body: "Auditor" } })] }));
  assert.equal(at(occurrencesOf(w.duties.occurrencesOf({ dutyId: a, asOf: AS_OF, viewer: BOB }))).state, "undetermined");
});

test("R30 the route arm: dutyfromresponse, the stamp from the query", () => {
  const { w, reply, commitment } = responseWorld();
  /** @type {GivenRecord} */
  const body = { kind: "promise", arisingIn: reply.capSha, quote: reply.cite, obligor: E.clerk, performance: "publish it", standard: commitment, by: "member:mallory" };
  const r = proposed(w.ops("by=member:bob&viewer=member:bob", body).dutyfromresponse());
  assert.deepEqual([r.ok, r.label.by], [true, BOB]);
});

/* ---- R5 ---- */

test("R5 the profile deadlines are local-facts.governingView's: a group's confirmed rule governs here; with none the view is combine's", () => {
  const group = fictionalView({ deadlines: fictionalView().deadlines.map((d) => (d.rule === "records_response"
    ? { ...d, amount: 5, profile: "group", basis: "group rule RULE-1, confirmed 2026-02-01" } : d)) });
  let governing = group;
  /** @type {LocalFactsServices} */
  const localFacts = { governingView: () => governing };
  const w = world({ deps: { view: null, localFacts } });
  const a = w.declare();
  const due = () => heldDue(at(occurrencesOf(w.duties.occurrencesOf({ dutyId: idOf(a), asOf: AS_OF, viewer: BOB }))));
  assert.equal(dayOf(due().date), "2026-02-09", "the group's 5 days (02-07 a Saturday, rolled)");
  governing = fictionalView();
  assert.equal(dayOf(due().date), "2026-02-12", "the profile's 10 days");
  /* proposeFromRule reads the same view */
  /** @type {Deadline[]} */
  const noDeadlines = [];
  governing = { ...group, deadlines: noDeadlines };
  assert.equal(reasonOf(w.duties.proposeFromRule({ rule: "records_response", office: E.clerk, by: MACHINE })), "BAD_TIME");
  /* a view that throws or answers nothing settles nothing */
  localFacts.governingView = () => { throw new Error("down"); };
  assert.equal(at(occurrencesOf(w.duties.occurrencesOf({ dutyId: idOf(a), asOf: AS_OF, viewer: BOB }))).state, "undetermined");
  /* by default, duties reaches local-facts on its own host */
  const real = world({ deps: { view: null } });
  assert.equal(real.duties.localFacts instanceof LocalFacts, true, "LocalFacts");
});

test("R5 over the real local-facts: a group rule a member drafts and another confirms governs a duty's due date; withdrawn, it no longer does", () => {
  const w = world({ deps: { view: null } });
  const lf = w.duties.localFacts;
  assert.ok(lf instanceof LocalFacts, "local-facts on its own host");
  assert.equal(typeof lf.governingView, "function");
  const RULE = { rule: "group_notice", applies_to: "bylaw_complaint", units: "days", amount: 3, count: "calendar", starts: "act", citation: "Test Bylaw § 10", effective_from: "2026-01-01" };
  const a = w.declare({ trigger: { kind: "date", date: "2026-02-02" }, time: { basis: "rule", rule: RULE.rule, applies_to: RULE.applies_to } });
  assert.ok("ok" in a);
  assert.equal(a.ok, true, JSON.stringify(a));
  const occ = () => at(occurrencesOf(w.duties.occurrencesOf({ dutyId: idOf(a), asOf: AS_OF, viewer: BOB })));
  assert.match(whyText(occ()), /hold no rule group_notice for bylaw_complaint/, "no group rule yet: the profiles' view, which holds none");
  const bylaw = w.passage("bylaw");
  const d = lf.ruleDraft({ section: "deadlines", entry: RULE, source: { captureSha: bylaw.capSha, extent: { kind: "pdf-page", page: 0 } },
                           reason: "the bylaw's own text", by: BOB, viewer: BOB });
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  assert.equal(occ().state, "undetermined", "a drafted rule does not govern");
  const c = lf.ruleConfirm({ rule: d.rule, by: CAROL, viewer: CAROL });
  assert.equal(c.ok, true, JSON.stringify(c).slice(0, 300));
  const o = occ();
  const due = heldDue(o);
  assert.equal(dayOf(due.date), "2026-02-05", "the team's confirmed rule governs here");
  assert.equal(due.basis_kind, "rule");
  assert.equal(due.trace.citation, "Test Bylaw § 10");
  assert.equal(lf.ruleWithdraw({ rule: d.rule, reason: "superseded", by: BOB, viewer: BOB }).ok, true);
  assert.equal(occ().state, "undetermined", "a withdrawn rule leaves the view");
  /* with no group rule, the view duties reads is combine's */
  const gv = lf.governingView();
  assert.equal(gv.ok, true);
  assert.deepEqual(w.duties.view(), gv.view);
});
