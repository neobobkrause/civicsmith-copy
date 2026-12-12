/* doorbell — the public intake by which anyone, with no account, hands the group material (Intake Doctrine §2a), and the
 * member's inbox over it (layer 3). The knock, its two-bucket rate and its refusals (C-85), the inbox with its read,
 * reasoned resolve and pull into the record, the knocker secret and its pseudonym, and the two count-only tallies of the
 * knocks it turns away. A knock is not a capture and not a bundle: it writes no bundle, and no intake path writes live
 * state. Requirements: build/requirements/doorbell.md (R1–R25). Built by copy from `capture` (K624; N826, T42-6;
 * `build/extraction/capture-split.md`), its SQL unchanged; `capture`'s copy was deleted in T43 (K625, N849).
 *
 * SHAPE (K61, R25). `doorbellOf(ctx, deps)` answers the one instance for a Durable Object's storage. It reaches
 * `capture`'s instance for the same storage (`captureOf(ctx)`, or `deps.capture`), from which it reads `env` at each use
 * (capture R58 is the one adoption rule), and through which it records a pull's actor in the table capture R69 reads
 * (`recordCaptureActor`); record-core (`transact`, `afterCommit`, `declarePurge`, the evidence store, the `bundles` read
 * contract) and provenance (`recordReceipt`, the `register` read contract) are the ones capture holds for the storage
 * (`deps.record`, `deps.provenance` for a test's own); credentials' `securityCount` (R20); membership's `viewerPredicate`
 * and `listenerRefusal`; acquisition's `profileOf`, `profileView`, `firstHopWho` and `INSTALLATION_CHECKS` (R13). It calls
 * no later module: a later module registers the litigation-hold reader (`registerReader`, R3). At its creation it
 * creates its six tables and declares them to record-core's purge as exempt. */
import { DOORBELL_VIA } from "../provenance/index.mjs";
import { profileOf, profileView, firstHopWho, textTypeOf, INSTALLATION_CHECKS } from "../acquisition/index.mjs";
import { viewerPredicate, listenerRefusal } from "../membership/index.mjs";
import { credentialsOf } from "../credentials/index.mjs";
import { captureOf } from "../capture/index.mjs";
import { evidenceAbsent } from "../capture/ops.mjs";
import { KNOCK, isWeakKnockerSecret, knockerSecretWeak } from "./door.mjs";
import { DOORBELL_CHECKS, KNOCK_CHECKS } from "./checks.mjs";
import { DOORBELL_SCHEMA, DOORBELL_ADDITIVE_COLUMNS, DOORBELL_EXEMPT_TABLES } from "./schema.mjs";
import { word, localize } from "../setup-words/index.mjs";
export { DOORBELL_SCHEMA, DOORBELL_EXEMPT_TABLES } from "./schema.mjs";
/** @import { EvidenceStore, Row } from '../record-core/index.mjs' */
/** @import { CheckRow } from './checks.mjs' */
/** @import { SecretWeak } from './door.mjs' */

/* ---- the storage, and the providers' parts this module reaches (R25) ---- */
/**
 * A value this module binds to one of its statements, or reads back from a column.
 * @typedef {string | number | bigint | null | Uint8Array | ArrayBuffer} SqlValue
 */
/**
 * The storage's SQL handle (`ctx.storage.sql`), as record-core states it (the handle capture's `captureOf` takes): `exec` runs
 * one statement with its bindings and answers its rows, each column as stored, read by this module only where it decodes its
 * own tables.
 * - `exec`: SQLite judges each binding
 * @typedef {{
 *   readonly exec: (query: string, ...bindings: unknown[]) => Iterable<Row, void, undefined>
 * }} DoorbellSql
 */
/**
 * A Durable Object's storage, the part this module reads: its SQL, and its own transaction for a Doorbell built with no
 * record (R22).
 * - `storage`: a storage is not a Durable Object's state
 * @typedef {{
 *   readonly sql: DoorbellSql,
 *   readonly transactionSync: <T>(fn: () => T) => T,
 *   readonly storage?: undefined
 * }} DoorbellStorage
 */
/**
 * A Durable Object's state, whose storage this module reads (K61): the host capture's `captureOf` takes. The code still
 * reads a bare storage as the storage itself, which no caller hands (ARCH: "A user states the host its providers accept").
 * @typedef {{readonly storage: DoorbellStorage}} DoorbellContext
 */
/**
 * R25: the instance's evidence bucket (`CAPTURES`), as this module asks it to hold a knock's bytes under `bio/inbox/<digest>`
 * (R3, R11).
 * - `head`: answers the object's metadata, or null when it is not held
 * @typedef {{
 *   readonly head?: (key: string) => Promise<unknown>,
 *   readonly put: (key: string, bytes: Uint8Array, options: {sha256: ArrayBuffer}) => Promise<unknown>,
 *   readonly delete?: (key: string) => Promise<unknown>
 * }} InboxBucket
 */
/**
 * R25: the instance's evidence bucket (`CAPTURES`), as this module asks it to read a knock's bytes back (R13).
 * @typedef {{
 *   readonly get: (key: string) => Promise<{readonly arrayBuffer: () => Promise<ArrayBuffer>} | null>
 * }} InboxReader
 */
/**
 * R25: the storage's evidence binding as capture's instance holds it (capture R58): a binding of any members, or none.
 * This module asks of it only what it finds there (`InboxBucket` where its `put` is a function, `InboxReader` where its
 * `get` is).
 * @typedef {{readonly [member: string]: unknown} | null | undefined} EvidenceBinding
 */
/**
 * R25: the storage's `env`, read from capture's instance at each use (capture R58).
 * - `CAPTURES`: the evidence bucket, when bound
 * - `KNOCK_FINGERPRINT_KEY`: R12's bound key, used when a non-empty string
 * - `KNOCKER_SECRET_KEY`: R14's bound key, used when a non-empty string
 * - `INSTANCE_NAME`: R13's first hop names it
 * - `VERSION`: R13's first hop names it
 * @typedef {{
 *   readonly CAPTURES?: EvidenceBinding,
 *   readonly KNOCK_FINGERPRINT_KEY?: unknown,
 *   readonly KNOCKER_SECRET_KEY?: unknown,
 *   readonly INSTANCE_NAME?: unknown,
 *   readonly VERSION?: unknown
 * }} DoorbellEnv
 */
/**
 * A purge declaration's answer, as this module reads it: a refusal is `ok: false`, naming its reason and table.
 * @typedef {{readonly ok?: unknown, readonly reason?: unknown, readonly table?: unknown} | null | undefined} DeclarationAnswer
 */
/**
 * record-core's instance for the storage, the parts this module calls (R22, R25, R13); a test's stand-in may hold fewer.
 * - `transact`: R22: every write runs through it
 * - `declarePurge`: R25
 * - `evidenceStore`: R13: where a pull holds the bytes under their own digest
 * @typedef {{
 *   readonly transact?: <T>(fn: () => T) => T,
 *   readonly declarePurge?: (module: string, tables: string[], options: {exempt: string[]}) => DeclarationAnswer,
 *   readonly evidenceStore?: () => EvidenceStore | null
 * }} DoorbellRecord
 */
/**
 * What provenance's `recordReceipt` answers, as this module reads it (R13).
 * @typedef {{readonly recorded?: unknown, readonly observation?: unknown}} ReceiptAnswer
 */
/**
 * provenance's instance for the storage, the parts this module calls (R13).
 * - `recordReceipt`: writes one acquisition receipt
 * - `homeOf`: the bundle a digest is filed under (its R4)
 * @typedef {{
 *   readonly recordReceipt?: (receipt: {address: string, addressNorm: string, captureSha: string, retrieved: string,
 *     via: unknown, retrievalLocator: null}) => ReceiptAnswer | null | undefined,
 *   readonly homeOf?: (sha: string) => {readonly bundleId: string} | null | undefined
 * }} DoorbellProvenance
 */
/**
 * credentials' instance for the storage, the part this module calls (R20).
 * @typedef {{readonly securityCount?: (asked: {kind: string, country: string | null}) => unknown}} DoorbellCredentials
 */
/**
 * R28: the registrar's entry for the reading a pull owes.
 * @typedef {{kind: "reading", sha: string, carrier: string}} JobEntry
 */
/**
 * R28: a registrar, capture's instance's or the call's: its answer `{ok: true}` admits the row.
 * @typedef {(entry: JobEntry) => ReturnedByRegistrar} Registrar
 */
/**
 * capture's instance for the same storage, the parts this module reads (R25, R13, R28); a test's stand-in may hold fewer.
 * - `env`: the storage's `env` (capture R58)
 * - `core`: record-core's instance capture holds for the storage
 * - `provenance`: provenance's instance capture holds for the storage
 * - `recordCaptureActor`: R13's actor (capture R69)
 * - `registerJob`: R28
 * - `armJobs`: R28: arms the alarm after the commit
 * @typedef {{
 *   readonly env?: DoorbellEnv,
 *   readonly core?: DoorbellRecord | null,
 *   readonly provenance?: DoorbellProvenance | null,
 *   readonly recordCaptureActor?: (actor: {captureSha: string, actor: string, at: string}) => unknown,
 *   readonly registerJob?: Registrar | null | undefined,
 *   readonly armJobs?: (() => unknown) | null | undefined
 * }} DoorbellCapture
 */
/**
 * What `doorbellOf` takes besides the context, read on the first call for a storage only: a test's own parts.
 * - `capture`: none: `captureOf(ctx)`
 * - `record`: none: capture's
 * - `provenance`: none: capture's
 * - `credentials`: none: `credentialsOf` for the storage, when first needed
 * - `env`: ignored: the `env` is capture's (R25)
 * @typedef {{
 *   readonly capture?: DoorbellCapture,
 *   readonly record?: DoorbellRecord | null,
 *   readonly provenance?: DoorbellProvenance | null,
 *   readonly credentials?: DoorbellCredentials | null,
 *   readonly env?: unknown
 * }} DoorbellDeps
 */
/**
 * What the constructor takes besides the storage.
 * @typedef {{
 *   readonly capture?: DoorbellCapture,
 *   readonly record?: DoorbellRecord | null,
 *   readonly provenance?: DoorbellProvenance | null,
 *   readonly credentials?: DoorbellCredentials | null
 * }} DoorbellParts
 */

/* ---- this module's own tables, as read back ---- */
/**
 * A row of `inbox` (R3, R13, R14, R27), as `SELECT *` reads it.
 * @typedef {Object} InboxRow
 * @property {string} knock_id
 * @property {string} sha256
 * @property {number} bytes
 * @property {string | null} content
 * @property {number} in_r2
 * @property {string | null} note
 * @property {string | null} contact
 * @property {string} received
 * @property {string} status
 * @property {string | null} resolved
 * @property {string | null} resolved_by
 * @property {string | null} resolve_reason
 * @property {string | null} knocker_digest
 * @property {string | null} pseudonym
 * @property {string | null} capture_sha
 * @property {string | null} pulled_by
 * @property {string | null} pulled_at
 * @property {string | null} pulled_document
 * @property {string | null} content_b64
 * @property {string | null} file_name
 * @property {string | null} media_type
 * @storedrows inbox
 */
/**
 * R3: one knock as `inboxGet` answers it: its row without the document and the inline bytes.
 * @typedef {Object} InboxItem
 * @property {string} knock_id
 * @property {string} sha256
 * @property {number} bytes
 * @property {string | null} content
 * @property {number} in_r2
 * @property {string | null} note
 * @property {string | null} contact
 * @property {string} received
 * @property {string} status
 * @property {string | null} resolved
 * @property {string | null} resolved_by
 * @property {string | null} resolve_reason
 * @property {string | null} knocker_digest
 * @property {string | null} pseudonym
 * @property {string | null} capture_sha
 * @property {string | null} pulled_by
 * @property {string | null} pulled_at
 * @property {string | null} file_name
 * @property {string | null} media_type
 * @storedrows inbox
 */
/**
 * R3: one knock as `inboxList` lists it, with the project of the document a pulled knock was brought into, or null.
 * @typedef {Object} ListedKnock
 * @property {string} knock_id
 * @property {string} sha256
 * @property {number} bytes
 * @property {number} in_r2
 * @property {string | null} note
 * @property {string | null} contact
 * @property {string} received
 * @property {string} status
 * @property {string | null} resolved
 * @property {string | null} resolved_by
 * @property {string | null} resolve_reason
 * @property {string | null} knocker_digest
 * @property {string | null} pseudonym
 * @property {string | null} capture_sha
 * @property {string | null} pulled_by
 * @property {string | null} pulled_at
 * @property {string | null} file_name
 * @property {string | null} media_type
 * @property {string | null} project
 */
/** R3: a listed row as the list's statement reads it, with its two ordering keys. @typedef {ListedKnock & {k0: string, k1: string}} ListedRow @storedrows inbox */
/**
 * R15: one knock under a pseudonym.
 * @typedef {Object} PseudonymKnock
 * @property {string} knock_id
 * @property {string} sha256
 * @property {number} bytes
 * @property {string | null} note
 * @property {string} received
 * @property {string} status
 * @property {string | null} capture_sha
 * @property {string | null} file_name
 * @property {string | null} media_type
 * @storedrows inbox
 */
/**
 * R18: one knock pulled into a capture; never its contact (R16).
 * @typedef {Object} PulledKnock
 * @property {string} knock_id
 * @property {string} sha256
 * @property {number} bytes
 * @property {string} received
 * @property {string | null} pseudonym
 * @property {string | null} knocker_digest
 * @storedrows inbox
 */
/** R12: the key row of `knock_key`. @typedef {{key_hex: string}} KeyRow @storedrows knock_key */
/** R14: the key row of `knocker_key`. @typedef {{key_hex: string}} KnockerKeyRow @storedrows knocker_key */
/** R2: a bucket's count in `knock_rate`. @typedef {{count: number}} RateRow @storedrows knock_rate */
/** R19: a day of `doorbell_tally`. @typedef {{day: string, refused: number, limit_reached: number}} TallyRow @storedrows doorbell_tally */
/** R19: `doorbell_limit_last`'s one row. @typedef {{day: string}} LimitLastRow @storedrows doorbell_limit_last */
/** A column as `PRAGMA table_info` reads it. @typedef {{name: string}} ColumnRow */
/** @import { ListenerRefused } from '../member-roster/index.mjs' */

/* ---- this module's answers ---- */
/** R3, R13 (C-118.2). @typedef {{ok: false, reason: "NO_SUCH_KNOCK", code: "NO_SUCH_KNOCK", check: string, translation: string, knockId: string | null}} NoSuchKnock */
/** R3 (DEC-108 (2)): the required-argument refusal. @typedef {{ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op: string, argument: string, shape: string, status: 400, error: string, detail: string}} BadArgument */
/** N90: a cursor this module did not write. @typedef {{ok: false, reason: "BAD_CURSOR", detail: string}} BadCursor */
/** R4, R5 (C-85.1, C-85.2). @typedef {{ok: false, reason: "RATE_IP" | "RATE_GLOBAL", code: "RATE_IP" | "RATE_GLOBAL", check: string, translation: string}} RateRefusal */
/** R17: a rate refusal with the published bound. @typedef {RateRefusal & {stated: string}} StatedRateRefusal */
/** R10: content that did not decode. @typedef {{ok: false, reason: "BAD_CONTENT", detail: string}} BadContent */
/** R11: bytes that could not be stored. @typedef {{ok: false, reason: "KNOCK_NOT_STORED", status: 502, detail: string}} NotStored */
/** R11, R14: an accepted knock; `secret` only when the doorbell made it. @typedef {{ok: true, knockId: string, sha256: string, bytes: number, pseudonym: string | null, secret?: string}} KnockAccepted */
/** R2, R3, R10, R11, R14: `knock`'s answer. @typedef {KnockAccepted | BadContent | SecretWeak | RateRefusal | NotStored} KnockAnswer */
/** R14: a secret's digest and pseudonym, or both null with the reason. @typedef {{knocker_digest: string | null, pseudonym: string | null, basis?: string}} KnockerDigest */
/** R3: whether a discarded knock may be cleared, and why. @typedef {{may: boolean, basis: string}} MayClear */
/** R3: the reader's registration; an unknown slot's refusal names no module. @typedef {{ok: false, reason: "UNKNOWN_READER", slot: unknown, module?: undefined} | ListenerRefused | {ok: true, slot: string, module: unknown}} ReaderRegistration */
/** R19: one kept day. @typedef {{day: string, refused: number, limit_reached: number}} TallyDay */
/** R19: the tally, or the member-session refusal. @typedef {{ok: false, reason: "MEMBER_SESSION_REQUIRED", status: 403, detail: string} | {ok: true, days: TallyDay[], last_limit_reached: string | null}} TallyAnswer */
/** R3: the inbox, one page. @typedef {{inbox: ListedKnock[], sort: string, dir: string, limit: number, truncated: boolean, next: string | null}} InboxPage */
/** R3: a resolve's refusal for a status it does not know. @typedef {{ok: false, reason: "BAD_STATUS"}} BadStatus */
/** R3 (C-118.7). @typedef {{ok: false, reason: "RESOLVE_NO_REASON", code: "RESOLVE_NO_REASON", check: string, translation: string, knockId: string, status: 400, maxChars: number}} ResolveNoReason */
/** R3: a resolve to `discarded` or `new`. @typedef {{ok: true, knockId: string, status: string, resolve_reason: string}} Resolved */
/** R15: the knocks under a pseudonym, or its refusal. @typedef {{ok: false, reason: "NO_PSEUDONYM", detail: string} | BadCursor | {ok: true, pseudonym: string, continuity: string, knocks: PseudonymKnock[], count: number, limit: number, truncated: boolean, next: string | null}} KnocksOfAnswer */
/**
 * R13 (`acquisition` R16): the provenance document of a pulled knock. `profile` is acquisition's (`profileOf`), and the
 * first hop's `who` and `via` acquisition's and provenance's, each as its provider gives it.
 * @typedef {Object} PulledDocument
 * @property {string} file
 * @property {string} locator
 * @property {string} retrieved
 * @property {*} profile
 * @property {"undetermined"} authority_state
 * @property {string} authority_basis
 * @property {Array<{who: *, asserts: string, evidence: string, bound: false, via: *}>} provenance_chain
 * @property {{method: string, grade: null, grade_basis: "CAPTURE_RECEIVED_NOT_FETCHED", actor_class: "member", actor: string,
 *   sha256: string, encoding: "binary", bytes: number}} capture
 * @property {{kind: "knocker", named: false, pseudonym: string | null,
 *   receipt: {knock_id: string, sha256: string, bytes: number, received: string}}} source
 * @property {{text: string, words_of: "the knocker", evidence_of_truth: false}} knocker_note
 * @property {{kind: "doorbell", knock_id: string}} origin
 * @property {never[]} attestation_attempts
 * @property {undefined} [reading] none: a document this module builds carries no reading
 */
/** R13: no puller named. @typedef {{ok: false, reason: "NO_PULLER", status: 400, detail: string}} NoPuller */
/** R13 (C-118.4). @typedef {{ok: false, reason: "KNOCK_DISCARDED", code: "KNOCK_DISCARDED", check: string, translation: string, knockId: string, status: 409}} KnockDiscarded */
/** R13 (C-68.1): acquisition's row, as acquisition holds it. @typedef {{ok: false, reason: "EVIDENCE_STORAGE_NOT_CONFIGURED", code: "EVIDENCE_STORAGE_NOT_CONFIGURED", check: *, translation: *, status: 503, knockId: string, detail: string}} EvidenceNotConfigured */
/** R13: capture R63's absence, as capture's `evidenceAbsent` builds it. @typedef {{ok: boolean, reason: string, code: string, check: string, translation: *, sha256: *, store: *}} CaptureAbsence */
/** R13: a refusal of the pull's own, naming the knock. @typedef {{ok: false, reason: "PULL_NOT_STORED" | "RECEIPT_NOT_WRITTEN" | "PULL_WITHIN_FAILED", status: 502 | 500, knockId: string, detail: string}} PullFailed */
/** R28: the registrar refused. @typedef {{ok: false, reason: "JOB_NOT_REGISTERED", status: 502, knockId: string, job: {kind: "reading", reason: string}, detail: string}} JobNotRegistered */
/** R13: a refusal of the pull. @typedef {NoPuller | KnockDiscarded | EvidenceNotConfigured | CaptureAbsence | PullFailed | JobNotRegistered} PullRefusal */
/** R13: what `within` answered, when it refused: its own fields, and the knock. @typedef {{ok: false, knockId: unknown}} WithinRefusal */
/** R13: a knock already pulled. @typedef {{ok: true, existed: true, knockId: string, capture: {sha256: string, bytes: number}, pulled_by: string | null, pulled_at: string | null, document?: PulledDocument}} AlreadyPulled */
/** R13 (T50): a knock whose bytes the record already holds. @typedef {{ok: true, existed: true, knockId: string, capture: {sha256: string, bytes: number}, holder: string | null, pulled_by: string, pulled_at: string}} HeldPull */
/**
 * R13, R28: a knock brought in, without what `within` answered: its capture, its receipt, its document, and the reading not
 * registered for want of a registrar.
 * @typedef {Object} PulledCore
 * @property {true} ok
 * @property {false} existed
 * @property {string} knockId
 * @property {{sha256: string, bytes: number}} capture
 * @property {string} pulled_by
 * @property {string} pulled_at
 * @property {{address: string, via: *, retrieved: string, observation: unknown}} receipt
 * @property {PulledDocument} document
 * @property {{not_registered: Array<{kind: "reading", reason: "NO_REGISTRAR"}>}} [jobs]
 */
/**
 * R13, R28: a knock brought in, with what `within` answered when it was given one: `W`, what the caller's `within` hands
 * back, or null where it answered null or nothing (an `{ok: false, …}` answer is the pull's refusal instead).
 * @template [W=unknown]
 * @typedef {PulledCore & {within?: W | null}} Pulled
 */
/**
 * R13: the pull's answer; capture R63's absence is capture's (`evidenceAbsent`). `W` is what the caller's `within` hands back.
 * @template [W=unknown]
 * @typedef {NoSuchKnock | PullRefusal | WithinRefusal | AlreadyPulled | HeldPull | Pulled<W>} PullAnswer
 */
/**
 * R2: the two windows one knock is asked against, with how far into the current window it is, and the limits.
 * @typedef {{ipBucket: string, ipPrevBucket: string, globalBucket: string, globalPrevBucket: string, elapsedFrac: number,
 *   perIpLimit: number, globalLimit: number, win: number}} RateWindows
 */
/** R28: what a registrar answers. @typedef {{readonly ok?: unknown, readonly reason?: unknown} | null | undefined} ReturnedByRegistrar */
/**
 * R2, R3, R10, R11, R14, R27: what a knock is asked, each field as the door or a caller sends it.
 * - `contentB64`: the bytes as base64
 * - `content`: the bytes as text, when no `contentB64`
 * - `note`: kept to 2,000 characters
 * - `contact`: kept to 300 characters
 * - `sourceAddress`: the connecting address, reduced to a keyed fingerprint (R12)
 * - `windowMs`: the rate window, in milliseconds
 * - `now`: the instant, in milliseconds
 * - `generateSecret`: `true` makes a secret
 * - `country`: the control plane's stamp (R20)
 * @typedef {{
 *   readonly contentB64?: unknown,
 *   readonly content?: unknown,
 *   readonly note?: unknown,
 *   readonly contact?: unknown,
 *   readonly sourceAddress?: unknown,
 *   readonly windowMs?: unknown,
 *   readonly perIpLimit?: unknown,
 *   readonly globalLimit?: unknown,
 *   readonly now?: unknown,
 *   readonly knockerSecret?: unknown,
 *   readonly generateSecret?: unknown,
 *   readonly country?: unknown,
 *   readonly fileName?: unknown,
 *   readonly mediaType?: unknown
 * }} KnockAsked
 */
/**
 * R13, R28: what the pull is asked: the knock, its puller (the control plane's stamp), the instant, the act run inside the
 * pull (`within`, synchronous), the viewer, and the registrar and armer when capture's instance holds none.
 * @template [W=unknown]
 * @typedef {{
 *   readonly knockId?: unknown,
 *   readonly by?: unknown,
 *   readonly at?: unknown,
 *   readonly within?: WithinAct<W> | null,
 *   readonly viewer?: unknown,
 *   readonly registerJob?: Registrar | null,
 *   readonly armJobs?: (() => unknown) | null
 * }} PullAsked
 */

/* The helpers below are copied from `capture`, which keeps its own for its other code (the map's §2). */
/* A whole-second instant, the record's `…:00Z` spelling. */
/** @type {(when?: number) => string} */
const stampSecond = (when = Date.now()) => new Date(when).toISOString().replace(/\.\d+Z$/, "Z");
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const HEX64 = /^[0-9a-f]{64}$/;
const te = new TextEncoder();
/** @type {(b: ArrayBuffer | Uint8Array) => string} */
const hexOf = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
/** @type {(bytes: Uint8Array) => string} */
const b64Of = (bytes) => { let out = ""; for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(out); };

/* R14: Crockford's base32 (no I, L, O, U), for a secret a person copies and a pseudonym a person reads. */
const B32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
/** @type {(bytes: Uint8Array) => string} */
const base32Of = (bytes) => {
  let bits = 0, value = 0, out = "";
  for (const b of bytes) { value = (value << 8) | b; bits += 8; while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
};
/** R14: the pseudonym, a fixed readable derivation of the knocker digest: its first 80 bits in Crockford base32, in
 *  four groups of four. The same digest always reads the same, and it names no one. */
/** @type {(digestHex: unknown) => string} @throws {TypeError} when `digestHex` reads as no hex at all */
export const pseudonymOf = (digestHex) =>
  `knocker-${matchedOf(base32Of(Uint8Array.from(matchedOf(String(digestHex).slice(0, 20), /../g).map((h) => parseInt(h, 16)))), /.{4}/g).join("-")}`;

/* A global match's pieces; no match throws, as reading the pieces of none does. */
/** @param {string} text @param {RegExp} re @returns {string[]} @throws {TypeError} when nothing matches */
function matchedOf(text, re) {
  const found = text.match(re);
  if (!found) throw new TypeError("Cannot read properties of null (reading 'map')");
  return found;
}

/* N380: what a throw of `pullKnock`'s `within` is carried out of the transaction as. */
class WithinFault {}
/**
 * R13: the caller's act run inside the pull's transaction; what it hands back, `W`, is carried in the pull's answer.
 * @template [W=unknown]
 * @typedef {(document: PulledDocument) => W} WithinAct
 */
/** R3: the litigation-hold reader a later module registers. @typedef {() => unknown} HoldReader */
/** @param {unknown} v @returns {v is HoldReader} */
function isHoldReader(v) { return typeof v === "function"; }
/* R3, R11: whether the storage's evidence binding can hold a knock's bytes (its `put` a function). */
/** @param {EvidenceBinding} b @returns {b is InboxBucket} */
function holdsBytes(b) { return typeof b === "object" && b !== null && "put" in b && typeof b.put === "function"; }
/* R13: whether the storage's evidence binding can read a knock's bytes back (its `get` a function). */
/** @param {EvidenceBinding} b @returns {b is InboxReader} */
function readsBytes(b) { return typeof b === "object" && b !== null && "get" in b && typeof b.get === "function"; }
/* Whether a value is a promise-like (its `then` a function), which a synchronous answer must not be. */
/** @param {unknown} v @returns {boolean} */
function isThenable(v) {
  return (typeof v === "object" || typeof v === "function") && v !== null && "then" in v && typeof v.then === "function";
}
/* Calling what is not a function throws. */
/** @returns {never} @throws {TypeError} always */
function notCallable() { throw new TypeError("the value is not a function"); }
/* A value read as null throws when a member of it is read. */
/** @param {string} member @returns {never} @throws {TypeError} always */
function readOfNull(member) { throw new TypeError(`Cannot read properties of null (reading '${member}')`); }
/** R13 (N409, K609): the one sentence `PULL_WITHIN_FAILED` answers, whatever `within` threw or answered. */
/** @type {string} */
export const PULL_WITHIN_FAILED_DETAIL =
  "the act run with the pull did not complete, so the pull was rolled back and nothing was written";

/* N90: the one bound this module's reads publish (R3, R15). CHOSEN, not measured: a page a member reads in one answer,
   never a size the record grows to. Every read over-fetches one row so `truncated` is a fact, not a guess. */
/** @type {Readonly<{default: number, max: number}>} */
export const READ_LIMIT = Object.freeze({ default: 200, max: 1000 });
/** @type {(asked: unknown) => number} */
const limitOf = (asked) => {
  const n = Math.floor(Number(asked));
  return asked != null && asked !== "" && Number.isFinite(n) && n > 0 ? Math.min(READ_LIMIT.max, n) : READ_LIMIT.default;
};
/* A paged read's `next`: the ordering key of the last row listed, opaque to the caller (base64url of its JSON), read
   back by `keyOf`, which answers null for a cursor this module did not write (the read then refuses BAD_CURSOR). */
/** @type {(parts: string[]) => string} */
const cursorOf = (parts) => btoa(String.fromCharCode(...te.encode(JSON.stringify(parts))))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** @type {(cursor: unknown, n: number) => string[] | null} */
const keyOf = (cursor, n) => {
  try {
    const bytes = Uint8Array.from(atob(String(cursor).replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0));
    const k = /** @type {JsonValue} a cursor is JSON this module wrote, read back as JSON */ (JSON.parse(new TextDecoder().decode(bytes)));
    return Array.isArray(k) && k.length === n && k.every((x) => typeof x === "string") ? k : null;
  } catch { return null; }
};
/** A value as JSON writes it. @typedef {null | boolean | number | string | unknown[] | {[key: string]: unknown}} JsonValue */
/** @type {() => BadCursor} */
const badCursor = () => ({ ok: false, reason: "BAD_CURSOR", detail: "`after` is not a cursor this read answered as `next`" });

/* R3: the one reader a later module may register, once at start, whoever makes it: whether any litigation hold is in
   place (`actions` R52). */
/** @type {ReadonlyArray<string>} */
export const DOORBELL_READERS = Object.freeze(["litigation-hold"]);

/* R3: the longest reason a member may give, in characters. */
/** @type {number} */
export const REASON_MAX = 2000;
/* R3: a reason is a string with something other than white space in it, at most REASON_MAX characters. */
/** @type {(r: unknown) => boolean} */
const reasonGiven = (r) => typeof r === "string" && r.trim() !== "" && [...r].length <= REASON_MAX;

/* R27: the bounds, in characters, on the file name and media type a knock's sender states. */
/** @type {Readonly<{fileName: number, mediaType: number}>} */
export const STATED_MAX = Object.freeze({ fileName: 255, mediaType: 127 });
/* R27: what the sender stated, kept as text: control characters dropped, white space trimmed, cut at the bound; a value that is
   not a string, or is empty once cleaned, is absent (null). Never read as a type check: the file-safety scan decides. */
/** @type {(value: unknown, max: number) => string | null} */
const statedOf = (value, max) => {
  if (typeof value !== "string") return null;
  const clean = [...value.replace(/[\u0000-\u001f\u007f]/g, "").trim()].slice(0, max).join("");
  return clean || null;
};

/* R19 (BOB's privacy ruling): how many UTC days the tally keeps. */
/** @type {number} */
export const TALLY_DAYS = 30;

/* R3 (DEC-108 (2)): the orders `inboxList` sorts by, and the directions. */
/** @type {ReadonlyArray<string>} */
export const INBOX_SORTS = Object.freeze(["received", "status", "secret", "project"]);
/** @type {ReadonlyArray<string>} */
export const SORT_DIRS = Object.freeze(["asc", "desc"]);

/** @type {WeakMap<DoorbellStorage, Doorbell>} */
const instances = new WeakMap();

/** K61, R25: the one Doorbell for this object's storage; every caller for the same storage gets the same instance.
 *  `deps`: `capture` (`captureOf(ctx)` by default: its `env` is read at each use, R25), `record` and `provenance`
 *  (capture's own by default), `credentials` (`credentialsOf` for the storage by default), each read on the first call
 *  only; a test may pass its own. At its creation it creates its six tables and declares them to purge (`migrate`); a
 *  refused declaration throws, naming the table, before the caller gets an instance.
 *  @param {DoorbellContext} ctx @param {DoorbellDeps} [deps] @returns {Doorbell}
 *  @throws {Error} when record-core refuses the purge declaration (R25) */
export function doorbellOf(ctx, deps = {}) {
  /** @type {*} a bare storage is still read as the storage itself, which no caller hands: left unstated (ARCH: "A user states the
      host its providers accept") */
  const given = ctx;
  /** @type {DoorbellStorage} */
  const storage = given && given.storage ? given.storage : given;
  let d = instances.get(storage);
  if (d) return d;
  /* capture states its `env`'s bucket as R113's parted upload or an open object, not the `get` and `put` this module asks (R25) */
  /** @type {*} left unstated until capture states the bucket (ARCH: a conversion leaves unstated what a provider cannot yet take;
      waits on capture) */
  const made = deps.capture == null ? captureOf(ctx) : null;
  const capture = deps.capture ?? made;
  d = new Doorbell(storage, { capture, record: deps.record ?? capture.core ?? null,
                              provenance: deps.provenance ?? capture.provenance ?? null, credentials: deps.credentials ?? null });
  d.migrate();
  instances.set(storage, d);
  return d;
}

/**
 * The rows one statement reads back from `table`, as stored: its reader decodes them (R2). `table` names the table the
 * statement reads.
 * @carriestable
 * @param {string} table
 * @param {DoorbellSql} sql
 * @param {string} query
 * @param {...unknown} bindings
 * @returns {unknown[]}
 */
function storedRows(table, sql, query, ...bindings) { return [...sql.exec(query, ...bindings)]; }
/**
 * The first row one statement reads back from `table`, as stored, or null.
 * @carriestable
 * @param {string} table
 * @param {DoorbellSql} sql
 * @param {string} query
 * @param {...unknown} bindings
 * @returns {unknown}
 */
function storedRow(table, sql, query, ...bindings) { const r = [...sql.exec(query, ...bindings)]; return r.length ? r[0] : null; }

/* R19: the mark a rate refusal carries, unseen in its answer, saying whether the whole doorbell was full. */
const LIMIT_REACHED = Symbol(word("doorbell.symbol.whole_doorbell_limit"));

export class Doorbell {
  /** @type {DoorbellSql} */ #sql;
  /** @type {DoorbellStorage} */ #storage;
  /** @type {Map<string, {module: string, fn: unknown}>} */
  #readers = new Map(/** @type {Array<[string, {module: string, fn: unknown}]>} */ ([]));
  #declared = false;

  /** @param {DoorbellStorage} storage @param {DoorbellParts} [parts] */
  constructor(storage, { capture, record = null, provenance = null, credentials = null } = {}) {
    this.#storage = storage;
    this.#sql = storage.sql;
    /** @type {DoorbellCapture | undefined} */
    this.capture = capture;
    /** @type {DoorbellRecord | null} */
    this.core = record;
    /** @type {DoorbellProvenance | null} */
    this.provenance = provenance;
    /** @type {DoorbellCredentials | null} */
    this.credentials = credentials;
  }

  /** R25 (the map's doubt 5): the storage's `env` (the `CAPTURES` evidence bucket, `KNOCK_FINGERPRINT_KEY`,
   *  `KNOCKER_SECRET_KEY`, `INSTANCE_NAME`, `VERSION`), read at each use from capture's instance for the same storage,
   *  so capture R58's adoption rule is the only one that decides it. */
  /** @returns {DoorbellEnv} */
  get env() { return (this.capture && this.capture.env) || {}; }

  /* credentials' instance for this storage (R20's security tally, its R44), reached when first needed. */
  /** @returns {DoorbellCredentials} */
  #credentials() {
    /** @type {*} record-core's instance handed on to credentials, left unstated: credentials now states it as its
        `CredentialsRecord` (with `declareTable`), wider than the parts this module states it calls (`DoorbellRecord`); stating
        this module's record so would narrow what `doorbellOf` takes, which is ARCH's to decide first (ARCH: a converted user
        follows what its providers now state) */
    const record = this.core;
    if (!this.credentials) this.credentials = credentialsOf({ storage: this.#storage }, { record });
    return this.credentials;
  }


  /* R22 (N418, K650): every write this module makes runs through record-core's `transact` (its R32): one transaction, a
     savepoint inside a caller's, rolled back whole by a throw or an `ok: false` answer, and record-core's `afterCommit`
     (its R66) holds what is called inside it until the outermost commit. Only a Doorbell built with no record (a bare
     storage) falls back to the storage's own `transactionSync`. `fn` is synchronous. */
  /** @template T @param {() => T} fn @returns {T} */
  #tx(fn) {
    return this.core && typeof this.core.transact === "function" ? this.core.transact(fn) : this.#storage.transactionSync(fn);
  }
  /** @param {string} t @returns {unknown[]} */
  #cols(t) { return [...this.#sql.exec(`PRAGMA table_info(${t})`)].map((r) => r.name); }

  /* ---- creation (R25) ---- */

  /** R25: this module's tables, idempotent: the additive columns an older store's `inbox` lacks are added; every table
   *  and index is created if absent, by the DDL capture created them by, so a running store's rows are kept with no
   *  data move; the six are declared to record-core's purge as exempt. */
  /** @returns {void} @throws {Error} when record-core refuses the purge declaration */
  migrate() {
    for (const [table, column, decl] of DOORBELL_ADDITIVE_COLUMNS) {
      const have = this.#cols(table);
      if (have.length && !have.includes(column)) this.#sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`);
    }
    const bare = DOORBELL_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    for (const st of bare.split(";")) { const t = st.trim(); if (t) this.#sql.exec(t); }
    this.declareTables();
  }

  /** R25 (the map's doubt 4; T43, N864, K2680): the six tables declared to record-core's purge, every one exempt. Since
   *  `capture`'s delete (T43; N849) no other module declares them, so this module asks no other's declaration first and
   *  holds no refusal: any refusal throws, naming the table, before the caller gets an instance. A record with no
   *  declaration (a test's stand-in) is left alone. */
  /** @returns {boolean} @throws {Error} when record-core refuses the purge declaration */
  declareTables() {
    if (this.#declared || !this.core || typeof this.core.declarePurge !== "function") return false;
    const answer = this.core.declarePurge("doorbell", [], { exempt: [...DOORBELL_EXEMPT_TABLES] });
    if (answer && answer.ok === false)
      throw new Error(`doorbell: record-core refused its purge declaration: ${answer.reason} (${answer.table})`);
    this.#declared = true;
    return true;
  }

  /* ---- the litigation-hold reader (R3) ---- */

  /** R3: a later module (`actions`, its R55) registers, once at start, the litigation-hold reader, the one slot of
   *  `DOORBELL_READERS`: its own slot, apart from capture's copy (plan T42 rule 3 (2): registered only where `actions`
   *  registers it, the other copy answering fail-closed). The slot takes one registration whoever makes it; a second, or
   *  a malformed one, is membership's `listenerRefusal` (its R81); another slot's name is `UNKNOWN_READER`. */
  /** @param {unknown} slot @param {unknown} module @param {unknown} fn @returns {ReaderRegistration} */
  registerReader(slot, module, fn) {
    if (typeof slot !== "string" || !DOORBELL_READERS.includes(slot)) return { ok: false, reason: "UNKNOWN_READER", slot };
    const refused = listenerRefusal(this.#readers.get(slot) || null, module, fn, { slot });
    if (refused) return refused;
    /* `listenerRefusal` answers null only for a non-empty string `module`. */
    const name = String(module);
    this.#readers.set(slot, { module: name, fn });
    return { ok: true, slot, module: name };
  }

  /** R3 (DEC-108 (5)): whether a discarded knock's row or bytes may be cleared now. Only when the registered
   *  litigation-hold reader answers, synchronously, that no hold is in place (`false`); with none registered, or one
   *  that fails or answers anything else, nothing discarded is cleared. Writes nothing and never throws. */
  /** @returns {MayClear} */
  mayClearDiscarded() {
    const reader = this.#readers.get("litigation-hold");
    if (!reader) return { may: false, basis: word("doorbell.basis.reader_litigation_holds") };
    /** @type {unknown} */
    let held;
    try { held = isHoldReader(reader.fn) ? reader.fn() : notCallable(); } catch { held = undefined; }
    if (held === false) return { may: true, basis: word("doorbell.basis.reports_litigation_hold", { module: String(reader.module) }) };
    if (held === true) return { may: false, basis: word("doorbell.basis.reports_litigation_hold_place", { module: String(reader.module) }) };
    if (isThenable(held)) Promise.resolve(held).catch(() => {});
    return { may: false, basis: word("doorbell.basis.did_answer_litigation", { module: String(reader.module) }) };
  }

  /* ==================================================================== *
   * The doorbell's store side (R2, R3, R4, R5, R10, R11, R12)
   * ==================================================================== */

  /** R12: the key the source fingerprint is computed under: the operator's secret binding when set, else the
   *  instance's own, generated once and held in `knock_key`. */
  /** @returns {Uint8Array} */
  #knockKey() {
    const env = this.env;
    const bound = env && typeof env.KNOCK_FINGERPRINT_KEY === "string" && env.KNOCK_FINGERPRINT_KEY;
    if (bound) return te.encode(bound);
    let r = /** @type {KeyRow | null} */ (storedRow("knock_key", this.#sql, `SELECT key_hex FROM knock_key WHERE id = 1`));
    if (!r) {
      const k = new Uint8Array(32);
      crypto.getRandomValues(k);
      this.#tx(() => this.#sql.exec(`INSERT OR IGNORE INTO knock_key (id, key_hex, created) VALUES (1, ?, ?)`, hexOf(k), stampSecond()));
      r = /** @type {KeyRow | null} */ (storedRow("knock_key", this.#sql, `SELECT key_hex FROM knock_key WHERE id = 1`));
    }
    return Uint8Array.from(matchedOf((r ?? readOfNull("key_hex")).key_hex, /../g).map((h) => parseInt(h, 16)));
  }

  /** R2, R12: a keyed digest (HMAC-SHA-256, first 16 bytes) of the connecting address, never the address and
   *  never an unkeyed hash, which can be reversed by trying every address. */
  /** @param {unknown} address @returns {Promise<string>} */
  async sourceFingerprint(address) {
    const key = await crypto.subtle.importKey("raw", this.#knockKey(), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = await crypto.subtle.sign("HMAC", key, te.encode(String(address || "unknown")));
    return hexOf(mac).slice(0, 32);
  }

  /** R14: the key the knocker's secret is digested under: the operator's secret binding `KNOCKER_SECRET_KEY` when set,
   *  else the instance's own, generated once (256 random bits) and held in `knocker_key`, exempt from purge and
   *  answered by no op: R12's pattern, a separate key. With `create: false` it answers null rather than make one. */
  /** @param {{create?: boolean}} [options] @returns {Uint8Array | null} */
  #knockerKey({ create = true } = {}) {
    const env = this.env;
    const bound = env && typeof env.KNOCKER_SECRET_KEY === "string" && env.KNOCKER_SECRET_KEY;
    if (bound) return te.encode(bound);
    let r = /** @type {KnockerKeyRow | null} */ (storedRow("knocker_key", this.#sql, `SELECT key_hex FROM knocker_key WHERE id = 1`));
    if (!r) {
      if (!create) return null;
      const k = new Uint8Array(32);
      crypto.getRandomValues(k);
      this.#tx(() => this.#sql.exec(`INSERT OR IGNORE INTO knocker_key (id, key_hex, created) VALUES (1, ?, ?)`, hexOf(k), stampSecond()));
      r = /** @type {KnockerKeyRow | null} */ (storedRow("knocker_key", this.#sql, `SELECT key_hex FROM knocker_key WHERE id = 1`));
    }
    return Uint8Array.from(matchedOf((r ?? readOfNull("key_hex")).key_hex, /../g).map((h) => parseInt(h, 16)));
  }

  /* R14: the HMAC-SHA-256 of a secret under the knocker key, as 64 hex. */
  /** @param {Uint8Array} key @param {string} secret @returns {Promise<string>} */
  static async #knockerDigest(key, secret) {
    const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return hexOf(await crypto.subtle.sign("HMAC", k, te.encode(secret)));
  }

  /** R14: `{knocker_digest, pseudonym}` for a secret presented at this instance (`sources`' consent by secret). It
   *  writes nothing and never throws: with no knocker key yet (no knock has carried a secret here, and none is bound)
   *  or a secret that is not a non-empty string, both are null, and `basis` says which; a secret this instance never
   *  received answers its digest and pseudonym, which match no knock. */
  /** @param {unknown} secret @returns {Promise<KnockerDigest>} */
  async knockerDigestOf(secret) {
    try {
      if (typeof secret !== "string" || secret === "")
        return { knocker_digest: null, pseudonym: null, basis: word("doorbell.basis.secret_presented") };
      const key = this.#knockerKey({ create: false });
      if (!key) return { knocker_digest: null, pseudonym: null,
                         basis: localize("doorbell.index.no_secret_recognised", "no knock carrying a secret has been received by your team's Civicsmith, so no secret is recognised") };
      const knocker_digest = await Doorbell.#knockerDigest(key, secret);
      return { knocker_digest, pseudonym: pseudonymOf(knocker_digest) };
    } catch { return { knocker_digest: null, pseudonym: null, basis: word("doorbell.basis.digest_computed") }; }
  }

  /* D-508 / DEC-49: THE ONE HELPER THE TWO RATE REFUSALS ARE MINTED THROUGH. The row is read from this module's
     table (`KNOCK_CHECKS`, C-85) at the moment of the refusal, so this file holds no member-facing word, and THE CODE
     STAYS A STRING LITERAL AT ITS SITE. It THROWS on a missing row (R9): a throw is a 500 in a test, which is loud,
     where a missing sentence is silent and reaches a stranger with no account and no other way to find out. */
  /** @param {"RATE_IP" | "RATE_GLOBAL"} code @param {object} [extra] @returns {RateRefusal} @throws {Error} when the row is missing (R9) */
  static #rateRefusal(code, extra) {
    const row = KNOCK_CHECKS[code];
    if (!row || typeof row.translation !== "string" || !row.translation)
      throw new Error(`knock: ${code} has no KNOCK_CHECKS row with a canned translation (DEC-49).`);
    return { ok: false, reason: code, code, check: row.check, translation: row.translation, ...(extra || {}) };
  }

  /* D-496: a TWO-BUCKET WEIGHTED SLIDING WINDOW, because a fixed bucket published a bound it did not hold: a caller
     who sends the limit just before the edge and again just after it got TWICE the published number inside one
     window. The estimate weights the PREVIOUS bucket by how much of it is still inside the trailing window —
     `est = prev x (1 - elapsed/W) + cur` — refused at `est >= limit`. It is APPROXIMATE IN BOTH DIRECTIONS (it
     assumes the previous bucket's knocks were spread evenly), which is why the published sentence says
     "estimated by a sliding window". */
  /** @param {RateWindows} rate @returns {RateRefusal | null} */
  #knockRateRefusal({ ipBucket, ipPrevBucket, globalBucket, globalPrevBucket, elapsedFrac, perIpLimit, globalLimit }) {
    /** @type {(b: string) => number} */
    const cnt = (b) => (b ? /** @type {RateRow | null} */ (storedRow("knock_rate", this.#sql, `SELECT count FROM knock_rate WHERE bucket=?`, b))?.count || 0 : 0);
    const decay = 1 - Math.min(1, Math.max(0, Number(elapsedFrac) || 0));
    /** @type {(cur: string, prev: string) => number} */
    const est = (cur, prev) => cnt(prev) * decay + cnt(cur);
    /* R19: whether this knock found the whole doorbell at its limit, whichever refusal answers it. */
    const full = est(globalBucket, globalPrevBucket) >= globalLimit;
    /** @type {(r: RateRefusal) => RateRefusal} */
    const tag = (r) => Object.defineProperty(r, LIMIT_REACHED, { value: full, enumerable: false });
    /* DEC-49 REGION is-knock-rate — D-508 / C-85.1, C-85.2. The SMALLEST SPAN in which either rate refusal is
       enforced. The instance's published bound (`stated`) is added by the op, never the translation. */
    if (est(ipBucket, ipPrevBucket) >= perIpLimit) return tag(Doorbell.#rateRefusal("RATE_IP"));
    if (full) return tag(Doorbell.#rateRefusal("RATE_GLOBAL"));
    /* END DEC-49 REGION is-knock-rate */
    return null;
  }

  /** R19: count one knock the doorbell turned away in the day's tally, and whether it found the whole-doorbell limit
   *  reached (R5), dropping any day older than the last `TALLY_DAYS`. Two counters and a date: no address, fingerprint,
   *  time, digest, pseudonym, note, contact or content. A count that cannot be written is ignored: it never changes a
   *  refusal's answer, and it decides nothing. */
  /** @param {number} nowMs @param {boolean} [limitReached] */
  #tallyRefusal(nowMs, limitReached = false) {
    try {
      const at = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
      const day = new Date(at).toISOString().slice(0, 10);
      const oldest = new Date(Date.parse(`${day}T00:00:00Z`) - (TALLY_DAYS - 1) * 86400000).toISOString().slice(0, 10);
      const reached = limitReached === true ? 1 : 0;
      this.#tx(() => {
        this.#sql.exec(`INSERT INTO doorbell_tally (day, refused, limit_reached) VALUES (?, 1, ?)
                        ON CONFLICT(day) DO UPDATE SET refused = refused + 1, limit_reached = limit_reached + excluded.limit_reached`,
                       day, reached);
        if (reached) this.#sql.exec(`INSERT INTO doorbell_limit_last (id, day) VALUES (1, ?)
                                     ON CONFLICT(id) DO UPDATE SET day = MAX(day, excluded.day)`, day);
        this.#sql.exec(`DELETE FROM doorbell_tally WHERE day < ?`, oldest);
      });
    } catch { /* the tally is status: a count that cannot be written changes nothing */ }
  }

  /** R20 (N703; K1875, DEC-165, DEC-166): one refused hand-over in the security tally, through `credentials`'
   *  `securityCount({kind: "handover", country})` (its R44), beside R19's tally. `country` is the control plane's stamp
   *  (Cloudflare's two-letter label for the request), never the body's; nothing else of the knock reaches the count. A
   *  count that cannot be written is dropped: it never changes the refusal's answer, R10's order or R19's tally, and
   *  this module keeps no table for it. */
  /** @param {unknown} country */
  #securityCount(country) {
    try {
      const cr = this.#credentials();
      if (cr && typeof cr.securityCount === "function")
        cr.securityCount({ kind: "handover", country: typeof country === "string" && country ? country : null });
    } catch { /* the security tally is status: a count that cannot be written changes nothing */ }
  }

  /* R19, R20: a refusal answered, counted first in both tallies. */
  /** @template {object | null} A @param {A} answer @param {number} nowMs @param {unknown} [country] @returns {A} */
  #refusedKnock(answer, nowMs, country = null) {
    this.#tallyRefusal(nowMs, answer !== null && LIMIT_REACHED in answer && answer[LIMIT_REACHED] === true);
    this.#securityCount(country);
    return answer;
  }

  /** R19, R20: a knock the Worker refused before the store was asked to keep anything (R6–R8, the required-argument
   *  refusals, R14's weak secret), counted in the doorbell's tally and the security tally (`country` the control
   *  plane's stamp, or null). Answers `{counted: true}` and never throws. */
  /** @param {{now?: unknown, country?: unknown}} [asked] @returns {{counted: true}} */
  doorbellRefused({ now = null, country = null } = {}) {
    this.#refusedKnock(null, now != null && now !== "" && Number.isFinite(Number(now)) ? Number(now) : Date.now(), country);
    return { counted: true };
  }

  /** R19: the tally, to a member session only: the kept days with at least one refusal, newest first, and the day the
   *  whole-doorbell limit was last reached, or null. It is status, read where the inbox is read; it writes nothing and
   *  never notifies. */
  /** @param {{viewer?: unknown, now?: unknown}} [asked] @returns {TallyAnswer} */
  doorbellTally({ viewer = null, now = null } = {}) {
    if (!viewerPredicate(viewer).member || !/^member:/.test(String(viewer)))
      return { ok: false, reason: "MEMBER_SESSION_REQUIRED", status: 403,
               detail: localize("doorbell.index.tally_member_only", "the doorbell's tally is read by a signed-in member; nothing was read") };
    const at = now != null && now !== "" && Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const today = new Date(at).toISOString().slice(0, 10);
    const oldest = new Date(Date.parse(`${today}T00:00:00Z`) - (TALLY_DAYS - 1) * 86400000).toISOString().slice(0, 10);
    const days = /** @type {TallyRow[]} */ (storedRows("doorbell_tally", this.#sql, `SELECT day, refused, limit_reached FROM doorbell_tally WHERE day >= ? AND refused > 0 ORDER BY day DESC`, oldest))
      .map((r) => ({ day: r.day, refused: Number(r.refused), limit_reached: Number(r.limit_reached) }));
    const last = /** @type {LimitLastRow | null} */ (storedRow("doorbell_limit_last", this.#sql, `SELECT day FROM doorbell_limit_last WHERE id = 1`));
    return { ok: true, days, last_limit_reached: last ? last.day : null };
  }

  /* R2: the two windows one knock is asked against: the source's (a keyed fingerprint, R12) and the instance's, the
     current bucket and the previous one, with how far into the current window `nowMs` is. */
  /** @param {{sourceAddress: unknown, nowMs: number, windowMs?: unknown, perIpLimit?: unknown, globalLimit?: unknown}} asked @returns {Promise<RateWindows>} */
  async #rateWindows({ sourceAddress, nowMs, windowMs = KNOCK.windowMs, perIpLimit = KNOCK.perIp, globalLimit = KNOCK.global }) {
    /* The window and the limits as numbers, as dividing and comparing by them reads them. */
    const width = Number(windowMs);
    const win = Math.floor(nowMs / width);
    const fp = await this.sourceFingerprint(sourceAddress);
    return { ipBucket: `ip:${fp}:${win}`, ipPrevBucket: `ip:${fp}:${win - 1}`, globalBucket: `all:${win}`,
             globalPrevBucket: `all:${win - 1}`, elapsedFrac: (nowMs - win * width) / width,
             perIpLimit: Number(perIpLimit), globalLimit: Number(globalLimit), win };
  }

  /* R2: ask the rate again and, when it admits, count one knock in both windows; in the caller's transaction, so a
     race cannot slip past the caps. Answers the rate refusal, or null once counted. */
  /** @param {RateWindows} rate @returns {RateRefusal | null} */
  #countKnock(rate) {
    const late = this.#knockRateRefusal(rate);
    if (late) return late;
    for (const b of [rate.ipBucket, rate.globalBucket])
      this.#sql.exec(`INSERT INTO knock_rate (bucket,count) VALUES (?,1) ON CONFLICT(bucket) DO UPDATE SET count=count+1`, b);
    /* The prune keeps win AND win-1 (D-496): the previous bucket is read by the estimate, so deleting it would
       silently restore the fixed bucket at the edge. Part of the subject, not housekeeping. */
    this.#sql.exec(`DELETE FROM knock_rate WHERE bucket NOT LIKE '%:' || ? AND bucket NOT LIKE '%:' || ?`,
                   String(rate.win), String(rate.win - 1));
    return null;
  }

  /** R17 (K539; for `sources` R11): an attempt that counts as a knock from its source. R2's two windows are asked
   *  exactly as `knock` asks them: a refusal is R2's (`RATE_IP` or `RATE_GLOBAL`, with `stated`, the published bound)
   *  and counts nothing; an admitted attempt is counted in both windows, in one transaction that asks again, and
   *  answers null. Nothing else is written. */
  /** @param {{sourceAddress?: unknown, now?: unknown, country?: unknown}} [asked] @returns {Promise<StatedRateRefusal | null>} */
  async knockAttempt({ sourceAddress = null, now = null, country = null } = {}) {
    const nowMs = now != null && now !== "" && Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const rate = await this.#rateWindows({ sourceAddress, nowMs });
    const refusal = this.#knockRateRefusal(rate) || this.#tx(() => this.#countKnock(rate));
    if (!refusal) return null;
    /* R19, R20: every refusal R17 answers is counted in both tallies. */
    this.#refusedKnock(refusal, nowMs, country);
    return { ...refusal, stated: refusal.reason === "RATE_IP" ? KNOCK.statedPerIp : KNOCK.statedGlobal };
  }

  /** R2, R3, R10, R11: an accepted knock. `sourceAddress` is the connecting address, reduced here to a keyed
   *  fingerprint. The rate is asked first and changes nothing when it refuses; the bytes (with an evidence store)
   *  are stored BEFORE the row, so a row never stands without its bytes (R11: a failed store answers a failure
   *  and leaves no row); the row and the rate count land in ONE transaction that asks the rate again, so a race
   *  cannot slip past the caps. A knock refused on that second ask stores no bytes of its own: the object is
   *  removed unless another knock's row already names the same digest. */
  /** @param {KnockAsked} [asked] @returns {Promise<KnockAnswer>} */
  async knock({ contentB64 = null, content = null, note, contact, sourceAddress = null, windowMs = KNOCK.windowMs,
                perIpLimit = KNOCK.perIp, globalLimit = KNOCK.global, now = null, knockerSecret = null,
                generateSecret = false, country = null, fileName = null, mediaType = null } = {}) {
    const nowMs = now != null && now !== "" && Number.isFinite(Number(now)) ? Number(now) : Date.now();
    /** @type {Uint8Array} */
    let bytes;
    try {
      bytes = contentB64 != null ? Uint8Array.from(atob(`${contentB64}`), (c) => c.charCodeAt(0)) : te.encode(String(content ?? ""));
    } catch { return this.#refusedKnock({ ok: false, reason: "BAD_CONTENT", detail: localize("doorbell.index.content_did_not_decode", "the content did not decode") }, nowMs, country); }
    /* R10, R14: a weak secret before the rate: nothing is stored, and nothing counted but the tallies (R19, R20). */
    if (isWeakKnockerSecret(knockerSecret)) return this.#refusedKnock(knockerSecretWeak(), nowMs, country);
    const sha = hexOf(await crypto.subtle.digest("SHA-256", bytes));
    const rate = await this.#rateWindows({ sourceAddress, nowMs, windowMs, perIpLimit, globalLimit });
    const early = this.#knockRateRefusal(rate);
    if (early) return this.#refusedKnock(early, nowMs, country);
    const binding = this.env.CAPTURES;
    const bucket = holdsBytes(binding) ? binding : null;
    const key = `bio/inbox/${sha}`;
    let stored = false;
    if (bucket) {
      try {
        const held = typeof bucket.head === "function" ? await bucket.head(key) : null;
        if (!held) { await bucket.put(key, bytes, { sha256: await crypto.subtle.digest("SHA-256", bytes) }); stored = true; }
      } catch (e) {
        return { ok: false, reason: "KNOCK_NOT_STORED", status: 502,
                 detail: localize("doorbell.index.material_not_stored", "the material could not be stored, so nothing was received and no inbox row was written") };
      }
    }
    /* R14: the knocker's continuity. A supplied secret is used; `generateSecret` makes one of 128 random bits, shown
       in this answer only. Only the keyed digest and the pseudonym derived from it are kept. */
    let secret = typeof knockerSecret === "string" ? knockerSecret : null;
    /** @type {string | null} */
    let generated = null;
    if (!secret && generateSecret === true) {
      const r = new Uint8Array(16);
      crypto.getRandomValues(r);
      secret = generated = base32Of(r);
    }
    const knockerDigest = secret ? await Doorbell.#knockerDigest(this.#knockerKey() ?? readOfNull("key"), secret) : null;
    const pseudonym = knockerDigest ? pseudonymOf(knockerDigest) : null;
    const knockId = `KNOCK-${new Date(nowMs).toISOString().slice(0, 10)}-${crypto.randomUUID().slice(0, 8)}`;
    const received = new Date(nowMs).toISOString();
    /** @type {KnockAccepted | RateRefusal} */
    const answer = this.#tx(() => {
      const late = this.#countKnock(rate);
      if (late) return late;
      this.#sql.exec(
        `INSERT INTO inbox (knock_id,sha256,bytes,content,in_r2,note,contact,received,status,knocker_digest,pseudonym,content_b64,file_name,media_type)
         VALUES (?,?,?,?,?,?,?,?,'new',?,?,?,?,?)`,
        knockId, sha, bytes.length, bucket ? null : new TextDecoder().decode(bytes), bucket ? 1 : 0,
        String(note ?? "").slice(0, 2000), String(contact ?? "").slice(0, 300), received, knockerDigest, pseudonym,
        bucket ? null : b64Of(bytes), statedOf(fileName, STATED_MAX.fileName), statedOf(mediaType, STATED_MAX.mediaType));
      return { ok: true, knockId, sha256: sha, bytes: bytes.length, pseudonym, ...(generated ? { secret: generated } : {}) };
    });
    if (!answer.ok && stored && !storedRow("inbox", this.#sql, `SELECT 1 AS x FROM inbox WHERE sha256 = ?`, sha)) {
      try { await bucket?.delete?.(key); } catch { /* an orphaned content-addressed object is harmless */ }
    }
    /* R19, R20: a knock refused on the second ask is counted, outside the refused transaction, which rolled back. */
    return answer.ok ? answer : this.#refusedKnock(answer, nowMs, country);
  }

  /** R3: only a signed-in member reaches these (the op's fence). N90: at most `limit` knocks, paged by `after`: a
   *  doorbell anyone may ring must not answer a member with everything it was ever handed. Each row names its knocker's
   *  pseudonym and digest (R14, null without a secret), once pulled its capture (R13), the reason, who and when of its
   *  last status change, and `project`: the project of the document a pulled knock was brought into (its capture's home,
   *  provenance R4 over the register's read contract, R48, and that bundle's `project`, record-core R37), null until
   *  then. DEC-108 (2): sorted by `sort` (`received`, the default, newest first; `status`; `secret`, whether a knocker
   *  secret was presented; `project`, a knock with none last in either direction) in `dir`, ties by received time,
   *  newest first. An unknown `sort` or `dir` is the required-argument refusal naming it, with nothing read. */
  /** @param {unknown} status @param {{limit?: unknown, after?: unknown, sort?: unknown, dir?: unknown}} [page]
   *  @returns {InboxPage | BadArgument | BadCursor} */
  inboxList(status, { limit = null, after = null, sort = null, dir = null } = {}) {
    const by = sort == null || sort === "" ? "received" : sort;
    if (typeof by !== "string" || !INBOX_SORTS.includes(by)) return Doorbell.#badArgument("inbox", "sort", INBOX_SORTS.join(" | "), by);
    const way = dir == null || dir === "" ? (by === "received" ? "desc" : "asc") : dir;
    if (typeof way !== "string" || !SORT_DIRS.includes(way)) return Doorbell.#badArgument("inbox", "dir", SORT_DIRS.join(" | "), way);
    const cap = limitOf(limit);
    const from = after ? keyOf(after, 4) : null;
    if (after && !from) return badCursor();
    /* k0 puts a knock with no project last in either direction; k1 is the order asked; received time, newest first,
       then the id break every tie. Every key is text, so the cursor is the four of the last row listed. */
    /** @type {{[sort: string]: string}} */
    const keys = { received: "i.received", status: "i.status",
                   secret: "CASE WHEN i.knocker_digest IS NULL THEN '0' ELSE '1' END", project: "COALESCE(b.project, '')" };
    const k1 = keys[by];
    const k0 = by === "project" ? "CASE WHEN b.project IS NULL OR b.project = '' THEN '1' ELSE '0' END" : "'0'";
    const op = way === "asc" ? ">" : "<";
    const found = /** @type {ListedRow[]} */ (storedRows("inbox", this.#sql,
      `SELECT * FROM (SELECT i.knock_id, i.sha256, i.bytes, i.in_r2, i.note, i.contact, i.received, i.status, i.resolved,
                             i.resolved_by, i.resolve_reason, i.knocker_digest, i.pseudonym, i.capture_sha, i.pulled_by,
                             i.pulled_at, i.file_name, i.media_type, b.project AS project, ${k0} AS k0, ${k1} AS k1
                        FROM inbox i LEFT JOIN register r ON r.capture_sha = i.capture_sha
                        LEFT JOIN bundles b ON b.bundle_id = r.bundle_id
                       WHERE ${status ? "i.status = ?" : "1=1"}) q
        WHERE ${from ? `(k0 > ? OR (k0 = ? AND (k1 ${op} ? OR (k1 = ? AND (received, knock_id) < (?, ?)))))` : "1=1"}
        ORDER BY k0 ASC, k1 ${way.toUpperCase()}, received DESC, knock_id DESC LIMIT ?`,
      ...(status ? [status] : []), ...(from ? [from[0], from[0], from[1], from[1], from[2], from[3]] : []), cap + 1));
    const rows = found.slice(0, cap), truncated = found.length > cap, last = rows[rows.length - 1];
    const inbox = rows.map(({ k0: _k0, k1: _k1, ...r }) => ({ ...r, project: r.project || null }));
    return { inbox, sort: by, dir: way, limit: cap, truncated,
             next: truncated && last ? cursorOf([String(last.k0), String(last.k1), last.received, last.knock_id]) : null };
  }

  /* R3 (DEC-108 (2)): the required-argument refusal for an argument this module reads that names nothing it knows
     (the control plane's C-61 shape, answered from the store as `monitoring`'s store-side refusals are). */
  /** @param {string} op @param {string} argument @param {string} shape @param {unknown} given @returns {BadArgument} */
  static #badArgument(op, argument, shape, given) {
    return { ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, status: 400,
             error: localize("doorbell.index.argument_must_be_one_of", "{argument} must be one of {shape}; {stringify} is not", { argument: String(argument), shape: String(shape), stringify: String(JSON.stringify(String(given)).slice(0, 80)) }),
             detail: localize("doorbell.index.op_op_needs_argument_in", "op={op} needs '{argument}' in the shape {shape}, and this request carried none the operation could use. Nothing was read.", { op: String(op), argument: String(argument), shape: String(shape) }) };
  }

  /* R3 (K383, K275): a knock id no knock answers to, read or resolved, is one condition with its own code and row
     (C-118.2), not capture R63's `EVIDENCE_NOT_HELD`; minted here alone, so the read and the resolve answer it identically. */
  /** @param {unknown} knockId @returns {NoSuchKnock} */
  #noSuchKnock(knockId) {
    /* DEC-49 REGION is-knock-held */
    const row = DOORBELL_CHECKS.NO_SUCH_KNOCK;
    return { ok: false, reason: "NO_SUCH_KNOCK", code: "NO_SUCH_KNOCK", check: row.check, translation: row.translation,
             knockId: typeof knockId === "string" ? knockId : null };
    /* END DEC-49 REGION is-knock-held */
  }

  /** @param {unknown} knockId @returns {{ok: true, item: InboxItem} | NoSuchKnock} */
  inboxGet(knockId) {
    if (typeof knockId !== "string" || !knockId) return this.#noSuchKnock(knockId);
    const r = /** @type {InboxItem | null} */ (storedRow("inbox", this.#sql, `SELECT knock_id, sha256, bytes, content, in_r2, note, contact, received, status, resolved, resolved_by,
                                resolve_reason, knocker_digest, pseudonym, capture_sha, pulled_by, pulled_at, file_name, media_type FROM inbox WHERE knock_id=?`, knockId));
    return r ? { ok: true, item: r } : this.#noSuchKnock(knockId);
  }

  /** R3: a member moves a knock to `discarded` or back to `new`, recorded with who, when and the member's own reason
   *  (DEC-88 (2)). `pulled` is R13's act for that knock and answers as `pullKnock` does (a promise), once its reason is
   *  admitted, the reason recorded on the row with the pull: a knock becomes `pulled` only by being brought in. Refused
   *  in order: `BAD_STATUS`, `NO_SUCH_KNOCK`, `RESOLVE_NO_REASON` (C-118.7), each before anything is written. N499
   *  (K1105): the `pulled` arm takes `at` and `within` as `pullKnock` does, so the control plane's reasoned resolve is
   *  one act with its promotion (control-plane R36) and the reason lands on the row inside it; the other arms ignore
   *  them. T50 (N1194, R13): it takes `viewer`, the control plane's stamp, and passes it to the pull, which names the holder of
   *  bytes the record already holds only to a viewer who may see it. */
  /** @template W
   *  @param {PullAsked<W> & {status?: unknown, reason?: unknown}} [asked]
   *  @returns {BadStatus | NoSuchKnock | ResolveNoReason | Resolved | Promise<PullAnswer<W>>} */
  inboxResolve({ knockId, status, by, reason, at = null, within = null, viewer = null, registerJob = null, armJobs = null } = {}) {
    if (typeof status !== "string" || !["pulled", "discarded", "new"].includes(status)) return { ok: false, reason: "BAD_STATUS" };
    if (typeof knockId !== "string" || !knockId || !storedRow("inbox", this.#sql, `SELECT knock_id FROM inbox WHERE knock_id=?`, knockId))
      return this.#noSuchKnock(knockId);
    /* DEC-49 REGION is-resolve-reasoned */
    if (typeof reason !== "string" || !reasonGiven(reason)) {
      const row = DOORBELL_CHECKS.RESOLVE_NO_REASON;
      return { ok: false, reason: "RESOLVE_NO_REASON", code: "RESOLVE_NO_REASON", check: row.check, translation: row.translation,
               knockId, status: 400, maxChars: REASON_MAX };
    }
    /* END DEC-49 REGION is-resolve-reasoned */
    if (status === "pulled") return this.#pull({ knockId, by, at, within, viewer, registerJob, armJobs }, reason);
    this.#tx(() => this.#sql.exec(`UPDATE inbox SET status=?, resolved=?, resolved_by=?, resolve_reason=? WHERE knock_id=?`,
                                  status, new Date().toISOString(), by ?? null, reason, knockId));
    return { ok: true, knockId, status, resolve_reason: reason };
  }

  /** R13 (N364; DEC-78 item 1): bring a knock into the record as a capture. The member-session fence is the op's; `by`
   *  is its stamp. Refused in order: `NO_SUCH_KNOCK` (C-118.2), `KNOCK_DISCARDED` (C-118.4), capture R63's absence when the
   *  knock's bytes are gone. A knock already pulled answers `existed: true` with the same document. Otherwise, in one
   *  act: the bytes are held under their own digest in the evidence store, one acquisition receipt is written
   *  (`via: "doorbell"`, address `knock:<knockId>`), the knock becomes `pulled` naming the capture, `by` and the
   *  instant, and `by` is recorded as the capture's actor. The answer carries the provenance document (`acquisition` R16) the
   *  control plane promotes at `collected`; it never carries `contact` (R16), and nothing here writes a bundle (`acquisition` R25).
   *
   *  N380 (K559): `within`, the seam that makes the pull and the control plane's promotion one act (control-plane R36).
   *  `pullKnock` is async and the record's transaction is synchronous, so no caller can wrap both; `within(document)` is
   *  called INSIDE the pull's own transaction, after the receipt, the knock's `pulled` update and the actor, and what it
   *  writes lands or rolls back with them. Its `{ok: false, …}` rolls the whole pull back and is the answer; a throw, or
   *  an answer that is not synchronous (a promise would outlive the transaction), rolls it back as `PULL_WITHIN_FAILED`.
   *  Any other answer is carried as `within`. A knock already pulled does not call it: its pull is not being made. The
   *  bytes put under their own digest before the transaction stay, content-addressed and already held as the knock's. */
  /** @template W @param {PullAsked<W>} [asked] @returns {Promise<PullAnswer<W>>} */
  pullKnock({ knockId, by, at = null, within = null, viewer = null, registerJob = null, armJobs = null } = {}) { return this.#pull({ knockId, by, at, within, viewer, registerJob, armJobs }, null); }

  /* R13, and R3's `pulled` arm: the pull, with the resolve's admitted reason recorded on the row beside it (null for a
     pull asked directly, which takes no reason). */
  /** @template W @param {PullAsked<W>} asked @param {string | null} reason @returns {Promise<PullAnswer<W>>} */
  async #pull({ knockId, by, at = null, within = null, viewer = null, registerJob = null, armJobs = null } = {}, reason) {
    if (typeof by !== "string" || !by.trim())
      return { ok: false, reason: "NO_PULLER", status: 400,
               detail: localize("doorbell.index.no_puller_named", "a knock is brought in by a member, whose stamp names them; none was given, so nothing was written") };
    if (typeof knockId !== "string" || !knockId) return this.#noSuchKnock(knockId);
    const row = /** @type {InboxRow | null} */ (storedRow("inbox", this.#sql, `SELECT * FROM inbox WHERE knock_id = ?`, knockId));
    if (!row) return this.#noSuchKnock(knockId);
    /* DEC-49 REGION is-knock-pullable */
    if (row.status === "discarded") {
      const k = DOORBELL_CHECKS.KNOCK_DISCARDED;
      return { ok: false, reason: "KNOCK_DISCARDED", code: "KNOCK_DISCARDED", check: k.check, translation: k.translation,
               knockId, status: 409 };
    }
    /* END DEC-49 REGION is-knock-pullable */
    if (row.capture_sha) {
      /** @type {PulledDocument | null} */
      let document = null;
      try {
        document = row.pulled_document ? /** @type {PulledDocument} this module's own column, as it wrote it */ (JSON.parse(row.pulled_document)) : null;
      } catch { document = null; }
      return { ok: true, existed: true, knockId, capture: { sha256: row.capture_sha, bytes: row.bytes },
               pulled_by: row.pulled_by, pulled_at: row.pulled_at, ...(document ? { document } : {}) };
    }
    /* R13 (T50; N1194; JOURNEYS V4 B-40): bytes the record already holds are not captured again. When provenance's register
       files this digest under a bundle that exists (`homeOf`: a receipt alone does not count), the knock is marked pulled to
       it and nothing else is written: no receipt, document, actor or bytes, and `within` is not called. */
    const home = this.#homeOf(row.sha256);
    if (home) {
      const when = typeof at === "string" && ISO_INSTANT.test(at) ? at : stampSecond();
      this.#tx(() => this.#sql.exec(`UPDATE inbox SET status = 'pulled', resolved = ?, resolved_by = ?, capture_sha = ?, pulled_by = ?,
                                       pulled_at = ?, resolve_reason = ? WHERE knock_id = ?`, when, by, row.sha256, by, when, reason, knockId));
      return { ok: true, existed: true, knockId, capture: { sha256: row.sha256, bytes: row.bytes },
               holder: this.#sees(viewer, home.bundleId) ? home.bundleId : null, pulled_by: by, pulled_at: when };
    }
    const ev = this.core && typeof this.core.evidenceStore === "function" ? this.core.evidenceStore() : null;
    if (!ev) {
      /* C-68.1 (K794, K797): the installation's complaint carries its row, which acquisition holds as its earliest raiser. */
      const row = INSTALLATION_CHECKS.EVIDENCE_STORAGE_NOT_CONFIGURED;
      return { ok: false, reason: "EVIDENCE_STORAGE_NOT_CONFIGURED", code: "EVIDENCE_STORAGE_NOT_CONFIGURED", check: row.check,
               translation: row.translation, status: 503, knockId,
               detail: localize("doorbell.index.no_evidence_storage_knock", "this team's Civicsmith has no evidence storage configured, so the knock's bytes cannot be held under their own digest; nothing was written") };
    }
    /* The bytes as received: the evidence bucket's inbox object, else the inline copy. They must hash to the row's digest. */
    /** @type {Uint8Array | null} */
    let bytes = null;
    try {
      if (row.in_r2) {
        const binding = this.env.CAPTURES;
        const bucket = readsBytes(binding) ? binding : null;
        const obj = bucket ? await bucket.get(`bio/inbox/${row.sha256}`) : null;
        if (obj) bytes = new Uint8Array(await obj.arrayBuffer());
      } else if (typeof row.content_b64 === "string") {
        bytes = Uint8Array.from(atob(row.content_b64), (c) => c.charCodeAt(0));
      } else if (typeof row.content === "string") {
        bytes = te.encode(row.content);
      }
    } catch { bytes = null; }
    if (bytes && hexOf(await crypto.subtle.digest("SHA-256", bytes)) !== row.sha256) bytes = null;
    if (!bytes) {
      const a = evidenceAbsent(row.sha256, "bio", { knockId, status: 404,
        detail: localize("doorbell.index.knock_bytes_no_longer_held", "the knock's bytes are no longer held as received (gone, or no longer hashing to the knock's digest), so nothing was written") });
      return a.body;
    }
    const sha = row.sha256;
    try { if (!(await ev.head(sha))) await ev.put(sha, bytes); }
    catch { return { ok: false, reason: "PULL_NOT_STORED", status: 502, knockId,
                     detail: localize("doorbell.index.bytes_not_held_digest", "the knock's bytes could not be held under their own digest, so nothing was written") }; }
    const when = typeof at === "string" && ISO_INSTANT.test(at) ? at : stampSecond();
    const address = `knock:${knockId}`;
    /* N615 (K1683, K1773): the origin `doctypeFor` is handed. `"member"` is only for bytes a member supplied by their own
       act under their session; a knock is made with no account (R1) and its row names no member session, so no knock
       is one, and every pull is profiled as `"fetch"`: a type read only from a member's own capture (court-doctypes R2)
       never matches a stranger's knock, whoever brings it in. */
    /* R13 (fix round 5, E5): the knock's stated media type and file name go through acquisition's one text rule, as an upload's
       do; the stated type is never a type check, so bytes that are not text profile as they always did. */
    const ct = textTypeOf({ bytes, type: row.media_type, name: row.file_name });
    const profile = await profileOf({ ev, sha, ct, total: bytes.length, multipart: false, headers: {}, locator: address,
                                      view: profileView(this.core), retrieved: when, origin: "fetch" });
    const document = this.#pulledDocument(row, { by, at: when, profile });
    /** @type {(fn: () => ReceiptAnswer | null | undefined) => ReceiptAnswer | {recorded: false, error: string} | null | undefined} */
    const receiptOf = (fn) => {
      try { return fn(); }
      catch (e) {
        const said = (typeof e === "object" || typeof e === "function") && e !== null && "message" in e ? e.message : undefined;
        return { recorded: false, error: String(e && said || e).slice(0, 200) };
      }
    };
    /* N409 (K609): one fixed sentence. A thrown message is the caller's internals (a store fault names a table, a
       stack names a file), so it never rides in the answer; the fault is a programming fault, found in the caller. */
    /** @type {() => PullFailed} */
    const withinFailed = () => ({ ok: false, reason: "PULL_WITHIN_FAILED", status: 500, knockId, detail: PULL_WITHIN_FAILED_DETAIL });
    /* R28 (fix round 9; G126; K4835 (2)): the reading this pull owes is one job row, written through the registrar inside the pull's
       transaction, read as `keepLater` is: capture's instance's `registerJob` when it is a function, else the call's, else none (the answer then
       says so). A refusal, or a throw, of the registrar rolls the pull back and is answered with `knockId`, never swallowed. The alarm is armed
       after the commit. */
    /* A registrar or armer that is gone by the time it is called throws, and the throw is read as its refusal (below). */
    /** @type {Registrar | null} */
    const reg = typeof this.capture?.registerJob === "function"
      ? (e) => { const c = this.capture; return c && typeof c.registerJob === "function" ? c.registerJob(e) : notCallable(); }
      : typeof registerJob === "function" ? registerJob : null;
    /** @type {(() => unknown) | null} */
    const armer = typeof this.capture?.armJobs === "function"
      ? () => { const c = this.capture; return c && typeof c.armJobs === "function" ? c.armJobs() : notCallable(); }
      : typeof armJobs === "function" ? armJobs : null;
    /** @type {() => {ok: true} | JobNotRegistered} */
    const register = () => {
      if (!reg) return { ok: true };
      /** @type {ReturnedByRegistrar} */
      let r;
      try { r = reg({ kind: "reading", sha, carrier: document.file }); } catch { r = null; }
      return r && r.ok === true ? { ok: true }
        : { ok: false, reason: "JOB_NOT_REGISTERED", status: 502, knockId, job: { kind: "reading", reason: String((r && r.reason) || "REGISTRAR_REFUSED").slice(0, 80) },
            detail: localize("doorbell.index.job_not_registered", "the reading this knock owes could not be registered, so the knock stays as it was and nothing was filed") };
    };
    /** @type {{ok: true, receipt: ReceiptAnswer, within?: W | null} | PullFailed | JobNotRegistered | WithinRefusal} */
    let done;
    try {
      done = this.#tx(() => {
        const receipt = receiptOf(() => this.provenance?.recordReceipt?.({ address, addressNorm: address, captureSha: sha, retrieved: when,
                                                                            via: DOORBELL_VIA, retrievalLocator: null }));
        if (!receipt || receipt.recorded !== true)
          return { ok: false, reason: "RECEIPT_NOT_WRITTEN", status: 502, knockId,
                   detail: localize("doorbell.index.receipt_not_written", "the acquisition receipt could not be written, so the knock stays as it was and nothing was filed") };
        this.#sql.exec(`UPDATE inbox SET status = 'pulled', resolved = ?, resolved_by = ?, capture_sha = ?, pulled_by = ?, pulled_at = ?,
                          pulled_document = ?, resolve_reason = ? WHERE knock_id = ?`,
                       when, by, sha, by, when, JSON.stringify(document), reason, knockId);
        if (!this.capture || typeof this.capture.recordCaptureActor !== "function")
          throw new TypeError("doorbell: capture's recordCaptureActor is not a function");
        this.capture.recordCaptureActor({ captureSha: sha, actor: by, at: when });
        const job = register();
        if (!job.ok) return job;
        if (typeof within !== "function") return { ok: true, receipt };
        const w = Doorbell.#callWithin(within, document);
        if (w && typeof w === "object" && "ok" in w && w.ok === false)
          return { ...w, ok: false, knockId: ("knockId" in w ? w.knockId : undefined) ?? knockId };
        return { ok: true, receipt, within: w ?? null };
      });
    } catch (e) {
      if (e instanceof WithinFault) return withinFailed();
      throw e;
    }
    if (!done.ok) return done;
    if (reg && armer) { try { await armer(); } catch { /* an alarm not armed is the backstop's, never the pull's */ } }
    return { ok: true, existed: false, knockId, capture: { sha256: sha, bytes: bytes.length }, pulled_by: by, pulled_at: when,
             receipt: { address, via: DOORBELL_VIA, retrieved: when, observation: done.receipt.observation ?? null }, document,
             ...(typeof within === "function" ? { within: done.within } : {}),
             ...(reg ? {} : { jobs: { not_registered: [{ kind: "reading", reason: "NO_REGISTRAR" }] } }) };
  }

  /* R13: the home of bytes the record holds, from provenance's register (its R4); null when none, or when it cannot be read. */
  /** @param {string} sha @returns {{readonly bundleId: string} | null | undefined} */
  #homeOf(sha) {
    try { return this.provenance && typeof this.provenance.homeOf === "function" ? this.provenance.homeOf(sha) : null; }
    catch { return null; }
  }

  /* R13: whether `viewer` may see `bundleId`, by membership's one rule (its R43) over record-core's `bundles`; with no
     viewer, or one R43 admits to nothing, no. */
  /** @param {unknown} viewer @param {string} bundleId @returns {boolean} */
  #sees(viewer, bundleId) {
    const gate = viewerPredicate(viewer);
    if (gate.scope === "DENY") return false;
    if (gate.scope === "member") return true;
    try { return [...this.#sql.exec(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id = ? AND (${gate.sql})`, bundleId, ...gate.args)].length > 0; }
    catch { return false; }
  }

  /* N380 (R13, capture R86): the caller's act, called inside the act's own transaction with its own copy of the document. Its
     throw is tagged so a fault of the act's own still throws; an answer that is not synchronous (a promise would outlive
     the transaction, its outcome dropped with it) is tagged likewise. Answers what `within` answered. */
  /** @template W @param {WithinAct<W>} within @param {PulledDocument} document @returns {W} @throws {WithinFault} */
  static #callWithin(within, document) {
    /** @type {W} */
    let w;
    try { w = within(structuredClone(document)); } catch { throw new WithinFault(); }
    if (isThenable(w)) {
      Promise.resolve(w).catch(() => {});
      throw new WithinFault();
    }
    return w;
  }

  /* R13 (`acquisition` R16): the provenance document of a pulled knock. Received, not fetched (provenance R51): no fetched letter, no
     transport; the knocker is its source, unnamed, and the note travels as the knocker's words, never as evidence of
     their truth. The contact is never in it (R16). */
  /** @param {InboxRow} row @param {{by: string, at: string, profile: *}} made @returns {PulledDocument} */
  #pulledDocument(row, { by, at, profile }) {
    const locator = `knock:${row.knock_id}`;
    const name = String(row.knock_id).replace(/[^A-Za-z0-9._-]/g, "-").slice(0, 100);
    return {
      file: `snapshots/${name}`, locator, retrieved: at,
      profile,
      authority_state: "undetermined",
      authority_basis: word("doorbell.authority_basis", { at: String(at) }),
      provenance_chain: [{
        /* R13 (N541): the first hop's `who` in acquisition's one spelling (its R33), never a copy. A document pulled
           before T31 keeps its `who` as written (DEC-124), answered again as stored (`pulled_document`). */
        who: firstHopWho(this.env.INSTANCE_NAME, this.env.VERSION),
        asserts: localize("doorbell.index.these_bytes_were_received_at", "these bytes were received at the doorbell of your team's Civicsmith as knock {knock_id} at {received}, and brought into the record by {by} at {at}; they were received, not fetched from any address", { knock_id: String(row.knock_id), received: String(row.received), by: String(by), at: String(at) }),
        evidence: localize("doorbell.index.knock_receipt_evidence", "the knock's receipt: its digest, taken as the bytes arrived, and its instant"),
        bound: false, via: DOORBELL_VIA,
      }],
      capture: {
        method: localize("doorbell.index.capture_method_label", "doorbell knock, received, hashed at receipt"),
        grade: null, grade_basis: "CAPTURE_RECEIVED_NOT_FETCHED",
        actor_class: "member", actor: by,
        sha256: row.sha256, encoding: "binary", bytes: row.bytes,
      },
      source: { kind: "knocker", named: false, pseudonym: row.pseudonym ?? null,
                receipt: { knock_id: row.knock_id, sha256: row.sha256, bytes: row.bytes, received: row.received } },
      knocker_note: { text: String(row.note ?? ""), words_of: "the knocker", evidence_of_truth: false },
      origin: { kind: "doorbell", knock_id: row.knock_id },
      attestation_attempts: [],
    };
  }

  /** R15: the knocks sharing a pseudonym, oldest first, to a member session (the op's fence), with the continuity
   *  sentence and never an identity: no contact is answered (R16). At most `limit` (N90), paged by `after`. */
  /** @param {{pseudonym?: unknown, limit?: unknown, after?: unknown}} [asked] @returns {KnocksOfAnswer} */
  knocksOf({ pseudonym, limit = null, after = null } = {}) {
    if (typeof pseudonym !== "string" || !pseudonym)
      return { ok: false, reason: "NO_PSEUDONYM", detail: localize("doorbell.index.knocks_of_names_pseudonym", "knocksOf names the pseudonym whose knocks it lists") };
    const cap = limitOf(limit);
    const from = after ? keyOf(after, 2) : ["", ""];
    if (!from) return badCursor();
    const found = /** @type {PseudonymKnock[]} */ (storedRows("inbox", this.#sql,
      `SELECT knock_id, sha256, bytes, note, received, status, capture_sha, file_name, media_type FROM inbox
        WHERE pseudonym = ? AND (received, knock_id) > (?, ?) ORDER BY received, knock_id LIMIT ?`, pseudonym, ...from, cap + 1));
    const knocks = found.slice(0, cap), truncated = found.length > cap, last = knocks[knocks.length - 1];
    return { ok: true, pseudonym, continuity: word("doorbell.continuity"), knocks, count: knocks.length,
             limit: cap, truncated, next: truncated && last ? cursorOf([last.received, last.knock_id]) : null };
  }

  /** R18 (K539; for `sources` R1): every knock pulled into a capture, oldest received first, to a member session (the
   *  op's fence), never a contact (R16); `[]` for none. One keyed read (`inbox_capture`). Never throws. */
  /** @param {unknown} captureSha @returns {PulledKnock[]} */
  pulledKnocksOf(captureSha) {
    try {
      const sha = typeof captureSha === "string" ? captureSha.toLowerCase() : "";
      if (!HEX64.test(sha)) return [];
      return /** @type {PulledKnock[]} */ (storedRows("inbox", this.#sql, `SELECT knock_id, sha256, bytes, received, pseudonym, knocker_digest FROM inbox
                          WHERE capture_sha = ? ORDER BY received, knock_id`, sha)).map((r) => ({ ...r }));
    } catch { return []; }
  }
}

/** The doorbell's routes on the plane's route map (the map's §2: the nine routes `captureOps` carried, moved; plane
 *  spreads them after capture's in its T42 job), each a function of no arguments answering what the named service
 *  answers. `url` carries the control plane's stamps (`source`, `country`, `viewer`, `by`), never the body's; `body` the
 *  parsed body. N90: every read a route answers is bounded here, whatever the caller omits (`limit` defaults to
 *  READ_LIMIT's), and pages by `after`. */
/**
 * The routes, each answering what its service answers.
 * @typedef {Object} DoorbellRoutes
 * @property {() => Promise<KnockAnswer>} knock
 * @property {() => InboxPage | BadArgument | BadCursor} inboxlist
 * @property {() => {ok: true, item: InboxItem} | NoSuchKnock} inboxget
 * @property {() => BadStatus | NoSuchKnock | ResolveNoReason | Resolved | Promise<PullAnswer>} inboxresolve
 * @property {() => {counted: true}} doorbellrefused
 * @property {() => TallyAnswer} doorbelltally
 * @property {() => Promise<PullAnswer>} inboxpull
 * @property {() => KnocksOfAnswer} knocksof
 * @property {() => PulledKnock[]} pulledknocks
 */
/* The parsed body as a route reads it: `body && body.<field>` is the body itself when it is falsy, else the field, which a
   value that is not an object does not hold; `(body || {}).<field>` is the field, or none. */
/** @param {unknown} body @returns {object | null} */
const bodyObject = (body) => ((typeof body === "object" || typeof body === "function") && body !== null ? body : null);
/** @param {unknown} body @param {"now" | "knockId" | "by" | "pseudonym" | "captureSha" | "status" | "reason"} field @returns {unknown} */
const fieldOf = (body, field) => {
  const b = bodyObject(body);
  if (!b) return undefined;
  switch (field) {
    case "now": return "now" in b ? b.now : undefined;
    case "knockId": return "knockId" in b ? b.knockId : undefined;
    case "by": return "by" in b ? b.by : undefined;
    case "pseudonym": return "pseudonym" in b ? b.pseudonym : undefined;
    case "captureSha": return "captureSha" in b ? b.captureSha : undefined;
    case "status": return "status" in b ? b.status : undefined;
    case "reason": return "reason" in b ? b.reason : undefined;
  }
};
/** @param {unknown} body @param {"now" | "knockId" | "by" | "pseudonym" | "captureSha"} field @returns {unknown} */
const bodyAnd = (body, field) => (body ? fieldOf(body, field) : body);

/** @param {Doorbell} d @param {URL} url @param {unknown} body the parsed body @returns {DoorbellRoutes} */
export function doorbellOps(d, url, body) {
  /** @type {(k: string) => string | null} */
  const q = (k) => url.searchParams.get(k);
  const page = { limit: q("limit") || READ_LIMIT.default, after: q("after") || null };
  return {
    /* R20: `country` is the control plane's stamp in the query, never the body's (nor is `sourceAddress`). */
    knock: () => d.knock({ ...(bodyObject(body) || {}), sourceAddress: q("source"), country: q("country") }),
    inboxlist: () => d.inboxList(q("status") || null, { limit: page.limit, after: page.after, sort: q("sort"), dir: q("dir") }),
    inboxget: () => d.inboxGet(q("id")),
    /* N499: a body names no `at` or `within`: the pull's instant and its joined act are an in-process caller's. */
    inboxresolve: () => d.inboxResolve({ knockId: fieldOf(body, "knockId"), status: fieldOf(body, "status"), by: fieldOf(body, "by"),
                                         reason: fieldOf(body, "reason"), viewer: q("viewer") }),
    /* R19: the Worker's count of a knock it refused before the store; the tally read by the stamped viewer. */
    doorbellrefused: () => d.doorbellRefused({ now: bodyAnd(body, "now"), country: q("country") }),
    doorbelltally: () => d.doorbellTally({ viewer: q("viewer") ?? "" }),
    /* N364: the control plane stamps `by` (the member session); a stamp in the query wins over a body's copy. */
    inboxpull: () => d.pullKnock({ knockId: bodyAnd(body, "knockId") || q("id"), by: q("by") ?? bodyAnd(body, "by"), viewer: q("viewer") }),
    knocksof: () => d.knocksOf({ pseudonym: q("pseudonym") ?? bodyAnd(body, "pseudonym"), limit: page.limit, after: page.after }),
    pulledknocks: () => d.pulledKnocksOf(q("capture") ?? bodyAnd(body, "captureSha")),
  };
}

/* R26 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
/**
 * R26: one declared op: its classes, weight and description, and the fields its arm reads.
 * @typedef {{classes: string[] | null, machineClasses?: string[], mutating: boolean, weight: string, description: string,
 *   fields: {accepts: string[], requires: Array<string | string[]>}}} DeclaredOp
 */
/** @type {Readonly<{knock: DeclaredOp, inboxlist: DeclaredOp, inboxget: DeclaredOp, doorbelltally: DeclaredOp,
 *   pulledknocks: DeclaredOp, knocksof: DeclaredOp, inboxpull: DeclaredOp, inboxresolve: DeclaredOp}>} */
export const DECLARED_OPS = Object.freeze({
  knock: { classes: null, mutating: true, weight: "credential", description: localize("doorbell.declared.knock", "an unauthenticated request to be let in"),
    fields: { accepts: ["content","contentB64","note","contact","knockerSecret","generateSecret","fileName","mediaType"], requires: [] } },
  inboxlist: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("doorbell.declared.inboxlist", "read: the knocks in the inbox, newest first, bounded and paged, sortable by received time, status, secret or project; never a contact in a pulled document; writes nothing"),
    fields: { accepts: ["status","sort","dir","limit","after"], requires: [] } },
  inboxget: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("doorbell.declared.inboxget", "read: one knock in the inbox, keyed by knock id; writes nothing"),
    fields: { accepts: ["id"], requires: ["id"] } },
  doorbelltally: { classes: ["admin","member"], machineClasses: [], mutating: false, weight: "read", description: localize("doorbell.declared.doorbelltally", "read: the doorbell's count-only tally of knocks it turned away, by day, for a member session only; holds no address, time or content, and writes nothing"),
    fields: { accepts: [], requires: [] } },
  pulledknocks: { classes: ["admin","member"], machineClasses: [], mutating: false, weight: "read", description: localize("doorbell.declared.pulledknocks", "read: the knocks pulled into one capture, keyed by capture sha, never a contact; writes nothing"),
    fields: { accepts: ["capture","captureSha"], requires: [] } },
  knocksof: { classes: ["admin","member"], machineClasses: [], mutating: false, weight: "read", description: localize("doorbell.declared.knocksof", "read: the knocks that presented the same knocker secret, keyed by pseudonym, oldest first, with the continuity sentence and never an identity; writes nothing"),
    fields: { accepts: ["pseudonym","limit","after"], requires: ["pseudonym"] } },
  inboxpull: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "reversible", description: localize("doorbell.declared.inboxpull", "knock-directed: a member pulls one knock into the record, keyed by knock id: its bytes held under their own digest, a doorbell receipt written and the knock marked pulled; reached from the inbox, never beside a bundle"),
    fields: { accepts: ["knockId","id"], requires: [["knockId","id"]] } },
  inboxresolve: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("doorbell.declared.inboxresolve", "inbox disposition, keyed by knock id, with the member's reason on every arm (doorbell R3, RESOLVE_NO_REASON): sets a knock aside or back to new, and its `pulled` arm is the pull, a filing act that answers as op=inboxpull does (doorbell R3, R13)"),
    fields: { accepts: ["knockId","status","reason"], requires: ["knockId","status","reason"] } },
});
