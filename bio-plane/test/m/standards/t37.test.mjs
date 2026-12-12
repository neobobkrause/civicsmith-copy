/* standards: T37's binding through an adoption (R43 as written, read with R20, R40 and R51; T37-35, N769, K2150). An
   adoption by a body puts a standard in force on it only while the adopted version is itself in force on the date.
   Driven at the module's interface over the test profile (`test-port-ellery`). */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, V, REASON } from "./fixture.mjs";
import { WORD } from "./words.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { StandardDeclared, StandardRecorded, AdoptionRecorded } from "../../../src/standards/index.mjs" */

const PAGE0 = { kind: "pdf-page", page: 0 };
const MHS = "MHS 101-2020 edition";
/** The standard a declaration recorded; a refusal fails the test, as reading the standard would.
 *  @param {StandardDeclared} r @returns {StandardRecorded} */
const held = (r) => (r.ok ? r : assert.fail(JSON.stringify(r).slice(0, 300)));
/** The adoption an adoptionRecord recorded; a refusal fails the test, as reading the adoption would.
 *  @param {AdoptionRecorded} r */
const adoptionOf = (r) => (r.ok ? r.adoption : assert.fail(JSON.stringify(r).slice(0, 300)));

/* a body (an entity), its adopting ordinance, and an adoption of `standard` by it from `from` */
/** @param {World<StandardDeclared>} w */
function adopter(w) {
  const body = w.entity("Port Ellery Selectboard");
  const at = w.passage().contentId;
  const act = held(w.declare({ cite: "PEBL § 80", text: [at], issuer: body })).id;
  /** @param {string} standard @param {string | {event: string, edge: string}} from @param {string} [edition] */
  const adopt = (standard, from, edition = "2020") =>
    w.s.adoptionRecord({ standard, act, edition, from, mode: "by_reference", citation: at, reason: REASON, author: V("bob"),
                         viewer: V("bob") });
  return { body, adopt };
}

test("R43 R20 an adopted standard binds the body only while its version is in force: adopted, then ended, it binds no longer (not_in_force after its stated end, never binds); before the adoption a standard is a benchmark", () => {
  const w = seeded();
  const { body, adopt } = adopter(w);
  const std = held(w.declare({ cite: MHS, kind: "standard", issuer: "MHSI", period: { from: "2020-01-01", to: "2025-12-31" } })).id;
  const a = adopt(std, "2022-01-01");
  assert.equal(a.ok, true, JSON.stringify(a).slice(0, 300));
  const b = (/** @type {string} */ date) => {
    const r = w.s.bindsAt({ standard: std, body, date, viewer: V("carol") });
    if (!r.ok) assert.fail(JSON.stringify(r).slice(0, 300));
    return r;
  };
  assert.equal(b("2021-06-01").state, "benchmark", "before the adoption");
  const on = b("2024-06-01");
  assert.equal(on.state, "binds");
  assert.match(on.why, new RegExp(`adopted it \\(${a.adoption.id}\\), effective 2022-01-01, and it is in force on 2024-06-01`));
  assert.ok(on.rests_on.some((x) => ("adoption" in x ? x.adoption : undefined) === a.adoption.id), "names the adoption it rests on");
  assert.equal(b("2025-12-31").state, "binds", "the last day of its period");
  /* adopted, then ended: the version is not in force, so the adoption no longer puts it in force */
  const ended = b("2026-01-01");
  const at = w.s.inForceAt({ standard: std, date: "2026-01-01" });
  if (!at.ok) assert.fail(JSON.stringify(at).slice(0, 300));
  assert.equal(at.state, "not_in_force");
  assert.equal(ended.state, "benchmark", "a standard kind nothing puts in force is a benchmark, never binding");
  if (!("says" in ended)) assert.fail(JSON.stringify(ended).slice(0, 300));
  assert.equal(ended.says.binding, WORD("standard.binding.benchmark", { body: "Port Ellery Selectboard" }));
  assert.ok(ended.rests_on.some((x) => ("adoption" in x ? x.adoption : undefined) === a.adoption.id));
  /* an adopted ordinance (a law kind) that has ended is undetermined as to binding, never a benchmark and never binds */
  const law = held(w.declare({ cite: "PEBL § 90", issuer: "State", period: { from: "2020-01-01", to: "2023-12-31" } })).id;
  assert.equal(adopt(law, "2021-01-01").ok, true);
  const lb = (/** @type {string} */ date) => {
    const r = w.s.bindsAt({ standard: law, body, date, viewer: V("carol") });
    if (!r.ok) assert.fail(JSON.stringify(r).slice(0, 300));
    return r.state;
  };
  assert.deepEqual([lb("2022-01-01"), lb("2024-01-01")], ["binds", "undetermined"]);
  /* an adoption whose start is not read: undetermined, never binds */
  const nowhen = w.event();
  const std2 = held(w.declare({ cite: "MHS 202", kind: "standard", issuer: "MHSI", period: { from: "2020-01-01", to: "2030-12-31" } })).id;
  assert.equal(adopt(std2, { event: nowhen, edge: "start" }).ok, true);
  const unread = w.s.bindsAt({ standard: std2, body, date: "2025-01-01" });
  if (!unread.ok) assert.fail(JSON.stringify(unread).slice(0, 300));
  assert.equal(unread.state, "undetermined");
});

test("R43 R51 adopted with a recorded through, the standard binds up to through and is undetermined after it (no end is stated, never not_in_force or binds); a withdrawn record counts for nothing", () => {
  const w = seeded();
  const { body, adopt } = adopter(w);
  const std = held(w.declare({ cite: MHS, kind: "standard", issuer: "MHSI", period: { from: "2020-01-01", to: null } })).id;
  assert.equal(adopt(std, "2022-01-01").ok, true);
  const src = w.passage("portal", { address: "https://ex.org/portal", retrieved: "2026-09-01T18:00:00Z" });
  const rec = w.s.inForceThroughRecord({ standard: std, through: "2026-09-01", source: { captureSha: src.capSha, extent: PAGE0 },
                                         reason: REASON, author: V("bob"), viewer: V("bob") });
  assert.equal(rec.ok, true, JSON.stringify(rec).slice(0, 300));
  const b = (/** @type {string} */ date) => {
    const r = w.s.bindsAt({ standard: std, body, date, viewer: V("carol") });
    if (!r.ok) assert.fail(JSON.stringify(r).slice(0, 300));
    return r;
  };
  const on = b("2026-09-01");
  assert.equal(on.state, "binds");
  assert.ok(on.why.includes(WORD("standard.inforce.known", { through: "2026-09-01", author: "bob",
    source: WORD("standard.source.capture", { capture: src.capSha.slice(0, 12), extent: "page 1" }) })), "names the record it rests on");
  assert.equal(b("2022-01-01").state, "binds");
  const after = b("2026-09-02");
  assert.equal(after.state, "undetermined", "after through");
  assert.match(after.why, /does not state when it ceased to be in force/);
  assert.equal(b("2021-12-31").state, "benchmark", "before the adoption");
  w.s.inForceThroughWithdraw({ record: rec.record.id, reason: REASON, author: V("bob") });
  assert.equal(b("2026-09-01").state, "undetermined", "the record withdrawn");
});

test("R43 R20 adopted with no end stated and no record of it in force, whether the standard binds is undetermined, never binds by default, naming the adoption and why", () => {
  const w = seeded();
  const { body, adopt } = adopter(w);
  const std = held(w.declare({ cite: MHS, kind: "standard", issuer: "MHSI", period: { from: "2020-01-01", to: null } })).id;
  const a = adopt(std, "2022-01-01");
  if (!a.ok) assert.fail(JSON.stringify(a).slice(0, 300));
  const r = w.s.bindsAt({ standard: std, body, date: "2024-06-01", viewer: V("carol") });
  if (!r.ok) assert.fail(JSON.stringify(r).slice(0, 300));
  assert.equal(r.state, "undetermined");
  assert.match(r.why, new RegExp(`adopted it \\(${a.adoption.id}\\), effective 2022-01-01, and the record does not state when it ceased`));
  assert.ok(r.rests_on.some((x) => ("adoption" in x ? x.adoption : undefined) === a.adoption.id));
  if (!("says" in r)) assert.fail(JSON.stringify(r).slice(0, 300));
  assert.notEqual(r.says.binding, WORD("standard.binding.binds", { body: "Port Ellery Selectboard" }));
  /* no start stated either: still undetermined */
  const open = held(w.declare({ cite: "MHS 303", kind: "standard", issuer: "MHSI", period: { from: null, to: null } })).id;
  assert.equal(adopt(open, "2022-01-01").ok, true);
  const unstarted = w.s.bindsAt({ standard: open, body, date: "2024-06-01" });
  if (!unstarted.ok) assert.fail(JSON.stringify(unstarted).slice(0, 300));
  assert.equal(unstarted.state, "undetermined");
});

test("R43 R20 an imposition binds only while both the imposing law and the imposed standard are in force: imposed, then the standard ended, it binds no longer; the standard's end not stated, undetermined", () => {
  const w = seeded();
  const body = w.entity("Port Ellery Selectboard");
  const lawText = w.passage().contentId;
  const law = held(w.declare({ cite: "PEBL § 70", text: [lawText], issuer: "State", period: { from: "2020-01-01", to: "2040-12-31" } })).id;
  const impose = (/** @type {string} */ standard) => w.s.impositionRecord({ standard, body, law, citation: lawText, reason: REASON, author: V("bob"), viewer: V("bob") });
  const ended = held(w.declare({ cite: "Some Code § 4", kind: "statute", issuer: "State", period: { from: "2020-01-01", to: "2024-12-31" } })).id;
  assert.equal(impose(ended).ok, true);
  /** @param {string} standard @param {string} date */
  const b = (standard, date) => {
    const r = w.s.bindsAt({ standard, body, date, viewer: V("carol") });
    if (!r.ok) assert.fail(JSON.stringify(r).slice(0, 300));
    return r;
  };
  const on = b(ended, "2024-06-01");
  assert.equal(on.state, "binds");
  assert.ok(on.rests_on.some((x) => ("law" in x ? x.law : undefined) === law));
  assert.equal(b(ended, "2025-06-01").state, "undetermined", "a law nothing puts in force: undetermined, never binds");
  const policy = held(w.declare({ cite: "Board Rule A12", kind: "policy", issuer: "Marlow Schools Board", period: { from: "2020-01-01", to: "2024-12-31" } })).id;
  assert.equal(impose(policy).ok, true);
  assert.deepEqual([b(policy, "2024-06-01").state, b(policy, "2025-06-01").state], ["binds", "benchmark"]);
  const open = held(w.declare({ cite: "Board Rule B7", kind: "policy", issuer: "Marlow Schools Board", period: { from: "2020-01-01", to: null } })).id;
  assert.equal(impose(open).ok, true);
  const u = b(open, "2025-06-01");
  assert.equal(u.state, "undetermined");
  assert.match(u.why, new RegExp(`${law} imposes it, and the record does not state when it ceased`));
});

test("R43 R20 an incorporated standard binds only while its own version is in force: incorporated by a binding standard, then ended, it binds no longer; its end not stated, undetermined", () => {
  const w = seeded();
  const body = w.entity("Port Ellery Selectboard");
  const bt = w.passage().contentId;
  const own = held(w.declare({ cite: "PEBL § 30", text: [bt], issuer: body, period: { from: "2020-01-01", to: "2040-12-31" } })).id;
  const ended = held(w.declare({ cite: MHS, kind: "standard", issuer: "MHSI", period: { from: "2020-01-01", to: "2024-12-31" } })).id;
  const open = held(w.declare({ cite: "MHS 404", kind: "standard", issuer: "MHSI", period: { from: "2020-01-01", to: null } })).id;
  for (const to of [ended, open])
    assert.equal(w.s.lawRelate({ type: "incorporates", from: own, to, citation: bt, edition: "2020", reason: REASON, author: V("bob") }).ok, true);
  /** @param {string} standard @param {string} date */
  const b = (standard, date) => {
    const r = w.s.bindsAt({ standard, body, date, viewer: V("carol") });
    if (!r.ok) assert.fail(JSON.stringify(r).slice(0, 300));
    return r;
  };
  const on = b(ended, "2024-06-01");
  assert.equal(on.state, "binds");
  assert.ok(on.rests_on.some((x) => ("incorporated_by" in x ? x.incorporated_by : undefined) === own));
  assert.equal(b(ended, "2025-06-01").state, "benchmark", "the incorporated version ended");
  const u = b(open, "2025-06-01");
  assert.equal(u.state, "undetermined");
  assert.match(u.why, new RegExp(`${own} incorporates it and binds .*, and the record does not state when it ceased`));
});

test("R40 R43 an adoption whose act is an event stores the body: the one entity the event concerns or has as decider; that body's adoption binds while the version is in force and editionInForce reads it; an event naming two bodies, or none, stores none", () => {
  const w = seeded();
  const body = w.entity("Port Ellery Selectboard"), other = w.entity("Marlow Schools Board");
  const p = w.passage();
  const meeting = (/** @type {string[]} */ concerns) => {
    const e = (w.events ?? assert.fail("seeded() wires events")).createEvent({ kind: "meeting", concerns, attestations: [{ testimony: "I was there.", value: "2022-01-01" }], by: V("bob") });
    assert.equal(e.ok, true, JSON.stringify(e).slice(0, 300));
    return e.event_id;
  };
  const std = held(w.declare({ cite: MHS, kind: "standard", issuer: "MHSI", period: { from: "2020-01-01", to: "2025-12-31" } })).id;
  const adopt = (/** @type {string} */ act) => w.s.adoptionRecord({ standard: std, act, edition: "2020", from: "2022-01-01", mode: "by_reference",
                                              citation: p.contentId, reason: REASON, author: V("bob"), viewer: V("bob") });
  const a = adopt(meeting([body]));
  assert.equal(a.ok, true, JSON.stringify(a).slice(0, 300));
  assert.equal(a.adoption.body, body);
  const b = (/** @type {string} */ date) => {
    const r = w.s.bindsAt({ standard: std, body, date, viewer: V("carol") });
    if (!r.ok) assert.fail(JSON.stringify(r).slice(0, 300));
    return r.state;
  };
  assert.deepEqual([b("2021-06-01"), b("2024-06-01"), b("2026-06-01")], ["benchmark", "binds", "benchmark"]);
  const edition = () => {
    const r = w.s.editionInForce({ standard: std, body, date: "2024-06-01" });
    if (!r.ok || !("adoption" in r)) assert.fail(JSON.stringify(r).slice(0, 300));
    return r;
  };
  assert.deepEqual([edition().state, edition().adoption.id], ["in_force", a.adoption.id]);
  assert.equal(adoptionOf(adopt(meeting([body, other]))).body, null, "two bodies: none guessed");
  assert.equal(adoptionOf(adopt(meeting([]))).body, null, "none");
});
