/* R8 and R9: what the earned registry answers for the two leg targets K1447 adds, a held standard (`STD-`) and a duty
   occurrence. Over the real standards and duties (their own test world, `../duties/fixture.mjs`, which composes
   standards' on one host) with this module created on the same host; an occurrence leg's target is spelled by
   `inquiry-grammar`'s `occurrenceRef` (its R15). */
import test from "node:test";
import assert from "node:assert/strict";
import { world as dutiesWorld } from "../duties/fixture.mjs";
import { legEarningOf, legCapped } from "../../../src/leg-earning/index.mjs";
import { EARNED_CAPTURE_CEILING } from "../../../src/record-grammar/index.mjs";
import { EXTRACTION_SCHEMA } from "../../../src/extraction/schema.mjs";
import { STANDARDS_CHECKS } from "../../../src/standards/index.mjs";
import { occurrenceRef } from "../../../src/inquiry-grammar/index.mjs";
/** @import { LegEarningHost } from "../../../src/leg-earning/index.mjs" */
/** The host's one provenance instance, as `provenanceOf` hands it. @typedef {ReturnType<typeof import("../../../src/provenance/index.mjs").provenanceOf>} Provenance */

/** @param {string} duty @param {string} key @returns {string} */
const occ = (duty, key) => { const r = occurrenceRef(duty, key); if (!r) throw new Error(`no ref for ${duty}/${key}`); return r; };
const OCR_C = JSON.stringify([{ step: "pixels" }, { step: "ocr", engine: "tesseract", version: "5.3.4", cap: "C", confidence: { basis: "none" } }]);
const UNMEASURED = JSON.stringify([{ step: "pixels" }, { step: "ocr", engine: "moondream", version: "2b", confidence: { basis: "none" } }]);
/** An answer is not the kind the test drove it to: the member it lacks, which the assertion after this reads, would fail
 *  that assertion, so the test fails here instead. @param {string} what @param {unknown} got @returns {never} */
const notAsDriven = (what, got) => assert.fail(`${what} is not as the test drove it: ${JSON.stringify(got)}`);

function world() {
  const w = dutiesWorld();
  /* extraction's readings and text-source projection, under its read contract: the chain a capture's text was derived by */
  for (const t of ["reading_text_source", "readings"]) {
    const table = new RegExp(`CREATE TABLE IF NOT EXISTS ${t} \\([\\s\\S]*?\\n\\);`).exec(EXTRACTION_SCHEMA);
    if (!table) throw new TypeError(`Cannot read properties of null (reading '0')`);
    w.st.db.exec(table[0].replace(/--[^\n]*/g, ""));
  }
  /* the duties world's own host: the tables its modules make hold no BLOB column, so node:sqlite hands their rows no
     Uint8Array; read so here, as the duties fixture reads it */
  const host = /** @type {LegEarningHost} the duties world's own host, whose rows hold no blob */ (w.host);
  /* the standards world's `prov` is content's provenance, the host's one provenance instance (provenanceOf) */
  const prov = /** @type {Provenance} the host's provenance instance */ (/** @type {unknown} */ (w.prov));
  const le = legEarningOf(host, { record: w.record, membership: w.membership, promotion: w.promotion, content: w.content,
                                    provenance: prov, standards: w.standards, duties: w.duties,
                                    now: () => w.clock.now.replace(/\.\d{3}Z$/, "Z") });
  /** @param {string} capSha @param {string} chain */
  const chain = (capSha, chain) => w.st.sql.exec(`INSERT INTO reading_text_source (capture_sha, bundle_id, transcribed, steps, chain)
                                                  VALUES (?, 'INFO-x', 1, 2, ?)`, capSha, chain);
  /** @param {ReadonlyArray<{ readonly contentId: string }>} passages @returns {string} */
  const std = (passages) => { const r = w.sw.declare({ text: passages.map((p) => p.contentId) });
    if (!r.ok) throw new Error(JSON.stringify(r).slice(0, 300)); return r.id; };
  return { ...w, prov, le, chain, std };
}

test("R8 a held standard earns the capture ceiling of the capture holding its text, on the capture axis alone, and R2 caps a stated letter to it", () => {
  const w = world();
  const direct = w.passage("direct", { address: "https://example.org/code" });
  const S = w.std([direct]);
  const r = w.le.earned("ENT-2026-0001", [S]);
  const e = r.earned.capture[S];
  if (!e || !("axis" in e) || !("captures" in e)) notAsDriven("the held standard's entry", e);
  assert.deepEqual([e.mode, e.axis, e.standard, e.grade, e.captures], ["ceiling", "capture", S, EARNED_CAPTURE_CEILING, 1]);
  assert.match(e.why, /no more than/); assert.ok(e.ceiling);
  assert.equal(r.earned.connection[S], undefined, "a standard earns no connection grade, whatever the subject");
  assert.equal(r.earned.occurrence, undefined, "no occurrence asked about, no occurrence key");
  assert.equal(legCapped(EARNED_CAPTURE_CEILING, e, S), null);
  assert.equal(legCapped("A", e, S)?.grade, EARNED_CAPTURE_CEILING);
  /* the standard's text derived by a machine measured at C: the ceiling falls to C, bounded by fidelity */
  const ocr = w.passage("ocr", { address: "https://example.org/ocr" });
  w.chain(ocr.capSha, OCR_C);
  const T = w.std([ocr]);
  const t = w.le.earned(null, [T]).earned.capture[T];
  if (!t || !("bounded_by" in t)) notAsDriven("the bounded standard's entry", t);
  assert.deepEqual([t.grade, t.bounded_by], ["C", "CAPTURE_BOUNDED_BY_FIDELITY"]);
  assert.equal(legCapped(EARNED_CAPTURE_CEILING, t, T)?.grade, "C");
  /* text in two captures: the weakest of them, since a leg on the standard rests on all of its text */
  const both = w.std([direct, ocr]);
  const bothGrade = w.le.earned(null, [both]).earned.capture[both]?.grade;
  const bothEntry = w.le.earned(null, [both]).earned.capture[both];
  if (!bothEntry || !("captures" in bothEntry)) notAsDriven("the two-capture standard's entry", bothEntry);
  assert.deepEqual([bothGrade, bothEntry.captures], ["C", 2]);
  /* documents asked beside it answer as before: the standard joins neither of their reads */
  const mixed = w.le.earned(null, [S, direct.bundleId]);
  assert.deepEqual(mixed.earned.capture[direct.bundleId], w.le.earned(null, [direct.bundleId]).earned.capture[direct.bundleId]);
  assert.deepEqual(mixed.earned.capture[S], e);
});

test("R8 undetermined, never a letter: an unmeasured derivation, an ungraded route, a standard not held, and one holding no captured text (STANDARD_NO_TEXT); R2 caps every stated letter against each", () => {
  const w = world();
  const unm = w.passage("unmeasured", { address: "https://example.org/u" });
  w.chain(unm.capSha, UNMEASURED);
  const U = w.std([unm]);
  const route = w.passage("pigeon");
  w.prov.recordReceipt({ address: "https://example.org/p", addressNorm: "example.org/p", captureSha: route.capSha,
                         retrieved: "2026-09-01T00:00:00Z", via: "carrier-pigeon" });
  const P = w.std([route]);
  const absent = "STD-2026-0099";
  /* a standard whose text row is not held by content: no captured text at this version */
  const gone = w.passage("gone");
  const G = w.std([gone]);
  w.st.sql.exec(`DELETE FROM content WHERE content_id=?`, gone.contentId);
  const cap = w.le.earned(null, [U, P, absent, G]).earned.capture;
  const capU = cap[U], capP = cap[P], capAbsent = cap[absent], capG = cap[G];
  if (!capU || !("determined" in capU) || !("undetermined_because" in capU)) notAsDriven("the unmeasured standard's entry", capU);
  assert.deepEqual([capU.grade, capU.determined, capU.undetermined_because], [null, false, "CAPTURE_FIDELITY_UNMEASURED"]);
  if (!capP || !("undetermined_because" in capP)) notAsDriven("the unruled standard's entry", capP);
  assert.deepEqual([capP.grade, capP.undetermined_because], [null, "CAPTURE_GRADE_VIA_UNRULED"]);
  if (!capAbsent || !("undetermined_because" in capAbsent)) notAsDriven("the absent standard's entry", capAbsent);
  assert.deepEqual([capAbsent.grade, capAbsent.undetermined_because], [null, "NO_SUCH_STANDARD"]);
  if (!capG || !("undetermined_because" in capG)) notAsDriven("the textless standard's entry", capG);
  assert.deepEqual([capG.grade, capG.undetermined_because], [null, "STANDARD_NO_TEXT"]);
  if (!("check" in capG) || !("translation" in capG)) notAsDriven("the textless standard's entry", capG);
  assert.deepEqual([capG.check, capG.translation], [STANDARDS_CHECKS.STANDARD_NO_TEXT.check, STANDARDS_CHECKS.STANDARD_NO_TEXT.translation],
    "STANDARD_NO_TEXT's row travels with it");
  assert.match(capG.why, /holds no captured text/);
  for (const id of [U, P, absent, G]) {
    const c = cap[id];
    assert.equal(c?.mode, "ceiling", id);
    if (!c || !("axis" in c)) notAsDriven(`${id}'s entry`, c);
    assert.equal(c.axis, "capture", id);
    for (const g of ["A", "B", "C", "D"]) assert.deepEqual(legCapped(g, c, id), { grade: null, why: c.why }, `${id} ${g}`);
  }
});

test("R9 a duty occurrence earns its derivation as duties states it — the source in force, the trigger date, the due date, the level searched — and no grade; R2 answers null against it", () => {
  const w = world();
  const d = w.declare();
  assert.equal("ok" in d ? d.ok : undefined, true, JSON.stringify(d).slice(0, 300));
  if (!("duty_id" in d) || typeof d.duty_id !== "string") notAsDriven("the declared duty", d);
  const asOf = w.clock.now.replace(/\.\d{3}Z$/, "Z");
  const read = w.duties.occurrencesOf({ dutyId: d.duty_id, asOf, viewer: "admin" });
  assert.equal(read.ok, true, JSON.stringify(read).slice(0, 300));
  if (!("occurrences" in read)) notAsDriven("the duty's occurrences", read);
  const o = read.occurrences[0];
  if (!o) notAsDriven("the duty's first occurrence", o);
  const ref = occ(d.duty_id, o.key);
  const r = w.le.earned(null, [ref]);
  const e = r.earned.occurrence?.[ref];
  if (!e || !("as_of" in e) || !("derivation" in e) || !("determined" in e)) notAsDriven("the occurrence's entry", e);
  assert.deepEqual([e.mode, e.grade, e.duty, e.key, e.determined, e.as_of], ["derived", null, d.duty_id, o.key, true, asOf]);
  assert.deepEqual(e.derivation, o.derivation, "the derivation exactly as duties states it");
  const derivation = e.derivation;
  if (!derivation) notAsDriven("the occurrence's derivation", derivation);
  for (const k of ["source_in_force", "trigger_date", "due_date", "level_searched"]) assert.ok(k in derivation, k);
  assert.deepEqual([e.state, e.trigger, e.due], [o.state, o.trigger, o.due]);
  assert.match(e.why, /no grade of its/);
  assert.equal(r.earned.connection[ref], undefined); assert.equal(r.earned.capture[ref], undefined);
  assert.equal(legCapped("A", e, ref), null);
  assert.equal(legCapped("D", e, ref), null);
});

test("R9 an occurrence duties cannot derive is earned as undetermined with the reason: a duty not held, a key not derived, a state duties answers undetermined", () => {
  const w = world();
  const d = w.declare();
  if (!("duty_id" in d) || typeof d.duty_id !== "string") notAsDriven("the declared duty", d);
  const missing = occ("DUT-2026-9999", `OCC-${"0".repeat(32)}`);
  const unknownKey = occ(d.duty_id, `OCC-${"f".repeat(32)}`);
  /* a trigger with no due rule held: duties answers the occurrence undetermined */
  const u = w.declare({ time: { basis: "rule", rule: "no_such_rule", applies_to: "records_request" } });
  assert.equal("ok" in u ? u.ok : undefined, true, JSON.stringify(u).slice(0, 300));
  if (!("duty_id" in u) || typeof u.duty_id !== "string") notAsDriven("the declared duty", u);
  const asOf = w.clock.now.replace(/\.\d{3}Z$/, "Z");
  const uRead = w.duties.occurrencesOf({ dutyId: u.duty_id, asOf, viewer: "admin" });
  if (!("occurrences" in uRead)) notAsDriven("the duty's occurrences", uRead);
  const uo = uRead.occurrences[0];
  if (!uo) notAsDriven("the duty's first occurrence", uo);
  assert.equal(uo.state, "undetermined");
  const und = occ(u.duty_id, uo.key);
  const r = w.le.earned(null, [missing, unknownKey, und]).earned.occurrence;
  if (!r) notAsDriven("the occurrence entries", r);
  const rMissing = r[missing], rUnknownKey = r[unknownKey], rUnd = r[und];
  if (!rMissing || !("undetermined_because" in rMissing)) notAsDriven("the absent duty's entry", rMissing);
  assert.deepEqual([rMissing.determined, rMissing.grade, rMissing.undetermined_because], [false, null, "NO_SUCH_DUTY"]);
  if (!rUnknownKey || !("undetermined_because" in rUnknownKey)) notAsDriven("the unknown key's entry", rUnknownKey);
  assert.deepEqual([rUnknownKey.determined, rUnknownKey.undetermined_because], [false, "OCCURRENCE_NOT_DERIVED"]);
  assert.match(rUnknownKey.why, /derives no occurrence/);
  if (!rUnd || !("undetermined_because" in rUnd)) notAsDriven("the undetermined occurrence's entry", rUnd);
  assert.deepEqual([rUnd.determined, rUnd.grade, rUnd.undetermined_because], [false, null, "OCCURRENCE_UNDETERMINED"]);
  assert.equal(rUnd.why, `duties answers ${und} undetermined: ${uo.why}`);
  assert.deepEqual("derivation" in rUnd ? rUnd.derivation : undefined, uo.derivation);
  for (const ref of [missing, unknownKey, und]) assert.equal(legCapped("C", r[ref], ref), null, ref);
  /* a string that is not an occurrence reference is a target like any other: no occurrence entry */
  assert.equal(w.le.earned(null, [`occurrence:${d.duty_id}`]).earned.occurrence, undefined);
});
