/* DEC-149 (T34-86): every member-facing sentence the earned registry writes calls the group's Civicsmith "your group's
   Civicsmith", never "this instance", "this copy" or "this plane". Each changed string is driven here at the interface
   (R1's capture entries by every case that writes one, R8's standard ceiling) and checked whole. Each sentence is
   compared by its word key or its localize id, never by a copy of its text (K3810). */
import test from "node:test";
import assert from "node:assert/strict";
import { world } from "./fixture.mjs";
import { world as dutiesWorld } from "../duties/fixture.mjs";
import { legEarningOf } from "../../../src/leg-earning/index.mjs";
import { EXTRACTION_SCHEMA } from "../../../src/extraction/schema.mjs";
import { ARCHIVE_VIA } from "../../../src/provenance/index.mjs";
import { EARNED_CAPTURE_CEILING, UNREACHABLE_CAPTURE_GRADE, BASIS_GRADES } from "../../../src/record-grammar/index.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
/** @import { CaptureEntry, LegEarningHost } from "../../../src/leg-earning/index.mjs" */
/** The host's one provenance instance, as `provenanceOf` hands it. @typedef {ReturnType<typeof import("../../../src/provenance/index.mjs").provenanceOf>} Provenance */

const FORBIDDEN = /\b(this|the) (instance|copy|plane)\b/i;
/** @param {string} id @returns {string} */
const captureWord = (id) => word("leg-earning.capture_word", { bundle_id: id, n: "1" });
/** @param {string} cap */
const ocr = (cap) => [{ step: "pixels" }, { step: "ocr", engine: "tesseract", version: "5.3.4", cap, confidence: { basis: "none" } }];
/** @param {string} g */
const below = (g) => BASIS_GRADES[BASIS_GRADES.indexOf(g) + 1];
/** Every sentence an entry writes: its members that are text. @param {CaptureEntry} e @returns {string} */
const words = (e) => Object.values(e).filter((/** @type {unknown} */ v) => typeof v === "string").join("\n");
/** An answer is not the kind the test drove it to: the member it lacks, which the assertion after this reads, would fail
 *  that assertion, so the test fails here instead. @param {string} what @param {unknown} got @returns {never} */
const notAsDriven = (what, got) => assert.fail(`${what} is not as the test drove it: ${JSON.stringify(got)}`);

test("R1 DEC-149: every capture entry names the group's Civicsmith as your group's Civicsmith, never this instance or this plane — the fetched ceiling, the byte-bound measured transcription, the route-bound replay, the fidelity-bound transcription, and the unreachable grade", () => {
  const w = world();
  const PLAIN = "INFO-2026-8900-plain", OCR_A = "INFO-2026-8901-ocr-a", REPLAY = "INFO-2026-8902-replay",
        OCR_C = "INFO-2026-8903-ocr-c";
  w.doc(PLAIN, ["publisher-typed"], { chain: null });
  w.doc(OCR_A, ["ocr at A"], { chain: ocr("A") });
  w.doc(REPLAY, ["replayed"], { via: ARCHIVE_VIA });
  w.doc(OCR_C, ["ocr at C"], { chain: ocr("C") });
  const cap = w.k.earned(null, [PLAIN, OCR_A, REPLAY, OCR_C]).earned.capture;
  /** @param {string} id */
  const fetched = (id) => word("leg-earning.why.strongest_capture_grade", { capture_word: captureWord(id), earned_capture_ceiling: String(EARNED_CAPTURE_CEILING) });
  /* case 1, nothing transcribed; case 3, a measured transcription the bytes bound: the same sentence */
  assert.equal(cap[PLAIN]?.why, fetched(PLAIN));
  assert.equal(cap[OCR_A]?.why, fetched(OCR_A));
  /* the route binds: an archive replay, one rank below the ceiling */
  const R = below(EARNED_CAPTURE_CEILING);
  const replay = cap[REPLAY];
  if (!replay || !("bounded_by" in replay)) notAsDriven("the replayed document's entry", replay);
  assert.deepEqual([replay.grade, replay.bounded_by], [R, "CAPTURE_BOUNDED_BY_ROUTE"]);
  assert.equal(replay.why, word("leg-earning.why.strongest_route_group", { capture_word: captureWord(REPLAY), bound: String(R) }));
  /* the fidelity binds */
  const ocrC = cap[OCR_C];
  if (!ocrC || !("bounded_by" in ocrC)) notAsDriven("the transcribed document's entry", ocrC);
  assert.equal(ocrC.bounded_by, "CAPTURE_BOUNDED_BY_FIDELITY");
  assert.equal(ocrC.why, localize("leg-earning.index.fidelity_bound_bytes_fetched", "{captureWord}, and the bytes as your team's Civicsmith fetched them would be worth {EARNED_CAPTURE_CEILING} — but this document's TEXT was derived by a machine and that derivation is measured at {bound}. The capture axis is bounded by the weakest link of byte provenance and transcription fidelity, with no third scale (DEC-4), so the strongest capture grade this document can earn is {bound}. Transcription never RAISES a capture grade, and it is not a separate measurement a member can cite instead.", { captureWord: captureWord(OCR_C), EARNED_CAPTURE_CEILING: String(EARNED_CAPTURE_CEILING), bound: "C" }));
  const ceiling = word("leg-earning.ceiling.grade_reachable_capture", { unreachable_capture_grade: String(UNREACHABLE_CAPTURE_GRADE) });
  for (const id of [PLAIN, OCR_A, REPLAY, OCR_C]) {
    const c = cap[id];
    if (!c || !("ceiling" in c)) notAsDriven(`${id}'s entry`, c);
    assert.equal(c.ceiling, ceiling, id);
    assert.doesNotMatch(words(c), FORBIDDEN, id);
  }
});

test("R8 DEC-149: a held standard's capture ceiling names the group's Civicsmith as your group's Civicsmith, never this plane", () => {
  const w = dutiesWorld();
  /* extraction's readings and text-source projection, under its read contract, as `held.test.mjs` composes them */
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
  const p = w.passage("direct", { address: "https://example.org/code" });
  const d = w.sw.declare({ text: [p.contentId] });
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  const held = le.earned(null, [d.id]).earned.capture[d.id];
  const absent = le.earned(null, ["STD-2026-0099"]).earned.capture["STD-2026-0099"];
  assert.equal(held?.grade, EARNED_CAPTURE_CEILING);
  if (!absent || !("undetermined_because" in absent)) notAsDriven("the absent standard's entry", absent);
  assert.equal(absent.undetermined_because, "NO_SUCH_STANDARD");
  const ceiling = word("leg-earning.ceiling.grade_reachable_capture", { unreachable_capture_grade: String(UNREACHABLE_CAPTURE_GRADE) });
  for (const e of [held, absent]) {
    if (!e || !("ceiling" in e)) notAsDriven("a standard's entry", e);
    assert.equal(e.ceiling, ceiling);
    assert.doesNotMatch(words(e), FORBIDDEN);
  }
});
