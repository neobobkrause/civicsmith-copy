/* standards: in force at a date (R7 as R20's alias, R8, R20; T33-31, K1446, Choices 18; `measures-T33/time-law.md` §4).
   `events` is a provider the test controls, as events' `readEvent` answers (events R9, R26). */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, V, REASON } from "./fixture.mjs";
import { IN_FORCE_STATES } from "../../../src/standards/index.mjs";
/** @import { Standards, StandardDeclared, Why } from "../../../src/standards/index.mjs" */
/* K3992's events stand-ins give the found event's `when` at the top, a shape standards' code reads beside events' stated
   one; events states only its own, so the stand-ins are left unstated (ARCH #81). */
const unstated = (v) => v;
/** What these tests ask R20 of a standard or an instrument key. @typedef {{standard?: string, key?: string, portion?: string, date: string, viewer?: string}} AtArgs */

/** The instance the world built: `seeded()` always builds it. @param {{s: Standards | null}} w @returns {Standards} */
const built = (w) => w.s ?? assert.fail("seeded() builds the instance");
/** A declared standard's id; a refusal fails the test, as asking R20 of no standard would. @param {StandardDeclared} r @returns {string} */
const idOf = (r) => (r.ok ? r.id : assert.fail(`standardDeclare answers: ${JSON.stringify(r).slice(0, 300)}`));
/** An answer's why as a sentence; a keyed reason fails the test, as matching it would. @param {Why} why @returns {string} */
const sentence = (why) => (typeof why === "string" ? why : assert.fail(`a sentence, not ${JSON.stringify(why)}`));
/** R20's answer where the module answers: a refusal fails the test here. @param {{s: Standards | null}} w @param {AtArgs} args */
const inForceAt = (w, args) => {
  const r = built(w).inForceAt(args);
  if (!r.ok) return assert.fail(`inForceAt answers ${JSON.stringify(args)}: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** A refusal's reason, where the answer is one. @param {object} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** The versions an answer names, where it names them. @param {object} r */
const versionsOf = (r) => ("versions" in r ? r.versions : undefined);
/** The relations a version is bounded by, where it names them. @param {object | null} v */
const boundByOf = (v) => (v && "bound_by" in v ? v.bound_by : undefined);

/** An event id the record does not hold. @param {string} s @returns {string} */
const EV = (s) => `EVT-2026-${s.padEnd(16, "0").slice(0, 16)}`;

test("R20 inForceAt for one standard answers {state, why, standard, version} through civil-time.validAt over its period: a bound given as an enactment event is read from the event's when; an event with no when, a band, one not held or no events module wired answers undetermined with why; never a default; it writes nothing and never throws", () => {
  const w = seeded();
  const ev = { enact: w.event({ value: "2020-03-01" }), repeal: w.event({ value: { value: "2024-06-30T10:00", precision: "minute", zone: "UTC" } }),
               nowhen: w.event(), band: w.event({ value: { value: "2020-03", precision: "edtf", zone: "UTC" } }), absent: EV("absent") };
  const plain = idOf(w.declare({ period: { from: "2020-01-01", to: "2020-12-31" } }));
  const byEvent = idOf(w.declare({ period: { from: null, to: null },
                              period_basis: { from: { event: ev.enact, edge: "start" }, to: { event: ev.repeal, edge: "end" } } }));
  const before = w.snapshot();
  const r = inForceAt(w, { standard: plain, date: "2020-06-01" });
  if (!r.version) return assert.fail("the standard's version is answered");
  assert.deepEqual([r.ok, r.state, r.standard, r.version.from, r.version.to], [true, "in_force", plain, "2020-01-01", "2020-12-31"]);
  assert.equal(inForceAt(w, { standard: plain, date: "2021-01-01" }).state, "not_in_force");
  assert.deepEqual(["2020-02-29", "2020-03-01", "2024-06-30", "2024-07-01"].map((date) => inForceAt(w, { standard: byEvent, date }).state),
                   ["not_in_force", "in_force", "in_force", "not_in_force"], "the events' days bound the period");
  assert.match(sentence(inForceAt(w, { standard: byEvent, date: "2022-01-01" }).why), /2020-03-01 to 2024-06-30/);
  assert.deepEqual(w.snapshot(), before, "the reads write nothing");
  for (const [e, says] of [[ev.nowhen, /no when the record can read/], [ev.band, /a band/], [ev.absent, /not held, or may not be read/]]) {
    const s = idOf(w.declare({ period: null, period_basis: { from: { event: e, edge: "start" } } }));
    const a = inForceAt(w, { standard: s, date: "2022-01-01" });
    assert.equal(a.state, "undetermined", e);
    assert.match(sentence(a.why), says, e);
  }
  /* no events module wired: an event bound is undetermined, saying so */
  const bare = seeded({ events: "none" });
  const s = idOf(bare.declare({ period: null, period_basis: { from: { event: ev.enact, edge: "start" } } }));
  assert.match(sentence(inForceAt(bare, { standard: s, date: "2022-01-01" }).why), /events module is not wired/);
  /* refusals and robustness */
  assert.equal(reasonOf(built(w).inForceAt({ date: "2020-01-01" })), "STANDARD_NO_ID");
  assert.equal(reasonOf(built(w).inForceAt({ standard: plain, date: "2020-02-30" })), "STANDARD_DATE_INVALID");
  assert.equal(reasonOf(built(w).inForceAt({ standard: "STD-2026-9999-x", date: "2020-01-01" })), "NO_SUCH_STANDARD");
  assert.equal(reasonOf(built(w).inForceAt({ standard: plain, date: "2020-01-01", viewer: "nobody" })), "NO_SUCH_STANDARD", "a viewer naming no member");
  for (const args of [undefined, null, {}, { key: 7, date: 7 }, { standard: {}, date: "x" }]) assert.doesNotThrow(() => built(w).inForceAt(args ?? undefined));
});

test("R20 with an instrument key, the version whose period covers the date answers; two versions both covering it, or none deciding it, answer undetermined naming them (never the later preferred); every version excluding it answers not_in_force; a portion narrows to its versions", () => {
  const w = seeded();
  const t = w.passage().contentId;
  const v1 = idOf(w.declare({ text: [t], period: { from: "2010-01-01", to: "2019-12-31" }, portion: { path: "12(a)", content_id: t } }));
  const v2 = idOf(w.declare({ text: [t], period: { from: "2020-01-01", to: "2029-12-31" }, portion: { path: "12(a)", content_id: t } }));
  const key = "/eli/xx-port-ellery/selectboard/12";
  /** @param {string} date @param {{portion?: string}} [extra] */
  const at = (date, extra = {}) => {
    const { portion } = extra;
    return portion === undefined ? inForceAt(w, { key, date }) : inForceAt(w, { key, date, portion });
  };
  assert.deepEqual([at("2015-06-01").state, at("2015-06-01").standard], ["in_force", v1]);
  assert.deepEqual([at("2025-06-01").state, at("2025-06-01").standard], ["in_force", v2]);
  assert.deepEqual([at("2009-06-01").state, at("2035-01-01").state], ["not_in_force", "not_in_force"]);
  assert.deepEqual(versionsOf(at("2009-06-01")), [v1, v2]);
  assert.equal(at("2015-06-01", { portion: "12(a)" }).standard, v1);
  assert.match(sentence(at("2015-06-01", { portion: "12(b)" }).why), /no version .* is held/);
  /* a third version overlapping the second: both cover 2025, none preferred */
  const v3 = idOf(w.declare({ text: [t], period: { from: "2024-01-01", to: "2026-12-31" } }));
  const both = at("2025-06-01");
  assert.equal(both.state, "undetermined");
  assert.deepEqual(versionsOf(both), [v2, v3]);
  assert.match(sentence(both.why), /each cover 2025-06-01; none is preferred/);
  const v4 = idOf(w.declare({ text: [t], period: { from: "2032-01-01", to: null } }));
  assert.equal(at("2035-01-01").state, "undetermined", "a version with no end does not decide a later date");
  assert.match(sentence(at("2035-01-01").why), new RegExp(`no held version decides 2035-01-01: ${v4}`));
  assert.match(sentence(inForceAt(w, { key: "/eli/xx-port-ellery/selectboard/99", date: "2020-01-01" }).why), /no version/);
});

test("R20 an adopted temporal relation bounds the period of the version it amends, repeals, renumbers or recodifies at its effective date (the day before), naming it; a withdrawn one bounds nothing; an effective event is read from its when", () => {
  const w = seeded();
  const act = w.event({ value: "2022-07-01", kind: "enactment" });
  const oldText = w.passage().contentId, amending = w.passage().contentId;
  const old = idOf(w.declare({ text: [oldText], period: { from: "2010-01-01", to: null } }));
  const neu = idOf(w.declare({ cite: "PEBL § 40", text: [amending], period: { from: "2020-01-01", to: null } }));
  assert.equal(inForceAt(w, { standard: old, date: "2021-01-01" }).state, "undetermined", "no end stated");
  const rel = built(w).lawRelate({ type: "amends", from: neu, to: old, citation: amending, effective: "2020-01-01", reason: REASON,
                              author: V("bob"), viewer: V("bob") });
  assert.equal(rel.ok, true, JSON.stringify(rel).slice(0, 300));
  const after = inForceAt(w, { standard: old, date: "2021-01-01" });
  assert.equal(after.state, "not_in_force");
  assert.match(sentence(after.why), new RegExp(`bounded by ${rel.relation.id}`));
  assert.deepEqual(boundByOf(after.version), [{ relation: rel.relation.id, type: "amends", effective: "2020-01-01" }]);
  assert.equal(inForceAt(w, { standard: old, date: "2019-12-31" }).state, "in_force", "through the day before");
  /* a referential relation bounds nothing */
  const ref = built(w).lawRelate({ type: "refers_to", from: neu, to: old, citation: amending, reason: REASON, author: V("bob"), viewer: V("bob") });
  assert.equal(ref.ok, true);
  /* withdrawn: the period is as stated again */
  built(w).lawWithdraw({ relation: rel.relation.id, reason: "recorded against the wrong section", author: V("carol") });
  assert.equal(inForceAt(w, { standard: old, date: "2021-01-01" }).state, "undetermined");
  /* an effective enactment event */
  built(w).lawRelate({ type: "repeals", from: neu, to: old, citation: amending, effective: { event: act, edge: "start" },
                  reason: REASON, author: V("bob"), viewer: V("bob") });
  assert.deepEqual(["2022-06-30", "2022-07-01"].map((date) => inForceAt(w, { standard: old, date }).state), ["in_force", "not_in_force"]);
});

test("R20 a date after a codifier copy's current_through with no later version held answers undetermined, \"versions after <current_through> not held\" (codifier lag), never in_force; a later version held, an official copy, or a date within it is answered as its period says", () => {
  const w = seeded();
  const t = w.passage().contentId, banner = w.passage().contentId;
  const cod = idOf(w.declare({ text: [t], copy: "codifier", current_through: { date: "2025-06-30", basis: banner },
                          period: { from: "2010-01-01", to: "2030-12-31" } }));
  const lag = inForceAt(w, { standard: cod, date: "2026-01-01" });
  assert.equal(lag.state, "undetermined");
  assert.match(sentence(lag.why), /versions after 2025-06-30 not held/);
  assert.equal(inForceAt(w, { standard: cod, date: "2025-06-30" }).state, "in_force", "within what the copy speaks for");
  assert.equal(inForceAt(w, { standard: cod, date: "2031-01-01" }).state, "not_in_force", "a stated end still excludes");
  const off = idOf(w.declare({ text: [t], copy: "official", current_through: { date: "2025-06-30", basis: banner },
                          cite: "PEBL § 77", period: { from: "2010-01-01", to: "2030-12-31" } }));
  assert.equal(inForceAt(w, { standard: off, date: "2026-01-01" }).state, "in_force", "an official copy carries no lag");
  /* a later version of the same instrument held: no lag */
  w.declare({ text: [t], period: { from: "2025-07-01", to: null } });
  assert.equal(inForceAt(w, { standard: cod, date: "2026-01-01" }).state, "in_force");
});

test("R7 inForce is R20's alias: for every case it answers exactly inForceAt's state and why, in the shape its callers read ({ok, id, date, state, why}); its refusals unchanged", () => {
  const w = seeded();
  const e = w.event({ value: "2021-05-05" });
  const ids = [idOf(w.declare({ period: { from: "2020-01-01", to: "2020-12-31" } })), idOf(w.declare({ period: { from: "2020-01-01", to: null } })),
               idOf(w.declare({ period: null })), idOf(w.declare({ period: null, period_basis: { from: { event: e, edge: "start" } } }))];
  for (const id of ids)
    for (const date of ["2019-01-01", "2020-06-01", "2021-05-05", "2030-01-01"]) {
      const a = built(w).inForce(id, date), b = inForceAt(w, { standard: id, date });
      assert.deepEqual(a, { ok: true, id, date, state: b.state, why: b.why }, `${id} ${date}`);
      assert.ok(IN_FORCE_STATES.includes(a.state));
    }
  assert.equal(reasonOf(built(w).inForce(ids[0], "2020-13-01")), "STANDARD_DATE_INVALID");
  assert.equal(reasonOf(built(w).inForce("", "2020-01-01")), "STANDARD_NO_ID");
});

test("R8 with at, standardsIn carries R7's answer, relations and event bounds included, leaves out the ones not in force and still fills its page exactly", () => {
  const w = seeded();
  const t = w.passage().contentId, amend = w.passage().contentId;
  /** @type {string[]} */
  const ids = [];
  for (let i = 0; i < 6; i++) ids.push(idOf(w.declare({ cite: `PEBL § ${i + 1}`, text: [t, amend], period: { from: "2010-01-01", to: null } })));
  /* the first three amended away before 2021 */
  for (const old of ids.slice(0, 3))
    assert.equal(built(w).lawRelate({ type: "repeals", from: ids[5], to: old, citation: amend, effective: "2020-01-01", reason: REASON,
                                 author: V("bob"), viewer: V("bob") }).ok, true);
  const page = built(w).standardsIn({ viewer: V("carol"), at: "2021-01-01", limit: 2 });
  if (!page.ok) return assert.fail(`standardsIn answers: ${JSON.stringify(page).slice(0, 300)}`);
  assert.deepEqual(page.items.map(/** @param {{id: string}} x */ (x) => x.id), ids.slice(3, 5));
  assert.deepEqual([page.count, page.truncated, page.cursor], [2, true, ids[4]]);
  assert.ok(page.items.every((x) => x.in_force?.state === "undetermined"));
  const rest = built(w).standardsIn({ viewer: V("carol"), at: "2021-01-01", limit: 2, after: page.cursor ?? assert.fail("the page names where it ends") });
  if (!rest.ok) return assert.fail(`standardsIn answers: ${JSON.stringify(rest).slice(0, 300)}`);
  assert.deepEqual([rest.items.map(/** @param {{id: string}} x */ (x) => x.id), rest.truncated], [[ids[5]], false]);
  const all = built(w).standardsIn({ viewer: V("carol"), at: "2015-01-01" });
  if (!all.ok) return assert.fail(`standardsIn answers: ${JSON.stringify(all).slice(0, 300)}`);
  assert.equal(all.count, 6);
});

test("K3992 a reason events gives as {key, vars} reaches inForceAt as given, never String()-ed: an event bound with no readable when answers undetermined with that reason; a string reason still reads as its sentence", () => {
  const keyed = { key: "events.why.keyed_test", vars: { n: "1" } };
  const fake = { readEvent: () => ({ ok: true, found: true, when: { undetermined: true, why: keyed } }) };
  const w = seeded({ events: unstated(fake) });
  const s = idOf(w.declare({ period: null, period_basis: { from: { event: EV("keyed"), edge: "start" } } }));
  const a = inForceAt(w, { standard: s, date: "2022-01-01" });
  assert.equal(a.state, "undetermined");
  assert.deepEqual(a.why, keyed, "the reason as given");
  const b = seeded({ events: unstated({ readEvent: () => ({ ok: true, found: true, when: { undetermined: true, why: "a plain reason" } }) }) });
  const t = idOf(b.declare({ period: null, period_basis: { from: { event: EV("plain"), edge: "start" } } }));
  assert.match(sentence(inForceAt(b, { standard: t, date: "2022-01-01" }).why), /a plain reason/);
});
