/* A stand-in for `extraction`'s `acquireReadingOp` as the plane's door hands it to `captureOp` (`readAcquired`), written to that
   op's contract (extraction R1, R87): it asks the stub it is handed for `extractread`; the store's own refusal is relayed as
   `{response}`; a call that threw, or whose reply is no envelope, is `{body}`, the acquire answer with `reading_pending: true` and a
   `diag` `{name, message, status}` of the failed call; otherwise `{body}` is the answer with the reading placed on the document.
   Capture cannot import `extraction` (it is later in the order), so its tests hand this in. */
/** @import { DoAnswer, StoreSilent, AcquireAnswer, CaptureStub, AcquiredRead, ReplyValue } from "../../../src/capture/ops.mjs" */

/* Whether `v` is a value an answer's JSON carries (what `doAnswer` read from the store's envelope always is). */
/** @param {unknown} v @returns {v is ReplyValue} */
const isReply = (v) => v === null || v === undefined || typeof v === "string" || typeof v === "number" || typeof v === "boolean"
  || (typeof v === "object" && Object.values(v).every(isReply));
/* The route's answer read off the envelope is JSON (`doAnswer` parsed it), so a field of it is a reply value; anything else is
   no answer this contract knows. */
/** @param {unknown} v @returns {ReplyValue} */
const replied = (v) => { if (isReply(v)) return v; throw new TypeError("readerFor: the reading answered is not JSON"); };
/** A field of what was thrown, read as `e.<field>` reads it (undefined for none). @param {unknown} e @param {"name" | "message"} k @returns {unknown} */
const thrown = (e, k) => {
  if ((typeof e !== "object" && typeof e !== "function") || e === null) return undefined;
  return k === "name" ? ("name" in e ? e.name : undefined) : ("message" in e ? e.message : undefined);
};

/**
 * @template R
 * @param {{doAnswer: DoAnswer, storeSilent: StoreSilent<R>, storeName?: string}} options
 * @returns {(answer: AcquireAnswer, stub: CaptureStub) => Promise<AcquiredRead<R>>}
 */
export function readerFor({ doAnswer, storeSilent, storeName = "bio" }) {
  return async (answer, stub) => {
    /** @type {{status?: number | null, error?: unknown}} */
    const probe = {};
    const res = (async () => {
      try { const r = await stub.fetch(`http://x/extractread?store=${encodeURIComponent(storeName)}`, { method: "POST", headers: {}, body: JSON.stringify({ document: answer.document }) });
            probe.status = typeof r.status === "number" ? r.status : null; return r; }
      catch (e) { probe.error = e; throw e; }
    })();
    const r = await doAnswer(res);
    if (r && r.refused && r.reply) return { response: storeSilent("acquire") };
    if (!r || !r.answered || !r.result) {
      const e = probe.error;
      const name = thrown(e, "name"), message = thrown(e, "message");
      return { body: { ...answer, reading_pending: true,
        diag: { name: e && typeof name === "string" ? name : (e ? "Error" : "NoAnswer"), message: String(e && message ? message : e ? e : "STORE_REPLY_NOT_AN_ANSWER").slice(0, 300), status: Number.isInteger(probe.status) ? probe.status : null } } };
    }
    const result = r.result;
    const reading = typeof result === "object" && result !== null && "reading" in result ? result.reading : undefined;
    const units = typeof result === "object" && result !== null && "text_units" in result ? result.text_units : undefined;
    const { file, locator, retrieved, profile, ...rest } = answer.document;
    return { body: { ...answer, document: { file, locator, retrieved, profile, reading: replied(reading), ...(units ? { text_units: replied(units) } : {}), ...rest } } };
  };
}
