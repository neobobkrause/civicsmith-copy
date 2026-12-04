/* extraction R38: the drift obligations, moved from `calibration.mjs` (calibration's own path, whose job drops its
   copy) with their reasons unchanged. The measurements and the verdict rule are `calibration`'s (`drifted`, its R2);
   which transcriptions rest on them is this module's, because it holds the text-source rows that bind a chain to a
   calibration. */
import { drifted, DRIFT } from "../calibration.mjs";
import { localize } from "../setup-words/index.mjs";
/** @import { SqlCell } from "../calibration/index.mjs" */

/** @typedef {{ superseded: DriftCalibration, current: DriftCalibration }} CalibrationPair a worse supersession's two sides */
/**
 * The members of a calibration this reads (`calibration`'s stored calibration, its R11), each a column as calibration's row holds it.
 * @typedef {Object} DriftCalibration
 * @property {SqlCell} calibration_id
 * @property {SqlCell} engine
 * @property {SqlCell} version
 * @property {SqlCell} at when its probe ran
 * @property {SqlCell | null} [cap] the fidelity letter it supports; null or absent is undetermined
 */
/**
 * One supersession, already compared by `calibration`'s `compare`; a pair missing either side is passed over.
 * @typedef {Object} Supersession
 * @property {DriftCalibration | null} [superseded]
 * @property {DriftCalibration | null} [current]
 * @property {unknown} [verdict] `compare`'s verdict; only `DRIFT.WORSE` raises an obligation
 */
/**
 * A transcription and the calibration its chain names; one naming none is passed over.
 * @typedef {Object} BoundTranscription
 * @property {unknown} [id] the order the obligations are sorted in, read as text
 * @property {string | null} [calibration_id]
 */
/**
 * What an obligation adds beside its transcription's own members.
 * @typedef {Object} DriftObligation
 * @property {SqlCell} superseded_calibration
 * @property {SqlCell} current_calibration
 * @property {SqlCell} engine
 * @property {SqlCell} version_measured
 * @property {SqlCell | null} cap_when_graded
 * @property {SqlCell | null} cap_now_measured
 * @property {SqlCell} measured_at
 * @property {string} verdict `DRIFT.WORSE`
 * @property {{ flag: true, since: SqlCell, source: "calibration" }} reeval REC-17's triple
 * @property {false} regraded
 * @property {string} why
 */

/** THE ASYMMETRIC DRIFT HANDLER'S ANSWER: which transcriptions rest on a
 *  calibration that has been superseded by a WORSE one?
 *
 *  `supersessions` is `[{ superseded, current, verdict }]` — pairs already
 *  compared by `compare`. `bound` is `[{ id, calibration_id, ... }]`, the
 *  transcriptions and the calibration each one's chain NAMES.
 *
 *  PURE, AND THAT IS RULE 3. It reads two lists and returns a third; it writes
 *  nothing, stores nothing and touches no grade. A caller cannot use it to
 *  re-grade because it returns no grade — the obligation carries the OLD cap
 *  and the NEW one side by side and leaves the decision where DEC-4 puts it.
 *
 *  AND IT NAMES EXACTLY THE AFFECTED ONES. A transcription bound to a
 *  calibration that was superseded by a BETTER one is not here; one bound to no
 *  calibration at all is not here (it never rested on the number, so the number
 *  moving changes nothing about it); one bound to a calibration nothing has
 *  superseded is not here. The item's acceptance is that the set is EXACT in
 *  both directions, so the suite asserts the absences as hard as the presences.
 *  @template {BoundTranscription} B
 *  @param {Array<Supersession | null | undefined> | null | undefined} supersessions
 *  @param {Array<B | null | undefined> | null | undefined} bound
 *  @returns {Array<B & DriftObligation>} sorted by `id` read as text */
export function driftObligations(supersessions, bound) {
  /** @type {Array<[string, CalibrationPair]>} */
  const none = [];
  const worse = new Map(none);
  for (const s of (Array.isArray(supersessions) ? supersessions : [])) {
    if (!s || !s.superseded || !s.current) continue;
    if (drifted(s.verdict).raises_obligation !== true) continue;
    worse.set(s.superseded.calibration_id, { superseded: s.superseded, current: s.current });
  }
  /** @type {Array<B & DriftObligation>} */
  const out = [];
  for (const b of (Array.isArray(bound) ? bound : [])) {
    if (!b || b.calibration_id == null) continue;
    const s = worse.get(b.calibration_id);
    if (!s) continue;
    out.push({
      ...b,
      superseded_calibration: s.superseded.calibration_id,
      current_calibration: s.current.calibration_id,
      engine: s.current.engine, version_measured: s.current.version,
      cap_when_graded: s.superseded.cap ?? null,
      cap_now_measured: s.current.cap ?? null,
      measured_at: s.current.at,
      verdict: DRIFT.WORSE,
      /* THE TRIPLE REC-17 ALREADY PUBLISHES, reused rather than minted. A
         second vocabulary for "this needs another look" would be D-164's lesson
         inside the item whose whole thesis is that a provenance rule has ONE
         home. */
      reeval: { flag: true, since: s.current.at, source: "calibration" },
      regraded: false,
      why: localize("extraction.drift.this_text_was_graded_under", "this text was graded under calibration {calibration_id} of {engine} {version} (fidelity {v1}, measured {at}). A probe on {at_2} measured that engine at {v2}, which is WEAKER — so what this transcription may support is now less than the record says. NOTHING HAS BEEN RE-GRADED: a grade moves by an authored act and never by a machine (DEC-4). This names the work; a member does it", { calibration_id: String(s.superseded.calibration_id), engine: String(s.superseded.engine), version: String(s.superseded.version), v1: String(s.superseded.cap ?? "undetermined"), at: String(s.superseded.at), at_2: String(s.current.at), v2: String(s.current.cap ?? "undetermined") }),
    });
  }
  out.sort((a, b) => String(a.id) < String(b.id) ? -1 : 1);
  return out;
}
