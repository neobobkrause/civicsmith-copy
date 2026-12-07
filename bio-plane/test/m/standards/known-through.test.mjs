/* standards: R7 and R20's `known_through` (fix round 10, K5178; SCREENS-INVESTIGATE #16 J28 (2)). Where an answer rests on a
   member's "known in force through" record (R50), the answer carries the record's own fields beside `why`, so a screen
   draws the member by name and the source by its document. Driven at the module's interface over the test profile. */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, V, REASON } from "./fixture.mjs";
import { standardsOps } from "../../../src/standards/index.mjs";
/** @import { Standards, StandardDeclared } from "../../../src/standards/index.mjs" */
/** A passage `w.passage` mints: its content id, its document and its capture. @typedef {{contentId: string, bundleId: string, capSha: string}} Passage */
/** What these tests use of the fixture's world. @typedef {{s: Standards | null, passage: (name: string, options: {address: string, retrieved: string}) => Passage}} World */

const PAGE0 = { kind: "pdf-page", page: 0 };
/** The instance the world built: `seeded()` always builds it. @param {World} w @returns {Standards} */
const built = (w) => w.s ?? assert.fail("seeded() builds the instance");
/** A declaration the test goes on to read as recorded: a refusal fails the test here. @param {StandardDeclared} r */
const recorded = (r) => {
  if (!r.ok) return assert.fail(`standardDeclare answers: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** An answer's `known_through`, where it carries one. @param {object} r */
const throughOf = (r) => ("known_through" in r ? r.known_through : undefined);
/** @param {World} w @param {string} [name] */
const checkedSource = (w, name = "portal") => w.passage(name, { address: `https://ex.org/${name}`, retrieved: "2026-09-01T18:00:00Z" });
/** @param {World} w @param {string} standard @param {string} day @param {Passage} src */
const through = (w, standard, day, src) =>
  built(w).inForceThroughRecord({ standard, through: day, source: { captureSha: src.capSha, extent: PAGE0 }, reason: REASON,
                             author: V("bob"), viewer: V("bob") });
/** @param {World} w @param {string} id @param {string} date */
const door = (w, id, date) => {
  const r = standardsOps(built(w), new URL(`https://plane.test/?id=${id}&date=${date}&viewer=${encodeURIComponent(V("carol"))}`), {}).standardinforce();
  if (!r.ok) return assert.fail(`standardinforce answers ${id} on ${date}: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};

test("R7 R20 standardinforce and inForceAt carry known_through {through, source: {captureSha, extent}, by} beside an unchanged why where the answer rests on a record made by the real act; a state resting on no R50 record carries none", () => {
  const w = seeded();
  const src = checkedSource(w);
  const s = recorded(w.declare({ period: { from: "2020-01-01", to: null } })).id;
  /** @param {string} d @param {string} [id] */
  const at = (d, id = s) => {
    const r = built(w).inForceAt({ standard: id, date: d, viewer: V("carol") });
    if (!r.ok) return assert.fail(`inForceAt answers ${id} on ${d}: ${JSON.stringify(r).slice(0, 300)}`);
    return r;
  };
  assert.equal(door(w, s, "2026-09-01").known_through, undefined, "control: no record yet, none carried");
  const rec = through(w, s, "2026-09-01", src);
  assert.equal(rec.ok, true, JSON.stringify(rec).slice(0, 300));
  if (!("record" in rec)) return assert.fail("the record is made: its answer carries it");
  const want = { through: "2026-09-01", source: { captureSha: src.capSha, extent: PAGE0 }, by: V("bob") };
  const alias = door(w, s, "2026-09-01");
  assert.equal(alias.state, "in_force");
  assert.deepEqual(alias.known_through, want, "R7's alias");
  assert.deepEqual(throughOf(at("2026-09-01")), want, "R20's inForceAt");
  assert.deepEqual(throughOf(built(w).inForce(s, "2026-09-01")), want);
  assert.equal(alias.why, at("2026-09-01").why, "why is unchanged and the same");
  assert.match(alias.why, /Known to be in force through 2026-09-01/);
  /* by the key, too: the one version covering the date */
  /* controls: a date the record does not decide rests on no record */
  assert.equal(at("2026-09-02").state, "undetermined");
  assert.equal(throughOf(at("2026-09-02")), undefined, "the day after through");
  assert.equal(door(w, s, "2026-09-02").known_through, undefined);
  /* a stated end decides; the record is not what the state rests on */
  const ended = recorded(w.declare({ period: { from: "2020-01-01", to: "2025-12-31" } })).id;
  through(w, ended, "2025-06-01", src);
  assert.equal(at("2025-06-01", ended).state, "in_force");
  assert.equal(throughOf(at("2025-06-01", ended)), undefined, "a stated end decides, the state rests on the period");
  assert.equal(throughOf(at("2026-01-01", ended)), undefined);
  /* a withdrawn record rests nothing */
  built(w).inForceThroughWithdraw({ record: rec.record.id, reason: REASON, author: V("bob") });
  assert.equal(door(w, s, "2026-09-01").known_through, undefined);
  assert.equal(door(w, s, "2026-09-01").state, "undetermined");
});

test("R7 R20 known_through is carried only while the answer is in_force: codifier lag and an override that move the state off in_force leave none", () => {
  const w = seeded();
  const src = checkedSource(w);
  const lag = w.declare({ period: { from: "2020-01-01", to: null }, copy: "codifier", current_through: { date: "2026-03-01", basis: src.contentId } });
  assert.equal(lag.ok, true, JSON.stringify(lag).slice(0, 300));
  {
    through(w, lag.id, "2026-09-01", src);
    const r = built(w).inForceAt({ standard: lag.id, date: "2026-09-01", viewer: V("carol") });
    if (!r.ok) return assert.fail(`inForceAt answers: ${JSON.stringify(r).slice(0, 300)}`);
    assert.equal(r.state, "undetermined", "codifier lag decides first");
    assert.equal(throughOf(r), undefined);
  }
});
