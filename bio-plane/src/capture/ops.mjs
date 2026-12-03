/* capture — the op handlers the control plane routes to (layers.md ruling 2, K3), moved from `legacy-index` in T4.
 * Routing, authentication and the response envelope stay the control plane's: `json`, `storeSilent`,
 * `storageAbsent`, `requiredArgument`, `doAnswer` (the one reader of a Durable Object's envelope, N247: a body
 * that is not the store's `{ok: true, result}` is not an answer, and a silence is never read as an empty result,
 * REC-52) and `storeRefusal` (control-plane R23's relay of the store's own refusal) are passed in, with the stamps it
 * decided (the caller class, the viewer, the member). `store` is the Durable Object stub the op is scoped to. */
import { normalizeAddress } from "../subresources.mjs";
import { CAPTURE_CHECKS } from "./checks.mjs";
import { say } from "./words.mjs";
import { localize } from "../setup-words/index.mjs";
import { ACQUIRE_GRADE_NOTE, CAPTURE_MAX } from "../acquisition/index.mjs";
import { statement as boundStatement } from "../read-bounds.mjs";
import { PLATFORM_FIGURES } from "../byte-ledger.mjs";
import { createSha256 } from "../record-grammar/index.mjs";
/** @import { ByteLedger } from "../byte-ledger.mjs" */

/* The kinds this module's handlers take and answer. The control plane's helpers and stamps are handed in, so their kinds
   are stated here as these handlers call them; the store is the Durable Object's stub, reached only by `fetch`, and its
   routes' answers are this module's own (`captureOps`), read through the control plane's `doAnswer`. */
/** A value as an answer's JSON carries it (a member that is `undefined` is left out when it is written).
 * @typedef {string | number | boolean | null | undefined | ReplyList | ReplyRecord} ReplyValue */
/** @typedef {ReplyValue[]} ReplyList */
/** @typedef {{[key: string]: ReplyValue}} ReplyRecord */
/* `R` is the kind of the reply the control plane's helpers make (a `Response` at the door): these handlers only hand it on. */
/** The control plane's `json(body, status)`: the reply it sends.
 * @template R @typedef {(body: ReplyValue, status?: number) => R} JsonReply */
/** The control plane's `storeSilent(op, correlation)` (control-plane R25).
 * @template R @typedef {(op: string, correlation?: string | undefined) => R} StoreSilent */
/** The control plane's `storeRefusal(read)` (control-plane R23).
 * @template R @typedef {(read: StoreRead) => R} StoreRefusal */
/** The control plane's `storageAbsent(op, detail)`.
 * @template R @typedef {(op: string, detail: string) => R} StorageAbsent */
/** The control plane's `requiredArgument(op, argument, shape, error)`: the fields of its refusal. @typedef {(op: string, argument: string, shape: string, error: string) => ReplyRecord} RequiredArgument */
/** The store's reply as `doAnswer` read it: its status and its JSON envelope. @typedef {{status: number, body: ReplyValue}} StoreReply */
/**
 * What `doAnswer` (control-plane R23, R25) read from one store call: an answer (`answered`, the route's `result`), the
 * store's own refusal (`refused`, with its `reply`), or a silence (with the store's `correlation`, when it named one).
 * @typedef {Object} StoreRead
 * @property {boolean | undefined} [answered]
 * @property {boolean | undefined} [refused]
 * @property {StoreReply | undefined} [reply]
 * @property {unknown} [result] the route's answer, read where it is used
 * @property {string | undefined} [correlation]
 */
/** The control plane's `doAnswer(reply)`, the one reader of the store's envelope. @typedef {(reply: Promise<Response>) => Promise<StoreRead>} DoAnswer */
/** A request an op sends the store: a JSON body by POST. @typedef {{method: "POST", headers: {[name: string]: string}, body: string}} StorePost */
/** The Durable Object's stub an op is scoped to, as these handlers reach it. @typedef {{fetch: (url: string, init?: StorePost) => Promise<Response>}} CaptureStub */
/** An object the evidence bucket holds, as a get answers it. @typedef {{body: ReadableStream<Uint8Array> | null}} HeldObject */
/** What the evidence bucket answers of a held object's head. @typedef {{size: number}} HeldHead */
/**
 * The evidence bucket (`CAPTURES`), as op=capture reads and writes it.
 * @typedef {Object} CaptureBucket
 * @property {(key: string, options?: {range: Headers}) => Promise<HeldObject | null | undefined>} get
 * @property {(key: string) => Promise<HeldHead | null | undefined>} head
 * @property {(key: string, body: Uint8Array, options: {sha256: string}) => unknown} put
 */
/** The Worker's environment, as these handlers read it: the evidence bucket, when configured. @typedef {{CAPTURES?: CaptureBucket | null | undefined}} CaptureEnv */
/** The Worker's environment, as op=acquire reads it: whether the evidence bucket can be written (`put`). @typedef {{CAPTURES?: {readonly [member: string]: unknown} | null | undefined}} AcquireEnv */

/**
 * @template R
 * @typedef {{json: JsonReply<R>, storeSilent: StoreSilent<R>, storeRefusal?: StoreRefusal<R> | null | undefined}} Relay */
/** R64 (N339, K421): the one way this module's handlers answer what `doAnswer` read that was not an answer. The
 *  store's own refusal (`refused`: `ok: false` below 500, control-plane R23) is relayed with the store's status, code
 *  and sentence, through the caller's `storeRefusal` when it hands one, else as the same answer composed here
 *  (`json(reply.body, reply.status)`, which is what `storeRefusal` answers); only a reply that is no answer is
 *  `storeSilent(op)`, carrying the correlation id `doAnswer` read from the store's internal error, when it gave one
 *  (control-plane R25; N349). A sub-read inside a longer act is relayed the same way (K444). Null when `out` is an
 *  answer.
 * @template {object} R
 * @param {StoreRead} out what `doAnswer` read
 * @param {string} op the op, as the silence names it
 * @param {Relay<R>} relay
 * @returns {R | null}
 */
export function relayUnanswered(out, op, { json, storeSilent, storeRefusal }) {
  if (out.refused && out.reply)
    return typeof storeRefusal === "function" ? storeRefusal(out) : json(out.reply.body, out.reply.status);
  if (!out.answered) return storeSilent(op, out.correlation);
  return null;
}

/**
 * @template R
 * @typedef {Relay<R> & {doAnswer: DoAnswer, viewer?: string | null | undefined}} LinksHandlers */
/** R27, R29, D-701: op=links. `address=` what points at an address; `capture=` a document's outbound links with their
 *  verdicts; `host=` how a host's navigation changed between captures (R29's per-host read). Every row passes the
 *  caller's viewer before it is counted.
 * @template {object} R
 * @param {URL} url
 * @param {CaptureStub} store
 * @param {LinksHandlers<R>} handlers
 * @returns {Promise<R>}
 */
export async function linksOp(url, store, { json, storeSilent, storeRefusal, doAnswer, viewer }) {
  /* N90: the caller's page, forwarded; the route bounds a read the caller did not. */
  const v = `viewer=${encodeURIComponent(viewer ?? "")}`
    + ["limit", "after"].map((k) => { const given = url.searchParams.get(k); return given ? `&${k}=${encodeURIComponent(given)}` : ""; }).join("");
  const address = url.searchParams.get("address");
  const capture = url.searchParams.get("capture");
  const host = url.searchParams.get("host");
  /** @type {StoreRead} */
  let r;
  if (address) r = await doAnswer(store.fetch(`http://x/linksto?address=${encodeURIComponent(normalizeAddress(address))}&${v}`));
  else if (host) r = await doAnswer(store.fetch(`http://x/navchanges?host=${encodeURIComponent(host)}&${v}`));
  else if (/^[0-9a-f]{64}$/.test(capture || "")) r = await doAnswer(store.fetch(`http://x/resolvelinks?capture=${capture}&${v}`));
  else return json({ ok: false, reason: "NEED_CAPTURE_OR_ADDRESS",
    detail: "pass capture=<sha256> for a document's outbound links, address=<url> for what points at it, "
          + "or host=<host> for how that host's navigation changed between captures" }, 400);
  const unanswered = relayUnanswered(r, "links", { json, storeSilent, storeRefusal });
  if (unanswered) return unanswered;
  return json({ ok: true, .../** @type {ReplyRecord | null | undefined} the store's own route's answer (R2) */ (r.result) });
}

/* R63 (N285, K275): the fields `evidenceAbsent` fixes, which a caller's `extra` adds beside and never replaces. */
const EVIDENCE_ABSENT_FIXED = new Set(["ok", "reason", "code", "check", "translation", "sha256", "store"]);

/**
 * @typedef {{ok: false, reason: "EVIDENCE_NOT_HELD", code: "EVIDENCE_NOT_HELD", check: string, translation: string,
 *            sha256: ReplyValue, store: ReplyValue, [field: string]: ReplyValue}} EvidenceAbsentBody */
/** R63: THE one answer to one condition, no evidence object is held under a digest, so the code is minted at one site:
 *  this module's R21 get and extraction's R31 answer through it. Answers `{status: 404, body}`, the body
 *  `{ok: false, reason: "EVIDENCE_NOT_HELD", code, check, translation, sha256, store}` and a caller's `extra` fields
 *  beside them; the control plane's envelope sends it. The code was `NOT_FOUND`, a word any module could mint, so the
 *  door could not read this row without lending it to them (N347, K440); its row (C-118.1) and sentence are
 *  unchanged. It writes nothing and never throws.
 * @param {ReplyValue} sha the digest asked for, answered as it was handed (absent is `null`)
 * @param {ReplyValue} store the store's name, answered as it was handed (absent is `null`)
 * @param {ReplyValue} [extra] a caller's fields to add beside the fixed ones; anything but a plain object adds none
 * @returns {{status: 404, body: EvidenceAbsentBody}}
 */
export function evidenceAbsent(sha, store, extra = null) {
  /** @type {Array<[string, ReplyValue]>} */
  let own = [];
  try {
    if (extra && typeof extra === "object" && !Array.isArray(extra))
      own = Object.entries(extra).filter(([k]) => !EVIDENCE_ABSENT_FIXED.has(k));
  } catch { own = []; }
  /* DEC-49 REGION is-evidence-held */
  const row = CAPTURE_CHECKS.EVIDENCE_NOT_HELD;
  return { status: 404, body: { ok: false, reason: "EVIDENCE_NOT_HELD", code: "EVIDENCE_NOT_HELD", check: row.check,
                                translation: row.translation, sha256: sha ?? null, store: store ?? null,
                                ...Object.fromEntries(own) } };
  /* END DEC-49 REGION is-evidence-held */
}

/** R111 (fix round 9; G124b): a ceiling a caller may only LOWER (a scaled figure for a test): the real figure, or the given one when it is a whole number below it. */
/** @param {number} real @param {unknown} given @returns {number} */
const lowered = (real, given) => (Number.isSafeInteger(given) && typeof given === "number" && given >= 0 && given < real ? given : real);

/** R111: the 413 a put over a ceiling is answered with: its size and the figure it was judged against (`size`, `bound`), the sentence's key and the sentence. The
 *  capture ceiling is the archive row of `READ_BOUNDS` (`CAPTURE_MAX`); the request ceiling is the platform's entry of `PLATFORM_FIGURES`; the lower is the one named.
 * @param {number} size @param {boolean} request @param {number} bound
 * @param {{storeName?: string | null | undefined, cls?: string | null | undefined}} stamps
 * @returns {ReplyRecord} */
function putTooLarge(size, request, bound, { storeName, cls }) {
  return { ok: false, reason: "TOO_LARGE", size, bound, bytes: size, maxBytes: bound,
           key: request ? "capture.ops.body_over_request_ceiling" : boundStatement("archive", "uploaded_bytes", size).key,
           detail: request
             ? localize("capture.ops.body_over_request_ceiling", "the body is larger than the {bound} bytes one request may carry, so it was refused whole; nothing was written", { bound: String(bound) })
             : localize("capture.ops.body_over_capture_ceiling", "the body is larger than the {bound} bytes this surface keeps as one capture, so it was refused whole; nothing was written", { bound: String(bound) }),
           store: storeName, tokenClass: cls };
}

/**
 * @template R
 * @typedef {Object} ObjectHandlers
 * @property {JsonReply<R>} json
 * @property {StorageAbsent<R>} storageAbsent
 * @property {RequiredArgument} requiredArgument
 * @property {(sha: string) => string} key a digest's object key in this store's namespace
 * @property {string | null | undefined} [storeName]
 * @property {string | null | undefined} [cls]
 * @property {ByteLedger | null | undefined} [ledger]
 * @property {{capture?: unknown, request?: unknown} | null | undefined} [bounds]
 */
/** R21: op=capture, the evidence store by digest. A put whose body hashes to anything else is refused naming both
 *  digests; an object already held is not rewritten; a get answers the bytes (206 for a range) or R63's absence.
 *  `key` is the object key of a digest in this store's namespace.
 *
 *  R111 (fix round 9; G124b): a put is bounded BEFORE its body is held: a length it declares over the ceiling (the lower of `CAPTURE_MAX` and the platform's
 *  request-body entry of `PLATFORM_FIGURES`) is refused 413 naming its size and the figure before one byte is read, and a body that goes past it while it streams is
 *  refused and cancelled. The body is held ONCE (the old read held the request's buffer and a copy for the digest): its bytes are collected into one buffer as they
 *  arrive, hashed as they arrive, and put; the byte `ledger` (`runtime-limits`; none handed, none counted) counts what is held and is empty again when the put is
 *  answered. `bounds` only lowers the figures (a scaled bound for a test).
 * @template {object} R
 * @param {Request} req
 * @param {URL} url
 * @param {CaptureEnv} env
 * @param {ObjectHandlers<R>} handlers
 * @returns {Promise<R | Response>}
 */
export async function captureObjectOp(req, url, env, { json, storageAbsent, requiredArgument, key, storeName, cls, ledger = null, bounds = null }) {
  if (typeof env.CAPTURES?.get !== "function") return storageAbsent("capture", "R2 is not configured on this instance");
  const sha = (url.searchParams.get("sha256") || "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sha))
    return json({ ok: false, ...requiredArgument("capture", "sha256", "<64 lowercase hex>",
      "capture requires sha256=<64 lowercase hex>") }, 400);
  const k = key(sha);
  if (req.method === "PUT" || req.method === "POST") {
    const capMax = lowered(CAPTURE_MAX, bounds && bounds.capture), reqMax = lowered(PLATFORM_FIGURES.request_body_max.value, bounds && bounds.request);
    const ceiling = Math.min(capMax, reqMax), request = reqMax <= capMax;
    const counting = !!ledger && typeof ledger.hold === "function" && typeof ledger.release === "function";
    let held = 0;
    /** @param {number} n */
    const hold = (n) => { if (counting && ledger && n > 0) { try { ledger.hold(n, "put"); held += n; } catch { /* a ledger that cannot count */ } } };
    const release = () => { if (counting && ledger && held > 0) { try { ledger.release(held, "put"); } catch { /* a ledger that cannot count */ } held = 0; } };
    /** @param {number} size */
    const refuse = async (size) => {
      try { await (req.body && typeof req.body.cancel === "function" ? req.body.cancel() : null); } catch { /* already closed */ }
      return json(putTooLarge(size, request, ceiling, { storeName, cls }), 413);
    };
    try {
      const said = req.headers.get("content-length");
      const declared = typeof said === "string" && /^\d{1,15}$/.test(said.trim()) ? Number(said.trim()) : null;
      if (declared !== null && declared > ceiling) return await refuse(declared);
      /** @type {Uint8Array} */
      let body;
      let total = 0;
      const sum = createSha256();
      if (!req.body) body = new Uint8Array(0);
      else {
        const reader = req.body.getReader();
        /* a declared length is allocated once and filled as the body arrives; with none, the chunks are collected and joined into one buffer at the end */
        let buf = declared !== null ? new Uint8Array(declared) : null;
        if (buf) hold(buf.length);
        /** @type {Uint8Array[]} */
        const chunks = [];
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.length;
          if (total > ceiling) { try { await reader.cancel(); } catch { /* already closed */ } return json(putTooLarge(total, request, ceiling, { storeName, cls }), 413); }
          sum.update(value);
          /* a body longer than its declared length goes on as an undeclared one: what was filled is kept as the first chunk (the ceiling still binds) */
          if (buf && total > buf.length) { chunks.push(buf.subarray(0, total - value.length)); buf = null; }
          if (buf) buf.set(value, total - value.length);
          else { chunks.push(value); hold(value.length); }
        }
        if (buf) body = buf.length === total ? buf : buf.subarray(0, total);
        else {
          body = new Uint8Array(total);
          hold(total);
          let at = 0;
          for (const c of chunks) { body.set(c, at); at += c.length; }
          chunks.splice(0);
        }
      }
      const digest = sum.hex();
      if (digest !== sha)
        return json({ ok: false, reason: "INTEGRITY", detail: localize("capture.ops.body_hash_mismatch", "body hash does not match the sha256 parameter"),
                      expected: sha, got: digest, store: storeName, tokenClass: cls }, 400);
      const existing = await env.CAPTURES.head(k);
      if (existing) return json({ ok: true, sha256: sha, bytes: existing.size, existed: true, store: storeName, tokenClass: cls });
      await env.CAPTURES.put(k, body, { sha256: digest });
      return json({ ok: true, sha256: sha, bytes: body.length, existed: false, store: storeName, tokenClass: cls });
    } finally { release(); }
  }
  const wantRange = req.headers.get("range");
  const obj = await env.CAPTURES.get(k, wantRange ? { range: req.headers } : undefined);
  const dl = (url.searchParams.get("dl") || "").replace(/[^\w.\- ]/g, "").slice(0, 120);
  if (!obj) { const a = evidenceAbsent(sha, storeName, { tokenClass: cls }); return json(a.body, a.status); }
  /** @type {Array<[string, string]>} */
  const headers = [["content-type", "application/octet-stream"], ["access-control-allow-origin", "*"], ["x-capture-sha256", sha]];
  if (dl) headers.push(["content-disposition", `attachment; filename="${dl}"`]);
  return new Response(obj.body, { status: wantRange ? 206 : 200, headers });
}

/* ---- the archive fallback's decision half (D-99 / ARCHIVE-FALLBACK.md) ----
 *
 * ARCHIVE.ORG IS A BACKUP SOURCE, NEVER A PRIMARY ONE (RULED). This refuses
 * unless the source-failure counter says the document has actually been
 * unreachable: three consecutive failures the SOURCE produced, or a failing
 * run of fourteen days. D-104's exclusion is what makes that fence mean
 * something, because our own governor declining to ask never advances it.
 * Without the fence, sustained politeness would load somebody else's
 * infrastructure to solve a problem we made.
 *
 * It fetches through the same governor as everything else, and its host
 * appetite is set conservatively from THEIR published figures rather than
 * discovered by probing for the wall. Bob, 2026-07-31: there is no need to
 * push traffic to the breaking point; there is plenty of time.
 * (Moved from `legacy-index` beside the op's call, N247.) */
/** R73 (`acquisition` R3): op=archivelookup, forwarded to the service.
 * @template {object} R
 * @param {Request} req
 * @param {URL} url
 * @param {CaptureStub} store
 * @param {Relay<R> & {doAnswer: DoAnswer}} handlers
 * @returns {Promise<R>} */
export async function archiveLookupOp(req, url, store, { json, storeSilent, storeRefusal, doAnswer }) {
  /** @type {unknown} */
  const body = req.method === "POST" ? await req.json().catch(() => null) : null;
  const address = memberOf(body, "address") || url.searchParams.get("address");
  const r = await doAnswer(store.fetch("http://x/archivelookup", { method: "POST", headers: { "content-type": "application/json" },
                                                                   body: JSON.stringify({ address }) }));
  const unanswered = relayUnanswered(r, "archivelookup", { json, storeSilent, storeRefusal });
  if (unanswered) return unanswered;
  const answer = /** @type {StoreReply} the store's own route's answer (R2) */ (r.result);
  return json(answer.body, answer.status);
}

/* Acquisition: the fetch layer the intake doctrine calls M2'.
 *
 * What it produces is Grade B and says so. The doctrine's Section 3 is
 * precise: Grade B is "the document bytes as fetched by a capable surface,
 * hashed at receipt, with locator and instant", and Grade A requires a WACZ
 * or equivalent chain-of-custody capture of the source as served, which a
 * Worker cannot produce. Claiming A here would be the one thing the grading
 * scheme exists to prevent, since "a claim about evidence is only as strong
 * as its weakest named layer".
 *
 * It writes no bundle state. The doctrine: "No intake path writes live
 * state; the daemon and the member are writers like every writer." So this
 * returns a provenance document and the caller promotes it.
 * (Moved from `legacy-index` beside the op's call, N247.) */
/** R99 (T51; K4234; plane R55): the door's `trace`, handed in process, reaches the store's acquire as the header
 *  `x-civicsmith-trace`, so the object holds this acquire's timings under it (plane #44). Only a printable string of at
 *  most 200 characters is sent (the shape `signin-door` R3 mints); never in the query or the body. None handed, no header. */
/* A member of a value, read as the language reads `v[k]` for a name no string, number or boolean carries: an object's or
   a function's member, `undefined` from any other value. */
/** @typedef {{[key: string]: unknown}} Members an object's members, unknown until read */
/** @param {unknown} x @returns {x is Members} */
const hasMembers = (x) => (x !== null && typeof x === "object") || typeof x === "function";
/** @param {unknown} v @param {string} k @returns {unknown} */
const memberOf = (v, k) => (hasMembers(v) ? v[k] : undefined);

const TRACE_HEADER = "x-civicsmith-trace";
const TRACE_VALUE = /^[\x21-\x7e]{1,200}$/;

/**
 * @template R
 * @typedef {Object} AcquireHandlers
 * @property {JsonReply<R>} json
 * @property {StoreSilent<R>} storeSilent
 * @property {StoreRefusal<R> | null | undefined} [storeRefusal]
 * @property {StorageAbsent<R>} storageAbsent
 * @property {DoAnswer} doAnswer
 * @property {string | null | undefined} [cls]
 * @property {unknown} [member] a member session, when truthy
 * @property {string | null | undefined} [sessMember]
 * @property {string | null | undefined} [storeName]
 * @property {unknown} [trace] the door's trace; only a printable string of at most 200 characters is sent
 * @property {unknown} [viewer] the caller's sight; anything but a string sees nothing
 */
/** The filed document of an acquire's answer, as the store's acquire route answers it. @typedef {{capture?: ReplyRecord, [field: string]: ReplyValue}} FiledDocument */
/** An acquire's answer as the store's route answers it: the filed capture's, or another (a refusal inside the answer). @typedef {{ok?: ReplyValue, document?: FiledDocument, render?: ReplyRecord, [field: string]: ReplyValue}} AcquireBody */
/** The filed capture's answer. @typedef {{ok: true, document: FiledDocument, render?: ReplyRecord, [field: string]: ReplyValue}} AcquireAnswer */
/** What acquireOp answers: a reply to send, or the filed capture's answer.
 * @template R @typedef {{response: R, answer?: undefined} | {answer: AcquireAnswer, response?: undefined}} Acquired */
/** @param {AcquireBody | null | undefined} a @returns {a is AcquireAnswer} */
const isFiled = (a) => !!a && a.ok === true && !!a.document;
/** R73 (`acquisition` R1–R23), K72 (11): op=acquire, forwarded to the service with the control plane's stamps. Answers `{response}`
 *  (a refusal, a silence) or `{answer}`, the filed capture's answer, which `extraction` reads from the stored primary
 *  itself (`acquisition` R8, K49; N103: no second read of the primary here).
 * @template {object} R
 * @param {Request} req
 * @param {AcquireEnv} env
 * @param {CaptureStub} store
 * @param {AcquireHandlers<R>} handlers
 * @returns {Promise<Acquired<R>>}
 */
export async function acquireOp(req, env, store, { json, storeSilent, storeRefusal, storageAbsent, doAnswer, cls, member, sessMember,
                                                    storeName, trace = null, viewer = null }) {
  if (req.method !== "POST") return { response: json({ ok: false, error: "acquire is a POST" }, 405) };
  if (typeof env.CAPTURES?.put !== "function")
    return { response: storageAbsent("acquire", say("capture.response.group_civicsmith_evidence")) };
  /** @type {unknown} */
  const body = await req.json().catch(() => null);
  /* G32 (R106): the caller's sight, so the held copy the fetch is made conditional on is one this caller may see; none handed sees nothing. */
  const q = new URLSearchParams({ cls: cls || "", member: member ? "1" : "0", sessMember: sessMember || "", store: storeName || "bio",
                                  viewer: typeof viewer === "string" ? viewer : "" });
  /** @type {{[name: string]: string}} */
  const headers = { "content-type": "application/json" };
  if (typeof trace === "string" && TRACE_VALUE.test(trace)) headers[TRACE_HEADER] = trace;
  const r = await doAnswer(store.fetch(`http://x/acquire?${q}`, { method: "POST", headers, body: JSON.stringify(body || {}) }));
  const unanswered = relayUnanswered(r, "acquire", { json, storeSilent, storeRefusal });
  if (unanswered) return { response: unanswered };
  const { status, body: answer } = /** @type {{status: number, body: AcquireBody | null | undefined}} the store's own route's answer (R2) */ (r.result);
  if (!isFiled(answer)) return { response: json(answer, status) };
  return { answer };
}

/** G27: whether a read after a kept acquire failed (it threw, answered nothing, or was reported by the reader as unanswered with a
 *  `diag`), as against answering, being refused by the store (`response`) or being deferred by the reader's own choice.
 * @param {ReadOutcome<object> | null | undefined} read
 * @returns {boolean} */
function readFailed(read) {
  if (read && read.response) return false;
  if (!read || read.failed || !read.body || typeof read.body !== "object") return true;
  return memberOf(read.body, "reading_pending") === true && !!memberOf(read.body, "diag");
}

/** G27: whether the object said it is overloaded, which Cloudflare says is not to be retried: the flag on a thrown error or on the
 *  reader's `diag`, else the words the platform gives that error.
 * @param {ReadOutcome<object> | null | undefined} read
 * @returns {boolean} */
function readOverloaded(read) {
  const e = read && read.failed, d = read && read.body && memberOf(read.body, "diag");
  if ((e && memberOf(e, "overloaded") === true) || (d && memberOf(d, "overloaded") === true)) return true;
  const said = e ? memberOf(e, "message") : d ? memberOf(d, "message") : "";
  return typeof said === "string" && /overloaded/i.test(said);
}

/** K72 (8): the op's answer, the reading block's findings placed on the document beside the profile, as the answer
 *  always carried them.
 * @param {AcquireAnswer} answer the filed capture's answer
 * @param {{reading?: ReplyValue, textUnits?: ReplyValue, textUnitsOverBound?: ReplyValue}} findings the reading block's
 * @returns {AcquireAnswer} */
export function withReading(answer, { reading, textUnits, textUnitsOverBound }) {
  const { file, locator, retrieved, profile, ...rest } = answer.document;
  return { ...answer, document: { file, locator, retrieved, profile, reading,
    ...(textUnits ? { text_units: textUnits } : {}), ...(textUnitsOverBound ? { text_units_over_bound: textUnitsOverBound } : {}),
    ...rest } };
}

/** What the door's reader answers of a kept acquire: the reply to send (`response`), or the reading's `body`.
 * @template R @typedef {{response?: R, body?: ReplyValue}} AcquiredRead */
/** A read made here: the reader's answer, or what it threw (`failed`).
 * @template R @typedef {AcquiredRead<R> & {failed?: unknown}} ReadOutcome */
/**
 * @template R
 * @typedef {LinksHandlers<R> & ObjectHandlers<R> & AcquireHandlers<R> & {
 *   readAcquired: (answer: AcquireAnswer, store: CaptureStub) => Promise<AcquiredRead<R> | null | undefined>
 * }} CaptureHandlers */
/** The legacy-index map's §4.4 plain move (K649 (7)): the dispatch of this module's gated ops, `links`, `capture`,
 *  `archivelookup` and `acquire`, moved out of `src/index.mjs`. The control plane routes and authenticates and hands in
 *  what it decided: its envelope helpers (`json`, `storeSilent`, `storeRefusal`, `doAnswer`, `storageAbsent`,
 *  `requiredArgument`), its stamps (`cls`, `member`: a member session, `sessMember`, `viewer`, `storeName`), `key` (a
 *  digest's object key in this store's namespace), `store()` (the Durable Object stub the op is scoped to, reached only
 *  by an op that asks the store) and `readAcquired(answer, store)`, the reading of what an acquire filed, which is
 *  `extraction`'s (its `acquireReadingOp`, a later module this one cannot import): the op forwards to the acquisition,
 *  hands the filed document to the reader and adds only the grade note, running no reading of its own (K72 (8), N265).
 *  Answers the op's Response, or null for an op that is not one of these four.
 * @template {object} R
 * @param {string} op
 * @param {Request} req
 * @param {URL} url
 * @param {CaptureEnv} env
 * @param {() => CaptureStub} store
 * @param {CaptureHandlers<R>} h
 * @returns {Promise<R | Response | null>}
 */
export async function captureOp(op, req, url, env, store, h) {
  const { json, storeSilent, storeRefusal, doAnswer } = h;
  if (op === "links") return linksOp(url, store(), { json, storeSilent, storeRefusal, doAnswer, viewer: h.viewer });
  if (op === "capture")
    return captureObjectOp(req, url, env, { json, storageAbsent: h.storageAbsent, requiredArgument: h.requiredArgument, key: h.key,
                                            storeName: h.storeName, cls: h.cls, ledger: h.ledger ?? null, bounds: h.bounds ?? null });
  if (op === "archivelookup") return archiveLookupOp(req, url, store(), { json, storeSilent, storeRefusal, doAnswer });
  if (op === "acquire") {
    const at = store();
    const acquired = await acquireOp(req, env, at, { json, storeSilent, storeRefusal, storageAbsent: h.storageAbsent, doAnswer,
                                                     cls: h.cls, member: h.member, sessMember: h.sessMember, storeName: h.storeName,
                                                     trace: h.trace, viewer: h.viewer });
    /* acquireOp answers either a reply (`response`) or the filed capture (`answer`), never both */
    if (acquired.answer === undefined) return acquired.response;
    /* G4 (fix round 6; R73): a capture that is kept is never a failed act. A reading that throws or answers nothing is a deferral the
       answer carries (`reading_pending`, the digest, a `diag` naming the failure, not drawn), logged once for the deploy to name; a
       deferral the reader itself answers is relayed unchanged. */
    /* G27 (B27; K4604): while the acquire's render runs on in the object (`render.state` `pending`) the object's memory is the render's, so the
       kept capture is not read inline: it is answered at once as a deferral by choice (`reading_pending`, no `diag`, nothing failed) and the
       door owes the reading to the ledger as for any deferral. */
    if (acquired.answer.render && acquired.answer.render.state === "pending")
      return json({ ...acquired.answer, reading_pending: true, sha: acquired.answer.document.capture?.sha256 ?? null, note: ACQUIRE_GRADE_NOTE }, 200);
    /** @param {CaptureStub} stub @returns {Promise<ReadOutcome<R> | null | undefined>} */
    const attempt = async (stub) => {
      try { return await h.readAcquired(acquired.answer, stub); }
      catch (e) { return { failed: e }; }
    };
    let read = await attempt(at);
    /* G27 (fix round 6; R73): an object reset mid-act leaves the stub that spoke to it answering nothing (Cloudflare: do not reuse a
       stub after it throws). The read is idempotent, so a read that failed is made once more on a fresh stub; an overloaded object is
       left alone, and a second failure is the deferral below. A deferral the reader chose itself carries no `diag` and is not a failure. */
    if (readFailed(read) && !readOverloaded(read)) read = await attempt(store());
    if (read && read.response) return read.response;
    if (!read || !read.body || typeof read.body !== "object") {
      const e = read && read.failed;
      const diag = { name: String((e && memberOf(e, "name")) || "Error").slice(0, 80), message: String((e && memberOf(e, "message")) || "READING_NOT_ANSWERED").slice(0, 200) };
      try { console.error(JSON.stringify({ capture: "acquire", reading: "deferred", ...diag })); } catch { /* a log that cannot be written */ }
      return json({ ...acquired.answer, reading_pending: true, sha: acquired.answer.document.capture?.sha256 ?? null, diag, note: ACQUIRE_GRADE_NOTE }, 200);
    }
    return json(Object.assign(read.body, { note: ACQUIRE_GRADE_NOTE }), 200);
  }
  return null;
}
