/* provenance — the record's trust root (requirements: `build/requirements/provenance.md`). It holds the register,
 * which says which bundle is the one home of each captured byte sequence; the plane's own acquisition receipts, which
 * say which bytes it fetched from which address, by which route and when; the capture grade a capture's route earns;
 * and a member's firsthand observation, the one capture whose bytes are a person's own words. A hop attests bytes,
 * address and time, never the credibility of the content. Each document's chain of hops and the route marker are
 * `provenance-routes`', and trusted timestamps over capture hashes and the instance's key are `attestation`'s (N512,
 * T25); the pure copies held here for their importers through T25 were deleted in T26 (N516).
 *
 * Extracted from the legacy modules (T4-2; K49, K59, K72): `store.mjs` (the register write and the testimony fence
 * that ran inside `promote`, `testify`, the register audit, census and holds, the receipts and the version chain),
 * `index.mjs` (`partsHeld` and the `registeraudit` handler), `schema.mjs` (its tables, now `./schema.mjs`) and
 * `bio-checks.mjs` (the C-18 register arms, now `./register-checks.mjs`; since T18 the refusal families C-24, C-53
 * and C-103 too, now `./checks.mjs`). The `registeraudit` Worker arm is `./ops.mjs`' since T18.
 * The legacy code's comments moved with it, each re-pointed to this module's own names where it named the store's.
 *
 * REACHED as `provenanceOf(host, deps)` (K61): one instance per host (the Durable Object's `ctx`), created on the first
 * call with `deps` and returned to every later caller. At creation it declares its tables to record-core's purge,
 * registers its check and projection with promotion (R1–R3, R42–R46), and with record-core its audit check (R59, N92)
 * and its figure (R55; record-core R63). The testimony path's later work is the slot later modules register on (R52,
 * `onTestimony`, `testimonySlot`), and its ops are `./ops.mjs`'s `provenanceOps` (R53).
 * `deps`:
 *   record, membership, promotion  the modules it uses, `recordOf(host)`, `membershipOf(host)`, `promotionOf(host)`
 *                                  unless a test passes its own.
 *   now           the module's clock, an ISO instant (default: the wall clock). R1's `registered` and
 *                 `last_registered`, R13's receipts when a caller gives none, R28's `recorded_at` and R29's `at`
 *                 read it, never a caller's time.
 *   order         the modules' total order (ids) R47's listeners run in: membership's `MODULE_ORDER`, the one list
 *                 promotion's steps run in too, unless a test passes its own. */

import { parseFrontmatter, isMachineIdentity, createSha256, EARNED_CAPTURE_CEILING, BASIS_GRADES,
         TESTIMONY_GRADE } from "../record-grammar/index.mjs";
import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate, GATE_MARK, listenerRefusal, MODULE_ORDER } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { ARCHIVE_DEPTH_MAX } from "../ooxml.mjs";
import { migrateProvenance } from "./schema.mjs";
import { registerChecks, RECEIVED_NOT_FETCHED, DOORBELL_ORIGIN } from "./register-checks.mjs";
import { REGISTER_ENTRY_CHECKS, TESTIMONY_CHECKS, VERSION_CHAIN_CHECKS, PROVENANCE_ACT_CHECKS } from "./checks.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { boundOf } from "../read-bounds.mjs";
import { releasableBundle } from "./releasable.mjs";

export { releasableBundle } from "./releasable.mjs";

export { PROVENANCE_SCHEMA } from "./schema.mjs";

/** The tables this module owns (R41): no other module declares, writes or reshapes them. */
export const PROVENANCE_TABLES = ["register", "register_parts", "captured_locators", "origin_declarations", "authority_decisions"];
export { registerChecks, RECEIVED_NOT_FETCHED, DOORBELL_ORIGIN, UNPACKED_METHOD, UPLOAD_ORIGIN,
         UPLOADED_METHOD } from "./register-checks.mjs";
export { REGISTER_ENTRY_CHECKS, VERSION_CHAIN_CHECKS, PROVENANCE_ACT_CHECKS, TESTIMONY_CHECKS } from "./checks.mjs";

/** @import { RecordCore, Hid, Row, SqlValue } from "../record-core/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { StepContext, PromoteAnswer, Refusal, StepRefusal } from "../promotion/index.mjs" */
/** @import { Json, JsonObject, Finding, Resolve, GradeVia, ArchiveOrigin, AuthorityDecision } from "./register-checks.mjs" */

/* ---- the module's own kinds ---- */

/* A row of this module's own tables (or record-core's, read on its read contract) is record-core's `Row`, column by
   column, each value record-core's `SqlValue` as SQLite hands it over (a blob among them). */
/** The storage's SQL, as this module asks it: each statement's rows, record-core's `Row`. @typedef {{exec(query: string, ...bindings: unknown[]): Iterable<Row, undefined, undefined>}} Sql */
/** A Durable Object's storage, as this module reads it: its SQL, only read here. @typedef {{readonly sql: Sql}} Storage */
/** The host `provenanceOf` takes: a Durable Object's state, whose `storage` it reads, only read here. @typedef {{readonly storage: Storage}} ProvenanceHost */
/** An object read member by member. @typedef {{readonly [member: string]: unknown}} Members */
/** A refusal carrying its catalogue row. @typedef {{ok: false, reason: string, code: string, check: string, translation: string, detail: string}} RowRefusal */
/**
 * The C-18 arms' input, as `registerChecks` takes it: the files, the elided paths, the front matter and the record's
 * answers an `unpacked` document is judged against.
 * @typedef {{files?: {[key: string]: string | Uint8Array} | null | undefined | Map<string, string | Uint8Array>, elided?: string[] | null | undefined | Set<string>, fm?: JsonObject | null | undefined, resolve?: Resolve | null | undefined}} ChecksArgs
 */
/** The C-18 arms' input read from an image. @typedef {{files?: {[key: string]: string | Uint8Array} | null | undefined | Map<string, string | Uint8Array>, elided?: string[] | null | undefined | Set<string>, fm?: JsonObject | null | undefined}} ChecksImage */
/** A part of a whole as a register list or a document names it. @typedef {{sha256: string, path: string, bytes: number}} WholePart */
/** R75, R77: a part of a whole as the register list sends it; an old-shape part row's size is as sent. @typedef {{sha256: string, path: string, bytes: unknown}} FoldedPart */
/**
 * R75, R77: one whole of a promotion's register list, folded.
 * @typedef {{sha256: string, path: unknown, encoding: unknown, bytes: unknown, parts: FoldedPart[] | null}} FoldedWhole
 */
/**
 * R75, R77: an entry of the register list that cannot be read as a whole or a part of one.
 * @typedef {{kind: "digest" | "bytes" | "orphan", index: number, part?: number | null, sha256: unknown, path: unknown, bytes?: unknown}} RegisterFault
 */
/** R72: a whole the bundle's own register document states as held in parts. @typedef {{sha256: string, parts: WholePart[], bytes: number, path: string, encoding: string}} StatedWhole */
/** R7: a part as `partsHeld` is handed it. @typedef {{file?: string | null | undefined, sha256: string, bytes: number}} HeldPart */
/** R7: a part named in an answer. @typedef {{file: string | null | undefined, sha256: string, bytes: number}} PartName */
/** R7: what `partsHeld` found. @typedef {{missing: PartName[], disagree: (PartName & {stored_bytes?: unknown, stored_sha256?: string})[], unverified: (PartName & {why: string})[]}} PartsHeld */
/** R7, R8: an object of the evidence store, read whole. @typedef {{arrayBuffer: () => Promise<ArrayBuffer>}} EvidenceObject */
/**
 * R7, R8: the evidence store as this module asks it, keyed by digest: `head` answers the object's metadata (its `size`,
 * and `checksums.sha256` where the store kept one) or null, `get` the object or null, always whole: this module hands
 * `get` the key alone, never a range or any other option, so a store whose `get` also takes options of its own fits.
 * @typedef {{readonly head: (key: string) => Promise<unknown>, readonly get: (key: string, options?: undefined) => Promise<EvidenceObject | null>}} Evidence
 */
/** R6: the parts the holding bundle's register names for a capture. @typedef {{state: "none"} | {state: "named", parts: PartName[]} | {state: "unreadable", why: string}} PartsNamed */
/** R8: a register row as the audit classifies it. @typedef {{capture_sha: string, bundle_id: string, path: string, encoding: string, bytes: number, registered: string}} RegisterRow */
/** R8: an unresolved register row, with the parts its bundle's register names. @typedef {RegisterRow & {class: "orphan" | "unresolved", named_parts?: PartsNamed}} UnresolvedRow */
/**
 * R8: every register row classified, before the evidence store is probed.
 * @typedef {{ok: true, total: number, live: number, superseded: number, historical: number, orphan: number, unresolved: UnresolvedRow[], needsCaptureProbe: number}} RegisterRows
 */
/** R8: the classification `registerAuditReport` finishes. @typedef {{total?: unknown, live?: unknown, superseded?: unknown, historical?: unknown, unresolved?: readonly UnresolvedRow[]}} Classified */
/**
 * R8: a sample row of the audit's report: the register row, its class, and why; a mismatched row's `registered` is the
 * size the register states and `stored` the size held.
 * @typedef {{capture_sha: string, bundle_id: string, path: string, encoding: string, bytes: number, registered: unknown, class: string, why?: string, stored?: unknown, missing_parts?: PartName[], disagreeing_parts?: PartName[], unverified_parts?: PartName[]}} AuditSample
 */
/**
 * R8, R9: the register audit's report.
 * @typedef {{total: unknown, live: unknown, superseded: unknown, historical: unknown, captured: number, held_in_parts: number, mismatched: number, unbacked: number, undetermined: number, sound: boolean, probed: boolean, detail: string, sample: AuditSample[]}} AuditReport
 * @bound sample: at most 40 rows
 */
/** A file of a promotion as the step reads it: its path and its text or blob. @typedef {{readonly path?: unknown, readonly text?: unknown, readonly blobSha?: unknown}} PackageFile */
/** An image, path to text or a blob reference, as the C-18 arms read it. @typedef {{readonly [path: string]: unknown}} Image */
/**
 * The promotion gate's answer, as `withRegisterChecks` extends it.
 * @typedef {{readonly ok?: unknown, readonly findings?: readonly unknown[], readonly warnings?: number, readonly [member: string]: unknown}} GateVerdict
 */
/** A C-18 error finding as the gate carries it. @typedef {{check: string, detail: string, repairs?: string[]}} GateError */
/**
 * The gate's answer with the C-18 register arms run after it.
 * @typedef {GateVerdict & {ok: unknown, findings: unknown[], warnings: number}} CheckedVerdict
 */
/**
 * MK-1: the testimony path's payload a package carries under `TESTIMONY_PATH`.
 * @typedef {{captureSha: string, author: string, observedAt: string, recordedAt: string, words: string}} TestimonyPayload
 */
/** R52: the testimony path's own fields, as `testify` wrote them. @typedef {{bundleId: string, captureSha: string, words: string, author: string, observedAt: string, recordedAt: string}} TestimonyOwn */
/**
 * R52: what a registered check or projection is handed: the path's own fields and `earlier`, each earlier projection's
 * answer by module.
 * @typedef {TestimonyOwn & {earlier: {[module: string]: unknown}}} TestimonyFields
 */
/** R52: a registered check of the testimony path. @typedef {(t: TestimonyFields) => unknown} TestimonyCheck */
/** R52: a registered projection of the testimony path. @typedef {(t: TestimonyFields) => unknown} TestimonyProject */
/** A registered function's refusal, as it came: `ok` false and its own members. @typedef {{readonly ok: false, readonly [member: string]: unknown}} Refused */
/**
 * R52: the testimony slot, run with the promotion's step context: `check` answers the first registered check's refusal
 * or null, `project` the first registered projection's refusal, or the projections' answers joined as `testimony`, or
 * null on a promotion without the testimony path.
 * @typedef {{check: (c: StepContext) => Refused | null, project: (c: StepContext) => Refused | {testimony: {[member: string]: unknown}} | null}} TestimonySlot
 */
/**
 * R47: what a receipt listener is handed.
 * @typedef {{address: unknown, address_norm: unknown, capture_sha: unknown, via: string, retrieval_locator: unknown, retrieved: string, observation: Observation, reputation: Members | null, by: string | null, statement: string | null, context: unknown}} ReceiptEvent
 */
/** R47: a receipt listener. @typedef {(event: ReceiptEvent) => unknown} ReceiptListener */
/** R14: which of the three a look was. @typedef {"new" | "unchanged" | "changed"} Observation */
/**
 * R47: each listener's outcome.
 * @typedef {{module: string, outcome: "ran" | "refused", answer: unknown} | {module: string, outcome: "threw", error: string}} ListenerOutcome
 */
/** R13, R14, R47: `recordReceipt`'s answer; `address_norm` as given. @typedef {{recorded: false} | {recorded: true, address_norm: {}, via: string, observation: Observation, listeners: ListenerOutcome[]}} ReceiptRecorded */
/**
 * R13, R61, R63: `recordReceipt`'s arguments.
 * @typedef {Object} ReceiptArgs
 * @property {unknown} [address]
 * @property {unknown} [addressNorm]
 * @property {unknown} [captureSha]
 * @property {unknown} [retrieved]
 * @property {unknown} [via]
 * @property {unknown} [retrievalLocator]
 * @property {unknown} [reputation]
 * @property {unknown} [by]
 * @property {unknown} [statement]
 * @property {unknown} [context]
 */
/** R63: one sighting of an upload. @typedef {{by: string | null, statement: string | null, at?: string}} Sighting */
/**
 * R16, R60: a receipt as answered.
 * @typedef {{address_norm: string, address: string, capture_sha: string, via: string, retrieval_locator: string | null, first_retrieved: string, last_retrieved: string, observations: number, reputation: Json, uploads: Json[] | null}} Receipt
 */
/** R24–R27, R51, R59, R63: the archive an unpacked capture's answer came through. @typedef {{sha256: string, through: number[], route: string, basis: string}} ArchiveRoute */
/** R51, R63: the receipt that proves received material existed. @typedef {{address: string, address_norm: string, at: string}} Received */
/**
 * R24–R27, R51, R59, R63: `captureGrade`'s answer.
 * @typedef {Object} CaptureGrade
 * @property {string | null} grade
 * @property {string} route
 * @property {boolean} determined
 * @property {string} basis
 * @property {string} why
 * @property {string} [testimony]
 * @property {string} [ceiling]
 * @property {Received} [received]
 * @property {ArchiveRoute} [archive]
 */
/** R24–R27: what one grade reads of the record. @typedef {{authored: SqlValue | undefined, locs: Loc[]}} Facts */
/** @returns {Map<string, Facts>} */
const noFacts = () => new Map(/** @type {[string, Facts][]} */ ([]));
/** R24–R27: one receipt as a grade reads it. @typedef {{via: string, retrieval_locator: string | null, address: string, address_norm: string, first_retrieved: string}} Loc */
/** R62: `fetchedByThisCopy`'s answer. @typedef {{fetched: boolean, routes: string[], archive: string | null}} Fetched */
/** R4: a capture's home. @typedef {{bundleId: string, path: string, encoding: string, bytes: number, registered: string, authored: boolean}} Home */
/** R5: `registerHolds`' answer. @typedef {{ok: true, sha: string | null, asked: boolean, registered: boolean | null, acquired: boolean | null, parts?: PartsNamed}} Holds */
/**
 * R11, R73: a register row of a bundle.
 * @typedef {{capture_sha: string, path: string, bytes: number, encoding: string, registered: string, authored: boolean, whole: 0 | 1, parts?: WholePart[]}} RegisteredRow
 */
/** R78: a part of a whole. @typedef {{sha256: string, bytes: number}} PartOf */
/** R11, R73, R74: a register row as `registerOf` answers it. @typedef {{capture_sha: string, bundle_id: string, whole: 0 | 1}} RegisterEntry */
/** R12, R73: a capture in the order the record first held it. @typedef {{capture_sha: string, held_at: string}} HeldCapture */
/**
 * R10: the census of displaced homes.
 * @typedef {{ok: true, register: {rows: number, home_absent: number}, files: {rows: number, displaced: number}, history: {rows: number, displaced: number}, shas: number, listed: CensusEntry[], first_holder: "UNDETERMINED", rewritten: 0, note: string}} Census
 * @bound listed: at most `limit`, default 50, at most 500
 */
/** R10: one displaced home. @typedef {{capture_sha: string, home: {bundle_id: string, path: string}, held_by: {table: string, bundle_id: string, path: string, snap_key?: string}[]}} CensusEntry */
/** R29: a declared origin. @typedef {{ok: true, bundleId: string, system: string, by: string, at: string, seq: number}} OriginDeclared */
/** R30: the standing declared origin. @typedef {{system: string, by: string, at: string}} Origin */
/** R70: the declared origins of a document. @typedef {{ok: true, bundleId: string, origins: {seq: number, system: string, by: string, at: string}[]}} Origins */
/** R65: a recorded decision. @typedef {{ok: true, bundle: string, capture: string, outcome: string, authority: string | null, basis: string, by: string, at: string, seq: number}} AuthorityDeclared */
/**
 * R66: one entry of a document's authority history.
 * @typedef {{source: "register", authority_state: string, authority: string | null, basis: string | null, by: null, at: string | null} | {source: "decision", outcome: string, authority_state: string, authority: string | null, basis: string, by: string, at: string, seq: number}} AuthorityEntry
 */
/** R66: a document's standing authority. @typedef {{authority_state: string, authority: string | null, basis: string | null, by: string | null, at: string | null, reviewed: boolean, history: AuthorityEntry[]}} Authority */
/** R80: the standing authority of a document's captures. @typedef {{ok: true, bundleId: string, captures: {capture_sha: string, path: string | null, authority: Authority | null}[]}} Authorities */
/** R17: a version as the chain answers it. @typedef {{capture_sha: string, bundle_id: string, first_retrieved: string, last_retrieved: string, observations: number, sightings: number, via: string[], address: string, path: string, encoding: string, bytes: number, registered: string}} Version */
/**
 * R17, R18: the version chain of one address.
 * @typedef {{ok: true, address_norm: string, documents: 0 | 1, versions: Version[], count: number, total: number, limit: number, offset: number, truncated: boolean, at: Version | null, at_index: number | null, predecessor: Version | null}} VersionChain
 * @bound limit: clamped to 1..1000, 200 when absent or not a number
 */
/** R28: `testify`'s answer. @typedef {{ok: true, bundle_id: string, bundle_sha: unknown, capture_sha: string, file: string, bytes: number, words_bytes: number, content_id: unknown, authored: true, origin: "member", actor_class: "member", author: string, observed_at: string, recorded_at: string, axes: TestimonyAxes, says: string}} Testified */
/**
 * R28: `testify`'s refusal when the observation's bundle cannot be composed for release (R81's `NO_DOCUMENT_DIGEST`,
 * `NO_CHAIN`, `NO_SNAPSHOT`, `NO_FRONT_MATTER`): the reason, the same code, and the detail, as `releasableBundle` names them.
 * @typedef {{ok: false, reason: string, code: string, detail: string}} TestifyFileRefusal
 */
/** R28: `testify`'s answer: the observation recorded, or a refusal: its own (C-53), the bundle's composition, or the promotion's as it came. @typedef {Testified | (RowRefusal & {[member: string]: unknown}) | TestifyFileRefusal | Refusal | StepRefusal} TestifyAnswer */
/** R28: the three axes an observation states. @typedef {{capture: {grade: null, determined: false, undetermined_because: string, why: string}, connection: {grade: null, determined: false, why: string}, testimony: {grade: string, determined: true, why: string}}} TestimonyAxes */
/**
 * The modules provenance uses, and its clock and order, handed in by its factory or a test.
 * @typedef {Object} ProvenanceDeps
 * @property {Storage} [storage]
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {PromotionPort} [promotion]
 * @property {() => string} [now]
 * @property {readonly string[]} [order]
 */
/**
 * What this module asks of promotion: the registration of its step (R39) and a promotion (R28).
 * @typedef {{registerStep: (module: string, step: {check: (c: StepContext) => unknown, project: (c: StepContext) => unknown}) => unknown, promote: (pkg: unknown) => PromoteAnswer}} PromotionPort
 */

/** @param {ArrayBuffer | ArrayLike<number>} b @returns {string} */
const hexBytes = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
/** @param {number} n @returns {string} */
const rand = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** @param {unknown} v @returns {v is Members} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} iso @returns {string} */
const secondOf = (iso) => String(iso).replace(/\.\d+Z$/, "Z");
/* A JSON parse that answers null for text that does not parse (the legacy store's `safeJson`). */
/** @param {string} text @returns {Json} */
function safeJson(text) {
  try { return /** @type {Json} */ (JSON.parse(text)); } catch { return null; }
}
/* This module's own columns, as SQLite hands them back, read at the type their table declares (`schema.mjs`): a TEXT
   column is a string, an INTEGER column a number, and a nullable one may also be null. Each answers its column's value
   exactly as SQLite gave it. */
/** @param {SqlValue | undefined} v a TEXT column's value @returns {string} */
const textOf = (v) => (typeof v === "string" ? v : String(v));
/** @param {SqlValue | undefined} v a nullable TEXT column's value @returns {string | null} */
const textOrNull = (v) => (v === null || v === undefined ? null : textOf(v));
/** @param {SqlValue | undefined} v an INTEGER column's value @returns {number} */
const numberOf = (v) => (typeof v === "number" ? v : Number(v));
/* A member of a parsed JSON value, or undefined where it is no object. */
/** @param {Json | undefined} v @param {string} k @returns {Json | undefined} */
const member = (v, k) => (v !== null && typeof v === "object" && !Array.isArray(v) ? v[k] : undefined);
/* A receipt as R16 and R60 answer it: every column, `reputation` (R61) read back to the object stored, null when none,
   and `uploads` (R63) read back to its sightings, null on a receipt of any other route. */
const RECEIPT_COLUMNS = "address_norm, address, capture_sha, via, retrieval_locator, first_retrieved, last_retrieved, "
                      + "observations, reputation, uploads";
/** @param {SqlValue | undefined} text @returns {Json[] | null} */
const uploadsOf = (text) => { const a = typeof text === "string" ? safeJson(text) : null; return Array.isArray(a) ? a : null; };
/* Every column RECEIPT_COLUMNS reads is named here, in its order, so the receipt holds exactly those. */
/** @param {Row} r @returns {Receipt} */
const receiptRow = (r) => ({ address_norm: textOf(r.address_norm), address: textOf(r.address), capture_sha: textOf(r.capture_sha),
                             via: textOf(r.via), retrieval_locator: textOrNull(r.retrieval_locator),
                             first_retrieved: textOf(r.first_retrieved), last_retrieved: textOf(r.last_retrieved),
                             observations: numberOf(r.observations),
                             reputation: typeof r.reputation === "string" ? safeJson(r.reputation) : null,
                             uploads: uploadsOf(r.uploads) });
/* A digest as the register keys it: a `sha256:` prefix and case ignored (R5). */
/** @param {unknown} v @returns {string | null} */
const bareSha = (v) => (typeof v === "string" ? v.trim().replace(/^sha256:/, "").toLowerCase() : null);
/* SQLite's order over text with nulls first, so a grade read in code ranks receipts as the statement it replaced did. */
/** @param {string | null | undefined} a @param {string | null | undefined} b @returns {number} */
const cmp = (a, b) => (a === b ? 0 : a == null ? -1 : b == null ? 1 : a < b ? -1 : 1);

/* The document's front matter promotion hands a step (its `docFm`), parsed by record-grammar's reader into the
   restricted grammar's values; promotion states it only as an object read member by member. */
/** @param {unknown} fm @returns {JsonObject | null} */
const frontMatter = (fm) => (isObj(fm) ? /** @type {JsonObject} */ (fm) : null);

/** R8: a register row as the audit reads it. @param {Row} r @returns {RegisterRow} */
const registerRow = (r) => ({ capture_sha: textOf(r.capture_sha), bundle_id: textOf(r.bundle_id), path: textOf(r.path),
                              encoding: textOf(r.encoding), bytes: numberOf(r.bytes), registered: textOf(r.registered) });
/* A value that may be a list, as a list: itself when it is an array, else none. */
/** @param {unknown} v @returns {readonly unknown[]} */
const listOf = (v) => (Array.isArray(v) ? v : []);
/** @param {unknown} n @returns {n is number} */
const statedBytes = (n) => Number.isSafeInteger(n) && typeof n === "number" && n >= 0;

/* R72: the captures a register document states as held in parts, each as the register row of its whole sha: the
   document's `capture.sha256` beside a non-empty list of `parts`, every part with a 64-hex digest. The row has no file
   of its own: its `path` is the file the document names for the whole (which the bundle does not hold), its `bytes`
   the size the document states, else the parts' sum. A document whose parts are malformed registers nothing here
   (C-18.1 refuses it at the write); `skip` is the digests the promotion already registers by its own entry. */
/** @param {Json} reg the bundle's register document, as parsed @param {Set<string>} [skip] @returns {StatedWhole[]} */
function wholesOf(reg, skip = new Set()) {
  /** @type {StatedWhole[]} */
  const out = [];
  /** @type {Set<string>} */
  const seen = new Set();
  const docs = member(reg, "documents");
  for (const d of Array.isArray(docs) ? docs : []) {
    const dParts = member(d, "parts"), capture = member(d, "capture");
    if (!isObj(d) || !Array.isArray(dParts) || !dParts.length || !isObj(capture)) continue;
    const sha256 = bareSha(member(capture, "sha256"));
    if (!sha256 || !/^[0-9a-f]{64}$/.test(sha256) || skip.has(sha256) || seen.has(sha256)) continue;
    const shas = dParts.map((p) => (isObj(p) ? bareSha(member(p, "sha256")) : null));
    /** @type {string[]} */
    const named = [];
    for (const x of shas) if (x && /^[0-9a-f]{64}$/.test(x)) named.push(x);
    if (named.length !== shas.length) continue;
    const sizes = dParts.map((p) => member(p, "bytes"));
    const sum = sizes.reduce((/** @type {number} */ n, b) => n + (statedBytes(b) ? b : NaN), 0);
    if (!Number.isSafeInteger(sum)) continue;
    /** @type {WholePart[]} */
    const parts = [];
    dParts.forEach((p, i) => {
      const b = sizes[i], file = member(p, "file");
      parts.push({ sha256: named[i] ?? "", bytes: statedBytes(b) ? b : NaN, path: typeof file === "string" ? file : "" });
    });
    const stated = member(capture, "bytes"), file = member(d, "file"), encoding = member(capture, "encoding");
    const bytes = statedBytes(stated) ? stated : sum;
    seen.add(sha256);
    out.push({ sha256, parts, bytes,
               path: typeof file === "string" && file ? file : String(member(dParts[0], "file") ?? ""),
               encoding: typeof encoding === "string" && encoding ? encoding : "binary" });
  }
  return out;
}
/* R75, R77: the register list a promotion carries, folded to its wholes. A row is a whole `{sha256, path, encoding, bytes,
   parts?}`; a multipart document's row carries `parts: [{sha256, path, bytes}]` in order (R75). A part sent as its own row
   (the old shape, R77) is a row whose digest is a file's `blobSha` and whose `path` is `<name>.partNNN`: it is read as a
   part of the whole row whose path is `<name>`, in the order of its number, and is no row of its own. A digest that the
   package's own `data/provenance.json` states as a capture's is that capture's whole, however its path is spelled (a
   document of one part). Answers `{wholes}` or `{fault}`: the first entry that cannot be read, `{kind, index, part?,
   sha256, path}`, so nothing is written for it. */
const PART_NAME = /^(.+)\.part(\d{3,})$/;
const HEX64 = /^[0-9a-f]{64}$/;
/**
 * @param {unknown} register the promotion's register list, as sent
 * @param {unknown} files the promotion's files, as sent
 * @returns {{wholes: FoldedWhole[], fault?: undefined} | {fault: RegisterFault, wholes?: undefined}}
 */
function foldRegister(register, files) {
  const list = listOf(register);
  const fileList = listOf(files);
  /** @type {Set<string>} */
  const blobs = new Set();
  for (const f of fileList) if (isObj(f) && typeof f.blobSha === "string" && f.blobSha) blobs.add(f.blobSha);
  const prov = Array.isArray(files) ? fileList.find((f) => isObj(f) && f.path === "data/provenance.json") : null;
  const provText = isObj(prov) ? prov.text : undefined;
  const doc = typeof provText === "string" ? safeJson(provText) : null;
  const docs = member(doc, "documents");
  /** @type {Set<string>} */
  const stated = new Set();
  for (const d of Array.isArray(docs) ? docs : []) {
    const capture = member(d, "capture");
    const s = isObj(d) && isObj(capture) ? bareSha(member(capture, "sha256")) : null;
    if (s) stated.add(s);
  }
  /** @typedef {{index: number, e: Members & {sha256: string}, parts: FoldedPart[] | null, old?: Legacy[]}} Entry */
  /** @typedef {{index: number, e: Members & {sha256: string, path: string}, name: string, n: number}} Legacy */
  /** @type {Entry[]} */
  const wholes = [];
  /** @type {Legacy[]} */
  const legacy = [];
  list.forEach((e, index) => {
    if (!isObj(e)) return;
    const sha256 = e.sha256, path = e.path;
    if (typeof sha256 !== "string") return;
    const m = e.parts === undefined && typeof path === "string" ? PART_NAME.exec(path) : null;
    if (m && typeof path === "string" && blobs.has(sha256) && !stated.has(sha256))
      legacy.push({ index, e: { ...e, sha256, path }, name: m[1] ?? "", n: Number(m[2]) });
    else wholes.push({ index, e: { ...e, sha256 }, parts: null });
  });
  for (const w of wholes) {
    const { e, index } = w;
    const eParts = e.parts;
    if (eParts === undefined || eParts === null) continue;
    const partList = listOf(eParts);
    if (partList !== eParts) return { fault: { kind: "digest", index, part: null, sha256: null, path: String(e.path ?? "") } };
    /** @type {FoldedPart[]} */
    const parts = [];
    for (let part = 0; part < partList.length; part++) {
      const p = partList[part];
      const sha256 = isObj(p) && typeof p.sha256 === "string" ? p.sha256 : null;
      const path = isObj(p) && typeof p.path === "string" ? p.path : "";
      if (!sha256 || !HEX64.test(sha256)) return { fault: { kind: "digest", index, part, sha256, path } };
      const bytes = isObj(p) ? p.bytes : undefined;
      if (!statedBytes(bytes)) return { fault: { kind: "bytes", index, part, sha256, path, bytes } };
      parts.push({ sha256, path, bytes });
    }
    w.parts = parts.length ? parts : null;
  }
  for (const l of legacy) {
    const w = wholes.find((x) => x.e.path === l.name);
    if (!w) return { fault: { kind: "orphan", index: l.index, sha256: l.e.sha256, path: l.e.path } };
    if (w.parts !== null) continue;                    /* the whole states its own parts: the old rows repeat them */
    (w.old ??= []).push(l);
  }
  for (const w of wholes) {
    if (w.parts === null && w.old) w.parts = w.old.sort((x, y) => (x.n - y.n) || (x.index - y.index))
      .map((l) => ({ sha256: l.e.sha256, path: l.e.path, bytes: l.e.bytes }));
  }
  return { wholes: wholes.map((w) => ({ sha256: w.e.sha256, path: w.e.path, encoding: w.e.encoding, bytes: w.e.bytes, parts: w.parts })) };
}

/* D-15: the bundle gate compiled over a QUALIFIED column (the legacy store's `#bundleGate`), for reads that join a
   row carrying a bundle id to the viewer predicate (membership R43) over record-core's `bundles` (its R37). */
/** @param {string} col a qualified column @param {unknown} viewer @returns {{sql: string, args: readonly unknown[]}} */
function bundleGate(col, viewer) {
  if (typeof col !== "string" || !/^[A-Za-z_][A-Za-z0-9_]*\.[A-Za-z_][A-Za-z0-9_]*$/.test(col))
    throw new Error(`REFUSED: the D-15 bundle gate needs a QUALIFIED column (got ${col}). `
      + "An unqualified name binds to `bundles` inside the gate's own subquery and passes everything.");
  const gate = viewerPredicate(viewer);
  if (gate.scope === "member") return { sql: `${GATE_MARK} 1=1`, args: [] };
  if (gate.scope === "DENY") return { sql: gate.sql, args: [] };
  return {
    sql: `${GATE_MARK} (${col} IS NULL OR EXISTS (SELECT 1 FROM bundles b
            WHERE b.bundle_id = ${col} AND (${gate.sql})))`,
    args: gate.args,
  };
}

/* ======================================================================= *
 * CAPTURE GRADE, FROM THE ROUTE (R24–R27, R51; D-177, D-693, D-709, N364; DEC-75: capture grade is about the fetch path).
 * ======================================================================= */

/** The receipt `via` of a capture read through an archive replay (D-96's split; ARCHIVE-FALLBACK.md). */
export const ARCHIVE_VIA = "archive.org";

/** R25 · D-693 (BOB #35, 2026-09-25 07:55Z): what a capture whose only recorded source is an archive replay earns on
 *  the capture axis, DERIVED rather than typed: one rank below the direct ceiling in the same BASIS_GRADES array a
 *  leg is compared against, because grade tracks directness and the archive hop is one more party between the
 *  record and the publisher (AUTHORITY-AND-TRUST's transitive trust "with disclosure and grade adjustment";
 *  ARCHIVE-FALLBACK.md's two-hop chain). Move the ceiling and this letter moves with it; null rather than a lie if
 *  the ceiling were ever the weakest letter. The one definition, exported for every reader (op=acquire's stamp on
 *  an archive capture, the earned registry). */
export const ARCHIVE_CAPTURE_GRADE = BASIS_GRADES[BASIS_GRADES.indexOf(EARNED_CAPTURE_CEILING) + 1] ?? null;

/** R51 · N364 (Bob, K509 (3)): the receipt `via` of material handed to the group through the doorbell and brought in
 *  by a member's pull (`capture.pullKnock`, its R65), at the address `knock:<knockId>`. The material was RECEIVED,
 *  never fetched: no instance asked any address for it, so it earns no fetched letter. The one spelling, exported
 *  for the writer. */
export const DOORBELL_VIA = "doorbell";

/** R63 · K2425 (4) (K509 (3)): the receipt `via` of a file a member holds and brought in herself (`capture`'s upload,
 *  its R86), at the address `upload:<sha256>`. Like the doorbell's material it was RECEIVED, never fetched, and is
 *  graded exactly as R51 grades it. The one spelling, exported for the writer. */
export const UPLOAD_VIA = "upload";

/** R59 · N688 (K1844, K1852): the receipt `via` of a file `acquisition.unpack` cut out of an archive the record holds
 *  (its R38; R15 here), at the archive's document address followed by `#zip:<index>`, its retrieval locator
 *  `zip:<archiveSha>!<index>`. Such a file earns exactly what its archive earns. The one spelling, exported for the
 *  writer and every reader of `via` (R48). */
export const UNPACKED_VIA = "unpacked";
/** R59's two answer codes (no catalogue row, as R26's and R51's): the archive's answer passed through, and a chain
 *  that cannot be read to an archive within the depth bound. */
export const UNPACKED_FROM_ARCHIVE = "CAPTURE_UNPACKED_FROM_ARCHIVE";
export const UNPACKED_UNRESOLVED = "CAPTURE_UNPACKED_UNRESOLVED";
/* R59: the retrieval locator an `unpacked` receipt carries (R15): the archive's capture digest and the entry's 0-based
   place in its central directory (`ooxml` R27). Read from the receipt, which no caller writes, never from a document. */
const UNPACKED_LOCATOR = /^zip:([0-9a-fA-F]{64})!(\d+)$/;
/** R62 · N806 (K2333): the routes by which this copy fetched a capture itself: a direct fetch (Drive and render fetches
 *  record `direct` too), an archive replay, a capture request's fetch. A doorbell's file was handed in, and an
 *  upload's brought in by the member who holds it (R63): neither was fetched, so neither route is here.
 *  The one list, exported for every reader of the source condition (`file-safety` R6, `case-carriage` R15). */
export const FETCHED_VIAS = Object.freeze(["direct", ARCHIVE_VIA, "capture-request"]);
/* R59: between equal answers, the order of the routes; a route no ruling grades never outranks a ruled one.
   R63: an upload stands where the doorbell stands. */
const ROUTE_RANK = new Map([["direct", 0], ["archive", 1], ["unpacked", 2], ["doorbell", 3], ["upload", 3]]);

/* PL-10 / D-220. The chain's bound, in the pair every capped read in this
   file publishes: the default a caller gets by saying nothing, and the
   ceiling a caller cannot ask past. 200 because a weekly capture of one
   calendar reaches roughly 50 versions a year and a member reading a chain is
   reading a HISTORY, not paging a corpus; 1000 because past that the answer
   stops being something a person reads and becomes something a run walks,
   and a run has `offset`. Named rather than literal so REC-57's roster walk
   can see this method carries a cap at all. */
export const VERSION_CHAIN_LIMIT_DEFAULT = 200;
export const VERSION_CHAIN_LIMIT_MAX = 1000;
/** `registerOf`: the most names one statement binds, below SQLite's bound on a statement's bindings in a Durable Object (100). */
export const REGISTER_READ_CHUNK = 90;

/* ==================================================================== *
 * MK-1 / D-184 / IC-133 / IC-134 — THE AUTHORED BUNDLE.
 *
 * `MEMBER-KNOWLEDGE-DESIGN.md` §2, read at the artifact before this was built
 * (§8's condition): *an observation is an authored INFORMATION bundle whose
 * bytes are exactly the member's words, registered like any capture, so that it
 * IS content in the record's one sense of the word … and every reader already
 * built works on it unchanged.* Bob's ruling it serves (§1, quoted there): *a
 * member's own eyewitness knowledge can be evidence — though it stands on the
 * trust held by that member.*
 *
 * WHAT IT IS, BUILT OUT OF WHAT EXISTED. An INFO bundle, written through
 * `promote` — the one write path — with the member's words — below the canonical header (`testimonyBytes`) — as a file under
 * `snapshots/`, a `data/provenance.json` document declaring origin `member`,
 * actor class `member` and `authored: true`, and a register row over the
 * words' bytes. In the SAME transaction: one passage-index unit over the whole
 * words (so `passage:` search finds them) and one `document` content row
 * (so a leg can cite them by `content_id` exactly as it cites any row).
 *
 * WHAT KEEPS IT HONEST, and it is the half that matters (§2): a capture of a
 * publisher's document and a member's authored statement are different acts
 * and the register must never let one pass for the other.
 *   - the `authored` flag is settable ONLY here — `TESTIMONY_PATH` is a Symbol,
 *     which no JSON body can carry — and `#testimonyFence` refuses it at
 *     `promote` on anything this method did not write (C-53.8);
 *   - the author is STAMPED by the control plane from the session; a caller
 *     naming one is refused (C-53.2), and a machine is refused (C-53.1);
 *   - two dates, kept apart: `observed_at` is the member's statement,
 *     `recorded_at` is this record's own clock and is not taken from the caller;
 *   - the words are the member's AS WRITTEN, after a canonical header of the testimony's id and observed_at (BOB #14, 2026-09-18) — nothing trims, paraphrases
 *     or cleans them. An edit is a new observation, never a rewrite.
 *
 * HOW IT READS ON THE THREE AXES (MK-2 built the third, §3): the TESTIMONY
 * axis earns TESTIMONY_GRADE — `earnedBasisRegistry`'s `testimony` map, from
 * the register's `authored` flag and from nothing else; the CAPTURE axis earns
 * NO letter for an authored capture — undetermined and stated
 * (`CAPTURE_AXIS_AUTHORED`) — because the axis measures the act of reading a
 * document in, which did not happen; the CONNECTION axis earns nothing, since
 * no reader ran over the words and nothing resolved them. A leg citing an
 * observation is graded on the testimony axis or not at all (checkTestimonyLeg).
 * ==================================================================== */

/** One passage: the same per-unit cap the content-grain text index stores a
 *  unit to, for `TRANSCRIPTION_MAX_BYTES`'s reason — REFUSED over it, never
 *  cut, because words silently truncated are words the member did not write. */
export const TESTIMONY_MAX_BYTES = 128 * 1024;   /* CAPTURE_TEXT_UNIT_CAP, 131,072 B (M-20) */

/** THE CANONICAL AUTHORED BYTES — PERMANENT ONCE ON MAIN, so stated exactly.
 *
 *  Ruled by BOB #14, 2026-09-18 (MK-1 design gap 1): identical words from two
 *  members are two testimonies, and the register is keyed by the bytes' sha,
 *  so the bytes carry a header that makes them unique per testimony. The
 *  format, byte for byte, UTF-8:
 *
 *      bio-testimony/1\n
 *      id: <the testimony's own bundle id>\n
 *      observed_at: <the member's observedAt, exactly as accepted>\n
 *      \n
 *      <the member's words, exactly as written — nothing added after them>
 *
 *  Three header lines in THIS order, each `key: value` with one space, LF line
 *  ends, then ONE empty line; the words begin at the first byte after the first
 *  "\n\n" and run to the end of the file. `bio-testimony/1` names the format so
 *  a later one is a new version line, never a silent change. Both values are
 *  single-line by construction (`id` is canonical, `observed_at` is validated
 *  to a date or instant), so the header cannot be forged from inside the words.
 *
 *  NO AUTHOR IDENTITY IS IN THE BYTES, by the same ruling: who the author is
 *  and what a published case shows of them is the attribution level's to
 *  govern (§4), and bytes are what verification publishes. The author is in
 *  the REGISTER alone (`register.author`, written only under TESTIMONY_PATH);
 *  every other file of the bundle names them by `observerRef` (§4.1). */
export const TESTIMONY_FORMAT = "bio-testimony/1";
/** @param {{id: string, observedAt: string, words: string}} testimony @returns {string} */
export function testimonyBytes({ id, observedAt, words }) {
  return `${TESTIMONY_FORMAT}\nid: ${id}\nobserved_at: ${observedAt}\n\n${words}`;
}

/** MK-6 — THE BUNDLE NEVER NAMES ITS AUTHOR (MEMBER-KNOWLEDGE-DESIGN.md §4.1,
 *  BOB #19, 2026-09-21). §2 kept the author out of the testimony BYTES; §4.1
 *  extends the rule to EVERY file of an authored bundle, because a ratified
 *  bundle's files are exactly what the published bucket receives. Wherever a
 *  file records who authored it (the Session Log, `data/provenance.json`'s
 *  `author` and its chain's `who`), it writes this OPAQUE, PER-OBSERVATION
 *  reference instead of the member. One reference per testimony, so two
 *  observations by one member are unlinkable by construction. Only the
 *  register's `author` column resolves it, privately. The bundle is therefore
 *  the same bytes at every attribution level, and the level lives outside it
 *  (§4.3). */
/** @param {string} testimonyId @returns {string} */
export function observerRef(testimonyId) {
  return `observer:${testimonyId}`;
}

/* A refusal carrying its catalogue row, for a family this module's Uses name (legacy-checks, K72 (5)). The code is a
   literal at each site, so DEC-49's guard reads which code a region mints. */
/**
 * @template {{readonly [code: string]: {readonly check: string, readonly translation: string}}} F
 * @param {F} family
 */
const rowRefusal = (family) =>
  /**
   * @template {object} E
   * @param {keyof F & string} code @param {string} detail @param {E} extra the act's own fields, beside the row's
   * @returns {RowRefusal & E}
   */
  (code, detail, extra) => {
    const row = family[code];
    if (!row) throw new TypeError("Cannot read properties of undefined (reading 'check')");
    return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail, ...extra };
  };
/* This module's own acts' refusals (C-103: the register refusal at the write, a declared origin, a signed receipt). */
const actRefusal = rowRefusal(PROVENANCE_ACT_CHECKS);

/* ======================================================================= *
 * THE MEMBER'S OBSERVATION: its bytes and its reference (R28).
 * ======================================================================= */

/** MK-1: the key under which `testify` tells `promote`, and this module's registered step, that a package is the
 *  testimony path's own. A Symbol, so no JSON body a caller sends can carry it: the `authored` flag is settable only by
 *  `testify` (R3, R38). A later module's projection that writes the observation's content (the passage index, the
 *  content row, the extraction look; K31) reads the payload under this key: `{captureSha, author, observedAt,
 *  recordedAt, words}`. */
export const TESTIMONY_PATH = Symbol("mk1-testimony-path");

/** The legacy store's `observedMs`: when the member says they observed it, a calendar date or a UTC instant, a real
 *  one (2026-02-31 is refused, not rolled over), as epoch ms — or null. REQUIRED, and that STANDS by BOB #14's ruling
 *  of 2026-09-18: the record does not date a member's observation for them. */
/** @param {string} v @returns {number | null} */
function observedMs(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?Z)?$/.exec(v);
  if (!m) return null;
  const ms = Date.parse(m[4] === undefined ? `${v}T00:00:00Z` : v);
  if (!Number.isFinite(ms)) return null;
  const back = new Date(ms).toISOString();
  if (back.slice(0, 10) !== v.slice(0, 10)) return null;
  return ms;
}


/* ======================================================================= *
 * THE EVIDENCE STORE: parts (R7) and the audit's probe (R8, R9). Each takes the evidence store as callbacks (`head`,
 * `get` by digest), record-core's R38 in the Durable Object and the bucket keyed by the control plane in the Worker,
 * so the one rule runs at every door.
 * ======================================================================= */

/* D-533: ARE THESE PARTS, AS THE RECORD NAMES THEM, HELD — each present under its own content address and its
   digest verified? `op=registeraudit` asks it of a capture held only in parts (Intake Doctrine section 8, BOB #33's
   ruling of 2026-09-24 21:17Z). A part is VERIFIED when R2 reports the SHA-256 it checked at the put (both
   writers, `op=acquire` and `op=capture`, pass it) and that digest is the one the record names, and the stored
   size is the record's. An object carrying no such checksum is read and hashed when it is no larger than one
   acquire part; a larger one is left UNVERIFIED and said so, never passed. Three lists, each naming the part:
   `missing`, `disagree` (size or digest), `unverified`.
   D-556 (BOB #34, 2026-09-25 00:00Z): THREE READERS, ONE RULE. The ratify gate asks it of a whole-hash register row
   held in parts before admitting it, and publication asks it again of the PUBLISHED bucket after copying the parts
   across, so `keyOf` names the bucket's key for a part's hash rather than this function assuming the working one. */
export const PART_VERIFY_READ_MAX = boundOf("provenance", "part_verify_bytes");
/* R7: what the evidence store's `head` states of an object (R2's metadata): its size and the SHA-256 checksum it kept. */
/** @param {unknown} h @returns {{size: unknown, checksum: ArrayBuffer | ArrayBufferView | null}} */
const headOf = (h) => {
  const checksums = isObj(h) ? h.checksums : undefined;
  const sha256 = isObj(checksums) ? checksums.sha256 : undefined;
  return { size: isObj(h) ? h.size : undefined,
           checksum: sha256 instanceof ArrayBuffer || ArrayBuffer.isView(sha256) ? sha256 : null };
};
/** @param {ArrayBuffer | ArrayBufferView} b @returns {string} */
const hexOfChecksum = (b) => hexBytes(b instanceof ArrayBuffer ? b : new Uint8Array(b.buffer, b.byteOffset, b.byteLength));
/**
 * R7: the one rule for a capture held in parts.
 * @param {Evidence} bucket the evidence store
 * @param {(sha: string) => string} keyOf its key for a digest
 * @param {readonly HeldPart[]} parts
 * @returns {Promise<PartsHeld>}
 * @throws {Error} only when the bucket rejects
 */
export async function partsHeld(bucket, keyOf, parts) {
  /** @type {PartsHeld} */
  const found = { missing: [], disagree: [], unverified: [] };
  const { missing, disagree, unverified } = found;
  for (const p of parts) {
    const name = { file: p.file, sha256: p.sha256, bytes: p.bytes };
    const h = await bucket.head(keyOf(p.sha256));
    if (!h) { missing.push(name); continue; }
    const { size, checksum } = headOf(h);
    if (size !== p.bytes) { disagree.push({ ...name, stored_bytes: size }); continue; }
    let digest = checksum ? hexOfChecksum(checksum) : null;
    if (!digest && typeof size === "number" && size <= PART_VERIFY_READ_MAX) {
      const o = await bucket.get(keyOf(p.sha256));
      if (o) digest = hexBytes(await crypto.subtle.digest("SHA-256", await o.arrayBuffer()));
    }
    if (!digest) unverified.push({ ...name, why: word("provenance.why.stored_checksum_too") });
    else if (digest !== p.sha256) disagree.push({ ...name, stored_sha256: digest });
  }
  return found;
}

/** R8, R9 — the register audit's report, from the store's classification of every register row (`registerRows`)
 *  and a probe of the evidence store (`evidence`: `{head, get}` by digest; null when the instance has none). Every
 *  row the store could not resolve from the bundle image is probed:
 *    captured       the bytes are not in the bundle image but ARE in the working bucket, whole, and the size agrees
 *    mismatched     the register and the stored object disagree about size, or a part about its digest
 *    held_in_parts  every part the record names is held and verified, and the parts' sizes sum to the row's
 *    unbacked       not held, a part missing, or the home gone: the one broken state, with its reason
 *    undetermined   the record's parts cannot be read, or a part is present and unverified: counted OUTSIDE `sound`
 *  REC-52: this answer is a SOUNDNESS VERDICT about the register, so an audit that could not probe says so
 *  (`probed: false`) and calls every unresolved row unbacked with that reason, never clean. */
/**
 * @param {Classified} r the store's classification of every register row (`registerRows`)
 * @param {Evidence | null | undefined} evidence the evidence store, or null when the instance has none
 * @returns {Promise<AuditReport>}
 * @throws {Error} only when the evidence store rejects
 */
export async function registerAuditReport(r, evidence) {
  const canProbe = !!(evidence && typeof evidence.head === "function");
  /** @type {AuditSample[]} */
  const captured = [];
  /** @type {AuditSample[]} */
  const unbacked = [];
  /** @type {AuditSample[]} */
  const mismatched = [];
  /** @type {AuditSample[]} */
  const heldInParts = [];
  /** @type {AuditSample[]} */
  const undetermined = [];
  for (const { named_parts: named, ...row } of r.unresolved || []) {
    if (row.class === "orphan") { unbacked.push({ ...row, why: word("provenance.why.record_itself_absent") }); continue; }
    if (!canProbe || !evidence) { unbacked.push({ ...row, why: word("provenance.why.capture_bucket_configured") }); continue; }
    const h = await evidence.head(row.capture_sha);
    if (h) {
      const { size } = headOf(h);
      if (typeof row.bytes === "number" && size !== row.bytes)
        mismatched.push({ ...row, registered: row.bytes, stored: size });
      else captured.push(row);
      continue;
    }
    /* D-533 (BOB #33, 2026-09-24 21:17Z; Intake Doctrine section 8): A CAPTURE HELD IN PARTS HAS NO
       WHOLE KEY. `op=acquire` stores a multi-part document only as its parts, so the head above misses for
       every one of them and this audit called held bytes missing and the record unsound. The ruling: such
       a row is SOUND when every part the record names is present and each part's digest is verified
       ("held in parts, all present"); a missing part is NAMED; and a row resolving neither way is
       UNDETERMINED, counted outside `sound`, never inside it. */
    if (named?.state === "unreadable") { undetermined.push({ ...row, why: named.why }); continue; }
    if (named?.state !== "named") { unbacked.push({ ...row, why: word("provenance.why.bytes_working_bucket") }); continue; }
    const v = await partsHeld(evidence, (s) => s, named.parts);
    const sum = named.parts.reduce((n, p) => n + p.bytes, 0);
    if (v.missing.length)
      unbacked.push({ ...row, why: word("provenance.why.parts_record_names", { missing: String(v.missing.length), parts: String(named.parts.length) }), missing_parts: v.missing });
    else if (v.disagree.length || (typeof row.bytes === "number" && sum !== row.bytes))
      mismatched.push({ ...row, registered: row.bytes, stored: sum,
                        ...(v.disagree.length ? { disagreeing_parts: v.disagree } : {}) });
    else if (v.unverified.length)
      undetermined.push({ ...row, why: word("provenance.why.part_record_names", { unverified: String(v.unverified.length) }), unverified_parts: v.unverified });
    else heldInParts.push(row);
  }
  return {
    total: r.total, live: r.live, superseded: r.superseded, historical: r.historical,
    captured: captured.length, held_in_parts: heldInParts.length,
    mismatched: mismatched.length, unbacked: unbacked.length, undetermined: undetermined.length,
    sound: unbacked.length === 0 && mismatched.length === 0, probed: canProbe,
    detail: "captured means the bytes are not in the record's image but ARE in the working bucket, which "
          + "is what the two-bucket design exists for. "
          + "held_in_parts is the same for a document the store keeps only in parts: every part the "
          + "record names is in the working bucket and each part's digest is verified (the reassembled "
          + "whole's digest is C-18.6's check, not re-read here). "
          + "unbacked is the only broken state, and names any missing part; mismatched means the register "
          + "and the stored object disagree about size, or a part about its digest. undetermined rows "
          + "resolved neither way and are counted OUTSIDE sound: sound speaks for the other rows only.",
    sample: [...unbacked, ...mismatched, ...undetermined].slice(0, 40),
  };
}

/* ======================================================================= *
 * THE C-18 ARMS AT THE GATE AND IN THE AUDIT (K72 (4); record-core R59), so moving them out of the catalogue loses none.
 * ======================================================================= */

/* An image (path → text, or a blob reference) as the arms read it: the files, the elided paths and the front matter. */
/** @param {Image | null | undefined} image @returns {ChecksImage} */
function imageForChecks(image) {
  const files = new Map(/** @type {[string, string | Uint8Array][]} */ ([]));
  /** @type {Set<string>} */
  const elided = new Set();
  for (const [path, v] of Object.entries(image || {})) (typeof v === "string" ? files.set(path, v) : elided.add(path));
  const md = files.get("bundle.md");
  const fm = typeof md === "string" ? parseFrontmatter(md).data : null;
  return { files, elided, fm: isObj(fm) ? fm : null };
}

/** The gate's answer (promotion's `runGate`, R27–R29) with the C-18 register arms run over the same image after it:
 *  an error finding joins `findings` and makes `ok` false, a warning adds to `warnings`. `resolve` is the record's
 *  answers an `unpacked` document is judged against (R42; `Provenance.containerResolver`); without one, the ratify
 *  gate's pure call, its container block's shape is asked alone (the record's facts were asked at the write). */
/**
 * @param {Image | null | undefined} image the bundle's image
 * @param {GateVerdict} gate the gate's answer
 * @param {Resolve | null | undefined} [resolve] the record's answers an `unpacked` document is judged against
 * @returns {CheckedVerdict}
 */
export function withRegisterChecks(image, gate, resolve = null) {
  const found = registerChecks({ ...imageForChecks(image), resolve });
  /** @type {GateError[]} */
  const errors = found.filter((x) => x.severity === "error")
    .map((x) => ({ check: x.check, detail: x.message, ...(x.repairs ? { repairs: x.repairs } : {}) }));
  const findings = [...(gate.findings || []), ...errors];
  return { ...gate, ok: gate.ok && errors.length === 0, findings,
           warnings: (gate.warnings || 0) + found.length - errors.length };
}

/* ======================================================================= *
 * THE MODULE
 * ======================================================================= */

/* R47, R52: a registered function, as the module that registered it handed it (membership's `listenerRefusal` refuses
   any registration that is no function). */
/* The modules' total order a test hands in, as membership's `MODULE_ORDER` is: a list of module ids. */
/** @param {unknown} v @returns {v is readonly string[]} */
const isOrder = (v) => Array.isArray(v);
/** @param {unknown} v @returns {v is ReceiptListener} */
const isReceiptListener = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is TestimonyCheck} */
const isTestimonyFn = (v) => typeof v === "function";
/* A registered function's answer that refuses: `ok` false. */
/** @param {unknown} v @returns {v is Refused} */
const refusedAnswer = (v) => !!v && typeof v === "object" && "ok" in v && v.ok === false;
/* MK-1: the payload a package carries under `TESTIMONY_PATH`, this module's own channel: only `testify` writes it (a
   Symbol no JSON body can carry), so it is read back as `testify` wrote it; null for a package without it. */
/** @param {unknown} pkg @returns {TestimonyPayload | null} */
function testimonyIn(pkg) {
  if (pkg === null || typeof pkg !== "object" || !(TESTIMONY_PATH in pkg)) return null;
  const t = pkg[TESTIMONY_PATH];
  return t ? /** @type {TestimonyPayload} */ (t) : null;
}

/** The provenance instance (R1–R80): one per host, made by `provenanceOf`, which every user is handed. */
export class Provenance {
  /** @type {Storage} */ #storage;
  /** @type {Sql} */ #sql;
  /** @type {RecordCore} */ #record;
  /** @type {Membership} */ #membership;
  /** @type {PromotionPort} */ #promotion;
  /** @type {() => string} */ #now;
  /** @type {{module: string, fn: ReceiptListener, rank: number, seq: number}[]} */
  #listeners = [];        // R47: {module, fn, rank}
  /** @type {{module: string, check: TestimonyCheck | null, project: TestimonyProject | null, rank: number, seq: number}[]} */
  #testimony = [];        // R52: {module, check, project, rank, seq}
  /** @type {readonly string[]} */
  #order;

  /** @param {{storage: Storage, record: RecordCore, membership: Membership, promotion: PromotionPort, now?: (() => string) | undefined, order?: readonly string[] | undefined}} deps */
  constructor({ storage, record, membership, promotion, now, order }) {
    this.#storage = storage;
    this.#sql = storage.sql;
    this.#record = record;
    this.#membership = membership;
    this.#promotion = promotion;
    this.#now = typeof now === "function" ? now : () => new Date().toISOString();
    this.#order = isOrder(order) ? order : MODULE_ORDER;
  }

  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.#sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r[0] ?? null; }

  /** This module's tables (R41), created or brought up to shape. Called by the host at every boot; idempotent.
   *  @returns {{ok: true}} */
  migrate() {
    migrateProvenance(this.#sql);
    this.repairParts();
    return { ok: true };
  }

  /** R72, R79 (R-OLD): the repair at the plane's wake, or when asked. For every bundle whose own `data/provenance.json`
   *  states a capture held in parts: the whole's row is written once when no bundle that exists holds it (`whole` 1, the
   *  first registration of its parts as its instants; one capture, one home, R2, so a row held by another record is left
   *  as it is and a row whose home is gone is registered afresh); the bundle's `register_parts` rows are written from the
   *  document; and each `register` row that is a part of that whole, not the digest of a whole and not of a file the
   *  bundle holds whole, is moved out of `register` (R74). Answers `{moved, left}`: the part rows moved, and the rows
   *  named as a part (`<name>.partNNN`) that are still in `register` because no document accounts for them, left and
   *  never deleted. Idempotent: a second run writes nothing. A store without the record's tables (a module test over
   *  this module alone) has nothing to repair. */
  /** @returns {{moved: number, left: number}} */
  repairParts() {
    /** @param {string} t */
    const table = (t) => this.#one(`SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = ?`, t);
    let moved = 0;
    if (table("files") && table("bundles")) {
      const stated = this.#rows(`SELECT f.bundle_id, f.content FROM files f JOIN bundles b ON b.bundle_id = f.bundle_id
                                  WHERE f.path = 'data/provenance.json' AND f.content LIKE '%"parts"%'`);
      for (const { bundle_id: bundleIdValue, content } of stated) {
        const bundleId = textOf(bundleIdValue);
        for (const w of wholesOf(typeof content === "string" ? safeJson(content) : null)) {
          const holder = this.#one(`SELECT r.bundle_id FROM register r JOIN bundles b ON b.bundle_id = r.bundle_id WHERE r.capture_sha = ?`, w.sha256);
          if (holder && holder.bundle_id !== bundleId) continue;
          const json = JSON.stringify(w.parts.map((p) => p.sha256));
          const old = this.#rows(`SELECT capture_sha, registered FROM register WHERE bundle_id = ? AND whole = 0 AND capture_sha IN (SELECT value FROM json_each(?))`,
                                 bundleId, json);
          if (!holder) {
            const first = old.map((r) => textOrNull(r.registered)).filter((x) => !!x).sort()[0];
            const at = first || this.#now();
            this.#putWhole(bundleId, w, at, at, 0);
          }
          this.#putParts(bundleId, w);
          const paths = JSON.stringify(w.parts.map((p) => p.path));
          for (const r of old) {
            if (this.#one(`SELECT 1 AS x FROM files WHERE bundle_id = ? AND sha256 = ? AND path NOT IN (SELECT value FROM json_each(?)) LIMIT 1`,
                          bundleId, r.capture_sha, paths)) continue;
            this.#sql.exec(`DELETE FROM register WHERE capture_sha = ? AND bundle_id = ? AND whole = 0`, r.capture_sha, bundleId);
            moved++;
          }
        }
      }
    }
    const left = numberOf(this.#one(`SELECT COUNT(*) AS n FROM register WHERE whole = 0 AND path GLOB '*.part[0-9][0-9][0-9]'`)?.n);
    return { moved, left };
  }

  /* R74: the bundle's `register_parts` rows for one whole, replaced by the document's: a revision that states other
     parts leaves no row of the old ones, and no other bundle's row is read or written. A write only when they differ. */
  /** @param {string} bundleId @param {{sha256: string, parts: readonly FoldedPart[]}} w */
  #putParts(bundleId, w) {
    const want = JSON.stringify(w.parts.map((p, i) => [i, p.sha256, p.bytes, p.path]));
    const have = JSON.stringify(this.#rows(`SELECT idx, part_sha, bytes, path FROM register_parts WHERE bundle_id = ? AND whole_sha = ? ORDER BY idx`,
                                           bundleId, w.sha256).map((r) => [r.idx, r.part_sha, r.bytes, r.path]));
    if (want === have) return;
    this.#sql.exec(`DELETE FROM register_parts WHERE bundle_id = ? AND whole_sha = ?`, bundleId, w.sha256);
    w.parts.forEach((p, i) => this.#sql.exec(
      `INSERT INTO register_parts (bundle_id, whole_sha, idx, part_sha, bytes, path) VALUES (?,?,?,?,?,?)`,
      bundleId, w.sha256, i, p.sha256, p.bytes, p.path));
  }

  /* R72: the whole's register row. A re-registration under the bundle that holds it keeps `registered` when `revising`
     (R1); a row held by another bundle that exists is never moved (`held`: only a home that is gone is replaced). */
  /** @param {string} bundleId @param {StatedWhole} w @param {string} registered @param {string} last @param {0 | 1} revising */
  #putWhole(bundleId, w, registered, last, revising) {
    this.#sql.exec(
      `INSERT INTO register (capture_sha,bundle_id,path,encoding,bytes,registered,last_registered,authored,whole)
       VALUES (?,?,?,?,?,?,?,0,1)
       ON CONFLICT(capture_sha) DO UPDATE SET
         registered=CASE WHEN register.bundle_id = excluded.bundle_id AND ? = 1
                         THEN register.registered ELSE excluded.registered END,
         bundle_id=excluded.bundle_id, path=excluded.path, encoding=excluded.encoding, bytes=excluded.bytes,
         last_registered=excluded.last_registered, authored=0, author=NULL, observed_at=NULL, whole=1
       WHERE register.bundle_id = excluded.bundle_id
          OR NOT EXISTS (SELECT 1 FROM bundles b WHERE b.bundle_id = register.bundle_id)`,
      w.sha256, bundleId, w.path, w.encoding, w.bytes, registered, last, revising);
  }

  /* ===================================================================== *
   * R1–R3, R42–R46: THE REGISTER, WRITTEN INSIDE A PROMOTION (promotion R39, K31).
   * ===================================================================== */

  /* The check, before anything is written: each entry's stated size (R50), the testimony fence (R3) and one capture,
     one home (R2), then the C-18 register arms (R42–R46). A refusal refuses the whole promotion (promotion R2). */
  /** @param {StepContext} c */
  #check(c) {
    const { pkg, bundleId, files, register, head, promotedType, replay } = c;
    const unstated = this.#registerEntries(bundleId, register);
    if (unstated) return unstated;
    const folded = foldRegister(register, files);
    if (folded.fault) return this.#registerFault(bundleId, folded.fault);
    const testimony = testimonyIn(pkg);
    const fenced = this.#testimonyFence(bundleId, files, folded.wholes, testimony,
      { identity: pkg ? pkg.actorIdentity ?? null : null, viewer: pkg ? pkg.actorViewer ?? null : null });
    if (fenced) return fenced;
    return this.#registerArms({ bundleId, files, head, promotedType, replay, docFm: c.docFm });
  }

  /* R50 · N263: every entry of the promotion's `register` list states its size, a whole number of bytes at least 0,
     which R1 stores exactly as stated. Asked first, of every entry and on a replay too: an entry that states no size is
     malformed before anything is judged about it, and without this the NOT NULL column refused an absent size as a
     bare PROMOTE_FAILED while `-1` or `1.5` were stored. A safe integer, so the stored value is the stated one. The
     stated size is not compared with the stored object's here (R7 and R8 read that). */
  /** @param {string} bundleId @param {unknown} register */
  #registerEntries(bundleId, register) {
    const refusal = rowRefusal(REGISTER_ENTRY_CHECKS);
    const list = listOf(register);
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const bytes = isObj(e) ? e.bytes : undefined;
      if (statedBytes(bytes)) continue;
      const sha256 = isObj(e) && typeof e.sha256 === "string" ? e.sha256 : null;
      const path = isObj(e) && typeof e.path === "string" ? e.path : null;
      const shown = typeof bytes === "string" ? JSON.stringify(bytes).slice(0, 40)
                  : bytes !== null && typeof bytes === "object" ? (Array.isArray(bytes) ? "a list" : "an object")
                  : String(bytes);
      const said = bytes === undefined ? word("provenance.states_bytes") : `states bytes ${shown}`;
      /* DEC-49 REGION is-register-bytes */
      return refusal("REGISTER_BYTES_UNSTATED",
        `register[${i}] (${sha256 ? `capture ${sha256.slice(0, 16)}…` : "no capture named"}, `
        + `${path ? `path ${path.slice(0, 120)}` : "no path"}) ${said}: an entry states its size as a whole number `
        + `of bytes at least 0. Nothing was written`,
        { bundleId, index: i, sha256, path });
      /* END DEC-49 REGION is-register-bytes */
    }
    return null;
  }

  /* R75, R77: an entry of the register list that cannot be read as a whole or as a part of one, refused by name before
     anything is written. A part's size is R50's rule (C-53.14, naming the part); a part's digest that is not 64 lowercase
     hex, and a part sent as its own row whose whole the list does not name, carry no catalogue row (as NO_SUCH_BUNDLE). */
  /** @param {string} bundleId @param {RegisterFault} f */
  #registerFault(bundleId, f) {
    const extra = { bundleId, index: f.index, part: f.part ?? null, sha256: f.sha256 ?? null, path: f.path ?? null };
    const shown = typeof f.bytes === "string" ? JSON.stringify(f.bytes).slice(0, 40)
                : f.bytes !== null && typeof f.bytes === "object" ? (Array.isArray(f.bytes) ? "a list" : "an object")
                : String(f.bytes);
    if (f.kind === "bytes")
      return rowRefusal(REGISTER_ENTRY_CHECKS)("REGISTER_BYTES_UNSTATED",
        localize("provenance.index.register_part_bytes",
                 "register[{index}] part {part} ({sha}) {said}: a part states its size as a whole number of bytes at least 0. Nothing was written",
                 { index: String(f.index), part: String(f.part), sha: String(String(f.sha256).slice(0, 16)),
                   said: f.bytes === undefined ? word("provenance.states_bytes") : `states bytes ${shown}` }), extra);
    if (f.kind === "digest")
      return { ok: false, reason: "REGISTER_PART_MALFORMED", code: "REGISTER_PART_MALFORMED", ...extra,
               detail: localize("provenance.index.register_part_digest",
                                "register[{index}] part {part} names {digest}: a part is named by its SHA-256, 64 lowercase hex characters. Nothing was written",
                                { index: String(f.index), part: String(f.part ?? "(parts)"), digest: JSON.stringify(f.sha256).slice(0, 80) }) };
    return { ok: false, reason: "REGISTER_PART_WITHOUT_WHOLE", code: "REGISTER_PART_WITHOUT_WHOLE", ...extra,
             detail: localize("provenance.index.register_part_without_whole",
                              "register[{index}] ({sha}, path {path}) is a part of a capture whose whole the list does not name: a part is registered under its whole, which the list names. Nothing was written",
                              { index: String(f.index), sha: String(String(f.sha256).slice(0, 16)), path: String(f.path).slice(0, 120) }) };
  }

  /* R42–R46 at the write (K72 (4)): the C-18 arms over the promoted package, for an information bundle whose register
     is present. Every error finding of a creation refuses it; a revision is refused for an error finding the held
     version does not already carry, so a promotion never adds a violation and is never refused for one it inherited
     (correction moves forward; Q1 in the job record). A replay is exempt, as the gathering grammar's check is: the
     record's history must be holdable verbatim. A warning (C-18.4) never refuses. */
  /**
   * @param {{bundleId: string, files: readonly PackageFile[], head: unknown, promotedType: unknown, replay: unknown, docFm: unknown}} c
   */
  #registerArms({ bundleId, files, head, promotedType, replay, docFm }) {
    if (replay) return null;
    const type = String(promotedType ?? "").toLowerCase();
    if (type !== "information") return null;
    if (!files.some((f) => f && f.path === "data/provenance.json")) return null;
    /** @param {readonly PackageFile[]} list @returns {Image} */
    const asImage = (list) => {
      /** @type {{[path: string]: unknown}} */
      const img = {};
      for (const f of list) if (f && typeof f.path === "string") img[f.path] = typeof f.text === "string" ? f.text : { blobSha: f.blobSha };
      return img;
    };
    const resolve = this.containerResolver();
    const now = registerChecks({ ...imageForChecks(asImage(files)), fm: frontMatter(docFm) ?? imageForChecks(asImage(files)).fm,
                                 resolve })
      .filter((x) => x.severity === "error");
    if (!now.length) return null;
    /** @type {Set<string>} */
    let held = new Set();
    if (head) {
      /** @type {{[path: string]: unknown}} */
      const live = {};
      for (const p of this.#record.livePaths(bundleId) || []) {
        const f = this.#record.readFile(bundleId, p);
        if (f) live[p] = "text" in f && typeof f.text === "string" ? f.text : { blobSha: "blobSha" in f ? f.blobSha : undefined };
      }
      held = new Set(registerChecks({ ...imageForChecks(live), resolve }).filter((x) => x.severity === "error")
        .map((x) => `${x.check}\u0000${x.message}`));
    }
    const added = now.filter((x) => !held.has(`${x.check}\u0000${x.message}`));
    if (!added.length) return null;
    return actRefusal("PROVENANCE_REGISTER_REFUSED",
      `this promotion's data/provenance.json fails ${added.length} of the intake provenance register's `
      + `rules (C-18) that the version it revises did not fail. Nothing was written.`,
      { bundleId, findings: added.map((x) => ({ check: x.check, detail: x.message, ...(x.code ? { code: x.code } : {}),
                                                ...(x.repairs ? { repairs: x.repairs } : {}) })) });
  }

  /** R42 · N688: the record's answers an `unpacked` document is judged against (`register-checks.mjs`'
   *  `checkContainer`), at the write, in the audit, and for a caller of `withRegisterChecks` that holds this module:
   *  whether the archive is held (R5), what entry `index` of it earns (R59, read through the archive from the top, as
   *  a receipt `zip:<sha>!<index>` would be), and the origin of the archive's own document in its home's register; and
   *  (R66, C-18.9) the standing decision on a capture's content authority, which the arm reads before the document's own. */
  /** @returns {Resolve} */
  containerResolver() {
    return {
      holds: (a) => { const h = this.registerHolds({ sha: a }); return h.registered === true || h.acquired === true; },
      gradeVia: (a, index) => this.#unpacked(`zip:${a}!${index}`, 0, noFacts()),
      archiveOrigin: (a) => {
        const home = this.homeOf(a);
        const f = home ? this.#record.readFile(home.bundleId, "data/provenance.json") : null;
        const reg = f && "text" in f && typeof f.text === "string" ? safeJson(f.text) : null;
        const docs = member(reg, "documents");
        const doc = (Array.isArray(docs) ? docs : [])
          .find((x) => { const capture = member(x, "capture"); return isObj(x) && isObj(capture) && bareSha(member(capture, "sha256")) === a; });
        return doc ? { found: true, origin: member(doc, "origin") } : { found: false };
      },
      /* R66: the standing decision a member made on the capture's content authority, or null where none has: C-18.9 reads
         a document's authority state, issuer and basis from it before the document's own. */
      authority: (a) => {
        const sha = bareSha(a);
        const home = sha ? this.homeOf(sha) : null;
        const standing = home && sha ? this.authorityOf(home.bundleId, sha) : null;
        return standing && standing.history.some((e) => e.source === "decision") ? standing : null;
      },
    };
  }

  /* R1: the register write, after `commit`, in the same transaction. `registered` is this module's clock at the
     capture's FIRST registration and `last_registered` its clock at this write; the authored columns are written from
     the testimony path's own key and never from the entry a caller sent. */
  /** @param {StepContext} c @returns {null} */
  #project(c) {
    const { pkg, bundleId, register, head, files } = c;
    const testimony = testimonyIn(pkg);
    /* MK-1 / IC-134: the three authored columns are written FROM THE
       TESTIMONY PATH'S OWN KEY and never from the entry a caller sent — `c`
       may carry an `authored` field and it is not read. An UPSERT rather than
       the `INSERT OR REPLACE` this was, so that a later revision re-registering
       an authored capture under the SAME bundle keeps what it is (REPLACE would
       have reset it to the default, the flag being cleared by any writer). The
       other five columns move exactly as REPLACE moved them. A re-registration
       under a DIFFERENT bundle that still exists cannot reach here for ANY row:
       the fence above refuses it (C-53.8 for an authored row, C-53.13 for every
       other, D-179), so the UPDATE arm moves a row only within its own bundle or
       off a home that no longer exists.
       R1, R48 (T48; N1009, K3065): `registered` is the FIRST registration's instant, so a re-registration by a
       revision of the same bundle keeps it and moves only `last_registered`; `capture` R77's "first registered" reads
       it. A row whose home is gone (another bundle's, or this id's before this creation: `head` is null, nothing was
       held) is a capture registering afresh (R2), and both instants start anew. */
    const at = this.#now();
    const revising = head ? 1 : 0;
    /* R74, R75: the register's rows are wholes. A part is a row of `register_parts` under the bundle that holds the whole,
       replaced by this promotion's own list and never another bundle's. */
    for (const r of foldRegister(register, files).wholes ?? []) {
      const own = !!(testimony && testimony.captureSha === r.sha256);
      this.#sql.exec(
        `INSERT INTO register (capture_sha,bundle_id,path,encoding,bytes,registered,last_registered,authored,author,observed_at,whole)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT(capture_sha) DO UPDATE SET
           registered=CASE WHEN register.bundle_id = excluded.bundle_id AND ? = 1
                           THEN register.registered ELSE excluded.registered END,
           bundle_id=excluded.bundle_id, path=excluded.path, encoding=excluded.encoding,
           bytes=excluded.bytes, last_registered=excluded.last_registered,
           authored=MAX(register.authored, excluded.authored),
           author=COALESCE(excluded.author, register.author),
           observed_at=COALESCE(excluded.observed_at, register.observed_at),
           whole=excluded.whole`,
        r.sha256, bundleId, r.path, r.encoding ?? "utf8", r.bytes, at, at,
        own ? 1 : 0, own ? testimony.author : null, own ? testimony.observedAt : null, r.parts ? 1 : 0, revising);
      this.#putParts(bundleId, { sha256: r.sha256, parts: r.parts ?? [] });
    }
    return null;
  }

  /** Registers this module's check and projection with promotion, once (the factory calls it). */
  /** @returns {unknown} promotion's answer to the registration */
  joinPromotion() {
    return this.#promotion.registerStep("provenance", { check: (c) => this.#check(c), project: (c) => this.#project(c) });
  }

  /* ===================================================================== *
   * R52: THE TESTIMONY PATH'S LATER WORK, AS ONE SLOT (`build/extraction/legacy-store.md` §4.2 (5); K31's pattern, as
   * R47; a fixed slot in the step order, as record-grammar R28's, K763).
   * ===================================================================== */

  /** R52 — a later module's work on a member's observation, registered once at start: a `check` asked before the
   *  write, a `project`ion written after it, or both. A malformed or repeated registration is refused through
   *  membership's `listenerRefusal` (its R81), the one site of `LISTENER_MALFORMED` and `LISTENER_DECLARED`. */
  /**
   * @param {unknown} module the registering module
   * @param {unknown} spec `{check?, project?}`, each a function of the path's fields
   */
  onTestimony(module, spec) {
    /** @param {unknown} v */
    const fnOr = (v) => v === undefined || v === null || typeof v === "function";
    const check = isObj(spec) && isTestimonyFn(spec.check) ? spec.check : null;
    const project = isObj(spec) && isTestimonyFn(spec.project) ? spec.project : null;
    const formed = isObj(spec) && fnOr(spec.check) && fnOr(spec.project) && (check || project);
    const refused = listenerRefusal(this.#testimony, module, formed ? (check || project) : null);
    if (refused) return refused;
    const name = String(module);                        /* listenerRefusal refuses a registration that names no module */
    const i = this.#order.indexOf(name);
    this.#testimony.push({ module: name, check, project, rank: i === -1 ? Infinity : i, seq: this.#testimony.length });
    this.#testimony.sort((a, b) => (a.rank - b.rank) || (a.seq - b.seq));
    return { ok: true, module: name };
  }

  /* The path's own fields as R28 wrote them, for a promotion that carries the testimony path; null for any other. */
  /** @param {StepContext | null | undefined} c @returns {TestimonyOwn | null} */
  #testimonyOf(c) {
    const t = c ? testimonyIn(c.pkg) : null;
    if (!t) return null;
    if (!c) return null;
    return { bundleId: c.bundleId, captureSha: t.captureSha, words: t.words, author: t.author,
             observedAt: t.observedAt, recordedAt: t.recordedAt };
  }

  /** R52 — the registrations as one slot, which the composition root runs where the legacy store's promotion step ran
   *  the testimony work (control-plane's promotion step since T19, its R42): `check(c)` at the end of that step's check,
   *  `project(c)` at the end of its projection (`c` the promotion's step context). This module runs neither in its own step and calls no later
   *  module: what runs is what registered. On a promotion without the testimony path both answer null. */
  /** @returns {TestimonySlot} */
  testimonySlot() {
    return {
      /* Every registered check, in the modules' order; the first refusal refuses the promotion as it came. */
      check: (c) => {
        const t = this.#testimonyOf(c);
        if (!t) return null;
        for (const { check } of this.#testimony) {
          if (!check) continue;
          const out = check({ ...t, earlier: {} });
          if (refusedAnswer(out)) return out;
        }
        return null;
      },
      /* Every registered projection, in the modules' order, each told what the ones before it answered. Their
         answers are joined, in that order, as `testimony`. A projection that throws is not caught: the promotion
         rolls back whole. */
      project: (c) => {
        const t = this.#testimonyOf(c);
        if (!t) return null;
        /** @type {{[module: string]: unknown}} */
        const earlier = {};
        /** @type {{[member: string]: unknown}} */
        const testimony = {};
        for (const { module, project } of this.#testimony) {
          if (!project) continue;
          const out = project({ ...t, earlier: { ...earlier } });
          if (refusedAnswer(out)) return out;
          earlier[module] = out ?? null;
          if (isObj(out)) Object.assign(testimony, out);
        }
        return { testimony };
      },
    };
  }

  /* Why is a register row unreferenced? (D-9)
   *
   * The register maps a capture's sha to the bundle and path it was intake for.
   * Nothing could read it until 0.22.0, so the 30 unreferenced rows on the live
   * record were explained only by a guess.
   *
   * THE FIRST VERSION OF THIS LOOKED IN TWO OF THE THREE PLACES BYTES CAN LIVE.
   * It checked `files` and `history` and called everything else "dropped", which
   * produced a confident and wrong finding: that bytes registered but carried in
   * no file could not be audited from the record. They were in R2 the whole time,
   * which is precisely what the two-bucket design is for.
   *
   * So this returns rows and their capture hashes, and the CONTROL PLANE probes
   * `bio-captures` to finish the classification, exactly as the ratify path does
   * with `hasCapture`. The Durable Object does not know its own store name and
   * R2 keys are `<store>/captures/<sha>`, so the probe cannot honestly be done
   * from in here.
   *
   *   live        the capture's bytes are the current file at that path
   *   superseded  the path is still there carrying different bytes now
   *   historical  not live anywhere, but present in history
   *   unresolved  in neither, so the control plane must ask R2 before this row
   *               can be called sound or broken
   */
  /** @returns {RegisterRows} */
  registerRows() {
    const rows = this.#rows(`SELECT capture_sha, bundle_id, path, encoding, bytes, registered FROM register`).map(registerRow);
    /** @type {{total: number, live: number, superseded: number, historical: number, orphan: number, unresolved: UnresolvedRow[]}} */
    const out = { total: rows.length, live: 0, superseded: 0, historical: 0, orphan: 0, unresolved: [] };
    for (const r of rows) {
      if (!this.#record.bundleInfo(r.bundle_id)) {
        out.orphan++; out.unresolved.push({ ...r, class: "orphan" }); continue;
      }
      const here = this.#record.readFile(r.bundle_id, r.path);
      if (here && here.sha256 === r.capture_sha) { out.live++; continue; }
      /* History is record-core's table, read on its digest column (record-core's read contract, R37). */
      if (this.#one(`SELECT sha256 FROM history WHERE bundle_id=? AND sha256=? LIMIT 1`, r.bundle_id, r.capture_sha)) {
        out.historical++; continue;
      }
      if (here) { out.superseded++; continue; }
      out.unresolved.push({ ...r, class: "unresolved", named_parts: this.partsNamed(r.bundle_id, r.capture_sha) });
    }
    return { ok: true, ...out, needsCaptureProbe: out.unresolved.length };
  }

  /* D-533 (BOB #33, 2026-09-24 21:17Z; Intake Doctrine section 8): WHICH PARTS DOES THE RECORD NAME FOR A
   * CAPTURE IT HOLDS IN PARTS? `op=acquire` stores a multi-part document ONLY as its parts, each under its own
   * hash, and never the whole under the whole's; the one place the record names those parts is the holding
   * bundle's intake provenance register, `data/provenance.json`, whose document for that `capture_sha` carries
   * `parts: [{file, sha256, bytes}]` (the shape C-18.1 checks). So the audit's R2 probe of the WHOLE key can
   * only ever miss for such a row, and it called held bytes missing.
   *
   *   none        the register document names no parts for this sha (or the bundle has no register): the
   *               whole key is the only place the record says the bytes live
   *   named       the parts, as the record names them, for the control plane to head and verify
   *   unreadable  the register exists and could not be read to an answer, with why: the row resolves
   *               NEITHER way, and the ruling counts it UNDETERMINED, outside `sound`
   *
   * It reads the live image only (`files`), which is what the audit's `live` class reads too. */
  /** @param {unknown} bundleId @param {unknown} sha @returns {PartsNamed} */
  partsNamed(bundleId, sha) {
    const f = typeof bundleId === "string" && bundleId ? this.#record.readFile(bundleId, "data/provenance.json") : null;
    if (!f) return { state: "none" };
    if (!("text" in f) || typeof f.text !== "string")
      return { state: "unreadable", why: word("provenance.why.record_data_provenance") };
    /** @type {Json} */
    let reg;
    try { reg = /** @type {Json} */ (JSON.parse(f.text)); } catch {
      return { state: "unreadable", why: word("provenance.why.record_data_provenance_json") };
    }
    const docs = member(reg, "documents");
    const doc = (Array.isArray(docs) ? docs : [])
      .find((d) => d && bareSha(member(member(d, "capture"), "sha256")) === bareSha(sha) && member(d, "parts") !== undefined);
    if (!doc) return { state: "none" };
    const dParts = member(doc, "parts");
    /** @type {PartName[]} */
    const parts = [];
    for (const p of Array.isArray(dParts) ? dParts : []) {
      const digest = bareSha(member(p, "sha256")), bytes = member(p, "bytes"), file = member(p, "file");
      if (!p || !digest || !/^[0-9a-f]{64}$/.test(digest) || typeof bytes !== "number" || !Number.isInteger(bytes) || bytes < 0) break;
      parts.push({ file: typeof file === "string" ? file : null, sha256: digest, bytes });
    }
    const ok = Array.isArray(dParts) && dParts.length && parts.length === dParts.length;
    if (!ok) return { state: "unreadable", why: word("provenance.why.register_document_names") };
    return { state: "named", parts };
  }
  /* REC-190: THE CENSUS OF DISPLACED HOMES (`BIO_Intake_Doctrine_v1_1.md` §8, ONE CAPTURE, ONE HOME — the ORIGINAL's;
     D-179's residue). Before D-179's fence `op=promote` UPSERTed `register.bundle_id` on the `capture_sha` key, so a
     second bundle registering bytes the record already held MOVED the first bundle's register row to itself, and the
     first bundle's own `files` / `history` rows kept carrying bytes the register now says live elsewhere. This lists
     every such row: a `files` or `history` row whose sha256 the register assigns to a DIFFERENT bundle that STILL
     EXISTS, with both bundles named, grouped by the sha. READ-ONLY and never a repair (BOB #31, 2026-09-23 22:03Z: the
     census's report STANDS ALONE): WHICH BUNDLE HELD THE CAPTURE FIRST IS UNDETERMINED — the register keeps one holder
     and no prior one, and a row a bundle carried without ever registering it reads the same — so the answer names the
     register's CURRENT holder as that and nothing more, and says so. A sha shared by several bundles that the register
     does not assign elsewhere (an identical ordinary file, or the holder's own revisions) is NOT a displaced home and
     is not listed: only the register decides a home. A register row whose bundle no longer exists names no home and
     is counted apart (`home_absent`), never listed. The digest-level duplicate (the same content in different bytes)
     is out of reach: this compares the bytes' digest and nothing about their meaning. Shas are compared lower-cased on
     both sides, so a spelling difference is not a second identity. Bounded by `limit` shas listed (the counts are
     always whole). */
  /** @param {{limit?: unknown}} [args] @returns {Census} */
  homeCensus({ limit } = {}) {
    const asked = limit === undefined || limit === null || limit === "" ? NaN : Number(limit);
    const cap = Math.max(0, Math.min(Number.isInteger(asked) ? asked : 50, 500));
    const homes = new Map(/** @type {[string, {bundle_id: string, path: string}][]} */ ([]));
    const reg = { rows: 0, home_absent: 0 };
    for (const r of this.#sql.exec(`SELECT r.capture_sha, r.bundle_id, r.path, b.bundle_id AS present
                                     FROM register r LEFT JOIN bundles b ON b.bundle_id = r.bundle_id`)) {
      reg.rows++;
      if (r.present === null) { reg.home_absent++; continue; }
      homes.set(String(r.capture_sha).toLowerCase(), { bundle_id: textOf(r.bundle_id), path: textOf(r.path) });
    }
    const bySha = new Map(/** @type {[string, CensusEntry][]} */ ([]));
    /** @param {"files" | "history"} table */
    const walk = (table) => {
      const out = { rows: 0, displaced: 0 };
      for (const r of this.#sql.exec(table === "files"
          ? `SELECT bundle_id, NULL AS snap_key, path, sha256 FROM files`
          : `SELECT bundle_id, snap_key, path, sha256 FROM history`)) {
        out.rows++;
        const s = String(r.sha256 ?? "").toLowerCase();
        const home = homes.get(s);
        if (!home) continue;
        if (home.bundle_id === r.bundle_id) continue;                     /* the different-bundle predicate */
        out.displaced++;
        const entry = bySha.get(s) ?? { capture_sha: s, home: { ...home }, held_by: [] };
        bySha.set(s, entry);
        entry.held_by.push({ table, bundle_id: textOf(r.bundle_id), path: textOf(r.path),
                             ...(r.snap_key ? { snap_key: textOf(r.snap_key) } : {}) });
      }
      return out;
    };
    const files = walk("files"), history = walk("history");
    return { ok: true, register: reg, files, history, shas: bySha.size, listed: [...bySha.values()].slice(0, cap),
             first_holder: "UNDETERMINED", rewritten: 0,
             note: "read-only: each listed sha is registered to `home` and ALSO carried by every `held_by` row, a "
                 + "different record that still exists. Nothing is rewritten or repaired. `home` is the register's "
                 + "current holder, never a finding about which record held the capture first — that is undetermined. "
                 + "The same content in different bytes is not reached." };
  }

  /** D-476 - IS THIS WHOLE DOCUMENT ALREADY IN THE REGISTER? ONE BOUNDED READ ON
   *  THE REGISTER'S OWN KEY, and the only question `op=acquire` can ask about a
   *  MULTI-PART capture.
   *
   *  D-469 answered acquire's `existed` for a single-part capture by asking R2 for
   *  the whole's own key BEFORE the put. A multi-part capture has no such key: the
   *  whole is never stored under its own hash, only its parts are. So that
   *  question cannot be asked at all, and acquire answered a flat `false` - which
   *  CLAIMS THE BYTES ARE NEW every time a document the record already holds is
   *  re-fetched. This is the question that CAN be asked, and it is the record's
   *  own: `register` is keyed by `capture_sha`, the identity of the bytes across
   *  the whole system (`INTERFACES.md` I1 section 1), and one capture has one
   *  home (D-179; `BIO_Intake_Doctrine_v1_1.md` section 8).
   *
   *  THE HOLDER MUST STILL EXIST - the `bundles` join D-179's fence makes, for
   *  the reason that ruling gives: bytes whose home was purged register afresh,
   *  so a register row whose bundle is gone is not a holding.
   *
   *  IT NAMES NO BUNDLE, and so it needs no viewer. A caller learns only that the
   *  record holds these bytes, which is the whole of what `existed` has ever said;
   *  WHICH bundle holds them is D-15's question, answered under a visibility stamp
   *  by `op=promote`'s refusal and never here.
   *
   *  A MISS IS NOT AN ABSENCE, and THE CALLER STATES THAT, not this read: the
   *  register answers for documents the record REGISTERED, and a prior acquire
   *  never promoted leaves parts in R2 and no register row. `registered: false` is
   *  that one fact and nothing more; `registered: null` is no question asked.
   *
   *  D-530 - AND THE PLANE'S OWN RECEIPT, `acquired`. `captured_locators` has one
   *  writer, `op=acquire`, and the hash in it is the one the plane computed as the
   *  bytes ARRIVED; nothing deletes a store's captures. So a receipt for a whole
   *  hash that has no object under it says the plane took the document and keeps
   *  it in parts, and no caller can write it. The register cannot say that: a
   *  register row is written by `op=promote` from what its CALLER names, and
   *  promote does not read R2 (D-45). `op=attest` (`attestation`'s since N512) attests on the receipt and not on
   *  the register alone; the ratify gate names a whole-hash row held in parts
   *  rather than calling its bytes absent. One bounded read on the
   *  `captured_locators_sha` index, and like `registered` it names no bundle.
   */
  /*  D-556 (BOB #34, 2026-09-25 00:00Z) - AND, when the caller names the BUNDLE whose row it is gating, the
   *  PARTS that bundle's record names for the hash (`partsNamed`, D-533's reader, not a second one). The
   *  ratify gate asks it on a whole-hash miss: a row held in parts is admitted when every part the record names
   *  is present and verifies, and publication copies exactly those parts. The bundle's own register document is
   *  read, so it names nothing the ratifier has not already been handed in the image. */
  /** @param {{sha?: unknown, bundle?: unknown}} [args] @returns {Holds} */
  registerHolds({ sha = null, bundle = null } = {}) {
    const s = bareSha(sha) || null;
    if (!s) return { ok: true, sha: null, asked: false, registered: null, acquired: null };
    const b = typeof bundle === "string" && bundle.trim() ? bundle.trim() : null;
    return { ok: true, sha: s, asked: true, ...(b ? { parts: this.partsNamed(b, s) } : {}), registered: !!this.#one(
      `SELECT r.capture_sha FROM register r JOIN bundles b ON b.bundle_id = r.bundle_id
        WHERE r.capture_sha = ? LIMIT 1`, s),
      acquired: !!this.#one(`SELECT capture_sha FROM captured_locators WHERE capture_sha = ? LIMIT 1`, s) };
  }

  /** R8, R9 — the register audit: every row classified (`registerRows`), each unresolved one probed in the evidence
   *  store (`{head, get}` by digest; record-core's R38 when none is passed; null when the instance has none). */
  /** @param {Evidence | null} [evidence] @returns {Promise<{ok: true} & AuditReport>} */
  async registerAudit(evidence) {
    const store = evidence === undefined ? this.#record.evidenceStore?.() ?? null : evidence;
    return { ok: true, ...await registerAuditReport(this.registerRows(), store) };
  }

  /** R4 — the capture's home, or null when no row names it or its bundle no longer exists. Never the author. */
  /** @param {unknown} captureSha @returns {Home | null} */
  homeOf(captureSha) {
    const s = bareSha(captureSha);
    if (!s) return null;
    const r = this.#one(`SELECT r.capture_sha, r.bundle_id, r.path, r.encoding, r.bytes, r.registered, r.authored
                           FROM register r JOIN bundles b ON b.bundle_id = r.bundle_id WHERE r.capture_sha = ?`, s);
    return r ? { bundleId: textOf(r.bundle_id), path: textOf(r.path), encoding: textOf(r.encoding), bytes: numberOf(r.bytes),
                 registered: textOf(r.registered), authored: Number(r.authored) === 1 } : null;
  }

  /** R11, R73 — every register row whose home is `bundleId`, in `capture_sha` order: wholes only (R74), each with `whole`
   *  (1 for a whole held in parts, else 0) and, for a whole held in parts, `parts: [{sha256, path, bytes}]` in order, read
   *  from `register_parts`. */
  /** @param {unknown} bundleId @returns {RegisteredRow[]} */
  registeredFor(bundleId) {
    const id = String(bundleId ?? "");
    const parts = new Map(/** @type {[string, WholePart[]][]} */ ([]));
    for (const p of this.#rows(`SELECT whole_sha, part_sha, path, bytes FROM register_parts WHERE bundle_id = ? ORDER BY whole_sha, idx`, id)) {
      const whole = textOf(p.whole_sha);
      const list = parts.get(whole) ?? [];
      parts.set(whole, list);
      list.push({ sha256: textOf(p.part_sha), path: textOf(p.path), bytes: numberOf(p.bytes) });
    }
    return this.#rows(`SELECT capture_sha, path, bytes, encoding, registered, authored, whole FROM register
                        WHERE bundle_id = ? ORDER BY capture_sha`, id)
      .map((r) => ({ capture_sha: textOf(r.capture_sha), path: textOf(r.path), bytes: numberOf(r.bytes), encoding: textOf(r.encoding),
                     registered: textOf(r.registered), authored: Number(r.authored) === 1, whole: Number(r.whole) === 1 ? 1 : 0,
                     ...(Number(r.whole) === 1 ? { parts: parts.get(textOf(r.capture_sha)) ?? [] } : {}) }));
  }

  /** R11, R73, R74 — the register's own rows for several bundles or captures at once, the reader a later module asks
   *  instead of reading the `register` table (R41): each row whose home is one of `bundleIds`, or whose capture is one of
   *  `captureShas` (a `sha:` prefix and case ignored, as R5's), as `{capture_sha, bundle_id, whole}`, `whole` as R11
   *  answers it; wholes only (R74), whether or not the home still exists and whatever its sight (the caller judges both).
   *  Ordered by `capture_sha`, then `bundle_id`, each row once. A value that is no list, and entries that are not
   *  non-empty strings, ask nothing. Reads only, in statements of at most `REGISTER_READ_CHUNK` names; never throws. */
  /** @param {{bundleIds?: unknown, captureShas?: unknown}} [asked] @returns {RegisterEntry[]} */
  registerOf({ bundleIds, captureShas } = {}) {
    /** @param {unknown} v @param {(s: string) => string} norm @returns {string[]} */
    const names = (v, norm) => [...new Set(listOf(v).flatMap((x) => (typeof x === "string" && x !== "" ? [norm(x)] : [])))];
    const bundles = names(bundleIds, (s) => s), captures = names(captureShas, (s) => bareSha(s) ?? "").filter((s) => s !== "");
    const found = new Map(/** @type {[string, RegisterEntry][]} */ ([]));
    for (const [column, list] of /** @type {[string, string[]][]} */ ([["bundle_id", bundles], ["capture_sha", captures]])) {
      for (let i = 0; i < list.length; i += REGISTER_READ_CHUNK) {
        const part = list.slice(i, i + REGISTER_READ_CHUNK);
        for (const r of this.#rows(`SELECT capture_sha, bundle_id, whole FROM register
                                     WHERE ${column} IN (${part.map(() => "?").join(",")})`, ...part)) {
          /** @type {RegisterEntry} */
          const row = { capture_sha: textOf(r.capture_sha), bundle_id: textOf(r.bundle_id), whole: Number(r.whole) === 1 ? 1 : 0 };
          found.set(`${row.capture_sha} ${row.bundle_id}`, row);
        }
      }
    }
    return [...found.values()].sort((a, b) => (a.capture_sha < b.capture_sha ? -1 : a.capture_sha > b.capture_sha ? 1
      : a.bundle_id < b.bundle_id ? -1 : a.bundle_id > b.bundle_id ? 1 : 0));
  }

  /** R78 — the parts of a whole in order, `[{sha256, bytes}]`, as `register_parts` names them (R74): a function of the
   *  whole's bytes, so the same list whichever bundle holds it. `null` when no row names the whole (a capture held whole,
   *  one the register does not hold, a part's own digest) and for a malformed digest. `acquisition`'s `readRange` is its
   *  reader; no other module resolves parts. Reads only; never throws. */
  /** @param {unknown} sha @returns {PartOf[] | null} */
  partsOf(sha) {
    const s = bareSha(sha);
    if (!s || !HEX64.test(s)) return null;
    const home = this.#one(`SELECT p.bundle_id FROM register_parts p JOIN bundles b ON b.bundle_id = p.bundle_id
                             WHERE p.whole_sha = ? ORDER BY p.bundle_id LIMIT 1`, s);
    if (!home) return null;
    return this.#rows(`SELECT part_sha, bytes FROM register_parts WHERE bundle_id = ? AND whole_sha = ? ORDER BY idx`, home.bundle_id, s)
      .map((r) => ({ sha256: textOf(r.part_sha), bytes: numberOf(r.bytes) }));
  }

  /** R12, R73 · D-580 — the bundle's captures in the order the record first held them. `held_at` is the earlier of the
   *  row's `registered` and its earliest receipt's `first_retrieved`, both this instance's clock, compared as
   *  instants and never as strings (`…:00Z` is before `…:00.123Z`). A document's own stated date never orders them,
   *  and no other clock is put in the column. Ties break on the capture's digest, so the order is total. The register
   *  holds wholes only (R74), so a capture held in parts is listed once, by its whole, and a part is no capture. */
  /** @param {unknown} bundleId @returns {HeldCapture[]} */
  capturesOf(bundleId) {
    const id = String(bundleId ?? "");
    const rows = this.#rows(
      `SELECT r.capture_sha, r.registered,
              (SELECT MIN(cl.first_retrieved) FROM captured_locators cl WHERE cl.capture_sha = r.capture_sha) AS first
         FROM register r WHERE r.bundle_id = ?`, id);
    /** @param {string | null} v */
    const ms = (v) => (typeof v === "string" && v ? Date.parse(v) : NaN);
    return rows.map((r) => {
      const first = textOrNull(r.first), registered = textOf(r.registered);
      const a = ms(registered), b = ms(first);
      const at = Number.isFinite(b) && (!Number.isFinite(a) || b < a) && first !== null ? first : registered;
      return { capture_sha: textOf(r.capture_sha), held_at: at, t: ms(at) };
    }).sort((x, y) => ((Number.isFinite(x.t) ? x.t : Infinity) - (Number.isFinite(y.t) ? y.t : Infinity))
                      || (x.capture_sha < y.capture_sha ? -1 : x.capture_sha > y.capture_sha ? 1 : 0))
      .map(({ capture_sha, held_at }) => ({ capture_sha, held_at }));
  }

  /* ===================================================================== *
   * THE ACQUISITION RECEIPTS (R13–R16, R47).
   * ===================================================================== */

  /** R47 — a later module's work on each receipt, registered once at start (K31's pattern, promotion R39). A malformed
   *  or repeated registration is refused through membership's `listenerRefusal` (its R81; N202), the one site of
   *  `LISTENER_MALFORMED` and `LISTENER_DECLARED`. */
  /** @param {unknown} module @param {unknown} fn a function of the receipt (`ReceiptListener`) */
  onReceipt(module, fn) {
    const refused = listenerRefusal(this.#listeners, module, fn);
    if (refused) return refused;
    const name = String(module);                        /* listenerRefusal refuses a registration that names no module */
    if (!isReceiptListener(fn)) return refused;         /* or no function */
    const i = this.#order.indexOf(name);
    this.#listeners.push({ module: name, fn, rank: i === -1 ? Infinity : i, seq: this.#listeners.length });
    this.#listeners.sort((a, b) => (a.rank - b.rank) || (a.seq - b.seq));
    return { ok: /** @type {const} */ (true), module: name };
  }

  /** R13, R14, R47 — the plane's own acquisition receipt: one row per (address, capture, via).
   *
   *  WHICH OF THE THREE — `new`, `unchanged`, `changed` — this look was is READ FROM THE RECORD BEFORE THE UPSERT,
   *  never declared by the caller (REC-93; OBSERVATION-LOG-DESIGN.md §4.1). A caller that tells us the bytes were
   *  unchanged is a caller we would be taking a coverage claim from for free, and an equality that costs nothing to
   *  produce is not evidence. ONE AGGREGATE ROW, NOT A SCAN: the decision needs exactly two facts — has this address
   *  been retrieved through this source before, and were these the same bytes.
   *
   *  Widen the interval rather than replacing a date. Seeing the same bytes again later is not a duplicate, it is the
   *  observation that proves the target held still in between. The interval widens PER SOURCE (D-96): via is part of
   *  the key, so a direct observation and an archive observation of the same bytes are two rows.
   *
   *  THE LISTENERS (R47): after the write, every registered listener runs inside the same transaction, in the
   *  modules' order, with the receipt and the observation; one that refuses or throws does not undo the receipt, and
   *  the answer names each one's outcome. `context` is the caller's own, handed to the listeners unread (who asked,
   *  under which authority), so a listener can attribute its row without this module knowing what it writes. */
  /*  THE INTERVAL IS SPELLED WHOLE-SECOND UTC ON EVERY ROW (R48, N133; record-core R47's "second"), so a later module
   *  compares and brackets `first_retrieved` and `last_retrieved` as text in its own SQL, and MIN/MAX below widen the
   *  interval as instants: two spellings of one instant never sort apart. A `retrieved` in any readable ISO spelling
   *  is re-spelled to its whole second (the fraction dropped); none, or one that names no instant, takes this module's
   *  clock, the instant of the plane's own write. */
  /*  R61 (N714; K2087): `reputation`, the answer acquisition R44 recorded for the fetched address, is stored with the
   *  receipt exactly as given (a plain object, as JSON; anything else is no reputation), answered by R16 and R60, and
   *  handed to the listeners as this write gave it, null when it gave none. A repeat that gives one replaces the
   *  stored answer (the newest lookup speaks for the address); one that gives none keeps it, as `retrieval_locator`
   *  is kept. It changes no other field, grade or chain. */
  /*  R63 (K2449): a receipt of route `upload` holds, for each sighting, the uploading member `by` and her `statement` of
   *  where the file came from, appended to its `uploads` as `{by, statement, at}` (`at` the sighting's instant), so a
   *  second sighting by another member keeps her own statement beside the first: two members bringing the same bytes
   *  are two attributed sightings. Each is kept as given (a string, else null). A receipt of any other route takes
   *  neither and holds none. The listeners are handed this sighting's `by` and `statement`, null on any other route. */
  /** @param {ReceiptArgs} [args] @returns {ReceiptRecorded} */
  recordReceipt({ address, addressNorm, captureSha, retrieved, via = "direct", retrievalLocator = null, reputation = null,
                  by = null, statement = null, context = null } = {}) {
    if (!addressNorm || !captureSha) return { recorded: false };
    const v = String(via || "direct");
    const rep = isObj(reputation) ? reputation : null;
    const upload = v === UPLOAD_VIA;
    /** @type {Sighting} */
    const sighting = upload ? { by: typeof by === "string" ? by : null, statement: typeof statement === "string" ? statement : null }
                            : { by: null, statement: null };
    const asked = typeof retrieved === "string" && retrieved ? Date.parse(retrieved) : NaN;
    const clock = Date.parse(this.#now());
    const when = stampInstant("second", Number.isFinite(asked) ? asked : Number.isFinite(clock) ? clock : Date.now());
    return this.#record.transact(() => {
      const seen = this.#one(
        `SELECT COUNT(*) AS n, SUM(CASE WHEN capture_sha = ? THEN 1 ELSE 0 END) AS same
           FROM captured_locators WHERE address_norm = ? AND via = ?`,
        captureSha, addressNorm, v) || { n: 0, same: 0 };
      /** @type {Observation} */
      const observation = Number(seen.n) === 0 ? "new" : Number(seen.same) > 0 ? "unchanged" : "changed";
      const held = upload ? this.#one(`SELECT uploads FROM captured_locators WHERE address_norm = ? AND capture_sha = ?
                                         AND via = ?`, addressNorm, captureSha, v) : null;
      const uploads = upload ? JSON.stringify([...(uploadsOf(held && held.uploads) || []), { ...sighting, at: when }]) : null;
      this.#sql.exec(
        `INSERT INTO captured_locators (address_norm, address, capture_sha, via, retrieval_locator, first_retrieved, last_retrieved, observations, reputation, uploads)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
         ON CONFLICT(address_norm, capture_sha, via) DO UPDATE SET
           first_retrieved   = MIN(first_retrieved, excluded.first_retrieved),
           last_retrieved    = MAX(last_retrieved,  excluded.last_retrieved),
           retrieval_locator = COALESCE(excluded.retrieval_locator, retrieval_locator),
           observations      = observations + 1,
           reputation        = COALESCE(excluded.reputation, reputation),
           uploads           = COALESCE(excluded.uploads, uploads)`,
        addressNorm, address || addressNorm, captureSha, v, retrievalLocator, when, when, rep ? JSON.stringify(rep) : null,
        uploads);
      /** @type {ReceiptEvent} */
      const event = { address: address || addressNorm, address_norm: addressNorm, capture_sha: captureSha, via: v,
                      retrieval_locator: retrievalLocator, retrieved: when, observation, reputation: rep, ...sighting,
                      context };
      /** @type {ListenerOutcome[]} */
      const listeners = this.#listeners.map(({ module, fn }) => {
        try {
          const out = fn(event);
          return refusedAnswer(out) ? { module, outcome: "refused", answer: out } : { module, outcome: "ran", answer: out ?? null };
        } catch (e) {
          return { module, outcome: "threw", error: String(isObj(e) && e.message ? e.message : e).slice(0, 200) };
        }
      });
      return { recorded: true, address_norm: addressNorm, via: v, observation, listeners };
    });
  }

  /** R16 — every receipt for the address (all when none is given), ordered by `via`, and their summed observations.
   *  `observations` is not bookkeeping — a run of them across an interval is the PRIMARY route by which the record
   *  establishes that a link was contemporaneous (LINK-FIDELITY.md), REC-26. */
  /** @param {{addressNorm?: unknown}} [args] @returns {{address_norm: unknown, rows: Receipt[], observations: number}} */
  receipts({ addressNorm = null } = {}) {
    const rows = addressNorm
      ? this.#rows(`SELECT ${RECEIPT_COLUMNS} FROM captured_locators WHERE address_norm = ? ORDER BY via`, addressNorm)
      : this.#rows(`SELECT ${RECEIPT_COLUMNS} FROM captured_locators ORDER BY address_norm, via`);
    return { address_norm: addressNorm, rows: rows.map(receiptRow),
             observations: rows.reduce((n, r) => n + numberOf(r.observations), 0) };
  }

  /** R60 · N725 (K1973): every receipt that names one capture, at any address and by any `via`, each row as R16
   *  answers it, ordered by `address_norm` then `via`, and their summed observations: one seek on the
   *  `captured_locators_sha` index, so a reader of one capture's receipts (`standards` R38's `version_basis`) never
   *  reads every receipt. A `sha256:` prefix and case are ignored (R5); no digest, or one that is not 64 hex, answers
   *  no rows, never every receipt. Writes nothing. */
  /** @param {{captureSha?: unknown}} [args] @returns {{capture_sha: string | null, rows: Receipt[], observations: number}} */
  receiptsOfCapture({ captureSha = null } = {}) {
    const s = bareSha(captureSha);
    const ok = typeof s === "string" && /^[0-9a-f]{64}$/.test(s);
    const rows = ok ? this.#rows(`SELECT ${RECEIPT_COLUMNS} FROM captured_locators WHERE capture_sha = ?
                                   ORDER BY address_norm, via`, s) : [];
    return { capture_sha: ok ? s : null, rows: rows.map(receiptRow),
             observations: rows.reduce((n, r) => n + numberOf(r.observations), 0) };
  }

  /* ===================================================================== *
   * R24–R27, R51, R59, R63: THE CAPTURE AXIS FOR ONE CAPTURE, FROM ITS ROUTE.
   * ===================================================================== */

  /** `captureGrade(captureSha) → {grade, route, determined, basis, why}`. The route is the record's own fact about
   *  WHO SERVED the bytes, written by the fetch that received them (the receipts' `via`), never by a member; the
   *  issuing authority (D-97) is a different axis and is never read here. No letter above the ceiling is earned.
   *  R59: when the receipts name more than one route, each route answers and the strongest answer stands (`#strongest`);
   *  a file cut out of an archive answers its archive's answer (`#unpacked`). */
  /** @param {unknown} captureSha @returns {CaptureGrade} */
  captureGrade(captureSha) {
    return this.#grade(bareSha(captureSha), 0, noFacts());
  }

  /** `captureGrades(captureShas) → [answer, …]`, one answer per digest asked, in order, each exactly what
   *  `captureGrade` answers for that digest. The register rows and receipts of every capture asked, and of the
   *  archives their answers walk through, are read in one statement per level of archive nesting (none when no
   *  digest is cut out of an archive), so a list of captures costs one read, not one per capture. A digest the
   *  record does not hold answers as `captureGrade` answers it; a value that is not a list answers `[]`. Writes
   *  nothing. */
  /** @param {unknown} captureShas @returns {CaptureGrade[]} */
  captureGrades(captureShas) {
    const list = listOf(captureShas);
    if (list !== captureShas) return [];
    const asked = list.map(bareSha);
    const facts = noFacts();
    let next = asked;
    for (let level = 0; level <= ARCHIVE_DEPTH_MAX && next.length; level++) {
      this.#loadFacts(next, facts);
      /** @type {string[]} */
      const archives = [];
      for (const l of [...facts.values()].flatMap((f) => f.locs)) {
        if (l.via !== UNPACKED_VIA) continue;
        const m = UNPACKED_LOCATOR.exec(typeof l.retrieval_locator === "string" ? l.retrieval_locator : "");
        if (m) archives.push((m[1] ?? "").toLowerCase());
      }
      next = [...new Set(archives)].filter((a) => !facts.has(a));
    }
    return asked.map((s) => this.#grade(s, 0, facts));
  }

  /* R24–R27, R51, R59, R63: what one grade reads of the record, `facts` filling as digests are read: the capture's
     register `authored` flag (null when unregistered) and its receipts. One statement for any number of digests. */
  /** @param {readonly (string | null)[]} shas @param {Map<string, Facts>} facts */
  #loadFacts(shas, facts) {
    /** @type {string[]} */
    const want = [];
    for (const s of shas) if (typeof s === "string" && !facts.has(s) && !want.includes(s)) want.push(s);
    if (!want.length) return;
    for (const s of want) facts.set(s, { authored: null, locs: [] });
    const json = JSON.stringify(want);
    for (const r of this.#rows(`SELECT 'r' AS k, capture_sha, authored, NULL AS via, NULL AS retrieval_locator, NULL AS address,
                                       NULL AS address_norm, NULL AS first_retrieved
                                  FROM register WHERE capture_sha IN (SELECT value FROM json_each(?))
                                UNION ALL
                                SELECT 'l', capture_sha, NULL, via, retrieval_locator, address, address_norm, first_retrieved
                                  FROM captured_locators WHERE capture_sha IN (SELECT value FROM json_each(?))`, json, json)) {
      const f = facts.get(textOf(r.capture_sha));
      if (!f) continue;                                  /* every row names a digest asked for */
      if (r.k === "r") f.authored ??= r.authored;
      else f.locs.push({ via: textOf(r.via), retrieval_locator: textOrNull(r.retrieval_locator), address: textOf(r.address),
                         address_norm: textOf(r.address_norm), first_retrieved: textOf(r.first_retrieved) });
    }
  }

  /* One capture's answer; `depth` is how many archives a file's answer has already been read through (R59). */
  /** @param {string | null} s @param {number} depth @param {Map<string, Facts>} facts @returns {CaptureGrade} */
  #grade(s, depth, facts) {
    if (s && !facts.has(s)) this.#loadFacts([s], facts);
    /** @type {Facts} */
    const f = (s ? facts.get(s) : undefined) ?? { authored: null, locs: [] };
    const reg = f.authored === null ? null : { authored: f.authored };
    /* R27: a member's authored observation earns no capture letter: the axis measures the act of reading a
       document in, which did not happen. Its grade is testimony, which nothing raises. */
    if (reg && Number(reg.authored) === 1)
      return { grade: null, route: "authored", determined: false, basis: "CAPTURE_AXIS_AUTHORED",
               testimony: TESTIMONY_GRADE,
               why: word("provenance.why.member_words_read", { testimony_grade: String(TESTIMONY_GRADE) }) };
    const vias = [...new Set(f.locs.map((l) => l.via))].sort(cmp);
    /* R26 · D-709: no recorded route at all: stated, never guessed. A leg on it keeps its author's letter, under the
       ceiling, and that letter is the author's account, not a measurement. */
    if (!vias.length)
      return { grade: null, route: "unrecorded", determined: false, basis: "CAPTURE_ROUTE_UNRECORDED",
               ceiling: EARNED_CAPTURE_CEILING,
               why: word("provenance.why.fetch_route_recorded", { earned_capture_ceiling: String(EARNED_CAPTURE_CEILING) }) };
    /** @type {CaptureGrade[]} */
    const answers = [];
    /* R24 · D-177: a capture fetched `direct` earns the ceiling, measured. */
    if (vias.includes("direct"))
      answers.push({ grade: EARNED_CAPTURE_CEILING, route: "direct", determined: true, basis: "measured",
                     why: word("provenance.why.group_civicsmith_fetched", { earned_capture_ceiling: String(EARNED_CAPTURE_CEILING) }) });
    /* R25 · D-693: read only through an archive replay: one rank below, measured. */
    if (vias.includes(ARCHIVE_VIA))
      answers.push({ grade: ARCHIVE_CAPTURE_GRADE, route: "archive", determined: ARCHIVE_CAPTURE_GRADE !== null,
                     basis: "measured",
                     why: word("provenance.why.group_civicsmith_fetched_bytes", { archive_via: String(ARCHIVE_VIA), archive_capture_grade: String(ARCHIVE_CAPTURE_GRADE) }) });
    /* R59 · N688 (K1852 (1)): a file cut out of an archive the record holds: one answer per receipt, each its
       archive's, in the receipts' locator order so that between two equal archives the answer is always the same. */
    if (vias.includes(UNPACKED_VIA))
      for (const loc of [...new Set(f.locs.filter((l) => l.via === UNPACKED_VIA).map((l) => l.retrieval_locator))].sort(cmp))
        answers.push(this.#unpacked(loc, depth, facts));
    /* R51 · N364 (K509 (3)): received through the doorbell, not fetched. A fetched route, when one was also
       recorded, is measured and answers first; with none, the bytes earn no fetched letter: a leg on them keeps its
       author's letter under the ceiling, stated as authored. What the receipt DOES prove is existence: the record
       held these bytes at the pull's instant, by its own receipt at the knock's address (the chain of custody from
       the knock's receipt), so the earliest such receipt is named. */
    if (vias.includes(DOORBELL_VIA))
      answers.push(this.#received(f, DOORBELL_VIA, word("provenance.handed_group_through")));
    /* R63 · K2425 (4): a file a member holds, brought in by her upload: received, not fetched, graded exactly as the
       doorbell's material (R51), its existence at the upload's instant proven by the receipt the upload wrote. */
    if (vias.includes(UPLOAD_VIA))
      answers.push(this.#received(f, UPLOAD_VIA, word("provenance.brought_member_holds")));
    if (answers.length) return this.#strongest(answers);
    /* R26: a route no ruling grades is NAMED, and the grade is undetermined. It answers only when no ruled route
       does (R59: it never outranks a ruled one). */
    return { grade: null, route: vias.join(","), determined: false, basis: "CAPTURE_GRADE_VIA_UNRULED",
             ceiling: EARNED_CAPTURE_CEILING,
             why: word("provenance.why.bytes_served_route", { vias: String(vias.join(", ")) }) };
  }

  /* R51, R63: the answer of material RECEIVED by route `via` (`doorbell` or `upload`), never fetched: no letter, the
     member's authored letter under the ceiling, and the earliest such receipt named as the proof of existence. */
  /** @param {Facts} f @param {string} via @param {string} how @returns {CaptureGrade} */
  #received(f, via, how) {
    const sorted = f.locs.filter((l) => l.via === via)
      .sort((x, y) => cmp(x.first_retrieved, y.first_retrieved) || cmp(x.address_norm, y.address_norm));
    const r = sorted[0] ?? { address: "", address_norm: "", first_retrieved: "" };   /* `via` is among the receipts' */
    return { grade: null, route: via, determined: false, basis: RECEIVED_NOT_FETCHED, ceiling: EARNED_CAPTURE_CEILING,
             received: { address: r.address, address_norm: r.address_norm, at: r.first_retrieved },
             why: word("provenance.why.bytes_fetched_address", { how: String(how), earned_capture_ceiling: String(EARNED_CAPTURE_CEILING), first_retrieved: String(r.first_retrieved), address: String(r.address) }) };
  }

  /* R59: the strongest of several routes' answers: a determined grade before an undetermined one, a higher letter
     before a lower one, and between equal answers the order direct, archive.org, unpacked, then doorbell and upload
     (R63) in one place. The sort is
     stable, so between two equal `unpacked` answers the first receipt's stands. With one answer this is that answer,
     so R24, R25, R26 and R51 answer as before for a capture with no `unpacked` receipt. */
  /** @param {readonly CaptureGrade[]} answers at least one @returns {CaptureGrade} */
  #strongest(answers) {
    /** @param {CaptureGrade} a */
    const letter = (a) => { const i = a.grade === null ? -1 : BASIS_GRADES.indexOf(a.grade); return i === -1 ? Infinity : i; };
    /** @param {string} route */
    const rank = (route) => ROUTE_RANK.get(route) ?? Infinity;
    /** @param {CaptureGrade} x @param {CaptureGrade} y */
    const order = (x, y) => (Number(y.determined === true) - Number(x.determined === true))
      || (letter(x) - letter(y)) || (rank(x.route) - rank(y.route));
    /* the first of the strongest, as a stable sort's first */
    return answers.reduce((best, a) => (order(a, best) < 0 ? a : best));
  }

  /* R59 · N688 (K1844, K1852 (1), (3)): a file cut out of an archive earns exactly what its archive earns. The
     archive's digest and the entry's index are read from the receipt's retrieval locator (R15), which no caller
     writes. Every field of the archive's answer is passed through unchanged but `route`, `basis` and `why`, and
     `archive` names the archive whose route decided it, the entry indexes from it down to this file (outermost
     first), and that archive's own route and basis. An archive that is itself unpacked is read the same way, through
     at most `ARCHIVE_DEPTH_MAX` archives (`ooxml` R30); past that, or with a locator not of that form, the answer is
     undetermined and says why. */
  /** @param {unknown} locator @param {number} depth @param {Map<string, Facts>} facts @returns {CaptureGrade} */
  #unpacked(locator, depth, facts) {
    /** @param {string} why @returns {CaptureGrade} */
    const unresolved = (why) => ({ grade: null, route: "unpacked", determined: false, basis: UNPACKED_UNRESOLVED, why });
    const m = UNPACKED_LOCATOR.exec(typeof locator === "string" ? locator : "");
    const index = m ? Number(m[2]) : NaN;
    if (!m || !Number.isSafeInteger(index))
      return unresolved(`these bytes were recorded as cut out of an archive, but the receipt names the archive as `
        + `${JSON.stringify(String(locator ?? "")).slice(0, 100)}, not as zip:<the archive's 64-hex digest>!<the `
        + "entry's number>, so the archive they came from cannot be read and what they earn on the capture axis is "
        + "UNDETERMINED");
    if (depth + 1 > ARCHIVE_DEPTH_MAX)
      return unresolved(word("provenance.bytes_cut_archives", { archive_depth_max: String(ARCHIVE_DEPTH_MAX) }));
    const archiveSha = (m[1] ?? "").toLowerCase();
    const a = this.#grade(archiveSha, depth + 1, facts);
    if (a.basis === UNPACKED_UNRESOLVED) return unresolved(a.why);
    const { route, basis, why, archive: inner, ...rest } = a;
    /** @type {ArchiveRoute} */
    const archive = route === "unpacked" && inner
      ? { sha256: inner.sha256, through: [...inner.through, index], route: inner.route, basis: inner.basis }
      : { sha256: archiveSha, through: [index], route, basis };
    return { ...rest, route: "unpacked", basis: UNPACKED_FROM_ARCHIVE, archive,
             why: word("provenance.why.bytes_entry_archive", { index: String(index), archive_sha: String(archiveSha.slice(0, 16)), why: String(why) }) };
  }

  /** R62 · N806 (K2333): whether this copy fetched the capture itself, the one definition of the source condition
   *  (lifted from `file-safety` R6). `fetched` when a receipt naming the capture (R60) has a `via` in `FETCHED_VIAS`
   *  (no `via` reads `direct`, R13), or when an `unpacked` receipt's locator names an archive for which this rule
   *  answers `fetched`, walking outward through at most `ARCHIVE_DEPTH_MAX` archives (one such receipt suffices,
   *  K1949). A knock, a capture with no receipt, and a file cut from an archive not itself fetched answer `false`. A
   *  walk that meets a digest twice, runs past the bound or reads a malformed locator ends that path not fetched. A
   *  read that fails answers `false` with no routes: fail closed. Writes nothing. */
  /** @param {unknown} captureSha @returns {Fetched} */
  fetchedByThisCopy(captureSha) {
    try {
      return this.#fetched(bareSha(captureSha), []);
    } catch {
      return { fetched: false, routes: [], archive: null };
    }
  }

  /* R62: one capture's answer; `walked` is the digests already read on this path, innermost first. */
  /** @param {string | null} s @param {readonly string[]} walked @returns {Fetched} */
  #fetched(s, walked) {
    if (typeof s !== "string" || !/^[0-9a-f]{64}$/.test(s)) return { fetched: false, routes: [], archive: null };
    const rows = this.#rows(`SELECT via, retrieval_locator FROM captured_locators WHERE capture_sha = ?
                              ORDER BY address_norm, via`, s);
    const routes = [...new Set(rows.map((r) => textOf(r.via || "direct")))].sort();
    if (rows.some((r) => FETCHED_VIAS.includes(textOf(r.via || "direct")))) return { fetched: true, routes, archive: null };
    const path = [...walked, s];
    /** @type {string | null} */
    let first = null;
    for (const r of rows) {
      if (r.via !== UNPACKED_VIA) continue;
      const m = UNPACKED_LOCATOR.exec(typeof r.retrieval_locator === "string" ? r.retrieval_locator : "");
      if (!m || !Number.isSafeInteger(Number(m[2]))) continue;
      const archive = (m[1] ?? "").toLowerCase();
      first ??= archive;
      if (path.includes(archive) || walked.length + 1 > ARCHIVE_DEPTH_MAX) continue;
      if (this.#fetched(archive, path).fetched) return { fetched: true, routes, archive };
    }
    return { fetched: false, routes, archive: first };
  }

  /* =====================================================================
   * R29, R30 · REC-225: A MEMBER'S DECLARED ORIGIN FOR A DOCUMENT. A host serves many offices, so a host is not an
   * origin: the system a document came from is a member's attributed statement, per document, dated and append-only.
   * ===================================================================== */

  /** @param {{bundleId?: unknown, system?: unknown, by?: unknown, viewer?: unknown}} [args] */
  declareOrigin({ bundleId = "", system = "", by = null, viewer = null } = {}) {
    const who = String(by ?? "").trim();
    /* DEC-49 REGION is-origin-act
       The door (C-103.2, C-103.3): a named member, and a document named. NO_SUCH_BUNDLE, below, is minted at many
       sites and carries no row (REC-64), so it stands outside both regions. */
    if (!who || isMachineIdentity(who))
      return actRefusal("ORIGIN_NOT_A_MEMBER",
        who ? `'${who.slice(0, 60)}' is a machine credential. Which system a document came from is a `
              + "named member's attributed statement, never a machine's"
            : "declaring a document's origin is a named member's act, and this call carries nobody", {});
    if (!bundleId) return actRefusal("NO_BUNDLE", "pass bundleId=<id>", {});
    /* END DEC-49 REGION is-origin-act */
    const info = this.#record.bundleInfo(/** @type {string} */ (bundleId));
    if (!info || !this.#membership.inSight(bundleId, viewer))
      return { ok: false, reason: "NO_SUCH_BUNDLE", bundleId,
               detail: "no document of that name is in the record, or none this viewer may see; the two answer alike" };
    /* DEC-49 REGION is-origin-statement
       The statement (C-103.4, C-103.5): only a document came from a system, and the system is named briefly. */
    if (String(info.type).toLowerCase() !== "information")
      return actRefusal("ORIGIN_NOT_A_DOCUMENT",
        `this record is a ${String(info.type).slice(0, 40)}; only a document came from a system`, { bundleId });
    const sys = String(system ?? "").replace(/[\p{Cc}]+/gu, " ").replace(/\s+/g, " ").trim();
    if (!sys || sys.length > 200)
      return actRefusal("ORIGIN_NO_SYSTEM", "name the system the document came from, in at most 200 characters", {});
    /* END DEC-49 REGION is-origin-statement */
    const at = secondOf(this.#now());
    const seq = (numberOf(this.#one(`SELECT COALESCE(MAX(seq), 0) AS m FROM origin_declarations WHERE bundle_id = ?`, bundleId)?.m) || 0) + 1;
    this.#sql.exec(`INSERT INTO origin_declarations (bundle_id, seq, system, by, at) VALUES (?, ?, ?, ?, ?)`,
                   bundleId, seq, sys, who, at);
    return { ok: true, bundleId, system: sys, by: who, at, seq };
  }

  /** R70 — every declaration of a document's origin, oldest first (`seq` order), the standing one (R30) the last: the
   *  declared systems a screen lists. Gated by sight and refused as R64's are; writes nothing. */
  /** @param {{bundleId?: unknown, viewer?: unknown}} [args] */
  originsOf({ bundleId = "", viewer = null } = {}) {
    const id = typeof bundleId === "string" ? bundleId.trim() : "";
    if (!id) return actRefusal("NO_BUNDLE", "pass bundleId=<id>", {});
    const info = this.#record.bundleInfo(id);
    if (!info || !this.#membership.inSight(id, viewer))
      return { ok: false, reason: "NO_SUCH_BUNDLE", bundleId: id,
               detail: "no document of that name is in the record, or none this viewer may see; the two answer alike" };
    if (String(info.type).toLowerCase() !== "information")
      return actRefusal("ORIGIN_NOT_A_DOCUMENT",
        `this record is a ${String(info.type).slice(0, 40)}; only a document came from a system`, { bundleId: id });
    return { ok: true, bundleId: id,
             origins: this.#rows(`SELECT seq, system, by, at FROM origin_declarations WHERE bundle_id = ? ORDER BY seq`, id)
               .map((r) => ({ seq: numberOf(r.seq), system: textOf(r.system), by: textOf(r.by), at: textOf(r.at) })) };
  }

  /** R30 — the standing declaration (the latest), or null. A reader of a document's origin asks this before any
   *  system derived from its host. */
  /** @param {unknown} bundleId @returns {Origin | null} */
  originOf(bundleId) {
    const r = this.#one(`SELECT system, by, at FROM origin_declarations WHERE bundle_id = ? ORDER BY seq DESC LIMIT 1`,
                        String(bundleId ?? ""));
    return r ? { system: textOf(r.system), by: textOf(r.by), at: textOf(r.at) } : null;
  }

  /* =====================================================================
   * R65, R66, R67 · K4169 (C62; UC-046): A MEMBER'S DECISION ON A CAPTURED DOCUMENT'S CONTENT AUTHORITY. Who issued a
   * document is a different fact from who served its bytes (AUTHORITY-AND-TRUST.md: authority is three-valued, and
   * undetermined is a task), and a person's to decide: a machine or an assistant may propose an issuer and never
   * decides one. Per document, dated, append-only, the latest standing, as the declared origin is (R29).
   * ===================================================================== */

  /** R65 — a member's decision: `determined` with the issuing party, or `undetermined_after_review` (the member looked and
   *  could not tell; no issuer is invented), each with the basis. Nothing is written by a refusal. */
  /** @param {{bundle?: unknown, capture?: unknown, outcome?: unknown, authority?: unknown, basis?: unknown, by?: unknown, viewer?: unknown}} [args] */
  declareAuthority({ bundle = "", capture = "", outcome = "", authority = null, basis = "", by = null, viewer = null } = {}) {
    const who = String(by ?? "").trim();
    /* DEC-49 REGION is-authority-act
       The door (C-103.8): a named member decides. */
    if (!who || isMachineIdentity(who))
      return actRefusal("AUTHORITY_NOT_A_MEMBER",
        who ? localize("provenance.index.who_is_a_machine_credential",
                       "'{who}' is a machine credential. Who issued a document is a named member's attributed decision, never a machine's: a machine may propose an issuer and a member decides", { who: String(who.slice(0, 60)) })
            : localize("provenance.index.deciding_who_issued_a_document",
                       "deciding who issued a document is a named member's act, and this call carries nobody"), {});
    /* END DEC-49 REGION is-authority-act */
    const bundleId = typeof bundle === "string" ? bundle.trim() : "";
    const info = bundleId ? this.#record.bundleInfo(bundleId) : null;
    if (!info || !this.#membership.inSight(bundleId, viewer))
      return { ok: false, reason: "NO_SUCH_BUNDLE", bundleId: bundleId || null,
               detail: "no document of that name is in the record, or none this viewer may see; the two answer alike" };
    const sha = bareSha(capture);
    /* DEC-49 REGION is-authority-document
       The document (C-103.9): a capture the register holds in this bundle. */
    if (!sha || !this.#one(`SELECT capture_sha FROM register WHERE capture_sha = ? AND bundle_id = ?`, sha, bundleId))
      return this.#notADocument(sha, bundleId);
    /* END DEC-49 REGION is-authority-document */
    /** @param {unknown} v */
    const oneLine = (v) => String(v ?? "").replace(/[\p{Cc}]+/gu, " ").replace(/\s+/g, " ").trim();
    const why = oneLine(basis), issuer = oneLine(authority);
    /* DEC-49 REGION is-authority-statement
       The statement (C-103.10–C-103.12): how the member knows, the issuer when there is one, and which of the two outcomes. */
    if (!why || why.length > 2000)
      return actRefusal("AUTHORITY_NO_BASIS", localize("provenance.index.say_how_you_know_or", "say how you know, or what you tried, in at most 2000 characters"), {});
    if (outcome === "determined" && (!issuer || issuer.length > 500))
      return actRefusal("AUTHORITY_NO_ISSUER", localize("provenance.index.name_the_party_that_issued", "name the party that issued the document, in at most 500 characters"), {});
    if (outcome !== "determined" && outcome !== "undetermined_after_review")
      return actRefusal("AUTHORITY_OUTCOME_UNKNOWN", "the outcome is 'determined' or 'undetermined_after_review'", {});
    /* END DEC-49 REGION is-authority-statement */
    const at = secondOf(this.#now());
    const seq = (numberOf(this.#one(`SELECT COALESCE(MAX(seq), 0) AS m FROM authority_decisions WHERE bundle_id = ? AND capture_sha = ?`,
                           bundleId, sha)?.m) || 0) + 1;
    const named = outcome === "determined" ? issuer : null;
    this.#sql.exec(`INSERT INTO authority_decisions (bundle_id, capture_sha, seq, outcome, authority, basis, by, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                   bundleId, sha, seq, outcome, named, why, who, at);
    return { ok: true, bundle: bundleId, capture: sha, outcome, authority: named, basis: why, by: who, at, seq };
  }

  /* C-103.9: the refusal of a capture that is no document of the bundle, as R65 and R80 raise it. */
  /** @param {string | null} sha @param {string} bundleId */
  #notADocument(sha, bundleId) {
    return actRefusal("AUTHORITY_NOT_A_DOCUMENT",
      localize("provenance.index.capture_is_not_a_document", "capture {capture} is not a document this record's register holds in {bundle}",
               { capture: String(sha ? `${sha.slice(0, 16)}…` : "(none)"), bundle: String(bundleId) }), { bundleId });
  }

  /** R80 (T51; K5148, WALK-FINAL-04B R146; amends R66) — the read a member uses for a document's authority: for each capture
   *  of the bundle the register holds (the wholes, `capturesOf`'s order), the standing value `authorityOf` answers (state,
   *  issuer, dated basis, `reviewed`, the history), so that a decision made by `declareAuthority` is stated wherever a
   *  document's authority is read and never the acquisition-time `undetermined` the bundle's own `data/provenance.json`
   *  keeps. With `capture` it answers that one, or `AUTHORITY_NOT_A_DOCUMENT` where the bundle does not hold it. Gated by
   *  sight and refused as R64's are (a bundle absent or unseen alike). Writes nothing. */
  /** @param {{bundleId?: unknown, capture?: unknown, viewer?: unknown}} [args] */
  authoritiesOf({ bundleId = "", capture = null, viewer = null } = {}) {
    const id = typeof bundleId === "string" ? bundleId.trim() : "";
    if (!id) return actRefusal("NO_BUNDLE", "pass bundleId=<id>", {});
    if (!this.#record.bundleInfo(id) || !this.#membership.inSight(id, viewer))
      return { ok: false, reason: "NO_SUCH_BUNDLE", bundleId: id,
               detail: "no document of that name is in the record, or none this viewer may see; the two answer alike" };
    const asked = capture === null || capture === undefined || capture === "" ? null : bareSha(capture);
    const rows = new Map(this.registeredFor(id).map((r) => [r.capture_sha, r]));
    if (capture !== null && capture !== undefined && capture !== "" && !(asked && rows.has(asked))) return this.#notADocument(asked, id);
    const shas = asked ? [asked] : this.capturesOf(id).map((c) => c.capture_sha);
    return { ok: true, bundleId: id,
             captures: shas.map((s) => ({ capture_sha: s, path: rows.get(s)?.path ?? null, authority: this.authorityOf(id, s) })) };
  }

  /** R66 — the document's standing content authority and its whole history, the register's acquisition-time value first
   *  and the decisions after it; null for a capture with neither. Writes nothing; never throws. */
  /** @param {unknown} bundle @param {unknown} capture @returns {Authority | null} */
  authorityOf(bundle, capture) {
    const bundleId = typeof bundle === "string" ? bundle.trim() : "";
    const sha = bareSha(capture);
    if (!bundleId || !sha) return null;
    /** @type {AuthorityEntry[]} */
    const history = [];
    const stated = this.#registerAuthority(bundleId, sha);
    if (stated) history.push(stated);
    for (const r of this.#rows(`SELECT seq, outcome, authority, basis, by, at FROM authority_decisions
                                 WHERE bundle_id = ? AND capture_sha = ? ORDER BY seq`, bundleId, sha))
      history.push({ source: "decision", outcome: textOf(r.outcome), authority_state: r.outcome === "determined" ? "determined" : "undetermined",
                     authority: textOrNull(r.authority), basis: textOf(r.basis), by: textOf(r.by), at: textOf(r.at), seq: numberOf(r.seq) });
    const last = history[history.length - 1];
    if (!last) return null;
    return { authority_state: last.authority_state, authority: last.authority, basis: last.basis, by: last.by, at: last.at,
             reviewed: last.source === "decision" && last.outcome === "undetermined_after_review", history };
  }

  /* R66: the authority the bundle's own register states for the capture at acquisition (`authority_state`, `authority`,
     `authority_basis`; a document from before the three-valued ruling carries an authority and no state, which reads
     `determined`), or null where the register states none. */
  /** @param {string} bundleId @param {string} sha @returns {AuthorityEntry | null} */
  #registerAuthority(bundleId, sha) {
    const f = this.#record.readFile(bundleId, "data/provenance.json");
    const reg = f && "text" in f && typeof f.text === "string" ? safeJson(f.text) : null;
    const docs = member(reg, "documents");
    const d = (Array.isArray(docs) ? docs : []).find((x) => { const capture = member(x, "capture"); return isObj(x) && isObj(capture) && bareSha(member(capture, "sha256")) === sha; });
    if (!d) return null;
    const authority = member(d, "authority"), authorityState = member(d, "authority_state");
    const basis = member(d, "authority_basis"), retrieved = member(d, "retrieved");
    const named = typeof authority === "string" && authority.trim() !== "";
    const state = authorityState === "determined" || authorityState === "undetermined" ? authorityState : named ? "determined" : null;
    if (!state) return null;
    return { source: "register", authority_state: state, authority: state === "determined" && named ? authority : null,
             basis: typeof basis === "string" ? basis : null, by: null,
             at: typeof retrieved === "string" ? retrieved : null };
  }

  /** PL-10 / D-220 — EVERY VERSION AT AN ADDRESS, IN DATE ORDER, WITH ITS
   *  BUNDLE, AND NOT ONE NEW BYTE OF SCHEMA TO ANSWER IT.
   *
   *  Bob ruled (2026-08-06) that versions of one document must be linked and
   *  indexed by the same url. **The index he described already existed.**
   *  `captured_locators` is keyed `(address_norm, capture_sha, via)` with
   *  `captured_locators_addr ON (address_norm, first_retrieved)`; `register`
   *  maps `capture_sha` to `bundle_id` on its primary key. So the link is not a
   *  thing to BUILD, it is a thing to ASK — one indexed seek and one join, and
   *  this method is the asking.
   *
   *  **THEREFORE NO EDGE BETWEEN VERSIONS IS ADDED, AND THAT IS THE ITEM.** An
   *  explicit `supersedes` relation would be a SECOND COPY of a fact the record
   *  already holds, and a second copy of a fact drifts from the first — D-164's
   *  solve-it-once, D-138's guard that guarded nothing. There is no new table,
   *  no new column, no new index and no new write: `recordReceipt` above
   *  is untouched and remains the only writer. (The legacy suite that pinned
   *  that absence structurally, `test/versionchain.test.mjs`, was deleted at
   *  T20, and no module test carries the pin: R41 and R15 state who writes the
   *  tables, `test/m/provenance/receipts.test.mjs` R15 that no read writes one.)
   *
   *  ONE VERSION IS ONE `capture_sha`, WHICH IS WHY THIS GROUPS. The primary key
   *  carries `via` (D-96): an archive sighting of the same bytes is a different
   *  FACT from a direct one, and the write path keeps both rows deliberately. It
   *  is not a different VERSION. Grouping on the sha is what stops a document
   *  seen twice through two routes from reading as two versions — the same
   *  false-coverage failure this op exists to remove, one axis over. The `via`
   *  values survive into the answer, so the distinction the key preserves is
   *  reported rather than flattened away.
   *
   *  ORDER IS `first_retrieved` — WHEN WE FIRST HELD THESE BYTES — then, for versions first held in the same second,
   *  the register's own row order (R17: the order the record registered them), and never `last_retrieved`, which moves every time the target holds still and would
   *  reorder a settled history as a side effect of re-checking it. `capture_sha`
   *  is the tiebreak, so the order is TOTAL and `offset` paging cannot repeat or
   *  skip a version. The record cannot say when the SOURCE published a version;
   *  it can say when we first saw it, and that difference is why the field is
   *  named in the answer rather than relabelled "published".
   *
   *  D-221's FIX LIVES HERE, and it is a consequence of the shape rather than a
   *  patch on top of it. The defect was that `heldMatch` found prior versions
   *  with `locator:"<url>"` — a FULL-TEXT query on a text-indexed field, which
   *  compiles to a text atom, which creates a rank arm, which orders by
   *  RELEVANCE; every capture at one address carries identical URL text, the
   *  bm25 scores tie, and the tiebreak decided. The predecessor named was
   *  therefore not the previous version at all. Here `at` is resolved by
   *  ADDRESS EQUALITY and the predecessor is the row immediately before it in
   *  date order. No text index is consulted, no relevance exists to be ordered
   *  by, and there is nothing to get wrong.
   *
   *  A CHAIN OF ONE IS A CHAIN. A single capture at an address answers with one
   *  version, `at_index` 0 and `predecessor: null` — that is the record saying
   *  "these are the first bytes we held", not a degenerate failure, and
   *  `test/m/provenance/convert-versionchain.test.mjs` pins it as its own arm.
   *
   *  GATED at `register.bundle_id` through `bundleGate`, the same predicate
   *  every other read in this file compiles, and `total` is counted through the
   *  SAME join and the SAME predicate as the rows — so a viewer cannot learn
   *  from a total that something was withheld. Nothing publishes how many rows
   *  the gate removed, because that count is the leak (REC-36). */
  /** @param {{addressNorm?: unknown, at?: unknown, limit?: unknown, offset?: unknown, viewer?: unknown}} [args] */
  versionChain({ addressNorm = null, at = null, limit = null, offset = 0, viewer = null } = {}) {
    /** @param {keyof typeof VERSION_CHAIN_CHECKS} key @param {string} detail */
    const refuse = (key, detail) => {
      const row = VERSION_CHAIN_CHECKS[key];
      return { ok: /** @type {false} */ (false), reason: key, check: row.check, translation: row.translation, detail };
    };
    const addr = addressNorm == null ? "" : String(addressNorm).trim();
    if (!addr)
      return refuse("VERSION_CHAIN_NO_ADDRESS",
        "op=versionchain answers for ONE document address: pass address=<url>. The plane normalises it "
        + "with the same normaliser the capture wrote it with, so the address you captured is the "
        + "address that answers.");
    const anchor = at == null ? "" : String(at).trim().toLowerCase();
    if (anchor && !/^[0-9a-f]{64}$/.test(anchor))
      return refuse("VERSION_CHAIN_BAD_ANCHOR",
        `at=${JSON.stringify(String(at).slice(0, 80))} is not a sha256. A version is anchored by the `
        + "capture identity of its bytes, which is 64 hex characters.");

    const cap = Math.max(1, Math.min(VERSION_CHAIN_LIMIT_MAX,
      Math.floor(Number(limit) || VERSION_CHAIN_LIMIT_DEFAULT)));
    const from = Math.max(0, Math.floor(Number(offset) || 0));
    const seen = bundleGate("r.bundle_id", viewer);

    /* THE JOIN, WRITTEN ONCE. Every answer below — the page, the total, the
       anchor, the predecessor — reads this same CTE, so they cannot disagree
       about what a version is or about which ones this viewer may see. It is
       the legacy store's `#conditionBundlesForHost` join, generalised off a host prefix onto the
       address the index is actually keyed on. */
    const CHAIN = `WITH chain AS (
        SELECT cl.capture_sha                   AS capture_sha,
               MIN(cl.first_retrieved)          AS first_retrieved,
               MAX(cl.last_retrieved)           AS last_retrieved,
               SUM(cl.observations)             AS observations,
               COUNT(*)                         AS sightings,
               MIN(cl.address)                  AS address,
               group_concat(DISTINCT cl.via)    AS via,
               r.bundle_id                      AS bundle_id,
               r.path                           AS path,
               r.encoding                       AS encoding,
               r.bytes                          AS bytes,
               r.registered                     AS registered,
               r.rowid                          AS reg_seq
          FROM captured_locators cl
          JOIN register r ON r.capture_sha = cl.capture_sha
         WHERE cl.address_norm = ?
           AND (${seen.sql})
         GROUP BY cl.capture_sha)`;
    const args = [addr, ...seen.args];

    const total = numberOf(this.#one(`${CHAIN} SELECT COUNT(*) AS n FROM chain`, ...args)?.n ?? 0);
    /** @param {Row} r @returns {Version} */
    const shapeRow = (r) => ({
      capture_sha: textOf(r.capture_sha), bundle_id: textOf(r.bundle_id),
      first_retrieved: textOf(r.first_retrieved), last_retrieved: textOf(r.last_retrieved),
      observations: numberOf(r.observations), sightings: numberOf(r.sightings),
      via: String(r.via || "").split(",").filter(Boolean).sort(),
      address: textOf(r.address), path: textOf(r.path), encoding: textOf(r.encoding),
      bytes: numberOf(r.bytes), registered: textOf(r.registered),
    });
    /** @param {Row | null} r @returns {Version | null} */
    const shape = (r) => r && shapeRow(r);
    const versions = this.#rows(
      `${CHAIN} SELECT * FROM chain ORDER BY first_retrieved, reg_seq, capture_sha LIMIT ? OFFSET ?`,
      ...args, cap, from).map(shapeRow);

    /* THE PREDECESSOR, when an anchor was given. Two seeks, both on the same
       CTE: the anchor's own position in the order, then the one row before it.
       `predecessor: null` at `at_index` 0 is the OLDEST version saying so — an
       honest absence with the reason readable beside it, not a lookup that
       failed. */
    /** @type {Version | null} */
    let anchorRow = null;
    /** @type {Version | null} */
    let predecessor = null;
    /** @type {number | null} */
    let atIndex = null;
    if (anchor) {
      const anchorRaw = this.#one(`${CHAIN} SELECT * FROM chain WHERE capture_sha = ?`, ...args, anchor);
      anchorRow = shape(anchorRaw);
      if (!anchorRow || !anchorRaw)
        return refuse("VERSION_CHAIN_NO_SUCH_VERSION",
          `no version with capture ${anchor.slice(0, 12)}… is held at ${addr}. A capture the record does `
          + "not hold, one filed at a different address, and one inside a project you were not invited to "
          + "answer identically here, deliberately.");
      const before = `first_retrieved < ? OR (first_retrieved = ? AND (reg_seq < ? OR (reg_seq = ? AND capture_sha < ?)))`;
      const beforeArgs = [anchorRaw.first_retrieved, anchorRaw.first_retrieved, anchorRaw.reg_seq, anchorRaw.reg_seq,
                          anchorRaw.capture_sha];
      atIndex = numberOf(this.#one(`${CHAIN} SELECT COUNT(*) AS n FROM chain WHERE ${before}`,
        ...args, ...beforeArgs)?.n ?? 0);
      predecessor = shape(this.#one(
        `${CHAIN} SELECT * FROM chain WHERE ${before} ORDER BY first_retrieved DESC, reg_seq DESC, capture_sha DESC LIMIT 1`,
        ...args, ...beforeArgs)) || null;
    }

    return {
      ok: /** @type {true} */ (true),
      address_norm: addr,
      /* The count of DOCUMENTS is one, always, and saying so is the point of the
         op: sixty rows here are sixty versions of ONE document, and a consumer
         that read `count` as a document count would rebuild the exact false
         coverage D-220 names. It is stated in the answer rather than left to be
         inferred from a field name. */
      documents: total > 0 ? 1 : 0,
      versions, count: versions.length, total,
      limit: cap, offset: from,
      /* REC-57's discipline: the bound PUBLISHED is the one APPLIED, after
         clamping, never the number asked for; and `truncated` settles
         completeness so "this is all of it" cannot read like "the first N". */
      truncated: from + versions.length < total,
      /* Present only when asked for, and null-valued rather than absent when the
         anchor IS the oldest, so a consumer can tell "there is no earlier
         version" from "nobody asked". */
      at: anchorRow, at_index: atIndex, predecessor,
    };
  }

  /** R55 — this module's figure for `op=stats` and purge's proof (record-core R63), as the retired legacy store's
   *  `#counts` took it: `register`, keyed on `bundle_id` (`routeMarks` is `provenance-routes`' since N512). `hid`
   *  (`{sql, args}`, the bundles the caller may not see, or null for a whole count) drops the rows naming a hidden
   *  bundle; a row whose column is null names none and is counted (`NULL NOT IN (…)` is NULL, so the column is read
   *  through COALESCE). Writes nothing. */
  /** @param {Hid | null} [hid] @returns {{register: number}} */
  counts(hid = null) {
    const hidden = isObj(hid) && typeof hid.sql === "string";
    return { register: numberOf(this.#one(`SELECT count(*) AS c FROM register${hidden && hid ? ` WHERE COALESCE(bundle_id, '') NOT IN ${hid.sql}` : ""}`,
                                 ...(hidden && hid && Array.isArray(hid.args) ? hid.args : []))?.c) };
  }
  /** THE AUTHORED FLAG'S FENCE, run by `promote` before its first write.
   *
   *  THREE REFUSALS, and each is a way the register could let a member's word
   *  pass for a captured document or the other way round (§7):
   *   (1) a document claiming `authored` that this record did not author through
   *       the testimony path — including a register entry that would re-file an
   *       authored capture's bytes under a DIFFERENT bundle (C-53.8, THE LIAR);
   *   (2) an authored document whose origin or actor class is not `member`
   *       (C-53.7) — reachable only by a REVISION, since `testify` writes both;
   *   (3) an authored document that stops saying `authored: true`, or whose
   *       provenance document is gone from the revision (C-53.9).
   *  AND ONE MORE, ASKED OF EVERY CAPTURE (D-179, C-53.13): a register entry
   *  whose bytes another EXISTING bundle already holds — one capture, one home.
   *
   *  IMPORT AND REPLAY GO THROUGH THE TESTIMONY PATH (BOB #14, 2026-09-18, §7):
   *  there is no replay exemption here, so a migration carrying an authored
   *  bundle must re-author it through `testify`, never promote it verbatim.
   *
   *  "AUTHORED" IS READ FROM THE REGISTER, NEVER FROM THE DOCUMENT. The register
   *  row's flag is written only under `TESTIMONY_PATH`, so it is the one fact
   *  here a caller cannot have produced; the document's `authored` field is the
   *  CLAIM being judged against it. ONE read, whatever the package holds: the
   *  shas travel as one bound JSON array (D-36's ~100-variable ceiling). */
  /**
   * @param {string} bundleId
   * @param {readonly PackageFile[]} files
   * @param {readonly FoldedWhole[] | undefined} register
   * @param {TestimonyPayload | null} testimony
   * @param {{identity?: unknown, viewer?: unknown}} [viewing]
   */
  #testimonyFence(bundleId, files, register, testimony, viewing = {}) {
    const refusal = rowRefusal(TESTIMONY_CHECKS);
    const prov = listOf(files).find((f) => isObj(f) && f.path === "data/provenance.json");
    const provText = isObj(prov) ? prov.text : undefined;
    /* `safeJson`, the class's one remedy (the legacy `provenance-marker.test.mjs`'s swallowed-
       read ratchet, deleted at T20, admitted it by name), and the null is SURFACED rather than
       smoothed: an unreadable provenance document on an authored bundle is
       refused below as C-53.9 with a sentence that says it could not be read. */
    /** @type {readonly Json[]} */
    let docs = [];
    let unreadable = false;
    if (prov) {
      const j = typeof provText === "string" ? safeJson(provText) : null;
      if (j === null) unreadable = true;
      else { const listed = member(j, "documents"); docs = Array.isArray(listed) ? listed : []; }
    }
    /** @param {Json | undefined} d @returns {string | null} */
    const shaOf = (d) => { const capture = member(d, "capture"), sha = member(capture, "sha256");
      return d && typeof d === "object" && capture && typeof capture === "object" && typeof sha === "string" && sha ? sha : null; };
    const regs = (register ?? []).filter((c) => c && typeof c.sha256 === "string");
    /** @type {string[]} */
    const docShas = [];
    for (const d of docs) { const x = shaOf(d); if (x) docShas.push(x); }
    const asked = [...new Set([...docShas, ...regs.map((c) => c.sha256)])];
    /* BOUNDED, AND THE BOUND IS EXACT RATHER THAN A CAP THAT COULD HIDE A ROW.
       `capture_sha` is the key, so the IN half answers at most one row per sha
       the package names; the `bundle_id` half answers this bundle's AUTHORED rows,
       and a bundle holds at most one — `testify` writes exactly one register row
       for a bundle id it has just allocated, a re-registration under the same
       bundle keeps its sha, and a re-filing from another bundle is refused
       below. So `asked.length + 1` is the whole population, not a page of it. */
    const held = this.#rows(
      `SELECT capture_sha, bundle_id FROM register
        WHERE authored = 1 AND (bundle_id = ? OR capture_sha IN (SELECT value FROM json_each(?)))
        LIMIT ?`,
      bundleId, JSON.stringify(asked), asked.length + 1);
    const here = new Set(held.filter((r) => r.bundle_id === bundleId).map((r) => textOf(r.capture_sha)));
    const elsewhere = new Set(held.filter((r) => r.bundle_id !== bundleId).map((r) => textOf(r.capture_sha)));
    /** @param {string} s */
    const own = (s) => !!(testimony && testimony.captureSha === s && !elsewhere.has(s));
    /* DEC-49 REGION is-testimony-fence */
    for (const c of regs)
      if (elsewhere.has(c.sha256))
        return refusal("TESTIMONY_AUTHORED_UNEARNED",
          `this promotion registers capture ${c.sha256.slice(0, 16)}… under ${bundleId}, and those bytes are `
          + `already registered as ANOTHER record's authored observation. Re-filing them here would move a `
          + `member's word under a document that is not theirs`, { bundleId, capture_sha: c.sha256 });
    for (let i = 0; i < docs.length; i++) {
      const d = docs[i];
      if (!d || typeof d !== "object") continue;
      const s = shaOf(d);
      const dAuthored = member(d, "authored");
      const claims = dAuthored !== undefined && dAuthored !== null && dAuthored !== false;
      const authored = s != null && (here.has(s) || own(s));
      if (claims && !authored)
        return refusal("TESTIMONY_AUTHORED_UNEARNED",
          `data/provenance.json documents[${i}] claims authored: ${JSON.stringify(dAuthored).slice(0, 40)}, and `
          + `${s ? `capture ${s.slice(0, 16)}… was not authored through op=testify` : `names no capture at all`}. `
          + `Only the testimony act marks a document as a member's own observation`, { bundleId, index: i });
      if (!authored || s === null) continue;
      if (dAuthored !== true)
        return refusal("TESTIMONY_AUTHORED_DROPPED",
          `data/provenance.json documents[${i}] is the member's authored observation ${s.slice(0, 16)}… and this `
          + `revision sets authored to ${JSON.stringify(dAuthored ?? null).slice(0, 40)}`, { bundleId, index: i });
      const dOrigin = member(d, "origin");
      const origin = dOrigin && typeof dOrigin === "object" ? member(dOrigin, "kind") : undefined;
      const actor = member(member(d, "capture"), "actor_class");
      if (origin !== "member" || actor !== "member")
        return refusal("TESTIMONY_ORIGIN_NOT_MEMBER",
          `data/provenance.json documents[${i}] is the member's authored observation ${s.slice(0, 16)}… and `
          + `claims origin '${String(origin).slice(0, 40)}', actor class '${String(actor).slice(0, 40)}' — both `
          + `must be 'member'`, { bundleId, index: i, origin: origin ?? null, actor_class: actor ?? null });
    }
    const stated = new Set(docs.filter((d) => d && typeof d === "object" && member(d, "authored") === true)
      .map(shaOf).filter((x) => !!x));
    for (const s of here)
      if (!stated.has(s))
        return refusal("TESTIMONY_AUTHORED_DROPPED",
          unreadable
            ? `${bundleId} holds the member's authored observation ${s.slice(0, 16)}…, and this revision's `
              + `data/provenance.json cannot be read, so it cannot be shown to still say so`
            : `${bundleId} holds the member's authored observation ${s.slice(0, 16)}…, and this revision's `
              + `data/provenance.json no longer carries it as authored`, { bundleId, capture_sha: s });
    /* END DEC-49 REGION is-testimony-fence */
    /* D-179 — ONE CAPTURE, ONE HOME, THE ORIGINAL's (BOB #26, 2026-09-22; Intake Doctrine §8). The
       register write below UPSERTs `bundle_id` on the `capture_sha` key, so without this a capture
       already registered under ANOTHER bundle would be moved to this one and the first bundle's row
       would read as never having held it. C-53.8 above refused that only for an authored capture;
       this asks it of every register entry, after C-53.8 so an authored capture keeps its own words.
       The holder must STILL EXIST (`bundles` joined): a purged home's register rows are deleted with
       it, and a row orphaned any other way is not a home. The SAME bundle is never asked, so a
       revision re-registering its own bytes is unchanged. ONE bounded read, the shas as one bound
       JSON array (D-36); `capture_sha` is the key, so `shas.length` rows is the whole population.
       THE HOLDER IS NAMED ONLY TO A CALLER WHO MAY SEE IT (D-15), asked of the VISIBILITY stamp the
       control plane sets beside `actorIdentity` (membership's `inSight`, fail-closed on a stamped identity with
       no viewer). An unstamped write is not a caller (the store's own writes, fixtures driven at the
       store) and is told the holder, on the legacy store's `#rosterInSight` precedent. */
    /* R74, R76: `register` is the list folded to its wholes (R75): the digest of a part is no key, so only a whole has a
       home to be held by another bundle, and a part two documents share is no conflict. */
    const shas = [...new Set(regs.map((c) => c.sha256))];
    const homes = shas.length ? this.#rows(
      `SELECT r.capture_sha, r.bundle_id FROM register r JOIN bundles b ON b.bundle_id = r.bundle_id
        WHERE r.bundle_id <> ? AND r.capture_sha IN (SELECT value FROM json_each(?)) LIMIT ?`,
      bundleId, JSON.stringify(shas), shas.length) : [];
    /* DEC-49 REGION is-register-home */
    const h = homes[0];
    if (h) {
      const caller = viewing.identity != null || viewing.viewer != null;
      const holder = textOf(h.bundle_id), capture = textOf(h.capture_sha);
      const named = !caller || this.#membership.inSight(h.bundle_id, viewing.viewer ?? null);
      return refusal("CAPTURE_HELD_BY_ANOTHER_BUNDLE",
        `this promotion registers capture ${capture.slice(0, 16)}… under ${bundleId}, and those bytes are `
        + `already registered under ${named ? holder : "another record"}. One capture has one home, the `
        + `original's; registering it here would move that record's register row`,
        { bundleId, capture_sha: capture, kind: "whole", holder: named ? holder : null });
    }
    /* END DEC-49 REGION is-register-home */
    return null;
  }

  /** op=testify — A MEMBER RECORDS A FIRSTHAND OBSERVATION. */
  /** @param {{words?: unknown, observedAt?: unknown, title?: unknown, author?: unknown, claimedAuthor?: unknown}} [args]
   *  @returns {TestifyAnswer} */
  testify({ words = null, observedAt = null, title = null, author = null, claimedAuthor = null } = {}) {
    const refusal = rowRefusal(TESTIMONY_CHECKS);
    const who = typeof author === "string" ? author.trim() : "";
    /* DEC-49 REGION is-testify-act
       WHO FIRST, `transcribe`'s order: a machine is refused for BEING a machine.
       The control plane stamps `author` from the credential and overwrites any
       query-string value a caller sent, so a machine arrives honestly named
       `class:<cls>`. A caller who put an author in the BODY is refused by name
       rather than silently overridden — overriding would make the request look
       accepted as sent, and it was not. */
    if (!who || isMachineIdentity(who))
      return refusal("TESTIMONY_NOT_A_MEMBER",
        who ? `'${who.slice(0, 60)}' is a machine credential. A firsthand observation is a person's `
              + `word about what they saw, and it stands on that person's trust`
            : `this call carries nobody. The plane stamps the author from the credential that asked, `
              + `so an empty one means the act arrived by a route that does not attribute it`, {});
    if (claimedAuthor !== null && claimedAuthor !== undefined)
      return refusal("TESTIMONY_AUTHOR_SUPPLIED",
        `the request names an author (${JSON.stringify(claimedAuthor).slice(0, 60)}). The author of an `
        + `observation is the signed-in member, stamped by the plane, and is never taken from the request`, {});
    /* END DEC-49 REGION is-testify-act */
    const text = typeof words === "string" ? words : "";
    const bytes = new TextEncoder().encode(text);
    const recorded = secondOf(this.#now());
    const obs = typeof observedAt === "string" ? observedAt.trim() : "";
    const obsMs = observedMs(obs);
    /* DEC-49 REGION is-testify-words */
    if (!text.trim())
      return refusal("TESTIMONY_NO_WORDS",
        `the observation is empty. Nothing is prefilled: the words are what the member saw, in theirs`, {});
    if (bytes.length > TESTIMONY_MAX_BYTES)
      return refusal("TESTIMONY_WORDS_TOO_LONG",
        `${bytes.length} B written, over the ${TESTIMONY_MAX_BYTES} B one passage is stored to `
        + `(CAPTURE_TEXT_UNIT_CAP). Refused rather than cut: words silently truncated would be words the `
        + `member did not write, standing in their name`,
        { bytes: bytes.length, limit: TESTIMONY_MAX_BYTES });
    if (obsMs == null || obsMs > Date.parse(recorded))
      return refusal("TESTIMONY_OBSERVED_AT_INVALID",
        obsMs == null
          ? `observedAt ${obs ? `'${obs.slice(0, 40)}' is not a real calendar date (YYYY-MM-DD) or UTC instant `
              + `(YYYY-MM-DDTHH:MM[:SS]Z)` : `was not given`}. It is the member's own statement of when they `
              + `saw it, and the record does not supply one`
          : `observedAt '${obs}' is later than this record's own clock (${recorded})`,
        { observed_at: obs || null });
    /* END DEC-49 REGION is-testify-words */
    /* D-436 and K72 (7): THE PRODUCING GROUP the bytes name is the instance's recorded one, read by `promote` as its
       registered fact (promotion R13, K69) and written into the document there; with none recorded the creation
       states none and `promote` refuses it (GROUP_UNDETERMINED). That refusal rolls back the transaction below with
       the id it allocated, so no id is spent on a document that is not written. */
    const heading = (typeof title === "string" ? title : "")
      .replace(/[\p{Cc}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 200)
      || word("provenance.firsthand_observation_observed", { obs: String(obs) });
    /* THE CANONICAL ID (`BUNDLE_ID_RE`) carries a slug after the allocated
       number. It is the fixed word `observation` rather than one derived from
       the title or the words, so an id — which travels further than a document
       does — says what KIND of thing it names and nothing of what it says. */
    /* The canonical bytes already registered: the transaction answers it as a success, so the id stays spent. */
    const hit = { spent: /** @type {{id: string, sha: string} | null} */ (null) };
    const out = this.#record.transact(() => {
      const minted = this.#record.allocId("INFO", recorded.slice(0, 4));
      const id = `${"id" in minted ? minted.id : undefined}-observation`;
      /* THE AUTHORED BYTES: A CANONICAL HEADER, THEN THE WORDS. Ruled by BOB #14,
         2026-09-18: two members' identical observations are TWO testimonies
         (MEMBER-KNOWLEDGE-DESIGN.md §3), and the register — keyed by the bytes —
         must not collide them; the answer is NOT an I5 key change but bytes that
         are unique per testimony. `testimonyBytes` is the one definition. */
      const fileText = testimonyBytes({ id, observedAt: obs, words: text });
      const fileBytes = new TextEncoder().encode(fileText);
      const sha = createSha256().update(fileBytes).hex();
      /* THE REGISTER IS KEYED BY THE BYTES, and with the header those bytes are
         unique to this testimony — so a hit here is somebody having registered,
         IN ADVANCE, the exact bytes the next observation would have (the id is
         sequential and therefore predictable). Recording over them would re-file
         their register row under this bundle. The transaction answers the hit as
         a success so the id stays SPENT and the next attempt gets new bytes; the
         refusal itself is made below, outside it (is-testify-bytes). */
      if (this.#one(`SELECT 1 AS x FROM register WHERE capture_sha=?`, sha)) { hit.spent = { id, sha }; return null; }
      const file = `snapshots/observation-${sha.slice(0, 16)}.txt`;
      const locator = word("provenance.member_firsthand_observation");
      /* MK-6 (§4.1): every file below names the author by this reference, never
         by `who`. `who` goes to the register row and the private rows beside it
         (the content row's minter, the log's actor), which no publication carries. */
      const observer = observerRef(id);
      const md = ["---",
        `id: ${id}`, "object_type: information", "schema: information@1",
        `title: ${JSON.stringify(heading)}`, "current_state: collected", "prior_state: null",
        `created: "${recorded}"`, `last_updated: "${recorded}"`,
        "produced_by:", "  mode: human", "  capability_tier: session",
        "references: []", "state_history: []",
        "annotations_open: 0",
        "reeval_pending:", "  flag: false", "  since: null", "  source: null",
        "visuals: []", "criticality: supporting", "source_status: unchanged",
        "source:", `  locator: ${JSON.stringify(locator)}`, "  authority: the observing member",
        `  retrieved: ${recorded}`,
        "monitoring:", "  enabled: false", "  frequency: none",
        "---", "", "## Summary", "",
        localize("provenance.index.a_members_firsthand_observation_their", "A member's firsthand observation. Their words are `{file}`, below its canonical header, exactly as written; nothing here paraphrases or summarises them.", { file: String(file) }), "",
        "## Provenance Notes", "",
        `Authored through op=testify. Observed ${obs}, in the member's own statement; recorded ${recorded}, `
        + `by this record's clock. The author is taken from the signed-in session, not from the request. It stands on `
        + `that member's trust, graded as testimony (MEMBER-KNOWLEDGE-DESIGN.md section 3).`, "",
        "## Session Log", "",
        `### Session ${recorded} | Authored | ${observer}`,
        "Trigger: testify",
        word("provenance.changes_created_member"), "",
        "## Review Notes", ""].join("\n");
      const doc = {
        file, locator, retrieved: recorded,
        /* THE THREE THE DESIGN NAMES, in the register entry. `authored` is honoured
           only because this method wrote it (the fence reads the register's flag,
           not this field); the author is the STAMP, recorded in the register and
           named here only by its opaque reference (MK-6, §4.1); the two dates are apart. */
        authored: true, author: observer, observed_at: obs, recorded_at: recorded,
        authority: word("provenance.observing_member"), authority_state: "determined",
        authority_basis: `the author of these bytes is the signed-in member taken from the session `
                       + `at op=testify, ${recorded}; the request could not name it`,
        provenance_chain: [{
          who: observer,
          asserts: `these are my own words, as written, about what I observed at ${obs}`,
          evidence: "authored through op=testify under a signed-in member session, hashed at receipt",
          bound: false,
        }],
        capture: {
          method: "authored by a member through op=testify; the bytes are a canonical header (bio-testimony/1: id, observed_at) and then the member's words as written, "
                + "hashed at receipt",
          /* NO `grade`, and the absence is the statement (§3, and C-18.1's authored
             arm): the capture axis measures reading a document in, and nothing was
             read in. */
          actor_class: "member", sha256: sha, encoding: "utf8", bytes: fileBytes.length,
          content_type: "text/plain; charset=utf-8",
        },
        origin: { kind: "member" },
        attestation_attempts: [],
      };
      /* R81: the one helper composes the bundle's files (its `content_hash`, `data/dataset.json` and the chain) so `release` does not
         refuse it `ENTRY_REQUIREMENTS`; the words' file is the snapshot. */
      const filed = releasableBundle({ md, doc, locator,
        snapshots: [{ path: file, text: fileText, bytes: fileBytes.length, sha256: sha }] });
      if (!filed.ok) {
        /** @type {TestifyFileRefusal} */
        const unfiled = { ok: false, reason: filed.reason, code: filed.code, detail: filed.detail };
        return unfiled;
      }
      /** @type {TestimonyPayload} */
      const payload = { captureSha: sha, author: who, observedAt: obs, recordedAt: recorded, words: text };
      /* The words' later work (the passage index, the content row over them and the extraction look) is not this
         module's: it is R52's testimony slot, which `extraction`, `content` and `observation-log` register on and the
         composition root runs inside this same transaction (control-plane's promotion step since T19, its R42, where
         the legacy store's step ran that work). The slot's `testimony: {content_id}` names the
         content row this answer reports; with none named, `content_id` is null. */
      const promoted = this.#promotion.promote({
          bundleId: id, base: null, snapKey: `${recorded.replace(/[-:]/g, "")}_${rand(4)}`,
          author: who,
          files: filed.files,
          meta: { object_type: "information", title: heading,
                  current_state: "collected", prior_state: null, created: recorded, last_updated: recorded,
                  criticality: "supporting" },
          register: [{ sha256: sha, path: file, encoding: "utf8", bytes: fileBytes.length }],
          [TESTIMONY_PATH]: payload,
        });
      if (!promoted.ok) return promoted;
      return { ok: /** @type {true} */ (true), id, sha, file, fileBytes, promoted };
    });
    /* DEC-49 REGION is-testify-bytes
       The canonical bytes are already registered: refused, naming no bundle (D-15). The id they carried is spent. */
    if (hit.spent || !out)
      return refusal("TESTIMONY_WORDS_REGISTERED",
        `the canonical bytes of ${hit.spent?.id} (${hit.spent?.sha.slice(0, 16)}…) are already registered in this record`, {});
    /* END DEC-49 REGION is-testify-bytes */
    if (!out.ok) return out;
    const { id, sha, file, fileBytes, promoted } = out;
    const said = isObj(promoted.testimony) ? promoted.testimony : null;
    return {
      ok: /** @type {const} */ (true), bundle_id: id, bundle_sha: promoted.bundleSha ?? null, capture_sha: sha, file,
      bytes: fileBytes.length, words_bytes: bytes.length, content_id: promoted.testimony ? said?.content_id ?? null : null,
      authored: true, origin: "member", actor_class: "member",
      author: who, observed_at: obs, recorded_at: recorded,
      axes: {
        capture: { grade: null, determined: false, undetermined_because: "CAPTURE_AXIS_AUTHORED",
                   why: localize("provenance.index.capture_axis_authored",
                     "the capture axis measures the act of reading a document in, and a member's own words were not read in from anywhere, so it earns no letter here") },
        connection: { grade: null, determined: false,
                      why: word("provenance.why.reader_ran_words") },
        /* MK-2 / IC-142: the letter is the registry's own constant, so this answer and a leg's refusal cannot
           name different letters. */
        testimony: { grade: TESTIMONY_GRADE, determined: true,
                     why: `an observation is graded as testimony, ${TESTIMONY_GRADE}, on the observing `
                        + "member's trust (MEMBER-KNOWLEDGE-DESIGN.md section 3). A leg citing it carries "
                        + `grade_axis: testimony, grade: ${TESTIMONY_GRADE}, grade_source: testimony, and `
                        + "nothing raises it — another member agreeing is a co-signature, not a second "
                        + "observation" },
      },
      says: word("provenance.says.recorded_firsthand_observation", { who: String(who), obs: String(obs), who_2: String(who) }),
    };
  }

}

/** @type {WeakMap<object, Provenance>} */
const instances = new WeakMap();
/** The provenance instance `provenanceOf` answers, as `ops.mjs` and the composition root hold it. @typedef {Provenance} ProvenanceService */

/** The one provenance instance for `host` (the Durable Object's `ctx`, with its `storage`); `deps` are read on the
 *  first call only. At creation it declares its tables to purge (record-core R21, R46), joins every promotion with
 *  its check and projection (promotion R39), registers the C-18 arms as an audit check (record-core R59) and its figure
 *  (R55; record-core R63). The route marks' audit finding and figure are `provenance-routes`' (its R6, R10; N512). */
/**
 * @param {ProvenanceHost} host the Durable Object's state
 * @param {ProvenanceDeps} [deps]
 * @returns {Provenance}
 */
export function provenanceOf(host, deps) {
  let p = instances.get(host);
  if (!p) {
    /** @type {ProvenanceDeps} */
    const d = deps || {};
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const promotion = d.promotion || promotionOf(host);
    p = new Provenance({ ...d, storage: d.storage || host.storage, record, membership, promotion });
    instances.set(host, p);
    record.declarePurge("provenance", ["register", "register_parts", "origin_declarations", "authority_decisions", { name: "captured_locators", keys: [] }]);
    p.joinPromotion();
    /* N92, record-core R59 (K130): the C-18 register arms (R42–R46) join the audit over the same image the catalogue
       reads, so the audit judges each bundle once, whole, and loses none of them. */
    const made = p;
    record.registerAuditCheck("provenance", ({ raw }) => registerChecks({ ...imageForChecks(raw), resolve: made.containerResolver() }));
    /* R55, record-core R63: this module's figure for `op=stats` and purge's proof. */
    record.registerCounts("provenance", ["register"], (hid) => made.counts(hid));
  }
  return p;
}
