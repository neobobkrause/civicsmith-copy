/* extraction — the op handlers the control plane routes to (layers.md ruling 2, K3), moved from `legacy-index`.
 * Routing, authentication and the response envelope stay the control plane's: `json`, `storeSilent`,
 * `storageAbsent`, `requiredArgument`, `doAnswer` (the one reader of a Durable Object's envelope, N247, REC-52) and
 * `storeRefusal` (control-plane R23's relay of the store's own refusal) are passed in, with the stamps it decided (the
 * caller class, whether a member session asked and its capabilities, the viewer, the author). `store` is the Durable
 * Object stub the op is scoped to. */
import { withReading } from "../capture/ops.mjs";

/** The reply an op answers, as the control plane makes it (a `Response`): this module only hands one on.
 * @typedef {object} Reply */
/** The Durable Object's reply as this module reads it.
 * @typedef {Object} StoreReply
 * @property {unknown} [status]
 * @property {() => Promise<unknown>} json
 */
/** A request this module sends the store: a JSON body by POST.
 * @typedef {Object} StorePost
 * @property {"POST"} method
 * @property {{ "content-type": "application/json" }} headers
 * @property {string} body
 */
/** The Durable Object's stub the op is scoped to, as this module reaches its routes: its `fetch` answers the store's
 *  `Response`, which the plane's `doAnswer` reads (a `StoreReply`, as this module's own reader reads it).
 * @typedef {Object} StoreStub
 * @property {(path: string, init?: StorePost) => Promise<Response>} fetch
 */
/** The store's reply as an envelope reader keeps it: its status and its JSON envelope. @typedef {{ status: number, body: object }} StoreKept */
/** The store's own refusal, and the reply it came in, which is relayed.
 * @typedef {{answered?: boolean | undefined, refused: true, result?: unknown, reply: StoreKept, correlation?: string | undefined}} StoreRefused */
/** An answer and its result (the route's own answer, decoded where it is read), or no answer with the store's correlation id when it gave one.
 * @typedef {{answered?: boolean | undefined, refused?: false | undefined, result?: unknown, reply?: StoreKept | undefined, correlation?: string | undefined}} StoreAnswerOrSilence */
/** What was read of the store's envelope (control-plane R23, R25): an answer and its result, the store's own refusal
 *  and its reply, or no answer, with the store's correlation id when it gave one; a reply is present with every refusal.
 * @typedef {StoreRefused | StoreAnswerOrSilence} StoreRead
 */
/** @typedef {(body: object, status: number) => Reply} JsonAnswer the plane's JSON answer */
/** @typedef {(reply: Promise<Response>) => Promise<StoreRead | null>} DoAnswer the plane's reader of the store's envelope, handed the stub's reply */
/** @typedef {(read: StoreRefused) => Reply} StoreRefusal the plane's relay of the store's own refusal, handed only a refusal with its reply */
/** @typedef {(op: string, correlation?: string | undefined) => Reply} StoreSilent the plane's answer for no answer, handed the correlation id when the store gave one */
/** The control plane's envelope helpers and stamps for `op=pdfstructure` and `op=pagetranscribe`.
 * @typedef {Object} ExtractionStamps
 * @property {JsonAnswer} json
 * @property {StoreSilent} storeSilent
 * @property {StoreRefusal | null} [storeRefusal] absent: the refusal is answered as `json(reply.body, reply.status)`
 * @property {DoAnswer | null} [doAnswer] absent: the envelope is read here by the same rule
 * @property {(op: string, error: string) => Reply} storageAbsent
 * @property {(op: string, argument: string, shape: string, error: string) => object} requiredArgument
 * @property {string | null} [cls] the caller class
 * @property {boolean | null} [session] whether a member session asked
 * @property {readonly string[] | ReadonlySet<string> | null} [caps] the session's capabilities
 * @property {string | null} [viewer]
 * @property {string | null} [author]
 * @property {string | null} [storeName] absent is `bio`
 * @property {unknown} [trace] forwarded only when a non-empty string
 * @property {unknown} [memberRef] forwarded only when a non-empty string
 */
/** The control plane's helpers for the acquire op's reading: each answers a `Response`, which capture relays as its own op's Response.
 * @typedef {Object} AcquireReadingStamps
 * @property {(body: object, status: number) => Response} [json] absent is this module's own JSON answer
 * @property {(op: string, correlation?: string | undefined) => Response} storeSilent
 * @property {((read: StoreRefused) => Response) | null} [storeRefusal]
 * @property {DoAnswer | null} [doAnswer]
 * @property {string | null} [storeName] absent is `bio`
 */
/** The instance's bindings this module reads.
 * @typedef {Object} ExtractionEnv
 * @property {{ get?: unknown } | null} [CAPTURES] evidence storage; held when its `get` is a function
 */
/** Capture's acquire answer, the members this module reads.
 * @typedef {Object} AcquireAnswer
 * @property {{ capture?: { sha256?: unknown } | null } | null} [document]
 */
/** What a failed read's call did.
 * @typedef {Object} Probe
 * @property {number | null} [status]
 * @property {unknown} [error]
 */
/** R87: a failed read's cause, as the deploy names it.
 * @typedef {Object} DeferralDiag
 * @property {string} name
 * @property {string} message
 * @property {number | null} status
 * @property {string} [correlation]
 */
/** A route's answer as the store relays `pdfstructure` and `pagetranscribe`.
 * @typedef {Object} RouteAnswer
 * @property {object} body
 * @property {number} status
 */
/** The store's `extractread` answer, the members this module reads.
 * @typedef {Object} ExtractReadAnswer
 * @property {unknown} reading
 * @property {unknown} text_units absent reads as undefined
 * @property {unknown} text_units_over_bound absent reads as undefined
 * @property {unknown} text_units_skipped absent reads as undefined
 */

/* R64 (N339, N349, K445): the store's answer is read through the plane's `doAnswer` when the caller hands it, as
   capture's handlers take it; the plane's door (`src/plane/door.mjs`) hands it. A caller that hands none (as
   legacy-index did, before it retired) has the envelope read here by control-plane R23's and R25's rule, so the
   answer is the same either way: `{answered, result, reply}` for the store's `{ok: true, result}`;
   `{answered: false, refused: true, reply}` for the store's own refusal (`ok: false` below 500); otherwise no answer
   (a silence is never read as an empty result, REC-52), carrying the correlation id of the store's own
   `STORE_INTERNAL_ERROR` when it gave one, and nothing else of the store's envelope (its `error` is a stack, R30). */
/* A value handed on as it is, its kind left unstated where a provider's stated kind cannot yet carry it (ARCH, "A conversion
   leaves unstated what a provider cannot yet take"): capture's `withReading` states an `AcquiredDoc` with a string digest it
   never reads, and answers `object` where it answers the acquire answer with its document. Listed for ARCH. */
/** @param v */
const unstated = (v) => v;
/** @type {RegExp} */
const CORRELATION = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** @param {Promise<StoreReply>} res @returns {Promise<StoreRead>} */
async function readAnswer(res) {
  /** @type {StoreReply | null} */
  let r = null;
  /** @type {unknown} */
  let out = null;
  try { r = await res; out = await r.json(); } catch { out = null; }
  if (!out || typeof out !== "object" || Array.isArray(out)) return { answered: false, result: undefined };
  const reply = { status: typeof r?.status === "number" ? r.status : 200, body: out };
  if ("ok" in out && out.ok === true) return { answered: true, result: "result" in out ? out.result : undefined, reply };
  if ("ok" in out && out.ok === false && reply.status < 500) return { answered: false, refused: true, result: undefined, reply };
  const correlation = "reason" in out && out.reason === "STORE_INTERNAL_ERROR" && "correlation" in out
    && typeof out.correlation === "string" && CORRELATION.test(out.correlation) ? out.correlation : undefined;
  return correlation ? { answered: false, result: undefined, correlation } : { answered: false, result: undefined };
}
/** @param {StoreStub} store @param {string} path @param {StorePost | undefined} init
 *  @param {DoAnswer | null | undefined} doAnswer @param {Probe | null} [probe]
 *  @returns {Promise<StoreRead | null>} */
async function ask(store, path, init, doAnswer, probe = null) {
  /* `probe`, when handed, learns what the call itself did (its status, or the error it threw), which the reader of the
     envelope below does not keep: `readAnswer` and the plane's `doAnswer` both reduce a failed call to no answer. */
  const res = (async () => {
    try { const r = await store.fetch(path, init); if (probe) probe.status = typeof r.status === "number" ? r.status : null; return r; }
    catch (e) { if (probe) probe.error = e; throw e; }
  })();
  return typeof doAnswer === "function" ? doAnswer(res) : readAnswer(res);
}

/* R64: the answer composed for a caller that hands no `json` (as legacy-index's call of `acquireReadingOp` did, before
   it retired; the plane's door hands its own): the store's envelope as the plane's `json` spells it, without the plane's catalogue
   decoration, which only the plane holds. */
/** @param {object} o @param {number} [status] @returns {Response} */
const jsonAnswer = (o, status = 200) => new Response(JSON.stringify(o, null, 1), {
  status, headers: { "content-type": "application/json", "access-control-allow-origin": "*" } });

/* R64 (K421, K444): what was read that is not an answer. The store's own refusal is relayed with its status, code and
   sentence, through the caller's `storeRefusal` when it hands one, else as the same answer composed here
   (`json(reply.body, reply.status)`, which is what `storeRefusal` answers); a reply that is no answer, or an answer
   with no result, is `storeSilent(op)` with the correlation id when the store gave one. Null for an answer. */
/** @template {object} R the reply the plane's helpers make
 *  @param {StoreRead | null} r @param {string} op
 *  @param {{ json: (body: object, status: number) => R, storeSilent: (op: string, correlation?: string | undefined) => R,
 *            storeRefusal?: ((read: StoreRefused) => R) | null | undefined }} plane
 *  @returns {R | null} */
function unanswered(r, op, { json, storeSilent, storeRefusal }) {
  if (r && r.refused && r.reply)
    return typeof storeRefusal === "function" ? storeRefusal(r) : json(r.reply.body, r.reply.status);
  if (!r || !r.answered || !r.result) return storeSilent(op, r ? r.correlation : undefined);
  return null;
}

/* A route's answer relayed at its status, read only where `unanswered` found an answer with a result. */
/** @param {JsonAnswer} json @param {StoreRead | null} r @returns {Reply} */
const routeReply = (json, r) => {
  const a = /** @type {RouteAnswer} decodes its own route's answer */ (r?.result);
  return json(a.body, a.status);
};

/** R31–R35: op=pdfstructure. The digest must be 64 lowercase hex (the required-argument refusal) and the instance
 *  must hold evidence storage (the storage-absent refusal); the rest is the Durable Object's (`pdfStructure`),
 *  handed the control plane's stamps.
 *  @param {URL} url @param {ExtractionEnv} env @param {StoreStub} store @param {ExtractionStamps} stamps
 *  @returns {Promise<Reply>} */
export async function pdfStructureOp(url, env, store, { json, storeSilent, storeRefusal, doAnswer, storageAbsent,
                                                        requiredArgument, cls, session, caps, viewer, author, storeName }) {
  const op = "pdfstructure";
  if (typeof env.CAPTURES?.get !== "function") return storageAbsent(op, "R2 is not configured on this instance");
  const sha = (url.searchParams.get("sha256") || "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sha))
    return json({ ok: false, ...requiredArgument("pdfstructure", "sha256", "<64 lowercase hex>",
      "pdfstructure requires sha256=<64 lowercase hex>") }, 400);
  const q = new URLSearchParams({ sha256: sha, cls: cls || "", session: session ? "1" : "0",
    caps: [...(caps || [])].join(","), viewer: viewer || "", author: author || "", store: storeName || "bio" });
  if (url.searchParams.has("ocr")) q.set("ocr", url.searchParams.get("ocr") ?? "");
  const r = await ask(store, `http://x/pdfstructure?${q}`, undefined, doAnswer);
  return unanswered(r, op, { json, storeSilent, storeRefusal }) ?? routeReply(json, r);
}

/** R71: op=pagetranscribe, refused here as R31 refuses: no evidence storage (the storage-absent refusal), a digest
 *  that is not 64 lowercase hex (the required-argument refusal); the rest is the Durable Object's (`pageTranscribe`),
 *  handed the control plane's stamps and the project the act names as its payer (`project`, when given). (T50; N1082;
 *  R72) The door's `trace` and `memberRef` are stamps beside `author`, forwarded to the store only when each is a
 *  non-empty string, and never read from the url or a body. Exported for control-plane R74 to route (L11); not in
 *  `EXTRACTION_OPS`, so the plane's door does not reach it before op-declarations R47 declares it (K2635).
 *  @param {URL} url @param {ExtractionEnv} env @param {StoreStub} store @param {ExtractionStamps} stamps
 *  @returns {Promise<Reply>} */
export async function pageTranscribeOp(url, env, store, { json, storeSilent, storeRefusal, doAnswer, storageAbsent,
                                                          requiredArgument, cls, session, caps, viewer, author, storeName,
                                                          trace, memberRef }) {
  const op = "pagetranscribe";
  if (typeof env.CAPTURES?.get !== "function") return storageAbsent(op, "R2 is not configured on this instance");
  const sha = (url.searchParams.get("sha256") || "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sha))
    return json({ ok: false, ...requiredArgument(op, "sha256", "<64 lowercase hex>",
      "pagetranscribe requires sha256=<64 lowercase hex>") }, 400);
  const q = new URLSearchParams({ sha256: sha, cls: cls || "", session: session ? "1" : "0",
    caps: [...(caps || [])].join(","), viewer: viewer || "", author: author || "", store: storeName || "bio" });
  const project = url.searchParams.get("project");
  if (project) q.set("project", project);
  if (typeof trace === "string" && trace) q.set("trace", trace);
  if (typeof memberRef === "string" && memberRef) q.set("memberRef", memberRef);
  const r = await ask(store, `http://x/pagetranscribe?${q}`, undefined, doAnswer);
  return unanswered(r, op, { json, storeSilent, storeRefusal }) ?? routeReply(json, r);
}

/* The ops `extractionOp` answers, which the control plane routes here (host-governor's `GOVERNOR_OPS` precedent). */
/** @type {readonly string[]} */
export const EXTRACTION_OPS = Object.freeze(["pdfstructure"]);

/** The control plane's dispatch of this module's op (legacy-index map §4.4, K649 (7)): `op=pdfstructure` (R31–R35),
 *  moved out of `src/index.mjs` with the stamps it hands, which stay the control plane's (the caller class, whether
 *  a member session asked and its capabilities, the viewer, the author). `getStore` answers the Durable Object stub
 *  the op is scoped to. Answers the op's response, or null for an op that is not this module's.
 *  @param {string | null} op @param {URL} url @param {ExtractionEnv} env @param {() => StoreStub} getStore
 *  @param {ExtractionStamps} stamps
 *  @returns {Promise<Reply | null>} */
export async function extractionOp(op, url, env, getStore, stamps) {
  if (op === "pdfstructure") return pdfStructureOp(url, env, getStore(), stamps);
  return null;
}

/** R1 (K72 (8)): the acquire op's reading. `answer` is capture's acquire answer; the Durable Object reads the
 *  document it filed (`read`) and the answer carries the reading and its text units on the document, as it always
 *  did. Answers `{response}` (the store's own refusal relayed, R64) or `{body}`. `json` defaults to the plane's JSON
 *  answer for a caller that hands none (as legacy-index did, before it retired; the plane's door hands its own).
 *  (R87; fix round 6, G4; K4428) The capture is already kept when this runs, so a call that comes back as no answer (the
 *  stub threw, or the reply was no envelope) never turns the act into a failed one: the body is the acquire answer with
 *  `reading_pending: true`, which the door reads off the answer to owe the reading to the ledger, and `diag`, `{name,
 *  message, status, correlation?}` of the failed call (not drawn; read by walks), also written once with `console.error`,
 *  so the deploy names the cause.
 *  @template {AcquireAnswer} A
 *  @param {A} answer @param {StoreStub} store @param {AcquireReadingStamps} stamps
 *  @returns {Promise<{ response: Response | null } | { body: A & { reading_pending: true, diag: DeferralDiag } } | { body: A }>} */
export async function acquireReadingOp(answer, store, { json = jsonAnswer, storeSilent, storeRefusal, doAnswer, storeName }) {
  /** @type {Probe} */
  const probe = {};
  const r = await ask(store, `http://x/extractread?store=${encodeURIComponent(storeName || "bio")}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ document: answer.document }) }, doAnswer, probe);
  if (r && r.refused && r.reply) return { response: unanswered(r, "acquire", { json, storeSilent, storeRefusal }) };
  if (!r || !r.answered || !r.result) return { body: { ...answer, reading_pending: true, diag: deferralDiag(answer, probe, r) } };
  const out = /** @type {ExtractReadAnswer} decodes its own route's answer */ (r.result);
  const body = unstated(withReading)(answer, { reading: out.reading, textUnits: out.text_units || null,
                                     textUnitsOverBound: out.text_units_over_bound || 0 });
  /* D-724 (reading-pipeline R15): the units left out, named, beside the count. */
  if (out.text_units_skipped) body.document.text_units_skipped = out.text_units_skipped;
  return { body };
}

/* R87: what the deploy needs to name a failed read's cause: the error's name and message, the reply's status, the store's
   own correlation id when it gave one. One log line; nothing of the store's envelope (its `error` is a stack, R30). */
/** @param {AcquireAnswer} answer @param {Probe} probe @param {StoreRead | null} r @returns {DeferralDiag} */
function deferralDiag(answer, probe, r) {
  const e = probe.error;
  const eo = (typeof e === "object" && e !== null) || typeof e === "function" ? e : null;
  /** @type {DeferralDiag} */
  const diag = { name: eo && "name" in eo && typeof eo.name === "string" ? eo.name : (e ? "Error" : "NoAnswer"),
                 message: String(eo && "message" in eo && eo.message ? eo.message : e ? e : "STORE_REPLY_NOT_AN_ANSWER").slice(0, 300),
                 status: typeof probe.status === "number" && Number.isInteger(probe.status) ? probe.status : null,
                 ...(r && r.correlation ? { correlation: r.correlation } : {}) };
  const sha = answer && answer.document && answer.document.capture ? answer.document.capture.sha256 : null;
  try { console.error(JSON.stringify({ event: "extraction.acquire_read_unanswered", sha: typeof sha === "string" ? sha : null, ...diag })); }
  catch { /* the log is where it can be written; the capture stands */ }
  return diag;
}
