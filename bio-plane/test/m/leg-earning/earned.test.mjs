/* The earned registry (R1, R2) and the read over it, `earnedBasis` (R3), with the rule that nothing gives a leg a
   grade the record did not earn (R10); copied from inquiry's tests at the split (K617), unchanged in what they hold. The record's facts are written by their own modules' writers (provenance's
   receipts and testimony, entities' resolutions, extraction's chain), then the registry is asked. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { legCapped, LEG_BACKFILL_MAX, EARNED_TARGETS_MAX } from "../../../src/leg-earning/index.mjs";
import { EARNED_CAPTURE_CEILING, TESTIMONY_GRADE, BASIS_GRADES } from "../../../src/record-grammar/index.mjs";
/** @import { EarnedBasisAnswer } from '../../../src/leg-earning/index.mjs' */

const A = "INFO-2026-0001-a", B = "INFO-2026-0002-b", C = "INFO-2026-0003-c", D = "INFO-2026-0004-d", E = "INFO-2026-0005-e";
/** The entry `map` holds under `key`, failing the test where it holds none (as reading a member of it would).
 *  @template T @param {{ readonly [key: string]: T }} map @param {string} key @returns {T} */
function held(map, key) {
  const v = map[key];
  if (v === undefined) assert.fail(`nothing held under ${key}`);
  return v;
}
/** The `i`th of `list`, failing the test where it holds none (as using it would).
 *  @template T @param {ReadonlyArray<T>} list @param {number} i @returns {T} */
function nth(list, i) {
  const v = list[i];
  if (v === undefined) assert.fail(`nothing at ${i}`);
  return v;
}
/** A refusal's reason, absent from an answer that is not one. @param {EarnedBasisAnswer} a @returns {string | undefined} */
const reasonOf = (a) => ("reason" in a ? a.reason : undefined);
const LAYER = JSON.stringify([{ step: "layer", tier: 1, container: "pdf", cap: null, measured_by: null, calibration: null }]);

test("R1 connection: the strongest A–C resolution of the target's captures to the subject; a D resolution earns nothing; each with why", () => {
  const w = world(); w.entity("ENT-2026-0001", "The Board");
  const capsA = w.doc(A, ["one", "two"]); const a1 = nth(capsA, 0), a2 = nth(capsA, 1); const b1 = nth(w.doc(B), 0);
  w.resolve(a1, A, "r1", "ENT-2026-0001", "C"); w.resolve(a2, A, "r2", "ENT-2026-0001", "B");
  w.resolve(b1, B, "r3", "ENT-2026-0001", "D");
  const r = w.k.earned("ENT-2026-0001", [A, B]);
  assert.equal(r.subject_label, "The Board"); assert.equal(r.subject_known, true);
  const ca = held(r.earned.connection, A);
  if (ca.why === undefined) assert.fail("A's connection says why");
  assert.equal(ca.grade, "B"); assert.equal(ca.mode, "value");
  assert.equal(ca.captures, 2); assert.match(ca.why, /ENT-2026-0001/);
  assert.equal(r.earned.connection[B], undefined, "a D resolution earns nothing");
  assert.deepEqual(w.k.earned(null, [A]).earned.connection, {}, "no subject, no connection grade");
});

test("R1 R10 a resolution at every letter of the grade vocabulary: the letters earned are its strongest-first prefix short of the testimony grade (A, B, C), each earning itself; the testimony grade earns nothing", () => {
  const w = world(); w.entity("ENT-2026-0001");
  const docs = BASIS_GRADES.map(/** @param {string} g @param {number} i @returns {[string, string]} */ (g, i) => {
    const id = `INFO-2026-01${String(i).padStart(2, "0")}-g${g.toLowerCase()}`;
    const cap = nth(w.doc(id, [`resolved at ${g}`]), 0);
    w.resolve(cap, id, `ref-${g}`, "ENT-2026-0001", g);
    return [g, id];
  });
  const conn = w.k.earned("ENT-2026-0001", docs.map(([, id]) => id)).earned.connection;
  const earning = docs.filter(([, id]) => conn[id]).map(([g]) => g);
  assert.deepEqual(earning, ["A", "B", "C"]);
  assert.deepEqual(earning, BASIS_GRADES.slice(0, BASIS_GRADES.indexOf(TESTIMONY_GRADE)), "a strongest-first prefix of the vocabulary");
  for (const [g, id] of docs) { const e = conn[id]; assert.equal(e ? e.grade : null, g === TESTIMONY_GRADE ? null : g, g); }
});

test("R1 capture: the ceiling bounded by the capture's route (N82) and by text-chain's bound; undetermined stated, never absent", () => {
  const w = world();
  w.doc(A);                                   /* direct receipt: the ceiling */
  w.doc(B, ["b"], { via: "archive.org" });    /* archive replay: one rank below */
  w.doc(C, ["c"], { via: null });             /* no route recorded: the ceiling, as the most an author may state */
  w.doc(D, ["d"], { via: "carrier-pigeon" }); /* a via no ruling grades: undetermined */
  const [e1] = w.doc(E);                      /* a transcription with no measured fidelity: undetermined */
  w.st.sql.exec(`INSERT INTO reading_text_source (capture_sha, bundle_id, transcribed, steps, chain) VALUES (?, ?, 1, 1, ?)`, e1, E, LAYER);
  const cap = w.k.earned(null, [A, B, C, D, E, "INFO-2026-0099-none"]).earned.capture;
  const ca = held(cap, A), cb = held(cap, B), cd = held(cap, D), ce = held(cap, E);
  assert.equal(ca.grade, EARNED_CAPTURE_CEILING); assert.equal(ca.mode, "ceiling"); assert.ok(ca.why && ("ceiling" in ca ? ca.ceiling : undefined));
  assert.equal(cb.grade, "C"); assert.equal("bounded_by" in cb ? cb.bounded_by : undefined, "CAPTURE_BOUNDED_BY_ROUTE");
  assert.equal(held(cap, C).grade, EARNED_CAPTURE_CEILING);
  assert.equal(cd.grade, null); assert.equal("undetermined_because" in cd ? cd.undetermined_because : undefined, "CAPTURE_GRADE_VIA_UNRULED");
  assert.equal(ce.grade, null); assert.equal("undetermined_because" in ce ? ce.undetermined_because : undefined, "CAPTURE_FIDELITY_UNMEASURED");
  assert.ok(("empty_level" in ce ? ce.empty_level : undefined) && ("determined" in ce ? ce.determined : undefined) === false);
  assert.equal(cap["INFO-2026-0099-none"], undefined, "no bytes held: no entry");
});

test("R1 testimony: a member's authored observation earns TESTIMONY_GRADE on its own axis, its capture axis not applicable", () => {
  const w = world(); w.member("alice");
  const t = w.prov.testify({ words: "I saw the vote.", observedAt: "2026-09-26", title: "Seen", author: V("alice") });
  assert.equal(t.ok, true, JSON.stringify(t).slice(0, 300));
  const r = w.k.earned(null, [t.bundle_id]);
  if (r.earned.testimony === undefined) assert.fail("the observation's testimony is answered");
  assert.equal(held(r.earned.testimony, t.bundle_id).grade, TESTIMONY_GRADE);
  const ct = held(r.earned.capture, t.bundle_id);
  assert.equal(ct.grade, null);
  assert.equal("undetermined_because" in ct ? ct.undetermined_because : undefined, "CAPTURE_AXIS_AUTHORED");
  assert.equal(w.k.earned(null, [A]).earned.testimony, undefined, "no observation asked about, no testimony key");
});

test("R1 with content ids the answer adds each row's standing; without, it is unchanged", () => {
  const w = world(); w.doc(A);
  w.inquiry("INQ-2026-0001-q", { legs: [{ target: A }] });
  assert.equal(w.k.earnedBasis({ id: "INQ-2026-0001-q", viewer: "admin" }).ok, true);   /* R3's backfill names the leg's row */
  const basisRow = w.row(`SELECT content_id FROM inquiry_basis`);
  if (basisRow === null) assert.fail("the leg is held");
  const cid = basisRow.content_id;
  if (typeof cid !== "string") assert.fail("the leg names its content row");
  const plain = w.k.earned(null, [A]);
  assert.equal(plain.earned.content, undefined);
  const withRows = w.k.earned(null, [A], [cid]);
  assert.ok(withRows.earned.content && withRows.earned.content[cid], JSON.stringify(withRows.earned).slice(0, 300));
  assert.deepEqual(withRows.earned.capture, plain.earned.capture);
  const doc = w.k.earnedForDoc({ subject_entity: null }, [{ target: A }]);
  assert.deepEqual(doc.earned.capture, plain.earned.capture, "earnedForDoc reads the document's subject and legs");
});

test("R2 legCapped: null within the earned grade, else the earned grade and why; an undetermined ceiling a null grade with the reason", () => {
  const ceiling = { mode: "ceiling", grade: "B", why: "held" };
  assert.equal(legCapped("B", ceiling, A), null);
  assert.equal(legCapped("C", ceiling, A), null);
  const capped = legCapped("A", ceiling, A);
  if (capped === null) assert.fail("A is capped");
  assert.equal(capped.grade, "B"); assert.match(capped.why, /no more than B/);
  const und = legCapped("C", { mode: "ceiling", grade: null, why: "unmeasured" }, A);
  assert.deepEqual(und, { grade: null, why: "unmeasured" });
  assert.equal(legCapped("A", null, A), null, "no entry: nothing to bound by");
  assert.equal(legCapped("A", { mode: "value", grade: "B" }, A), null);
});

test("R3 earnedBasis refusals: NO_ID, NO_SUCH_BUNDLE (absent or invisible alike), NOT_AN_INQUIRY", () => {
  const w = world(); w.doc(A);
  assert.equal(reasonOf(w.k.earnedBasis({})), "NO_ID");
  assert.equal(reasonOf(w.k.earnedBasis({ id: "INQ-2026-0099-x", viewer: "admin" })), "NO_SUCH_BUNDLE");
  assert.equal(reasonOf(w.k.earnedBasis({ id: A, viewer: "admin" })), "NOT_AN_INQUIRY");
  w.inquiry("INQ-2026-0001-q", { legs: [{ target: A }] });
  assert.equal(reasonOf(w.k.earnedBasis({ id: "INQ-2026-0001-q", viewer: null })), "NO_SUCH_BUNDLE", "an absent viewer fails closed");
});

test("R3 earnedBasis: at most 200 targets; each leg with its content row (backfilled, bounded) and which capture it rests on", () => {
  const w = world(); const [a1] = w.doc(A); w.doc(B, ["b1", "b2"]);
  w.inquiry("INQ-2026-0001-q", { legs: [{ target: A }, { target: B }, { target: "INQ-2026-0002-r" }] .slice(0, 2) });
  const many = Array.from({ length: 250 }, (_, i) => `INFO-2026-${String(i).padStart(4, "0")}-x`).join(",");
  const capped = w.k.earnedBasis({ id: "INQ-2026-0001-q", targets: many, viewer: "admin" });
  if (!("asked" in capped)) assert.fail("the earned basis, its targets asked");
  assert.ok(capped.asked.length <= EARNED_TARGETS_MAX);
  /* drop the projected content ids: a leg promoted before the column existed is backfilled on first read */
  w.st.sql.exec(`UPDATE inquiry_basis SET content_id=NULL`);
  const r = w.k.earnedBasis({ id: "INQ-2026-0001-q", viewer: "admin" });
  assert.equal(r.ok, true);
  assert.deepEqual(r.asked, [A, B]);
  assert.ok(r.legs.every((l) => /^[0-9a-f]{64}$/.test(String(l.content_id)) && l.backfilled), JSON.stringify(r.legs));
  assert.deepEqual(r.legs[0]?.version, { state: "only_capture", capture: a1 });
  const v1 = r.legs[1]?.version;
  if (v1 === undefined || !("captures_held" in v1)) assert.fail("the second leg's version counts the captures held");
  assert.equal(v1.state, "undetermined"); assert.equal(v1.captures_held, 2);
  assert.equal(LEG_BACKFILL_MAX, 50);
});

test("R3 R10 the backfill bound is stated; an inquiry leg names its null; an ungraded leg is inert and named, never given a grade", () => {
  const w = world(); w.doc(A);
  w.inquiry("INQ-2026-0002-r", { legs: [{ target: A }] });
  const legs = [{ target: "INQ-2026-0002-r" }, ...Array.from({ length: LEG_BACKFILL_MAX + 1 }, () => ({ target: A }))];
  w.inquiry("INQ-2026-0001-q", { legs });
  w.st.sql.exec(`UPDATE inquiry_basis SET content_id=NULL WHERE bundle_id='INQ-2026-0001-q'`);
  const r = w.k.earnedBasis({ id: "INQ-2026-0001-q", viewer: "admin" });
  if (!("legs" in r)) assert.fail("the earned basis, with its legs");
  assert.equal(r.backfill_truncated, true);
  assert.equal(r.legs[0]?.null_case, "INQUIRY_TARGET");
  assert.equal(r.legs.at(-1)?.null_case, "NOT_YET_RESOLVED");
  const basis = w.k.basisFor("INQ-2026-0001-q");
  if (!("legs" in basis)) assert.fail("the projected basis, with its legs");
  const projected = basis.legs;
  assert.ok(projected.every((l) => l.grade === null && l.grade_axis === null), "R10: nothing here gives an ungraded leg a grade");
  assert.equal(projected.length, legs.length, "every ungraded leg is named");
});

test("R3 R11 an inquiry the viewer may not see answers exactly as an absent one", () => {
  const w = world(); w.member("alice"); w.member("bob");
  const P = w.project("Hidden work", "alice");
  assert.deepEqual(w.k.earnedBasis({ id: P, viewer: V("bob") }), reasonOf(w.k.earnedBasis({ id: "INQ-2026-0098-none", viewer: V("bob") }))
    === "NO_SUCH_BUNDLE" ? { ok: false, reason: "NO_SUCH_BUNDLE", target: P } : null);
});

test("R1 R2 capture: bytes received through the doorbell, never fetched, keep the author's letter under the ceiling, stated as authored (provenance R51, K538)", () => {
  const w = world();
  w.doc(A);                                   /* direct: measured */
  w.doc(B, ["b"], { via: "doorbell" });       /* received, not fetched */
  w.doc(C, ["c"], { via: null });             /* no route recorded (R26): the same statement */
  const [d1] = w.doc(D, ["d"], { via: "doorbell" });   /* also fetched directly: the measured route answers first */
  w.prov.recordReceipt({ address: `https://example.org/${D}`, addressNorm: `example.org/${D}`, captureSha: d1,
                         retrieved: "2026-09-27T00:00:00Z", via: "direct" });
  assert.equal(w.prov.captureGrade(w.doc(E, ["e"], { via: "doorbell" })[0]).basis, "CAPTURE_RECEIVED_NOT_FETCHED");
  const cap = w.k.earned(null, [A, B, C, D, E]).earned.capture;
  /** @type {Array<[string, string]>} */
  const authored = [[B, "CAPTURE_RECEIVED_NOT_FETCHED"], [C, "CAPTURE_ROUTE_UNRECORDED"], [E, "CAPTURE_RECEIVED_NOT_FETCHED"]];
  for (const [id, basis] of authored) {
    const e = held(cap, id);
    if (!("stated_as" in e) || !("route_basis" in e)) assert.fail(`${id}: stated as authored`);
    assert.equal(e.grade, EARNED_CAPTURE_CEILING, id); assert.equal(e.mode, "ceiling");
    assert.equal(e.stated_as, "authored", id); assert.deepEqual(e.route_basis, [basis], id);
    assert.match(e.why, /stated as authored and never as measured/);
    assert.doesNotMatch(e.why, /fetched them/, "never worded as a fetch");
    assert.equal("undetermined_because" in e ? e.undetermined_because : undefined, undefined, "counted, never as unruled");
  }
  assert.match(held(cap, B).why, /doorbell/);
  for (const id of [A, D]) { const e = held(cap, id); assert.equal(e.grade, EARNED_CAPTURE_CEILING); assert.equal("stated_as" in e ? e.stated_as : undefined, undefined, id); }
  /* R2 reads it so: the author's letter at or under the ceiling stands, above it is capped (inquiry-grammar's write refuses it, its R6) */
  assert.equal(legCapped("A", cap[B], B)?.grade, EARNED_CAPTURE_CEILING);
  assert.equal(legCapped("C", cap[B], B), null);
});

