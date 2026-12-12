/* A stand-in for `extraction`'s `acquireReadingOp` as the plane's door hands it to `captureOp` (`readAcquired`), written to that
   op's contract (extraction R1, R87): it asks the stub it is handed for `extractread`; the store's own refusal is relayed as
   `{response}`; a call that threw, or whose reply is no envelope, is `{body}`, the acquire answer with `reading_pending: true` and a
   `diag` `{name, message, status}` of the failed call; otherwise `{body}` is the answer with the reading placed on the document.
   Capture cannot import `extraction` (it is later in the order), so its tests hand this in. */
/** @import { DoAnswerFn, StoreSilentFn, AcquireAnswer, Stub, ReadResult } from '../../../src/capture/ops.mjs' */

/** What the reader is handed: the door's reading of an envelope, its silent-store answer, and the store's name.
 *  @typedef {{doAnswer: DoAnswerFn, storeSilent: StoreSilentFn, storeName?: string}} ReaderParts */
/** The reader `captureOp` is handed as `readAcquired`. @typedef {(answer: AcquireAnswer, stub: Stub) => Promise<ReadResult>} AcquiredReader */

/** A failed call's name, as the diagnostic gives it: the error's own, `Error` for a thrown value with none, `NoAnswer` for no throw.
 *  @param {unknown} e @returns {string} */
const nameOf = (e) => ((typeof e === "object" || typeof e === "function") && e !== null && "name" in e && typeof e.name === "string" ? e.name : (e ? "Error" : "NoAnswer"));
/** A failed call's message, as the diagnostic gives it: the error's own, the thrown value itself, or the reply was no answer.
 *  @param {unknown} e @returns {unknown} */
const messageOf = (e) => ((typeof e === "object" || typeof e === "function") && e !== null && "message" in e && e.message ? e.message : e ? e : "STORE_REPLY_NOT_AN_ANSWER");

/** @param {ReaderParts} parts @returns {AcquiredReader} */
export function readerFor({ doAnswer, storeSilent, storeName = "bio" }) {
  return async (answer, stub) => {
    /** @type {{status?: number | null, error?: unknown}} */
    const probe = {};
    const res = (async () => {
      try { const r = await stub.fetch(`http://x/extractread?store=${encodeURIComponent(storeName)}`, { method: "POST", body: JSON.stringify({ document: answer.document }) });
            probe.status = typeof r.status === "number" ? r.status : null; return r; }
      catch (e) { probe.error = e; throw e; }
    })();
    const r = await doAnswer(res);
    if (r && r.refused && r.reply) return { response: storeSilent("acquire") };
    if (!r || !r.answered || !r.result) {
      const e = probe.error;
      return { body: { ...answer, reading_pending: true,
        diag: { name: nameOf(e), message: String(messageOf(e)).slice(0, 300), status: typeof probe.status === "number" && Number.isInteger(probe.status) ? probe.status : null } } };
    }
    const doc = answer.document;
    if (doc === undefined || doc === null) throw new TypeError(`Cannot destructure property 'file' of 'answer.document' as it is ${doc}.`);
    const { file, locator, retrieved, profile, ...rest } = doc;
    /* R2: capture's own Durable Object's answer, read as the reading it carries */
    const result = /** @type {{readonly reading?: unknown, readonly text_units?: unknown}} */ (r.result);
    return { body: { ...answer, document: { file, locator, retrieved, profile, reading: result.reading, ...(result.text_units ? { text_units: result.text_units } : {}), ...rest } } };
  };
}
