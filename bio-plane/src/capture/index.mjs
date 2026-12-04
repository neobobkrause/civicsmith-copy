/* capture — what capture keeps (layer 3): the evidence store by digest, what capture learns about sources and sites
 * (reachability, site assets, links and the host's chrome, capture sessions, the platform's ceiling, the render
 * allowance), the event queue an undetermined capture raises, a member's upload (R86) and the information grammar
 * (`grammar.mjs`, C-2.7). The acquisition act is `acquisition`'s since T18 (K617): `acquire` and
 * `archiveLookup` hand it this module's store (R73). It writes no bundle: no intake path writes live state.
 * Requirements: build/requirements/capture.md (R8, R15, R21–R29, R37–R40, R43–R46, R55, R57–R59, R63, R64, R68, R69, R73–R79, R81–R96). Extracted from `legacy-store` and
 * `legacy-index` in T4 (T4-4); the reasoning the legacy comments carried is kept beside the code it explains.
 *
 * SHAPE (K61). `captureOf(ctx, opts)` answers the one instance for a Durable Object's storage. It reaches
 * record-core by `recordOf(ctx)` on the same `ctx` (the evidence store, `transact`, `declarePurge`, settings) and
 * membership's `viewerPredicate` (R43) for what a viewer may see, credentials' `attestingKeys` (its R11) for R69, and
 * attestation's `attest` (its R1–R3) for R68's late co-attestation, and holds attestation's instance for the storage
 * (`attestationOf(ctx)`), which the acquisition act reaches as `cap.attestation` to sign an archive-sourced receipt
 * (its R4; R73, K1224). It reads provenance's `register` and `captured_locators` only on their stated read contract (provenance R48). It
 * calls no later module: a later module registers a listener (R44, R55; `on`) or a reader (R78's batch examination,
 * R83's questions a document was captured for; `registerReader`). At its first construction for a
 * storage it registers its grammar (R89) and its figures (R75) with record-core.
 *
 * THE DOORBELL (T42, K2607; T43, N849; T44, N870). The doorbell (the knock, its rate and tallies, the inbox, the pull,
 * the knocker secret, the source fingerprint and its key; once this module's R30–R32, R47–R54, R56, R65–R67, R70–R72,
 * R80, R85) is `doorbell`'s; this module's copy of it was deleted in T43 (N849), its rows (R37) and tables with it, and
 * the last held piece, `sourceFingerprint`, in T44 (N870, K2708). This module answers no source fingerprint and creates,
 * declares and reads no table of `doorbell`'s, `knock_key` included (R87).
 *
 * T50 (T50-8). R94 `recordCapturedFor` records the asks `acquire`'s `for` makes (table `captured_for`); R83's reader is
 * handed them as `asks`, so R77 and R79 name the questions through it and this module names none itself. R95
 * `captureGradeOf` reads one capture's grade (`op=capturegrade`). R73 passes `openCaptures` through with this store. Plan
 * rule 6 (N1116): the member-facing sentences are read by key through `words.mjs`; this file holds keys, not English.
 *
 * T51 fix round 2 (the walk's C5, C12, C14, C26). An upload held in parts is kept whole too (R86); `recordLateAttestations` records an
 * attestation that ended after its capture was answered (R68); a page of held rows is read for the whole page at once and `fields:
 * "picker"` is the cheap read for a list to choose among (R77, R88); `heldAt` judges change on the determined substance digest (R96).
 *
 * T51 fix round 7 (the walk's G79, G78, G75, G73). An upload held in parts is answered once its parts are stored: the buffers of its parts are handed to
 * `keepWhole` (no part is read back), and a keep past `MULTIPART_KEEP_MAX` goes to the plane's ledger at once (R103); a draw of held captures asks the
 * evidence store no more for an object this instance has seen held (R77); `heldAt`'s compared copy names its document's `title` (R96).
 *
 * T51 (T51-21). R77's rows also answer `actor`, `retrieved` and `bytes`; R88's `held_and_vouched` lists the viewer's
 * vouched documents beside the held ones (`standing`, `vouched`); R96 `heldAt` (`op=heldat`) says whether the record
 * already holds an address or a digest and whether the source has since changed. The basis sentences of R88's vouched
 * rows and of R96's `changed` are held here as inline builder diagnostics: the screens draw their own keyed words from
 * the answer's `state` (words.json is the design stream's, and WORD_KEYS is its `reads` list for this module). */
import { isPublicHttpsLocator, createSha256, createResumableSha256, isMachineIdentity, parseFrontmatter } from "../record-grammar/index.mjs";
import { normalizeAddress } from "../subresources.mjs";
import { RENDERED_METHOD } from "../render.mjs";
import { CAPTURE_CHECKS } from "./checks.mjs";
import { say } from "./words.mjs";
import { INFORMATION_GRAMMAR } from "./grammar.mjs";
import { evidenceAbsent } from "./ops.mjs";
import { acquire, archiveLookup, profileOf, profileView, governedFetch, governedCall, INSTALLATION_CHECKS,
         firstHopWho, CAPTURE_MAX, keepWhole, keepPast, servedSubstance, PROFILE_TEXT_MAX, MULTIPART_KEEP_MAX, LARGE_FETCH_BYTES, textTypeOf, profilesAsText } from "../acquisition/index.mjs";
/* R111 (fix round 9; G124, G124b): the figures a body is bounded by are quoted, never written here: the capture ceiling is `acquisition`'s `CAPTURE_MAX` (the
   archive row of `READ_BOUNDS`, `runtime-limits`), the platform's request-body ceiling an entry of `PLATFORM_FIGURES`. */
import { statement as boundStatement, boundOf, wholeReadRow } from "../read-bounds.mjs";
import { PLATFORM_FIGURES } from "../byte-ledger.mjs";
import { verifySshsig, NS_RATIFY, captureAccountStatement } from "../sshsig.mjs";
/* R69 (N530, K1336): the account statement is spelled once, by `signatures` (its R41); re-exported so the names this
   module's users import (`affordances`' tests among them) still resolve, with no spelling of capture's own. */
export { CAPTURE_ACCOUNT_TOKEN, captureAccountStatement } from "../sshsig.mjs";
import { ARCHIVE_SERVICE } from "../tsa.mjs";
export { acquireGradeNote, ACQUIRE_GRADE_NOTE } from "../acquisition/index.mjs";
import { ACQUIRE_GRADE_NOTE } from "../acquisition/index.mjs";
import { unpack, archiveList, memberOf, membersOf, openedAmong, notArchivesAmong, acquisitionOf, openCaptures } from "../acquisition/index.mjs";
import { recordOf, PER_ITEM_MAX } from "../record-core/index.mjs";
import { governorOf } from "../host-governor/index.mjs";
/* R86 (T41-8a): `UPLOAD_VIA`, the route an upload's receipt names, provenance's one spelling (its R63). */
import { provenanceOf, DOORBELL_VIA, UPLOAD_VIA } from "../provenance/index.mjs";
import { attest, attestationOf } from "../attestation/index.mjs";
import { viewerPredicate, GATE_MARK, listenerRefusal, membershipOf } from "../membership/index.mjs";
import { credentialsOf } from "../credentials/index.mjs";
import { CAPTURE_SCHEMA, CAPTURE_DERIVED_SCHEMA, CAPTURE_ADDITIVE_COLUMNS, CAPTURE_RESHAPE,
         CAPTURE_PURGED_TABLES, CAPTURE_EXEMPT_TABLES } from "./schema.mjs";
import { word, localize } from "../setup-words/index.mjs";
export { CAPTURE_SCHEMA } from "./schema.mjs";
export { MONITOR_FREQ, INFORMATION_GRAMMAR, checkInformationExtension } from "./grammar.mjs";

/** @import { RecordCore, DeclaredTable, EvidenceStore } from "../record-core/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { ListenerRefused } from "../member-roster/index.mjs" */
/** @import { Credentials, MovedServices } from "../credentials/index.mjs" */
/** @import { Attestation, AttestationHost } from "../attestation/index.mjs" */
/** @import { Acquisition, SessionState, KeepLater as AcquisitionKeepLater, CaptureGovernor, ReputationScanner, JobEntry as AcquisitionJobEntry } from "../acquisition/index.mjs" */
/** @import { ResumableSha256Stream } from "../record-grammar/sha256.mjs" */

/* ---- the kinds this module's code shares (its entries' own kinds are stated beside them) ---- */

/** A value a column of this module's statements holds, as the store answers it: text, a number (a `node:sqlite` store may
 *  answer an integer as a bigint), or null. @typedef {string | number | bigint | null} SqlValue */
/** A value bound to a statement's `?` (SQLite judges each binding itself, refusing one it cannot store).
 *  @typedef {string | number | bigint | boolean | null | undefined} SqlBinding */
/** One row a statement answers, column name to value; a row is given its own kind where it is read (R2).
 *  @typedef {{readonly [column: string]: SqlValue}} SqlRow */
/** The storage's SQL handle (`ctx.storage.sql`) as this module calls it: `exec` runs one statement with its bindings and
 *  answers its rows (none for a write).
 *  @typedef {{exec(query: string, ...bindings: unknown[]): Iterable<SqlRow, undefined, undefined>}} SqlHandle */
/** A Durable Object's storage as this module reads it: its SQL, and `transactionSync` (the fallback of `#tx`).
 *  @typedef {Object} CaptureStorage
 *  @property {SqlHandle} sql
 *  @property {<T>(fn: () => T) => T} transactionSync runs `fn` as one transaction, nesting as savepoints
 *  @property {never} [storage] a storage is not a Durable Object's state */
/** What `captureOf` is handed: a Durable Object's state (`{storage}`), or its storage itself.
 *  @typedef {{storage: CaptureStorage} | CaptureStorage} CaptureContext */
/** The object's bindings, each by name (`CAPTURES`, `INSTANCE_NAME`, `VERSION`, `BIO_NOW_MS`, `RENDERER`, …), each read
 *  where it is used. @typedef {{readonly [binding: string]: unknown}} CaptureEnv */
/** A viewer as a read is handed it (D-701): a stamp (`member:<id>`, a machine identity), null for none (sees nothing), or
 *  undefined for an internal caller (not asked). @typedef {string | null | undefined} Viewer */
/** Any value's own fields, read by name, each unknown until read. @typedef {{readonly [field: string]: unknown}} Fields */
/** A `#captureGate` term: a SQL condition and its bound values. @typedef {{sql: string, args: readonly SqlBinding[]}} GateTerm */
/** R73: the reputation reader as acquisition R44 reads it off the store: called at each call, answering what the reader
 *  answers (acquisition judges it). @typedef {() => unknown} ReputationReader */
/** Provenance's instance for the storage (`provenanceOf(ctx)`): provenance states no kind for it yet, so it is its value
 *  as `provenanceOf` hands it (waits on provenance: its instance kind). @typedef {*} ProvenanceInstance */
/** Credentials' instance for the storage (`credentialsOf`). @typedef {Credentials & MovedServices} CredentialsInstance */

/* ---- refusals and answers several entries share ---- */

/** A required-argument refusal (the control plane's C-61 shape): the argument names nothing the act knows, or is in a
 *  shape it cannot use. `error` and `detail` are fixed sentences.
 *  @typedef {Object} ArgumentRefusal
 *  @property {false} ok
 *  @property {"REQUIRED_ARGUMENT_MISSING"} reason
 *  @property {string} op
 *  @property {string} argument
 *  @property {string} shape
 *  @property {400} status
 *  @property {string} error
 *  @property {string} detail */
/** N90: a paged read's `after` that is no cursor this module wrote.
 *  @typedef {{ok: false, reason: "BAD_CURSOR", detail: string}} BadCursor */
/** R87: `declareTables`' answer: declared, not yet, or a record with no declaration seam.
 *  @typedef {Readonly<{ok: true, module: "capture", declared: boolean}>
 *           | Readonly<{ok: false, module: "capture", declared: false, reason: "NO_DECLARATION_SEAM"}>} TablesDeclared */

/* ---- listeners and readers (R44, R55, R78, R83) ---- */

/** @typedef {"source-outcome" | "task" | "compute" | "observation"} CaptureEvent */
/** @typedef {"batch-examination" | "captured-for"} CaptureReaderSlot */
/** R44, R8: a source outcome recorded. @typedef {{addressNorm: string, outcome: string, status: number | null, at: string, counted: boolean}} SourceOutcomeEvent */
/** R44, R45: an event queued (or found queued, `deduped`).
 *  @typedef {{kind: string, captureSha: string, subject: string, locator: string | null, enqueued: string, deduped: boolean}} TaskEvent */
/** R55: a compute measurement, as the acquisition act hands it. @typedef {{metric: string, value: number, detail: string}} ComputeEvent */
/** R26: the observation a reuse verdict maps to (the observation log's row).
 *  @typedef {Object} ObservationRow
 *  @property {string} actorClass
 *  @property {string} authorityKind
 *  @property {string} authority
 *  @property {string} level
 *  @property {string} subjectKind
 *  @property {string} subject
 *  @property {string} state
 *  @property {string | null} resultKind
 *  @property {string | null} resultRef
 *  @property {string} detail */
/** @typedef {{at: string, row: ObservationRow}} ObservationEvent */
/** What a listener is handed, by event. @typedef {SourceOutcomeEvent | TaskEvent | ComputeEvent | ObservationEvent} CapturePayload */
/** A later module's listener; its answer is its own, carried as `result`. @typedef {(payload: CapturePayload) => unknown} CaptureListener */
/** @typedef {{module: string, fn: CaptureListener}} ListenerRegistration */
/** One listener's outcome: its answer, or the first 200 characters of its failure.
 *  @typedef {{module: string, ok: true, result: unknown} | {module: string, ok: false, error: string}} ListenerOutcome */
/** R83 (T50): what the `captured-for` reader is asked: the document, the viewer, the captures the register files under it and
 *  the asks recorded for them. @typedef {{document: string, viewer: Viewer, captures: string[], asks: Array<{question: string, asker: string}>}} CapturedForQuery */
/** A later module's reader: `batch-examination` is asked a bundle id (R78), `captured-for` a `CapturedForQuery` (R83); its
 *  answer is judged where it is read. @typedef {(query: string | CapturedForQuery) => unknown} CaptureReader */
/** @typedef {{module: string, fn: CaptureReader}} ReaderRegistration */
/** @typedef {{ok: false, reason: "UNKNOWN_EVENT", event: unknown}} UnknownEvent */
/** @typedef {{ok: false, reason: "UNKNOWN_READER", slot: unknown}} UnknownReader */

/* A whole-second instant, the record's `…:00Z` spelling. */
/** @param {number} [when] epoch milliseconds, now by default @returns {string} */
const stampSecond = (when = Date.now()) => new Date(when).toISOString().replace(/\.\d+Z$/, "Z");
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const HEX64 = /^[0-9a-f]{64}$/;
const te = new TextEncoder();
/** @param {ArrayBuffer} b @returns {string} the bytes in lowercase hex */
const hexOf = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
/** Whether `v` is a list (`Array.isArray`), whose entries are read one by one, each as unknown.
 *  @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** Whether `v` is neither null nor undefined: a value whose fields can be read, each as unknown.
 *  @param {unknown} v @returns {v is Fields} */
const isFields = (v) => v !== null && v !== undefined;

/* R69: a member id from a stamp, so `member:x` and `x` name one member. */
/** @param {unknown} who @returns {string} */
const memberIdOf = (who) => (typeof who === "string" ? who.replace(/^member:/, "") : "");

/* R68: the sentence every late attestation carries: what it proves, and what it does not. */
/** @param {unknown} at @returns {string} */
const lateSentence = (at) => say("capture.text.proves_bytes_existed", { at });
/* R68: the raw replay of an archived locator (`/web/<ts>/` becomes `/web/<ts>id_/`): the bytes as the archive holds
   them, without its overlay, which is what a digest can be compared against. Null for a locator not of that shape. */
/** @param {unknown} archived @returns {string | null} */
const rawReplayOf = (archived) => {
  const m = /^(https:\/\/web\.archive\.org\/web\/)(\d{14})(?:[a-z_]*)\/(.+)$/.exec(String(archived || ""));
  return m ? `${m[1]}${m[2]}id_/${m[3]}` : null;
};
/* R68: a co-archive's replay larger than any capture this surface keeps cannot be the capture, so the comparison reads no more than `CAPTURE_MAX` (R111's figure). */
const REPLAY_MAX = CAPTURE_MAX;

/* N380: the tag a throw of R86's `within` is carried out of the transaction under. */
const WITHIN_FAULT = Symbol("within's fault");
/* R87: `declareTables`' answers: declared, and not yet (its tables not all created), each the same on every call. */
/** @type {TablesDeclared} */
const DECLARED = Object.freeze({ ok: true, module: "capture", declared: true });
/** @type {TablesDeclared} */
const NOT_YET_DECLARED = Object.freeze({ ok: true, module: "capture", declared: false });
/** @type {TablesDeclared} */
const NO_DECLARATION_SEAM = Object.freeze({ ok: false, module: "capture", declared: false, reason: "NO_DECLARATION_SEAM" });

/* R76 (K2455): the routes by which a capture is received, never fetched (provenance R51, R63). */
const RECEIVED_VIAS = Object.freeze([DOORBELL_VIA, UPLOAD_VIA]);
/* R86: the parts an upload is held in, `acquisition` R10's form. */
const UPLOAD_PART = 8 * 1024 * 1024;
/* R109 (fix round 9, G152): the `READ_BOUNDS` row that is the whole-read ceiling of an upload's kind, by what its profile states of it: the row the control-plane's
   inline gate judges a stated document by (`wholeRowOf` of its `kindOf`): a PDF `pdf.bytes`, a CSV `csv.bytes`, a text kind `text.bytes`, every other kind the
   whole-load row `pdf.bytes`. */
const TEXT_TYPE = /^(?:text\/|application\/(?:xhtml\+xml|xml|json)|application\/[a-z0-9.+-]*\+xml)/i;
/** @param {Fields | null | undefined} profile
 *   a profile, read for what it states of its format and its declared type (waits on acquisition: the profile's kind)
 *  @returns {"pdf" | "csv" | "text" | undefined} */
const wholeReadKind = (profile) => {
  const stated = profile?.format;
  const format = String((isFields(stated) ? stated.format : undefined) ?? "").toLowerCase(), declared = String(profile?.source_content_type ?? "").toLowerCase();
  if (format === "pdf" || declared.startsWith("application/pdf")) return "pdf";
  if (format === "csv" || declared.startsWith("text/csv")) return "csv";
  if (TEXT_TYPE.test(declared) || ["text", "tsv", "json", "xml", "html"].includes(format)) return "text";
  return undefined;
};
/** R107: the bytes of a file held in parts that are read as its head when judging it as text: 64 KiB, chosen, not measured. */
const UPLOAD_HEAD = 64 * 1024;
/** R107: `bytes` less a UTF-8 code point cut at their end (a lead byte and too few continuation bytes), so a head that ends inside a
 *  character is still valid UTF-8. Bytes that are not UTF-8 are returned as they are, to be refused by the text rule. */
/** @param {Uint8Array} bytes @returns {Uint8Array} */
function withoutCutCodePoint(bytes) {
  for (let back = 1; back <= 3 && back <= bytes.length; back++) {
    const b = bytes[bytes.length - back] ?? 0;   /* always a byte: `back` is within the length */
    if ((b & 0xc0) === 0x80) continue;
    const need = b >= 0xf0 ? 4 : b >= 0xe0 ? 3 : b >= 0xc0 ? 2 : 1;
    return need > back ? bytes.subarray(0, bytes.length - back) : bytes;
  }
  return bytes;
}
/** R94: the longest question id `recordCapturedFor` records, in characters (`acquisition` R47's bound). @type {number} */
export const CAPTURED_FOR_QUESTION_MAX = 200;
/** R100: the longest project id `recordSeenIn` records, in characters. @type {number} */
export const SEEN_IN_PROJECT_MAX = 200;
/** R86: the longest statement of origin, and the longest stated file name, in characters. @type {number} */
export const UPLOAD_STATEMENT_MAX = 2000;
/** @type {number} */
export const UPLOAD_NAME_MAX = 300;
/** R92: the longest declared media type, in characters. @type {number} */
export const UPLOAD_TYPE_MAX = 255;
/** R113 (fix round 9; G127f): the size of every part but the last of a file sent in parts: 16 MiB, three times R2's own minimum for a part (5 MiB) and far under the
 *  request-body ceiling, so a request carries one part and the object holds one part in memory; chosen, not measured. A scaled figure for a test lowers it (`bounds`).
 *  @type {number} */
export const PARTED_PART_BYTES = 16 * 1024 * 1024;
/** R113: how long an upload sent in parts may stay open before it is aborted and holds nothing: 24 hours from its begin; chosen. The platform's own cleanup of an
 *  incomplete multipart upload (seven days) is the backstop under it. @type {number} */
export const PARTED_UPLOAD_TTL_MS = 24 * 60 * 60 * 1000;
/** R113: the most expired sessions one begin (or `expireUploads`) aborts; the rest wait for the next. @type {number} */
export const PARTED_SWEEP_MAX = 20;
/** R86: the one sentence `UPLOAD_WITHIN_FAILED` answers, whatever `within` threw or answered (N409's pattern). @type {string} */
export const UPLOAD_WITHIN_FAILED_DETAIL =
  "the act run with the upload did not complete, so the upload was rolled back and nothing was written";

/* R86: an upload's bytes as a reader of chunks, whatever form the caller holds them in: a `ReadableStream` (the request's
   raw body), bytes (`Uint8Array`, any typed array or `ArrayBuffer`), or an async iterable of byte chunks. `cancel` stops a
   stream R86 refuses part-way (TOO_LARGE). Null for anything else. */
/** One read of a chunk stream: the chunk, until `done`. @typedef {{done: true, value?: unknown} | {done: false, value: unknown}} ChunkRead */
/** A stream of chunks as `uploadReader` reads it (a `ReadableStream`'s reader).
 *  @typedef {{getReader: () => {read: () => Promise<ChunkRead>, cancel: () => Promise<unknown>}}} ChunkStream */
/** An async iterable of chunks as `uploadReader` reads it.
 *  @typedef {{[Symbol.asyncIterator]: () => {next: () => Promise<{done?: boolean, value?: unknown}>, return?: () => Promise<unknown>}}} ChunkIterable */
/** One read of an upload's bytes: a chunk (null for one that is not bytes), until `done` (the stream's own last read, or none).
 *  @typedef {{done: true, value?: unknown} | {done: false, value: Uint8Array | null}} UploadChunk */
/** R86: an upload's bytes as a reader of chunks. @typedef {{read: () => Promise<UploadChunk>, cancel: () => Promise<void>}} UploadReader */
/** @param {unknown} v @returns {v is ChunkStream} */
const isChunkStream = (v) => (typeof v === "object" || typeof v === "function") && v !== null && "getReader" in v
  && typeof v.getReader === "function";
/** @param {unknown} v @returns {v is ChunkIterable} */
const isChunkIterable = (v) => (typeof v === "object" || typeof v === "function") && v !== null && Symbol.asyncIterator in v
  && typeof v[Symbol.asyncIterator] === "function";
/** @param {unknown} bytes the caller's bytes, in any form @returns {UploadReader | null} */
const uploadReader = (bytes) => {
  /** @param {unknown} b @returns {Uint8Array | null} */
  const asBytes = (b) => (b instanceof Uint8Array ? b : b instanceof ArrayBuffer ? new Uint8Array(b)
    : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : null);
  const whole = asBytes(bytes);
  if (whole) { let done = false; return { read: async () => (done ? { done: true } : (done = true, { done: false, value: whole })), cancel: async () => {} }; }
  if (isChunkStream(bytes)) {
    const r = bytes.getReader();
    return { read: async () => { const c = await r.read(); return c.done ? c : { done: false, value: asBytes(c.value) }; },
             cancel: async () => { try { await r.cancel(); } catch { /* already closed */ } } };
  }
  if (isChunkIterable(bytes)) {
    const it = bytes[Symbol.asyncIterator]();
    return { read: async () => { const c = await it.next(); return c.done ? { done: true } : { done: false, value: asBytes(c.value) }; },
             cancel: async () => { try { await it.return?.(); } catch { /* already closed */ } } };
  }
  return null;
};

/* ---- D-98 event queue: module scope because they are pure ----
   The F5 bound lives HERE, at the producer boundary, so a subject is inert before it is stored rather than after
   it is read. Single line, length-capped, control characters stripped: newlines go first because a multi-line
   subject is how a plausible-looking instruction gets room to look like a message rather than a label. */
/* R15 (T35; K1940): `archive-unpack` is the continuation of an automatic unpack past one call (`acquisition` R40),
   drained by the daemon as `op=unpack`; its digest is the archive's. `authority-undetermined` is `tasks`' (D-98). */
/** @typedef {"authority-undetermined" | "archive-unpack"} TaskKind */
/** @type {readonly TaskKind[]} */
export const TASK_KINDS = Object.freeze(["authority-undetermined", "archive-unpack"]);
/** @param {unknown} v @returns {string} */
const boundedSubject = (v) =>
  String(v == null ? "" : v).replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200);

/* D-104. Closed on purpose: the value of the reachability table is that it tells kinds of not-getting-the-bytes
   apart, and a free string would let a caller collapse that distinction by accident. */
/** @typedef {"success" | "source_refused" | "fetch_failed" | "governed"} SourceOutcome */
/** @type {readonly SourceOutcome[]} */
export const SOURCE_OUTCOMES = Object.freeze(["success", "source_refused", "fetch_failed", "governed"]);

/* R8, R43. CHOSEN, not measured (MEASUREMENTS.md). The third constant is the thread's own judgement: with a single
   failure able to age into eligibility, a document that failed once and was never retried becomes eligible after a
   fortnight, which reads OUR MONITORING NEGLECT as the source being unreachable — D-104's mistake one level up. So
   the age arm requires corroboration too. */
/** @type {Readonly<{failures: number, days: number, minForAge: number}>} */
export const REACHABILITY_DEFAULTS = Object.freeze({ failures: 3, days: 14, minForAge: 2 });
/* The names of those settings in record-core, and of the walk's stagger (`acquisition` R19). */
/** @type {Readonly<{failures: string, days: string, minForAge: string}>} */
export const REACHABILITY_SETTINGS = Object.freeze({ failures: "reachability_consecutive_failures",
                                                     days: "reachability_stale_days", minForAge: "reachability_min_failures_for_age" });
/** @type {string} */
export const SUBRESOURCE_STAGGER_SETTING = "subresource_stagger_ms";

/* R23: a ceiling only ever learned downward would leave an upgraded account at the old caps forever. */
const PROBE_EVERY = 25;

/* N90: the one bound this module's reads publish (R24–R28, R77, R84). CHOSEN, not measured: a page a member reads in one
   answer, never a size the record grows to. Every read over-fetches one row so `truncated` is a fact, not a guess. */
/** @type {Readonly<{default: number, max: number}>} */
export const READ_LIMIT = Object.freeze({ default: 200, max: 1000 });
/** @param {unknown} asked @returns {number} */
const limitOf = (asked) => {
  const n = Math.floor(Number(asked));
  return asked != null && asked !== "" && Number.isFinite(n) && n > 0 ? Math.min(READ_LIMIT.max, n) : READ_LIMIT.default;
};
/* A paged read's `next`: the ordering key of the last row listed, opaque to the caller (base64url of its JSON), read
   back by `keyOf`, which answers null for a cursor this module did not write (the read then refuses BAD_CURSOR). */
/** @param {readonly unknown[]} parts @returns {string} */
const cursorOf = (parts) => btoa(String.fromCharCode(...te.encode(JSON.stringify(parts))))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** A cursor's ordering key, its parts each text. @typedef {string[]} CursorKey */
/** @param {unknown} cursor @param {number} n the parts the key has @returns {CursorKey | null} */
const keyOf = (cursor, n) => {
  try {
    const bytes = Uint8Array.from(atob(String(cursor).replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0));
    /** @type {unknown} this module's own cursor, read back */
    const k = JSON.parse(new TextDecoder().decode(bytes));
    return isList(k) && k.length === n && isTextList(k) ? k : null;
  } catch { return null; }
};
/** @param {unknown[]} list @returns {list is CursorKey} */
const isTextList = (list) => list.every((x) => typeof x === "string");
/** @returns {BadCursor} */
const badCursor = () => ({ ok: false, reason: "BAD_CURSOR", detail: "`after` is not a cursor this read answered as `next`" });
/* R45 (T36-41, N740): an event's place in the queue's order, `enqueued`, digest, `kind`, tagged so no other read's cursor
   reads as one; `taskCursorPlace` answers null for anything else, and the read then starts at the head. */
const TASK_CURSOR_TAG = "task-event";
/** @param {unknown} enqueued @param {unknown} captureSha @param {unknown} kind @returns {string} */
const taskCursorOf = (enqueued, captureSha, kind) => cursorOf([TASK_CURSOR_TAG, enqueued, captureSha, kind]);
/* R104: a fetch's place in `fetchesDone`'s order, tagged so no other read's cursor reads as one. */
const FETCH_CURSOR_TAG = "fetch-done";
/** @param {unknown} after @returns {{enqueued: string | undefined, captureSha: string | undefined, kind: string | undefined} | null} */
const taskCursorPlace = (after) => {
  const k = typeof after === "string" && after ? keyOf(after, 4) : null;
  return k && k[0] === TASK_CURSOR_TAG ? { enqueued: k[1], captureSha: k[2], kind: k[3] } : null;
};

/* The events a later module may listen to (R44, R55), and the observation a reuse verdict maps to (the
   observation log's, its Suggestion). */
/** @type {readonly CaptureEvent[]} */
export const CAPTURE_EVENTS = Object.freeze(["source-outcome", "task", "compute", "observation"]);

/* The readers a later module may register, once at start, each taking one registration whoever makes it: the
   batch-release examination of one document (R78; `ratification` R34) and the questions a document was captured for
   (R83; `capture-requests` R48; T50: handed R94's asks beside). The litigation hold's reader is `doorbell`'s (its R3; T43, N849). */
/** @type {readonly CaptureReaderSlot[]} */
export const CAPTURE_READERS = Object.freeze(["batch-examination", "captured-for"]);
/** Whether `v` is one of `list`'s names (as `list.includes(v)` answers for a list of names).
 *  @template {string} T @param {readonly T[]} list @param {unknown} v @returns {v is T} */
const oneOf = (list, v) => list.some((x) => x === v);

/* R77, R79 (DEC-141 (1)): the one sentence a row carries when a question the viewer may not see is among those its
   document was captured for, or waits on it. It names no question, no asker and no count. */
/** @type {string} */
export const WITHHELD_QUESTION = say("screen.held.withheld");

/* R79, R81: the longest reason a member may give, in characters. */
/** @type {number} */
export const REASON_MAX = 2000;
/* R79, R81: a reason is a string with something other than white space in it, at most REASON_MAX characters. */
/** @param {unknown} r @returns {boolean} */
const reasonGiven = (r) => typeof r === "string" && r.trim() !== "" && [...r].length <= REASON_MAX;

/* R77: the directions `heldCaptures` sorts in. */
/** @typedef {"asc" | "desc"} SortDir */
/** @type {readonly SortDir[]} */
export const SORT_DIRS = Object.freeze(["asc", "desc"]);
/* R77: the orders `heldCaptures` sorts by. */
/** @typedef {"age" | "source" | "project"} HeldSort */
/** @type {readonly HeldSort[]} */
export const HELD_SORTS = Object.freeze(["age", "source", "project"]);
/* R88 (N969): the lists `heldCaptures` answers: the held documents (R77), or the ones set aside (R79), which a member
   restores from (R81); T51: `held_and_vouched`, the held ones with the documents a member has vouched for. */
/** @typedef {"held" | "set_aside" | "held_and_vouched"} HeldState */
/** @type {readonly HeldState[]} */
export const HELD_STATES = Object.freeze(["held", "set_aside", "held_and_vouched"]);
/* R77 (T51; C14): the rows `heldCaptures` answers: `full` (R77's fields) or `picker`, the cheap read for a screen that lists documents
   to choose among: the document, its title, its project, its source, when it was collected, its capture's digest and actor, whether the
   evidence store holds it whole, and its standing, and nothing that asks the examination, the questions, the archives or a grade. */
/** @typedef {"full" | "picker"} HeldFields */
/** @type {readonly HeldFields[]} */
export const HELD_FIELDS = Object.freeze(["full", "picker"]);
/* R77 (DEC-167 (8); K1881, BOB's): the most held files an archive's row carries; the rest are read through
   `acquisition.archiveList`. */
/** @type {number} */
export const HELD_FILES_IN_ROW = 50;
/** R77 (fix round 4; P10): the most documents `bundle_ids` names in one read: the ones a screen draws, whose heavy fields it asks for. @type {number} */
export const HELD_IDS_MAX = 50;
/** R105 (fix round 6; G2): the most of a source's body a `check` reads, in bytes: 8 MiB, the size past which `acquisition` hands a fetch to
 *  the plane. A larger body is not read: the look says so (`large`) and decides nothing.
 *  @type {number} */
export const HELD_AT_CHECK_MAX = LARGE_FETCH_BYTES;
/** R96: the most captures at one address `heldAt` counts; `truncated` says when more lie past. @type {number} */
export const HELD_AT_VERSIONS_MAX = 200;
/* R91 (T49; N1080; M-T49-3): the one wait a page of held captures gives its documents' answers, in milliseconds: R78's
   examination of each document the page shows and the archive grouping (DEC-167 (8)) of each row, asked together for
   the whole page. CHOSEN, not measured, like `file-safety`'s `SCAN_WAIT_MS` and `acquisition`'s `REPUTATION_TIMEOUT_MS`
   (both 5 s, the waits on another module's answer); recorded by BOB. An answer not given within it reads undetermined. */
/** @type {number} */
export const HELD_PAGE_WAIT_MS = 5000;
/* R91: how many rows of a page are answered at once. Work is begun only while the page's wait has not run out, so a page
   that cannot be answered in time asks no more of the evidence store than it can wait for. */
const HELD_PAGE_LANES = 8;
/** R77 (fix round 7; G78): the most digests this instance remembers as proven held, for a draw not to ask the evidence store again; CHOSEN, not
 *  measured: a digest is 64 characters, so the set is under half a megabyte; past it the set is emptied and fills again.
 *  @type {number} */
export const HELD_PROVEN_MAX = 5000;
/* R88 (T51): a vouched row is not asked of R78's examination, so its eligibility reads undetermined with this basis. A
   builder's diagnostic: screens draw `standing` and `vouched`, not this sentence. */
const VOUCHED_BASIS = localize("capture.index.vouched_basis", "this document is already vouched for, so whether it could be vouched for in a batch is not asked");
/* R88 (T51): the state a vouched document is at (released through `ratification`). */
const VOUCHED_STATE = "verified";
/* R91: what a wait answers when it ran out first. */
const TOO_LATE = Symbol(say("capture.symbol.page_wait_ran"));
/* R91: the answers of an examination that ran out of time, so a file beside an archive can say so (R77's file keeps its shape
   otherwise); held by identity, never carried into an answer. */
/** @type {WeakSet<object>} */
const RAN_OUT = new WeakSet();

/* R77 (T47; N979): the capture the register files under a document (provenance R48's read contract), the one first
   registered, ties by digest. `registered` is compared as an instant (a whole-second and a millisecond spelling of one
   second order alike), never as text. */
const REGISTER_FIRST = `SELECT capture_sha FROM register WHERE bundle_id = ? ORDER BY julianday(registered), registered, capture_sha LIMIT 1`;

/** @type {WeakMap<CaptureStorage, Capture>} */
const instances = new WeakMap();
/* R58 (N122, K155): for each instance, which of its options a caller supplied, so a later caller's option is judged
   against the right thing: one taken by default is adopted, one a caller gave must be the same. */
/** @typedef {"env" | "governor" | "record" | "provenance" | "attestation" | "acquisition" | "ownHosts" | "now"} SuppliedOption */
/** @type {WeakMap<Capture, Set<SuppliedOption>>} */
const supplied = new WeakMap();

/* Two `env`s are the same when they carry the same bindings, each the same value: the object a module was handed
   need not be the object another was handed for the one Durable Object. */
/** @param {CaptureEnv | null | undefined} a @param {CaptureEnv} b @returns {boolean} */
const sameEnv = (a, b) => {
  /** @type {CaptureEnv} */
  const ea = a || {};
  const ka = Object.keys(ea), kb = Object.keys(b || {});
  return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && ea[k] === b[k]);
};

/** R58: what `captureOf` is handed beside the storage, each read as its doc above says; a member left out is taken by default.
 *  @typedef {Object} CaptureOptions
 *  @property {CaptureEnv | null} [env] the object's bindings
 *  @property {CaptureGovernor | null} [governor] host-governor's, `governorOf(ctx)` by default; the part of it capture hands on to acquisition (its `CaptureGovernor`)
 *  @property {RecordCore | null} [record] record-core's, `recordOf(ctx)` by default
 *  @property {ProvenanceInstance} [provenance] provenance's, `provenanceOf(ctx)` by default
 *  @property {Attestation | null} [attestation] attestation's, `attestationOf(ctx)` by default
 *  @property {Acquisition | null} [acquisition] acquisition's, `acquisitionOf(ctx)` when first reached by default
 *  @property {CredentialsInstance | null} [credentials] credentials', `credentialsOf` when first needed by default
 *  @property {unknown} [ownHosts] a list of host names; anything else reads as none
 *  @property {unknown} [reputation] the reputation reader (a function, called at each call) or a reader handed as a value
 *  @property {ReputationScanner | null} [fileScanner] the `FILE_SCANNER` binding, as acquisition (its R44) reads it
 *  @property {(() => number) | null} [now] this module's clock, epoch milliseconds; anything but a function is none
 */
/** What the constructor is handed: `captureOf`'s options, and the host acquisition's instance is made over when first
 *  reached (null when one was given).
 *  @typedef {CaptureOptions & {acquisitionHost?: CaptureContext | null}} CaptureParts */
/* R58: the options `captureOf` records as supplied, so a later caller's is judged against the right thing. */
/** @type {readonly SuppliedOption[]} */
const SUPPLIABLE = Object.freeze(["env", "governor", "record", "provenance", "attestation", "acquisition", "ownHosts", "now"]);

/** K61, R58: the one Capture for this object's storage. `opts`: `env` (the object's bindings: the evidence bucket
 *  for the evidence store, the renderer, the instance's name; `doorbell` reads it from here, its R25), `governor` (host-governor's, `governorOf(ctx)` by default),
 *  `record` (`recordOf(ctx)`), `provenance` (`provenanceOf(ctx)`), `attestation` (`attestationOf(ctx)`, K1224),
 *  `acquisition` (`acquisitionOf(ctx)`, its archive records, T35) and
 *  `ownHosts` (the group's own hosts, T35, R73; none by default, adopted from the first caller that names them, as
 *  `governor`), and `reputation` (a reader of the reputation tool, acquisition R44) and `fileScanner` (the
 *  `FILE_SCANNER` binding) (T37, R73; each adopted from the first caller that supplies it, a later one ignored, never
 *  compared: a function has no value to compare), and `now` (R90: this module's clock, a function answering epoch
 *  milliseconds, `Date.now` by default; adopted and compared as `env` and `governor` are, a later caller's `now` that is
 *  another function refused). A later call's option is never silently
 *  dropped (N122: a first caller without `env` stripped the plane's renderer from every later one): an `env` or
 *  `governor` the instance took by default is adopted from the first later caller that supplies it, and one that
 *  differs from what an earlier caller supplied throws, naming the option. A test may pass its own.
 *  @param {CaptureContext} ctx a Durable Object state (`{storage}`) or its storage itself
 *  @param {CaptureOptions} [opts]
 *  @returns {Capture} the same instance for every caller over one storage
 *  @throws {Error} when an option differs from the one an earlier caller gave (R58), or record-core refuses the grammar or
 *   the figures at the instance's first construction */
export function captureOf(ctx, opts = {}) {
  const storage = ctx && ctx.storage ? ctx.storage : ctx;
  let c = instances.get(storage);
  if (!c) {
    const record = opts.record ?? recordOf(ctx), provenance = opts.provenance ?? provenanceOf(ctx);
    c = new Capture(storage, { ...opts, record, provenance,
                               governor: opts.governor ?? governorOf(ctx, { env: opts.env ?? null }),
                               /* attestation's own instance for this host, over the record and provenance capture holds */
                               attestation: opts.attestation ?? attestationOf(/** @type {AttestationHost} a Durable Object's state; a bare storage is refused there, as before */ (ctx), { record, provenance }),
                               /* acquisition's own instance for this host (its archive records, R38–R41; B3, K1953),
                                  made when first reached */
                               acquisition: opts.acquisition ?? null, acquisitionHost: opts.acquisition ? null : ctx });
    instances.set(storage, c);
    supplied.set(c, new Set(SUPPLIABLE
      .filter((k) => k === "now" ? typeof opts.now === "function" : opts[k] != null)));
    registerGrammar(c.core);
    registerFigures(c);
    return c;
  }
  const given = supplied.get(c) ?? new Set();   /* always held: an instance is entered in both maps as it is made */
  /** @param {string} name @returns {never} */
  const refuse = (name) => {
    throw new Error(`captureOf: a caller supplied a different \`${name}\` for a storage whose capture already holds `
                  + `another one a caller gave; capture refuses it rather than run against either silently (R58)`);
  };
  /* Every option judged before any is adopted, so a refused call changes nothing. */
  if (opts.env != null && given.has("env") && !sameEnv(c.env, opts.env)) refuse("env");
  if (opts.governor != null && given.has("governor") && c.governor !== opts.governor) refuse("governor");
  if (opts.ownHosts != null && given.has("ownHosts") && !Capture.sameHosts(c.ownHosts, opts.ownHosts)) refuse("ownHosts");
  /* R90: the clock is a function, so it is the same only when it is the same function. */
  if (typeof opts.now === "function" && given.has("now") && c.clock !== opts.now) refuse("now");
  /* R58 (T43; N863, K2672): an option is compared only when the caller supplies it, so a call supplying none reaches no
     other module's instance: `acquisition`'s, made when first reached (its tables with it), is read only to compare. */
  /** @type {ReadonlyArray<readonly ["record" | "provenance" | "attestation" | "acquisition", () => unknown]>} */
  const heldOptions = [["record", () => c.core], ["provenance", () => c.provenance], ["attestation", () => c.attestation],
                       ["acquisition", () => c.acquisition]];
  for (const [name, held] of heldOptions)
    if (opts[name] != null && opts[name] !== held()) refuse(name);
  if (opts.env != null && !given.has("env")) { c.env = opts.env; given.add("env"); }
  if (opts.governor != null && !given.has("governor")) { c.governor = opts.governor; given.add("governor"); }
  if (opts.ownHosts != null && !given.has("ownHosts")) { c.ownHosts = Capture.hostsOf(opts.ownHosts); given.add("ownHosts"); }
  if (typeof opts.now === "function" && !given.has("now")) { c.clock = opts.now; c.clockHanded = true; given.add("now"); }
  c.adoptReputation(opts);
  return c;
}

/** R89 (C-2.7; K585 (3)): the information grammar, registered with record-core's seam (its R67) once per storage, when
 *  the instance is first made, so the audit and the gate run it in C-2.7's slot. Another module's grammar may claim the
 *  same slot (record-core R67, K766: their arms then run there in module order), so that is no refusal. A record with
 *  no seam (a test's stand-in) is left alone; a refusal is a defect of the wiring (capture registering twice, or a
 *  malformed entry) and throws, as the purge declaration's does, rather than leave the grammar silently unrun.
 *  @param {RecordCore | null | undefined} record @returns {void} @throws {Error} when record-core refuses it */
function registerGrammar(record) {
  if (!record || typeof record.registerGrammar !== "function") return;
  const answer = record.registerGrammar("capture", INFORMATION_GRAMMAR);
  if (answer && answer.ok === false)
    throw new Error(`capture: record-core refused the information grammar: ${answer.reason}${answer.heldBy ? ` (held by ${answer.heldBy})` : ""}`);
}

/** R75 (`build/extraction/legacy-store.md` §4.2 (2)): this module's figures for `op=stats` and purge's proof, registered
 *  with record-core's `registerCounts` (its R63) once per storage, when the instance is first made. A record with no
 *  seam (a test's stand-in) is left alone; a refusal (another module reporting one of these figures, or capture
 *  registering twice) is a defect of the wiring and throws, as the grammar's does.
 *  @param {Capture} c @returns {void} @throws {Error} when record-core refuses them */
function registerFigures(c) {
  const record = c.core;
  if (!record || typeof record.registerCounts !== "function") return;
  const answer = record.registerCounts("capture", [...Capture.COUNT_KEYS], (hid) => c.counts(hid));
  if (answer && answer.ok === false)
    throw new Error(`capture: record-core refused its figures: ${answer.reason}${answer.heldBy ? ` (held by ${answer.heldBy})` : ""}`);
}

/* R114 (G180): a row's snapshot taken up by record-grammar's stream, which throws on a state it did not write; that answers null, so the caller
   says the digest is lost (R113's UPLOAD_LOST) rather than hashing on from a wrong state. */
/** @param {string} state @returns {ResumableSha256Stream | null} */
function resumedOf(state) {
  try { return createResumableSha256(state); } catch { return null; }
}

/** R113 (G173): the live state of an upload sent in parts: the hasher of the bytes so far, in order, the part expected next,
 *  whether a part is arriving, and the whole's digest once taken. @typedef {{hasher: ResumableSha256Stream, next: number, busy: boolean, whole: string | null}} PartedLive */
/** @param {unknown} v @returns {v is ReputationReader} */
const isReputationReader = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is CaptureListener} */
const isListener = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is CaptureReader} */
const isReader = (v) => typeof v === "function";
/** Anything with a `then` to call: a promise, or a value that would be awaited as one. @typedef {{then: (...args: unknown[]) => unknown}} Thenable */
/** Whether `v` has a `then` function (as `v && typeof v.then === "function"` reads it). @param {unknown} v @returns {v is Thenable} */
const isThenable = (v) => isFields(v) && typeof v.then === "function";
/** R86 (N380): the caller's act run with an upload, handed its own copy of the document; its answer is its own. @typedef {(document: unknown) => unknown} WithinAct */
/** @param {unknown} v @returns {v is WithinAct} */
const isWithinAct = (v) => typeof v === "function";
/** R86: the uploader's words as the document carries them: her statement, never evidence of its truth.
 *  @typedef {{text: unknown, words_of: unknown, evidence_of_truth: false}} UploaderWords */
/** R86: an upload's provenance document (`#uploadedDocument`), graded received.
 *  @typedef {Object} UploadedDocument
 *  @property {{kind: string}} origin
 *  @property {never[]} attestation_attempts
 *  @property {UploaderWords} [name_stated]
 *  @property {{kind: string, receipt: {sha256: string, bytes: number, received: unknown}}} source
 *  @property {UploaderWords} origin_statement
 *  @property {Array<{file: string, sha256: string, bytes: number}>} [parts]
 *  @property {string} file
 *  @property {string} locator
 *  @property {unknown} retrieved
 *  @property {unknown} profile
 *  @property {string} authority_state
 *  @property {string} authority_basis
 *  @property {Array<{who: string, asserts: string, evidence: string, bound: boolean, via: string}>} provenance_chain
 *  @property {{method: string, grade: null, grade_basis: string, actor_class: string, actor: unknown, sha256: string, encoding: string, bytes: number}} capture */
/** R86, R108, R109, R113: a filed upload (`uploadCapture`, a parted upload's completion): the bytes held, the receipt, and the document unless the
 *  register already files them.
 *  @typedef {Object} UploadFiled
 *  @property {true} ok
 *  @property {boolean} existed
 *  @property {{sha256: string, bytes: number}} capture
 *  @property {{address: string, via: string, retrieved: string, observation: unknown}} receipt
 *  @property {UploadedDocument} [document]
 *  @property {unknown} [within] `within`'s own answer, when one was handed
 *  @property {boolean} [reading_stated]
 *  @property {true} [keep_pending]
 *  @property {{not_registered: Array<{kind: string, reason: string}>}} [jobs] */
/** R86, R111, R113: an upload refused, writing nothing: its reason and status, with the fields its refusal names.
 *  @typedef {Object} UploadRefused
 *  @property {false} ok
 *  @property {string} reason
 *  @property {number} status
 *  @property {string} [detail]
 *  @property {string} [code]
 *  @property {string} [check]
 *  @property {string} [translation]
 *  @property {number} [maxChars]
 *  @property {string} [key]
 *  @property {boolean} [in_parts]
 *  @property {number} [bytes]
 *  @property {number} [maxBytes]
 *  @property {number} [size]
 *  @property {number} [bound]
 *  @property {number[]} [missing] R113: the parts a completion lacks
 *  @property {number} [next] R113: the part expected next
 *  @property {number} [index] R113: the part refused
 *  @property {string} [expected] R113: the digest declared
 *  @property {string} [got] R113: the digest found */
/** @typedef {UploadFiled | UploadRefused | ArgumentRefusal | JobNotRegistered | WithinRefusal} UploadAnswer */
/** R86: an answer of `within` that refuses (`{ok: false, …}`), which rolls the upload back and is the answer. @typedef {{readonly ok: false, readonly [field: string]: unknown}} WithinRefusal */
/** Whether `v` is an object whose `ok` is false (as `w && typeof w === "object" && w.ok === false` reads it). @param {unknown} v @returns {v is WithinRefusal} */
const isWithinRefusal = (v) => !!v && typeof v === "object" && isFields(v) && v.ok === false;
/** R109: one job row an upload owes, as the registrar is handed it. @typedef {{kind: string, sha: string, carrier: string, parts?: string[]}} JobEntry */
/** R109 (G126): the registrar of the job rows (the store's `registerJob`, else the call's): handed this module's rows and acquisition's (its R116, through
 *  the store); its answer is judged where it is read. @typedef {(entry: JobEntry | AcquisitionJobEntry) => unknown} JobRegistrar */
/** R109: the arming of the jobs' alarm after the filing commits (the store's `armJobs`, else the call's). @typedef {() => unknown} JobArmer */
/** R103: the plane's owed-work ledger taking a keep (`keepLater({sha, parts})`); as acquisition states the keep it hands on (its R96, R116). @typedef {AcquisitionKeepLater} KeepLater */
/** R113: the object key of a digest in the evidence bucket (the door's `key`, else the store's `evidenceKey`); its answer is handed to the bucket. @typedef {(digest: unknown) => unknown} EvidenceKeyOf */
/** R111: the byte ledger as an upload counts on it (`runtime-limits`' `byteLedger`); its answers are not read. @typedef {{hold: (n: number, tag: string) => unknown, release: (n: number, tag: string) => unknown}} ByteLedger */
/** Whether `v` has `hold` and `release` functions (as `typeof v.hold === "function" && …` reads it). @param {unknown} v @returns {v is ByteLedger} */
const isByteLedger = (v) => isFields(v) && typeof v.hold === "function" && typeof v.release === "function";
/** @param {unknown} v @returns {v is JobRegistrar} */
const isJobRegistrar = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is JobArmer} */
const isJobArmer = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is KeepLater} */
const isKeepLater = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is EvidenceKeyOf} */
const isEvidenceKeyOf = (v) => typeof v === "function";
/** R113: R2's own multipart upload of one file, as this module calls it (the bucket's; each answer is the bucket's).
 *  @typedef {Object} PartedMultipart
 *  @property {(partNumber: number, bytes: Uint8Array) => Promise<{readonly etag?: unknown}>} uploadPart
 *  @property {(parts: Array<{partNumber: number, etag: unknown}>) => Promise<unknown>} complete
 *  @property {() => Promise<unknown>} abort */
/** R113: the evidence bucket (`env.CAPTURES`, a host binding) when it offers R2's own multipart upload, as this module calls it.
 *  @typedef {Object} PartedBucket
 *  @property {(key: unknown) => Promise<{readonly uploadId?: unknown}>} createMultipartUpload
 *  @property {(key: unknown, uploadId: unknown) => PartedMultipart} resumeMultipartUpload */
/** Whether `v` offers both of R2's multipart calls (as `typeof v.createMultipartUpload === "function" && …` reads it).
 *  @param {unknown} v @returns {v is PartedBucket} */
const isPartedBucket = (v) => isFields(v) && typeof v.createMultipartUpload === "function" && typeof v.resumeMultipartUpload === "function";
/** R113: one part put of an upload sent in parts, as its row's `parts` keeps it. @typedef {{sha256: string, etag: string | null, bytes: number}} PartedPart */
/** R113: a row of `parted_uploads` as this module wrote it, its `parts` decoded.
 *  @typedef {Object} PartedRow
 *  @property {string} upload
 *  @property {string} sha256
 *  @property {number} bytes
 *  @property {number} part_bytes
 *  @property {string} by
 *  @property {string} statement
 *  @property {string | null} name
 *  @property {string | null} type
 *  @property {string | null} r2
 *  @property {string} state
 *  @property {PartedPart[]} parts
 *  @property {string | null} hash_state
 *  @property {string} created
 *  @property {string} expires */

export class Capture {
  /** @type {SqlHandle} */ #sql;
  /** @type {CaptureStorage} */ #storage;
  /** @type {Map<CaptureEvent, ListenerRegistration[]>} R44, R55: each event's listeners, in registration order */
  #listeners = new Map(/** @type {Array<[CaptureEvent, ListenerRegistration[]]>} */ ([]));
  /** @type {Map<CaptureReaderSlot, ReaderRegistration>} R78, R83: each slot's one reader */
  #readers = new Map(/** @type {Array<[CaptureReaderSlot, ReaderRegistration]>} */ ([]));
  /** @type {boolean} R87: the tables are declared */ #declared = false;
  /** @type {Acquisition | null} */ #acquisition = null;
  /** @type {CaptureContext | null} the host acquisition's instance is made over when first reached */ #acquisitionHost = null;
  /** @type {unknown} R73: the reputation reader as handed in (a function, or a reader handed as a value) */ #reputationReader = null;
  /** @type {ReputationScanner | null} R73: the `FILE_SCANNER` binding as handed in */ #fileScanner = null;
  /** @type {boolean | null} whether `register` has its `whole` column, once asked */ #hasWhole = null;
  /** @type {Set<string>} R77 (G78): the digests proven held */ #provenHeld = new Set(/** @type {string[]} */ ([]));
  /* R113: the live state of the uploads sent in parts that this instance is receiving: the hasher of the bytes so far, in order, and the part it expects next.
     It is a cache of what the upload's row keeps (`hash_state`, G173): an instance taken out of memory between two parts takes it up again from the row. */
  /** @type {Map<string, PartedLive>} by upload */
  #parted = new Map(/** @type {Array<[string, PartedLive]>} */ ([]));

  /** @param {CaptureStorage} storage the Durable Object's storage @param {CaptureParts} [parts] */
  constructor(storage, { record, env = {}, governor = null, provenance = null, attestation = null, credentials = null,
                         acquisition = null, acquisitionHost = null, ownHosts = [], reputation = null, fileScanner = null,
                         now = null } = {}) {
    this.#storage = storage;
    this.#sql = storage.sql;
    /** @type {RecordCore | null | undefined} record-core's instance (`recordOf(ctx)`) */
    this.core = record;
    /** @type {CaptureEnv} the object's bindings */
    this.env = env || {};
    /** @type {CaptureGovernor | null} */
    this.governor = governor;
    /* R90 (N983): this module's clock, a function answering epoch milliseconds, `Date.now` by default; `captureOf` adopts a
       later caller's (R58). An act that must be judged at the server's instant (`op=sourcereach`) reads it, never a
       request's. */
    /** @type {() => number} R90: this module's clock, epoch milliseconds */
    this.clock = typeof now === "function" ? now : Date.now;
    /** @type {boolean} */
    this.clockHanded = typeof now === "function";
    /* R115: the store's environment as the ops map was handed it, the source of `BIO_NOW_MS` when no clock was handed. */
    /** @type {CaptureEnv | null} */
    this.clockEnv = null;
    /** @type {ProvenanceInstance} */
    this.provenance = provenance;
    /* R73 (K1224): attestation's instance, which the acquisition act reaches as `cap.attestation` (its R4's
       `signReceipt`). */
    /** @type {Attestation | null} */
    this.attestation = attestation;
    /** @type {CredentialsInstance | null} */
    this.credentials = credentials;
    /* R73 (T35; B3, K1953): acquisition's instance for this storage, which keeps its archive records (`acquisition`
       R38–R41) and which the acquisition act reaches as `cap.acquisition`, as it reaches `cap.attestation`. */
    this.#acquisition = acquisition;
    this.#acquisitionHost = acquisitionHost;
    /* R73 (T35; F16): the group's own hosts (the copy's own and every fleet member's), built by the composition root
       (`plane`), read off this store by `acquisition` R42 and `capture-sources` R55, R65. */
    /** @type {readonly string[]} */
    this.ownHosts = Capture.hostsOf(ownHosts);
    /* R73 (T37): the reputation reader as acquisition (its R44) reads it off the store handed in: a function that calls
       the reader at each call and answers what it answers (a promise, a throw, any value: acquisition judges it), so
       the plane's per-call reader (`plane` R29) reaches every acquisition, never a value read once; null with none
       handed in. A reader handed in as a value (a tool spec, as acquisition R44 also takes it) is answered as it is.
       An own arrow, so it answers the same when read off the store and called detached. */
    /** @type {ReputationReader} */
    this.reputation = () => {
      const reader = this.#reputationReader;
      return isReputationReader(reader) ? reader() : reader ?? null;
    };
    this.adoptReputation({ reputation, fileScanner });
    /* R103, R109, R113: what the composition root (`store-assembly`) assigns onto the instance once it is made, each a function or null, read where it is
       used (a test may assign its own); none is set here. */
    /** @type {KeepLater | null | undefined} */
    this.keepLater; // eslint-disable-line no-unused-expressions
    /** @type {JobRegistrar | null | undefined} */
    this.registerJob; // eslint-disable-line no-unused-expressions
    /** @type {JobArmer | null | undefined} */
    this.armJobs; // eslint-disable-line no-unused-expressions
    /** @type {EvidenceKeyOf | null | undefined} */
    this.evidenceKey; // eslint-disable-line no-unused-expressions
  }

  /** R73 (T37; N774, K2155): the reputation reader and the `FILE_SCANNER` binding, each adopted from the first caller
   *  that supplies it; a later one is ignored, never compared (a function has no value to compare) and never refused,
   *  so R58 stays as it is for `env`.
   *  @param {{reputation?: unknown, fileScanner?: ReputationScanner | null}} [sources] @returns {void} */
  adoptReputation({ reputation = null, fileScanner = null } = {}) {
    if (reputation != null && this.#reputationReader == null) this.#reputationReader = reputation;
    if (fileScanner != null && this.#fileScanner == null) this.#fileScanner = fileScanner;
  }

  /** R73: the `FILE_SCANNER` binding handed in, which acquisition (its R44) reaches the scanner through; null with none. */
  /** @returns {ReputationScanner | null} the binding as it was handed in, as acquisition (its R44) reads it */
  get fileScanner() { return this.#fileScanner; }


  /** R73 (T35): acquisition's instance, the one given, else `acquisitionOf` over this host's storage made when first
   *  reached (a record without record-core's table seam, a test's stand-in, reads as none: the archive acts then answer
   *  acquisition's `ARCHIVE_RECORD_UNAVAILABLE`).
   *  @returns {Acquisition | null} */
  get acquisition() {
    if (!this.#acquisition && this.#acquisitionHost) {
      const host = this.#acquisitionHost;
      this.#acquisitionHost = null;
      try { this.#acquisition = acquisitionOf(host, { record: this.core, provenance: this.provenance }); }
      catch { this.#acquisition = null; }
    }
    return this.#acquisition;
  }
  /** @param {Acquisition | null} a */
  set acquisition(a) { this.#acquisition = a; this.#acquisitionHost = null; }

  /* R73: a list of host names, lower-cased, each once; anything else reads as none. */
  /** @param {unknown} list @returns {readonly string[]} */
  static hostsOf(list) {
    return Object.freeze([...new Set((isList(list) ? list : [])
      .flatMap((h) => (typeof h === "string" && h.trim() ? [h.trim().toLowerCase()] : [])))]);
  }
  /** @param {unknown} a @param {unknown} b @returns {boolean} the same hosts, in any order */
  static sameHosts(a, b) {
    const x = Capture.hostsOf(a), y = Capture.hostsOf(b);
    return x.length === y.length && x.every((h) => y.includes(h));
  }

  /* credentials' instance for this storage (R69's attesting keys, its R11), reached when first needed. */
  /** @returns {CredentialsInstance} */
  #credentials() {
    if (!this.credentials) this.credentials = credentialsOf({ storage: this.#storage }, { record: this.core ?? null });
    return this.credentials;
  }

  /* membership's instance for this storage (R101's project fence, its `projectAuthority`), reached when first needed. */
  /** @returns {Membership} */
  #membership() { return membershipOf({ storage: this.#storage }, { record: this.core ?? null }); }

  /* R115 (K5132; R90): this module's clock read once, epoch milliseconds: the function `captureOf` was handed as `now`, else the
     store's environment's `BIO_NOW_MS` (as the ops map was handed it, else as the instance was built), else the wall clock.
     An answer that is not a finite number (a clock at fault, a binding that is no number) reads the next. A duration measured
     for a reply stays on the wall clock. */
  /** @returns {number} */
  #instant() {
    if (this.clockHanded || this.clock !== Date.now) {
      /** @type {number} */
      let t;
      try { t = Number(this.clock()); } catch { t = NaN; }
      if (Number.isFinite(t)) return t;
    }
    for (const env of [this.clockEnv, this.env]) {
      const raw = env ? env.BIO_NOW_MS : undefined;
      if (raw === undefined || raw === null || raw === "") continue;
      const v = Number(raw);
      if (Number.isFinite(v) && v >= 0) return v;
    }
    return Date.now();
  }

  /** @param {string} q @param {...SqlBinding} a @returns {SqlRow[]} */
  #rows(q, ...a) { return [...this.#sql.exec(q, ...a)]; }
  /* N418 (K650): every write this module makes runs through record-core's `transact` (its R32): one transaction, a
     savepoint inside a caller's, rolled back whole by a throw or an `ok: false` answer, and record-core's `afterCommit`
     (its R66) holds what a listener asks inside it until the outermost commit. Only a Capture built with no record (a
     bare storage) falls back to the storage's own `transactionSync`. `fn` is synchronous. */
  /** @template T @param {() => T} fn @returns {T} */
  #tx(fn) {
    return this.core && typeof this.core.transact === "function" ? this.core.transact(fn) : this.#storage.transactionSync(fn);
  }
  /** @param {string} q @param {...SqlBinding} a @returns {SqlRow | null | undefined} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r.length ? r[0] : null; }
  /** @param {string | undefined} t a table (as the schema's lists hand it) @returns {Array<SqlValue | undefined>} its columns' names */
  #cols(t) { return this.#rows(`PRAGMA table_info(${t})`).map((r) => r.name); }

  /* ---- boot (layers.md ruling 3) ---- */

  /** This module's tables, at every boot, idempotent: a derived table whose key changed shape is dropped first
   *  (so the CREATE INDEX below never meets the old table, which would throw inside blockConcurrencyWhile and
   *  brick the Durable Object); the additive columns an older store lacks are added; every table and index is
   *  created if absent; the tables are declared to record-core's purge (R87, R74's declarations).
   *  @returns {void} @throws {Error} as `declareTables` does */
  migrate() {
    for (const [table, needed] of CAPTURE_RESHAPE) {
      const cols = this.#cols(table);
      if (cols.length && !cols.includes(needed)) this.#sql.exec(`DROP TABLE ${table}`);
    }
    for (const [table, column, decl] of CAPTURE_ADDITIVE_COLUMNS) {
      const have = this.#cols(table);
      if (have.length && !have.includes(column)) this.#sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`);
    }
    for (const text of [CAPTURE_SCHEMA, CAPTURE_DERIVED_SCHEMA]) {
      const bare = text.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
      for (const st of bare.split(";")) { const t = st.trim(); if (t) this.#sql.exec(t); }
    }
    this.declareTables();
  }

  /** R87 (K2629; T43, N864, K2680): declares capture's tables to record-core (R74's purge declarations: the purged and
   *  the exempt) once per storage, and only when every one of them exists in the storage, as after `migrate`. Before
   *  that it declares none and answers `NOT_YET_DECLARED`, so a caller that reaches it before capture's migrate (a host
   *  building another module first) declares nothing of capture's uncreated tables. Once declared it answers the same,
   *  `DECLARED`, on this and every later call, never throwing for a table it already holds: a second call, and a second
   *  instance over the same record (record-core holds every one of these tables as `capture`'s), answer it. A record
   *  with no declaration seam answers `NO_DECLARATION_SEAM`, every time. Only a refusal for a table another module
   *  holds, or a malformed declaration, is a wiring fault and throws.
   *  @returns {TablesDeclared} @throws {Error} when record-core refuses the declaration */
  declareTables() {
    if (this.#declared) return DECLARED;
    if (!this.core || typeof this.core.declarePurge !== "function") return NO_DECLARATION_SEAM;
    const mine = [...CAPTURE_PURGED_TABLES, ...CAPTURE_EXEMPT_TABLES];
    /** @type {Set<SqlValue | undefined>} */
    let present;
    try {
      present = new Set(this.#rows(`SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (SELECT value FROM json_each(?))`,
                                   JSON.stringify(mine)).map((r) => r.name));
    } catch { present = new Set(); }
    if (!mine.every((t) => present.has(t))) return NOT_YET_DECLARED;
    /** @type {DeclaredTable[]} */
    let held = [];
    try { held = typeof this.core.declaredTables === "function" ? this.core.declaredTables() : []; } catch { held = []; }
    const byCapture = new Set(held.filter((d) => d && d.module === "capture").map((d) => d.name));
    if (!mine.every((t) => byCapture.has(t))) {
      const answer = this.core.declarePurge("capture", CAPTURE_PURGED_TABLES.map((name) => ({ name, keys: [] })),
                                            { exempt: CAPTURE_EXEMPT_TABLES });
      if (answer && answer.ok === false)
        throw new Error(`capture: record-core refused its purge declaration: ${answer.reason} (${answer.table})`);
    }
    this.#declared = true;
    return DECLARED;
  }

  /* ---- listeners (R44, R55) ---- */

  /** A later module registers, once at start, a listener for one of `CAPTURE_EVENTS`. Listeners are called after
   *  this module's own write, in the order they registered (the host registers the modules in their total order),
   *  and a listener's failure never fails the act; its outcome is named. A malformed or second registration is
   *  refused by membership's `listenerRefusal` (its R81, N202: `LISTENER_MALFORMED` and `LISTENER_DECLARED` are
   *  minted at that one site), the slot's `event` beside its fields.
   *  @param {unknown} event one of `CAPTURE_EVENTS` @param {unknown} module the registering module's name
   *  @param {unknown} fn its `CaptureListener`
   *  @returns {UnknownEvent | ListenerRefused | {ok: true, event: CaptureEvent, module: string}} */
  on(event, module, fn) {
    if (!oneOf(CAPTURE_EVENTS, event)) return { ok: false, reason: "UNKNOWN_EVENT", event };
    const list = this.#listeners.get(event) || [];
    const refused = listenerRefusal(list, module, fn, { event });
    if (refused) return refused;
    /* `listenerRefusal` admits only a named module's function (member-roster R81), so this narrows and never throws. */
    if (typeof module !== "string" || !isListener(fn)) throw new TypeError("capture: a listener admitted unnamed or not a function");
    list.push({ module, fn });
    this.#listeners.set(event, list);
    return { ok: true, event, module };
  }

  /** @param {CaptureEvent | null} event none for a name no listener holds @param {CapturePayload} payload @returns {Promise<ListenerOutcome[]>} */
  async #emit(event, payload) {
    /** @type {ListenerOutcome[]} */
    const out = [];
    for (const { module, fn } of (event === null ? null : this.#listeners.get(event)) || []) {
      try { out.push({ module, ok: true, result: await fn(payload) }); }
      catch (e) { out.push({ module, ok: false, error: String(isFields(e) && e.message || e).slice(0, 200) }); }
    }
    return out;
  }

  /** Hands `payload` to the listeners of `event` (the acquisition act calls it for R55's measurement).
   *  @param {string} event any name; one that is no `CaptureEvent` has no listeners, so none is called
   *  @param {CapturePayload} payload @returns {Promise<ListenerOutcome[]>} each listener's outcome, in order */
  emit(event, payload) { return this.#emit(oneOf(CAPTURE_EVENTS, event) ? event : null, payload); }

  /** R78, R83: a later module registers, once at start, the reader of one of `CAPTURE_READERS`. Each slot takes one
   *  registration whoever makes it; a second, or a malformed one, is membership's `listenerRefusal` (its R81).
   *  @param {unknown} slot one of `CAPTURE_READERS` @param {unknown} module the registering module's name
   *  @param {unknown} fn its `CaptureReader`
   *  @returns {UnknownReader | ListenerRefused | {ok: true, slot: CaptureReaderSlot, module: string}} */
  registerReader(slot, module, fn) {
    if (!oneOf(CAPTURE_READERS, slot)) return { ok: false, reason: "UNKNOWN_READER", slot };
    const refused = listenerRefusal(this.#readers.get(slot) || null, module, fn, { slot });
    if (refused) return refused;
    /* admitted, so this narrows and never throws, as in `on` */
    if (typeof module !== "string" || !isReader(fn)) throw new TypeError("capture: a reader admitted unnamed or not a function");
    this.#readers.set(slot, { module, fn });
    return { ok: true, slot, module };
  }

  /* ---- the acquisition act, `acquisition`'s (K617) ---- */

  /** R73: `acquisition`'s `acquire` (its R1–R23) with this module's store handed in; answers `{status, body}`. Its
   *  arguments and answer are acquisition's (waits on acquisition: its act's kinds).
   *  @param {unknown} body the act's body, as the caller hands it @param {Fields} [opts] */
  acquire(body, opts) { return acquire(this, body, opts); }

  /** R106 (fix round 6, G32; `acquisition` R22): the digest of the copy a plain fetch of `body.locator` may be made conditional on: the
   *  newest capture of that address the viewer may see (R96's compared copy) when it came from a plain, direct fetch of that very
   *  address, recorded as fetched and not rendered; else null, and the fetch runs as it always did. A body that asks for more than the
   *  plain document (`render`, `via`, `continue`, `file`, `subresources`, an archive `address`) is never conditional, and neither is an
   *  address that is no public locator or a viewer who sees no copy. A read, never a fetch; never throws.
   *  @param {Fields | null | undefined} body the acquisition act's body @param {Viewer} [viewer]
   *  @returns {string | null} the compared copy's digest */
  heldCopyToCompare(body, viewer = "") {
    try {
      if (!body || typeof body.locator !== "string" || !isPublicHttpsLocator(body.locator)) return null;
      for (const k of ["render", "via", "continue", "file", "subresources", "address"]) if (body[k]) return null;
      const found = this.#heldAtRead({ address: body.locator, sha256: null, viewer });
      if (!found || found.receipt.via !== "direct" || !found.receipt.plain_address || found.kind !== "plain") return null;
      return found.copy.sha256;
    } catch { return null; }
  }

  /** R73: `acquisition`'s `archiveLookup` (its R3), likewise. @param {Fields} [args] */
  archiveLookup(args) { return archiveLookup(this, args); }

  /** R73 (T35; `acquisition` R38): `acquisition`'s `unpack` with this module's store handed in. @param {Fields} [args] */
  unpack(args) { return unpack(this, args); }

  /** R73, R77 (T35; `acquisition` R41): `acquisition`'s `archiveList`, likewise. @param {Fields} [args] */
  archiveList(args) { return archiveList(this, args); }

  /** R73, R77 (T35; `acquisition` R41): `acquisition`'s `memberOf`, likewise: every archive a capture was filed from or
   *  found in, `[]` for none. Its answer is acquisition's (waits on acquisition: its kinds). @param {unknown} captureSha */
  memberOf(captureSha) { return memberOf(this, captureSha); }

  /** R73 (T50; N1094; `acquisition` R46): `acquisition`'s `openCaptures` (a member's open captures, `{by, now}`), likewise,
   *  over this module's `liveCaptureSessions` (R46); an `args` with no `now` is read at this module's clock (R90).
   *  @param {Fields | null} [args] */
  openCaptures(args) { return openCaptures(this, { ...(args ?? {}), now: args?.now ?? this.#instant() }); }

  /** @param {CaptureEvent} event @param {CapturePayload} payload @returns {ListenerOutcome[]} */
  #emitSync(event, payload) {
    /** @type {ListenerOutcome[]} */
    const out = [];
    for (const { module, fn } of this.#listeners.get(event) || []) {
      try { out.push({ module, ok: true, result: fn(payload) }); }
      catch (e) { out.push({ module, ok: false, error: String(isFields(e) && e.message || e).slice(0, 200) }); }
    }
    return out;
  }

  /* ---- D-701: what a viewer may see of a capture ---- */

  /** The sight predicate (membership R43) over a column that holds a CAPTURE sha, as a WHERE term. `register`
   *  files a capture in ONE bundle, so the capture is seen exactly when that bundle is. A capture filed in NO
   *  bundle (acquired, never promoted) names no bundle and so discloses none. An absent or unrecognised viewer
   *  sees nothing (fail closed); a machine credential is not filtered. `viewer === undefined` is an internal
   *  caller, not asked. The column must be qualified: a bare name binds inside the subquery and passes all.
   *  @param {string} col @param {Viewer} viewer @returns {GateTerm} @throws {Error} for a column not qualified */
  #captureGate(col, viewer) {
    if (viewer === undefined) return { sql: "1=1", args: [] };
    if (!/^[A-Za-z_][A-Za-z0-9_]*\.[A-Za-z_][A-Za-z0-9_]*$/.test(col))
      throw new Error(`capture gate needs a qualified column (got ${col})`);
    const gate = viewerPredicate(viewer);
    if (gate.scope === "member") return { sql: `${GATE_MARK} 1=1`, args: [] };
    if (gate.scope === "DENY") return { sql: gate.sql, args: [] };
    return { sql: `${GATE_MARK} NOT EXISTS (SELECT 1 FROM register reg JOIN bundles b ON b.bundle_id = reg.bundle_id
                     WHERE reg.capture_sha = ${col} AND NOT (${gate.sql}))`, args: gate.args };
  }

  /* N388: whether a viewer may see one capture, by `#captureGate` over the capture's own digest. */
  /** @param {SqlBinding} sha @param {Viewer} viewer @returns {boolean} */
  #captureSeen(sha, viewer) {
    if (viewer === undefined) return true;
    const gate = this.#captureGate("c.capture_sha", viewer);
    return !!this.#one(`SELECT 1 AS x FROM (SELECT ? AS capture_sha) c WHERE (${gate.sql})`, sha, ...gate.args);
  }

  /* R77: the required-argument refusal for an argument this module reads that names nothing it knows (the control
     plane's C-61 shape, answered from the store as `monitoring`'s store-side refusals are). */
  /** @param {string} op @param {string} argument @param {string} shape @param {unknown} given @returns {ArgumentRefusal} */
  static #badArgument(op, argument, shape, given) {
    return { ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, status: 400,
             error: localize("capture.index.argument_must_be_one_of", "{argument} must be one of {shape}; {stringify} is not", { argument: String(argument), shape: String(shape), stringify: String(JSON.stringify(String(given)).slice(0, 80)) }),
             detail: localize("capture.index.op_op_needs_argument_in", "op={op} needs '{argument}' in the shape {shape}, and this request carried none the operation could use. Nothing was read.", { op: String(op), argument: String(argument), shape: String(shape) }) };
  }

  /* R86: the required-argument refusal for an argument given in a shape the act cannot use. */
  /** @param {string} op @param {string} argument @param {string} shape @param {unknown} given @returns {ArgumentRefusal} */
  static #missingArgument(op, argument, shape, given) {
    return { ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, status: 400,
             error: localize("capture.index.argument_must_be_shape_stringify", "{argument} must be {shape}; {stringify} is not", { argument: String(argument), shape: String(shape), stringify: String(JSON.stringify(String(given)).slice(0, 80)) }),
             detail: localize("capture.index.op_op_needs_argument_in_2", "op={op} needs '{argument}' in the shape {shape}, and this request carried none the operation could use. Nothing was written.", { op: String(op), argument: String(argument), shape: String(shape) }) };
  }

  /* N380 (R86): the caller's act, called inside the act's own transaction with its own copy of the document. Its
     throw is tagged so a fault of the act's own still throws; an answer that is not synchronous (a promise would outlive
     the transaction, its outcome dropped with it) is tagged likewise. Answers what `within` answered. */
  /** @template D, R @param {(document: D) => R} within @param {D} document @returns {R} what `within` answered
   *  @throws {{[WITHIN_FAULT]: true}} when `within` throws or answers a promise */
  static #callWithin(within, document) {
    /** @type {R} */
    let w;
    try { w = within(structuredClone(document)); } catch { throw { [WITHIN_FAULT]: true }; }
    if (isThenable(w)) {
      Promise.resolve(w).catch(() => {});
      throw { [WITHIN_FAULT]: true };
    }
    return w;
  }

  /* ==================================================================== *
   * A file a member holds (R86; N821, K2425 (4))
   * ==================================================================== */

  /** R86: what a caller hands `uploadCapture`, each as the caller gives it and judged where it is read: `bytes` (`uploadReader`), `statement`, `name`, `type`
   *  and `by` (`#fence`), `at` (an instant, else now), `within`, `keepLater`, `registerJob` and `armJobs` (each used only when a function), `boundMs`,
   *  `declared` and `bounds`' figures (each used only when a whole number), and `ledger` (`#tally`).
   *  @typedef {Object} UploadArgs
   *  @property {unknown} [bytes]
   *  @property {unknown} [statement]
   *  @property {unknown} [name]
   *  @property {unknown} [type]
   *  @property {unknown} [by]
   *  @property {unknown} [at]
   *  @property {unknown} [within]
   *  @property {unknown} [boundMs]
   *  @property {unknown} [keepLater]
   *  @property {unknown} [registerJob]
   *  @property {unknown} [armJobs]
   *  @property {unknown} [declared]
   *  @property {unknown} [bounds]
   *  @property {unknown} [ledger] */
  /** R111: one upload's count of what it holds on the byte ledger. @typedef {{hold: (n: number) => void, release: (n: number) => void, end: () => void}} UploadTally */

  /** R86: a signed-in member brings into the record a file she holds, which no one fetched. Refused in order, each
   *  writing nothing: the member-session fence (`by` absent, not a string, blank, naming no member (`member:` alone)
   *  or a machine identity: `MEMBER_SESSION_REQUIRED`, 403); `UPLOAD_NO_STATEMENT` (C-118.10); a `name` that is not a
   *  string or is over 300 characters (the required-argument refusal naming it); no evidence store (the installation's
   *  storage-absent refusal, `acquisition`'s C-68.1); then `NO_BODY`, `EMPTY` and
   *  `TOO_LARGE` (the stream cancelled) as `acquisition` R10 names them. The parts a refused stream already stored stay
   *  content-addressed and named by no row, receipt or document, as R10's do.
   *
   *  Otherwise, in one act: the bytes are hashed as they arrive and held under their own digest in parts of 8 MiB; one
   *  acquisition receipt is written (`via: "upload"`, address `upload:<sha256>`, with `by` and her statement, which
   *  provenance holds with it, K2449, so a second sighting keeps its own uploader's words); `by` is recorded as the capture's
   *  actor (R69); and the answer carries the provenance document (`#uploadedDocument`), graded received, never fetched
   *  (`provenance` R63). Bytes the record already holds (`provenance.registerHolds` answers them registered or acquired)
   *  answer `existed: true` with no document, the receipt written as a second
   *  sighting, and `within` not called; bytes only a receipt names (the register files them under no document, an interrupted
   *  upload) answer `existed: true` the same way, with the document as a new upload's (T51 fix round 2). `within` (N380's seam, `store-door` R7): called inside the upload's own
   *  transaction after the receipt and the actor; its `{ok: false}` rolls the upload back and is the answer; a throw or a promise rolls it back as
   *  `UPLOAD_WITHIN_FAILED`. It writes no bundle.
   *  @param {UploadArgs | null} [args] @returns {Promise<UploadAnswer>} */
  async uploadCapture(args = {}) {
    const tally = Capture.#tally(args && args.ledger);
    try { return await this.#upload(args ?? {}, tally); } finally { tally.end(); }
  }

  /* R86, R113: the refusals that come before any byte is looked at, in their order: the member-session fence, the statement of origin (C-118.10), the name
     and the declared type. The one place they are made, for the upload in one request and the upload in parts. Null when none applies. */
  /** @param {{by: unknown, statement: unknown, name: unknown, type: unknown, op: string}} asked each as the caller gave it, and the op refusing
   *  @returns {UploadRefused | ArgumentRefusal | null} */
  static #fence({ by, statement, name, type, op }) {
    if (typeof by !== "string" || !memberIdOf(by).trim() || isMachineIdentity(by))
      return { ok: false, reason: "MEMBER_SESSION_REQUIRED", status: 403,
               detail: localize("capture.index.refusal_member_brings_file", "a file is brought into the record by a signed-in member, whose stamp names them; nothing was written") };
    /* DEC-49 REGION is-upload-stated */
    if (typeof statement !== "string" || !statement.trim() || [...statement].length > UPLOAD_STATEMENT_MAX) {
      const row = CAPTURE_CHECKS.UPLOAD_NO_STATEMENT;
      return { ok: false, reason: "UPLOAD_NO_STATEMENT", code: "UPLOAD_NO_STATEMENT", check: row.check, translation: row.translation,
               status: 400, maxChars: UPLOAD_STATEMENT_MAX };
    }
    /* END DEC-49 REGION is-upload-stated */
    if (name != null && (typeof name !== "string" || [...name].length > UPLOAD_NAME_MAX))
      return Capture.#missingArgument(op, "name", localize("capture.index.shape_string_max", "a string of at most {max} characters", { max: String(UPLOAD_NAME_MAX) }), name);
    /* R92: the media type the member's browser declared, a string of at most 255 characters when given. */
    if (type != null && (typeof type !== "string" || [...type].length > UPLOAD_TYPE_MAX))
      return Capture.#missingArgument(op, "type", localize("capture.index.shape_string_max", "a string of at most {max} characters", { max: String(UPLOAD_TYPE_MAX) }), type);
    return null;
  }

  /* R86: no evidence store is bound (the installation's storage-absent refusal, `acquisition`'s C-68.1). */
  /** @returns {UploadRefused} */
  static #storageAbsent() {
    const row = INSTALLATION_CHECKS.EVIDENCE_STORAGE_NOT_CONFIGURED;
    return { ok: false, reason: "EVIDENCE_STORAGE_NOT_CONFIGURED", code: "EVIDENCE_STORAGE_NOT_CONFIGURED", check: row.check,
             translation: row.translation, status: 503,
             detail: localize("capture.index.say_so_the_file_cannot", "{say}, so the file cannot be held under its own digest; nothing was written", { say: String(say("capture.response.group_civicsmith_evidence")) }) };
  }

  /* R111: the byte ledger as one upload counts what it holds (`runtime-limits`' `byteLedger`: `hold(n, tag)`, `release(n, tag)`); no ledger handed, or one that
     cannot count, is no fault of the upload's. `end` releases whatever the call still holds, on every path out of it. */
  /** @param {unknown} ledger as the caller handed it @returns {UploadTally} */
  static #tally(ledger) {
    const counter = !!ledger && isByteLedger(ledger) ? ledger : null;
    let held = 0;
    /** @type {UploadTally} */
    const t = {
      hold(n) { if (counter && n > 0) { try { counter.hold(n, "upload"); held += n; } catch { /* a ledger that cannot count */ } } },
      release(n) { if (counter && n > 0) { const k = Math.min(n, held); try { counter.release(k, "upload"); held -= k; } catch { /* a ledger that cannot count */ } } },
      end() { t.release(held); },
    };
    return t;
  }

  /* R109 (fix round 9, G152): the evidence store as `profileOf` meets it for a file the upload holds whole: `get` of the file's digest answers the held bytes (a
     range of them for a ranged read), every other call is the store's own. So the profile of a one-part upload reads the object back from nowhere. */
  /** @param {EvidenceStore} ev @param {string} sha the file's digest @param {Uint8Array} bytes the file's bytes @returns {EvidenceStore} */
  static #holding(ev, sha, bytes) {
    /** @param {Uint8Array} b */
    const slice = (b) => (b.byteOffset === 0 && b.length === b.buffer.byteLength ? b.buffer : b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    /** @param {unknown} k a digest @param {{readonly range?: {readonly offset: number, readonly length: number}} | null} [o] as `profileOf` asks it */
    const get = async (k, o) => {
      if (k !== sha) return ev.get(k, o);
      const b = o && o.range ? bytes.subarray(o.range.offset, o.range.offset + o.range.length) : bytes;
      return { key: k, size: bytes.length, body: b, arrayBuffer: async () => slice(b) };
    };
    return new Proxy(ev, { get(t, p) { if (p === "get") return get; /** @type {unknown} */ const v = Reflect.get(t, p, t); return typeof v === "function" ? v.bind(t) : v; } });
  }

  /* R111: a ceiling a caller may only LOWER (a scaled figure for a test, K4840): the real figure, or the given one when it is a whole number below it. */
  /** @param {number} real @param {unknown} given @returns {number} */
  static #lowered(real, given) { return typeof given === "number" && Number.isSafeInteger(given) && given >= 0 && given < real ? given : real; }

  /* R111: the 413 an over-large body is refused with: its size and the figure it was judged against (`size`, `bound`; `bytes`, `maxBytes` as R86 always
     said them) and the key of the sentence. The capture ceiling is the archive row of `READ_BOUNDS`; the request ceiling is the platform's. */
  /** @param {number} size @param {string} which "request" or "capture" @param {number} bound @param {number | null} [keepable] the capture ceiling
   *  @returns {UploadRefused} */
  static #tooLarge(size, which, bound, keepable = null) {
    const request = which === "request";
    /* R113: a file refused for the request-body ceiling that the capture ceiling still admits is to be sent in parts (`in_parts`), the screen's cue to begin one */
    return { ok: false, reason: "TOO_LARGE", status: 413, bytes: size, maxBytes: bound, size, bound,
             ...(request && typeof keepable === "number" && Number.isSafeInteger(keepable) ? { in_parts: size <= keepable } : {}),
             key: request ? "capture.index.body_over_request_ceiling" : boundStatement("archive", "uploaded_bytes", size).key,
             detail: request
               ? localize("capture.index.body_over_request_ceiling", "the file is larger than the {bound} bytes one request may carry, so it was refused whole; nothing was written", { bound: String(bound) })
               : localize("capture.index.file_too_large", "the file exceeds what this surface will capture even in parts; nothing was written") };
  }

  /** R86, R108, R109: the filing `#file` is handed (see there).
   *  @typedef {Object} UploadFiling
   *  @property {EvidenceStore} ev
   *  @property {string} sha the file's digest
   *  @property {number} total its bytes
   *  @property {ReadonlyArray<{readonly sha256: string, readonly bytes: number}>} parts the stored parts of a file held in parts
   *  @property {boolean} multipart
   *  @property {boolean} partsOwed
   *  @property {boolean} keepRow
   *  @property {{readonly keep_pending?: true}} pending
   *  @property {JobRegistrar | null} reg
   *  @property {() => Promise<void>} arm
   *  @property {unknown} by
   *  @property {unknown} statement
   *  @property {unknown} name
   *  @property {unknown} type
   *  @property {unknown} at
   *  @property {unknown} within
   *  @property {() => Promise<string | null>} judge the content type the bytes are profiled with
   *  @property {Uint8Array | null} firstPart
   *  @property {Uint8Array | null | undefined} [held]
   *  @property {(() => void) | null} [settle] */
  /** @param {UploadArgs} args @param {UploadTally} tally @returns {Promise<UploadAnswer>} */
  async #upload({ bytes, statement, name = null, type = null, by, at = null, within = null, boundMs = null, keepLater = null,
                  registerJob = null, armJobs = null, declared = null, bounds = null } = {}, tally) {
    const startedAt = Date.now();
    const fenced = Capture.#fence({ by, statement, name, type, op: "captureupload" });
    if (fenced) return fenced;
    const ev = this.core && typeof this.core.evidenceStore === "function" ? this.core.evidenceStore() : null;
    if (!ev) return Capture.#storageAbsent();
    const reader = uploadReader(bytes);
    if (!reader) return { ok: false, reason: "NO_BODY", status: 400, detail: localize("capture.index.upload_no_bytes", "the upload carried no bytes; nothing was written") };
    /* R111: a body is bounded before it is held. The two ceilings are quoted (`CAPTURE_MAX`, the request-body entry of `PLATFORM_FIGURES`); the lower is the one
       a member meets, and the one a refusal names. A size declared up front (the request's length) is judged before one byte is read. */
    const capMax = Capture.#lowered(CAPTURE_MAX, bounds && isFields(bounds) && bounds.capture);
    const reqMax = Capture.#lowered(PLATFORM_FIGURES.request_body_max.value, bounds && isFields(bounds) && bounds.request);
    const ceiling = Math.min(capMax, reqMax), ceilingIs = reqMax <= capMax ? "request" : "capture";
    if (typeof declared === "number" && Number.isSafeInteger(declared) && declared > ceiling) {
      await reader.cancel();
      return Capture.#tooLarge(declared, ceilingIs, ceiling, capMax);
    }
    /* `acquisition` R10's form: the whole hashed as it arrives by record-grammar's incremental hasher, the bytes held in
       parts of exactly 8 MiB (the last the remainder), each under its own digest; whether each was held before. */
    const whole = createSha256();
    /** @type {Array<{sha256: string, bytes: number}>} */
    const parts = [];
    let held = /** @type {Uint8Array[]} */ ([]), heldBytes = 0, total = 0;
    /* R107: the first `UPLOAD_HEAD` bytes of the file, kept as they arrive, so a file held in parts is also judged as text from its head. */
    const head = new Uint8Array(UPLOAD_HEAD);
    tally.hold(UPLOAD_HEAD);
    let headLen = 0;
    /* R103 (fix round 7; G79): the buffers of the parts as they are stored, while the file can still be kept whole by this module
       (up to `MULTIPART_KEEP_MAX`), so `keepWhole` puts the whole from them and reads no part back; dropped once the file is larger. */
    let partBytes = /** @type {Uint8Array[] | null} */ ([]), keptBytes = 0;
    /** @param {boolean} all */
    const flush = async (all) => {
      while (heldBytes >= UPLOAD_PART || (all && heldBytes > 0)) {
        const n = Math.min(UPLOAD_PART, heldBytes);
        const buf = new Uint8Array(n);
        tally.hold(n);
        let k = 0;
        while (k < n) {
          const c = held[0];
          if (!c) throw new TypeError("capture: a held chunk is missing");   /* never: `heldBytes` counts the chunks held (as reading `c.length` would throw) */
          const take = Math.min(c.length, n - k);
          buf.set(c.subarray(0, take), k); k += take;
          tally.release(take);
          if (take === c.length) held.shift(); else held[0] = c.subarray(take);
        }
        heldBytes -= n;
        const psha = hexOf(await crypto.subtle.digest("SHA-256", buf));
        if (!(await ev.head(psha))) await ev.put(psha, buf);
        parts.push({ sha256: psha, bytes: n });
        if (partBytes) { partBytes.push(buf); keptBytes += n; } else tally.release(n);
      }
    };
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) throw new Error("not bytes");
        total += value.length;
        if (total > ceiling) {
          await reader.cancel();
          return Capture.#tooLarge(total, ceilingIs, ceiling, capMax);
        }
        whole.update(value);
        if (partBytes && total > MULTIPART_KEEP_MAX) { partBytes = null; tally.release(keptBytes); keptBytes = 0; }
        if (headLen < UPLOAD_HEAD) { const k = Math.min(value.length, UPLOAD_HEAD - headLen); head.set(value.subarray(0, k), headLen); headLen += k; }
        held.push(value); heldBytes += value.length; tally.hold(value.length);
        if (heldBytes >= UPLOAD_PART) await flush(false);
      }
      await flush(true);
    } catch {
      await reader.cancel();
      return { ok: false, reason: "UPLOAD_NOT_STORED", status: 502,
               detail: localize("capture.index.file_bytes_unreadable", "the file's bytes could not be read whole or held under their own digest, so nothing was written") };
    }
    if (total === 0) return { ok: false, reason: "EMPTY", status: 400, detail: localize("capture.index.file_no_bytes", "the file has no bytes; nothing was written") };
    const sha = whole.hex();
    const multipart = parts.length > 1;
    if (!multipart && parts[0]?.sha256 !== sha)   /* always a part: the file has bytes, and every byte read is in a part */
      return { ok: false, reason: "HASH_DISAGREEMENT", status: 500, detail: "the incremental hash and the block hash of the same bytes differ" };
    /* R86 (T51; `acquisition` R10, C5): a file held in parts is also kept whole under its own digest, as a fetched one is, so its
       reading, its vouch box and OCR find it; where it cannot be kept the upload is refused and nothing is written. R103 (fix round 7;
       G79): the buffers of the parts just stored are handed to `keepWhole`, so no part is read back or hashed again: the whole is put
       once. */
    if (multipart && !(await keepWhole(ev, { sha, parts, total, bytes: partBytes })).ok)
      return { ok: false, reason: "UPLOAD_NOT_STORED", status: 502,
               detail: localize("capture.index.file_bytes_unreadable", "the file's bytes could not be read whole or held under their own digest, so nothing was written") };
    /* a file in one part is judged as text from the buffer just stored, not read back (it is at most one 8 MiB part); the ledger counts it until then */
    const onlyPart = !multipart && partBytes && partBytes.length === 1 ? partBytes[0] : null;
    partBytes = null;
    if (!onlyPart) { tally.release(keptBytes); keptBytes = 0; }
    const { reg, arm } = this.#registrar(registerJob, armJobs);
    /* R103 (fix round 4b, F2; fix round 7, G79): past `MULTIPART_KEEP_MAX` the whole is made from the stored parts by the store itself
       (`putFromParts`). The plane's owed-work ledger keeps it alive after the answer, so the answer is not held for it: the keep is handed
       over at once and the answer says `keep_pending`. R109: with the registrar the handover IS the `keep` row, registered in the filing
       transaction with the parts; else, with the plane's `keepLater`, as before; with neither this call AWAITS the keep within what is left of the door's
       bound, as a promise nothing keeps alive is not a keep; one that has not ended by then is handed over then. The file is filed in its parts either way,
       never refused for it. */
    let keepPending = false, keepRow = false;
    if (multipart && total > MULTIPART_KEEP_MAX) {
      if (reg && typeof ev.putFromParts === "function") { keepPending = true; keepRow = true; }
      else {
        /* the store's `keepLater` is read at each call, and a TypeError when it is no longer a function, as `this.keepLater(k)` throws */
        /** @type {KeepLater | null} */
        const later = isKeepLater(keepLater) ? keepLater : typeof this.keepLater === "function" ? (k) => { if (typeof this.keepLater !== "function") throw new TypeError("this.keepLater is not a function"); return this.keepLater(k); } : null;
        if (later && typeof ev.putFromParts === "function") {
          try { const r = await later({ sha, parts: parts.map((p) => p.sha256) }); keepPending = !!(r && isFields(r) && r.ok === true); } catch { keepPending = false; }
        }
        if (!keepPending)
          keepPending = (await keepPast(this, ev, { sha, parts, boundMs: /** @type {number | undefined} handed on as given, as before */ (boundMs ?? undefined), elapsedMs: Date.now() - startedAt, keepLater: isKeepLater(keepLater) ? keepLater : null })).keep_pending;
      }
    }
    /** @type {{keep_pending?: true}} */
    const pending = keepPending ? { keep_pending: true } : {};
    const judge = async () => {
      /** @type {string | null} */
      let ct = null;
      if (!multipart) {
        try {
          const raw = onlyPart ?? await (async () => { const obj = await ev.get(sha); return obj ? new Uint8Array(await obj.arrayBuffer()) : null; })();
          if (raw && raw.length === total) ct = textTypeOf({ bytes: raw, type, name });
        } catch { ct = null; }
      } else {
        ct = textTypeOf({ bytes: withoutCutCodePoint(head.subarray(0, headLen)), type, name });
      }
      return ct;
    };
    return this.#file({ ev, sha, total, parts, multipart, partsOwed: multipart, keepRow, pending, reg, arm, by, statement, name, type, at, within,
                        judge, firstPart: multipart ? head.subarray(0, headLen) : null,
                        held: onlyPart, settle: () => { tally.release(keptBytes); keptBytes = 0; } });
  }

  /* R109 (fix round 9; G126; K4835 (2)): the work an upload owes is one job row each, written through the registrar, read as `keepLater` is: the store's
     `registerJob` when it is a function, else the call's, else none (the answer then says so). The rows are written inside the filing transaction, and the
     alarm is armed after its commit. The store's are called through `?.`: one taken away since is answered as one that threw (refused; not armed). */
  /** @param {unknown} registerJob the call's @param {unknown} armJobs the call's @returns {{reg: JobRegistrar | null, arm: () => Promise<void>}} */
  #registrar(registerJob, armJobs) {
    /** @type {JobRegistrar | null} */
    const reg = typeof this.registerJob === "function" ? (e) => { if (typeof this.registerJob !== "function") throw new TypeError("this.registerJob is not a function"); return this.registerJob(e); } : isJobRegistrar(registerJob) ? registerJob : null;
    const arm = async () => {
      /** @type {JobArmer | null} */
      const f = typeof this.armJobs === "function" ? () => { if (typeof this.armJobs !== "function") throw new TypeError("this.armJobs is not a function"); return this.armJobs(); } : isJobArmer(armJobs) ? armJobs : null;
      if (reg && f) { try { await f(); } catch { /* an alarm not armed is the backstop's, never the upload's */ } }
    };
    return { reg, arm };
  }

  /* R86, R108, R109: the filing of an upload, whether it came in one request or in parts (R113): the receipt, the capturing member, the job rows and `within`,
     in one transaction, and the answer. `parts` are the stored parts of a file held in parts (none for a file held as one object, a parted upload's
     included); `partsOwed` says the job rows name them; `judge()` answers the content type the bytes are profiled with; `firstPart` is the head `profileOf`
     sniffs; `multipart` says the file is held in parts, as against one object (past `PROFILE_TEXT_MAX` and `ODF_DIGEST_MAX` `profileOf` reads one object by
     ranges of its head and tail, whatever way it came). `held` is the bytes of a file held as one part, which the upload holds already (the profile reads
     them, never the stored object back, R109); `settle` releases them from the byte ledger once the profile is taken. */
  /** R109: the refusal of a filing whose job rows the registrar would not register.
   *  @typedef {{ok: false, reason: "JOB_NOT_REGISTERED", status: 502, job: {kind: string, reason: string}, detail: string}} JobNotRegistered */
  /** R86: the refusal of a filing whose acquisition receipt was not written. @typedef {{ok: false, reason: "RECEIPT_NOT_WRITTEN", status: 502, detail: string}} ReceiptNotWritten */
  /** @param {UploadFiling} filing @returns {Promise<UploadAnswer>} */
  async #file({ ev, sha, total, parts, multipart, partsOwed, keepRow, pending, reg, arm, by, statement, name, type, at, within, judge, firstPart, held = null, settle = null }) {
    /* R109: the rows this upload owes: `reading` always, `unpack` when the profile names `zip` (R110), `keep` when the handover is the row. Called inside the
       filing transaction; a refusal (or a throw) of the registrar rolls the upload back and is answered, never swallowed. */
    /** @param {Fields | null} profile */
    const isZip = (profile) => !!(profile && profile.format && isFields(profile.format) && profile.format.format === "zip");
    const carrier = `snapshots/upload-${sha}`, partShas = parts.map((p) => p.sha256);
    /* R109 (fix round 9, G152; K4958): an upload stated over the whole-read ceiling of its kind is never read, so it owes no `reading`; the reader states it
       at once from the sizes (`control-plane` R132). The kind's row is the one the inline gate judges by: a PDF `pdf.bytes`, a CSV `csv.bytes`, a text `text.bytes`,
       every other kind the whole-load row `pdf.bytes`. */
    /** @param {Fields | null} profile */
    const stated = (profile) => !!profile && total > boundOf(...wholeReadRow(wholeReadKind(profile)));
    /** @param {Fields | null} profile @returns {{ok: true} | JobNotRegistered} */
    const register = (profile) => {
      if (!reg) return { ok: true };
      const entries = [...(stated(profile) ? [] : [{ kind: "reading", sha, carrier, ...(partsOwed && partShas.length ? { parts: partShas } : {}) }]),
                       ...(isZip(profile) ? [{ kind: "unpack", sha, carrier, ...(partsOwed && partShas.length ? { parts: partShas } : {}) }] : []),
                       ...(keepRow ? [{ kind: "keep", sha, carrier, parts: partShas }] : [])];
      for (const e of entries) {
        /** @type {unknown} */
        let r;
        try { r = reg(e); } catch { r = null; }
        if (!(r && isFields(r) && r.ok === true))
          return { ok: false, reason: "JOB_NOT_REGISTERED", status: 502, job: { kind: e.kind, reason: String((r && isFields(r) && r.reason) || "REGISTRAR_REFUSED").slice(0, 80) },
                   detail: localize("capture.index.job_not_registered", "the work this file owes could not be registered, so nothing was filed") };
      }
      return { ok: true };
    };
    /* R109: with no registrar the answer says which rows it could not register */
    /** @param {Fields | null} profile */
    const jobsNote = (profile) => ({
      ...(stated(profile) ? { reading_stated: true } : {}),
      ...(reg ? {} : { jobs: { not_registered: [...(stated(profile) ? [] : [{ kind: "reading", reason: "NO_REGISTRAR" }]), ...(isZip(profile) ? [{ kind: "unpack", reason: "NO_REGISTRAR" }] : [])] } }),
    });
    /* the profile of the bytes: from the bytes the upload holds when it holds them, else as `profileOf` reads the store */
    /** @param {string | null} ct */
    const profileThe = async (ct) => {
      /* a declared text type over bytes the one rule judged not text (`ct` null) is no declaration of a format: the declaration never contradicts the bytes (R107) */
      /** @param {unknown} judged */
      const declaredFor = (judged) => (typeof type === "string" && type !== "" && !(judged == null && profilesAsText(type, 0, false)) ? type : null);
      /** @type {{[field: string]: unknown}} */
      const profile = await profileOf({ ev: held ? Capture.#holding(ev, sha, held) : ev, sha, ct, total, multipart, headers: {}, locator: address, view: profileView(this.core),
                                        retrieved: when, origin: "member", parts: multipart && parts.length ? parts : null, firstPart,
                                        /* R107 (fix round 9, G170): the file's name and the declared type reach the format, as for a fetched file (acquisition R17) */
                                        name: typeof name === "string" && name !== "" ? name : null, declaredType: declaredFor(ct) });
      if (typeof type === "string" && type !== "") { profile.source_content_type = type; profile.declared_by = "uploader"; }
      else if (ct) profile.source_content_type = null;
      return profile;
    };
    let holds = null;
    try { holds = await this.provenance?.registerHolds?.({ sha }); } catch { holds = null; }
    /* The record holds the bytes when its register files them or a receipt names them (provenance R5). Bytes merely in
       the store are not enough: an upload rolled back (by `within`, or a receipt not written) leaves its bytes there,
       content-addressed and named by nothing, and its retry must file them. */
    const registered = !!(holds && holds.registered === true);
    const existed = registered || !!(holds && holds.acquired === true);
    const when = typeof at === "string" && ISO_INSTANT.test(at) ? at : stampSecond(this.#instant());
    const address = `upload:${sha}`;
    /** @returns {Fields | null} provenance's receipt, when it says it recorded one */
    const writeReceipt = () => {
      let r;
      try { r = this.provenance?.recordReceipt?.({ address, addressNorm: address, captureSha: sha, retrieved: when,
                                                    via: UPLOAD_VIA, retrievalLocator: null, by, statement }); }
      catch { r = null; }
      return r && r.recorded === true ? r : null;
    };
    /** @type {ReceiptNotWritten} */
    const notWritten = { ok: false, reason: "RECEIPT_NOT_WRITTEN", status: 502,
                         detail: localize("capture.index.receipt_not_written", "the acquisition receipt could not be written, so nothing was filed") };
    /** @param {Fields} r provenance's receipt */
    const receiptOf = (r) => ({ address, via: UPLOAD_VIA, retrieved: when, observation: r.observation ?? null });
    /* a second sighting: the receipt and the rows it owes (one each, by the whole sha, so a second upload leaves the one), in one transaction */
    /** @param {Fields | null} profile @returns {ReceiptNotWritten | JobNotRegistered | {ok: true, receipt: Fields}} */
    const sighting = (profile) => this.#tx(() => { const r = writeReceipt(); if (!r) return notWritten; const j = register(profile); return j.ok === false ? j : { ok: true, receipt: r }; });
    if (registered) {
      /* a second sighting of bytes the record holds: the receipt only, no document, no actor, `within` not called. Its kind is asked of the bytes only when the
         file is over the lowest whole-read row, where it may be stated (a smaller one owes its reading whatever it is). */
      const profile = total > boundOf("pdf", "bytes") ? await profileThe(await judge()) : null;
      settle?.();
      const r = sighting(profile);
      if (!r.ok) return r;
      await arm();
      return { ok: true, existed: true, capture: { sha256: sha, bytes: total }, receipt: receiptOf(r.receipt), ...pending, ...jobsNote(profile) };
    }
    const ct = await judge();
    const profile = await profileThe(ct);
    settle?.();
    const document = this.#uploadedDocument({ sha, total, parts, by, at: when, statement, name, profile });
    if (existed) {
      /* R86 (T51 fix round 2; C10): a receipt names the bytes but the register files them under no document (an upload
         interrupted before it was filed): the receipt is written as a second sighting and the document is answered as a new
         upload's, so the screen can file it for the viewer; no actor is recorded and `within` is not called. */
      const r = sighting(profile);
      if (!r.ok) return r;
      await arm();
      return { ok: true, existed: true, capture: { sha256: sha, bytes: total }, receipt: receiptOf(r.receipt), document, ...pending, ...jobsNote(profile) };
    }
    /** @type {ReceiptNotWritten | JobNotRegistered | WithinRefusal | {ok: true, receipt: Fields, within?: unknown}} */
    let done;
    try {
      done = this.#tx(() => {
        const r = writeReceipt();
        if (!r) return notWritten;
        this.recordCaptureActor({ captureSha: sha, actor: by, at: when });
        const j = register(profile);
        if (j.ok === false) return j;
        if (!isWithinAct(within)) return { ok: true, receipt: r };
        const w = Capture.#callWithin(within, document);
        if (isWithinRefusal(w)) return w;
        return { ok: true, receipt: r, within: w ?? null };
      });
    } catch (e) {
      if (e && typeof e === "object" && WITHIN_FAULT in e)
        return { ok: false, reason: "UPLOAD_WITHIN_FAILED", status: 500, detail: UPLOAD_WITHIN_FAILED_DETAIL };
      throw e;
    }
    if (!done.ok) return done;
    await arm();
    return { ok: true, existed: false, capture: { sha256: sha, bytes: total }, receipt: receiptOf(done.receipt), document, ...pending, ...jobsNote(profile),
             ...(typeof within === "function" ? { within: done.within } : {}) };
  }


  /* ==================================================================== *
   * A file sent in parts (R113; G127f; K4838 (6), K4891)
   * ==================================================================== */

  /* R113: the bucket binding when it offers R2's own multipart upload, else null. The parts of a file past the request-body ceiling are written with it
     directly, so the whole is one object under its digest and no part is stored as an object of its own. */
  /** @returns {PartedBucket | null} */
  #partedBucket() {
    const b = this.env && this.env.CAPTURES;
    return b && isPartedBucket(b) ? b : null;
  }

  /* R113: the object key of a digest in the evidence bucket, which record-core fixes (its R38) and the composition root knows: handed by the caller as `key`
     (the function the door hands `op=capture`), else the store's `evidenceKey`, assigned as `keepLater` is. Null when neither is given. */
  /** @param {unknown} key the caller's @returns {EvidenceKeyOf | null} */
  #partedKey(key) {
    return isEvidenceKeyOf(key) ? key : typeof this.evidenceKey === "function" ? (d) => {
      /* read at each call, as `this.evidenceKey(d)` reads it, and a TypeError when it is no longer a function, as that call throws */
      const f = this.evidenceKey;
      if (typeof f !== "function") throw new TypeError("this.evidenceKey is not a function");
      return f.call(this, d);
    } : null;
  }

  /* R113: the session a member may use: refused when unknown to this instance or another member's (an unseen session and an unknown one read alike), or past
     its expiry (then aborted here, its row removed). Answers `{row}` or `{refusal}`. */
  /** @param {unknown} upload @param {unknown} by @param {PartedBucket | null} bucket @param {EvidenceKeyOf | null} key
   *  @returns {Promise<{row: PartedRow, refusal?: never} | {refusal: UploadRefused | ArgumentRefusal, row?: never}>} */
  async #partedRow(upload, by, bucket, key) {
    const fenced = Capture.#fence({ by, statement: "-", name: null, type: null, op: "captureupload" });
    if (fenced) return { refusal: fenced };
    const row = typeof upload === "string" && upload ? this.#one(`SELECT * FROM parted_uploads WHERE upload = ?`, upload) : null;
    if (!row || memberIdOf(row.by) !== memberIdOf(by))
      return { refusal: { ok: false, reason: "UPLOAD_UNKNOWN", status: 404,
                          detail: localize("capture.index.upload_unknown", "your group's Civicsmith holds no upload in parts under that name for you; begin it again") } };
    if (/** @type {string} */ (row.expires) <= stampSecond(this.#instant())) {
      await this.#partedDrop(row, bucket, key);
      return { refusal: { ok: false, reason: "UPLOAD_EXPIRED", status: 410,
                          detail: localize("capture.index.upload_expired", "this upload was left open too long, so it was aborted and holds nothing; begin it again") } };
    }
    /** @type {unknown} */
    let parts = [];
    try { parts = JSON.parse(/** @type {string} */ (row.parts)); } catch { parts = []; }
    return { row: /** @type {PartedRow} */ ({ ...row, parts }) };
  }

  /* R113 (G173): the live state of an open upload whose `parts` are put: the one this instance holds when it holds the right one, else taken up again from the
     digest kept with the row. Null only when the row's state is missing or does not describe the parts held (an upload begun before the state was kept, or a
     row that was altered): then the digest of the parts so far cannot be told and the caller answers `UPLOAD_LOST`. */
  /** @param {PartedRow} row @returns {PartedLive | null} */
  #liveOf(row) {
    const held = row.parts.length, have = this.#parted.get(row.upload);
    if (have && have.next === held) return have;
    if (held === 0) return have ?? null;
    const hasher = typeof row.hash_state === "string" ? resumedOf(row.hash_state) : null;
    if (!hasher || hasher.length !== row.parts.reduce((n, p) => n + p.bytes, 0)) return null;
    /** @type {PartedLive} */
    const live = { hasher, next: held, busy: have ? have.busy : false, whole: null };
    this.#parted.set(row.upload, live);
    return live;
  }

  /* R113: abort what a session holds in R2 (when its upload is still open) and remove its row and its live state. True when it is gone; false when the bucket
     would not abort, the row then staying for the next sweep. */
  /** @param {SqlRow | PartedRow} row @param {PartedBucket | null} bucket @param {EvidenceKeyOf | null} key @returns {Promise<boolean>} */
  async #partedDrop(row, bucket, key) {
    if (row.state === "open" && row.r2 && bucket) {
      try { await bucket.resumeMultipartUpload(key ? key(row.sha256) : row.sha256, row.r2).abort(); }
      catch { return false; }
    }
    this.#tx(() => this.#sql.exec(`DELETE FROM parted_uploads WHERE upload = ?`, row.upload));
    this.#parted.delete(/** @type {string} */ (row.upload));
    return true;
  }

  /** R113: aborts the sessions of uploads in parts that were left open past their expiry (`PARTED_UPLOAD_TTL_MS` after their begin), at most `PARTED_SWEEP_MAX`
   *  at a time, oldest first; each one's multipart upload is aborted in R2 and its row removed, so an abandoned upload holds nothing. A session whose abort the
   *  bucket refuses is left for the next call. Run at each begin; a caller may run it too. Never throws.
   *  @param {{key?: unknown}} [options] `key` the object key of a digest, as `#partedKey` takes it
   *  @returns {Promise<{ok: true, aborted: number} | {ok: false, aborted: 0}>} */
  async expireUploads({ key = null } = {}) {
    try {
      const bucket = this.#partedBucket(), keyOf = this.#partedKey(key);
      const due = this.#rows(`SELECT * FROM parted_uploads WHERE expires <= ? ORDER BY expires, upload LIMIT ?`, stampSecond(this.#instant()), PARTED_SWEEP_MAX);
      let aborted = 0;
      for (const row of due) if (await this.#partedDrop(row, bucket, keyOf)) aborted++;
      return { ok: true, aborted };
    } catch { return { ok: false, aborted: 0 }; }
  }

  /** R113 (fix round 9; G127f; K4838 (6), K4891): begins an upload of a file past the request-body ceiling, which the browser then sends in parts through the
   *  Worker. `{sha256, bytes, statement, name, type, by}`: the whole file's digest and its size as the member's browser declares them, and what R86 asks of an
   *  upload. Refused as `uploadCapture` refuses before a byte is read (the member-session fence, `UPLOAD_NO_STATEMENT`, `name`, `type`), then a size over the
   *  capture ceiling (`TOO_LARGE`, 413, with `size` and `bound`, judged before any part). Otherwise R2's multipart upload is begun under the object key of
   *  `sha256` and the answer is `{ok: true, upload, sha256, bytes, part_bytes, parts, next: 0, held: false, expires}`: the browser cuts the file into `parts`
   *  parts of `part_bytes` bytes (the last the remainder) and sends them in order. When the evidence store already holds an object of that digest and size
   *  the answer is `held: true` with no parts to send, and the completion files it. A second begin of the same file by the same member abandons the first.
   *  Session state is this module's table `parted_uploads` (it holds no byte); a session left open past `PARTED_UPLOAD_TTL_MS` is aborted.
   *  @param {{sha256?: unknown, bytes?: unknown, statement?: unknown, name?: unknown, type?: unknown, by?: unknown, bounds?: unknown, key?: unknown}} [args]
   *   the begin, each member as the caller gave it (`bounds` a test's lowered figures, `key` as `#partedKey` takes it) */
  async beginPartedUpload({ sha256 = null, bytes = null, statement, name = null, type = null, by, bounds = null, key = null } = {}) {
    const fenced = Capture.#fence({ by, statement, name, type, op: "captureuploadbegin" });
    if (fenced) return fenced;
    if (typeof sha256 !== "string" || !HEX64.test(sha256))
      return Capture.#missingArgument("captureuploadbegin", "sha256", localize("capture.index.shape_sha256_whole", "64 lowercase hex characters, the digest of the whole file"), sha256);
    if (typeof bytes !== "number" || !Number.isSafeInteger(bytes) || bytes < 1)
      return Capture.#missingArgument("captureuploadbegin", "bytes", localize("capture.index.shape_bytes", "the file's size in bytes, a whole number from 1"), bytes);
    const ev = this.core && typeof this.core.evidenceStore === "function" ? this.core.evidenceStore() : null;
    if (!ev) return Capture.#storageAbsent();
    /* R111: the size is judged before any part is accepted. A whole may be larger than one request may carry, so only the capture ceiling binds it. */
    const capMax = Capture.#lowered(CAPTURE_MAX, bounds && isFields(bounds) && bounds.capture);
    if (bytes > capMax) return Capture.#tooLarge(bytes, "capture", capMax);
    const bucket = this.#partedBucket(), keyOf = this.#partedKey(key);
    if (!bucket || !keyOf)
      return { ok: false, reason: "PARTED_UPLOAD_UNAVAILABLE", status: 503,
               detail: localize("capture.index.parted_unavailable", "your group's Civicsmith cannot take a file in parts (its evidence bucket offers no multipart upload, or its key is not known), so nothing was written") };
    await this.expireUploads({ key });
    /* the same member's earlier session for this file is abandoned: a restarted upload begins clean */
    /* `by` passed the fence, so it is a string */
    for (const old of this.#rows(`SELECT * FROM parted_uploads WHERE by = ? AND sha256 = ?`, String(by), sha256)) await this.#partedDrop(old, bucket, keyOf);
    const reqMax = Capture.#lowered(PLATFORM_FIGURES.request_body_max.value, bounds && isFields(bounds) && bounds.request);
    const partBytes = Math.max(1, Math.min(Capture.#lowered(PARTED_PART_BYTES, bounds && isFields(bounds) && bounds.part), reqMax));
    const count = Math.ceil(bytes / partBytes);
    let held = false;
    try { const h = await ev.head(sha256); held = !!(h && isFields(h) && h.size === bytes); } catch { held = false; }
    let r2 = null;
    if (!held) {
      try { r2 = (await bucket.createMultipartUpload(keyOf(sha256))).uploadId; }
      catch {
        return { ok: false, reason: "UPLOAD_NOT_BEGUN", status: 502,
                 detail: localize("capture.index.parted_not_begun", "the evidence store would not begin an upload in parts, so nothing was written") };
      }
    }
    const now = this.#instant(), upload = crypto.randomUUID().replace(/-/g, "");
    const created = stampSecond(now), expires = stampSecond(now + PARTED_UPLOAD_TTL_MS);
    this.#tx(() => this.#sql.exec(
      `INSERT INTO parted_uploads (upload, sha256, bytes, part_bytes, by, statement, name, type, r2, state, parts, hash_state, created, expires)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?)`,
      upload, sha256, bytes, partBytes, by, statement, name ?? null, type ?? null, r2, held ? "completed" : "open", held ? null : createResumableSha256().snapshot(), created, expires));
    if (!held) this.#parted.set(upload, { hasher: createResumableSha256(), next: 0, busy: false, whole: null });
    return { ok: true, upload, sha256, bytes, part_bytes: partBytes, parts: held ? 0 : count, next: 0, held, created, expires };
  }

  /** R113: puts one part of an upload begun with `beginPartedUpload`. `{upload, index, bytes, sha256, by, declared, bounds, ledger}`: `index` counts from 0,
   *  `bytes` the part (a stream, bytes or an async iterable, as R86 takes a file), `sha256` the part's own digest as the browser computed it, checked as the part
   *  arrives. A part is exactly `part_bytes` bytes, the last the remainder, so a length that differs (`declared` is judged before one byte is read) is
   *  `PART_SIZE` and the stream is cancelled. Parts go in order, because the whole file's digest is hashed in order across them: a part past the next one is
   *  `PART_OUT_OF_ORDER` (answering `next`); a part already put, put again, is idempotent, answered `existed: true` and stored once, and one put again with other
   *  bytes is `PART_CONFLICT`. The part is held once in memory (the byte `ledger` counts it) and written to R2's upload before it is recorded. If this instance
   *  has been taken out of memory between parts, the digest of the parts so far is taken up again from the upload's row (G173), so the next part is accepted
   *  whatever the pause; only an upload whose row cannot say that digest is aborted and answered `UPLOAD_LOST`: begin again.
   *  @param {{upload?: unknown, index?: unknown, bytes?: unknown, sha256?: unknown, by?: unknown, declared?: unknown, ledger?: unknown, key?: unknown}} [args]
   *   the part, each member as the caller gave it (`bytes` in any form `uploadReader` reads, `ledger` the byte ledger, `key` as `#partedKey` takes it) */
  async putUploadPart({ upload = null, index = null, bytes, sha256 = null, by, declared = null, ledger = null, key = null } = {}) {
    const tally = Capture.#tally(ledger);
    const reader = uploadReader(bytes);
    /* G176 (K5005): an answer given without keeping the part is given after the body is read and discarded, never more than the part size, so a client still
       sending reads the answer and not a closed connection; a body past the part size is cut there (cancelled), as before. The part size is the row's once the
       row is read, the platform's upper figure before. */
    let drainTo = PARTED_PART_BYTES, drained = 0;
    /** @template A @param {A} answer @returns {Promise<A>} the answer, once the body is drained */
    const stop = async (answer) => {
      if (!reader) return answer;
      try {
        for (;;) {
          if (drained > drainTo) break;
          const { done, value } = await reader.read();
          if (done) return answer;
          drained += value ? value.length : 0;
        }
      } catch { /* a body that cannot be read further is answered all the same */ }
      await reader.cancel();
      return answer;
    };
    try {
      const fenced = Capture.#fence({ by, statement: "-", name: null, type: null, op: "captureuploadpart" });
      if (fenced) return await stop(fenced);
      if (typeof upload !== "string" || !upload) return await stop(Capture.#missingArgument("captureuploadpart", "upload", localize("capture.index.shape_upload_name", "the upload's name, as the begin answered it"), upload));
      if (typeof index !== "number" || !Number.isSafeInteger(index) || index < 0)
        return await stop(Capture.#missingArgument("captureuploadpart", "index", localize("capture.index.shape_part_index", "a whole number from 0, the part's place in the file"), index));
      if (typeof sha256 !== "string" || !HEX64.test(sha256))
        return await stop(Capture.#missingArgument("captureuploadpart", "sha256", localize("capture.index.shape_sha256_part", "64 lowercase hex characters, the digest of this part"), sha256));
      const bucket = this.#partedBucket(), keyOf = this.#partedKey(key);
      const got = await this.#partedRow(upload, by, bucket, keyOf);
      if (got.refusal) return await stop(got.refusal);
      const row = got.row, count = Math.ceil(row.bytes / row.part_bytes);
      drainTo = row.part_bytes;
      if (row.state !== "open")
        return await stop({ ok: false, reason: "UPLOAD_NOT_OPEN", status: 409,
                            detail: localize("capture.index.upload_not_open", "this upload has no part left to put; complete it") });
      if (index >= count)
        return await stop(Capture.#missingArgument("captureuploadpart", "index", localize("capture.index.shape_part_index_last", "a whole number from 0 to {last}", { last: String(count - 1) }), index));
      if (index < row.parts.length) {
        /* `index` is below the parts' count, so the part is there */
        if (row.parts[index]?.sha256 === sha256) return await stop({ ok: true, existed: true, index, next: row.parts.length, parts: count });
        return await stop({ ok: false, reason: "PART_CONFLICT", status: 409, index, next: row.parts.length,
                            detail: localize("capture.index.part_conflict", "that part was already put with other bytes, so this one was refused") });
      }
      if (index > row.parts.length)
        return await stop({ ok: false, reason: "PART_OUT_OF_ORDER", status: 409, index, next: row.parts.length,
                            detail: localize("capture.index.part_out_of_order", "the parts go in order, because the file's digest is taken across them in order; send the part named next") });
      let live = this.#liveOf(row);
      if (row.parts.length > 0 && !live) {
        await this.#partedDrop(row, bucket, keyOf);
        return await stop({ ok: false, reason: "UPLOAD_LOST", status: 409,
                            detail: localize("capture.index.upload_lost", "your group's Civicsmith lost the digest of the parts so far, so the upload was aborted and holds nothing; begin it again") });
      }
      if (!live) { live = { hasher: createResumableSha256(), next: 0, busy: false, whole: null }; this.#parted.set(row.upload, live); }
      if (live.busy)
        return await stop({ ok: false, reason: "PART_IN_PROGRESS", status: 409, index,
                            detail: localize("capture.index.part_in_progress", "a part of this upload is still arriving; send the next one when it is answered") });
      const expected = index === count - 1 ? row.bytes - index * row.part_bytes : row.part_bytes;
      /** @param {number} size */
      const wrongSize = (size) => ({ ok: false, reason: "PART_SIZE", status: size > expected ? 413 : 400, index, size, bound: expected,
                                     detail: localize("capture.index.part_size", "a part must be exactly {bound} bytes (the last one the rest of the file), and this one is not; nothing was stored", { bound: String(expected) }) });
      if (typeof declared === "number" && Number.isSafeInteger(declared) && declared !== expected) return await stop(wrongSize(declared));
      if (!reader) return { ok: false, reason: "NO_BODY", status: 400, detail: localize("capture.index.upload_no_bytes", "the upload carried no bytes; nothing was written") };
      live.busy = true;
      try {
        const buf = new Uint8Array(expected);
        tally.hold(expected);
        let filled = 0;
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!value) throw new Error("not bytes");
            drained += value.length;
            if (filled + value.length > expected) return await stop(wrongSize(filled + value.length));
            buf.set(value, filled); filled += value.length;
          }
        } catch {
          return await stop({ ok: false, reason: "PART_NOT_READ", status: 502, index,
                              detail: localize("capture.index.part_not_read", "the part's bytes could not be read, so nothing was stored; send it again") });
        }
        if (filled !== expected) return wrongSize(filled);
        const partDigest = hexOf(await crypto.subtle.digest("SHA-256", buf));
        if (partDigest !== sha256)
          return { ok: false, reason: "PART_DIGEST_MISMATCH", status: 400, index, expected: sha256, got: partDigest,
                   detail: localize("capture.index.part_digest_mismatch", "the part does not hash to the digest given for it, so nothing was stored; send it again") };
        let etag;
        try {
          /* with no bucket or key the call below throws here as well, and is answered the same */
          if (!bucket || !keyOf) throw new TypeError("capture: no bucket or key for the part");
          etag = (await bucket.resumeMultipartUpload(keyOf(row.sha256), row.r2).uploadPart(index + 1, buf)).etag ?? null;
        }
        catch {
          return { ok: false, reason: "PART_NOT_STORED", status: 502, index,
                   detail: localize("capture.index.part_not_stored", "the evidence store would not take the part, so nothing was recorded; send it again") };
        }
        live.hasher.update(buf);
        live.next = index + 1;
        const parts = [...row.parts, { sha256, etag, bytes: expected }];
        /* the part and the digest through it are recorded together (G173): the row never names a part its state does not include */
        this.#tx(() => this.#sql.exec(`UPDATE parted_uploads SET parts = ?, hash_state = ? WHERE upload = ?`, JSON.stringify(parts), live.hasher.snapshot(), row.upload));
        return { ok: true, existed: false, index, next: parts.length, parts: count, bytes: expected };
      } finally { live.busy = false; }
    } finally { tally.end(); }
  }

  /** R113: completes an upload sent in parts. `{upload, parts, by, within, at, registerJob, armJobs}`: `parts` the digests of the parts in order, which must be
   *  the ones put: a part not put is `PARTS_MISSING` (naming them) and any other difference `PARTS_OUT_OF_ORDER`, each refusing with nothing written and the upload
   *  left open. The digest of all the bytes, hashed in order across the parts (never a part's), must be the one declared at the begin, else the upload is aborted,
   *  nothing is held and the answer is `WHOLE_DIGEST_MISMATCH`. Then R2's upload is completed, making one object under the whole's digest, and the file is
   *  filed exactly as `uploadCapture` files one that came in a request (R86, R108, R109): one receipt, the actor, one job row through the registrar and `within`
   *  in one transaction, and the same answer, the document carrying no `parts` (the whole is one object). A retry after a refusal in the filing files the
   *  object already complete.
   *  @param {{upload?: unknown, parts?: unknown, by?: unknown, within?: unknown, at?: unknown, registerJob?: unknown, armJobs?: unknown, key?: unknown}} [args]
   *   the completion, each member as the caller gave it (`within`, `registerJob` and `armJobs` as `uploadCapture` takes them, `key` as `#partedKey` takes it)
   *  @returns {Promise<UploadAnswer>} */
  async completePartedUpload({ upload = null, parts = null, by, within = null, at = null, registerJob = null, armJobs = null, key = null } = {}) {
    const fenced = Capture.#fence({ by, statement: "-", name: null, type: null, op: "captureuploadcomplete" });
    if (fenced) return fenced;
    if (typeof upload !== "string" || !upload) return Capture.#missingArgument("captureuploadcomplete", "upload", localize("capture.index.shape_upload_name", "the upload's name, as the begin answered it"), upload);
    const named = isList(parts) ? parts.map((p) => (p && typeof p === "object" && isFields(p) ? p.sha256 : p)) : null;
    if (!named || !named.every((d) => typeof d === "string" && HEX64.test(d)))
      return Capture.#missingArgument("captureuploadcomplete", "parts", localize("capture.index.shape_parts_digests", "the list of the parts' digests, in order, each 64 lowercase hex characters"), parts);
    const bucket = this.#partedBucket(), keyOf = this.#partedKey(key);
    const got = await this.#partedRow(upload, by, bucket, keyOf);
    if (got.refusal) return got.refusal;
    const row = got.row, count = Math.ceil(row.bytes / row.part_bytes);
    const ev = this.core && typeof this.core.evidenceStore === "function" ? this.core.evidenceStore() : null;
    if (!ev) return Capture.#storageAbsent();
    if (row.state === "open") {
      const missing = []; for (let i = 0; i < count; i++) if (!row.parts[i]) missing.push(i);
      if (missing.length)
        return { ok: false, reason: "PARTS_MISSING", status: 409, missing, next: row.parts.length,
                 detail: localize("capture.index.parts_missing", "the upload lacks parts, so it was not completed and nothing was written; send the parts named in missing") };
      const differs = row.parts.findIndex((p, i) => named[i] !== p.sha256);
      if (differs >= 0 || named.length !== row.parts.length)
        return { ok: false, reason: "PARTS_OUT_OF_ORDER", status: 409, index: differs >= 0 ? differs : row.parts.length,
                 detail: localize("capture.index.parts_out_of_order", "the parts named are not the ones put, in the order they were put, so the upload was not completed and nothing was written") };
      const live = this.#liveOf(row);
      if (!live || live.next !== count) {
        await this.#partedDrop(row, bucket, keyOf);
        return { ok: false, reason: "UPLOAD_LOST", status: 409,
                 detail: localize("capture.index.upload_lost", "your group's Civicsmith lost the digest of the parts so far, so the upload was aborted and holds nothing; begin it again") };
      }
      if (live.whole === null) live.whole = live.hasher.hex();
      if (live.whole !== row.sha256) {
        const claimed = row.sha256, got64 = live.whole;
        await this.#partedDrop(row, bucket, keyOf);
        return { ok: false, reason: "WHOLE_DIGEST_MISMATCH", status: 400, expected: claimed, got: got64,
                 detail: localize("capture.index.whole_digest_mismatch", "the parts, taken in order, do not hash to the digest declared for the file, so the upload was aborted and nothing was held") };
      }
      try {
        /* with no bucket or key the call below throws here as well, and is answered the same */
        if (!bucket || !keyOf) throw new TypeError("capture: no bucket or key to complete the upload");
        await bucket.resumeMultipartUpload(keyOf(row.sha256), row.r2).complete(row.parts.map((p, i) => ({ partNumber: i + 1, etag: p.etag })));
      }
      catch {
        await this.#partedDrop(row, bucket, keyOf);
        return { ok: false, reason: "UPLOAD_NOT_COMPLETED", status: 502,
                 detail: localize("capture.index.parted_not_completed", "the evidence store would not complete the upload, so it was aborted and holds nothing; begin it again") };
      }
      this.#tx(() => this.#sql.exec(`UPDATE parted_uploads SET state = 'completed' WHERE upload = ?`, row.upload));
      this.#parted.delete(row.upload);
    }
    /* the object is whole under its digest: file it. Its head is read as a range, which is all the profile asks of a file past one part. */
    let head = null;
    try {
      const o = await ev.get(row.sha256, { range: { offset: 0, length: UPLOAD_HEAD } });
      head = o ? new Uint8Array(await o.arrayBuffer()) : null;
    } catch { head = null; }
    if (!head)
      return { ok: false, reason: "UPLOAD_NOT_STORED", status: 502,
               detail: localize("capture.index.file_bytes_unreadable", "the file's bytes could not be read whole or held under their own digest, so nothing was written") };
    const { reg, arm } = this.#registrar(registerJob, armJobs);
    const judge = async () => textTypeOf({ bytes: withoutCutCodePoint(head), type: row.type, name: row.name });
    const filed = await this.#file({ ev, sha: row.sha256, total: row.bytes, parts: [], multipart: false, partsOwed: false, keepRow: false, pending: {}, reg, arm,
                                     by: row.by, statement: row.statement, name: row.name, type: row.type, at, within, judge, firstPart: head });
    if (filed.ok === true) await this.#partedDrop({ ...row, state: "completed" }, bucket, keyOf);
    return filed;
  }

  /** R113: abandons an upload sent in parts: R2's upload is aborted and the session removed, so it holds nothing. `{upload, by}`. Idempotent: a session this
   *  member does not hold answers `{ok: true, aborted: false}`. A bucket that will not abort answers `UPLOAD_NOT_ABORTED` (502) and the session stays, to be
   *  swept at its expiry.
   *  @param {{upload?: unknown, by?: unknown, key?: unknown}} [args] each member as the caller gave it (`key` as `#partedKey` takes it) */
  async abortPartedUpload({ upload = null, by, key = null } = {}) {
    const fenced = Capture.#fence({ by, statement: "-", name: null, type: null, op: "captureuploadabort" });
    if (fenced) return fenced;
    if (typeof upload !== "string" || !upload) return Capture.#missingArgument("captureuploadabort", "upload", localize("capture.index.shape_upload_name", "the upload's name, as the begin answered it"), upload);
    const row = typeof upload === "string" && upload ? this.#one(`SELECT * FROM parted_uploads WHERE upload = ?`, upload) : null;
    if (!row || memberIdOf(row.by) !== memberIdOf(by)) return { ok: true, aborted: false };
    if (!(await this.#partedDrop(row, this.#partedBucket(), this.#partedKey(key))))
      return { ok: false, reason: "UPLOAD_NOT_ABORTED", status: 502,
               detail: localize("capture.index.parted_not_aborted", "the evidence store would not abort the upload; it stays open and is aborted at its expiry") };
    return { ok: true, aborted: true };
  }

  /* R86: the provenance document of an upload, built as a pulled knock's is (doorbell R13): received from the member, never
     fetched (provenance R63): no fetched letter, no header, no transport. She is its actor, never its source (`sources`
     R12): the source is the uploader's receipt, naming no member; her words on where it came from, and the name she gave
     it, travel as her statements, never as evidence of their truth. The file is named from the digest. */
  /** @param {{sha: string, total: number, parts: ReadonlyArray<{sha256: string, bytes: number}>, by: unknown, at: unknown, statement: unknown, name: unknown,
   *           profile: unknown}} upload the digest, the size and the stored parts, the uploader, the instant, her words, the name she gave it and the profile
   *  (waits on acquisition: the profile's kind)
   *  @returns {UploadedDocument} */
  #uploadedDocument({ sha, total, parts, by, at, statement, name, profile }) {
    const file = `snapshots/upload-${sha}`;
    /** @param {unknown} text @returns {{text: unknown, words_of: unknown, evidence_of_truth: false}} */
    const said = (text) => ({ text, words_of: by, evidence_of_truth: false });
    return {
      file, locator: `upload:${sha}`, retrieved: at,
      profile,
      authority_state: "undetermined",
      authority_basis: say("capture.authority_basis", { at }),
      provenance_chain: [{
        who: firstHopWho(this.env.INSTANCE_NAME, this.env.VERSION),
        asserts: word("capture.upload.asserts", { by: String(by), at: String(at) }),
        evidence: localize("capture.index.upload_receipt_evidence", "the upload's receipt: its digest, taken as the bytes arrived, and its instant"),
        bound: false, via: UPLOAD_VIA,
      }],
      capture: {
        method: "uploaded",
        grade: null, grade_basis: "CAPTURE_RECEIVED_NOT_FETCHED",
        actor_class: "member", actor: by,
        sha256: sha, encoding: "binary", bytes: total,
      },
      ...(parts.length > 1 ? { parts: parts.map((p, i) => ({ file: `${file}.part${String(i).padStart(3, "0")}`, sha256: p.sha256, bytes: p.bytes })) } : {}),
      source: { kind: "uploader", receipt: { sha256: sha, bytes: total, received: at } },
      origin_statement: said(statement),
      ...(name != null ? { name_stated: said(name) } : {}),
      origin: { kind: "upload" },
      attestation_attempts: [],
    };
  }

  /* ==================================================================== *
   * The capturing member, and late co-attestation (`acquisition` R16's actor, R68, R69)
   * ==================================================================== */

  /** `acquisition` R16, R69: record `actor` as one who captured `captureSha` (a member session's acquire, an upload
   *  (R86), a knock's pull: `doorbell` R13 calls it). Kept once
   *  per pair, at the first instant.
   *  @param {{captureSha?: unknown, actor?: unknown, at?: unknown}} [args] `at` a whole-second instant, this instance's clock when not one
   *  @returns {{recorded: boolean}} */
  recordCaptureActor({ captureSha, actor, at = null } = {}) {
    if (typeof captureSha !== "string" || !HEX64.test(captureSha) || typeof actor !== "string" || !actor) return { recorded: false };
    this.#tx(() => this.#sql.exec(`INSERT OR IGNORE INTO capture_actors (capture_sha, actor, at) VALUES (?, ?, ?)`,
                                  captureSha, actor, typeof at === "string" && ISO_INSTANT.test(at) ? at : stampSecond(this.#instant())));
    return { recorded: true };
  }

  /** R94 (T50; N1117; `acquisition` R47): that a member captured these bytes for a question, once for each (capture
   *  digest, question, member), at the first instant. The service `acquisition` calls through the store handed in when
   *  `acquire` carries `for`. It decides nothing about the question's existence, sight, title or openness (R83's reader
   *  does); it records the ask. `{recorded: false}`, writing nothing, for a digest that is not 64 lowercase hex, a
   *  `question` that is not a non-blank string of at most 200 characters, or a `by` that is not a member's stamp
   *  (absent, blank, naming no member, or a machine identity). Never throws.
   *  @param {{captureSha?: unknown, question?: unknown, by?: unknown, at?: unknown} | null} [args] @returns {{recorded: boolean}} */
  recordCapturedFor(args) {
    try {
      const { captureSha, question, by, at = null } = args ?? {};
      if (typeof captureSha !== "string" || !HEX64.test(captureSha)) return { recorded: false };
      if (typeof question !== "string" || !question.trim() || [...question].length > CAPTURED_FOR_QUESTION_MAX) return { recorded: false };
      if (typeof by !== "string" || !memberIdOf(by).trim() || isMachineIdentity(by)) return { recorded: false };
      this.#tx(() => this.#sql.exec(`INSERT OR IGNORE INTO captured_for (capture_sha, question, asker, at) VALUES (?, ?, ?, ?)`,
                                    captureSha, question, memberIdOf(by), typeof at === "string" && ISO_INSTANT.test(at) ? at : stampSecond(this.#instant())));
      return { recorded: true };
    } catch { return { recorded: false }; }
  }

  /** R104 (fix round 6; G2; K4562): that a large capture fetched in the background was filed, once for each capture session, in the table
   *  `fetch_done`, for `notice-producers` to tell the opener (`fetchesDone`). `{recorded: false}`, writing nothing, for a session or
   *  document that is not a non-blank string, an opener that is not a member's stamp (absent, blank, naming no member, or a machine
   *  identity), a `project` that is neither a string nor null, or a session already recorded. `at` is a whole-second UTC instant,
   *  this instance's clock when absent. Never throws.
   *  @param {{session?: unknown, document?: unknown, opener?: unknown, project?: unknown, at?: unknown} | null} [args] @returns {{recorded: boolean}} */
  recordFetchDone(args) {
    try {
      const { session, document, opener, project = null, at = null } = args ?? {};
      /** @param {unknown} x @returns {boolean} */
      const text = (x) => typeof x === "string" && x.trim() !== "" && x.length <= 300;
      if (typeof session !== "string" || !text(session) || !text(document)) return { recorded: false };
      if (typeof opener !== "string" || !memberIdOf(opener).trim() || isMachineIdentity(opener)) return { recorded: false };
      if (project !== null && typeof project !== "string") return { recorded: false };
      return this.#tx(() => {
        if (this.#one(`SELECT 1 AS x FROM fetch_done WHERE session = ?`, session)) return { recorded: false };
        this.#sql.exec(`INSERT INTO fetch_done (session, document, opener, project, at) VALUES (?, ?, ?, ?, ?)`,
                       session, document, opener, project || null, typeof at === "string" && ISO_INSTANT.test(at) ? at : stampSecond(this.#instant()));
        return { recorded: true };
      });
    } catch { return { recorded: false }; }
  }

  /** R104: a row of `fetch_done`. @typedef {{session: string, document: string, opener: string, project: string | null, at: string}} FetchDoneRow */
  /** R104: a fetch as `fetchesDone` lists it. @typedef {FetchDoneRow & {cursor: string}} FetchDone */
  /** R104 (G2): the fetches recorded, oldest first by instant then session, at most `limit` (default 200, clamped 1…1000), each
   *  `{session, document, opener, project, at, cursor}`; `after` the `cursor` of a row an earlier read answered (one that is not such a
   *  cursor reads from the head), with `truncated` and `next`. In process, no viewer: `notice-producers` tells `opener` and no one
   *  else. Writes nothing; never throws (a store that cannot be read answers no fetches).
   *  @param {{limit?: unknown, after?: unknown}} [args]
   *  @returns {{ok: true, fetches: FetchDone[], limit: number, truncated: boolean, next: string | null}} */
  fetchesDone({ limit = null, after = null } = {}) {
    const cap = limitOf(limit);
    try {
      const from = after ? keyOf(after, 3) : null;
      const at = from && from[0] === FETCH_CURSOR_TAG ? from : null;
      const found = /** @type {FetchDoneRow[]} */ (this.#rows(`SELECT session, document, opener, project, at FROM fetch_done
                                 WHERE ${at ? "(at > ? OR (at = ? AND session > ?))" : "1=1"} ORDER BY at, session LIMIT ?`,
                               ...(at ? [at[1], at[1], at[2]] : []), cap + 1));
      const page = found.slice(0, cap).map((r) => ({ session: r.session, document: r.document, opener: r.opener, project: r.project ?? null,
                                                   at: r.at, cursor: cursorOf([FETCH_CURSOR_TAG, r.at, r.session]) }));
      /* past `cap` rows the page holds `cap` (at least one), so its last is there */
      return { ok: true, fetches: page, limit: cap, truncated: found.length > cap, next: found.length > cap ? page[page.length - 1]?.cursor ?? null : null };
    } catch { return { ok: true, fetches: [], limit: cap, truncated: false, next: null }; }
  }

  /** R100 (T51 fix round 3; C9; Intake Doctrine section 8): that a member filed a held document in a project as a reference,
   *  once for each (capture digest, project), at the first instant, in the table `seen_in`. It makes no second home: the
   *  document keeps the one home `provenance` records (its R2), and `heldCaptures` (R77) lists it beside the project's own.
   *  `{recorded: false}`, writing nothing, for a digest that is not 64 lowercase hex, a `project` that is not a non-blank
   *  string of at most `SEEN_IN_PROJECT_MAX` characters, or a `by` that is not a member's stamp (absent, blank, naming no
   *  member, or a machine identity). It decides nothing about the project's existence or the viewer's sight of it. Never
   *  throws.
   *  @param {{captureSha?: unknown, project?: unknown, by?: unknown, at?: unknown} | null} [args] @returns {{recorded: boolean}} */
  recordSeenIn(args) {
    try {
      const { captureSha, project, by, at = null } = args ?? {};
      if (typeof captureSha !== "string" || !HEX64.test(captureSha)) return { recorded: false };
      if (typeof project !== "string" || !project.trim() || [...project].length > SEEN_IN_PROJECT_MAX) return { recorded: false };
      if (typeof by !== "string" || !memberIdOf(by).trim() || isMachineIdentity(by)) return { recorded: false };
      this.#tx(() => this.#sql.exec(`INSERT OR IGNORE INTO seen_in (capture_sha, project, by, at) VALUES (?, ?, ?, ?)`,
                                    captureSha, project, memberIdOf(by), typeof at === "string" && ISO_INSTANT.test(at) ? at : stampSecond(this.#instant())));
      return { recorded: true };
    } catch { return { recorded: false }; }
  }

  /** R101 (T51 fix round 3; C9; K4370; amends R100): a member files a held document in a project, `op=captureseenin`, calling
   *  `recordSeenIn` (R100) for the member. Refused in order, each writing nothing: a `by` that is not a signed-in member's stamp
   *  (`MEMBER_SESSION_REQUIRED`, 403, as R86's fence); a `captureSha` that is not 64 lowercase hex or a `project` that is blank or
   *  over `SEEN_IN_PROJECT_MAX` characters (the required-argument refusal naming it); a digest no capture the viewer may see holds
   *  as a document's capture, which is also the document whose home the member cannot see (`CAPTURE_NOT_HELD`, 404, C-118.11, one
   *  answer for both, naming no holder); a project the member has not joined (membership's `PROJECT_ACT_NOT_A_PARTICIPANT`,
   *  C-56.1, through `projectAuthority`, 403, which an unknown project meets as well). Answers `{ok: true, recorded, home}`: `home`
   *  the project the document is held under (`bundles.project`, as `heldCaptures`' `also_here` names it, null when it has none);
   *  `recorded` false for a repeat, a reference the first press kept at its first instant and member, and for the document's own
   *  home, which lists it already. The instant is this instance's clock, never the request's. The `contribute` capability is the
   *  door's (`op-declarations`), as for every corpus write (membership's `isProjectEditor`).
   *  @param {{captureSha?: unknown, project?: unknown, by?: unknown, viewer?: Viewer}} [args] */
  fileSeenIn({ captureSha, project, by, viewer = undefined } = {}) {
    if (typeof by !== "string" || !memberIdOf(by).trim() || isMachineIdentity(by))
      return { ok: false, reason: "MEMBER_SESSION_REQUIRED", status: 403,
               detail: localize("capture.index.seenin_member_act", "filing a document where it is seen is a signed-in member's act, whose stamp names them; nothing was written") };
    if (typeof captureSha !== "string" || !HEX64.test(captureSha))
      return Capture.#missingArgument("captureseenin", "captureSha", "64 lowercase hex characters", captureSha);
    if (typeof project !== "string" || !project.trim() || [...project].length > SEEN_IN_PROJECT_MAX)
      return Capture.#missingArgument("captureseenin", "project", `a string of at most ${SEEN_IN_PROJECT_MAX} characters`, project);
    try {
      const sight = this.#sightOf(viewer);
      const home = /** @type {{project: string | null} | null | undefined} */ (this.#one(`SELECT b.project AS project FROM register r JOIN bundles b ON b.bundle_id = r.bundle_id
                               WHERE r.capture_sha = ? AND (${sight.sql}) ORDER BY julianday(r.registered), r.registered, r.bundle_id LIMIT 1`,
                             captureSha, ...sight.args));
      /* DEC-49 REGION is-capture-held */
      if (!home) {
        const row = CAPTURE_CHECKS.CAPTURE_NOT_HELD;
        return { ok: false, reason: "CAPTURE_NOT_HELD", code: "CAPTURE_NOT_HELD", check: row.check, translation: row.translation, status: 404,
                 detail: localize("capture.index.seenin_not_held", "the record holds no such document that you may see; nothing was written") };
      }
      /* END DEC-49 REGION is-capture-held */
      const denied = this.#membership().projectAuthority(project, `member:${memberIdOf(by)}`, "joined", "captureseenin");
      if (denied) return { ...denied, status: 403 };
      const homeProject = home.project || null;
      const listed = homeProject === project || !!this.#one(`SELECT 1 AS x FROM seen_in WHERE capture_sha = ? AND project = ?`, captureSha, project);
      if (listed) return { ok: true, recorded: false, home: homeProject };
      const done = this.recordSeenIn({ captureSha, project, by, at: stampSecond(this.#instant()) });
      if (done.recorded !== true)
        return { ok: false, reason: "SEEN_IN_NOT_RECORDED", status: 502,
                 detail: localize("capture.index.seenin_not_recorded", "the record could not be written, so nothing was filed") };
      return { ok: true, recorded: true, home: homeProject };
    } catch {
      return { ok: false, reason: "SEEN_IN_NOT_RECORDED", status: 502,
               detail: localize("capture.index.seenin_not_recorded", "the record could not be written, so nothing was filed") };
    }
  }

  /** R69 (DEC-81 item 3(c)): a capture's actor appends a signed account of when and how they captured it. Refused
   *  `NOT_THE_CAPTURING_ACTOR` (C-118.5) for anyone this module did not record as capturing it (and for a capture it
   *  recorded no actor for), `ACCOUNT_NO_TEXT` (C-118.6), and `SIG_<reason>` unless `signature` verifies
   *  (`signatures.verifySshsig`, `NS_RATIFY`) over `signatures.captureAccountStatement(captureSha, text)` (its R41) against one of `by`'s
   *  attesting keys (`credentials.attestingKeys`, its R11). Append-only.
   *  @param {{captureSha?: unknown, text?: unknown, signature?: unknown, by?: unknown, at?: unknown}} [args] */
  async recordCaptureAccount({ captureSha, text, signature, by, at = null } = {}) {
    /* R98 (T51; K4206): an absent captureSha names itself; C-118.5 is for a capture no member recorded as theirs */
    if (captureSha == null || (typeof captureSha === "string" && !captureSha.trim()))
      return Capture.#missingArgument("captureaccount", "captureSha", "<64 lowercase hex>", captureSha);
    const sha = typeof captureSha === "string" ? captureSha.toLowerCase() : "";
    const who = memberIdOf(by);
    const actors = HEX64.test(sha) ? this.#rows(`SELECT actor FROM capture_actors WHERE capture_sha = ?`, sha).map((r) => memberIdOf(r.actor)) : [];
    /* DEC-49 REGION is-capturing-actor */
    if (!who || !actors.includes(who)) {
      const row = CAPTURE_CHECKS.NOT_THE_CAPTURING_ACTOR;
      return { ok: false, reason: "NOT_THE_CAPTURING_ACTOR", code: "NOT_THE_CAPTURING_ACTOR", check: row.check,
               translation: row.translation, captureSha: sha || null, status: 403 };
    }
    /* END DEC-49 REGION is-capturing-actor */
    /* DEC-49 REGION is-account-worded */
    if (typeof text !== "string" || !text.trim()) {
      const row = CAPTURE_CHECKS.ACCOUNT_NO_TEXT;
      return { ok: false, reason: "ACCOUNT_NO_TEXT", code: "ACCOUNT_NO_TEXT", check: row.check, translation: row.translation,
               captureSha: sha, status: 400 };
    }
    /* END DEC-49 REGION is-account-worded */
    /** @type {string[]} */
    let keys = [];
    try { keys = (this.#credentials().attestingKeys() || []).filter((k) => memberIdOf(k.member_id) === who).map((k) => k.key_b64); }
    catch { keys = []; }
    const v = await verifySshsig(typeof signature === "string" ? signature : "", captureAccountStatement(sha, text), NS_RATIFY, keys);
    if (!v.ok) {
      const { ok: _ok, reason, ...rest } = v;
      return { ok: false, reason: `SIG_${reason}`, ...rest, captureSha: sha, status: 400,
               detail: localize("capture.index.signature_not_verified", "the signature does not verify over this account's statement against a key of yours that attests, so nothing was written") };
    }
    const when = typeof at === "string" && ISO_INSTANT.test(at) ? at : stampSecond(this.#instant());
    const seq = this.#tx(() => {
      /* an aggregate answers one row always */
      const n = Number(this.#one(`SELECT COALESCE(MAX(seq), 0) AS n FROM capture_accounts WHERE capture_sha = ?`, sha)?.n) + 1;
      this.#sql.exec(`INSERT INTO capture_accounts (capture_sha, seq, by, text, signature, key_b64, at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                     sha, n, by, text, signature, v.keyB64, when);
      return n;
    });
    return { ok: true, captureSha: sha, seq, by, at: when, key_b64: v.keyB64 };
  }

  /** R69: every account appended for a capture, in order, with the members recorded as capturing it. Never throws.
   *  N388 (REC-30): an account is its member's own words, which can name a project, so through the op it answers by
   *  the caller's `viewer` (membership R43, through the register's bundle, D-701's gate): a capture filed in a bundle
   *  the viewer may not see answers as one with nothing recorded, so an unseen capture and an unknown one read alike.
   *  No viewer (an in-process caller: `case-disclosures` R3's pre-flight) reads whole; the route never passes none.
   *  @param {unknown} captureSha @param {{viewer?: Viewer}} [options]
   *  @returns {{captureSha: string | null, actors: SqlRow[], accounts: SqlRow[]}} */
  captureAccountsOf(captureSha, { viewer = undefined } = {}) {
    try {
      const sha = typeof captureSha === "string" ? captureSha.toLowerCase() : "";
      if (!HEX64.test(sha)) return { captureSha: sha || null, actors: [], accounts: [] };
      if (!this.#captureSeen(sha, viewer)) return { captureSha: sha, actors: [], accounts: [] };
      return { captureSha: sha,
               actors: this.#rows(`SELECT actor, at FROM capture_actors WHERE capture_sha = ? ORDER BY at, actor`, sha),
               accounts: this.#rows(`SELECT seq, by, text, signature, key_b64, at FROM capture_accounts WHERE capture_sha = ? ORDER BY seq`, sha) };
    } catch { return { captureSha: null, actors: [], accounts: [] }; }
  }

  /** R68 (DEC-81 item 3(a)): a late co-attestation. N388: any caller the control plane admits may ask, a machine
   *  included, as for `attest`: the timestamp authority and the archive vouch, never the caller (Intake Doctrine §3),
   *  a late attestation proves existence only by its own instant, and `by` records who asked. It asks attestation's
   *  `attest` (its R2, R3) for a fresh timestamp over the digest and, with a public `locator`, a fresh co-archive, both
   *  through the host governor, then fetches the co-archive's raw replay through the governor too and compares its
   *  digest (`matches` true, false or undetermined). Each attempt's outcome is appended, dated, `late: true`, with the
   *  sentence "proves the bytes existed by <at>, not at capture". Refused `BAD_SHA`, and R63's absence when no bytes
   *  are held (a capture held in parts counts when provenance holds its receipt, provenance R5).
   *  @param {{captureSha?: unknown, locator?: unknown, by?: unknown}} [args] */
  async reattest({ captureSha, locator = null, by = null } = {}) {
    const sha = typeof captureSha === "string" ? captureSha.toLowerCase() : "";
    if (!HEX64.test(sha)) return { ok: false, reason: "BAD_SHA", status: 400, detail: localize("capture.index.reattest_needs_sha", "reattest takes the sha256 of a capture the record holds") };
    const ev = this.core && typeof this.core.evidenceStore === "function" ? this.core.evidenceStore() : null;
    const p = this.provenance;
    /** @param {unknown} s the digest asked */
    const holds = async (s) => (p && typeof p.registerHolds === "function" ? p.registerHolds({ sha: s }) : null);
    let held = false;
    if (ev) {
      try { held = !!(await ev.head(sha)); } catch { held = false; }
      if (!held) { try { held = (await holds(sha))?.acquired === true; } catch { held = false; } }
    }
    /* `held` is true only with an evidence store */
    if (!held || !ev) { const a = evidenceAbsent(sha, "bio", { status: 404 }); return a.body; }
    const archive = typeof locator === "string" && isPublicHttpsLocator(locator);
    let out;
    try {
      out = await attest({ sha256: sha, archive, locator: archive ? locator : null },
        { head: (/** @type {unknown} */ s) => ev.head(s),
          put: (/** @type {unknown} */ s, /** @type {ArrayBuffer | Uint8Array | string | ReadableStream<Uint8Array>} */ b) => ev.put(s, b),
          fetch: governedCall(this, "reattest"), holds });
    } catch (e) {
      out = { ok: false, attempts: [], reason: "ATTEST_FAILED", note: String(isFields(e) && e.message || e).slice(0, 200) };
    }
    /* the answer's own fields, read as a plain read reads them (a field the answer lacks reads undefined) */
    /** @type {Fields} */
    const seen = out ?? {};
    const attempts = Array.isArray(seen.attempts) ? seen.attempts.filter((/** @type {unknown} */ a) => a && typeof a === "object") : [];
    if (!attempts.length && out && out.ok === false && out.reason !== "NO_ATTESTATION" && out.reason !== "ATTEST_FAILED")
      return { ...out, status: 409 };
    const outcomes = await this.#lateOutcomes(sha, attempts.length ? attempts
      : [{ service: "attest", ok: false, note: String((seen.note || seen.reason) || say("acquisition.string.attempt_reported")) }]);
    this.#appendLate(sha, outcomes, by);
    return { ok: true, captureSha: sha, late_attestations: outcomes, attested: out && out.ok === true,
             ...(seen.attestation ? { attestation: seen.attestation } : {}),
             note: say("capture.note.attempt_recorded_late") };
  }

  /* R68: the late outcomes of attestation attempts, each as `reattest` appends it: `kind` (the timestamp or the co-archive), the
     service, whether it answered, its instant, `late: true` and the sentence of what it proves, a timestamp's token digest and
     size, a co-archive's locator and whether its replay hashes to the capture. */
  /** R68: whether a co-archive's replay hashes to the capture (`#replayMatches`).
   *  @typedef {{matches: boolean | "undetermined", replay?: string, replay_sha256?: string, match_basis: string}} ReplayMatch */
  /** R68: one late outcome, as appended and as answered.
   *  @typedef {Object} LateOutcome
   *  @property {"co_archive" | "timestamp"} kind
   *  @property {string} service
   *  @property {boolean} ok
   *  @property {string} at
   *  @property {true} late
   *  @property {string} proves
   *  @property {unknown} [token_sha256] a timestamp's token digest, as the attempt names it
   *  @property {unknown} [token_bytes]
   *  @property {unknown} [archived_locator] a co-archive's locator, as the attempt names it
   *  @property {string} [note]
   *  @property {boolean | "undetermined"} [matches] a co-archive's, from `ReplayMatch`
   *  @property {string} [replay]
   *  @property {string} [replay_sha256]
   *  @property {string} [match_basis] */
  /** @param {string} sha @param {readonly Fields[]} attempts each attempt as attestation answered it @returns {Promise<LateOutcome[]>} */
  async #lateOutcomes(sha, attempts) {
    const now = stampSecond(this.#instant());
    /** @type {LateOutcome[]} */
    const outcomes = [];
    for (const a of attempts) {
      const at = typeof a.attempted === "string" && ISO_INSTANT.test(a.attempted) ? a.attempted : typeof a.at === "string" && ISO_INSTANT.test(a.at) ? a.at : now;
      const coArchive = a.service === ARCHIVE_SERVICE || a.kind === "co-archive" || a.kind === "co_archive";
      /** @type {LateOutcome} */
      const o = { kind: coArchive ? "co_archive" : "timestamp", service: String(a.service || "attest"), ok: a.ok === true, at,
                  late: true, proves: lateSentence(at),
                  ...(a.kind === "rfc3161" ? { token_sha256: a.token_sha256 ?? null, token_bytes: a.token_bytes ?? null } : {}),
                  ...(a.archived_locator ? { archived_locator: a.archived_locator } : {}),
                  ...(a.note ? { note: String(a.note).slice(0, 200) } : {}) };
      if (coArchive) Object.assign(o, await this.#replayMatches(sha, o.ok ? a.archived_locator : null));
      outcomes.push(o);
    }
    return outcomes;
  }

  /* R68: append outcomes to `late_attestations`, in order after what is there, one transaction. */
  /** @param {string} sha @param {readonly LateOutcome[]} outcomes @param {unknown} by who asked @returns {void} */
  #appendLate(sha, outcomes, by) {
    this.#tx(() => {
      /* an aggregate answers one row always */
      let seq = Number(this.#one(`SELECT COALESCE(MAX(seq), 0) AS n FROM late_attestations WHERE capture_sha = ?`, sha)?.n);
      for (const o of outcomes)
        this.#sql.exec(`INSERT INTO late_attestations (capture_sha, seq, kind, service, ok, at, by, outcome) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                       sha, ++seq, o.kind, o.service, o.ok ? 1 : 0, o.at, by ?? null, JSON.stringify(o));
    });
  }

  /** R68 (T51; C12; `acquisition` R20): the attempts of an attestation that ended after its capture was answered (the timestamp
   *  and the co-archive `acquire` asked once the document was kept and did not wait for), recorded against the capture when they
   *  end, as late attestations, in the order appended; `by` the member whose capture it was. Answers `{ok: true, recorded}`;
   *  a digest that is not 64 hex, no attempts, or attempts that are not objects record nothing (`recorded: 0`). Never throws:
   *  an unrecorded late attempt leaves the capture as it was answered.
   *  @param {{captureSha?: unknown, attempts?: unknown, by?: unknown}} [args]
   *  @returns {Promise<{ok: true, recorded: number} | {ok: false, recorded: 0}>} */
  async recordLateAttestations({ captureSha, attempts, by = null } = {}) {
    try {
      const sha = typeof captureSha === "string" ? captureSha.toLowerCase() : "";
      /** @param {unknown} a @returns {a is Fields} an attempt: an object, not a list */
      const isAttempt = (a) => isFields(a) && typeof a === "object" && !isList(a);
      const list = isList(attempts) ? attempts.filter(isAttempt) : [];
      if (!HEX64.test(sha) || !list.length) return { ok: true, recorded: 0 };
      const outcomes = await this.#lateOutcomes(sha, list);
      this.#appendLate(sha, outcomes, by);
      return { ok: true, recorded: outcomes.length };
    } catch { return { ok: false, recorded: 0 }; }
  }

  /* R68: whether the co-archive's raw replay hashes to the capture digest. Undetermined, with the reason, when there
     is no archived locator, the replay cannot be fetched (the governor holding its host included), or it is too large. */
  /** @param {string} sha @param {unknown} archived the co-archive's locator @returns {Promise<ReplayMatch>} */
  async #replayMatches(sha, archived) {
    const replay = rawReplayOf(archived);
    if (!replay) return { matches: "undetermined", match_basis: say(archived ? "capture.match_basis.archived_locator_replay" : "capture.match_basis.co_archive_gave") };
    try {
      const g = await governedFetch(this, replay, "reattest");
      if ("refusedByGovernor" in g) return { matches: "undetermined", replay, match_basis: say("capture.match_basis.governor_holding_requests", { g: g.reason }) };
      const res = g.res;
      if (!res.ok || !res.body) return { matches: "undetermined", replay, match_basis: say("capture.match_basis.replay_answered", { status: res.status }) };
      const h = createSha256(), reader = res.body.getReader();
      let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > REPLAY_MAX) { try { await reader.cancel(); } catch { /* gone */ } return { matches: "undetermined", replay, match_basis: say("capture.match_basis.replay_larger_group") }; }
        h.update(value);
      }
      const got = h.hex();
      return { matches: got === sha, replay, replay_sha256: got,
               match_basis: say(got === sha ? "capture.match_basis.co_archive_replay" : "capture.match_basis.co_archive_replay_holds") };
    } catch (e) {
      return { matches: "undetermined", replay, match_basis: say("capture.match_basis.replay_fetched", { e: String(isFields(e) && e.message || e).slice(0, 120) }) };
    }
  }

  /** R68: the late attestations recorded for a capture, in the order appended. Never throws. N388: it takes no viewer:
   *  every field is the attempt's own (service, instant, token digest, archived locator, replay match) and who asked,
   *  and it names no bundle, so REC-30's rule leaves a row about a capture standing for every reader.
   *  @param {unknown} captureSha
   *  @returns {{captureSha: string | null, late_attestations: Array<{seq: number, by: string | null} & LateOutcome>}} */
  lateAttestationsOf(captureSha) {
    try {
      const sha = typeof captureSha === "string" ? captureSha.toLowerCase() : "";
      if (!HEX64.test(sha)) return { captureSha: sha || null, late_attestations: [] };
      /* each row's `outcome` is the JSON `#appendLate` wrote of a `LateOutcome` */
      const rows = /** @type {Array<{seq: number, by: string | null, outcome: string}>} */ (
        this.#rows(`SELECT seq, by, outcome FROM late_attestations WHERE capture_sha = ? ORDER BY seq`, sha));
      return { captureSha: sha, late_attestations: rows
        .map((r) => ({ seq: r.seq, by: r.by, .../** @type {LateOutcome} */ (JSON.parse(r.outcome)) })) };
    } catch { return { captureSha: null, late_attestations: [] }; }
  }

  /* R76, R95: whether the record holds a capture: its bytes in the evidence store, or provenance's register or receipt
     naming it (provenance R5). */
  /** @param {string} sha @returns {Promise<boolean>} */
  async #holds(sha) {
    const ev = this.core && typeof this.core.evidenceStore === "function" ? this.core.evidenceStore() : null;
    let held = false;
    if (ev) { try { held = !!(await ev.head(sha)); } catch { held = false; } }
    if (!held && this.provenance && typeof this.provenance.registerHolds === "function") {
      try { const h = await this.provenance.registerHolds({ sha }); held = h?.registered === true || h?.acquired === true; }
      catch { held = false; }
    }
    return held;
  }

  /** R76 (DEC-95 (1)): the grade note of a capture this record holds (its bytes in the evidence store, or provenance's
   *  register or receipt naming it, provenance R5), so a capture completed with no member present carries it
   *  afterwards: `acquisition`'s `ACQUIRE_GRADE_NOTE`, the words `op=acquire`'s answer carries. By the viewer, as
   *  `captureAccountsOf`: a capture the viewer may not see, or one not held, answers `note: null`. Writes nothing and
   *  never throws.
   *  @param {{captureSha?: unknown, viewer?: Viewer}} [args] @returns {Promise<{captureSha: string | null, note: string | null}>} */
  async gradeNoteOf({ captureSha, viewer = undefined } = {}) {
    const sha = typeof captureSha === "string" ? captureSha.toLowerCase() : "";
    const none = { captureSha: sha || null, note: null };
    try {
      if (!HEX64.test(sha) || !this.#captureSeen(sha, viewer)) return none;
      if (!(await this.#holds(sha))) return none;
      /* K2455: a capture whose every receipt is a received route was not fetched, which the acquire note says it was;
         it answers null. Its receipts are read through provenance R60; a capture with none, or a read that fails,
         answers the note as before. */
      let rows = [];
      try { rows = this.provenance?.receiptsOfCapture?.({ captureSha: sha })?.rows ?? []; } catch { rows = []; }
      if (Array.isArray(rows) && rows.length && rows.every((r) => RECEIVED_VIAS.includes(r && r.via))) return none;
      return { captureSha: sha, note: ACQUIRE_GRADE_NOTE };
    } catch { return none; }
  }

  /** R95 (T50; N1124; `provenance` R24–R27): the grade of one capture, read on its own, `{ok: true, captureSha, grade}`:
   *  `grade` is `provenance.captureGrade(captureSha)`'s answer whole (as R77's `capture.grade`), so a page that holds a
   *  document's capture digest asks one read, not the project's list of held captures. By the viewer, as R76: a capture
   *  the viewer may not see, one never held, and one provenance does not answer (it throws, or answers no object) all
   *  answer `grade: null` alike. A `captureSha` that is not 64 lowercase hex is the required-argument refusal naming it.
   *  Writes nothing and never throws.
   *  @param {{captureSha?: unknown, viewer?: Viewer}} [args]
   *  @returns {Promise<ArgumentRefusal | {ok: true, captureSha: string, grade: object | null}>} `grade` provenance's answer whole (waits on provenance: its grade's kind) */
  async captureGradeOf({ captureSha, viewer = undefined } = {}) {
    if (typeof captureSha !== "string" || !HEX64.test(captureSha))
      return Capture.#missingArgument("capturegrade", "captureSha", "64 lowercase hex characters", captureSha);
    /** @type {{ok: true, captureSha: string, grade: null}} */
    const none = { ok: true, captureSha, grade: null };
    try {
      if (!this.#captureSeen(captureSha, viewer) || !(await this.#holds(captureSha))) return none;
      const g = typeof this.provenance?.captureGrade === "function" ? this.provenance.captureGrade(captureSha) : null;
      return { ok: true, captureSha, grade: g && typeof g === "object" && typeof g.then !== "function" ? g : null };
    } catch { return none; }
  }

  /* ==================================================================== *
   * Already in the record, and whether the source has since changed (R96; A64, K3807, DEC-330)
   * ==================================================================== */

  /* R96: the required-argument refusal of this read, for an argument given in a shape the read cannot use. */
  /** @param {string} argument @param {string} shape @param {unknown} given @returns {ArgumentRefusal} */
  static #readArgument(argument, shape, given) {
    return { ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op: "heldat", argument, shape, status: 400,
             error: localize("capture.index.argument_must_be_shape_stringify_2", "{argument} must be {shape}; {stringify} is not", { argument: String(argument), shape: String(shape), stringify: String(JSON.stringify(String(given)).slice(0, 80)) }),
             detail: `op=heldat needs '${argument}' in the shape ${shape}, and this request carried none the operation could use. Nothing was read.` };
  }

  /* R96: the register document of a capture in its home bundle (`data/provenance.json`, the one the capture's digest names), or
     null when the record holds none. */
  /** @param {string} bundleId @param {string} sha @returns {Fields | null} the document, each field as it was written */
  #registerDocOf(bundleId, sha) {
    try {
      const f = this.#one(`SELECT content FROM files WHERE bundle_id = ? AND path = 'data/provenance.json'`, bundleId);
      /* what is not an object names no documents (and a `null` would have thrown here, which answered null too) */
      const parsed = f && typeof f.content === "string" ? JSON.parse(f.content) : null;
      const docs = isFields(parsed) ? parsed.documents : null;
      const d = isList(docs) ? docs.find((x) => isFields(x) && typeof x === "object" && isFields(x.capture) && x.capture.sha256 === sha) : null;
      return isFields(d) && typeof d === "object" ? d : null;
    } catch { return null; }
  }

  /* R96: how a document was captured, from its register document: `rendered`, `plain`, or null when the record cannot say. */
  /** @param {Fields | null} d @returns {"rendered" | "plain" | null} */
  #captureKindOf(d) {
    if (!d) return null;
    return (isFields(d.capture) && d.capture.method === RENDERED_METHOD) || (isFields(d.pair) && d.pair.primary === "rendered") ? "rendered" : "plain";
  }

  /* R96 (T51; C26): what the copy recorded of its substance, `{digests, handler, handler_version}` from its register document's
     profile (`acquisition` R17), each null where the record names none. */
  /** @param {Fields | null} d @returns {{digests: object | null, handler: string | null, handler_version: unknown}} */
  #baselineOf(d) {
    /** @type {Fields} */
    const p = d && typeof d.profile === "object" && isFields(d.profile) ? d.profile : {};
    return { digests: p.digests && typeof p.digests === "object" ? p.digests : null,
             handler: typeof p.handler === "string" ? p.handler : null,
             handler_version: p.handler_version ?? null };
  }

  /** R96 (T51; A64, K3807; DEC-330; `provenance` R17, R18; `acquisition` R11, R22): whether the record already holds an
   *  address or a digest, and whether the source has since changed. Exactly one of `address` (a public locator) and
   *  `sha256`, else the required-argument refusal, nothing read. `{ok: true, held, copy, versions, truncated, changed}`:
   *  `held` as the viewer may see a capture (its receipts and a register row whose home the viewer may see), an unseen
   *  capture reading as an unknown one; `copy` the compared copy (the newest visible capture at the address by last
   *  retrieval; for a digest, that capture); `versions` the distinct captures the viewer sees at that address (at most
   *  200 counted); `changed` `{state, basis, as_of, looked_at?, served_sha256?, earlier_differs}` relative to `copy` alone.
   *  Without `check` it is `undetermined`, decided from the record and never by a fetch. With `check: true`, from a member
   *  session only, one governed request for the copy's address, conditional on the validators of the copy's own fetch,
   *  decides `unchanged` (a 304, or bytes hashing to the copy's digest) or `changed`; nothing is filed, and the one write is
   *  R8's outcome. A refusal, a failure, a governed refusal, or a copy that is no plain fetch reads `undetermined`. Never
   *  throws: a store that cannot be read answers `held: null`. */
  /** R96: `heldAt`'s body (`op=heldat`), each member as the caller gave it, judged by `heldAt`.
   *  @typedef {Object} HeldAtArgs
   *  @property {unknown} [address] a public https address
   *  @property {unknown} [sha256] 64 lowercase hex characters
   *  @property {unknown} [check] `true` looks at the source
   *  @property {Viewer} [viewer]
   *  @property {unknown} [member] the looking member's stamp */
  /** R96: the compared copy.
   *  @typedef {Object} HeldAtCopy
   *  @property {string} sha256
   *  @property {string} document its home document
   *  @property {string | null} project
   *  @property {string | null} title
   *  @property {string | null} retrieved the whole-second instant of its first receipt
   *  @property {string | null} actor
   *  @property {object | null} grade `provenance.captureGrade`'s answer whole (waits on provenance: its grade's kind)
   *  @property {string | null} address */
  /** R96: `changed`, relative to the compared copy alone.
   *  @typedef {Object} HeldAtChange
   *  @property {"undetermined" | "unchanged" | "changed"} state
   *  @property {string} basis
   *  @property {string | null} as_of
   *  @property {string} [looked_at]
   *  @property {string} [served_sha256]
   *  @property {true} [large]
   *  @property {boolean} earlier_differs */
  /** @typedef {{ok: true, held: true, copy: HeldAtCopy, versions: number, truncated: boolean, changed: HeldAtChange}} HeldAtHeld */
  /** R96: `heldAt`'s answer: held (`HeldAtHeld`), not held as the viewer may see it, a record that cannot be read
   *  (`held: null`), or a refusal.
   *  @typedef {HeldAtHeld
   *           | {ok: true, held: false, copy: null, versions: 0, truncated: false, changed: HeldAtChange}
   *           | {ok: true, held: null, copy: null, versions: null, truncated: false, changed: HeldAtChange}
   *           | {ok: false, reason: "MEMBER_SESSION_REQUIRED", status: 403, detail: string}
   *           | ArgumentRefusal} HeldAtAnswer */
  /** R96: the receipt `#heldAtRead` answers beside the copy: the newest receipt's columns, or none (`via: null`).
   *  @typedef {Object} HeldAtReceipt
   *  @property {string} [address_norm]
   *  @property {string} [address]
   *  @property {string | null} via
   *  @property {string | null} [retrieval_locator]
   *  @property {string} [last_retrieved]
   *  @property {boolean} plain_address */
  /** @typedef {{address_norm: string, address: string, via: string, retrieval_locator: string | null, last_retrieved: string}} HeldAtReceiptRow */
  /** @typedef {{sha: string, last: number | null}} SeenAtRow */
  /** R96: what `#heldAtRead` finds. @typedef {Object} HeldAtFound
   *  @property {HeldAtCopy & {as_of?: string | null}} copy
   *  @property {HeldAtReceipt} receipt
   *  @property {"rendered" | "plain" | null} kind how it was captured, null when the record cannot say
   *  @property {{digests: unknown, handler: unknown, handler_version: unknown}} baseline what the copy recorded of its substance
   *  @property {number} versions
   *  @property {boolean} truncated
   *  @property {boolean} differs */
  /** @param {HeldAtArgs} [args] @returns {Promise<HeldAtAnswer>} */
  async heldAt({ address = null, sha256 = null, check = false, viewer = undefined, member = null } = {}) {
    /** @param {unknown} x @returns {boolean} */
    const given = (x) => x != null && x !== "";
    if (given(address) === given(sha256))
      return Capture.#readArgument(given(address) ? "sha256" : "address",
        "exactly one of `address` (a public https address) and `sha256` (64 lowercase hex characters)", given(address) ? sha256 : address);
    if (given(address) && (typeof address !== "string" || !isPublicHttpsLocator(address)))
      return Capture.#readArgument("address", "a public https address", address);
    if (given(sha256) && (typeof sha256 !== "string" || !HEX64.test(sha256)))
      return Capture.#readArgument("sha256", "64 lowercase hex characters", sha256);
    const looking = check === true;
    if (looking && (typeof member !== "string" || !memberIdOf(member).trim() || isMachineIdentity(member)))
      return { ok: false, reason: "MEMBER_SESSION_REQUIRED", status: 403,
               detail: localize("capture.index.heldat_member_act", "looking at the source is a signed-in member's act, whose stamp names them; nothing was fetched") };
    /** @param {string} basis @param {string | null} [asOf] @param {boolean} [differs] @returns {HeldAtChange} */
    const undetermined = (basis, asOf = null, differs = false) =>
      ({ state: "undetermined", basis, as_of: asOf, earlier_differs: differs });
    /** @type {HeldAtFound | null} */
    let found;
    try { found = this.#heldAtRead({ address: typeof address === "string" ? address : null, sha256: typeof sha256 === "string" ? sha256 : null, viewer }); }
    catch {
      return { ok: true, held: null, copy: null, versions: null, truncated: false,
               changed: undetermined(localize("capture.index.heldat_record_unreadable", "the record could not be read, so whether it holds this, and whether the source has changed, is not known")) };
    }
    if (!found)
      return { ok: true, held: false, copy: null, versions: 0, truncated: false,
               changed: undetermined(localize("capture.index.heldat_no_copy_seen", "the record holds no copy of this that you may see, so there is nothing to compare")) };
    const { copy, receipt, kind, baseline, versions, truncated, differs } = found;
    /* `#heldAtRead` always sets `as_of` (a string or null) */
    const asOf = copy.as_of ?? null;
    delete copy.as_of;
    /** @type {{held: true, copy: HeldAtCopy, versions: number, truncated: boolean}} */
    const base = { held: true, copy, versions, truncated };
    if (!looking)
      return { ok: true, ...base, changed: undetermined(
        localize("capture.index.the_record_holds_this_copy", "the record holds this copy as retrieved at {asOf} and has no later look at the source; a copy's age is not a look, so whether the site has changed since is not known from the record alone", { asOf: String(asOf) }), asOf, differs) };
    /** @param {string} basis @returns {HeldAtHeld} */
    const no = (basis) => ({ ok: true, ...base, changed: undetermined(basis, asOf, differs) });
    if (!receipt.address) return no(localize("capture.index.heldat_no_address", "this copy has no address to look at"));
    if (receipt.via !== "direct" || kind === null || kind === "rendered" || !receipt.plain_address)
      return no(receipt.via !== "direct" ? localize("capture.index.heldat_not_plain_fetch", "this copy did not come from a plain fetch of the address (it was uploaded, handed over or read from an archive), so a plain look at the site cannot be compared with it")
              : kind === "rendered" ? localize("capture.index.heldat_rendered", "this copy is a rendered capture, which a plain look at the site cannot be compared with")
              : kind === null ? localize("capture.index.heldat_capture_unknown", "the record cannot say how this copy was captured, so a plain look at the site is not compared with it")
              : localize("capture.index.heldat_export", "this copy was not fetched from its own address (an export of it was), so a plain look at the site cannot be compared with it"));
    if (!isPublicHttpsLocator(receipt.address))
      return no(localize("capture.index.heldat_no_public_address", "this copy has no public address to look at"));
    /* One governed request, conditional on the validators of the copy's own filed fetch when it has them; nothing is filed. */
    const validators = this.validatorsOf({ addressNorm: receipt.address_norm, captureSha: copy.sha256 });
    const conditional = validators ? { ...(validators.etag ? { "if-none-match": validators.etag } : {}),
                                       ...(validators.lastModified ? { "if-modified-since": validators.lastModified } : {}) } : null;
    const looked = stampSecond(this.#instant());
    /** @param {SourceOutcome} kindOf @param {number | null} [status] @returns {Promise<void>} */
    const outcome = async (kindOf, status = null) => {
      try { await this.recordSourceOutcome({ addressNorm: receipt.address_norm, outcome: kindOf, status, at: looked }); } catch { /* an unrecorded outcome is no answer */ }
    };
    let g;
    try { g = await governedFetch(this, receipt.address, "heldat", null, { headers: conditional }); }
    catch { await outcome("fetch_failed"); return no(localize("capture.index.heldat_request_incomplete", "the request for the address did not complete, so the source was not looked at")); }
    if ("refusedByGovernor" in g) {
      await outcome("governed");
      return no(localize("capture.index.heldat_host_paced", "the host is being given time between requests, so the source was not looked at"));
    }
    const res = g.res;
    /** @returns {Promise<void>} */
    const drop = async () => { try { await res.body?.cancel?.(); } catch { /* gone */ } };
    /** @param {"undetermined" | "unchanged" | "changed"} state @param {{served_sha256?: string}} [extra] @param {string | null} [basis]
     *  @returns {HeldAtHeld} */
    const looks = (state, extra = {}, basis = null) => ({ ok: true, ...base, changed: { state, basis: basis ?? (state === "unchanged"
      ? localize("capture.index.heldat_same_document", "the site still gives the same document as this copy") : localize("capture.index.heldat_changed_document", "the site now gives a different document from this copy")),
      as_of: asOf, looked_at: looked, ...extra, earlier_differs: differs } });
    if (res.status === 304 && conditional) { await drop(); await outcome("success", 304); return looks("unchanged"); }
    if (!res.ok || !res.body) {
      await drop(); await outcome("source_refused", res.status);
      return no(localize("capture.index.the_site_answered_status_so", "the site answered {status}, so it did not give the document to compare", { status: String(res.status) }));
    }
    /* R105 (G2): a source that declares more than the bound is not read; neither is one that goes past it while being read */
    const declared = Number(res.headers.get("content-length"));
    /** @returns {Promise<HeldAtHeld>} */
    const tooLarge = async () => {
      await drop(); await outcome("success", res.status);
      return { ok: true, ...base, changed: { ...undetermined(localize("capture.index.heldat_over_check_bound", "the document at the address is larger than this look reads, so whether it has changed was not looked at"), asOf, differs),
                                             large: true, looked_at: looked } };
    };
    if (Number.isFinite(declared) && declared > HELD_AT_CHECK_MAX) return tooLarge();
    const h = createSha256(), reader = res.body.getReader();
    let total = 0;
    /* C26: the bytes are kept as they arrive, up to the bound a substance digest is taken within, to be judged by substance */
    /** @type {Uint8Array[]} */
    const kept = [];
    let keeping = true;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > HELD_AT_CHECK_MAX) { try { await reader.cancel(); } catch { /* gone */ } return tooLarge(); }
        h.update(value);
        if (keeping && total <= PROFILE_TEXT_MAX) kept.push(value); else { keeping = false; kept.length = 0; }
      }
    } catch { await outcome("fetch_failed"); return no(localize("capture.index.heldat_not_whole", "the document did not arrive whole, so the source was not looked at")); }
    await outcome("success", res.status);
    const served = h.hex();
    if (served === copy.sha256) return looks("unchanged");
    /* R96 (C26): the bytes differ, which a page that rebuilds itself on every visit does whether or not its substance changed. Change
       is judged on the determined (substance) digest: both sides must have earned one, over the same member of the package and
       under the same handler; with no determined digest on the copy, or on what the site serves, the answer is that it cannot be
       told, never `changed`. */
    /** @param {string} basis @returns {HeldAtHeld} */
    const cannot = (basis) => looks("undetermined", {}, basis);
    const bd = baseline && baseline.digests;
    if (!bd || !isFields(bd) || bd.determined !== true || typeof bd.evidentiary !== "string" || !bd.evidentiary)
      return cannot(localize("capture.index.heldat_baseline_no_digest", "the bytes the site gives differ from this copy's, but this copy recorded no determined digest of its substance, so whether the page itself has changed cannot be told"));
    if (!keeping) return cannot(localize("capture.index.heldat_served_too_large", "the bytes the site gives differ from this copy's, and are larger than this surface takes a digest of the substance within, so whether the page itself has changed cannot be told"));
    const whole = new Uint8Array(total);
    { let at = 0; for (const c of kept) { whole.set(c, at); at += c.length; } }
    /** @type {{[header: string]: string}} */
    const hdrs = {};
    for (const [hk, hv] of res.headers) hdrs[hk.toLowerCase()] = hv;
    const fresh = await servedSubstance({ bytes: whole, headers: hdrs, locator: receipt.address, contentType: res.headers.get("content-type") || null,
                                          view: profileView(this.core).view });
    const sameOver = (bd.over || null) === (fresh.digests.over || null);
    if (!sameOver || fresh.handler !== baseline.handler || String(fresh.handler_version) !== String(baseline.handler_version))
      return cannot(localize("capture.index.heldat_other_handler", "the bytes the site gives differ from this copy's and are read as another kind of page than this copy was, so whether the page itself has changed cannot be told"));
    if (fresh.digests.determined !== true)
      return cannot(localize("capture.index.heldat_served_no_digest", "the bytes the site gives differ from this copy's and earn no determined digest of their substance, so whether the page itself has changed cannot be told"));
    return fresh.digests.evidentiary === bd.evidentiary
      ? looks("unchanged", {}, localize("capture.index.heldat_same_substance", "the site gives different bytes from this copy, but their substance is the same: only what the page rebuilds on every visit differs"))
      : looks("changed", { served_sha256: served }, localize("capture.index.heldat_changed_substance", "the substance of what the site now gives differs from this copy's"));
  }

  /* R96: what the record holds for an address or a digest, as the viewer may see it: the compared copy with its newest
     receipt, how it was captured, the distinct visible captures at its address and whether another of them differs.
     Null when nothing the viewer may see is held. A read that cannot be made throws, and `heldAt` answers it `held: null`. */
  /** @param {{address: string | null, sha256: string | null, viewer: Viewer}} asked @returns {HeldAtFound | null} */
  #heldAtRead({ address, sha256, viewer }) {
    const sight = this.#sightOf(viewer);
    /** @param {string | null} norm @returns {SeenAtRow[]} */
    const seenAt = (norm) => /** @type {SeenAtRow[]} */ (this.#rows(
      `SELECT cl.capture_sha AS sha, MAX(julianday(cl.last_retrieved)) AS last FROM captured_locators cl
         JOIN register r ON r.capture_sha = cl.capture_sha JOIN bundles b ON b.bundle_id = r.bundle_id
        WHERE cl.address_norm = ? AND (${sight.sql}) GROUP BY cl.capture_sha
        ORDER BY last DESC, cl.capture_sha DESC LIMIT ?`, norm, ...sight.args, HELD_AT_VERSIONS_MAX + 1));
    const addressNorm = address ? normalizeAddress(address) : null;
    /** @type {string} */
    let sha;
    let atNorm = addressNorm;
    if (address) {
      const seen = seenAt(addressNorm);
      const top = seen[0];
      if (!top) return null;
      sha = top.sha;
    } else {
      const home = this.#one(`SELECT 1 AS x FROM register r JOIN bundles b ON b.bundle_id = r.bundle_id WHERE r.capture_sha = ? AND (${sight.sql})`,
                             sha256, ...sight.args);
      /* a null digest matches no register row, so it is not held */
      if (!home || sha256 === null) return null;
      sha = sha256;
    }
    const receipt = /** @type {HeldAtReceiptRow | null | undefined} */ (this.#one(
      `SELECT address_norm, address, via, retrieval_locator, last_retrieved FROM captured_locators
        WHERE capture_sha = ? ${address ? "AND address_norm = ?" : ""}
        ORDER BY julianday(last_retrieved) DESC, via, address_norm LIMIT 1`, sha, ...(address ? [addressNorm] : [])));
    const home = /** @type {{bundle_id: string, project: string | null, title: string | null} | null | undefined} */ (this.#one(
      `SELECT r.bundle_id, b.project, b.title FROM register r JOIN bundles b ON b.bundle_id = r.bundle_id WHERE r.capture_sha = ?`, sha));
    /* a capture the register no longer files is a read that cannot be made */
    if (!home) throw new TypeError("capture: the register files no document under this capture");
    const regDoc = this.#registerDocOf(home.bundle_id, sha);
    const first = /** @type {{at: string} | null | undefined} */ (this.#one(`SELECT first_retrieved AS at FROM captured_locators WHERE capture_sha = ?
                              ORDER BY julianday(first_retrieved), first_retrieved LIMIT 1`, sha))?.at;
    const actor = /** @type {{actor: string} | null | undefined} */ (this.#one(`SELECT actor FROM capture_actors WHERE capture_sha = ? ORDER BY at, actor LIMIT 1`, sha))?.actor;
    /** @type {object | null} */
    let grade = null;
    try {
      const g = typeof this.provenance?.captureGrade === "function" ? this.provenance.captureGrade(sha) : null;
      grade = g && typeof g === "object" && typeof g.then !== "function" ? g : null;
    } catch { grade = null; }
    if (!address && receipt) atNorm = receipt.address_norm;
    /* The address's visible captures: for a digest, those at its own address when that is public, else only itself. */
    /** @type {number} */
    let versions;
    let truncated = false, differs = false;
    if (atNorm && (address || (receipt && isPublicHttpsLocator(receipt.address)))) {
      const seen = seenAt(atNorm);
      truncated = seen.length > HELD_AT_VERSIONS_MAX;
      versions = Math.min(seen.length, HELD_AT_VERSIONS_MAX);
      differs = seen.some((x) => x.sha !== sha);
    } else versions = 1;
    /** @param {unknown} x @returns {string | null} */
    const at = (x) => { const t = typeof x === "string" ? Date.parse(x) : NaN; return Number.isFinite(t) ? stampSecond(t) : null; };
    let plain = false;
    if (receipt) {
      try { plain = !receipt.retrieval_locator || normalizeAddress(receipt.retrieval_locator) === receipt.address_norm; } catch { plain = false; }
    }
    return {
      copy: { sha256: sha, document: home.bundle_id, project: home.project || null, title: typeof home.title === "string" && home.title.trim() ? home.title : null, retrieved: at(first),
              actor: typeof actor === "string" && actor ? actor : null, grade, address: receipt ? receipt.address : null,
              as_of: receipt ? at(receipt.last_retrieved) : null },
      receipt: receipt ? { ...receipt, plain_address: plain } : { via: null, plain_address: false },
      kind: this.#captureKindOf(regDoc), baseline: this.#baselineOf(regDoc), versions, truncated, differs,
    };
  }

  /* ==================================================================== *
   * Held captures (R77–R79, R81–R84; DEC-97, DEC-141)
   * ==================================================================== */

  /* R77: the SQL of a document's standing: an Information document at `collected` whose latest held act is not a
     set-aside, seen by the viewer (membership R43 over record-core's `bundles`, R37). */
  static #LATEST_ACT = `COALESCE((SELECT h.act FROM held_acts h WHERE h.bundle_id = b.bundle_id ORDER BY h.seq DESC LIMIT 1), '')`;
  static #NOT_SET_ASIDE = `${Capture.#LATEST_ACT} <> 'set_aside'`;
  /* R88: its latest held act is a set-aside. */
  static #IS_SET_ASIDE = `${Capture.#LATEST_ACT} = 'set_aside'`;
  /* R77: when it was collected: `created` while it has never left `collected` (no prior state), else the instant its
     state last moved, `last_updated` (record-core keeps no other per-state instant). */
  static #SINCE = `CASE WHEN b.prior_state IS NULL THEN b.created ELSE b.last_updated END`;
  /* R77: its source as provenance records it: the earliest acquisition receipt (provenance R48) of a capture the
     document's register rows name. */
  /** @type {(col: string) => string} */
  static #SOURCE = (col) => `(SELECT cl.${col} FROM register r JOIN captured_locators cl ON cl.capture_sha = r.capture_sha
                               WHERE r.bundle_id = b.bundle_id ORDER BY cl.first_retrieved, cl.address, cl.via LIMIT 1)`;

  /** @param {Viewer} viewer @returns {GateTerm} */
  #sightOf(viewer) {
    if (viewer === undefined) return { sql: "1=1", args: [] };
    const g = viewerPredicate(viewer);
    return { sql: g.sql, args: g.args };
  }

  /* R77: the WHERE terms of a held document: an Information document at `collected`, not set aside (R88: set aside, for
     the `set_aside` list), seen by the viewer, and passing the `member` and `project` filters; with their arguments. One
     builder for the list and for asking whether one document (an archive's, R77's grouping) is a row of it. */
  /** @param {{viewer: Viewer, who: string | null, project: unknown, bundleId?: unknown, aside?: boolean, vouched?: boolean}} filters
   *  @returns {GateTerm} */
  #heldWhere({ viewer, who, project, bundleId = null, aside = false, vouched = false }) {
    const sight = this.#sightOf(viewer);
    const hasProject = project != null && project !== "";
    const hasBundle = bundleId != null && bundleId !== "";
    /* R88 (T51): `held_and_vouched` adds the documents at `verified`, whose held acts are not asked (R79 never sets a
       vouched document aside). */
    const standing = vouched ? `((b.current_state = 'collected' AND ${Capture.#NOT_SET_ASIDE}) OR b.current_state = '${VOUCHED_STATE}')`
                             : `b.current_state = 'collected' AND ${aside ? Capture.#IS_SET_ASIDE : Capture.#NOT_SET_ASIDE}`;
    return {
      sql: `b.object_type = 'information' AND ${standing} AND (${sight.sql})
            AND ${who ? `EXISTS (SELECT 1 FROM register r JOIN capture_actors ca ON ca.capture_sha = r.capture_sha
                                  WHERE r.bundle_id = b.bundle_id
                                    AND (CASE WHEN ca.actor LIKE 'member:%' THEN substr(ca.actor, 8) ELSE ca.actor END) = ?)` : "1=1"}
            AND ${hasProject ? `(b.project = ? OR EXISTS (SELECT 1 FROM register r JOIN seen_in si ON si.capture_sha = r.capture_sha
                                                         WHERE r.bundle_id = b.bundle_id AND si.project = ?))` : "1=1"}
            AND ${hasBundle ? "b.bundle_id = ?" : "1=1"}`,
      args: [...sight.args, ...(who ? [who] : []), ...(hasProject ? [String(project), String(project)] : []), ...(hasBundle ? [String(bundleId)] : [])],
    };
  }

  /** R77 (DEC-97 (1)): the Information documents at `collected` not set aside, as the viewer may see them, at most
   *  `limit` (N90), with `truncated` and `next`. `member` keeps the documents that member captured (`capture_actors`
   *  over the register); `project` that project's (the document's `project`). Each row: the document, its source, its
   *  project, its age since collected, its batch eligibility (R78) and `captured_for`, the questions it was captured for as
   *  R83's reader answers them for the viewer (DEC-141 (1)). Sorted by `age` (the default, oldest first),
   *  `source` or `project`, either way, a row with none last; ties by id. Writes nothing; nothing is notified.
   *
   *  DEC-167 (8) (N688; T35): a document whose capture is a file cut out of an archive (`acquisition.memberOf`) is listed
   *  beside its archive, not as a row of its own, while its archive's document is a row of this list for the viewer:
   *  that row carries `archive` (`acquisition.archiveList`'s summary) and `files`, its held files the viewer may see
   *  passing the same filters, in index order, at most `HELD_FILES_IN_ROW` with `files_total` and `files_truncated`. A
   *  file whose archive is not a row is a row of its own, with `archive: {sha256}`. `limit` counts rows, never files:
   *  the page is read in windows and a file shown beside its archive is skipped, so a page holds `limit` rows.
   *
   *  R91 (T49; N1080): the examination of each document the page shows and the archive grouping of each row are asked
   *  together, once each, under one wait of `HELD_PAGE_WAIT_MS`; an answer not given in time reads undetermined
   *  (`#pageAnswers`). Nothing else in the answer changes.
   *
   *  P10 (fix round 4; K4429): a screen reads the page as `picker` rows, and `bundle_ids` (at most `HELD_IDS_MAX`) for the heavy
   *  fields of the documents it draws; only those rows are answered, the list and its order are the page's, and the
   *  store's reads overlap the examinations and groupings of the same page. */
  /** R77, R88: `heldCaptures`' body (`op=heldcaptures`), each member as the caller gave it, judged by `heldCaptures`.
   *  @typedef {Object} HeldCapturesArgs
   *  @property {unknown} [member] keeps the documents that member captured
   *  @property {unknown} [project] keeps that project's documents
   *  @property {unknown} [bundle_id] one document
   *  @property {unknown} [bundle_ids] the documents a screen draws: a list, or a comma-separated string
   *  @property {unknown} [sort] one of `HELD_SORTS`
   *  @property {unknown} [dir] one of `SORT_DIRS`
   *  @property {unknown} [limit]
   *  @property {unknown} [after] a `next` this read answered
   *  @property {Viewer} [viewer]
   *  @property {unknown} [now] the instant ages are counted to, read as `Date.parse` reads it
   *  @property {unknown} [state] one of `HELD_STATES`
   *  @property {unknown} [fields] one of `HELD_FIELDS` */
  /** R77: a held document's source, its earliest acquisition receipt.
   *  @typedef {{address: string, via: string | null, retrieved: string | null}} HeldSource */
  /** R79: a set-aside as recorded. @typedef {{reason: string, author: string, at: string}} HeldActRecord */
  /** R88: a vouched document's release: its author and instant, each null where its history does not give it.
   *  @typedef {{by: string | null, at: string | null}} HeldVouched */
  /** R88: a row's standing. @typedef {{standing: "collected"} | {standing: "verified", vouched: HeldVouched}} HeldStanding */
  /** R78, R91: a document's batch eligibility: `true`, `false` with the class it fails first and that class's reason, or `null`
   *  (undetermined) with its basis.
   *  @typedef {Object} HeldEligibility
   *  @property {boolean | null} eligible
   *  @property {string} [class]
   *  @property {string | null} [reason]
   *  @property {string} [eligibility_basis] */
  /** R83: one question a document was captured for, as the reader answered it for the viewer.
   *  @typedef {{question: string, asker: string | null, title: string | null, visible: boolean, waiting: boolean}} HeldQuestion */
  /** R83: the reader's questions for one document, or none with the sentence why.
   *  @typedef {{questions: HeldQuestion[]} | {questions: null, basis: string}} HeldQuestions */
  /** R77, R79 (DEC-141 (1)): what a viewer is shown of a list of questions.
   *  @typedef {{questions: Array<{question: string, title: string | null, asker: string | null}>, withheld: string | null}} ShownQuestions */
  /** R77 (DEC-167 (8)): an archive's summary in its row, each count as `acquisition.archiveList` answers it (waits on acquisition:
   *  its archive's kinds).
   *  @typedef {Object} HeldArchiveSummary
   *  @property {string} sha256
   *  @property {unknown} entries
   *  @property {unknown} filed
   *  @property {unknown} already_held
   *  @property {unknown} not_filed
   *  @property {unknown} waiting */
  /** R77: a held file listed beside its archive: its document, digest, index and name in the archive.
   *  @typedef {{document: string, sha256: string, index: number, name: unknown}} HeldArchiveEntry */
  /** R77, R78: a held file beside its archive as the row shows it: `name` and `grade` as `acquisition.archiveList` answers
   *  them (waits on acquisition: its archive's kinds).
   *  @typedef {Object} HeldFile
   *  @property {string} document
   *  @property {string} sha256
   *  @property {number} index
   *  @property {unknown} name
   *  @property {unknown} grade
   *  @property {boolean | null} eligible
   *  @property {string} [eligibility_basis]
   *  @property {"collected" | "verified"} [standing]
   *  @property {HeldVouched} [vouched] */
  /** R77, R91: an archive row's additions: its summary and files, or, when the page's wait ran out, the archive being asked
   *  and no files, with the sentence why.
   *  @typedef {{archive: HeldArchiveSummary, files: HeldFile[], files_total: number, files_truncated: boolean}
   *           | {archive: {sha256: string | null, grouping: null}, files: null, files_basis: string}} HeldGrouped */
  /** R91: one row's answers. @typedef {{eligibility: HeldEligibility, grouped: HeldGrouped | null}} HeldPageAnswer */
  /** @typedef {HeldEligibility | Promise<HeldEligibility>} HeldEligibilityAnswer */
  /** R77 (C14): the register's capture a row stands for (provenance R72's whole first), with the size the register holds.
   *  @typedef {{capture_sha: string, bytes: number | bigint | null, whole?: true}} HeldFirstCapture */
  /** R77, R88 (C14): what `#pageFacts` reads for a page, each by document or by capture digest.
   *  @typedef {Object} HeldPageFacts
   *  @property {Map<string, string[]>} captures
   *  @property {Map<string, HeldFirstCapture>} first
   *  @property {Map<string, string>} actor
   *  @property {Map<string, string>} retrieved
   *  @property {Map<string, Array<{question: string, asker: string}>>} asks
   *  @property {Map<string, HeldActRecord>} setAside
   *  @property {Map<string, string | null>} history
   *  @property {Map<string, string | null>} formats
   *  @property {Set<string>} opened the captures acquisition recorded opening (waits on acquisition: its set's kind)
   *  @property {Set<string>} parts
   *  @property {Set<string>} notArchives */
  /** R77: a row of a window of the list, as read. @typedef {Object} HeldWindowRow
   *  @property {string} bundle_id
   *  @property {string | null} title
   *  @property {string | null} project
   *  @property {string} since
   *  @property {string} standing
   *  @property {string | null} src_address
   *  @property {string | null} src_via
   *  @property {string | null} src_retrieved
   *  @property {string} k0
   *  @property {string} k1 */
  /** R77 (T51; C14): a `picker` row.
   *  @typedef {Object} HeldPickerRow
   *  @property {string} bundle_id
   *  @property {string | null} title
   *  @property {string | null} project
   *  @property {HeldSource | null} source
   *  @property {string} collected_since
   *  @property {{sha256: string} | null} capture
   *  @property {string | null} actor
   *  @property {string | null} format
   *  @property {boolean | null} whole
   *  @property {"collected" | "verified"} standing
   *  @property {{home: string | null}} [also_here] */
  /** R77, R78, R83, R88: a `full` row.
   *  @typedef {Object} HeldRow
   *  @property {string} bundle_id
   *  @property {string | null} title
   *  @property {string | null} project
   *  @property {HeldSource | null} source
   *  @property {string} collected_since
   *  @property {number | null} age_days
   *  @property {boolean | null} eligible
   *  @property {string} [class]
   *  @property {string | null} [reason]
   *  @property {string} [eligibility_basis]
   *  @property {ShownQuestions | null} captured_for
   *  @property {string} [captured_for_basis]
   *  @property {HeldArchiveSummary | {sha256: string | null, grouping: null} | {sha256: string}} [archive]
   *  @property {HeldFile[] | null} [files]
   *  @property {number} [files_total]
   *  @property {boolean} [files_truncated]
   *  @property {string} [files_basis]
   *  @property {{sha256: string, grade: object | null} | null} capture `grade` as `heldAt`'s copy's
   *  @property {string | null} actor
   *  @property {string | null} retrieved
   *  @property {number | null} bytes
   *  @property {string | null} format
   *  @property {boolean | null} whole
   *  @property {{home: string | null}} [also_here]
   *  @property {HeldActRecord | null} [set_aside]
   *  @property {"collected" | "verified"} [standing]
   *  @property {HeldVouched} [vouched] */
  /** R77, R88: `heldCaptures`' answer: a page of `picker` rows or of `full` rows, or a refusal.
   *  @typedef {{ok: true, held: HeldPickerRow[], state: HeldState, sort: HeldSort, dir: SortDir, limit: number, truncated: boolean, next: string | null}
   *           | {ok: true, held: HeldRow[], state: HeldState, sort: HeldSort, dir: SortDir, limit: number, truncated: boolean, next: string | null}
   *           | ArgumentRefusal | BadCursor} HeldCapturesAnswer */
  /** R77 (DEC-167 (8)): a row of the page, with the archive it was cut out of, if any. @typedef {HeldWindowRow & {of_archive: string | null}} HeldPageRow */
  /** R77 (DEC-167 (8)): whether a document is a row of this list, memoised for the page. @typedef {(bundleId: SqlValue) => boolean} HeldRowTest */
  /** @param {HeldCapturesArgs} [args] @returns {Promise<HeldCapturesAnswer>} */
  async heldCaptures({ member = null, project = null, bundle_id: bundleId = null, bundle_ids: bundleIds = null, sort = null, dir = null, limit = null, after = null,
                       viewer = undefined, now = null, state = null, fields = null } = {}) {
    const by = sort == null || sort === "" ? "age" : sort;
    if (!oneOf(HELD_SORTS, by)) return Capture.#badArgument("heldcaptures", "sort", HELD_SORTS.join(" | "), by);
    const way = dir == null || dir === "" ? (by === "age" ? "desc" : "asc") : dir;
    if (!oneOf(SORT_DIRS, way)) return Capture.#badArgument("heldcaptures", "dir", SORT_DIRS.join(" | "), way);
    /* R88: `held` (absent or empty) is R77's list, `set_aside` the documents set aside, by the same sight, filters, sorts,
       bound and fields, each row also carrying its latest set-aside. */
    const list = state == null || state === "" ? "held" : state;
    if (!oneOf(HELD_STATES, list)) return Capture.#badArgument("heldcaptures", "state", HELD_STATES.join(" | "), list);
    const aside = list === "set_aside", vouched = list === "held_and_vouched";
    /* R77 (T51; C14): `full` (absent or empty) is R77's rows; `picker` the cheap rows; any other is refused as an unknown `state` is. */
    const shape = fields == null || fields === "" ? "full" : fields;
    if (!oneOf(HELD_FIELDS, shape)) return Capture.#badArgument("heldcaptures", "fields", HELD_FIELDS.join(" | "), shape);
    /* R77 (fix round 4; P10): `bundle_ids` names the documents a screen draws; only they are answered, in the page's order. */
    const picked = Capture.#idsOf(bundleIds);
    if (picked === null) return Capture.#badArgument("heldcaptures", "bundle_ids", localize("capture.index.bundle_ids_shape", "a list of at most {max} document ids", { max: HELD_IDS_MAX }), bundleIds);
    const cap = limitOf(limit);
    const from = after ? keyOf(after, 3) : null;
    if (after && !from) return badCursor();
    /* Age descending is `since` ascending: the longest held first. */
    const k1 = { age: "since", source: "COALESCE(src_address, '')", project: "COALESCE(project, '')" }[by];
    const k0 = by === "age" ? "'0'" : by === "source" ? "CASE WHEN src_address IS NULL THEN '1' ELSE '0' END"
                                                    : "CASE WHEN project IS NULL OR project = '' THEN '1' ELSE '0' END";
    const asc = by === "age" ? way === "desc" : way === "asc";
    const who = typeof member === "string" && member ? memberIdOf(member) : null;
    const where = this.#heldWhere({ viewer, who, project, bundleId, aside, vouched });
    /** @param {CursorKey | null} key @param {number} n @returns {HeldWindowRow[]} */
    const window = (key, n) => /** @type {HeldWindowRow[]} */ (this.#rows(
      `SELECT * FROM (SELECT bundle_id, title, project, since, standing, src_address, src_via, src_retrieved, ${k0} AS k0, ${k1} AS k1 FROM (
         SELECT b.bundle_id, b.title, b.project, b.current_state AS standing, ${Capture.#SINCE} AS since, ${Capture.#SOURCE("address")} AS src_address,
                ${Capture.#SOURCE("via")} AS src_via, ${Capture.#SOURCE("first_retrieved")} AS src_retrieved
           FROM bundles b WHERE ${where.sql}${picked.length ? " AND b.bundle_id IN (SELECT value FROM json_each(?))" : ""})) q
        WHERE ${key ? `(k0 > ? OR (k0 = ? AND (k1 ${asc ? ">" : "<"} ? OR (k1 = ? AND bundle_id > ?))))` : "1=1"}
        ORDER BY k0 ASC, k1 ${asc ? "ASC" : "DESC"}, bundle_id ASC LIMIT ?`,
      ...where.args, ...(picked.length ? [JSON.stringify(picked)] : []), ...(key ? [key[0], key[0], key[1], key[1], key[2]] : []), n));
    /* R77 (DEC-167 (8)): whether a document is a row of this list (the same filters; `bundle_ids` selects what is answered, it does
       not shrink the list, so an archive asked by its id still groups the files beside it), memoised for the page. */
    /** @type {Map<SqlValue, boolean>} */
    const isRow = new Map(/** @type {Array<[SqlValue, boolean]>} */ ([]));
    /** @type {HeldRowTest} */
    const rowOf = (bundleId) => {
      if (!bundleId) return false;
      if (!isRow.has(bundleId))
        isRow.set(bundleId, !!this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id = ? AND ${where.sql}`, bundleId, ...where.args));
      return isRow.get(bundleId) === true;   /* always a boolean: set just above */
    };
    /** @type {HeldPageRow[]} */
    const kept = [];
    let key = from, more = true;
    while (kept.length <= cap && more) {
      const found = window(key, cap + 1);
      more = found.length > cap;
      if (!found.length) break;
      const last = found[found.length - 1];
      if (!last) break;   /* never taken: `found` is not empty */
      key = [String(last.k0), String(last.k1), last.bundle_id];
      const archives = this.#archivesOfDocuments(found.map((r) => r.bundle_id));
      for (const r of found) {
        const of = archives.get(r.bundle_id) || [];
        /* Beside an archive that is a row: not a row of its own. */
        if (of.some((a) => rowOf(a.bundle))) continue;
        kept.push({ ...r, of_archive: of.length && of[0] ? of[0].sha256 : null });
        if (kept.length > cap) break;
      }
    }
    const page = kept.slice(0, cap), truncated = kept.length > cap, last = page[page.length - 1];
    const at = now != null && Number.isFinite(Date.parse(`${now}`)) ? Date.parse(`${now}`) : this.#instant();
    /* R77 (T51; C14): what the page's rows need of the store is read for the whole page at once, never for each row in turn. */
    const facts = this.#pageFacts(page.map((r) => r.bundle_id), { aside, vouched, picker: shape === "picker" });
    /* R77 (T51 fix round 2; C10): whether the evidence store holds an object under each row's fingerprint. */
    /* R77 (T51 fix round 3; C14): the picker row answers it from the size the register recorded and asks the store nothing. */
    /* R91 (fix round 4; P10): the store's reads and the page's examinations and groupings are begun together, and the page waits for both. */
    /* R77 (fix round 5; E13; P10): a full row answers `whole` true, without asking the store, for a capture the register records as held
       in one part (its own whole), and asks the store about the rest (no size recorded, or a capture held in parts, whose whole may be
       owed); with no evidence store it is undetermined, as before. */
    const store = this.core && typeof this.core.evidenceStore === "function" ? this.core.evidenceStore() : null;
    /** @type {[Map<string, boolean | null>, Map<string, HeldPageAnswer> | null]} */
    const [wholes, answers] = shape === "picker" ? [new Map(/** @type {Array<[string, boolean | null]>} */ ([])), null] : await Promise.all([
      this.#wholeOf(page.map((r) => facts.first.get(r.bundle_id)).filter((reg) => reg && Capture.#keptWholeBySize(reg, facts) !== true).map((reg) => reg?.capture_sha)),
      this.#pageAnswers(page, { viewer, rowOf, vouched, facts })]);
    /** @type {(id: string) => boolean | null} */
    const wholeOf = shape === "picker"
      ? (id) => Capture.#wholeBySize(facts.first.get(id))
      : (id) => {
        const reg = facts.first.get(id);
        if (!reg?.capture_sha) return null;
        return store && Capture.#keptWholeBySize(reg, facts) === true ? true : wholes.get(reg.capture_sha) ?? null;
      };
    /* R77 (T51 fix round 3; C9): a document listed because it was seen in the asked project, not because it lives there. */
    /** @param {HeldPageRow} r @returns {{also_here: {home: string | null}} | {}} */
    const alsoHere = (r) => (project != null && project !== "" && (r.project || "") !== String(project) ? { also_here: { home: r.project || null } } : {});
    if (shape === "picker") {
      /* R77 (T51 fix round 2): and the three a screen's to-do reads of a row: `source`, `collected_since` and `actor`, as the full row gives them. */
      /** @type {HeldPickerRow[]} */
      const rows = page.map((r) => {
        const reg = facts.first.get(r.bundle_id);   /* present exactly when `facts.first` has the document: its values are objects */
        return { bundle_id: r.bundle_id, title: r.title ?? null, project: r.project || null,
                 source: r.src_address ? { address: r.src_address, via: r.src_via, retrieved: r.src_retrieved } : null,
                 collected_since: r.since,
                 capture: reg ? { sha256: reg.capture_sha } : null,
                 actor: this.#captureFacts(reg ?? null, facts).actor,
                 format: reg ? facts.formats.get(reg.capture_sha) ?? null : null,
                 whole: wholeOf(r.bundle_id),
                 standing: r.standing === VOUCHED_STATE ? VOUCHED_STATE : "collected", ...alsoHere(r) };
      });
      return { ok: true, held: rows, state: list, sort: by, dir: way, limit: cap, truncated,
               next: truncated && last ? cursorOf([String(last.k0), String(last.k1), last.bundle_id]) : null };
    }
    /* R77 (T51 fix round 2; C14): the page's captures are graded in one batch (provenance R71), never one read for each. */
    const grades = this.#gradesOf(page.map((r) => facts.first.get(r.bundle_id)?.capture_sha));
    /** @param {string} sha @returns {object | null} */
    const gradeOf = (sha) => grades.get(sha) ?? null;
    /** @type {HeldRow[]} */
    const rows = [];
    for (const r of page) {
      const since = Date.parse(r.since);
      const asked = this.#questionsOf(r.bundle_id, viewer, { captures: facts.captures.get(r.bundle_id) ?? [], asks: facts.asks.get(r.bundle_id) ?? [] });
      const answered = answers?.get(r.bundle_id);
      if (!answered) continue;   /* never taken: every row of the page is answered (`#pageAnswers`) */
      const { eligibility, grouped } = answered;
      const reg = facts.first.get(r.bundle_id) ?? null;
      rows.push({ bundle_id: r.bundle_id, title: r.title ?? null, project: r.project || null,
                  source: r.src_address ? { address: r.src_address, via: r.src_via, retrieved: r.src_retrieved } : null,
                  collected_since: r.since, age_days: Number.isFinite(since) ? Math.max(0, Math.floor((at - since) / 86400000)) : null,
                  ...eligibility,
                  ...(asked.questions ? { captured_for: Capture.#shown(asked.questions) }
                                      : { captured_for: null, captured_for_basis: asked.basis }),
                  ...(grouped || (r.of_archive ? { archive: { sha256: r.of_archive } } : {})),
                  capture: reg ? { sha256: reg.capture_sha, grade: gradeOf(reg.capture_sha) } : null,
                  ...this.#captureFacts(reg, facts),
                  format: reg ? facts.formats.get(reg.capture_sha) ?? null : null,
                  whole: wholeOf(r.bundle_id),
                  ...alsoHere(r),
                  ...(aside ? { set_aside: facts.setAside.get(r.bundle_id) ?? null } : {}),
                  ...(vouched ? this.#standingOf(r.bundle_id, r.standing, facts.history.get(r.bundle_id) ?? null) : {}) });
    }
    return { ok: true, held: rows, state: list, sort: by, dir: way, limit: cap, truncated,
             next: truncated && last ? cursorOf([String(last.k0), String(last.k1), last.bundle_id]) : null };
  }

  /* R77 (fix round 4; P10): the document ids `bundle_ids` names, as a list of at most `HELD_IDS_MAX` distinct non-blank strings: absent,
     null, blank or empty names none (`[]`); a comma-separated string (the op's query) is split; anything else is `null`, a refusal. */
  /** @param {unknown} x @returns {string[] | null} */
  static #idsOf(x) {
    if (x == null || x === "") return [];
    const list = typeof x === "string" ? x.split(",").map((i) => i.trim()).filter(Boolean) : x;
    if (!isList(list) || !isTextList(list) || list.some((i) => !i.trim() || i.length > 300)) return null;
    const distinct = [...new Set(list)];
    return distinct.length > HELD_IDS_MAX ? null : distinct;
  }

  /* R77 (T51 fix round 3; C14): whether the copy is held whole, from the size the register recorded when the capture was kept
     (`reg` is the register's first capture of the document): true when that size is one the store keeps whole (up to
     `MULTIPART_KEEP_MAX`, `acquisition` R10), false past it, where the capture is held in its parts alone; null when the register
     records no capture or no size. No read of the evidence store. */
  /** @param {HeldFirstCapture | null | undefined} reg @returns {boolean | null} */
  static #wholeBySize(reg) {
    const size = reg && (typeof reg.bytes === "number" || typeof reg.bytes === "bigint") ? Number(reg.bytes) : NaN;
    return Number.isSafeInteger(size) && size >= 0 ? size <= MULTIPART_KEEP_MAX : null;
  }

  /* R77 (fix round 5; E13; K4530, B20): true when the register recorded a size that fits one part (`UPLOAD_PART`, `acquisition`
     R10's form), for such a capture is its own whole; null when it recorded none or a larger one, a capture held in parts, whose
     whole object may be owed (its `keep` row unrun) or held (`keepPast`, R103), so only the store can say. */
  /** @param {HeldFirstCapture | null | undefined} reg @param {HeldPageFacts | null} [facts] @returns {true | null} */
  static #keptWholeBySize(reg, facts = null) {
    if (reg && (reg.whole === true || (facts && facts.parts.has(reg.capture_sha)))) return null;
    const size = reg && (typeof reg.bytes === "number" || typeof reg.bytes === "bigint") ? Number(reg.bytes) : NaN;
    return Number.isSafeInteger(size) && size >= 0 && size <= UPLOAD_PART ? true : null;
  }

  /* R77 (T51 fix round 2; C10): for the page's capture digests, a Map from digest to whether the evidence store holds an
     object under it (`head`): true, or false for a copy held in parts only (past `MULTIPART_KEEP_MAX`, or kept before the
     whole was), which the screens withhold vouch and OCR from; null where it cannot be said (no evidence store, a head that
     fails, or the page's wait (`HELD_PAGE_WAIT_MS`) ran out first). Each distinct digest is asked once, `HELD_PAGE_LANES` at a
     time, and nothing is asked once the wait has run out. Never throws; an empty page asks nothing. */
  /** R91: a page's one wait (`#pageWait`).
   *  @typedef {Object} HeldPageWait
   *  @property {() => boolean} over whether the wait has run out
   *  @property {<T = unknown>(p: PromiseLike<T> | Thenable) => Promise<T | typeof TOO_LATE>} within what `p` answers, or `TOO_LATE` first
   *  @property {() => void} stop clears the timer */
  /** @param {ReadonlyArray<string | undefined>} shas @returns {Promise<Map<string, boolean | null>>} */
  async #wholeOf(shas) {
    /** @type {Map<string, boolean | null>} */
    const out = new Map(/** @type {Array<[string, boolean | null]>} */ ([]));
    const distinct = [...new Set(shas.filter(/** @param {string | undefined} s @returns {s is string} */ (s) => typeof s === "string" && s !== ""))];
    if (!distinct.length) return out;
    const ev = this.core && typeof this.core.evidenceStore === "function" ? this.core.evidenceStore() : null;
    for (const s of distinct) out.set(s, null);
    if (!ev || typeof ev.head !== "function") return out;
    /* R77 (fix round 7; G78): an object this instance has seen held is held (a stored object is immutable and never removed), so it is not
       asked again; the register is never the source, and an answer of false or unknown is asked again at every draw. */
    const ask = distinct.filter((s) => { if (this.#provenHeld.has(s)) { out.set(s, true); return false; } return true; });
    if (!ask.length) return out;
    const wait = Capture.#pageWait(HELD_PAGE_WAIT_MS);
    const began = Date.now();
    let heads = 0;
    try {
      let next = 0;
      const lane = async () => {
        while (next < ask.length && !wait.over()) {
          const s = ask[next++];
          if (s === undefined) break;   /* never taken: `next` is within `ask` */
          heads++;
          const got = await wait.within((async () => { try { return !!(await ev.head(s)); } catch { return null; } })());
          out.set(s, got === TOO_LATE ? null : got);
          if (got === true) {
            if (this.#provenHeld.size >= HELD_PROVEN_MAX) this.#provenHeld.clear();
            this.#provenHeld.add(s);
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(HELD_PAGE_LANES, ask.length) }, lane));
    } finally { wait.stop(); }
    /* G78 (rides the deploy): what a draw cost the store, so a slow one can be named: the heads asked and the time they took altogether */
    try { console.log(JSON.stringify({ capture: "heldcaptures", heads, head_ms: Date.now() - began, remembered: distinct.length - ask.length })); } catch { /* a log that cannot be written */ }
    return out;
  }

  /* R77 (T51 fix round 2; C14's bound): the grades of a page's captures, a Map from digest to `provenance.captureGrade`'s
     answer whole, read in ONE batch (`provenance.captureGrades`, its R71), each distinct digest once; a digest nothing answers
     for, or an answer that is no object (a promise, a string), maps to null, as a throw of the whole batch does. A provenance
     that serves no batch is asked one digest at a time, as before. An empty page asks nothing. */
  /** @param {ReadonlyArray<string | undefined>} shas @returns {Map<string, object | null>} */
  #gradesOf(shas) {
    /** @type {Map<string, object | null>} */
    const out = new Map(/** @type {Array<[string, object | null]>} */ ([]));
    const distinct = [...new Set(shas.filter(/** @param {string | undefined} s @returns {s is string} */ (s) => typeof s === "string" && s !== ""))];
    if (!distinct.length) return out;
    /** @param {unknown} g @returns {object | null} */
    const plain = (g) => (isFields(g) && typeof g === "object" && typeof g.then !== "function" ? g : null);
    try {
      if (typeof this.provenance?.captureGrades === "function") {
        /** @type {unknown} provenance's answer, judged here */
        const got = this.provenance.captureGrades(distinct);
        distinct.forEach((s, i) => out.set(s, isList(got) ? plain(got[i]) : null));
      } else {
        for (const s of distinct) {
          /** @type {object | null} */
          let g = null;
          try { g = typeof this.provenance?.captureGrade === "function" ? plain(this.provenance.captureGrade(s)) : null; } catch { g = null; }
          out.set(s, g);
        }
      }
    } catch { for (const s of distinct) out.set(s, null); }
    return out;
  }

  /* R88 (T51): a row's `standing`, `collected` or `verified`, and for a vouched one `vouched: {by, at}`, the author and
     instant of the release's entry in the document's own `state_history` (promotion R32; `content`, its `bundle.md`): its
     latest move to `verified`. A field the entry does not give, or a history that cannot be read, is null. */
  /** @param {string} bundleId @param {string} state @param {string | null} [content] @returns {HeldStanding} */
  #standingOf(bundleId, state, content = undefined) {
    if (state !== VOUCHED_STATE) return { standing: "collected" };
    /** @type {unknown} */
    let entry = null;
    try {
      const text = content !== undefined ? content : this.#one(`SELECT content FROM files WHERE bundle_id = ? AND path = 'bundle.md'`, bundleId)?.content;
      const hist = typeof text === "string" ? parseFrontmatter(text).data?.state_history : null;
      if (Array.isArray(hist)) entry = [...hist].reverse().find((e) => e && typeof e === "object" && "to_state" in e && e.to_state === VOUCHED_STATE) ?? null;
    } catch { entry = null; }
    /** @param {unknown} x @returns {string | null} */
    const given = (x) => (typeof x === "string" && x ? x : null);
    return { standing: VOUCHED_STATE, vouched: { by: given(isFields(entry) ? entry.author : undefined), at: given(isFields(entry) ? entry.timestamp : undefined) } };
  }

  /* R77 (T51; N1235; C14): the capture's own facts a held row answers, `actor` (`acquisition` R16; for an upload R86's `by`),
     `retrieved` (the whole-second UTC instant of the capture's first receipt) and `bytes` (the register's size of the
     whole capture, an archive row's the archive's): each null when the record cannot say. `reg` is the register's first
     capture of the document, `facts` what `#pageFacts` read for the page. */
  /** @param {HeldFirstCapture | null} reg @param {HeldPageFacts} facts
   *  @returns {{actor: string | null, retrieved: string | null, bytes: number | null}} */
  #captureFacts(reg, facts) {
    const none = { actor: null, retrieved: null, bytes: null };
    if (!reg || typeof reg.capture_sha !== "string") return none;
    const actor = facts.actor.get(reg.capture_sha);
    const first = facts.retrieved.get(reg.capture_sha);
    const size = reg.bytes;
    const bytes = typeof size === "number" || typeof size === "bigint" ? Number(size) : NaN;
    const at = typeof first === "string" ? Date.parse(first) : NaN;
    return { actor: typeof actor === "string" && actor ? actor : null, retrieved: Number.isFinite(at) ? stampSecond(at) : null,
             bytes: Number.isSafeInteger(bytes) && bytes >= 0 ? bytes : null };
  }

  /* R77, R88 (T51; C14): WHAT A PAGE OF ROWS NEEDS OF THE STORE, READ FOR THE WHOLE PAGE AT ONCE (a bounded number of reads
     however many rows the page shows, never one set of reads for each row). For the page's documents `bundleIds`:
       captures  each document's register captures, in digest order, and `first` the one first registered (ties by digest;
                 provenance R48), with the size the register holds;
       actor, retrieved  of each first capture: the member recorded first, the instant of its first receipt;
       asks      the (question, asker) pairs R94 recorded for a document's captures, in question then asker order;
       setAside  (the set-aside list) each document's latest set-aside as R79 recorded it;
       history   (the vouched list) each vouched document's own `bundle.md`, which holds the release's entry;
       formats   the format the document's own register document profiles each capture as, `null` where it names none
                 (`data/provenance.json`, acquisition R17), so that a capture profiled as no archive is not asked of the archive's
                 listing, and a document whose profile cannot be read is;
       opened    the captures acquisition recorded opening as archives.
     `picker` reads only the captures and their actors. Each read that fails reads as nothing known, which the row states as it always has. */
  /** @param {readonly string[]} bundleIds @param {{aside?: boolean, vouched?: boolean, picker?: boolean}} [options] @returns {HeldPageFacts} */
  #pageFacts(bundleIds, { aside = false, vouched = false, picker = false } = {}) {
    /** @type {HeldPageFacts} */
    const facts = { captures: new Map(/** @type {Array<[string, string[]]>} */ ([])),
                    first: new Map(/** @type {Array<[string, HeldFirstCapture]>} */ ([])),
                    actor: new Map(/** @type {Array<[string, string]>} */ ([])),
                    retrieved: new Map(/** @type {Array<[string, string]>} */ ([])),
                    asks: new Map(/** @type {Array<[string, Array<{question: string, asker: string}>]>} */ ([])),
                    setAside: new Map(/** @type {Array<[string, HeldActRecord]>} */ ([])),
                    history: new Map(/** @type {Array<[string, string | null]>} */ ([])),
                    formats: new Map(/** @type {Array<[string, string | null]>} */ ([])),
                    opened: new Set(), parts: new Set(), notArchives: new Set() };
    if (!bundleIds.length) return facts;
    const ids = JSON.stringify(bundleIds);
    /** @param {string} q @param {...SqlBinding} a @returns {SqlRow[]} */
    const read = (q, ...a) => { try { return this.#rows(q, ...a); } catch { return []; } };
    /* G6 (fix round 6): the capture a row stands for is the document's WHOLE, provenance R72's row (`whole` 1) first, then the
       earliest registered, ties by digest; a store whose register has no `whole` column (a test's stand-in) orders as before. */
    const wholeFirst = this.#registerHasWhole() ? "COALESCE(whole, 0) DESC, " : "";
    const regs = /** @type {Array<{bundle_id: string, capture_sha: string, bytes: number | bigint | null, rn: number | bigint}>} */ (read(`SELECT bundle_id, capture_sha, bytes, rn FROM (
                         SELECT bundle_id, capture_sha, bytes, ROW_NUMBER() OVER (PARTITION BY bundle_id
                                  ORDER BY ${wholeFirst}julianday(registered), registered, capture_sha) AS rn
                           FROM register WHERE bundle_id IN (SELECT value FROM json_each(?))) ORDER BY bundle_id, capture_sha`, ids));
    /* what each document's own register document says: the format each capture is profiled as, and for a capture held in parts
       its whole (G6: a part is never the row's capture; a part is no archive, G12a) */
    /** @type {Map<string, {sha: string, bytes: number | null}>} */
    const wholeOfPart = new Map(/** @type {Array<[string, {sha: string, bytes: number | null}]>} */ ([]));
    for (const r of read(`SELECT bundle_id, content FROM files WHERE path = 'data/provenance.json' AND bundle_id IN (SELECT value FROM json_each(?))`, ids)) {
      /** @type {unknown} */
      let docs = null;
      try {
        /** @type {unknown} the register document's JSON */
        const parsed = typeof r.content === "string" ? JSON.parse(r.content) : null;
        /* a document that parses to null throws on `.documents`, so it reads as no documents, as `null` does here */
        docs = isFields(parsed) ? parsed.documents : null;
      } catch { docs = null; }
      if (!isList(docs)) continue;
      for (const d of docs) {
        /* an entry that is no object has no digest, so it is passed over */
        if (!isFields(d) || typeof d !== "object") continue;
        const capture = d.capture;
        const sha = isFields(capture) && capture ? capture.sha256 : null;
        if (typeof sha !== "string") continue;
        const profile = d.profile, format = isFields(profile) && profile ? profile.format : null;
        if (!facts.formats.has(sha))
          facts.formats.set(sha, isFields(format) && format && typeof format.format === "string" ? format.format : null);
        const parts = d.parts;
        if (isList(parts) && parts.length) {
          const declared = isFields(capture) ? capture.bytes : undefined;   /* `capture` holds the digest, so it has fields */
          const size = typeof declared === "number" && Number.isSafeInteger(declared) ? declared
            : parts.reduce(/** @param {number} n @param {unknown} p */ (n, p) => {
              const bytes = isFields(p) ? p.bytes : undefined;
              return n + (typeof bytes === "number" && Number.isSafeInteger(bytes) ? bytes : NaN);
            }, 0);
          for (const p of parts) if (isFields(p) && typeof p.sha256 === "string" && p.sha256 !== sha) { facts.parts.add(p.sha256); wholeOfPart.set(p.sha256, { sha, bytes: Number.isSafeInteger(size) ? size : null }); }
        }
      }
    }
    for (const r of regs) {
      let captures = facts.captures.get(r.bundle_id);
      if (!captures) { captures = []; facts.captures.set(r.bundle_id, captures); }
      captures.push(r.capture_sha);
      if (Number(r.rn) === 1) {
        const whole = wholeOfPart.get(r.capture_sha);
        facts.first.set(r.bundle_id, whole ? { capture_sha: whole.sha, bytes: whole.bytes, whole: true } : { capture_sha: r.capture_sha, bytes: r.bytes });
      }
    }
    const shas = JSON.stringify([...facts.first.values()].map((r) => r.capture_sha));
    for (const r of /** @type {Array<{capture_sha: string, actor: string}>} */ (read(`SELECT capture_sha, actor FROM (SELECT capture_sha, actor, ROW_NUMBER() OVER (PARTITION BY capture_sha ORDER BY at, actor) AS rn
                             FROM capture_actors WHERE capture_sha IN (SELECT value FROM json_each(?))) WHERE rn = 1`, shas)))
      facts.actor.set(r.capture_sha, r.actor);
    if (picker) return facts;
    for (const r of /** @type {Array<{capture_sha: string, at: string}>} */ (read(`SELECT capture_sha, first_retrieved AS at FROM (SELECT capture_sha, first_retrieved, ROW_NUMBER() OVER (PARTITION BY capture_sha
                             ORDER BY julianday(first_retrieved), first_retrieved) AS rn FROM captured_locators
                            WHERE capture_sha IN (SELECT value FROM json_each(?))) WHERE rn = 1`, shas)))
      facts.retrieved.set(r.capture_sha, r.at);
    for (const r of /** @type {Array<{bundle_id: string, question: string, asker: string}>} */ (read(`SELECT DISTINCT g.bundle_id AS bundle_id, f.question AS question, f.asker AS asker FROM register g
                            JOIN captured_for f ON f.capture_sha = g.capture_sha WHERE g.bundle_id IN (SELECT value FROM json_each(?))
                           ORDER BY g.bundle_id, f.question, f.asker`, ids))) {
      let asks = facts.asks.get(r.bundle_id);
      if (!asks) { asks = []; facts.asks.set(r.bundle_id, asks); }
      asks.push({ question: r.question, asker: r.asker });
    }
    if (aside)
      for (const r of /** @type {Array<{bundle_id: string, reason: string, author: string, at: string}>} */ (read(`SELECT bundle_id, reason, author, at FROM held_acts WHERE act = 'set_aside' AND bundle_id IN (SELECT value FROM json_each(?))
                             ORDER BY bundle_id, seq`, ids)))
        facts.setAside.set(r.bundle_id, { reason: r.reason, author: r.author, at: r.at });
    if (vouched)
      for (const r of /** @type {Array<{bundle_id: string, content: string | null}>} */ (read(`SELECT f.bundle_id AS bundle_id, f.content AS content FROM files f JOIN bundles b ON b.bundle_id = f.bundle_id
                             WHERE f.path = 'bundle.md' AND b.current_state = '${VOUCHED_STATE}' AND f.bundle_id IN (SELECT value FROM json_each(?))`, ids)))
        facts.history.set(r.bundle_id, r.content);
    facts.opened = openedAmong(this, regs.map((r) => r.capture_sha));
    /* G12a (fix round 6): the digests acquisition holds as no archive (it remembers what it decided, so it is asked once), so
       the archive grouping asks the store about none of them; acquisition not serving the read, none is known */
    try {
      const none = notArchivesAmong(this, regs.map((r) => r.capture_sha));
      if (none instanceof Set) facts.notArchives = none;
    } catch { /* nothing known: every candidate is asked, as before */ }
    return facts;
  }

  /* G6: whether the register has provenance's `whole` column, read once. */
  #registerHasWhole() {
    if (this.#hasWhole === null) {
      try { this.#hasWhole = this.#cols("register").includes("whole"); } catch { return false; }
    }
    return this.#hasWhole;
  }

  /* R77 (DEC-167 (8)): for each document of a window, the archives its captures were cut out of or found in
     (`acquisition.memberOf` over the captures the register files under it, provenance R48), each with the document its
     archive is filed in (the register's home of the archive's digest), in `memberOf`'s order. Asked once per window, one
     capture at a time; a document with no archive is absent. A `memberOf` that fails reads as no archive: the document
     stands as a row of its own, never hidden. */
  /** R77 (DEC-167 (8)): an archive a document's capture is in, and the document the archive is filed in (null when none).
   *  @typedef {{sha256: string, bundle: string | null}} HeldArchiveOf */
  /** @param {readonly string[]} bundleIds @returns {Map<string, HeldArchiveOf[]>} */
  #archivesOfDocuments(bundleIds) {
    /** @type {Map<string, HeldArchiveOf[]>} */
    const out = new Map(/** @type {Array<[string, HeldArchiveOf[]]>} */ ([]));
    if (!bundleIds.length) return out;
    /** @type {Array<{capture_sha: string, bundle_id: string}>} */
    let regs = [];
    try {
      regs = /** @type {Array<{capture_sha: string, bundle_id: string}>} */ (this.#rows(`SELECT capture_sha, bundle_id FROM register WHERE bundle_id IN (SELECT value FROM json_each(?))
                          ORDER BY bundle_id, capture_sha`, JSON.stringify(bundleIds)));
    } catch { regs = []; }
    /* C14: one read says which of the captures are in an archive at all; only those are asked `memberOf` */
    const members = membersOf(this, regs.map((r) => r.capture_sha));
    for (const { capture_sha, bundle_id } of regs) {
      if (!members.has(capture_sha)) continue;
      let of;
      try { of = this.memberOf(capture_sha); } catch { of = []; }
      for (const m of of) {
        const archiveSha = m && typeof m.archiveSha === "string" ? m.archiveSha.toLowerCase() : null;
        if (!archiveSha || !HEX64.test(archiveSha) || archiveSha === capture_sha) continue;
        const list = out.get(bundle_id) || [];
        if (list.some((a) => a.sha256 === archiveSha)) continue;
        const home = /** @type {{bundle_id: string} | null | undefined} */ (this.#one(`SELECT bundle_id FROM register WHERE capture_sha = ?`, archiveSha));
        list.push({ sha256: archiveSha, bundle: home ? home.bundle_id : null });
        out.set(bundle_id, list);
      }
    }
    return out;
  }

  /* R91: a page's one wait. `within(p)` answers what `p` answers, or `TOO_LATE` when the wait ran out first; `over()` says
     whether it has (also by the clock, for an examination that blocks the thread so no timer could fire); `stop()`
     clears the timer. */
  /** @param {number} ms @returns {HeldPageWait} */
  static #pageWait(ms) {
    const began = performance.now();
    /** @type {NodeTimer | undefined} */
    let timer;
    let ran = false;
    /** @type {Promise<typeof TOO_LATE>} */
    const late = new Promise((resolve) => { timer = setTimeout(() => { ran = true; resolve(TOO_LATE); }, ms); });
    return { over: () => ran || performance.now() - began >= ms, within: (p) => Promise.race([p, late]), stop: () => clearTimeout(timer) };
  }

  /* R91 (T49; N1080): for the documents of one page, R78's examination and the archive grouping (R77, DEC-167 (8)), each
     asked at most once for each document the page shows (a row, or a file beside an archive), all under the page's one
     wait (`HELD_PAGE_WAIT_MS`): the examinations all at once, the archive groupings `HELD_PAGE_LANES` rows at a time.
     Nothing is asked once the wait has run out. An answer
     not given in time is undetermined: a row's or a file's `eligible: null` with its basis; a row whose grouping did not
     answer carries `archive: {sha256, grouping: null}` and `files: null` with `files_basis`, its files neither dropped
     without being named nor counted as listed. A thread-blocking examination cannot be interrupted: the wait then ends
     after the one in progress. Answers a map of the page's rows to `{eligibility, grouped}` (`grouped` null for a document
     that holds no archive). */
  /** R77 (DEC-167 (8)): an archive's row additions as `#archiveGroup` reads them: its summary, its grade as `acquisition.archiveList`
   *  answers it (waits on acquisition: its archive's kinds), and its held files.
   *  @typedef {{archive: HeldArchiveSummary, grade: unknown, files: HeldArchiveEntry[]}} HeldArchiveGroup */
  /** @param {readonly HeldPageRow[]} page
   *  @param {{viewer: Viewer, rowOf: HeldRowTest, vouched?: boolean, facts: HeldPageFacts}} options
   *  @returns {Promise<Map<string, HeldPageAnswer>>} */
  async #pageAnswers(page, { viewer, rowOf, vouched = false, facts }) {
    /** @type {Map<string, HeldPageAnswer>} */
    const answers = new Map(/** @type {Array<[string, HeldPageAnswer]>} */ ([]));
    if (!page.length) return answers;
    const wait = Capture.#pageWait(HELD_PAGE_WAIT_MS);
    /** @type {Map<string, HeldEligibilityAnswer>} */
    const examined = new Map(/** @type {Array<[string, HeldEligibilityAnswer]>} */ ([]));
    /* R88 (T51): a vouched document (`held_and_vouched`) is not asked of the examination, and the wait is not spent on it. A page row's
       standing is already read; a file beside an archive, which is no row of the page, is asked. */
    const standing = new Map(page.map((r) => [r.bundle_id, r.standing]));
    /** @param {string} bundleId @returns {boolean} */
    const isVouched = (bundleId) => vouched && (standing.has(bundleId) ? standing.get(bundleId)
      : this.#one(`SELECT current_state AS s FROM bundles WHERE bundle_id = ?`, bundleId)?.s) === VOUCHED_STATE;
    /** @param {string} bundleId @returns {HeldEligibilityAnswer} */
    const examine = (bundleId) => {
      let asked = examined.get(bundleId);   /* each answer is an object or a promise, so present exactly when `examined` has it */
      if (!asked) {
        asked = isVouched(bundleId) ? { eligible: null, eligibility_basis: VOUCHED_BASIS } : this.#eligibility(bundleId, wait);
        examined.set(bundleId, asked);
      }
      return asked;
    };
    /** @param {HeldPageRow} r @returns {Promise<HeldPageAnswer>} */
    const answer = async (r) => {
      const shas = facts.captures.get(r.bundle_id) ?? [];
      /* C14: only a capture that may be an archive is asked of the archive's listing: one acquisition recorded opening, or one its
         own document profiles `zip` or does not profile (a document whose profile cannot be read is asked, as it always was). */
      const maybe = shas.filter((x) => !facts.parts.has(x) && !facts.notArchives.has(x)
        && (facts.opened.has(x) || !facts.formats.has(x) || facts.formats.get(x) === null || facts.formats.get(x) === "zip"));
      /** @type {{sha: string | null}} */
      const progress = { sha: shas[0] ?? null };
      /** @type {[HeldEligibility, HeldArchiveGroup | typeof TOO_LATE | null]} */
      const [eligibility, group] = await Promise.all([
        examine(r.bundle_id),
        maybe.length === 0 ? null : wait.over() ? TOO_LATE : (() => {
          const g = this.#archiveGroup(maybe, r.bundle_id, { viewer, rowOf, progress, wait });
          g.catch(() => {});
          return wait.within(g);
        })(),
      ]);
      if (group === TOO_LATE)
        return { eligibility, grouped: { archive: { sha256: progress.sha, grouping: null }, files: null,
                                         files_basis: say("capture.files_basis") } };
      if (!group) return { eligibility, grouped: null };
      const shown = await Promise.all(group.files.slice(0, HELD_FILES_IN_ROW).map(async (f) => {
        const e = await examine(f.document);
        return { ...f, grade: group.grade, eligible: e.eligible,
                 ...(RAN_OUT.has(e) || e.eligibility_basis === VOUCHED_BASIS ? { eligibility_basis: e.eligibility_basis } : {}),
                 ...(vouched ? this.#standingOf(f.document, isVouched(f.document) ? VOUCHED_STATE : "collected") : {}) };
      }));
      return { eligibility, grouped: { archive: group.archive, files: shown, files_total: group.files.length,
                                       files_truncated: group.files.length > HELD_FILES_IN_ROW } };
    };
    try {
      /* The examinations of the page's rows are all asked at once, so one that never settles holds up no other row. */
      for (const r of page) examine(r.bundle_id);
      let next = 0;
      const lane = async () => {
        while (next < page.length) {
          const r = page[next++];
          if (!r) break;   /* never taken: `next` is within the page */
          answers.set(r.bundle_id, await answer(r));
        }
      };
      await Promise.all(Array.from({ length: Math.min(HELD_PAGE_LANES, page.length) }, lane));
    } finally { wait.stop(); }
    return answers;
  }

  /* R77 (DEC-167 (8)): an archive's row additions, when one of the row's document's captures (`shas`) is an archive
     `acquisition.archiveList` answers for the viewer (one it opened, or one whose listing reads entries): `archive`, its
     summary, `grade` its grade, and `files`, the held files beside it (filed, or already held and found in it) whose
     documents are rows of this list for the viewer, in index order, each once, `{document, sha256, index, name}`; the
     caller shows at most `HELD_FILES_IN_ROW`, each with its grade and R78's eligibility. Null for a document that holds
     no archive, `TOO_LATE` when the page's wait ran out before it was done. `progress.sha` names the capture being asked. The entries are read through `archiveList`, a page of at
     most 1000 at a time, never by this module's own SQL over acquisition's tables. */
  /** @param {readonly string[]} shas @param {string} bundleId
   *  @param {{viewer: Viewer, rowOf: HeldRowTest, progress: {sha: string | null}, wait: HeldPageWait}} options
   *  @returns {Promise<HeldArchiveGroup | typeof TOO_LATE | null>} */
  async #archiveGroup(shas, bundleId, { viewer, rowOf, progress, wait }) {
    for (const sha of shas) {
      if (wait.over()) return TOO_LATE;
      progress.sha = sha;
      /** @type {unknown} acquisition's answer, judged here */
      let first;
      try { first = await this.archiveList({ archiveSha: sha, viewer, limit: 1 }); } catch { first = null; }
      /* An archive is one acquisition recorded opening (`opened`), or a held one whose listing reads entries; a capture
         whose bytes list as no archive (any other file, which `archiveList` answers as a listing refused whole) is not. */
      if (!isFields(first) || first.ok !== true || !isFields(first.archive) || !first.archive
          || (first.archive.opened !== true && !(Number(first.archive.entries) > 0))) continue;
      /** @type {HeldArchiveEntry[]} */
      const files = [];
      for (const state of ["filed", "already_held"]) {
        /** @type {unknown} */
        let after = null;
        for (;;) {
          if (wait.over()) return TOO_LATE;
          /** @type {unknown} acquisition's answer, judged here */
          let page;
          try { page = await this.archiveList({ archiveSha: sha, viewer, state, limit: READ_LIMIT.max, after }); } catch { page = null; }
          if (!isFields(page) || page.ok !== true || !isList(page.entries)) break;
          for (const e of page.entries) {
            /* an entry that is null or undefined has no digest, so it is passed over */
            if (!isFields(e)) continue;
            const fileSha = e && typeof e.sha256 === "string" ? e.sha256.toLowerCase() : null;
            if (!fileSha || fileSha === sha) continue;
            const home = /** @type {{bundle_id: string} | null | undefined} */ (this.#one(`SELECT bundle_id FROM register WHERE capture_sha = ?`, fileSha));
            if (!home || home.bundle_id === bundleId || !rowOf(home.bundle_id)) continue;
            files.push({ document: home.bundle_id, sha256: fileSha, index: Number(e.index), name: e.name ?? null });
          }
          if (!page.truncated || !page.next) break;
          after = page.next;
        }
      }
      files.sort((a, b) => a.index - b.index || (a.document < b.document ? -1 : a.document > b.document ? 1 : 0));
      /** @type {Set<string>} */
      const seen = new Set();
      const unique = files.filter((f) => (seen.has(f.document) ? false : (seen.add(f.document), true)));
      const summary = first.summary || {}, sum = isFields(summary) ? summary : {};   /* always `summary`: it is not null or undefined */
      return { archive: { sha256: sha, entries: first.archive.entries ?? null, filed: sum.filed ?? null,
                          already_held: sum.already_held ?? null, not_filed: sum.not_filed ?? null, waiting: sum.waiting ?? null },
               grade: first.archive.grade ?? null, files: unique };
    }
    return null;
  }

  /* R78, R91: one document's batch eligibility, by the registered examination (`ratification` R34): `eligible: true`, or
     false with the class it fails first and that class's reason; with none registered, or one that fails, answers
     neither, or does not answer within the page's wait (`wait`), `eligible: null`, stated undetermined with a basis
     saying which. Once the wait has run out the examination is not asked. */
  /** @param {string} bundleId @param {HeldPageWait} wait @returns {Promise<HeldEligibility>} */
  async #eligibility(bundleId, wait) {
    const reader = this.#readers.get("batch-examination");
    /** @param {string} basis @returns {HeldEligibility} */
    const undetermined = (basis) => ({ eligible: null, eligibility_basis: basis });
    if (!reader) return undetermined(say("capture.undetermined.batch_release_examination"));
    const tooLate = () => {
      const a = undetermined(say("capture.undetermined.examination_did_answer", { module: reader.module }));
      RAN_OUT.add(a);
      return a;
    };
    if (wait.over()) return tooLate();
    /** @type {unknown} the examination's answer, judged here */
    let v;
    try {
      const asked = reader.fn(bundleId);
      if (isThenable(asked)) {
        Promise.resolve(asked).catch(() => {});
        v = await wait.within(asked);
        if (v === TOO_LATE) return tooLate();
      } else v = asked;
    } catch { v = null; }
    if (isFields(v) && v.eligible === true) return { eligible: true };
    if (isFields(v) && v.eligible === false && typeof v.class === "string" && v.class)
      return { eligible: false, class: v.class, reason: typeof v.reason === "string" ? v.reason : null };
    return undetermined(say("capture.undetermined.examination_did_answer_document", { module: reader.module }));
  }

  /* R83 (DEC-141): the questions one document was captured for, read through the registered `captured-for` reader,
     synchronously, for the viewer: `{questions}`, each `{question, asker, title, visible, waiting}` with `title` and
     `asker` forced null when the question is not visible, whatever the reader sent; or `{questions: null, basis}` when
     none is registered or it does not answer. It is handed the document (its bundle id) and `captures`, the digests the
     register files under it (provenance R48), so the reader can match its own rows without a join of its own. Anything
     but `{questions: [...]}` with every entry well formed is no answer, never a partial list (`capture-requests` R48). */
  /** R83: a question as the reader answered it, well formed: its text, whether the viewer may see it and whether it waits on the
   *  document, each checked; its asker and title as the reader gave them, judged where they are read.
   *  @typedef {Fields & {question: string, visible: boolean, waiting: boolean}} HeldReaderQuestion */
  /** @param {string} bundleId @param {Viewer} viewer
   *  @param {{captures: string[], asks: Array<{question: string, asker: string}>} | null} [pre] what a page read for the document
   *  @returns {HeldQuestions} */
  #questionsOf(bundleId, viewer, pre = null) {
    const reader = this.#readers.get("captured-for");
    if (!reader) return { questions: null, basis: say("capture.basis.reader_questions_document") };
    const silent = { questions: null, basis: say("capture.basis.did_answer_questions", { module: reader.module }) };
    /* C14: a page of rows hands in `pre`, the captures and asks it read for the whole page; one document reads its own. */
    /** @type {string[]} */
    let captures = [];
    if (pre) captures = pre.captures;
    else {
      try { captures = /** @type {Array<{capture_sha: string}>} */ (this.#rows(`SELECT capture_sha FROM register WHERE bundle_id = ? ORDER BY capture_sha`, bundleId)).map((r) => r.capture_sha); }
      catch { captures = []; }
    }
    /* R83, R94 (T50): the asks `acquire`'s `for` recorded for those captures, handed on for the reader to answer; this
       module names no question from them itself. */
    /** @type {Array<{question: string, asker: string}>} */
    let asks = [];
    if (pre) asks = pre.asks;
    else {
      try {
        asks = captures.length ? /** @type {Array<{question: string, asker: string}>} */ (this.#rows(`SELECT DISTINCT question, asker FROM captured_for WHERE capture_sha IN (SELECT value FROM json_each(?))
                                               ORDER BY question, asker`, JSON.stringify(captures))).map((r) => ({ question: r.question, asker: r.asker })) : [];
      } catch { asks = []; }
    }
    /** @type {unknown} the reader's answer, judged here */
    let v;
    try { v = reader.fn({ document: bundleId, viewer, captures, asks }); } catch { return silent; }
    if (isThenable(v)) { Promise.resolve(v).catch(() => {}); return silent; }
    const list = isFields(v) && typeof v === "object" ? v.questions : null;
    /** @param {unknown} x @returns {string | null} */
    const str = (x) => (typeof x === "string" && x ? x : null);
    /** @param {unknown} q @returns {q is HeldReaderQuestion} */
    const wellFormed = (q) => !!(isFields(q) && typeof q === "object" && str(q.question)
                                 && typeof q.visible === "boolean" && typeof q.waiting === "boolean");
    if (!isList(list) || !list.every(wellFormed)) return silent;
    /** @type {Set<string>} */
    const seen = new Set();
    /** @type {HeldQuestion[]} */
    const questions = [];
    for (const q of list) {
      const asker = q.visible ? str(q.asker) : null;
      const key = JSON.stringify([q.question, asker, q.visible]);
      if (seen.has(key)) continue;
      seen.add(key);
      questions.push({ question: q.question, asker, title: q.visible ? str(q.title) : null, visible: q.visible, waiting: q.waiting });
    }
    return { questions };
  }

  /* R77, R79 (DEC-141 (1)): what a viewer is shown of a list of questions: each it may see, `{question, title, asker}`, and
     R77's one sentence when any it may not see is among them, else null. A question not seen leaves no id, title, asker
     or count. */
  /** @param {readonly HeldQuestion[]} questions @returns {ShownQuestions} */
  static #shown(questions) {
    return { questions: questions.filter((q) => q.visible).map((q) => ({ question: q.question, title: q.title, asker: q.asker })),
             withheld: questions.some((q) => !q.visible) ? WITHHELD_QUESTION : null };
  }

  /* R79, R81: the refusals the two held acts share, in order: a member's own act (C-118.8), with a reason (C-118.9),
     over one to PER_ITEM_MAX ids. */
  /** R79, R81: a held act refused before any document is read.
   *  @typedef {{ok: false, reason: "MACHINE_CANNOT_SET_ASIDE", code: "MACHINE_CANNOT_SET_ASIDE", check: string, translation: string, status: 403}
   *    | {ok: false, reason: "SET_ASIDE_NO_REASON", code: "SET_ASIDE_NO_REASON", check: string, translation: string, status: 400, maxChars: number}
   *    | {ok: false, reason: "NO_IDS", status: 400, detail: string}
   *    | {ok: false, reason: "TOO_MANY_IDS", status: 400, max: number, count: number, detail: string}} HeldActRefusal */
  /** @param {unknown} ids @param {unknown} reason @param {unknown} author @returns {HeldActRefusal | null} */
  #heldActRefusal(ids, reason, author) {
    /* DEC-49 REGION is-held-act-by-member */
    /* A machine: record-grammar's whole question, and the bare founder's viewer `admin`, which names no member
       (membership R43; K1032). */
    if (typeof author !== "string" || !author.trim() || isMachineIdentity(author) || author.trim().toLowerCase() === "admin") {
      const row = CAPTURE_CHECKS.MACHINE_CANNOT_SET_ASIDE;
      return { ok: false, reason: "MACHINE_CANNOT_SET_ASIDE", code: "MACHINE_CANNOT_SET_ASIDE", check: row.check,
               translation: row.translation, status: 403 };
    }
    /* END DEC-49 REGION is-held-act-by-member */
    /* DEC-49 REGION is-held-act-reasoned */
    if (!reasonGiven(reason)) {
      const row = CAPTURE_CHECKS.SET_ASIDE_NO_REASON;
      return { ok: false, reason: "SET_ASIDE_NO_REASON", code: "SET_ASIDE_NO_REASON", check: row.check,
               translation: row.translation, status: 400, maxChars: REASON_MAX };
    }
    /* END DEC-49 REGION is-held-act-reasoned */
    if (!isList(ids) || ids.length === 0)
      return { ok: false, reason: "NO_IDS", status: 400, detail: localize("capture.index.names_no_document", "name at least one document; nothing was written") };
    if (ids.length > PER_ITEM_MAX)
      return { ok: false, reason: "TOO_MANY_IDS", status: 400, max: PER_ITEM_MAX, count: ids.length,
               detail: localize("capture.index.at_most_per_item_max", "at most {PER_ITEM_MAX} documents in one act; the set was refused whole and nothing was written", { PER_ITEM_MAX: String(PER_ITEM_MAX) }) };
    return null;
  }

  /* R79, R81: each id's document as the viewer may see it, with whether it is set aside now; an id absent or unseen
     answers alike (null). */
  /** R79, R81: a document as a held act reads it: `standing` 1 while it is not set aside, else 0.
   *  @typedef {{bundle_id: string, object_type: string, current_state: string, standing: number}} HeldStandingRow */
  /** @param {readonly unknown[]} ids @param {Viewer} viewer @returns {Map<string, HeldStandingRow | null | undefined>} */
  #heldStanding(ids, viewer) {
    const sight = this.#sightOf(viewer);
    /** @type {Map<string, HeldStandingRow | null | undefined>} */
    const out = new Map(/** @type {Array<[string, HeldStandingRow | null | undefined]>} */ ([]));
    for (const id of new Set(ids.map((x) => (typeof x === "string" ? x : "")))) {
      out.set(id, id ? /** @type {HeldStandingRow | null | undefined} */ (this.#one(
        `SELECT b.bundle_id, b.object_type, b.current_state, ${Capture.#NOT_SET_ASIDE} AS standing FROM bundles b
          WHERE b.bundle_id = ? AND (${sight.sql})`, id, ...sight.args)) : null);
    }
    return out;
  }

  /* R79, R81, R84: append one act per document, in one transaction, each recorded with the questions `questionsOf(id)`
     names (R79's waiting questions; R81's, those of the set-aside it undoes), one row per (act, question). */
  /** @param {readonly string[]} ids @param {"set_aside" | "restore"} act @param {unknown} reason @param {unknown} author
   *  @param {(id: string) => readonly string[] | undefined} [questionsOf] @returns {string} the act's instant */
  #appendHeld(ids, act, reason, author, questionsOf = () => []) {
    const at = stampSecond(this.#instant());
    this.#tx(() => {
      for (const id of new Set(ids)) {
        const n = Number(/** @type {CaptureCountRow} */ (this.#one(`SELECT COALESCE(MAX(seq), 0) AS n FROM held_acts WHERE bundle_id = ?`, id)).n) + 1;
        this.#sql.exec(`INSERT INTO held_acts (bundle_id, seq, act, reason, author, at) VALUES (?, ?, ?, ?, ?, ?)`,
                       id, n, act, reason, author, at);
        for (const q of new Set(questionsOf(id)))
          this.#sql.exec(`INSERT INTO held_act_questions (bundle_id, seq, question) VALUES (?, ?, ?)`, id, n, q);
      }
    });
    return at;
  }

  /** R79 (DEC-97 (2); DEC-141 (1), (2)): set several held documents aside with one reason. Refused whole, never narrowed:
   *  C-118.8, C-118.9, the id count, then any id absent or unseen (one answer), not `information`, not at `collected`, or
   *  already set aside, named. Each document's questions are read through R83's reader once, before anything is
   *  written; every question it answers as waiting on the document, seen by the viewer or not, is recorded with that
   *  document's set-aside (R84), the one reason applying to each. The answer names, per document, `captured_for` as R77
   *  shows it and `waiting`, the waiting questions as the viewer is shown them; with no reader, or one that does not
   *  answer, the set-aside is still made, with no question recorded, and both read null with the sentence why. The
   *  document is unchanged and stays at `collected`; append-only. */
  /** R79, R81: a held act's body, each member as the caller gave it, judged by the act.
   *  @typedef {{ids?: unknown, reason?: unknown, author?: unknown, viewer?: Viewer}} HeldActArgs */
  /** @typedef {"NO_SUCH_DOCUMENT" | "NOT_INFORMATION" | "NOT_COLLECTED" | "ALREADY_SET_ASIDE" | "NOT_SET_ASIDE"} HeldActNamedReason */
  /** R79, R81: a held act refused for the documents it names.
   *  @typedef {{ok: false, reason: HeldActNamedReason, ids: string[], status: 404 | 409, detail: string}} HeldActNamed */
  /** R79: a document's questions as a set-aside answers them, or none with the sentences why.
   *  @typedef {{document: string, captured_for: ShownQuestions, waiting: ShownQuestions}
   *    | {document: string, captured_for: null, captured_for_basis: string, waiting: null, waiting_basis: string}} SetAsideDocument */
  /** R79: `setAside`'s answer.
   *  @typedef {{ok: true, act: "set_aside", ids: string[], reason: string, author: string, at: string, documents: SetAsideDocument[]}
   *    | HeldActRefusal | HeldActNamed} SetAsideAnswer */
  /** @param {HeldActArgs} [args] @returns {SetAsideAnswer} */
  setAside({ ids, reason, author, viewer = undefined } = {}) {
    const refused = this.#heldActRefusal(ids, reason, author);
    if (refused) return refused;
    /* Past the refusal `ids` is a list and `reason` and `author` are text: `isList` and `String` hand each back as it is. */
    const standing = this.#heldStanding(isList(ids) ? ids : [], viewer);
    /** @param {HeldActNamedReason} code @param {(r: HeldStandingRow | null | undefined) => boolean} test @param {string} detail
     *  @returns {HeldActNamed | null} */
    const named = (code, test, detail) => {
      const hit = [...standing].filter(([, r]) => test(r)).map(([id]) => id);
      return hit.length ? { ok: false, reason: code, ids: hit, status: code === "NO_SUCH_DOCUMENT" ? 404 : 409, detail } : null;
    };
    const no = named("NO_SUCH_DOCUMENT", (r) => !r, "no document you may see answers to these ids; nothing was written")
      || named("NOT_INFORMATION", (r) => r?.object_type !== "information", "only Information documents are held; nothing was written")
      || named("NOT_COLLECTED", (r) => r?.current_state !== "collected", "only documents at collected are held; nothing was written")
      || named("ALREADY_SET_ASIDE", (r) => !r?.standing, "these documents are already set aside; nothing was written");
    if (no) return no;
    const asked = new Map([...standing.keys()].map((id) => [id, this.#questionsOf(id, viewer)]));
    const at = this.#appendHeld([...standing.keys()], "set_aside", reason, author,
                                (id) => (asked.get(id)?.questions || []).filter((q) => q.waiting).map((q) => q.question));
    const documents = [...asked].map(([document, a]) => (a.questions
      ? { document, captured_for: Capture.#shown(a.questions), waiting: Capture.#shown(a.questions.filter((q) => q.waiting)) }
      : { document, captured_for: null, captured_for_basis: a.basis, waiting: null,
          waiting_basis: say("capture.waiting_basis") }));
    return { ok: true, act: "set_aside", ids: [...standing.keys()], reason: String(reason), author: String(author), at, documents };
  }

  /** R81 (DEC-97 (2); DEC-141 (4)): undo a set-aside by a reasoned act, for several documents with one reason. Refused
   *  whole: R79's first three, then any id absent or unseen (one answer), or not set aside now, named. The restore is
   *  appended beside the set-aside, which is never rewritten or removed; a document's latest act decides. It is recorded
   *  with every question that set-aside was recorded with, so it stands in the same history (R84). Any member who may
   *  see the document may restore it: no consent, vote or count is asked (K1618). */
  /** R81: `restoreHeld`'s answer.
   *  @typedef {{ok: true, act: "restore", ids: string[], reason: string, author: string, at: string} | HeldActRefusal | HeldActNamed} RestoreHeldAnswer */
  /** @param {HeldActArgs} [args] @returns {RestoreHeldAnswer} */
  restoreHeld({ ids, reason, author, viewer = undefined } = {}) {
    const refused = this.#heldActRefusal(ids, reason, author);
    if (refused) return refused;
    /* Past the refusal `ids` is a list and `reason` and `author` are text: `isList` and `String` hand each back as it is. */
    const standing = this.#heldStanding(isList(ids) ? ids : [], viewer);
    const absent = [...standing].filter(([, r]) => !r).map(([id]) => id);
    if (absent.length) return { ok: false, reason: "NO_SUCH_DOCUMENT", ids: absent, status: 404,
                                detail: "no document you may see answers to these ids; nothing was written" };
    const notAside = [...standing].filter(([, r]) => r?.standing).map(([id]) => id);   /* every row is present: the absent were refused above */
    if (notAside.length) return { ok: false, reason: "NOT_SET_ASIDE", ids: notAside, status: 409,
                                  detail: localize("capture.index.not_set_aside", "these documents are not set aside; nothing was written") };
    /* The set-aside each restore undoes is the document's latest act (it is set aside now); its questions carry over. */
    const undone = new Map([...standing.keys()].map((id) => [id, /** @type {Array<{question: string}>} */ (this.#rows(
      `SELECT q.question FROM held_act_questions q
        WHERE q.bundle_id = ? AND q.seq = (SELECT MAX(seq) FROM held_acts WHERE bundle_id = ?) ORDER BY q.question`, id, id))
      .map((r) => r.question)]));
    const at = this.#appendHeld([...standing.keys()], "restore", reason, author, (id) => undone.get(id));
    return { ok: true, act: "restore", ids: [...standing.keys()], reason: String(reason), author: String(author), at };
  }

  /** R84 (DEC-141 (3), (4)): the history of the documents R79 recorded `question` as waiting on: every set-aside and
   *  restore recorded with it, oldest first, each `{document, act, reason, author, at}`, and per document of the page
   *  `set_aside`, whether its latest act of all (R81) is a set-aside. An act on a document the viewer may not see
   *  (membership R43) is left out, unannounced and uncounted; the question is taken as given (its caller, `inquiry`,
   *  gates it). At most `limit` acts (N90), with `truncated` and `next`. Writes nothing, notifies nothing and makes no
   *  queue item (DEC-94); never throws: a store that cannot be read answers `ok: false` with no list. */
  /** R84: `heldActsOf`' body, each member as the caller gave it.
   *  @typedef {{question?: unknown, viewer?: Viewer, limit?: unknown, after?: unknown}} HeldActsOfArgs */
  /** R84: one act recorded with a question. @typedef {{document: string, act: string, reason: string, author: string, at: string}} HeldActEntry */
  /** R84: `heldActsOf`' answer.
   *  @typedef {{ok: true, question: string | null, acts: HeldActEntry[], documents: Array<{document: string, set_aside: boolean}>, limit: number,
   *             truncated: boolean, next: string | null}
   *    | {ok: false, reason: "HELD_ACTS_UNREADABLE", question: string | null, acts: null, detail: string} | BadCursor} HeldActsOfAnswer */
  /** @param {HeldActsOfArgs} [args] @returns {HeldActsOfAnswer} */
  heldActsOf({ question, viewer = undefined, limit = null, after = null } = {}) {
    try {
      const cap = limitOf(limit);
      const from = after ? keyOf(after, 3) : null;
      if (after && !from) return badCursor();
      if (typeof question !== "string" || !question)
        return { ok: true, question: typeof question === "string" ? question : null, acts: [], documents: [], limit: cap, truncated: false, next: null };
      const sight = this.#sightOf(viewer);
      const found = /** @type {Array<{bundle_id: string, seq: number, act: string, reason: string, author: string, at: string}>} */ (this.#rows(
        `SELECT h.bundle_id, h.seq, h.act, h.reason, h.author, h.at FROM held_act_questions q
           JOIN held_acts h ON h.bundle_id = q.bundle_id AND h.seq = q.seq
           JOIN bundles b ON b.bundle_id = h.bundle_id
          WHERE q.question = ? AND (${sight.sql})
            AND ${from ? "(h.at > ? OR (h.at = ? AND (h.bundle_id > ? OR (h.bundle_id = ? AND h.seq > CAST(? AS INTEGER)))))" : "1=1"}
          ORDER BY h.at, h.bundle_id, h.seq LIMIT ?`,
        question, ...sight.args, ...(from ? [from[0], from[0], from[1], from[1], from[2]] : []), cap + 1));
      const page = found.slice(0, cap), truncated = found.length > cap, last = page[page.length - 1];
      const documents = [...new Set(page.map((r) => r.bundle_id))].map((document) => ({ document,
        set_aside: this.#one(`SELECT act FROM held_acts WHERE bundle_id = ? ORDER BY seq DESC LIMIT 1`, document)?.act === "set_aside" }));
      return { ok: true, question,
               acts: page.map((r) => ({ document: r.bundle_id, act: r.act, reason: r.reason, author: r.author, at: r.at })),
               documents, limit: cap, truncated, next: truncated && last ? cursorOf([last.at, last.bundle_id, String(last.seq)]) : null };
    } catch {
      return { ok: false, reason: "HELD_ACTS_UNREADABLE", question: typeof question === "string" ? question : null, acts: null,
               detail: localize("capture.index.held_acts_unreadable", "the set-asides recorded with this question could not be read") };
    }
  }

  /** R82 (K1036; Intake Doctrine §4, the backlog ceiling): how many Information documents at `collected`, not set aside
   *  (R79, R81) and not released, have a register document whose `origin` names `matched_sweep` equal to `sweep`. The
   *  register document is the bundle's `data/provenance.json` (State Rules §4.1), read on record-core's `files` read
   *  contract (its R37); a released document has left `collected` (`ratification` R24), so the state answers that
   *  clause. The whole store, no viewer: only the daemon's hold reads it (`link-sweep` R8). Writes nothing and never
   *  throws; an unknown sweep, or one that is not a non-empty string, answers 0. K1129: a store that cannot be read
   *  answers null (not known), never 0, so the hold fails closed. A register document held only as a blob
   *  (`files.content` NULL) is not counted. */
  /** @param {unknown} args `{sweep}` @returns {number | null} */
  heldCount(args) {
    const sweep = isFields(args) && typeof args === "object" ? args.sweep : null;
    if (typeof sweep !== "string" || !sweep) return 0;
    try {
      const r = this.#one(
        `SELECT count(*) AS n FROM bundles b
          WHERE b.object_type = 'information' AND b.current_state = 'collected' AND ${Capture.#NOT_SET_ASIDE}
            AND EXISTS (SELECT 1 FROM files f,
                                json_each(CASE WHEN json_valid(f.content) THEN f.content ELSE '{}' END, '$.documents') d
                         WHERE f.bundle_id = b.bundle_id AND f.path = 'data/provenance.json'
                           AND (CASE WHEN d.type = 'object' THEN json_extract(d.value, '$.origin.matched_sweep') END) = ?)`,
        sweep);
      const n = Number(r && r.n);
      return r && Number.isFinite(n) ? n : null;
    } catch { return null; }
  }

  /* ==================================================================== *
   * D-64: the daily render allowance (R39, R40)
   * ==================================================================== */

  /** A count read as `COUNT(*) AS n`. @typedef {{n: number}} CaptureCountRow */
  /** R39, R40: a day's row of `render_allowance`.
   *  @typedef {{day: string, spent_ms: number, reserved_ms: number, renders: number, deferred: number, last_at: string}} RenderAllowanceRow */
  /** R39: what `renderAdmit` is handed: each figure is read as a number (anything else is none), `at` an instant's text
   *  (none is now). @typedef {{allowanceMs?: unknown, reserveMs?: unknown, cap?: unknown, at?: string | null | undefined}} RenderAdmitArgs */
  /** R39: the render waits (the concurrency cap is full), is deferred (no reservation, or the day's allowance would be
   *  overrun), or is admitted with its slot.
   *  @typedef {{state: "waiting", day: string, cap: number, running: number, reserve_ms: number, why: string}
   *    | {state: "deferred", day: string, spent_ms: number, reserved_ms: number, reserve_ms: number, allowance_ms: number,
   *       deferred: number, renders: number, why: string | null}
   *    | {state: "admitted", day: string, spent_ms: number, reserved_ms: number, reserve_ms: number, allowance_ms: number,
   *       renders: number, deferred: number, slot: string, cap: number | null}} RenderAdmission */
  /** R40: what `renderSpend` is handed: `ms` the reported browser time (anything but a number at or above zero is none
   *  reported), `releaseMs` read as a number, `slot` freed when it is text. @typedef {{ms?: unknown, releaseMs?: unknown, slot?: unknown, at?: string | null | undefined}} RenderSpendArgs */
  /** R40: the day's figures after the spend; `why` when no time was reported.
   *  @typedef {{day: string, spent_ms: number, reserved_ms: number, released_ms: 0, why: string}
   *    | {day: string, spent_ms: number, reserved_ms: number, released_ms: number}} RenderSpent */

  /** R39. Admit one render against today's allowance, or say it waits or is deferred. The verdict is the STRING
   *  `state`, never a leading boolean. THE BOUND THIS HOLDS (D-492): at every moment spent + reserved <= allowance,
   *  because a render is admitted only when `spent + reserved + its own reservation` fits, and its reservation is
   *  the maximum the asked environment permits it to cost. Two residues stay named: the reservation binds only a
   *  renderer that honours what it was asked (its elapsed time is its own claim), and the allowance is an ACCOUNT;
   *  the concurrency cap (D-520) is the throttle, decided first and taking nothing from the day. Slots EXPIRE at
   *  admission plus reservation, so a render that never reports cannot hold one for ever.
   *  @param {RenderAdmitArgs} [args] @returns {RenderAdmission} */
  renderAdmit({ allowanceMs, reserveMs = 0, cap = null, at = null } = {}) {
    return this.#tx(() => {
      const now = at || stampSecond(this.#instant());
      const day = now.slice(0, 10);
      const allowance = Number.isFinite(Number(allowanceMs)) ? Math.max(0, Math.floor(Number(allowanceMs))) : 0;
      /* CEILED, never floored: a reservation rounded DOWN is short of the cost it stands for. */
      const reserve = Number.isFinite(Number(reserveMs)) ? Math.max(0, Math.ceil(Number(reserveMs))) : 0;
      const capN = Number.isInteger(Number(cap)) && Number(cap) > 0 ? Number(cap) : null;
      const nowMs = Date.parse(now);
      if (capN !== null) {
        if (Number.isFinite(nowMs)) this.#sql.exec(`DELETE FROM render_slots WHERE expires_ms <= ?`, nowMs);
        const running = /** @type {CaptureCountRow} */ (this.#one(`SELECT COUNT(*) AS n FROM render_slots`)).n;
        if (running >= capN)
          return { state: "waiting", day, cap: capN, running, reserve_ms: reserve,
                   why: say("capture.why.renders_running_group", { running, cap_n: capN }) };
      }
      const cur = /** @type {RenderAllowanceRow | null} */ (this.#one(`SELECT * FROM render_allowance WHERE day = ?`, day));
      const spent = cur ? cur.spent_ms : 0;
      const reserved = cur ? (cur.reserved_ms || 0) : 0;
      /** @param {string | null} why @returns {RenderAdmission} */
      const defer = (why) => {
        if (cur) this.#sql.exec(`UPDATE render_allowance SET deferred = deferred + 1, last_at = ? WHERE day = ?`, now, day);
        else this.#sql.exec(`INSERT INTO render_allowance (day, spent_ms, reserved_ms, renders, deferred, last_at) VALUES (?, 0, 0, 0, 1, ?)`, day, now);
        return { state: "deferred", day, spent_ms: spent, reserved_ms: reserved, reserve_ms: reserve,
                 allowance_ms: allowance, deferred: (cur ? cur.deferred : 0) + 1, renders: cur ? cur.renders : 0, why };
      };
      /* A CALLER THAT OFFERS NO RESERVATION IS DEFERRED, NOT ADMITTED: a fence a caller can switch off by omission
         is no fence. */
      if (!(reserve > 0)) return defer("no reservation was offered, and an unreserved admission is the overrun D-492 closed");
      if (spent + reserved + reserve > allowance) return defer(null);
      if (cur) this.#sql.exec(`UPDATE render_allowance SET renders = renders + 1, reserved_ms = reserved_ms + ?, last_at = ? WHERE day = ?`, reserve, now, day);
      else this.#sql.exec(`INSERT INTO render_allowance (day, spent_ms, reserved_ms, renders, deferred, last_at) VALUES (?, 0, ?, 1, 0, ?)`, day, reserve, now);
      const slot = crypto.randomUUID();
      this.#sql.exec(`INSERT INTO render_slots (slot, admitted_at, expires_ms) VALUES (?, ?, ?)`,
                     slot, now, (Number.isFinite(nowMs) ? nowMs : this.#instant()) + reserve);
      return { state: "admitted", day, spent_ms: spent, reserved_ms: reserved + reserve, reserve_ms: reserve,
               allowance_ms: allowance, renders: (cur ? cur.renders : 0) + 1, deferred: cur ? cur.deferred : 0,
               slot, cap: capN };
    });
  }

  /** R40. Frees the slot on every path; adds the REPORTED browser time and releases at most the reservation still
   *  held (never below zero). AN UNREPORTED RENDER STAYS CHARGED: it may have burned any time up to its
   *  reservation, so the reservation is kept for the day, which under-uses the allowance and cannot overrun.
   *  @param {RenderSpendArgs} [args] @returns {RenderSpent} */
  renderSpend({ ms, releaseMs = 0, slot = null, at = null } = {}) {
    return this.#tx(() => {
      if (typeof slot === "string" && slot) this.#sql.exec(`DELETE FROM render_slots WHERE slot = ?`, slot);
      const now = at || stampSecond(this.#instant());
      const day = now.slice(0, 10);
      const n = typeof ms === "number" && Number.isFinite(ms) && ms >= 0 ? Math.ceil(ms) : null;
      const rel = Number.isFinite(Number(releaseMs)) ? Math.max(0, Math.ceil(Number(releaseMs))) : 0;
      const cur = /** @type {RenderAllowanceRow | null} */ (this.#one(`SELECT * FROM render_allowance WHERE day = ?`, day));
      if (n === null)
        return { day, spent_ms: cur ? cur.spent_ms : 0, reserved_ms: cur ? (cur.reserved_ms || 0) : 0, released_ms: 0,
                 why: say("capture.why.renderer_reported_elapsed") };
      const held = cur ? (cur.reserved_ms || 0) : 0;
      const released = Math.min(held, rel);
      if (cur) this.#sql.exec(`UPDATE render_allowance SET spent_ms = spent_ms + ?, reserved_ms = ?, last_at = ? WHERE day = ?`,
                              n, held - released, now, day);
      else this.#sql.exec(`INSERT INTO render_allowance (day, spent_ms, reserved_ms, renders, deferred, last_at) VALUES (?, ?, 0, 0, 0, ?)`, day, n, now);
      return { day, spent_ms: (cur ? cur.spent_ms : 0) + n, reserved_ms: held - released, released_ms: released };
    });
  }

  /* ==================================================================== *
   * Links (R27) and the host's chrome (R28, R29)
   * ==================================================================== */

  /** R27: what `recordLinks` is handed: the capture and its bundle, when it was captured (none is now), and its links, each
   *  read by its fields (`address_norm` required; one without it is skipped).
   *  @typedef {{sourceCapture?: SqlBinding, sourceBundle?: SqlBinding, capturedAt?: SqlBinding, links?: Iterable<unknown>}} RecordLinksArgs */
  /** R28: what one capture contributed to its hosts' chrome. @typedef {{observed: number, chrome_links: number}} ChromeDerived */
  /** R27: the links filed, or none for no capture named.
   *  @typedef {{recorded: 0} | {recorded: number, source_capture: SqlBinding, site_chrome: ChromeDerived}} RecordedLinks */

  /** R27. File the links a captured document made. Replaces this capture's rows rather than appending: a
   *  capture's own links are a property of its bytes. A link carries `chrome: true` with its `chrome_basis` when
   *  it sat in a chrome region (containment, D-340); whether it IS the site's chrome is decided by recurrence
   *  (R28), re-derived here for this capture in the same write. A row filed again keeps the instant it was FIRST
   *  filed (R57: `first_seen` is a read contract, and a continuation re-files every link of its page).
   *  @param {RecordLinksArgs} [args] @returns {RecordedLinks} */
  recordLinks({ sourceCapture, sourceBundle = null, capturedAt, links = [] } = {}) {
    return this.#tx(() => {
      if (!sourceCapture) return { recorded: 0 };
      const now = stampSecond(this.#instant());
      /* Filed in place: a row this capture already holds is updated and keeps `first_seen`, a new one takes now, and
         the rows the new set no longer names are removed after. The first of two links with one key is the one kept. */
      /** @type {Set<string>} */
      const kept = new Set();
      let n = 0;
      for (const l of links) {
        /* address_norm is required; citation_norm falls back to it for a link that names no element. */
        if (!l || !isFields(l) || !l.address_norm) continue;
        n++;
        const ref = String(l.ref || l.address), citation = l.citation_norm || l.address_norm;
        const key = JSON.stringify([ref, citation]);
        if (kept.has(key)) continue;
        kept.add(key);
        this.#sql.exec(
          `INSERT INTO links (source_bundle, source_capture, link_ref, address, address_norm,
             citation_norm, fragment, partition, origin, chrome, chrome_basis, captured_at, first_seen)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(source_capture, link_ref, citation_norm) DO UPDATE SET source_bundle = excluded.source_bundle,
             address = excluded.address, address_norm = excluded.address_norm, fragment = excluded.fragment,
             partition = excluded.partition, origin = excluded.origin, chrome = excluded.chrome,
             chrome_basis = excluded.chrome_basis, captured_at = excluded.captured_at`,
          sourceBundle, sourceCapture, ref, l.address || l.address_norm,
          l.address_norm, citation, l.fragment || null,
          l.type || "deferred", l.origin || null, l.chrome ? 1 : 0,
          l.chrome ? (String(l.chrome_basis || "") || null) : null, capturedAt || now, now);
      }
      this.#sql.exec(
        `DELETE FROM links WHERE source_capture = ? AND NOT EXISTS (SELECT 1 FROM json_each(?) k
           WHERE json_extract(k.value, '$[0]') = links.link_ref AND json_extract(k.value, '$[1]') = links.citation_norm)`,
        sourceCapture, `[${[...kept].join(",")}]`);
      const chrome = this.#chromeDeriveCapture(sourceCapture, now);
      return { recorded: n, source_capture: sourceCapture, site_chrome: chrome };
    });
  }

  /** R27: one link a source made, as `linksTo` lists it.
   *  @typedef {{source_capture: string, source_bundle: string | null, link_ref: string, partition: string, fragment: string | null,
   *             citation_norm: string, captured_at: string}} LinkSourceRow */
  /** R27, N90: what `linksTo` is handed: the address, the viewer, and the page (`limit`, read as `limitOf` reads it; `after`, a cursor
   *  it answered). @typedef {{address_norm?: SqlBinding, viewer?: Viewer, limit?: unknown, after?: unknown}} LinksToArgs */
  /** R27: the sources that point at an address, a page of them.
   *  @typedef {{address_norm: SqlBinding, count: number, sources: LinkSourceRow[], elements: Array<string | null>, limit: number,
   *             truncated: boolean, next: string | null}} LinksTo */

  /** R27, D-701, N90. Everything that points AT an address, matched on the RESOURCE key so the citations of its
   *  sections are found too. Only sources the viewer may see, at most `limit` in (source, citation) order, paged by
   *  `after`; `count` and `elements` are of the rows listed.
   *  @param {LinksToArgs} [args] @returns {LinksTo | BadCursor} */
  linksTo({ address_norm, viewer = undefined, limit = null, after = null } = {}) {
    const seen = this.#captureGate("l.source_capture", viewer);
    const cap = limitOf(limit);
    const from = after ? keyOf(after, 3) : ["", "", ""];
    if (!from) return badCursor();
    const found = /** @type {LinkSourceRow[]} */ (this.#rows(
      `SELECT l.source_capture, l.source_bundle, l.link_ref, l.partition, l.fragment, l.citation_norm, l.captured_at
         FROM links l WHERE l.address_norm = ? AND (l.source_capture, l.citation_norm, l.link_ref) > (?, ?, ?) AND (${seen.sql})
        ORDER BY l.source_capture, l.citation_norm, l.link_ref LIMIT ?`, address_norm, ...from, ...seen.args, cap + 1));
    const rows = found.slice(0, cap), last = rows[rows.length - 1];
    const truncated = found.length > cap;
    return { address_norm, count: rows.length, sources: rows,
             elements: [...new Set(rows.map((r) => r.fragment).filter(Boolean))], limit: cap, truncated,
             next: truncated && last ? cursorOf([last.source_capture, last.citation_norm, last.link_ref]) : null };
  }

  /** R27: a row of `links`.
   *  @typedef {{source_bundle: string | null, source_capture: string, link_ref: string, address: string, address_norm: string,
   *             citation_norm: string, fragment: string | null, partition: string, origin: string | null, chrome: number,
   *             chrome_basis: string | null, captured_at: string, first_seen: string}} LinkRow */
  /** R27 (N133): one row of the bounded read of a target's direct captures: the count (`n`), or one of the captures the
   *  verdict turns on (provenance R48's read contract). @typedef {{k: "n", capture_sha: null, first_retrieved: null, last_retrieved: null, observations: number}
   *    | {k: "bracket" | "before" | "after" | "self", capture_sha: string, first_retrieved: string, last_retrieved: string, observations: number}} TargetCaptureRow */
  /** R27: one of a target's captures, as a verdict picks it.
   *  @typedef {{capture_sha: string, first_retrieved: string, last_retrieved: string, observations: number}} PickedCapture */
  /** @typedef {"contemporaneous" | "superseded" | "undetermined"} LinkVerdict */
  /** R27: the links of each partition, by partition. @typedef {{linked: number, offsite: number, intra: number, anchor: number, refused: number, [partition: string]: number}} LinkTally */
  /** @typedef {{contemporaneous: number, superseded: number, undetermined: number}} LinkVerdictTally */
  /** R27: one link resolved: one not deferred answers its partition, one whose target the record does not hold `offsite`,
   *  and one that resolves `linked` with its verdict.
   *  @typedef {(LinkRow & {resolution: string, verdict: null, basis?: string})
   *    | (LinkRow & {resolution: "linked", verdict: LinkVerdict, basis: string, detail: string | null, target_capture: string | null,
   *       target_bundle: string | null, target_retrieved: string | null, target_last_seen: string | null, target_captures: number})} ResolvedLink */
  /** R27, N90: what `resolveLinks` is handed: the capture, the instant read when its links carry none, the viewer and the page.
   *  @typedef {{sourceCapture?: SqlBinding, at?: string | null, viewer?: Viewer, limit?: unknown, after?: unknown}} ResolveLinksArgs */
  /** R27: a capture's links resolved: none listed, or the page with its tallies.
   *  @typedef {{sourceCapture: SqlBinding, resolved: 0, links: ResolvedLink[], limit: number | null, truncated: boolean, next: string | null}
   *    | {sourceCapture: SqlBinding, resolved: number, at: string, tally: LinkTally, verdicts: LinkVerdictTally, links: ResolvedLink[],
   *       limit: number | null, truncated: boolean, next: string | null, note: string}} ResolvedLinks */

  /** R27. Resolve a capture's links against the record, with a contemporaneity verdict for each that resolves:
   *  is the capture the record holds of the target the version the source pointed at on the day the source was
   *  captured? Three values, because the question is usually unanswerable and a binary scheme would sort every
   *  unanswerable case into one bucket or the other. The strongest evidence is two captures of the target
   *  BRACKETING the source's retrieval whose bytes hash equal. D-96: the bracket reads DIRECT receipts only.
   *  D-701: a source the viewer may not see answers as a capture the record does not hold, and a target capture
   *  the viewer may not see is filtered out BEFORE the bracket. N90: through the op, at most `limit` links in
   *  (citation, ref) order, paged by `after`, the tally and verdicts being of the links listed; an in-process caller
   *  that passes no `limit` (connections' projection, which must see every link) is answered whole, `limit: null`.
   *  @param {ResolveLinksArgs} [args] @returns {ResolvedLinks | BadCursor} */
  resolveLinks({ sourceCapture, at = null, viewer = undefined, limit = null, after = null } = {}) {
    const src = this.#captureGate("l.source_capture", viewer);
    const cap = limit == null ? null : limitOf(limit);
    /* In process with no `limit`, every link: a bound of Infinity, which SQLite spells `LIMIT -1`. */
    const bound = cap ?? Infinity;
    const window = Number.isFinite(bound) ? bound + 1 : -1;
    const from = after ? keyOf(after, 2) : ["", ""];
    if (!from) return badCursor();
    const found = /** @type {LinkRow[]} */ (this.#rows(
      `SELECT l.* FROM links l WHERE l.source_capture = ? AND (l.citation_norm, l.link_ref) > (?, ?) AND (${src.sql})
        ORDER BY l.citation_norm, l.link_ref LIMIT ?`, sourceCapture, ...from, ...src.args, window));
    const truncated = found.length > bound;
    const rows = found.slice(0, bound), last = rows[rows.length - 1];
    const next = truncated && last ? cursorOf([last.citation_norm, last.link_ref]) : null;
    const first = rows[0];
    if (!first) return { sourceCapture, resolved: 0, links: [], limit: cap, truncated, next };
    /* N133: the source's retrieval instant, spelled whole-second UTC as the receipts are (provenance R48), so the
       bracket is decided in SQL by comparing text. */
    const T = stampSecond(Date.parse(first.captured_at) || Date.parse(at || "") || this.#instant());
    /** @type {ResolvedLink[]} */
    const out = [];
    /** @type {LinkTally} */
    const tally = { linked: 0, offsite: 0, intra: 0, anchor: 0, refused: 0 };
    /** @type {LinkVerdictTally} */
    const verdicts = { contemporaneous: 0, superseded: 0, undetermined: 0 };
    const tgt = this.#captureGate("cl.capture_sha", viewer);
    for (const r of rows) {
      if (r.partition !== "deferred") {
        tally[r.partition] = (tally[r.partition] || 0) + 1;
        out.push({ ...r, resolution: r.partition, verdict: null });
        continue;
      }
      /* N133: a BOUNDED read per link. The target's direct captures the viewer may see are never read whole: SQL
         answers their count and the at most four captures the verdict turns on, each one row: the first capture
         (by first retrieval) seen more than once across T (`bracket`), the last whose last sighting is at or
         before T (`before`), the first whose first sighting is at or after T (`after`), and the source's own. */
      const found = /** @type {TargetCaptureRow[]} */ (this.#rows(
        `WITH c AS (SELECT cl.capture_sha, cl.first_retrieved, cl.last_retrieved, cl.observations FROM captured_locators cl
                     WHERE cl.address_norm = ? AND cl.via = 'direct' AND (${tgt.sql}))
         SELECT 'n' AS k, NULL AS capture_sha, NULL AS first_retrieved, NULL AS last_retrieved, COUNT(*) AS observations FROM c
         UNION ALL SELECT * FROM (SELECT 'bracket', * FROM c WHERE first_retrieved <= ? AND last_retrieved >= ? AND observations > 1
                                  ORDER BY first_retrieved, capture_sha LIMIT 1)
         UNION ALL SELECT * FROM (SELECT 'before', * FROM c WHERE last_retrieved <= ? ORDER BY first_retrieved DESC, capture_sha DESC LIMIT 1)
         UNION ALL SELECT * FROM (SELECT 'after', * FROM c WHERE first_retrieved >= ? ORDER BY first_retrieved, capture_sha LIMIT 1)
         UNION ALL SELECT * FROM (SELECT 'self', * FROM c WHERE capture_sha = ? LIMIT 1)`,
        r.address_norm, ...tgt.args, T, T, T, T, sourceCapture));
      /** @param {"bracket" | "before" | "after" | "self"} k @returns {PickedCapture | null} */
      const pick1 = (k) => { const x = found.find((f) => f.k === k); return x && x.k !== "n" ? { capture_sha: x.capture_sha,
        first_retrieved: x.first_retrieved, last_retrieved: x.last_retrieved, observations: x.observations } : null; };
      const count = Number(found.find((f) => f.k === "n")?.observations || 0);
      if (!count) {
        tally.offsite++;
        out.push({ ...r, resolution: "offsite", verdict: null, basis: say("capture.basis.record_holds_capture") });
        continue;
      }
      tally.linked++;
      const bracket = pick1("bracket"), before = pick1("before"), after = pick1("after");
      /* D-57: A SELF-REFERENCE, AND ONE CAPTURE ON BOTH SIDES, ARE NOT A CHANGE. A page that links to itself finds
         its OWN capture among the target's, retrieved at exactly T, so it is both the last capture at-or-before T
         and the first at-or-after it; stated for what it is (a fourth basis, never a fourth verdict). */
      const selfCap = pick1("self");
      const oneCapture = !!(before && after && before.capture_sha === after.capture_sha);
      /** @type {LinkVerdict} */
      let verdict;
      /** @type {string} */
      let basis;
      /** @type {string | null} */
      let detail = null;
      /** @type {PickedCapture | null} */
      let pick = null;
      if (bracket && bracket.capture_sha === sourceCapture) {
        verdict = "contemporaneous"; pick = bracket;
        basis = say("capture.basis.link_points_document");
        detail = `self-reference: ${bracket.capture_sha.slice(0, 12)}, observed ${bracket.observations} times `
               + `between ${bracket.first_retrieved} and ${bracket.last_retrieved}`;
      } else if (bracket) {
        verdict = "contemporaneous"; pick = bracket;
        basis = say("capture.basis.bytes_seen_served");
        detail = `observed ${bracket.observations} times between ${bracket.first_retrieved} and ${bracket.last_retrieved}`;
      } else if (selfCap && oneCapture && before && before.capture_sha === sourceCapture) {
        verdict = "undetermined"; pick = selfCap;
        basis = say("capture.basis.link_points_document_itself");
        detail = `self-reference: ${selfCap.capture_sha.slice(0, 12)} retrieved ${selfCap.first_retrieved}`;
      } else if (oneCapture && before) {
        verdict = "undetermined"; pick = before;
        basis = say("capture.basis.record_holds_capture_target");
        detail = `one capture: ${before.capture_sha.slice(0, 12)} retrieved ${before.first_retrieved}`;
      } else if (before && after) {
        verdict = "undetermined"; pick = before;
        basis = say("capture.basis.target_changed_somewhere");
        detail = `bracketing captures differ: ${before.capture_sha.slice(0, 12)} last seen ${before.last_retrieved}, `
               + `${after.capture_sha.slice(0, 12)} first seen ${after.first_retrieved}`;
      } else if (!before && after) {
        verdict = "superseded"; pick = after;
        basis = say("capture.basis.capture_target_postdates");
      } else {
        verdict = "undetermined"; pick = before;
        basis = say("capture.basis.record_captures_target");
      }
      verdicts[verdict]++;
      const reg = pick ? /** @type {{bundle_id: string} | null} */ (this.#one(`SELECT bundle_id FROM register WHERE capture_sha = ?`, pick.capture_sha)) : null;
      out.push({ ...r, resolution: "linked", verdict, basis, detail,
                 target_capture: pick ? pick.capture_sha : null,
                 target_bundle: reg ? reg.bundle_id : null,
                 target_retrieved: pick ? pick.first_retrieved : null,
                 target_last_seen: pick ? pick.last_retrieved : null,
                 target_captures: count });
    }
    return { sourceCapture, resolved: out.length, at: first.captured_at, tally, verdicts, links: out,
      limit: cap, truncated, next,
      note: say("capture.note.undetermined_resting_state") };
  }

  /** R27: a row of `link_verdicts`.
   *  @typedef {{source_capture: string, address_norm: string, verdict: string, basis: string, target_bundle: string | null,
   *             target_capture: string | null, at: string, detail: string | null}} LinkVerdictRow */
  /** R27: what `recordLinkVerdict` is handed, each value stored as given (`at` none is now; `limit` as `limitOf` reads it).
   *  @typedef {{sourceCapture?: SqlBinding, addressNorm?: SqlBinding, verdict?: SqlBinding, basis?: SqlBinding, targetBundle?: SqlBinding,
   *             targetCapture?: SqlBinding, detail?: SqlBinding, at?: SqlBinding, limit?: unknown}} RecordLinkVerdictArgs */
  /** R27: the link's verdict history after the append, newest `limit`, oldest first.
   *  @typedef {{current: LinkVerdictRow | null, history: LinkVerdictRow[], changed: boolean, total: number, limit: number, truncated: boolean}} LinkVerdictHistory */

  /** R27. Append a verdict, never an update: a verdict that changed is a fact about the record. N90: the history
   *  answered is the newest `limit` verdicts, oldest first, with the `total` and whether it was cut.
   *  @param {RecordLinkVerdictArgs} [args] @returns {LinkVerdictHistory} */
  recordLinkVerdict({ sourceCapture, addressNorm, verdict, basis, targetBundle = null, targetCapture = null, detail = null,
                      at = null, limit = null } = {}) {
    return this.#tx(() => {
      const now = at || stampSecond(this.#instant());
      this.#sql.exec(
        `INSERT INTO link_verdicts (source_capture, address_norm, verdict, basis, target_bundle, target_capture, at, detail)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
        sourceCapture, addressNorm, verdict, basis, targetBundle, targetCapture, now, detail);
      const cap = limitOf(limit);
      const total = Number(/** @type {CaptureCountRow} */ (this.#one(`SELECT COUNT(*) AS n FROM link_verdicts WHERE source_capture = ? AND address_norm = ?`,
                                     sourceCapture, addressNorm)).n);
      const found = /** @type {LinkVerdictRow[]} */ (this.#rows(`SELECT * FROM link_verdicts WHERE source_capture = ? AND address_norm = ? ORDER BY at DESC LIMIT ?`,
                               sourceCapture, addressNorm, cap + 1));
      const history = found.slice(0, cap).reverse();
      return { current: history[history.length - 1] || null, history, changed: total > 1, total, limit: cap,
               truncated: found.length > cap };
    });
  }

  /* ---- R28, R29: the host's chrome, derived per HOST ---- */

  /** R28: a host and page a capture is on record at, first and last retrieved there.
   *  @typedef {{host: string, page: string, first: string, last: string}} ChromePage */
  /** R28: a host's navigation as one fingerprint names it. @typedef {{host: string, fingerprint: string}} ChromeKey */

  /** The hosts and pages a capture is on record at. DIRECT receipts only: an archive capture's retrieval date is
   *  when WE asked the archive, not when the site served that navigation.
   *  @param {SqlBinding} sourceCapture @returns {ChromePage[]} */
  #chromePagesOf(sourceCapture) {
    /** @type {ChromePage[]} */
    const out = [];
    for (const r of /** @type {Array<{address_norm: string, first_retrieved: string, last_retrieved: string}>} */ (this.#rows(
      `SELECT address_norm, MIN(first_retrieved) AS first_retrieved, MAX(last_retrieved) AS last_retrieved
         FROM captured_locators WHERE capture_sha = ? AND via = 'direct' GROUP BY address_norm`, sourceCapture))) {
      const host = URL.canParse(r.address_norm) ? new URL(r.address_norm).hostname.toLowerCase() : null;
      if (host) out.push({ host, page: r.address_norm, first: r.first_retrieved, last: r.last_retrieved });
    }
    return out;
  }

  /** One capture's contribution: for each host and page it is on record at, the set of contained chrome addresses
   *  it carried, fingerprinted. A capture that carried NO chrome contributes nothing: a page with no <nav> says
   *  nothing about the site's navigation. Then every touched host's classification is judged again (R28).
   *  @param {SqlBinding} sourceCapture @param {string} at @returns {ChromeDerived} */
  #chromeDeriveCapture(sourceCapture, at) {
    const pages = this.#chromePagesOf(sourceCapture);
    /** @type {Map<string, ChromeKey>} */
    const touched = new Map();
    const hosts = new Set(pages.map((p) => p.host));
    for (const old of /** @type {ChromeKey[]} */ (this.#rows(`SELECT host, fingerprint FROM site_chrome_refs WHERE source_capture = ?`, sourceCapture))) {
      touched.set(`${old.host}\u0000${old.fingerprint}`, old); hosts.add(old.host);
    }
    this.#sql.exec(`DELETE FROM site_chrome_refs WHERE source_capture = ?`, sourceCapture);
    /* Anchors excluded: a skip-link points into THIS page, so its address differs page to page. */
    const chromeRows = /** @type {Array<{address_norm: string, chrome_basis: string | null}>} */ (this.#rows(
      `SELECT DISTINCT address_norm, chrome_basis FROM links WHERE source_capture = ? AND chrome = 1 AND partition <> 'anchor'`,
      sourceCapture));
    const links = [...new Set(chromeRows.map((r) => r.address_norm))].sort();
    const basis = [...new Set(chromeRows.map((r) => r.chrome_basis).filter(Boolean))].sort();
    let observed = 0;
    if (links.length) {
      const fingerprint = Capture.#fingerprintOf(links);
      for (const p of pages) {
        this.#sql.exec(
          `INSERT INTO site_chrome_refs (host, source_capture, page, first_observed, last_observed, fingerprint, basis)
           VALUES (?, ?, ?, ?, ?, ?, ?)`, p.host, sourceCapture, p.page, p.first, p.last, fingerprint,
          `containment: ${basis.length ? basis.join(", ") : "chrome region not recorded"}`);
        this.#sql.exec(
          `INSERT INTO site_chrome (host, fingerprint, links, first_observed, last_observed, captures)
           VALUES (?, ?, ?, ?, ?, 0) ON CONFLICT(host, fingerprint) DO NOTHING`,
          p.host, fingerprint, JSON.stringify(links), p.first, p.last);
        touched.set(`${p.host}\u0000${fingerprint}`, { host: p.host, fingerprint });
        observed++;
      }
    }
    for (const { host, fingerprint } of touched.values()) {
      const agg = /** @type {{f: string | null, l: string | null, n: number} | null} */ (this.#one(`SELECT MIN(first_observed) AS f, MAX(last_observed) AS l, COUNT(*) AS n
                               FROM site_chrome_refs WHERE host = ? AND fingerprint = ?`, host, fingerprint));
      if (!agg || !agg.n) this.#sql.exec(`DELETE FROM site_chrome WHERE host = ? AND fingerprint = ?`, host, fingerprint);
      else this.#sql.exec(`UPDATE site_chrome SET first_observed = ?, last_observed = ?, captures = ? WHERE host = ? AND fingerprint = ?`,
                          agg.f, agg.l, agg.n, host, fingerprint);
    }
    for (const h of hosts) this.#judgeChrome(h, at);
    return { observed, chrome_links: links.length };
  }

  /* A deterministic digest of the sorted address set (FNV-1a over UTF-16, 64 bits as two halves): the fingerprint
     names a navigation, it is not evidence, so a synchronous digest is enough and keeps the write transactional. */
  /** @param {string[]} list @returns {string} */
  static #fingerprintOf(list) {
    const s = list.join("\n");
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
    }
    return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
  }

  /** R28. A contained address is the site's chrome only when it recurred on TWO OR MORE distinct pages of the host;
   *  contained on one page it reads `undetermined`, never lost. Recorded with its basis and the date judged, and
   *  judged again whenever the host is observed: always reclassifiable, never a deletion of the link.
   *  @param {string} host @param {string} at @returns {void} */
  #judgeChrome(host, at) {
    /** @type {Map<string, Set<string>>} */
    const pagesOf = new Map();
    for (const r of /** @type {Array<{page: string, fingerprint: string}>} */ (this.#rows(`SELECT page, fingerprint FROM site_chrome_refs WHERE host = ?`, host))) {
      const rec = /** @type {{links: string} | null} */ (this.#one(`SELECT links FROM site_chrome WHERE host = ? AND fingerprint = ?`, host, r.fingerprint));
      /* the chrome addresses this module wrote, as JSON */
      const addresses = /** @type {string[]} */ (JSON.parse((rec && rec.links) || "[]"));
      for (const a of addresses) {
        if (!pagesOf.has(a)) pagesOf.set(a, new Set());
        pagesOf.get(a)?.add(r.page);
      }
    }
    this.#sql.exec(`DELETE FROM link_chrome WHERE host = ?`, host);
    for (const [a, pages] of pagesOf) {
      const n = pages.size;
      this.#sql.exec(`INSERT INTO link_chrome (host, address_norm, state, pages, basis, at) VALUES (?, ?, ?, ?, ?, ?)`,
        host, a, n >= 2 ? "chrome" : "undetermined", n,
        n >= 2 ? localize("capture.index.contained_in_a_chrome_region", "contained in a chrome region and recurred on {n} distinct pages of {host}", { n: String(n), host: String(host) })
               : localize("capture.index.contained_in_a_chrome_region_2", "contained in a chrome region on one page of {host} only: whether it is the site's navigation or that page's own is undetermined until another page of the host carries it", { host: String(host) }), at || stampSecond(this.#instant()));
    }
  }

  /** R28: a row of `link_chrome`, a host's contained link as judged.
   *  @typedef {{address_norm: string, state: string, pages: number, basis: string, at: string}} LinkChromeRow */
  /** R28, N90: what `chromeOf` is handed: the host (read as text) and the page (`limit` as `limitOf` reads it; `after`, a cursor it
   *  answered). @typedef {{host?: unknown, limit?: unknown, after?: unknown}} ChromeOfArgs */
  /** R28: a host's contained links, a page of them.
   *  @typedef {{host: string, links: LinkChromeRow[], limit: number, truncated: boolean, next: string | null}} ChromeOfPage */

  /** R28, N90. The standing classification of a host's contained links, with basis and date: at most `limit` in
   *  address order, paged by `after`.
   *  @param {ChromeOfArgs} [args] @returns {ChromeOfPage | BadCursor} */
  chromeOf({ host, limit = null, after = null } = {}) {
    const h = String(host || "").trim().toLowerCase();
    const cap = limitOf(limit);
    const from = after ? keyOf(after, 1) : [""];
    if (!from) return badCursor();
    const found = /** @type {LinkChromeRow[]} */ (this.#rows(`SELECT address_norm, state, pages, basis, at FROM link_chrome WHERE host = ? AND address_norm > ?
                                ORDER BY address_norm LIMIT ?`, h, from[0], cap + 1));
    const links = found.slice(0, cap), truncated = found.length > cap;
    return { host: h, links, limit: cap, truncated,
             next: truncated ? cursorOf([/** @type {LinkChromeRow} */ (links[links.length - 1]).address_norm]) : null };
  }

  /** R29: what `deriveSiteChrome` is handed: the host (read as text), `limit` read as a number, and `after` the last capture of
   *  the page before (read as text). @typedef {{host?: unknown, limit?: unknown, after?: unknown}} DeriveSiteChromeArgs */
  /** R29: the page of a host's captures re-derived, `partial` while more remain; none for no host.
   *  @typedef {{host: null, captures: 0, derived: string[], limit: number, truncated: false, next: null}
   *    | {host: string, captures: number, derived: string[], limit: number, truncated: boolean, next: string | null, partial?: string}} SiteChromeDerived */

  /** R29. Regenerate a host's chrome by SCAN, which is what makes it derived: everything recomputed from `links`
   *  and the receipts. Bounded and paged: the first page (no `after`) clears the host's derived rows; each page
   *  re-derives up to `limit` captures in capture-sha order and says whether more remain.
   *  @param {DeriveSiteChromeArgs} [args] @returns {SiteChromeDerived} */
  deriveSiteChrome({ host, limit = null, after = null } = {}) {
    return this.#tx(() => {
      const h = String(host || "").trim().toLowerCase();
      const asked = Number(limit);
      const cap = Number.isFinite(asked) && asked > 0 ? Math.min(2000, Math.floor(asked)) : 500;
      if (!h) return { host: null, captures: 0, derived: [], limit: cap, truncated: false, next: null };
      const from = String(after || "");
      if (!from) for (const t of ["site_chrome_refs", "site_chrome", "link_chrome"]) this.#sql.exec(`DELETE FROM ${t} WHERE host = ?`, h);
      const found = /** @type {Array<{capture_sha: string}>} */ (this.#rows(
        `SELECT DISTINCT capture_sha FROM captured_locators
          WHERE via = 'direct' AND capture_sha > ? AND (substr(address_norm, 1, ?) = ? OR substr(address_norm, 1, ?) = ?)
          ORDER BY capture_sha LIMIT ?`,
        from, `https://${h}/`.length, `https://${h}/`, `http://${h}/`.length, `http://${h}/`, cap + 1));
      const page = found.slice(0, cap);
      const at = stampSecond(this.#instant());
      for (const r of page) this.#chromeDeriveCapture(r.capture_sha, at);
      const truncated = found.length > cap;
      return { host: h, captures: page.length, derived: page.map((r) => r.capture_sha), limit: cap, truncated,
               next: truncated ? /** @type {{capture_sha: string}} */ (page[page.length - 1]).capture_sha : null,
               ...(truncated ? { partial: "more captures of this host remain: its chrome is PARTIAL until the page naming `next` is derived" } : {}) };
    });
  }

  /** R29: what `navChanges` is handed: the host (read as text), `limit` read as a number, and the viewer.
   *  @typedef {{host?: unknown, limit?: unknown, viewer?: Viewer}} NavChangesArgs */
  /** R28: a row of `site_chrome_refs`, one page of a host a capture carried a navigation on.
   *  @typedef {{source_capture: string, page: string, first_observed: string, last_observed: string, fingerprint: string, basis: string}} ChromeRefRow */
  /** R29: one observation as a change names it.
   *  @typedef {{source_capture: string, page: string, first_observed: string, last_observed: string, fingerprint: string}} NavObservation */
  /** R29: one navigation (fingerprint) and the observations that carried it.
   *  @typedef {{fingerprint: string, links: string[] | undefined, captures: number, first_observed: string | undefined,
   *             last_observed: string | undefined}} NavRecord */
  /** R29: one adjacent pair of observations whose navigation differs.
   *  @typedef {{from: NavObservation, to: NavObservation, lost: string[], gained: string[], same_page: boolean}} NavChange */
  /** R29: a chrome link a later observation no longer carried.
   *  @typedef {{address_norm: string, recurred_on: number, last_carried: NavObservation, first_missing: NavObservation,
   *             same_page: boolean, seen_again_at: string | null}} NavLost */
  /** R29: a contained link carried on one page only, gone from a later observation.
   *  @typedef {{address_norm: string, recurred_on: number, last_carried: NavObservation, first_missing: NavObservation,
   *             chrome: "undetermined", why: string}} NavUndetermined */
  /** R29: how a host's navigation changed between the observations the viewer may see.
   *  @typedef {{host: string, observations: number, limit: number, truncated: boolean, records: NavRecord[],
   *             sequence: Array<NavObservation & {basis: string}>, changes: NavChange[], lost: NavLost[],
   *             undetermined: NavUndetermined[], note: string}} NavChanges */

  /** R29, D-701. THE PER-HOST READ: how a host's navigation changed between captures. Observations (only those the
   *  viewer may see, before anything is ordered, cut or counted) are ordered by when each was first seen; each
   *  adjacent pair is compared. A contained link the earlier carried and the later did not is LOST only when it is
   *  the site's chrome (R28: it recurred on two or more distinct pages among the visible observations); one carried
   *  on one page only is `undetermined`, with its reason, never lost.
   *  @param {NavChangesArgs} [args] @returns {NavChanges} */
  navChanges({ host, limit = null, viewer = undefined } = {}) {
    const h = String(host || "").trim().toLowerCase();
    const asked = Number(limit);
    const cap = Number.isFinite(asked) && asked > 0 ? Math.min(500, Math.floor(asked)) : 200;
    const seen = this.#captureGate("s.source_capture", viewer);
    const found = /** @type {ChromeRefRow[]} */ (this.#rows(
      `SELECT s.source_capture, s.page, s.first_observed, s.last_observed, s.fingerprint, s.basis
         FROM site_chrome_refs s WHERE s.host = ? AND (${seen.sql})
        ORDER BY s.first_observed DESC, s.source_capture DESC LIMIT ?`, h, ...seen.args, cap + 1));
    const seq = found.slice(0, cap).reverse();
    const fps = [...new Set(seq.map((o) => o.fingerprint))];
    /** @type {Map<string, string[]>} each navigation's chrome addresses, as this module wrote them (JSON) */
    const linksOf = new Map(fps.map((f) => [f, /** @type {string[]} */ (JSON.parse(/** @type {{links: string} | null | undefined} */ (
      this.#one(`SELECT links FROM site_chrome WHERE host = ? AND fingerprint = ?`, h, f))?.links || "[]"))]));
    const records = fps.map((f) => {
      const mine = seq.filter((o) => o.fingerprint === f);
      return { fingerprint: f, links: linksOf.get(f), captures: mine.length,
               first_observed: mine.map((o) => o.first_observed).sort()[0],
               last_observed: mine.map((o) => o.last_observed).sort().pop() };
    });
    /* Every observation's fingerprint is one of `fps`, so each has its navigation in `linksOf`. */
    /** @param {string} a @returns {Set<string>} */
    const pagesCarrying = (a) => new Set(seq.filter((o) => /** @type {string[]} */ (linksOf.get(o.fingerprint)).includes(a)).map((o) => o.page));
    /** @param {ChromeRefRow} o @returns {NavObservation} */
    const obs = (o) => ({ source_capture: o.source_capture, page: o.page, first_observed: o.first_observed,
                          last_observed: o.last_observed, fingerprint: o.fingerprint });
    const changes = /** @type {NavChange[]} */ ([]), lost = /** @type {NavLost[]} */ ([]), undetermined = /** @type {NavUndetermined[]} */ ([]);
    for (let i = 1; i < seq.length; i++) {
      const a = /** @type {ChromeRefRow} */ (seq[i - 1]), b = /** @type {ChromeRefRow} */ (seq[i]);
      if (a.fingerprint === b.fingerprint) continue;
      const A = new Set(linksOf.get(a.fingerprint)), B = new Set(linksOf.get(b.fingerprint));
      const gone = [...A].filter((x) => !B.has(x)).sort();
      const came = [...B].filter((x) => !A.has(x)).sort();
      changes.push({ from: obs(a), to: obs(b), lost: gone, gained: came, same_page: a.page === b.page });
      for (const address_norm of gone) {
        const pages = pagesCarrying(address_norm);
        if (pages.size >= 2) {
          const again = seq.filter((o) => o.last_observed > b.first_observed && /** @type {string[]} */ (linksOf.get(o.fingerprint)).includes(address_norm))
                           .map((o) => o.last_observed).sort().pop() || null;
          lost.push({ address_norm, recurred_on: pages.size, last_carried: obs(a), first_missing: obs(b),
                      same_page: a.page === b.page, seen_again_at: again });
        } else {
          undetermined.push({ address_norm, recurred_on: pages.size, last_carried: obs(a), first_missing: obs(b),
                              chrome: "undetermined",
                              why: say("capture.why.carried_chrome_region") });
        }
      }
    }
    return { host: h, observations: seq.length, limit: cap, truncated: found.length > cap, records,
             sequence: seq.map((o) => ({ ...obs(o), basis: o.basis })), changes, lost, undetermined,
             note: say(seq.length < 2 ? "capture.note.fewer_two_captures" : "capture.note.link_lost_site")
               + say("capture.note.chrome_containment_chrome") };
  }

  /* ==================================================================== *
   * Capture sessions (R22, R46): a capture that needs another tick
   * ==================================================================== */

  /** R22, R46: a row of `capture_sessions`.
   *  @typedef {{session: string, locator: string, primary_sha: string, primary_file: string, base: string, created: string,
   *             updated: string, expires: string, ticks: number, state: string}} CaptureSessionRow */
  /** R22: what `saveCaptureSession` is handed: the session and what it resumes, each stored as given; `state` written as JSON;
   *  `ttlMs` read as a number; `at` an instant's text (none is now).
   *  @typedef {{session?: SqlBinding, locator?: SqlBinding, primarySha?: SqlBinding, primaryFile?: SqlBinding, base?: SqlBinding,
   *             state?: unknown, ttlMs?: unknown, at?: string | number | null}} SaveCaptureSessionArgs */
  /** R22: the session saved, with its ticks and the size of its state, or nothing saved for no session or no state.
   *  @typedef {{session: null, saved: false} | {session: SqlBinding, saved: true, ticks: number, bytes: number}} CaptureSessionSaved */

  /** SCRATCH, not record. R103 (fix round 4b, F5): a session is the resume state of work still owed (the supporting files or the
   *  render a capture has not finished), so the clock never prunes it: `expires` says only when it stops being live (R46, the
   *  member's "Finish it" window), and the row goes when its work ends, by `dropCaptureSession`. The primary is never stored
   *  here: it is in the store under its own digest.
   *  @param {SaveCaptureSessionArgs} [args] @returns {CaptureSessionSaved} */
  saveCaptureSession({ session, locator, primarySha, primaryFile, base, state, ttlMs = 3600000, at = null } = {}) {
    return this.#tx(() => {
      const now = at ? new Date(at) : new Date(this.#instant());
      /** @param {Date} d @returns {string} */
      const iso = (d) => stampSecond(d.getTime());
      if (!session || !state) return { session: null, saved: false };
      const cur = /** @type {{ticks: number} | null | undefined} */ (this.#one(`SELECT ticks FROM capture_sessions WHERE session = ?`, session));
      const body = JSON.stringify(state);
      const expires = iso(new Date(now.getTime() + (Number(ttlMs) || 3600000)));
      if (cur) {
        this.#sql.exec(`UPDATE capture_sessions SET updated = ?, expires = ?, ticks = ticks + 1, state = ? WHERE session = ?`,
                       iso(now), expires, body, session);
        return { session, saved: true, ticks: cur.ticks + 1, bytes: body.length };
      }
      this.#sql.exec(`INSERT INTO capture_sessions (session, locator, primary_sha, primary_file, base, created, updated, expires, ticks, state)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
                     session, locator, primarySha, primaryFile, base, iso(now), iso(now), expires, body);
      return { session, saved: true, ticks: 1, bytes: body.length };
    });
  }

  /** R22: what `loadCaptureSession` is handed: the session, and the instant it is judged at (none is now).
   *  @typedef {{session?: SqlBinding, at?: string | number | null}} LoadCaptureSessionArgs */
  /** R22: a session's resume state, or none found (or its state unreadable).
   *  @typedef {{session: SqlBinding, found: false, note: string}
   *    | {session: string, found: true, expired: boolean, locator: string, primarySha: string, primaryFile: string, base: string,
   *       ticks: number, created: string, state: SessionState}} CaptureSessionLoaded */

  /** @param {LoadCaptureSessionArgs} [args] @returns {CaptureSessionLoaded} */
  loadCaptureSession({ session, at = null } = {}) {
    return this.#tx(() => {
      const now = at ? new Date(at) : new Date(this.#instant());
      const r = /** @type {CaptureSessionRow | null | undefined} */ (this.#one(`SELECT * FROM capture_sessions WHERE session = ?`, session));
      if (!r) return { session, found: false, note: say("capture.note.capture_session_either") };
      /** @type {SessionState} the state as this module wrote it (JSON), acquisition's walk state (its own channel, R2) */
      let state;
      try { state = /** @type {SessionState} as `saveCaptureSession` wrote it */ (JSON.parse(r.state)); } catch { return { session, found: false, note: "session state did not parse" }; }
      return { session: /** @type {string} the row it names matched it */ (session), found: true, expired: r.expires < stampSecond(now.getTime()), locator: r.locator, primarySha: r.primary_sha,
               primaryFile: r.primary_file, base: r.base, ticks: r.ticks, created: r.created, state };
    });
  }

  /** @param {{session?: SqlBinding}} [args] @returns {{session: SqlBinding, dropped: true}} */
  dropCaptureSession({ session } = {}) {
    return this.#tx(() => {
      this.#sql.exec(`DELETE FROM capture_sessions WHERE session = ?`, session);
      return { session, dropped: true };
    });
  }

  /** R46: a live session as `liveCaptureSessions` lists it.
   *  @typedef {{session: string, locator: string, primarySha: string, primaryFile: string, base: string, created: string,
   *             updated: string, expires: string, ticks: number, state: SessionState | null}} LiveCaptureSession */

  /** R46: every live session, for `queue`'s partial-capture condition. Writes nothing, never throws.
   *  @param {unknown} [now] an instant's text, or epoch milliseconds (none, or not a number, is this module's clock)
   *  @returns {LiveCaptureSession[]} */
  liveCaptureSessions(now) {
    try {
      const at = typeof now === "string" ? now : stampSecond(now != null && Number.isFinite(Number(now)) ? Number(now) : this.#instant());
      return /** @type {CaptureSessionRow[]} */ (this.#rows(`SELECT * FROM capture_sessions WHERE expires > ? ORDER BY session`, at)).map((r) => {
        /* the state acquisition saved (R22), read back from this module's own table */
        /** @type {SessionState | null} */
        let state = null; try { state = /** @type {SessionState | null} */ (JSON.parse(r.state)); } catch { state = null; }
        return { session: r.session, locator: r.locator, primarySha: r.primary_sha, primaryFile: r.primary_file,
                 base: r.base, created: r.created, updated: r.updated, expires: r.expires, ticks: r.ticks, state };
      });
    } catch { return []; }
  }

  /* ==================================================================== *
   * What a host has served (R24, R25, R26)
   * ==================================================================== */

  /** R24: a row of `site_assets`.
   *  @typedef {{host: string, address_norm: string, address: string, sha256: string, content_type: string | null, bytes: number,
   *             kind: string | null, first_seen: string, last_seen: string, last_fetched: string, stable_since: string, changes: number,
   *             last_fetched_by: string | null}} SiteAssetRow */
  /** R24: an asset with the pages (documents) that carried it, and those whose page is not on record.
   *  @typedef {SiteAssetRow & {documents: number, documents_undetermined: number}} SiteAsset */
  /** R24: an asset's page counts. @typedef {{address_norm: string, pages: number, unlocated: number}} SiteAssetCount */
  /** R24, N90: what `siteAssets` is handed: the host, the addresses asked (each read as text), and the page (`limit` as `limitOf`
   *  reads it, none for the whole host; `after`, a cursor it answered).
   *  @typedef {{host?: SqlBinding, addresses?: readonly unknown[] | null, limit?: unknown, after?: unknown}} SiteAssetsArgs */
  /** R24: a host's assets by address, or none for no host.
   *  @typedef {{host: null, assets: {[address: string]: SiteAsset}}
   *    | {host: SqlBinding, assets: {[address: string]: SiteAsset}, count: number, limit: number | null, truncated: boolean,
   *       next: string | null}} SiteAssets */

  /** R24. Assets this host has served, by normalised address. `documents` counts distinct PAGES, a page being the
   *  primary's DOCUMENT ADDRESS in the receipts (CAP-13): a primary sha is a content hash, so one page whose bytes
   *  changed would otherwise read as two documents. A primary with NO receipt cannot say which page it was: it is
   *  counted apart as `documents_undetermined`, never guessed into `documents`. N90: `limit` (the op always passes
   *  one) answers at most that many in address order, paged by `after`, unless `addresses` names the assets asked;
   *  the in-process walk (`acquisition` R19) passes none and reads the host whole.
   *  @param {SiteAssetsArgs} [args] @returns {SiteAssets | BadCursor} */
  siteAssets({ host, addresses = [], limit = null, after = null } = {}) {
    if (!host) return { host: null, assets: {} };
    /** @type {{[address: string]: SiteAsset}} */
    const out = {};
    const want = addresses && addresses.length ? [...new Set(addresses.map(String))] : null;
    const cap = limit == null || want ? null : limitOf(limit);
    /* Asked addresses: at most as many as asked. The in-process walk: no bound (Infinity, SQLite's `LIMIT -1`). */
    const bound = cap ?? Infinity;
    const window = want ? want.length : Number.isFinite(bound) ? bound + 1 : -1;
    const from = after && cap !== null ? keyOf(after, 1) : [""];
    if (!from) return badCursor();
    /* The assets asked, or the page of the host's assets: the counts are then read for exactly those addresses. */
    /** @type {SiteAssetRow[]} */
    let found;
    if (want) found = /** @type {SiteAssetRow[]} */ (this.#rows(`SELECT * FROM site_assets WHERE host = ? AND address_norm IN (SELECT value FROM json_each(?))
                                  ORDER BY address_norm LIMIT ?`, host, JSON.stringify(want), window));
    else found = /** @type {SiteAssetRow[]} */ (this.#rows(`SELECT * FROM site_assets WHERE host = ? AND address_norm > ? ORDER BY address_norm LIMIT ?`,
                            host, from[0], window));
    const page = found.slice(0, bound);
    /** @type {Map<string, SiteAssetCount>} */
    const counts = new Map();
    if (page.length)
      for (const c of /** @type {SiteAssetCount[]} */ (this.#rows(
        `SELECT r.address_norm AS address_norm, COUNT(DISTINCT cl.address_norm) AS pages,
                COUNT(DISTINCT CASE WHEN cl.capture_sha IS NULL THEN r.primary_sha END) AS unlocated
           FROM site_asset_refs r LEFT JOIN captured_locators cl ON cl.capture_sha = r.primary_sha
          WHERE r.host = ? AND r.address_norm IN (SELECT value FROM json_each(?)) GROUP BY r.address_norm LIMIT ?`,
        host, JSON.stringify(page.map((r) => r.address_norm)), page.length))) counts.set(c.address_norm, c);
    for (const r of page) {
      const c = counts.get(r.address_norm);
      out[r.address_norm] = { ...r, documents: (c && c.pages) || 0, documents_undetermined: (c && c.unlocated) || 0 };
    }
    return { host, assets: out, count: page.length, limit: cap, truncated: found.length > bound,
             next: found.length > bound ? cursorOf([/** @type {SiteAssetRow} */ (page[page.length - 1]).address_norm]) : null };
  }

  /** R25: one asset a capture saw, each value stored as given (`reused` read as a flag; `reused_from` kept only when it is a digest).
   *  @typedef {{address_norm?: SqlBinding, address?: SqlBinding, sha256?: SqlBinding, content_type?: SqlBinding, bytes?: SqlBinding,
   *             kind?: SqlBinding, reused?: unknown, reused_from?: unknown}} SiteAssetObservation */
  /** R25: what `recordSiteAssets` is handed: the host, the capture, what it saw (an entry that is none, or names no address or
   *  digest, is skipped), `at` an instant's text (none is now), `limit` as `limitOf` reads it.
   *  @typedef {{host?: SqlBinding, primarySha?: SqlBinding, observations?: ReadonlyArray<SiteAssetObservation | null | undefined>,
   *             at?: string | null, limit?: unknown}} RecordSiteAssetsArgs */
  /** R25: an asset whose bytes changed, and the captures that reused the old ones (at most `limit`).
   *  @typedef {{address_norm: SqlBinding, was: string, now: SqlBinding, reused_by: string[], reused_by_count: number}} SiteAssetChange */
  /** R25: what was filed, or nothing for no host or capture.
   *  @typedef {{host: null, recorded: 0}
   *    | {host: SqlBinding, recorded: number, added: number, changed: number, changes: SiteAssetChange[], limit: number,
   *       truncated: boolean}} SiteAssetsRecorded */

  /** R25. File what a capture saw of a host. When an address comes back with different bytes, that is a dated fact
   *  about the site AND it puts every document that REUSED the old bytes into question: the asset moves, the
   *  change is counted, and a dated `posthoc` `changed` verdict is appended for each (CAP-4 item 6a, zero request
   *  cost). A fetched asset's `last_fetched_by` names the capture whose fetch it was; a reuse never moves it
   *  (CAP-14), and a reused part's source is the reusing capture's own record. N90: every change is counted and
   *  every posthoc verdict appended, but the answer lists at most `limit` changes, each naming at most `limit`
   *  reusers, and says when either was cut.
   *  @param {RecordSiteAssetsArgs} [args] @returns {SiteAssetsRecorded} */
  recordSiteAssets({ host, primarySha, observations = [], at = null, limit = null } = {}) {
    return this.#tx(() => {
      if (!host || !primarySha) return { host: null, recorded: 0 };
      const now = at || stampSecond(this.#instant());
      const cap = limitOf(limit);
      let truncated = false;
      let added = 0, changedCount = 0;
      /** @type {SiteAssetChange[]} */
      const changed = [];
      /** @param {SiteAssetObservation} o @returns {string | null} */
      const fromObs = (o) => (typeof o.reused_from === "string" && HEX64.test(o.reused_from)) ? o.reused_from : null;
      for (const o of observations) {
        if (!o || !o.address_norm || !o.sha256) continue;
        const cur = /** @type {SiteAssetRow | null | undefined} */ (this.#one(`SELECT * FROM site_assets WHERE host = ? AND address_norm = ?`, host, o.address_norm));
        if (!cur) {
          this.#sql.exec(
            `INSERT INTO site_assets (host, address_norm, address, sha256, content_type, bytes, kind,
               first_seen, last_seen, last_fetched, stable_since, changes, last_fetched_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
            host, o.address_norm, o.address || o.address_norm, o.sha256, o.content_type || null,
            o.bytes || 0, o.kind || null, now, now, now, now, o.reused ? fromObs(o) : primarySha);
          added++;
        } else if (!o.reused && cur.sha256 !== o.sha256) {
          /* INSERT OR IGNORE: the key carries the second, so two changes within one second fold into the first. Every
             reuser's verdict is appended in the one statement, whatever the answer below lists. */
          this.#sql.exec(
            `INSERT OR IGNORE INTO reuse_verdicts
               (source_capture, bundle_id, host, address_norm, phase, verdict, reused_sha, observed_sha, basis, at)
             SELECT primary_sha, NULL, ?, ?, 'posthoc', 'changed', ?, ?, ?, ?
               FROM site_asset_refs WHERE host = ? AND address_norm = ? AND reused = 1`,
            host, o.address_norm, cur.sha256, o.sha256,
            localize("capture.index.reuse_posthoc_unverified", "a later direct capture of this host fetched different bytes for this address; this earlier capture reused the old ones, which are now unverified against the source"), now,
            host, o.address_norm);
          this.#sql.exec(
            `UPDATE site_assets SET sha256 = ?, content_type = ?, bytes = ?, last_seen = ?, last_fetched = ?,
               last_fetched_by = ?, stable_since = ?, changes = changes + 1 WHERE host = ? AND address_norm = ?`,
            o.sha256, o.content_type || cur.content_type, o.bytes || 0, now, now, primarySha, now, host, o.address_norm);
          changedCount++;
          if (changed.length < cap) {
            const reusedBy = /** @type {Array<{primary_sha: string}>} */ (this.#rows(`SELECT primary_sha FROM site_asset_refs WHERE host = ? AND address_norm = ? AND reused = 1
                                          ORDER BY primary_sha LIMIT ?`, host, o.address_norm, cap + 1));
            const count = Number(/** @type {CaptureCountRow} */ (this.#one(`SELECT COUNT(*) AS n FROM site_asset_refs WHERE host = ? AND address_norm = ? AND reused = 1`,
                                           host, o.address_norm)).n);
            if (reusedBy.length > cap) truncated = true;
            changed.push({ address_norm: o.address_norm, was: cur.sha256, now: o.sha256,
                           reused_by: reusedBy.slice(0, cap).map((a) => a.primary_sha), reused_by_count: count });
          } else truncated = true;
        } else if (!o.reused) {
          this.#sql.exec(`UPDATE site_assets SET last_seen = ?, last_fetched = ?, last_fetched_by = ? WHERE host = ? AND address_norm = ?`,
                         now, now, primarySha, host, o.address_norm);
        } else {
          /* A reuse confirms nothing about the source: last_fetched and last_fetched_by do not move. */
          this.#sql.exec(`UPDATE site_assets SET last_seen = ? WHERE host = ? AND address_norm = ?`, now, host, o.address_norm);
        }
        this.#sql.exec(
          `INSERT INTO site_asset_refs (host, address_norm, primary_sha, at, reused, sha256, reused_from)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(host, address_norm, primary_sha) DO UPDATE SET at = excluded.at,
             reused = excluded.reused, sha256 = excluded.sha256, reused_from = excluded.reused_from`,
          host, o.address_norm, primarySha, now, o.reused ? 1 : 0, o.sha256, o.reused ? fromObs(o) : null);
      }
      return { host, recorded: observations.length, added, changed: changedCount, changes: changed, limit: cap, truncated };
    });
  }

  /** CAP-4: one reused part of a bundle, as its ref row and its asset name it.
   *  @typedef {{host: string, address_norm: string, primary_sha: string, reused_sha: string, reused_from: string | null,
   *             address: string | null, content_type: string | null}} ReusedPartRow */
  /** CAP-4: a bundle's reused parts, or none for no bundle.
   *  @typedef {{bundleId: null, parts: never[]}
   *    | {bundleId: SqlBinding, parts: Array<ReusedPartRow & {reused_from_state: "recorded" | "undetermined"}>, count: number}} ReusedParts */

  /** CAP-4: the reused subresource PARTS of a bundle, so ratification can re-fetch each. Scoped to THIS bundle by
   *  the register (provenance R48's read contract). `reused_from` is read from the reusing capture's own ref row;
   *  NULL is stated as `reused_from_state: "undetermined"`, never inferred.
   *  @param {SqlBinding} bundleId @returns {ReusedParts} */
  reusedParts(bundleId) {
    if (!bundleId) return { bundleId: null, parts: [] };
    const parts = /** @type {ReusedPartRow[]} */ (this.#rows(
      `SELECT ar.host AS host, ar.address_norm AS address_norm, ar.primary_sha AS primary_sha,
              ar.sha256 AS reused_sha, ar.reused_from AS reused_from, sa.address AS address, sa.content_type AS content_type
         FROM site_asset_refs ar JOIN register r ON r.capture_sha = ar.primary_sha
         LEFT JOIN site_assets sa ON sa.host = ar.host AND sa.address_norm = ar.address_norm
        WHERE r.bundle_id = ? AND ar.reused = 1 ORDER BY ar.host, ar.address_norm`, bundleId))
      .map((p) => ({ ...p, reused_from_state: p.reused_from ? /** @type {const} */ ("recorded") : /** @type {const} */ ("undetermined") }));
    return { bundleId, parts, count: parts.length };
  }

  /** R26: one re-fetch's outcome (an entry that is none, or names no capture, address or verdict, is skipped).
   *  @typedef {{source_capture?: string, address_norm?: string, verdict?: string, host?: string, reused_sha?: string,
   *             observed_sha?: string | null, basis?: string}} ReuseVerdictInput */
  /** R26: what `recordReuseVerdicts` is handed: the bundle ratified, the outcomes, `at` an instant's text (none is now).
   *  @typedef {{bundleId?: string | null, verdicts?: ReadonlyArray<ReuseVerdictInput | null | undefined>, at?: string | null}} RecordReuseVerdictsArgs */
  /** R26: the outcomes appended, and what the `observation` listeners refused.
   *  @typedef {{ok: true, bundleId: string | null, recorded: number, at: string, observation_refusals: unknown[]}} ReuseVerdictsRecorded */

  /** R26. Append the outcome of a ratification's re-fetch of the reused parts, dated, never overwritten. The
   *  document-level observation each maps to (OBSERVATION-LOG-DESIGN §4.1 row 3; no new words: confirmed →
   *  PRESENT unchanged, changed → PRESENT changed, unreachable → LOOKED_INDETERMINATE, not_attempted → NO ROW,
   *  because a look not taken is NEVER_LOOKED, the absence of a row) is handed to the `observation` listener;
   *  refusals are collected and reported, never thrown.
   *  @param {RecordReuseVerdictsArgs} [args] @returns {ReuseVerdictsRecorded} */
  recordReuseVerdicts({ bundleId = null, verdicts = [], at = null } = {}) {
    return this.#tx(() => {
      const now = at || stampSecond(this.#instant());
      let recorded = 0;
      /** @type {unknown[]} */
      const refusals = [];
      for (const v of verdicts) {
        if (!v || !v.source_capture || !v.address_norm || !v.verdict) continue;
        this.#sql.exec(
          `INSERT OR IGNORE INTO reuse_verdicts
             (source_capture, bundle_id, host, address_norm, phase, verdict, reused_sha, observed_sha, basis, at)
           VALUES (?, ?, ?, ?, 'ratify', ?, ?, ?, ?, ?)`,
          v.source_capture, bundleId, v.host || "", v.address_norm, v.verdict,
          v.reused_sha || "", v.observed_sha ?? null, v.basis || "", now);
        recorded++;
        const mapped =
          v.verdict === "confirmed" ? { state: "PRESENT", detail: "unchanged", ref: v.reused_sha || null }
        : v.verdict === "changed" ? { state: "PRESENT", detail: "changed", ref: v.observed_sha || v.reused_sha || null }
        : v.verdict === "unreachable" ? { state: "LOOKED_INDETERMINATE", detail: "unreachable", ref: null }
        : null;
        if (mapped)
          for (const o of this.#emitSync("observation", { at: now, row: {
            actorClass: "plane", authorityKind: "ratify", authority: bundleId || v.source_capture,
            level: "document", subjectKind: "address", subject: v.address_norm, state: mapped.state,
            resultKind: mapped.ref ? "capture" : null, resultRef: mapped.ref, detail: mapped.detail } }))
            refusals.push(o.ok ? o.result : { reason: "LISTENER_FAILED", module: o.module, detail: o.error });
      }
      return { ok: true, bundleId, recorded, at: now, observation_refusals: refusals.filter(Boolean) };
    });
  }

  /** R26: a row of `reuse_verdicts`.
   *  @typedef {{source_capture: string, bundle_id: string | null, host: string, address_norm: string, phase: string, verdict: string,
   *             reused_sha: string, observed_sha: string | null, basis: string, at: string}} ReuseVerdictRow */
  /** R26, N90: what `reuseVerdicts` is handed: the bundle, else the source capture, and `limit` as `limitOf` reads it.
   *  @typedef {{bundleId?: SqlBinding, sourceCapture?: SqlBinding, limit?: unknown}} ReuseVerdictsArgs */
  /** R26: the verdicts, by the bundle or the capture asked; none for neither.
   *  @typedef {{verdicts: never[]}
   *    | {bundleId: SqlBinding, verdicts: ReuseVerdictRow[], limit: number, truncated: boolean}
   *    | {sourceCapture: SqlBinding, verdicts: ReuseVerdictRow[], limit: number, truncated: boolean}} ReuseVerdicts */

  /** R26, N90. The reuse verdicts, newest first, by bundle (ratify) or by source capture (which also surfaces the free
   *  posthoc verdicts), at most `limit`.
   *  @param {ReuseVerdictsArgs} [args] @returns {ReuseVerdicts} */
  reuseVerdicts({ bundleId = null, sourceCapture = null, limit = null } = {}) {
    const cols = "source_capture, bundle_id, host, address_norm, phase, verdict, reused_sha, observed_sha, basis, at";
    const cap = limitOf(limit);
    const [key, value] = bundleId ? ["bundle_id", bundleId] : ["source_capture", sourceCapture];
    if (!value) return { verdicts: [] };
    const found = /** @type {ReuseVerdictRow[]} */ (this.#rows(`SELECT ${cols} FROM reuse_verdicts WHERE ${key} = ? ORDER BY at DESC, address_norm LIMIT ?`, value, cap + 1));
    return { ...(bundleId ? { bundleId } : { sourceCapture }), verdicts: found.slice(0, cap), limit: cap, truncated: found.length > cap };
  }

  /** R24: what `siteChrome` is handed: the host, the share at which an asset is chrome, and `limit` as `limitOf` reads it.
   *  @typedef {{host?: SqlBinding, threshold?: number, limit?: unknown}} SiteChromeArgs */
  /** R24: one asset's recurrence across the host's pages.
   *  @typedef {{address_norm: string, documents: number, documents_undetermined: number, share: number, chrome: boolean}} SiteChromeAsset */
  /** R24: a host's asset chrome, or none for no host.
   *  @typedef {{host: null, documents: 0, documents_undetermined: 0, assets: never[]}
   *    | {host: SqlBinding, documents: number, documents_undetermined: number, threshold: number, assets: SiteChromeAsset[], total: number,
   *       limit: number, truncated: boolean, note: string}} SiteChrome */

  /** R24. Asset chrome by RECURRENCE across a host's pages (CAP-13: a page is its document address), a ratio, not a
   *  boolean: the threshold is the caller's. Primaries with no page on record enter neither side. N90: at most
   *  `limit` assets, most-recurring first, with the host's `total`; `documents` are the host's, never the page's.
   *  @param {SiteChromeArgs} [args] @returns {SiteChrome} */
  siteChrome({ host, threshold = 0.6, limit = null } = {}) {
    if (!host) return { host: null, documents: 0, documents_undetermined: 0, assets: [] };
    const cap = limitOf(limit);
    const d = /** @type {{pages: number, unlocated: number} | null | undefined} */ (this.#one(
      `SELECT COUNT(DISTINCT cl.address_norm) AS pages, COUNT(DISTINCT CASE WHEN cl.capture_sha IS NULL THEN r.primary_sha END) AS unlocated
         FROM site_asset_refs r LEFT JOIN captured_locators cl ON cl.capture_sha = r.primary_sha WHERE r.host = ?`, host));
    const documents = (d && d.pages) || 0;
    const undetermined = (d && d.unlocated) || 0;
    const total = Number(/** @type {CaptureCountRow} */ (this.#one(`SELECT COUNT(DISTINCT address_norm) AS n FROM site_asset_refs WHERE host = ?`, host)).n);
    /* Most-recurring first: `share` is `pages / documents` over one host, so ordering by pages IS ordering by share. */
    const found = /** @type {SiteAssetCount[]} */ (this.#rows(
      `SELECT r.address_norm AS address_norm, COUNT(DISTINCT cl.address_norm) AS pages,
              COUNT(DISTINCT CASE WHEN cl.capture_sha IS NULL THEN r.primary_sha END) AS unlocated
         FROM site_asset_refs r LEFT JOIN captured_locators cl ON cl.capture_sha = r.primary_sha
        WHERE r.host = ? GROUP BY r.address_norm ORDER BY pages DESC, r.address_norm LIMIT ?`, host, cap + 1));
    const assets = found.slice(0, cap).map((r) => {
      const share = documents ? r.pages / documents : 0;
      return { address_norm: r.address_norm, documents: r.pages, documents_undetermined: r.unlocated || 0, share,
               chrome: documents >= 3 && share >= threshold };
    });
    return { host, documents, documents_undetermined: undetermined, threshold, assets, total, limit: cap, truncated: found.length > cap,
             note: say(documents < 3 ? "capture.note.fewer_three_documents" : "capture.note.chrome_means_address")
               + (undetermined ? say("capture.note.further_capture_host", { undetermined, s: undetermined === 1 ? "" : "s" }) : "") };
  }

  /* ==================================================================== *
   * The platform's ceiling (R23)
   * ==================================================================== */

  /** R23: a row of `capture_limits`.
   *  @typedef {{runtime: string, observed: number, observed_at: string, first_seen: string, samples: number, since_probe: number,
   *             previous: number | null, moved_at: string | null}} CaptureLimitRow */
  /** R23: a runtime's ceiling as learned, and whether a probe is due; none learned yet.
   *  @typedef {(CaptureLimitRow & {probeDue: boolean, probeEvery: number})
   *    | {runtime: SqlBinding, observed: null, probeDue: true, probeEvery: number}} CaptureLimit */

  /** R23. The ceiling is learned by being refused, never declared; `probeDue` deliberately discards it every so
   *  often and runs to refusal again.
   *  @param {SqlBinding} [runtime] @returns {CaptureLimit} */
  captureLimit(runtime = "subrequests") {
    const r = /** @type {CaptureLimitRow | null | undefined} */ (this.#one(`SELECT * FROM capture_limits WHERE runtime = ?`, runtime));
    return r ? { ...r, probeDue: r.since_probe >= PROBE_EVERY, probeEvery: PROBE_EVERY }
             : { runtime, observed: null, probeDue: true, probeEvery: PROBE_EVERY };
  }

  /** R23: what `recordCaptureLimit` is handed: the runtime, the ceiling a refusal showed (none for a run never refused), stored as
   *  given, and `at` an instant's text (none is now).
   *  @typedef {{runtime?: SqlBinding, observed?: SqlBinding, at?: string | null}} RecordCaptureLimitArgs */
  /** R23: the ceiling after the run: unchanged (not refused), first learned, seen again, or moved.
   *  @typedef {{runtime: SqlBinding, observed: number | null, recorded: false, note: string}
   *    | {runtime: SqlBinding, observed: SqlBinding, recorded: true, moved: false, samples: number}
   *    | {runtime: SqlBinding, observed: SqlBinding, previous: number, moved: true, moved_at: string, recorded: true, samples: 1}} CaptureLimitRecorded */

  /** R23. A run never refused is NOT evidence about where the ceiling is: it only advances the counter. A ceiling
   *  that MOVED keeps the old value and the date ("51 until Tuesday, now 1000" is the fact worth acting on).
   *  @param {RecordCaptureLimitArgs} [args] @returns {CaptureLimitRecorded} */
  recordCaptureLimit({ runtime = "subrequests", observed = null, at = null } = {}) {
    return this.#tx(() => {
      const now = at || stampSecond(this.#instant());
      const cur = /** @type {CaptureLimitRow | null | undefined} */ (this.#one(`SELECT * FROM capture_limits WHERE runtime = ?`, runtime));
      if (observed == null) {
        if (cur) this.#sql.exec(`UPDATE capture_limits SET since_probe = since_probe + 1 WHERE runtime = ?`, runtime);
        return { runtime, observed: cur ? cur.observed : null, recorded: false,
                 note: say("capture.note.run_refused_says") };
      }
      if (!cur) {
        this.#sql.exec(`INSERT INTO capture_limits (runtime, observed, observed_at, first_seen, samples, since_probe) VALUES (?, ?, ?, ?, 1, 0)`,
                       runtime, observed, now, now);
        return { runtime, observed, recorded: true, moved: false, samples: 1 };
      }
      if (cur.observed === observed) {
        this.#sql.exec(`UPDATE capture_limits SET observed_at = ?, samples = samples + 1, since_probe = 0 WHERE runtime = ?`, now, runtime);
        return { runtime, observed, recorded: true, moved: false, samples: cur.samples + 1 };
      }
      this.#sql.exec(`UPDATE capture_limits SET previous = observed, moved_at = ?, observed = ?, observed_at = ?, samples = 1, since_probe = 0
                      WHERE runtime = ?`, now, observed, now, runtime);
      return { runtime, observed, previous: cur.observed, moved: true, moved_at: now, recorded: true, samples: 1 };
    });
  }

  /* ==================================================================== *
   * D-98: the event queue (R15, R45)
   *
   * Bob RULED that an undetermined-authority capture creates a task AUTOMATICALLY AT CAPTURE, through a
   * PRODUCER/CONSUMER QUEUE, and the queue is the safety property. The capture path may only ENQUEUE: it cannot
   * write a task, name an assignee, set a status or forge a history entry, so the blast radius of a leaked
   * capture credential stops at `task_queue`. The consumer (`queue`, K91 (3)) is the sole writer of tasks and
   * drains this through R45.
   * ==================================================================== */

  /** R15: what `taskEnqueue` is handed: the kind (one of `TASK_KINDS`), the capture's digest, the subject (bounded), the locator
   *  (kept when it is text of at most 2000 characters) and `at` (an instant's text; anything else is now).
   *  @typedef {{kind?: unknown, captureSha?: unknown, subject?: unknown, locator?: unknown, at?: string | null}} TaskEnqueueArgs */
  /** R15: the event queued, or found queued (`deduped`), with the instant a `task` listener armed its drain at (its own
   *  answer, null for none); or refused by name.
   *  @typedef {{ok: false, reason: "BAD_KIND", detail: string} | {ok: false, reason: "BAD_CAPTURE_SHA", detail: string}
   *    | {ok: true, queued: false, deduped: true, kind: TaskKind, captureSha: string, armedAt: unknown}
   *    | {ok: true, queued: true, deduped: false, kind: TaskKind, captureSha: string, enqueued: string, armedAt: unknown}} TaskEnqueued */

  /** Whether `v` is one of `TASK_KINDS`. @param {unknown} v @returns {v is TaskKind} */
  static #isTaskKind(v) { return /** @type {readonly unknown[]} */ (TASK_KINDS).includes(v); }

  /** R15. Bounds what it accepts, records no decision, idempotent on (kind, capture_sha); every enqueue (a dedupe
   *  included, since the consumer still owes it a drain) calls the `task` listeners (R44), which arm the drain.
   *  @param {TaskEnqueueArgs} [args] @returns {Promise<TaskEnqueued>} */
  async taskEnqueue({ kind = "authority-undetermined", captureSha = null, subject = "", locator = null, at = null } = {}) {
    if (!Capture.#isTaskKind(kind)) return { ok: false, reason: "BAD_KIND", detail: localize("capture.index.kind_must_be_one_of", "kind must be one of: {TASK_KINDS}", { TASK_KINDS: String(TASK_KINDS.join(", ")) }) };
    if (typeof captureSha !== "string" || !HEX64.test(captureSha))
      return { ok: false, reason: "BAD_CAPTURE_SHA", detail: localize("capture.index.sha_identifies_event", "a capture sha256 identifies the event; a record does not exist yet at capture time") };
    const text = boundedSubject(subject) || say("capture.text.capture_whose_authority");
    const loc = typeof locator === "string" && locator.length <= 2000 ? locator : null;
    const now = at && ISO_INSTANT.test(at) ? at : stampSecond(this.#instant());
    const existing = this.#tx(() => {
      const held = this.#one(`SELECT capture_sha FROM task_queue WHERE kind=? AND capture_sha=?`, kind, captureSha);
      if (!held)
        this.#sql.exec(`INSERT INTO task_queue (kind, capture_sha, subject, locator, enqueued) VALUES (?,?,?,?,?)`,
                       kind, captureSha, text, loc, now);
      return held;
    });
    const heard = await this.#emit("task", { kind, captureSha, subject: text, locator: loc, enqueued: now, deduped: !!existing });
    const armedAt = heard.map((h) => h.ok && h.result && isFields(h.result) && h.result.armedAt).find((x) => x != null) ?? null;
    return existing ? { ok: true, queued: false, deduped: true, kind, captureSha, armedAt }
                    : { ok: true, queued: true, deduped: false, kind, captureSha, enqueued: now, armedAt };
  }

  /** R45: a row of `task_queue` as the queue's reads take it.
   *  @typedef {{kind: string, capture_sha: string, subject: string, locator: string | null, enqueued: string, attempts: number,
   *             last_try: string | null}} TaskQueueRow */
  /** R45: what `taskEvents` is handed: `limit` read as a number (0 to 1000), `kind` when it is text, `after` a cursor it answered.
   *  @typedef {{limit?: unknown, kind?: unknown, after?: unknown}} TaskEventsArgs */
  /** R45: one queued event, with its place in the queue's order.
   *  @typedef {{kind: string, captureSha: string, subject: string, locator: string | null, enqueued: string, attempts: number,
   *             lastTry: string | null, cursor: string}} TaskEventEntry */

  /** R45: the queued events, oldest first (by `enqueued`, then digest), at most `limit`; with `kind`, only that kind's,
   *  so each drainer reads its own (T35: `tasks` drains `authority-undetermined`, the daemon `archive-unpack`).
   *  (T36-41, N740) Each event carries `cursor`, its place in that order (`kind` breaks a tie of the same instant and
   *  digest); with `after`, only the events past that place, whether or not its event is still queued, so a drainer that
   *  leaves `limit` events at the head reaches the ones behind them. An `after` that is not such a cursor reads from the head.
   *  @param {TaskEventsArgs} [args] @returns {TaskEventEntry[]} */
  taskEvents({ limit = 50, kind = null, after = null } = {}) {
    try {
      const n = Math.max(0, Math.min(1000, Math.trunc(Number(limit)) || 0));
      const one = typeof kind === "string" && kind;
      const at = taskCursorPlace(after);
      const where = [one ? "kind = ?" : "1=1",
                     at ? "(enqueued > ? OR (enqueued = ? AND (capture_sha > ? OR (capture_sha = ? AND kind > ?))))" : "1=1"];
      const args = [...(one ? [kind] : []), ...(at ? [at.enqueued, at.enqueued, at.captureSha, at.captureSha, at.kind] : [])];
      return /** @type {TaskQueueRow[]} */ (this.#rows(`SELECT kind, capture_sha, subject, locator, enqueued, attempts, last_try FROM task_queue
                          WHERE ${where.join(" AND ")} ORDER BY enqueued, capture_sha, kind LIMIT ?`, ...args, n))
        .map((r) => ({ kind: r.kind, captureSha: r.capture_sha, subject: r.subject, locator: r.locator,
                       enqueued: r.enqueued, attempts: r.attempts, lastTry: r.last_try,
                       cursor: taskCursorOf(r.enqueued, r.capture_sha, r.kind) }));
    } catch { return []; }
  }

  /** R45; with `kind`, that kind's count only.
   *  @param {{kind?: unknown}} [args] `kind` counted when it is text @returns {number} */
  taskEventCount({ kind = null } = {}) {
    try {
      const one = typeof kind === "string" && kind;
      return Number(/** @type {CaptureCountRow} */ (this.#one(`SELECT COUNT(*) AS n FROM task_queue WHERE ${one ? "kind = ?" : "1=1"}`, ...(one ? [kind] : []))).n);
    } catch { return 0; }
  }

  /** R45: an event's kind and digest, as the queue's reads name it. @typedef {{kind?: SqlBinding, captureSha?: SqlBinding}} TaskEventKey */

  /** R45
   *  @param {TaskEventKey & {at?: SqlBinding}} [args] `at` none is now @returns {{found: boolean}} */
  taskEventAttempt({ kind, captureSha, at } = {}) {
    try {
      return this.#tx(() => {
        if (!this.#one(`SELECT 1 AS x FROM task_queue WHERE kind=? AND capture_sha=?`, kind, captureSha)) return { found: false };
        this.#sql.exec(`UPDATE task_queue SET attempts = attempts + 1, last_try = ? WHERE kind=? AND capture_sha=?`,
                       at ?? stampSecond(this.#instant()), kind, captureSha);
        return { found: true };
      });
    } catch { return { found: false }; }
  }

  /** R45
   *  @param {TaskEventKey} [args] @returns {{found: boolean}} */
  taskEventRemove({ kind, captureSha } = {}) {
    try {
      return this.#tx(() => {
        if (!this.#one(`SELECT 1 AS x FROM task_queue WHERE kind=? AND capture_sha=?`, kind, captureSha)) return { found: false };
        this.#sql.exec(`DELETE FROM task_queue WHERE kind=? AND capture_sha=?`, kind, captureSha);
        return { found: true };
      });
    } catch { return { found: false }; }
  }

  /* ==================================================================== *
   * R73 (`acquisition` R22; N140, K287): the validators a filed direct capture was served with
   * ==================================================================== */

  /** R73: what `recordValidators` is handed: the document address and the capture's digest (refused unless text and a digest), the
   *  validators the source sent (stored as given, none as null), and `at` (an instant's text; anything else is now).
   *  @typedef {{addressNorm?: unknown, captureSha?: unknown, etag?: SqlBinding, lastModified?: SqlBinding, at?: string | null}} RecordValidatorsArgs */

  /** R73 (`acquisition` R22): what the source sent about the bytes of the capture this fetch filed (`ETag`, `Last-Modified`), under the
   *  document address. Written by the acquisition act on every filed direct capture; a later write for the same pair
   *  replaces it. Never throws.
   *  @param {RecordValidatorsArgs} [args] @returns {{recorded: boolean}} */
  recordValidators({ addressNorm, captureSha, etag = null, lastModified = null, at = null } = {}) {
    try {
      if (typeof addressNorm !== "string" || !addressNorm || typeof captureSha !== "string" || !HEX64.test(captureSha))
        return { recorded: false };
      this.#tx(() => this.#sql.exec(`INSERT INTO capture_validators (address_norm, capture_sha, etag, last_modified, at) VALUES (?, ?, ?, ?, ?)
                                     ON CONFLICT(address_norm, capture_sha) DO UPDATE SET etag = excluded.etag,
                                       last_modified = excluded.last_modified, at = excluded.at`,
                                    addressNorm, captureSha, etag || null, lastModified || null, at && ISO_INSTANT.test(at) ? at : stampSecond(this.#instant())));
      return { recorded: true };
    } catch { return { recorded: false }; }
  }

  /** R73 (`acquisition` R22): the validators recorded for one capture at one document address, or null when none was sent or none is
   *  recorded. Never throws.
   *  @param {{addressNorm?: SqlBinding, captureSha?: SqlBinding}} [args] @returns {{etag: string | null, lastModified: string | null} | null} */
  validatorsOf({ addressNorm, captureSha } = {}) {
    try {
      const r = /** @type {{etag: string | null, last_modified: string | null} | null | undefined} */ (this.#one(`SELECT etag, last_modified FROM capture_validators WHERE address_norm = ? AND capture_sha = ?`,
                          addressNorm, captureSha));
      return r && (r.etag || r.last_modified) ? { etag: r.etag || null, lastModified: r.last_modified || null } : null;
    } catch { return null; }
  }

  /* ==================================================================== *
   * D-104: source reachability (R8, R43)
   * ==================================================================== */

  /** R43, R8: the figures that make an address eligible for the archive fallback.
   *  @typedef {{failures: number, days: number, minForAge: number}} ReachabilityThresholds */

  /** R43, R8 (K120 (3)): the three figures as they stand, instance settings in record-core (`getSetting`), a
   *  setting not set answering its default. A value that is not a number at or above its floor is never obeyed.
   *  @returns {ReachabilityThresholds} */
  reachabilityThresholds() {
    /** @param {string} name @returns {unknown} the setting as record-core answers it, null when it cannot be asked */
    const get = (name) => { try { return this.core && typeof this.core.getSetting === "function" ? this.core.getSetting(name) : null; } catch { return null; } };
    /** @param {unknown} v @param {number} dflt @param {number} min @returns {number} */
    const pick = (v, dflt, min) => { const n = Number(v); return v != null && v !== "" && Number.isFinite(n) && n >= min ? n : dflt; };
    return { failures: pick(get(REACHABILITY_SETTINGS.failures), REACHABILITY_DEFAULTS.failures, 1),
             days: pick(get(REACHABILITY_SETTINGS.days), REACHABILITY_DEFAULTS.days, 0),
             minForAge: pick(get(REACHABILITY_SETTINGS.minForAge), REACHABILITY_DEFAULTS.minForAge, 1) };
  }

  /** `acquisition` R19 (K120 (3)): the subresource stagger, an instance setting in record-core in milliseconds; not set, a jittered
   *  50–250 ms.
   *  @returns {number} */
  subresourceStaggerMs() {
    /** @type {unknown} the setting as record-core answers it */
    let v = null;
    try { v = this.core && typeof this.core.getSetting === "function" ? this.core.getSetting(SUBRESOURCE_STAGGER_SETTING) : null; } catch { v = null; }
    const n = Number(v);
    return v != null && v !== "" && Number.isFinite(n) && n >= 0 ? n : 50 + Math.floor(Math.random() * 200);
  }

  /** R8: what `recordSourceOutcome` is handed: the document address (text), the outcome (one of `SOURCE_OUTCOMES`), the HTTP status
   *  (kept when an integer) and `at` (an instant's text; anything else is now).
   *  @typedef {{addressNorm?: unknown, outcome?: unknown, status?: unknown, at?: string | null}} RecordSourceOutcomeArgs */
  /** R8: the outcome recorded, with the address's reachability after it; or refused by name.
   *  @typedef {{ok: false, reason: "NO_ADDRESS"} | {ok: false, reason: "BAD_OUTCOME", detail: string}
   *    | ({ok: true, counted: boolean} & SourceReachability)} SourceOutcomeRecorded */

  /** Whether `v` is one of `SOURCE_OUTCOMES`. @param {unknown} v @returns {v is SourceOutcome} */
  static #isSourceOutcome(v) { return /** @type {readonly unknown[]} */ (SOURCE_OUTCOMES).includes(v); }

  /** R8. One attempt at one document address. A governed refusal is counted in its own column and never as a
   *  failure: the silence is ours. Every recorded outcome is then handed to the `source-outcome` listeners (R44),
   *  which is how monitoring's alarm is armed on a counted failure.
   *  @param {RecordSourceOutcomeArgs} [args] @returns {Promise<SourceOutcomeRecorded>} */
  async recordSourceOutcome({ addressNorm = null, outcome = null, status = null, at = null } = {}) {
    if (typeof addressNorm !== "string" || addressNorm === "") return { ok: false, reason: "NO_ADDRESS" };
    if (!Capture.#isSourceOutcome(outcome))
      return { ok: false, reason: "BAD_OUTCOME", detail: localize("capture.index.outcome_must_be_one_of", "outcome must be one of: {SOURCE_OUTCOMES}", { SOURCE_OUTCOMES: String(SOURCE_OUTCOMES.join(", ")) }) };
    const now = at && ISO_INSTANT.test(at) ? at : stampSecond(this.#instant());
    const st = typeof status === "number" && Number.isInteger(status) ? status : null;
    this.#tx(() => {
      this.#sql.exec(`INSERT INTO source_reachability (address_norm, updated_at) VALUES (?, ?) ON CONFLICT(address_norm) DO NOTHING`, addressNorm, now);
      if (outcome === "governed")
        this.#sql.exec(`UPDATE source_reachability SET governed_refusals = governed_refusals + 1, last_outcome = ?, updated_at = ?
                         WHERE address_norm = ?`, outcome, now, addressNorm);
      else if (outcome === "success")
        this.#sql.exec(`UPDATE source_reachability SET attempts = attempts + 1, consecutive_failures = 0, first_failure_since = NULL,
                          last_success = ?, last_outcome = ?, last_status = ?, updated_at = ? WHERE address_norm = ?`,
                       now, outcome, st, now, addressNorm);
      else
        this.#sql.exec(`UPDATE source_reachability SET attempts = attempts + 1, failures_total = failures_total + 1,
                          consecutive_failures = consecutive_failures + 1, first_failure_since = COALESCE(first_failure_since, ?),
                          last_failure = ?, last_outcome = ?, last_status = ?, updated_at = ? WHERE address_norm = ?`,
                       now, now, outcome, st, now, addressNorm);
    });
    await this.#emit("source-outcome", { addressNorm, outcome, status: st, at: now, counted: outcome !== "governed" });
    return { ok: true, counted: outcome !== "governed", ...this.sourceReachability({ addressNorm, now }) };
  }

  /** R8: a row of `source_reachability`.
   *  @typedef {{address_norm: string, consecutive_failures: number, attempts: number, failures_total: number, governed_refusals: number,
   *             last_success: string | null, last_failure: string | null, last_outcome: string | null, last_status: number | null,
   *             first_failure_since: string | null, updated_at: string | null}} SourceReachabilityRow */
  /** R8: an address's reachability: never attempted, or its figures and whether the fallback threshold is met.
   *  @typedef {{address_norm: SqlBinding, known: false, consecutive_failures: 0, governed_refusals: 0, fallback_eligible: false,
   *             thresholds: ReachabilityThresholds, basis: string}
   *    | {address_norm: string, known: true, consecutive_failures: number, attempts: number, failures_total: number,
   *       governed_refusals: number, last_success: string | null, last_failure: string | null, last_outcome: string | null,
   *       last_status: number | null, first_failure_since: string | null, failing_days: number, fallback_eligible: boolean,
   *       thresholds: ReachabilityThresholds, basis: string}} SourceReachability */

  /** R8. The reachability of one address and whether the fallback threshold is met, with the facts it is computed
   *  from. Staleness runs from the FIRST failure of the current run, and the age arm needs corroboration. R90 (N983): an
   *  in-plane caller (`monitoring`'s archive tick) may pass its own `now`; with none (the route never passes one, its
   *  answer may gate an archive fallback) it is judged at this module's clock (`captureOf`'s `now`).
   *  @param {{addressNorm?: SqlBinding, now?: string | null}} [args] `now` an instant's text (anything else is this module's clock)
   *  @returns {SourceReachability} */
  sourceReachability({ addressNorm = null, now = null } = {}) {
    const row = /** @type {SourceReachabilityRow | null | undefined} */ (this.#one(`SELECT * FROM source_reachability WHERE address_norm=?`, addressNorm));
    const TH = this.reachabilityThresholds();
    if (!row)
      return { address_norm: addressNorm, known: false, consecutive_failures: 0, governed_refusals: 0,
               fallback_eligible: false, thresholds: TH, basis: say("capture.basis.attempt_address_ever") };
    const at = now && ISO_INSTANT.test(now) ? now : stampSecond(this.#instant());
    const byCount = row.consecutive_failures >= TH.failures;
    const since = row.first_failure_since ? Date.parse(row.first_failure_since) : null;
    const staleDays = since === null ? 0 : (Date.parse(at) - since) / 86400000;
    const byAge = row.consecutive_failures >= TH.minForAge && staleDays >= TH.days;
    return {
      address_norm: row.address_norm, known: true, consecutive_failures: row.consecutive_failures,
      attempts: row.attempts, failures_total: row.failures_total,
      /* A number excluded from a decision must stay visible or the exclusion cannot be audited. */
      governed_refusals: row.governed_refusals,
      last_success: row.last_success || null, last_failure: row.last_failure || null,
      last_outcome: row.last_outcome || null, last_status: row.last_status === null ? null : row.last_status,
      first_failure_since: row.first_failure_since || null,
      failing_days: since === null ? 0 : Math.floor(staleDays),
      fallback_eligible: byCount || byAge,
      thresholds: TH,
      basis: byCount
        ? say("capture.basis.consecutive_failures_produced", { consecutive_failures: row.consecutive_failures, failures: TH.failures })
        : byAge
          ? say("capture.basis.failing_since_days", { first_failure_since: row.first_failure_since, stale_days: Math.floor(staleDays),
                                                      days: TH.days, min_for_age: TH.minForAge })
          : row.governed_refusals > 0 && row.consecutive_failures === 0
            ? say("capture.basis.eligible_governed_refusal", { governed_refusals: row.governed_refusals })
            : row.consecutive_failures === 1 && staleDays >= TH.days
              ? say("capture.basis.eligible_failing_days", { stale_days: Math.floor(staleDays) })
              : say("capture.basis.eligible_threshold_met"),
    };
  }

  /* ==================================================================== *
   * Its figures (R75)
   * ==================================================================== */

  /** R75: the figures `registerCounts` (record-core R63) asks for, in this order. */
  static COUNT_KEYS = Object.freeze(["taskQueue", "sourceReachability"]);

  /** R75: `taskQueue` (the `task_queue` rows) and `sourceReachability` (the `source_reachability` rows), as the legacy
   *  store's `#counts` took them. Neither table names a bundle, so `hid` (the bundles the caller may not see) leaves
   *  no row out and each figure counts every row. A figure that cannot be read is null, never zero. Synchronous;
   *  writes nothing; never throws.
   *  @param {unknown} [hid] @returns {{taskQueue: number | null, sourceReachability: number | null}} */
  counts(hid = null) {
    /** @param {string} table @returns {number | null} */
    const n = (table) => {
      try { const v = Number(/** @type {{c: number}} */ (this.#one(`SELECT count(*) AS c FROM ${table}`)).c); return Number.isFinite(v) ? v : null; }
      catch { return null; }
    };
    return { taskQueue: n("task_queue"), sourceReachability: n("source_reachability") };
  }
}

/** Whether a purge declaration names one of this module's tables (record-core R21: each owner declares its own).
 *  @param {unknown} t a table's name, or a declaration naming it (`name`) @returns {boolean} */
export function captureOwns(t) {
  const name = typeof t === "string" ? t : t && isFields(t) && t.name;
  return /** @type {readonly unknown[]} */ (CAPTURE_PURGED_TABLES).includes(name) || /** @type {readonly unknown[]} */ (CAPTURE_EXEMPT_TABLES).includes(name);
}

/* The Durable Object routes this module answers, as entries of the plane's one route map (plane R5: `routes` spreads
   them in, and control-plane's `dispatch` answers every store request over it). `url` carries the control plane's
   stamps; `body` the parsed body; `h` the handler's in-process parts (R73; K4226), of which `timings` is forwarded to
   `acquire` as its `opts.timings` when given. N90: every read a route answers is bounded here, whatever the caller omits (`limit`
   defaults to READ_LIMIT's), and pages by `after`. */
/** The handler's in-process parts (R73; K4226), each handed on as given: `timings` to `acquire`, the rest to the parted upload's acts.
 *  @typedef {{bounds?: unknown, key?: unknown, ledger?: unknown, timings?: unknown}} CaptureHandlerParts */
/** The routes' arms, each answering its op with what its method answers, keyed by the op's name.
 *  @typedef {{readonly [op: string]: () => unknown}} CaptureOps */
/**
 * @param {Capture} c the store's instance
 * @param {URL} url the store request's address, carrying the control plane's stamps in its query
 * @param {unknown} body the parsed body (`captureuploadpart`'s, the part's raw bytes)
 * @param {unknown} env the store's environment; an object is kept as the clock's source (`clockEnv`)
 * @param {CaptureHandlerParts} [h]
 * @returns {CaptureOps}
 */
export function captureOps(c, url, body, env, h = {}) {
  /* R115: the store's environment is the instance clock's source (`BIO_NOW_MS`), so every op this map answers reads it */
  if (env && typeof env === "object" && isFields(env)) c.clockEnv = env;
  /* The body, its fields read by name: `given` is `body` itself (null stays null, undefined undefined), stated as fields. */
  const given = isFields(body) ? body : body === null ? null : undefined;
  /** @param {string} k @returns {string | null} */
  const q = (k) => url.searchParams.get(k);
  const viewerOf = () => (url.searchParams.has("viewer") ? q("viewer") : undefined);
  const page = { limit: q("limit") || READ_LIMIT.default, after: q("after") || null };
  return {
    capturelimit: () => c.captureLimit(q("runtime") || "subrequests"),
    siteassets: () => { const a = given || { host: q("host") }; return c.siteAssets({ after: page.after, ...a, limit: a.limit ?? page.limit }); },
    recordsiteassets: () => c.recordSiteAssets(given || {}),
    reusedparts: () => c.reusedParts(q("id")),
    recordreuseverdicts: () => c.recordReuseVerdicts(given || {}),
    reuseverdicts: () => c.reuseVerdicts({ bundleId: q("bundle"), sourceCapture: q("capture"), limit: page.limit }),
    renderadmit: () => c.renderAdmit(given || {}),
    renderspend: () => c.renderSpend(given || {}),
    recordlinks: () => c.recordLinks(given || {}),
    resolvelinks: () => c.resolveLinks({ sourceCapture: q("capture"), viewer: viewerOf(), ...page }),
    linksto: () => c.linksTo({ address_norm: q("address"), viewer: viewerOf(), ...page }),
    recordlinkverdict: () => c.recordLinkVerdict(given || {}),
    navchanges: () => c.navChanges({ host: q("host"), limit: q("limit"), viewer: viewerOf() }),
    derivesitechrome: () => c.deriveSiteChrome({ host: q("host"), limit: q("limit"), after: q("after") }),
    chromeof: () => c.chromeOf({ host: q("host"), ...page }),
    recordsourceoutcome: () => c.recordSourceOutcome(given || {}),
    /* R90 (N983, K3027): judged at the server's instant, this module's clock: a `now` in the query or body is never read. */
    sourcereach: () => c.sourceReachability({ addressNorm: q("address") }),
    taskenqueue: () => c.taskEnqueue(given || {}),
    savecapturesession: () => c.saveCaptureSession(given || {}),
    loadcapturesession: () => c.loadCaptureSession({ session: q("session") }),
    dropcapturesession: () => c.dropCaptureSession({ session: q("session") }),
    sitechrome: () => c.siteChrome({ host: q("host"), threshold: Number(q("threshold")) || 0.6, limit: page.limit }),
    recordcapturelimit: () => c.recordCaptureLimit(given || {}),
    /* R76, R77, R79, R81: by the caller's stamped viewer; an unstamped call sees nothing. The author is the stamp. */
    gradenote: () => c.gradeNoteOf({ captureSha: q("capture") ?? (given && given.captureSha), viewer: q("viewer") ?? "" }),
    /* R95 (T50): one capture's grade, by the caller's stamped viewer as `gradenote` is. */
    capturegrade: () => c.captureGradeOf({ captureSha: q("capture") ?? (given && given.captureSha), viewer: q("viewer") ?? "" }),
    /* R96 (T51): `check` is the only act that reaches outside, and only from a member session (the stamp `by`). */
    heldat: () => c.heldAt({ address: q("address"), sha256: q("sha256"), check: q("check") === "1" || q("check") === "true",
                              viewer: q("viewer") ?? "", member: q("by") }),
    /* R101 (fix round 3, C9): a mutating member act; `by` and the viewer are the control plane's stamps, never the body's, and the
       instant is this instance's clock. */
    captureseenin: () => c.fileSeenIn({ captureSha: (given && given.captureSha) ?? q("captureSha"), project: (given && given.project) ?? q("project"),
                                        by: q("by"), viewer: q("viewer") ?? "" }),
    heldcaptures: () => c.heldCaptures({ member: q("member"), project: q("project"), bundle_id: q("bundle_id"), bundle_ids: q("bundle_ids"), sort: q("sort"), dir: q("dir"), ...page,
                                         state: q("state"), fields: q("fields"), viewer: q("viewer") ?? "" }),
    heldsetaside: () => c.setAside({ ids: given && given.ids, reason: given && given.reason, author: q("by") ?? q("author"),
                                     viewer: q("viewer") ?? "" }),
    heldrestore: () => c.restoreHeld({ ids: given && given.ids, reason: given && given.reason, author: q("by") ?? q("author"),
                                       viewer: q("viewer") ?? "" }),
    reattest: () => c.reattest({ ...(given || {}), by: q("by") ?? (given && given.by) ?? null }),
    lateattestations: () => c.lateAttestationsOf(q("capture") ?? (given && given.captureSha)),
    /* R98 (K4206): the account's instant is this instance's clock, as `op=sourcereach` takes its own (R90): a body's `at` is
       not read, so a member cannot date an account the signature does not cover. In-process callers may still pass `at`. */
    captureaccount: () => c.recordCaptureAccount({ ...(given || {}), at: undefined, by: q("by") ?? (given && given.by) }),
    /* N388: the accounts answer by the caller's sight; an unstamped call sees nothing (REC-30's fail-closed posture). */
    captureaccounts: () => c.captureAccountsOf(q("capture") ?? (given && given.captureSha), { viewer: q("viewer") ?? "" }),
    /* R113 (fix round 9; G127f): a file past the request-body ceiling sent in parts. `by` is the control plane's stamp, never the body's; `captureuploadpart`'s body is the
       part's raw bytes (as `captureupload`'s is the file's), its fields in the address; the whole's digest, the size and the member's words travel in the begin alone. */
    captureuploadbegin: () => c.beginPartedUpload({ sha256: given && given.sha256, bytes: given && given.bytes, statement: given && given.statement, name: given && given.name,
                                                    type: given && given.type, by: q("by") ?? undefined, bounds: h.bounds ?? null, key: h.key ?? null }),
    captureuploadpart: () => c.putUploadPart({ upload: q("upload"), index: q("index") === null || q("index") === "" ? null : Number(q("index")), sha256: q("sha256"), bytes: body,
                                              by: q("by") ?? undefined, declared: q("declared") ? Number(q("declared")) : null, ledger: h.ledger ?? null, key: h.key ?? null }),
    captureuploadcomplete: () => c.completePartedUpload({ upload: given && given.upload, parts: given && given.parts, by: q("by") ?? undefined, key: h.key ?? null }),
    captureuploadabort: () => c.abortPartedUpload({ upload: (given && given.upload) ?? q("upload"), by: q("by") ?? undefined, key: h.key ?? null }),
    /* K72 (11): the Worker's op forwards here with the control plane's stamps in the query. */
    /* R106 (fix round 6, G32): a fetch of an address the record already holds from a plain fetch is made conditional on that copy (the
       digest handed to `acquisition` as `heldSha`), so an unchanged source is not downloaded again; the caller's sight decides which copy. */
    acquire: () => {
      const heldSha = c.heldCopyToCompare(given || {}, q("viewer") ?? "");
      return c.acquire(given || {}, { cls: q("cls"), member: q("member") === "1", sessMember: q("sessMember") || null,
                                    storeName: q("store") || "bio", ...(heldSha ? { heldSha } : {}), ...(h.timings ? { timings: h.timings } : {}) });
    },
    archivelookup: () => c.archiveLookup({ address: (given && given.address) || q("address") }),
    /* R73 (T35; `acquisition` R38, R41): the archive, through this store; `by`, `cls` and the viewer are the control
       plane's stamps, never the body's, and the body names only the archive. */
    unpack: () => c.unpack({ archiveSha: (given && given.archiveSha) || q("archive"), by: q("by"), cls: q("cls"), member: q("member") === "1" }),
    /* R73 (T50; `acquisition` R46): a member's open captures; `by` is the control plane's stamp, never the body's, and the
       instant is this instance's clock, never the request's. */
    opencaptures: () => c.openCaptures({ by: q("by") }),
    archivelist: () => c.archiveList({ archiveSha: q("archive") ?? (given && given.archiveSha), viewer: q("viewer") ?? "",
                                       state: q("state"), ...page }),
  };
}

/* R97 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  gradenote: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("capture.declared.gradenote", "read: one capture's grade note, the words op=acquire's answer carries, keyed by capture sha, null for a capture the viewer may not see; writes nothing"),
    fields: { accepts: ["capture","captureSha"], requires: [] } },
  archivelist: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("capture.declared.archivelist", "read: a held archive's entries, each one's state and, when not filed, its refusal by name; writes nothing"),
    fields: { accepts: ["archive","archiveSha","state","limit","after"], requires: [["archive","archiveSha"]] } },
  heldcaptures: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("capture.declared.heldcaptures", "read: the collected documents not set aside, awaiting a member's decision, as the viewer may see them; writes nothing"),
    fields: { accepts: ["member","project","bundle_id","bundle_ids","sort","dir","limit","after","state","fields"], requires: [] } },
  heldsetaside: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("capture.declared.heldsetaside", "held-directed: a member sets one or more held documents aside with one reason, keyed by their ids, reached from the held list; the set is refused whole or recorded whole, and nothing is deleted"),
    fields: { accepts: ["ids","reason"], requires: ["ids","reason"] } },
  reattest: { classes: ["admin","member","probe"], mutating: true, weight: "attested", description: localize("capture.declared.reattest", "self-attested-capture-directed: asks a timestamp authority, and for a public locator a fresh co-archive, over a capture held without co-attestation, keyed by capture sha; appends a late attestation stating it proves the bytes existed by now, not at capture; reached from a case's pre-flight"),
    fields: { accepts: ["captureSha","locator"], requires: ["captureSha"] } },
  heldrestore: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("capture.declared.heldrestore", "held-directed: a member restores documents set aside, with one reason, keyed by their ids, reached from the held list; the set-aside stays in the record"),
    fields: { accepts: ["ids","reason"], requires: ["ids","reason"] } },
  /* K4208 (T51 FR-52, wave 3): the census reads the screens send. `heldat` takes exactly one of `address` and `sha256` (R96; the
     refusal names the one it was given, or `address` when neither); `by` and `viewer` are stamps. `check` is accepted, never required. */
  heldat: { classes: ["admin","member","probe"], machineClasses: ["admin","probe"], mutating: false, weight: "read", description: localize("capture.declared.heldat", "read: whether an address is held and where its capture stands (`capture` R96); its one write is the governor's bookkeeping, and no record"),
    fields: { accepts: ["address","sha256","check"], requires: [["address","sha256"]] } },
  /* R95: the digest is `capture` in the query or `captureSha` in the body; a missing one is the required-argument refusal naming `captureSha`. */
  capturegrade: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("capture.declared.capturegrade", "read: one capture's grade, keyed by capture sha (`capture` R95); writes nothing"),
    fields: { accepts: ["capture","captureSha"], requires: [["capture","captureSha"]] } },
  /* R69: an absent or malformed digest answers as an unknown one does, with no accounts (an unseen capture and an unknown one read alike),
     so it is not required: no refusal names it. */
  captureaccounts: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("capture.declared.captureaccounts", "read: one capture's signed accounts from its capturing member, keyed by capture sha; writes nothing"),
    fields: { accepts: ["capture","captureSha"], requires: [] } },
  /* K4206 (T51 FR-52): `acquire` hands its body to acquisition's act, which reads these fields; a call with none of locator,
     continue or address is refused naming the locator (BAD_LOCATOR), an archive call without address naming it (BAD_ADDRESS).
     `matchedSweep` is never read from the body (acquisition R31), so it is not declared. */
  acquire: { classes: ["admin","member","probe","daemon"], mutating: true, weight: "substrate", description: localize("capture.declared.acquire", "substrate: the fetch layer (M2')"),
    fields: { accepts: ["address","at","authority","coArchive","continue","file","for","locator","project","render","request","subresources","via"], requires: [["locator","continue","address"]] } },
  /* R101 (T51 fix round 3; C9): a member files a held document in a project; `by` and `viewer` are stamps, so only the two body
     fields are accepted, and both are required (an absent one is the required-argument refusal naming it). It is a corpus write,
     so it needs `contribute` (op-declarations R80: a mutating op with no hand row names its capability); the project fence is
     membership's `projectAuthority`, asked in `fileSeenIn`. */
  captureseenin: { classes: ["admin","member","probe"], mutating: true, stamps: ["by","viewer"], needs: "contribute", weight: "observational", description: localize("capture.declared.captureseenin", "member-directed: a member records once that she filed a held document in a project; a repeat changes nothing, and no reason is asked (capture R101)"),
    fields: { accepts: ["captureSha","project"], requires: ["captureSha","project"] } },
  /* R113 (fix round 9; G127f; K4891): a file past the request-body ceiling is sent in parts through the Worker: begin (the file's digest and size, and what R86 asks of an
     upload), each part in order (its raw bytes the body, its index and digest in the address), complete (the parts' digests in order) and abort. `by` is a stamp; each
     is a member's own act in her own name (the founder's session too, K5056: the classes `captureupload` admits) and needs `contribute` as `captureupload` does. */
  captureuploadbegin: { classes: ["admin","member"], mutating: true, stamps: ["by"], needs: "contribute", weight: "observational", description: localize("capture.declared.captureuploadbegin", "upload-directed: a member begins sending a file too large for one request in parts, naming its digest, its size and where it came from; nothing is held until its parts arrive (capture R113)"),
    fields: { accepts: ["sha256","bytes","statement","name","type"], requires: ["sha256","bytes","statement"] } },
  captureuploadpart: { classes: ["admin","member"], mutating: true, stamps: ["by"], needs: "contribute", weight: "observational", description: localize("capture.declared.captureuploadpart", "upload-directed: a member sends one part of a file begun in parts, in order, its raw bytes the request's body (capture R113)"),
    fields: { accepts: ["upload","index","sha256"], requires: ["upload","index","sha256"] } },
  captureuploadcomplete: { classes: ["admin","member"], mutating: true, stamps: ["by"], needs: "contribute", weight: "observational", description: localize("capture.declared.captureuploadcomplete", "upload-directed: a member completes a file sent in parts, naming the parts' digests in order; the file is then held under its own digest as an upload is (capture R113)"),
    fields: { accepts: ["upload","parts"], requires: ["upload","parts"] } },
  captureuploadabort: { classes: ["admin","member"], mutating: true, stamps: ["by"], needs: "contribute", weight: "reversible", description: localize("capture.declared.captureuploadabort", "upload-directed: a member abandons a file begun in parts; what was sent is discarded and nothing is held (capture R113)"),
    fields: { accepts: ["upload"], requires: ["upload"] } },
  /* K4206 (T51 FR-52; R98): `text` is read, and an empty one is C-118.6 by its row's words (R69), so it is accepted and not
     required; a missing captureSha names itself (R98), a missing signature is refused naming the signature. The instant is
     the server's (R98), so `at` is not declared. */
  captureaccount: { classes: ["admin","member","probe"], mutating: true, weight: "attested", description: localize("capture.declared.captureaccount", "self-attested-capture-directed: the capturing member appends a signed account of when and how they captured it, keyed by capture sha; refused to anyone else; reached where the case marks the capture self-attested"),
    fields: { accepts: ["captureSha","signature","text"], requires: ["captureSha","signature"] } },
});
