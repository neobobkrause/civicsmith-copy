/* consequences' published fixtures (fix round 10): the answers this module gives to a caller of `consequencesOf` (R13)
   and of `successRecordRead` (R20), made by its real code when the function is called, over the test world of
   fixture.mjs, and never stored. A user's test takes the answer from here and does not write it by hand. */
import { world, V, inHand } from "./fixture.mjs";
/** @import { Refusal, SuccessAnswer } from "../../../src/consequences/index.mjs" */

/** `consequencesOfRefusal`'s answer: the determination asked for, and `consequencesOf`'s answer to it, a refusal.
 *  @typedef {{ determination: string, answer: { readonly ok: true } | Refusal }} ConsequencesOfRefusal */
/** `successRecordRead`'s answer to a read (R20): the record read, or why not. @typedef {{ ok: true, success: SuccessAnswer } | Refusal} SuccessRead */
/** `successRecordRead`'s answers: the stored record's id, the read of an id no record holds, and the read of the record.
 *  @typedef {{ id: string, absent: SuccessRead, read: SuccessRead }} SuccessRecordReads */

const S = "STD-2026-0001-law";

/** `consequencesOf` (R13): the real refusal for a determination conformance holds none of (NO_SUCH_DETERMINATION),
 *  and the determination asked for. @param {{ determination?: string }} [opts] @returns {ConsequencesOfRefusal} */
export function consequencesOfRefusal({ determination = "CONF-2026-0099-x" } = {}) {
  const w = world();
  w.c.registerOwnActReader(() => []);
  return { determination, answer: w.c.consequencesOf({ determination, viewer: V("alice") }) };
}

/** `successRecordRead` (R20): the real NO_SUCH_SUCCESS_RECORD refusal for an id no record holds (`absent`), and a stored
 *  success record, with the real read of it (`read`) and its id (`id`). @returns {SuccessRecordReads} */
export function successRecordRead() {
  const w = world();
  w.c.registerOwnActReader(() => []);
  const cid = w.figure("INFO-2026-0001-report", "Restored 1,000");
  const made = inHand(w.c.successRecord({ project: w.P, statement: "The City published the report", changed_on: "2026-05-14",
    evidence: [cid], author: V("alice") }));
  if (!made.ok) throw new Error(`successRecordRead: the success record was refused: ${JSON.stringify(made).slice(0, 300)}`);
  return {
    id: made.id,
    absent: w.c.successRecordRead({ id: "SUC-2026-9999", viewer: V("alice") }),
    read: w.c.successRecordRead({ id: made.id, viewer: V("alice") }),
  };
}
