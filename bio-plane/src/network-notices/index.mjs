/* network-notices — "working on" notices (requirements: `build/requirements/network-notices.md`; DEC-111, K1019, K1031,
 * K1100; BOB's rulings on the draft, K1114 (c), K1115, K1119).
 *
 * A project's owner tells the network that the group is working on something. The notice is prepared from a real
 * project and signed in the browser by the owner (`NS_NOTICE`), as a case is: prepare, sign, post (R1–R6). The copy
 * then states, signed with its own instance key (attestation R5), what the owner cannot honestly assert alone: the
 * activity level, re-signed monthly, the cases the project has published, the seals opened, and the closing or lapse
 * (R7–R13). Every week it seals each project's member acts under one independent timestamp (R14–R16) and opens the
 * seals touching a case when the case is published (R17, R18). It serves the group's public signing keys, without
 * names (R21). It sends nothing anywhere but the timestamp requests (R30), and no answer names a member (R25).
 *
 * A NEW MODULE (T23, layer 8). REACHED as `networkNoticesOf(host, deps)` (K61): one instance per host. At creation it
 * creates its tables and declares them to record-core's purge (whole store only, R26). A notice id is recorded in
 * record-core's opaque-id ledger by the post that publishes it (R4), so no boot-time mint seed is registered.
 * `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record        `transact`, `mintOpaqueId`, `recordOpaqueId` (R75), `manifestEntry`, `declarePurge`; the `bundles`
 *                 and `manifest` read contract (its R37) for the member acts (R8) and a project's creation.
 *   membership    `sight` (R44), `existenceAct` (R77), `isProjectOwner` (R54), `ownsAnyProject` (R67),
 *                 `positionalMember` (R76).
 *   credentials   `attestingKeys` (R11), `signerList` (R8, with `status_at`, its R21).
 *   promotion     the fact `producingGroup` (its R40).
 *   attestation   `instanceSign`, `instanceKeys` (its R5), `instanceKeyBound` (its R6): the instance key of its R4,
 *                 handed in by the composition (`instanceStatement`, its R5, is imported by name).
 *   projectStage  `projectStage` (its R1, R2), for `closed`.
 *   publication   `caseCitedParts` (R41); its tables `cases`, `published_cases`, `published_case_members`,
 *                 `published_bundles`, `case_documents` under its R40.
 *   publicRead    `registerPublicReads` (its R18): this module's three credential-free reads, registered at start.
 *   docket        `docketSigners` (its R5): the keys that signed a public docket entry, for R21 (N520).
 *   governor      `{admit, report}` for `governedFetch` (host-governor R15), the timestamp authorities' pacing.
 *   fetch         the outbound fetch, used for the timestamp authorities alone (R30).
 *   now           the clock, milliseconds (default `env.BIO_NOW_MS`, else the wall clock).
 *
 * The words of the ceremony (the warning, the caution, "others welcome", the levels' presentation) are the UX design
 * stream's (K1031 (5)); this module carries a code and a plain statement of meaning, never their final words.
 * No place is named here (R29). */

import { recordOf, stampInstant, bundlesRowOf, manifestRowOf } from "../record-core/index.mjs";
import { membershipOf, noSuchProject } from "../membership/index.mjs";
import { credentialsOf } from "../credentials/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { attestationOf, instanceStatement } from "../attestation/index.mjs";
import { projectStageOf } from "../project-stage/index.mjs";
import { publicationOf } from "../publication/index.mjs";
import { publicReadOf } from "../public-read/index.mjs";
import { docketOf } from "../docket/index.mjs";
import { governorOf, governedFetch } from "../host-governor/index.mjs";
import { verifySshsig, NS_NOTICE, noticeStatement } from "../sshsig.mjs";
import { timestampRequest, parseTimestampResponse, TSA_ENDPOINTS, TSA_CONTENT_TYPE, TSA_ACCEPT } from "../tsa.mjs";
import { isMachineIdentity } from "../record-grammar/actors.mjs";
import { canonicalJson } from "../record-grammar/json.mjs";
import { sha256HexSync, createSha256 } from "../record-grammar/sha256.mjs";
import { parseFrontmatter } from "../record-grammar/frontmatter.mjs";
import { NETWORK_NOTICE_CHECKS, rowOf } from "./checks.mjs";
import { NETWORK_NOTICES_TABLES, migrateNetworkNotices } from "./schema.mjs";
import {
  DAY_MS, WEEK_MS, weekStartOf, weekLabel, weekStartFromLabel, dateOf, parseDate, ACTIVITY_WINDOW, ACTIVITY_METHOD,
  ACTIVITY_METHOD_VERSION, ACTIVITY_METHOD_EARLIER_LABELS, levelOf, SEAL_SLOTS, WEEK_SLOTS, SEAL_METHOD, leafHash,
  weekLeafHash, slotsFor, randomHex, randomPositions, treeOf, rootOf, pathOf, verifyOpening, OPENING_FORMAT,
} from "./seals.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** @import { RecordCore, SqlHandle, SqlValue, Row, RecordStorage, JsonValue } from '../record-core/index.mjs' */
/** @import { Membership } from '../membership/index.mjs' */
/** @import { Credentials, AttestingKey } from '../credentials/index.mjs' */
/** @import { FactAnswer } from '../promotion/index.mjs' */
/** @import { Attestation, InstanceKey } from '../attestation/index.mjs' */
/** @import { ProjectStage } from '../project-stage/index.mjs' */
/** @import { Publication } from '../publication/index.mjs' */
/** @import { PublicRead } from '../public-read/index.mjs' */
/** @import { Docket } from '../docket/index.mjs' */
/** @import { FetchGovernor, FetchInit } from '../host-governor/index.mjs' */
/** @import { SealLeaf, Opening, OpeningVerdict } from './seals.mjs' */
/** @import { NoticeCheckRow } from './checks.mjs' */

/* ---------------------------------------------------------------- the kinds this module states */

/** The storage this module's tables are in: record-core's, with its `sql`.
 * @typedef {RecordStorage & {sql: SqlHandle}} NoticesStorage */
/** The host one instance serves (K61): its storage and, where it has them, its bindings.
 * @typedef {{storage: NoticesStorage, env?: NoticesEnv | null}} NoticesHost */
/** The instance's bindings this module reads: `BIO_NOW_MS` (the clock in tests) and `VERSION` (R15's user agent).
 * @typedef {{readonly BIO_NOW_MS?: unknown, readonly VERSION?: unknown, readonly [binding: string]: unknown}} NoticesEnv */
/** promotion's facts, as this module asks them (its R40's `producingGroup`).
 * @typedef {{fact: (name: unknown, ...args: unknown[]) => FactAnswer}} NoticesPromotion */
/** The outbound fetch, used for the timestamp authorities alone (R30).
 * @typedef {(url: string, init: TsaFetchInit) => Promise<Response>} NoticesFetch */
/** What a timestamp request is fetched with (R15): what host-governor hands the fetch, with the request.
 * @typedef {FetchInit & {method: "POST", body: Uint8Array, headers: {"content-type": string, accept: string}}} TsaFetchInit */
/**
 * What `networkNoticesOf` and the class read; each module is reached through its factory on the same host unless given.
 * @typedef {Object} NetworkNoticesDeps
 * @property {NoticesStorage} [storage]
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {Credentials} [credentials]
 * @property {NoticesPromotion} [promotion]
 * @property {Attestation} [attestation]
 * @property {ProjectStage} [projectStage]
 * @property {Publication} [publication]
 * @property {PublicRead} [publicRead]
 * @property {Docket} [docket]
 * @property {FetchGovernor} [governor]
 * @property {NoticesFetch} [fetch]
 * @property {(() => unknown) | null} [now] the clock, milliseconds
 * @property {NoticesEnv | null} [env]
 */
/** The class's own settings: the deps, the host and the storage, record and membership it is built over.
 * @typedef {NetworkNoticesDeps & {storage: NoticesStorage, record: RecordCore, membership: Membership, host?: NoticesHost | null}} NetworkNoticesInit */

/* This module's own rows (its tables, `schema.mjs`), each decoded where it is read back (R2). */
/** @typedef {{notice_id: string, project: string, opened_at: string}} NoticeRow */
/** @typedef {{notice_id: string, revision: number, digest: string, json: string, status: string, signature: string, signer_key: string, published_at: string}} RevisionRow */
/** @typedef {{seq: number, notice_id: string, kind: string, ref: string, as_of: string, level: string, status: string, json: string, digest: string, signature: string, key_id: string, published_at: string}} AttestationRow */
/** @typedef {{month: string, at: string}} MissRow */
/** @typedef {{project: string, week: string, seal: string, size: number, secret: string, position: number}} WeekSealRow */
/** @typedef {{project: string, week: string, position: number, bundle_id: string, digest: string, operation: string, at: string, salt: string}} WeekLeafRow */
/** @typedef {{week: string, root: string | null, size: number | null, secret: string | null, response: string | null, token_sha: string | null, untimestamped: number, attempts: string | null, sealed_at: string}} WeekRootRow */
/* The fields of record-core's `manifest` and `bundles` rows (its R37) this module joins, each read by record-core's own
   reader (`manifestRowOf`, `bundlesRowOf`). */
/** @typedef {{bundle_id: string, snap_key: string, kind: string | null, base: string | null, author: string | null, created: string, writer: string | null, operation: string | null}} ManifestActRow */
/** @typedef {{created: string, author: string | null, writer: string | null, bundle_id: string, object_type: string, project: string | null}} SealActRow */

/* What the module answers. */
/** R1, R4 (DEC-49): a refusal of this module's own, with its row; or one another module answered, as it came.
 * @typedef {{ok: false, reason: string, detail?: string, code?: unknown, check?: string, translation?: string, readonly [field: string]: unknown}} NoticeRefusal */
/** R2: no notice id could be drawn. @typedef {{ok: false, reason: "MINT_EXHAUSTED", detail: string}} MintExhausted */
/** R1–R6, R11: what `prepareNotice` is asked; any value may stand in each, R1 refusing one that is not as it says.
 * @typedef {{project?: unknown, notice?: unknown, wording?: unknown, body?: unknown, matter?: unknown, since?: unknown, collaborate?: unknown, handoff?: unknown, final?: unknown, viewer?: unknown, by?: unknown}} PrepareArgs */
/** R1, R4: every refusal this module's acts answer. @typedef {NoticeRefusal | RequiredRefusal | MintExhausted} Refused */
/** R1–R3: what `prepareNotice` answers. @typedef {Prepared | Refused} PrepareAnswer */
/** R4, R5: what `postNotice` answers. @typedef {Posted | NoticeRefusal | RequiredRefusal} PostAnswer */
/** R4: what `postNotice` is asked. @typedef {{digest?: unknown, signature?: unknown, acknowledged?: unknown, by?: unknown, viewer?: unknown}} PostArgs */
/** The required-argument refusal. @typedef {{ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op: string, argument: string, shape: string, status: 400, detail: string}} RequiredRefusal */
/** R2: the outward-act warning, as a code and its meaning. @typedef {{readonly code: string, readonly meaning: string}} OutwardWarning */
/**
 * R3: a revision, exactly these fields.
 * @typedef {Object} Revision
 * @property {string} format
 * @property {string} group
 * @property {string} notice
 * @property {number} revision
 * @property {string | null} previous
 * @property {string} wording
 * @property {string} [body]
 * @property {string} [matter]
 * @property {string} since
 * @property {string} posted
 * @property {boolean} collaborate
 * @property {string} [doorbell]
 * @property {"open" | "stopped"} status
 * @property {string} [handoff]
 * @property {string} others_welcome
 */
/** R2: what `prepareNotice` answers. @typedef {{ok: true, revision: string, digest: string, statement: string, warning: OutwardWarning, caution: string | null, expires: string}} Prepared */
/** R9: the activity. @typedef {{level: string, weeks_counted: number, window: number, as_of: string, method: string}} Activity */
/** R12: a seal as an attestation names it. @typedef {{week: string, seal: string, timestamp_sha: string | null, untimestamped: boolean}} AttestedSeal */
/** R12: a case edition, or an opening, as an attestation names it. @typedef {{case: string, edition: number}} CaseRef */
/** @typedef {{case: string, edition: number, week: string}} OpeningRef */
/**
 * R12: an attestation, exactly these fields.
 * @typedef {Object} AttestationJson
 * @property {string} format
 * @property {string | null} group
 * @property {string} notice
 * @property {string} as_of
 * @property {string} kind
 * @property {string | null} revision
 * @property {string} status
 * @property {Activity} activity
 * @property {CaseRef[]} cases
 * @property {AttestedSeal[]} seals
 * @property {OpeningRef[]} openings
 */
/** R5: what `postNotice` answers. @typedef {{ok: true, notice: string, revision: number, published_at: string, attestation: {kind: "posted", as_of: string, digest: string, json: AttestationJson}}} Posted */
/** R10: what `activityMethod` answers. @typedef {{ok: true, method: typeof ACTIVITY_METHOD, version: string, earlier_labels: readonly string[]}} MethodAnswer */
/** An attestation issued by a tick. @typedef {{kind: string, notice: string, as_of: string, level: string, missed?: undefined}} Issued */
/** R12, R13, R17: what `attestTick` answers.
 * @typedef {{ok: true, monthly: Issued[], missed: {notice: string, month: string}[], closed: string[], lapsed: string[], openings: {case: string, edition: number, weeks: string[]}[]}} AttestTicked */
/** R15: one try of one authority. @typedef {{service: string, attempted: string, ok: boolean, note?: string}} TsaAttempt */
/** R14, R15: what `sealTick` answers. @typedef {{ok: true, sealed: {week: string, projects: number, timestamped: boolean}[]}} SealTicked */
/** R17: what `openSeals` answers when there is nothing to open.
 * @typedef {{ok: false, reason: "NO_PUBLISHED_EDITION", case: string | null, edition: number | null, kept: boolean, detail: string}} NothingToOpen */
/** R17: what `openSeals` answers. @typedef {{ok: true, case: string, edition: number, project: string, opened: string[], attestation: Issued | null}} Opened */
/** R31: one op as this module declares it. @typedef {{classes: string[], machineClasses: string[], mutating: boolean, weight: string, description: string, fields: {accepts: string[], requires: string[]}}} DeclaredOp */
/** K3: the member ops this module serves, each run with nothing.
 * @typedef {{noticeprepare: () => Promise<PrepareAnswer>, noticepost: () => Promise<PostAnswer>, notices: () => MemberNotices | NoticeRefusal | RequiredRefusal, directorysubmission: () => Submission | RequiredRefusal}} NoticesOps */
/** public-read R18 (K1150): the credential-free reads, each with the parameters it declares.
 * @typedef {{activitymethod: {read: () => MethodAnswer, params: string[]}, noticespublic: {read: (a: {readonly after?: unknown, readonly limit?: unknown}) => PublicPage, params: string[]}, groupkeyspublic: {read: () => GroupKeys, params: string[]}}} NoticesPublicReads */
/** scheduler R5: a consumer, `{due, wake, tick}`, each asked with the instant.
 * @template T @typedef {{due: (now: unknown) => number | null, wake: (now: unknown) => number | null, tick: (now: unknown) => Promise<T>}} NoticesConsumer */
/** R20: one item of the public feed.
 * @typedef {{type: "revision", notice: string, revision: number, digest: string, json: Revision, signature: string, published_at: string}
 *   | {type: "attestation", notice: string, kind: string, digest: string, json: AttestationJson, signature: {instance_signature: string, key_id: string}, published_at: string, openings: Opening[]}} PublicItem */
/** R20: what `noticesPublic` answers. @typedef {{ok: true, items: PublicItem[], limit: number, truncated: boolean, next: string | null}} PublicPage */
/** R21: an owner's key, as the public reads it. @typedef {{key: string, status: "attests" | "revoked", revoked_on?: string | null, first_listed: string | null}} OwnerKey */
/** R21: a key of the group's own Civicsmith. @typedef {{key_id: string, public_key: string, first_used: string, label: string}} CopyKey */
/** R21: what `groupKeysPublic` answers. @typedef {{ok: true, group: string | null, owners: OwnerKey[], copy: CopyKey[]}} GroupKeys */
/** R22: an attestation as a member reads it. @typedef {{kind: string, as_of: string, digest: string, json: unknown, published_at: string}} MemberAttestation */
/**
 * R22: one notice as a member reads it.
 * @typedef {Object} MemberNotice
 * @property {string} notice
 * @property {string} status
 * @property {string} opened_at
 * @property {{revision: number, digest: string, json: Revision, published_at: string}[]} revisions
 * @property {MemberAttestation[]} attestations
 * @property {{level: string, as_of: string} | null} level
 * @property {string | null} next_monthly
 * @property {string | null} lapse_date
 * @property {MissRow[]} missed_monthlies
 */
/** R22: what `noticesOf` answers. @typedef {{ok: true, project: string, notices: MemberNotice[], sealed_weeks: {week: string, seal: string, timestamped: boolean}[], methodVersion: string}} MemberNotices */
/** R23: what `directorySubmission` answers.
 * @typedef {{ok: true, group: string | null, case: string, edition: number, link: string, title: string | null, summary: string | null, sends: string}
 *   | {ok: false, reason: "NO_PUBLISHED_EDITION", case: string, edition: number | null, detail: string}} Submission */

export { NETWORK_NOTICE_CHECKS } from "./checks.mjs";
export { NETWORK_NOTICES_SCHEMA, NETWORK_NOTICES_TABLES } from "./schema.mjs";
export {
  weekStartOf, weekLabel, ACTIVITY_WINDOW, ACTIVITY_LEVELS, ACTIVITY_METHOD, ACTIVITY_METHOD_VERSION,
  ACTIVITY_METHOD_EARLIER_LABELS, levelOf,
  SEAL_SLOTS, WEEK_SLOTS, SEAL_METHOD, leafHash, nodeHash, weekLeafHash, climb, verifyOpening,
} from "./seals.mjs";

/* ---------------------------------------------------------------- the formats and bounds (R2, R3, R12) */

/* R3, R12, R17 (DEC-124, K1365): a new record carries the Civicsmith label. One published before T31 keeps its bytes and
   its earlier label, and every reader accepts both, forever, as the same format; a notice's revisions may hold both,
   each `previous` being the prior revision's digest over its own stored bytes. Each list holds the current label first. */
export const NOTICE_FORMAT = "civicsmith-working-on/1";
export const NOTICE_FORMATS = Object.freeze([NOTICE_FORMAT, "civicos-working-on/1"]);
export const ATTESTATION_FORMAT = "civicsmith-working-on-attestation/1";
export const ATTESTATION_FORMATS = Object.freeze([ATTESTATION_FORMAT, "civicos-working-on-attestation/1"]);
export { OPENING_FORMAT, OPENING_FORMATS } from "./seals.mjs";
/** K1115: the prefix notice ids are minted under (`mintOpaqueId`); never a project's id. */
export const NOTICE_ID_PREFIX = "NOTE";
export const WORDING_MAX = 280;            // R1
export const SUBJECT_MAX = 120;            // R1: `body` and `matter`
export const HANDOFF_MAX = 280;            // R1, R11
export const PREPARED_TTL_MS = 60 * 60 * 1000;   // R2: `expires`
export const PUBLIC_LIMIT = 200;           // R20
export const PUBLIC_LIMIT_MAX = 1000;      // R20
export const ATTESTATION_KINDS = Object.freeze(["posted", "monthly", "published", "closed", "lapsed"]);
export const NOTICE_STATUSES = Object.freeze(["open", "stopped", "closed", "lapsed"]);
/** R3: the doorbell's path relative to the group's public address (`capture`'s knock, its R32: `op=knock`). */
export const DOORBELL_PATH = "?op=knock";
/** R3: the fixed sentence every revision carries. Its final words are the UX design stream's (K1031). */
export const OTHERS_WELCOME = word("network-notices.others_working_welcome");
/** R2: the outward-act warning, as a code and its meaning; its words are the UX design stream's (K1031 (5)). */
/** @type {OutwardWarning} */
export const OUTWARD_ACT_WARNING = Object.freeze({
  code: "outward_act",
  meaning: word("network-notices.public_including_anyone"),
});
/** R2 (K1031 (4)): the caution's code; it never refuses, and its words are the UX design stream's. */
export const CAUTION_TWO_OPEN = "two_open_without_published_work";
/** R21: how the keys of the group's own Civicsmith are labelled. The public reads it with no credential, so it says
 *  "this group's Civicsmith", never "your group's" nor "this copy" (DEC-149, K1821, K1833). */
export const COPY_KEY_LABEL = word("network-notices.group_civicsmith_key");
/** R1, R4: the detail of NOTICE_NO_INSTANCE_KEY, read by key where the list holds it (setup-words R13, R14). */
export const NO_INSTANCE_KEY_DETAIL = localize("network-notices.index.no_instance_key_detail", "your team's Civicsmith holds no signing key of its own, and a notice is never published without its signed level");

/** @type {(v: unknown) => string | null} */
const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
/* R15: the user agent the timestamp requests carry, naming the product (DEC-124). */
/** @type {(version: unknown) => string} */
const tsaUserAgent = (version) => `Civicsmith/${str(version) || "0"} (working-on seal)`;
const WELL_FORMED = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
/** @type {(v: unknown, max: number) => v is string} */
const oneLine = (v, max) => typeof v === "string" && !!v.trim() && v.length <= max && !/[\n\r]/.test(v) && !WELL_FORMED.test(v);
/** A list, its items read one by one as they are. @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** R8: a member act's fields, from a row of record-core's `manifest` its reader read (its R37).
 * @param {Row} row @returns {ManifestActRow} */
const actOf = (row) => {
  const m = manifestRowOf(row) ?? {};
  return { bundle_id: m.bundle_id ?? "", snap_key: m.snap_key ?? "", kind: m.kind ?? null, base: m.base ?? null,
           author: m.author ?? null, created: m.created ?? "", writer: m.writer ?? null, operation: m.operation ?? null };
};
/** R14: a sealed act's fields, from a row of record-core's `manifest` joined to `bundles`, each read by its reader (R37).
 * @param {Row} row @returns {SealActRow} */
const sealActOf = (row) => {
  const m = manifestRowOf(row) ?? {}, b = bundlesRowOf(row) ?? {};
  return { created: m.created ?? "", author: m.author ?? null, writer: m.writer ?? null, bundle_id: b.bundle_id ?? "",
           object_type: b.object_type ?? "", project: b.project ?? null };
};
/** R14: one file a manifest entry lists (record-core R42): a `ManifestFile`, or a bare path name in an older entry.
 * @param {JsonValue} f @returns {{name: JsonValue | undefined, sha256: JsonValue | undefined} | null} */
const entryFileOf = (f) => (typeof f === "string" ? { name: f, sha256: null }
  : f && typeof f === "object" && !Array.isArray(f) ? { name: f["name"], sha256: f["sha256"] } : null);
/** @type {(s: string) => unknown} */
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
/** @type {(v: unknown, dflt: number, max: number) => number} */
const clamp = (v, dflt, max) => { const n = Math.floor(Number(v)); return v != null && v !== "" && Number.isFinite(n) ? Math.min(Math.max(n, 1), max) : dflt; };
/** @type {(v: unknown) => boolean} */
const yes = (v) => v === true || v === "true" || v === "1" || v === 1;
const te = new TextEncoder(), td = new TextDecoder();
/** @type {(bytes: Uint8Array) => string} */
const b64 = (bytes) => { let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
/** @type {(k: unknown) => string | null} */
const keyB64Of = (k) => { const s = str(k); if (!s) return null; const p = s.split(/\s+/); return (p.length > 1 && /^ssh-/.test(p[0] ?? "") ? p[1] : p[0]) ?? null; /* `split` answers one part at least */ };
/** @type {(ms: number) => string} */
const monthOf = (ms) => dateOf(ms).slice(0, 7);
/** @type {(ms: number) => number} */
const monthStartOf = (ms) => { const d = new Date(Number(ms)); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); };
/** @type {(ms: number) => number} */
const nextMonthStart = (ms) => { const d = new Date(Number(ms)); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); };

/** DEC-49: a refusal of this module's own carries its code, its row and the member's translation; one another module
 *  answered (membership's `noSuchProject`) passes through as it came; any other answer is handed back as it is.
 * @template T @param {T} r @returns {T | (T & {code: unknown, check: string, translation: string})} */
export function withRow(r) {
  if (!r || typeof r !== "object") return r;
  /** @type {{readonly ok?: unknown, readonly reason?: unknown, readonly check?: unknown, readonly code?: unknown}} */
  const a = r;
  if (a.ok !== false || typeof a.reason !== "string" || a.check) return r;
  const row = rowOf(a.reason);
  return row ? { ...r, code: a.code ?? a.reason, check: row.check, translation: row.translation } : r;
}
/** @type {(code: string, detail: string, extra?: {readonly [field: string]: unknown}) => NoticeRefusal} */
const refuse = (code, detail, extra) => withRow({ ok: false, reason: code, detail, ...(extra || {}) });
/** @type {(op: string, argument: string, shape: string) => RequiredRefusal} */
const required = (op, argument, shape) => ({
  ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, status: 400,
  detail: `op=${op} needs '${argument}' in the shape ${shape}, and this request carried none the operation could use. `
    + "Nothing was published." });

export class NetworkNotices {
  /** R2, R4: prepared answers, by member and digest, kept in memory: prepare writes nothing.
   * @type {Map<string, {answer: Prepared, expiresMs: number, pid: string, nid: string, n: number, revision: Revision, text: string, digest: string, final: unknown, firstRevision: boolean}>} */
  #held = new Map(/** @type {[string, {answer: Prepared, expiresMs: number, pid: string, nid: string, n: number, revision: Revision, text: string, digest: string, final: unknown, firstRevision: boolean}][]} */ ([]));
  /** R2: the notice id a first revision of a project would take, per UTC day. @type {Map<string, {day: string, id: string}>} */
  #reserved = new Map(/** @type {[string, {day: string, id: string}][]} */ ([]));
  /** the day the attestation tick last looked for closed projects @type {string | null} */
  #closedCheckDay = null;
  /** @type {NetworkNoticesDeps & {host: NoticesHost | null}} */
  #deps;
  /** The answer public-read gave this module's registration (K1150), kept so a refused one is seen. @type {unknown} */
  publicReadsRegistration;

  /** @param {NetworkNoticesInit} init */
  constructor({ storage, record, membership, host = null, env = null, now = null, ...deps }) {
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    /** @type {NoticesEnv} */
    this.env = env && typeof env === "object" ? env : {};
    /** @type {(() => unknown) | null} */
    this.now = typeof now === "function" ? now : null;
    this.#deps = { host, ...deps };
  }

  /* The host each module is made on when no test passed its own; with none, its factory refuses as before. */
  /** @returns {NoticesHost} */
  #host() { return /** @type {NoticesHost} a factory reads a missing host and throws, as it did */ (this.#deps.host); }
  /* The modules reached lazily: each is created on the same host on first use, unless a test passed its own. */
  /** @returns {Credentials} */
  get credentials() { return this.#deps.credentials ||= credentialsOf(this.#host(), { record: this.record, membership: this.membership }); }
  /** @returns {NoticesPromotion} */
  get promotion() { return this.#deps.promotion ||= promotionOf(this.#host(), { record: this.record, membership: this.membership }); }
  /** @returns {Attestation} */
  get attestation() { return this.#deps.attestation ||= attestationOf(this.#host(), { record: this.record }); }
  /** @returns {ProjectStage} */
  get stage() { return this.#deps.projectStage ||= projectStageOf(this.#host(), { record: this.record, membership: this.membership }); }
  /** @returns {Publication} */
  get publication() { return this.#deps.publication ||= publicationOf(this.#host(), { record: this.record, membership: this.membership }); }
  /** @returns {Docket} */
  get docket() { return this.#deps.docket ||= docketOf(this.#host(), { record: this.record, membership: this.membership }); }
  /** @returns {FetchGovernor} */
  get governor() {
    if (this.#deps.governor === undefined) {
      const g = governorOf(this.#host(), { env: this.env });
      this.#deps.governor = { admit: (q) => g.governorAdmit(q), report: (q) => g.governorReport(q) };
    }
    return this.#deps.governor;
  }
  /** @returns {NoticesFetch} */
  get fetch() { return this.#deps.fetch || ((u, i) => globalThis.fetch(u, i)); }

  /** @returns {void} */
  migrate() { migrateNetworkNotices(this.sql); }

  /** @param {string} q @param {...SqlValue} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...SqlValue} a @returns {Row | null} */
  #one(q, ...a) { for (const r of this.sql.exec(q, ...a)) return r; return null; }
  /** @template T @template D @param {() => T} fn @param {D} dflt @returns {T | D} */
  #call(fn, dflt) { try { return fn(); } catch { return dflt; } }
  /** @template T @param {() => T} fn @returns {T | null} */
  #try(fn) { try { return fn(); } catch { return null; } }
  /** @returns {number} */
  #nowMs() {
    if (this.now) { const n = Number(this.now()); if (Number.isFinite(n) && n >= 0) return n; }
    const v = Number(this.env.BIO_NOW_MS);
    return Number.isFinite(v) && v >= 0 ? v : Date.now();
  }
  /** @param {number} [ms] @returns {string} */
  #stamp(ms = this.#nowMs()) { return stampInstant("second", ms); }

  /* ================================================================ facts read from neighbours */

  /** @param {unknown} identity @returns {string | null} */
  #member(identity) {
    if (!str(identity) || isMachineIdentity(identity)) return null;
    return this.#try(() => this.membership.positionalMember(null, String(identity).trim()));
  }
  /** @returns {string | null} */
  #slug() {
    const f = this.#try(() => this.promotion.fact("producingGroup"));
    return f && f.ok && str(f.value) ? str(f.value) : null;
  }
  /** @param {string} pid @returns {boolean} */
  #isProject(pid) { return bundlesRowOf(this.#try(() => this.#one(`SELECT object_type FROM bundles WHERE bundle_id=?`, pid)))?.object_type === "project"; }
  /* project-stage R2's `closed`, read as the internal caller with a machine viewer, which sees every project, hidden ones
     included (D54, K2442): the founder's viewer no longer sees a hidden project it is not in. */
  /** @param {string} pid @returns {boolean} */
  #closed(pid) {
    const r = this.#try(() => this.stage.projectStage({ project: pid, viewer: "class:daemon" }));
    return !!r && r.ok === true && r.stage === "closed";
  }
  /* The UTC date of the first entry in the project's history (R1, R27). */
  /** @param {string} pid @returns {string | null} */
  #createdDate(pid) {
    /* record-core's `manifest.created` (its R37), read by its reader; a project with no entry has none */
    const r = manifestRowOf(this.#one(`SELECT MIN(created) AS created FROM manifest WHERE bundle_id=? HAVING COUNT(*) > 0`, pid));
    const ms = r && r.created ? Date.parse(r.created) : NaN;
    return Number.isFinite(ms) ? dateOf(ms) : null;
  }
  /* R1: whether the instance key is bound, asked of attestation R6, which signs nothing, so no key's `first_used` is
     set before its first real statement. */
  /** @returns {Promise<boolean>} */
  async #keyBound() {
    try { return (await this.attestation.instanceKeyBound()) === true; } catch { return false; }
  }
  /** @returns {boolean} */
  #anyPublishedEdition() {
    return !!this.#try(() => this.#one(`SELECT 1 AS x FROM published_cases WHERE ratified_at IS NOT NULL LIMIT 1`));
  }

  /* ================================================================ notices and their state */

  /** @param {unknown} nid @returns {NoticeRow | null} */
  #notice(nid) { return typeof nid === "string" ? /** @type {NoticeRow | null} its own table */ (this.#one(`SELECT * FROM nn_notices WHERE notice_id=?`, nid)) : null; }
  /** @returns {NoticeRow[]} */
  #allNotices() { return /** @type {NoticeRow[]} its own table */ (this.#rows(`SELECT * FROM nn_notices`)); }
  /** @param {string} pid @returns {NoticeRow[]} */
  #noticesOfProject(pid) { return /** @type {NoticeRow[]} its own table */ (this.#rows(`SELECT * FROM nn_notices WHERE project=? ORDER BY opened_at, rowid`, pid)); }
  /** @param {string} nid @returns {RevisionRow | null} */
  #latestRevision(nid) { return /** @type {RevisionRow | null} its own table */ (this.#one(`SELECT * FROM nn_revisions WHERE notice_id=? ORDER BY revision DESC LIMIT 1`, nid)); }
  /** @param {string} nid @returns {RevisionRow[]} */
  #revisions(nid) { return /** @type {RevisionRow[]} its own table */ (this.#rows(`SELECT * FROM nn_revisions WHERE notice_id=? ORDER BY revision`, nid)); }
  /* R11, R12: a stopped revision makes the notice stopped; else a closed or lapsed attestation; else open. */
  /** @param {string} nid @returns {string} */
  #status(nid) {
    const rev = this.#latestRevision(nid);
    if (rev && rev.status === "stopped") return "stopped";
    const end = /** @type {{kind: string} | null} its own table */ (this.#one(`SELECT kind FROM nn_attestations WHERE notice_id=? AND kind IN ('closed','lapsed') ORDER BY seq LIMIT 1`, nid));
    return end ? end.kind : "open";
  }
  /** @param {string} pid @returns {NoticeRow | null} */
  #openNotice(pid) { return this.#noticesOfProject(pid).reverse().find((n) => this.#status(n.notice_id) === "open") || null; }
  /** @param {string | null} [except] @returns {number} */
  #openCount(except = null) {
    return this.#allNotices().filter((n) => n.notice_id !== except && this.#status(n.notice_id) === "open").length;
  }

  /* ================================================================ R1: the refusals, in order */

  /* R1, R22: a project absent or invisible to `viewer` is membership's `noSuchProject`; a discoverable one `viewer`
     sees only at existence is membership's C-70.1 (`existenceAct`, its R77; REC-149 (a)), asked first, as membership
     asks it before its own absent answer; null when `viewer` sees the project whole. */
  /** @param {string} pid @param {unknown} viewer @returns {NoticeRefusal | null} */
  #sightRefusal(pid, viewer) {
    if (!this.#isProject(pid)) return noSuchProject(pid);
    const existence = this.#try(() => this.membership.existenceAct(pid, viewer));
    if (existence && existence.ok === false) return existence;
    return this.#try(() => this.membership.sight(pid, viewer)) === "full" ? null : noSuchProject(pid);
  }

  /* R1's caller refusals (the project, the caller, the owner, closed, the slug, the key), in R1's order. `ctx` answers
     the project, the member and the slug. */
  /** @param {{project: unknown, by: unknown, viewer: unknown, final: unknown, notice: unknown}} ask @param {string} op
   *  @returns {Promise<{refusal: NoticeRefusal | RequiredRefusal, pid?: undefined, member?: undefined, slug?: undefined} | {refusal?: undefined, pid: string, member: string, slug: string}>} */
  async #callerRefusal({ project, by, viewer, final, notice }, op) {
    const pid = str(project);
    if (!pid) return { refusal: required(op, "project", "a project id") };
    const sight = this.#sightRefusal(pid, str(viewer) || str(by));
    if (sight) return { refusal: sight };
    /* DEC-49 REGION is-notice-caller */
    const member = this.#member(by);
    if (!str(by) || isMachineIdentity(by) || !member)
      return { refusal: refuse("MACHINE_CANNOT_POST_NOTICE", str(by)
        ? "a notice is prepared and posted by a member signed in as themselves, and this caller is not one"
        : "no member is named as the one acting: this call carries nobody") };
    if (!this.#call(() => this.membership.isProjectOwner(pid, member), /** @type {boolean} */ (false)))
      return { refusal: refuse("NOTICE_NOT_THE_OWNER", "only an owner of the project posts its notice", { project: pid }) };
    if (this.#closed(pid)) {
      const nid = str(notice);
      const stopping = final === "stopped" && nid && this.#notice(nid)?.project === pid
        && this.#latestRevision(nid)?.status !== "stopped" && ["open", "closed"].includes(this.#status(nid));
      if (!stopping) return { refusal: refuse("NOTICE_PROJECT_CLOSED", "the project is closed; only a stop of its open notice is taken", { project: pid }) };
    }
    const slug = this.#slug();
    if (!slug) return { refusal: refuse("NOTICE_NO_GROUP_SLUG", localize("network-notices.index.no_group_slug_detail", "no team slug is recorded, and there are no anonymous notices")) };
    if (!(await this.#keyBound()))
      return { refusal: refuse("NOTICE_NO_INSTANCE_KEY", NO_INSTANCE_KEY_DETAIL) };
    /* END DEC-49 REGION is-notice-caller */
    return { pid, member, slug };
  }

  /* R1's field refusals: wording, body, matter, handoff; `since` and its bounds (R27). */
  /** @param {{wording: unknown, body: unknown, matter: unknown, handoff: unknown, final: unknown, since: unknown}} fields
   *  @param {string} pid @param {number} todayMs
   *  @returns {{refusal: NoticeRefusal} | {refusal: null, wording: string, since: string}} the refusal, else the wording and `since` checked */
  #fieldRefusal({ wording, body, matter, handoff, final, since }, pid, todayMs) {
    /* DEC-49 REGION is-notice-fields */
    /** @type {(v: unknown, max: number) => boolean} */
    const opt = (v, max) => v === undefined || v === null || v === "" || oneLine(v, max);
    if (!oneLine(wording, WORDING_MAX) || !opt(body, SUBJECT_MAX) || !opt(matter, SUBJECT_MAX) || !opt(handoff, HANDOFF_MAX)
        || (str(handoff) && final !== "stopped"))
      return { refusal: refuse("NOTICE_WORDING_MALFORMED", `the wording is one line of 1 to ${WORDING_MAX} characters; a body or matter `
        + `one line of at most ${SUBJECT_MAX}; a handoff one line of at most ${HANDOFF_MAX}, with a stop only`) };
    const s = parseDate(since);
    /* `parseDate` reads only text, so a date it read is text */
    if (s === null || typeof since !== "string") return { refusal: refuse("NOTICE_SINCE_MALFORMED", "since is a date, YYYY-MM-DD") };
    const created = this.#createdDate(pid);
    if (created && since < created)
      return { refusal: refuse("NOTICE_SINCE_BEFORE_PROJECT", `the project was created on ${created}`, { project_created: created }) };
    if (s > todayMs) return { refusal: refuse("NOTICE_SINCE_IN_FUTURE", `since is later than today (${dateOf(todayMs)})`) };
    /* END DEC-49 REGION is-notice-fields */
    return { refusal: null, wording, since };
  }

  /* R1's last refusal and R6, R11: a first revision while a notice is open; a change to a notice that is not the
     project's open one; an earlier `since`; a change that changes nothing. Answers the notice's next revision. */
  /** @param {{notice: unknown, final: unknown, fields: {readonly [field: string]: unknown, readonly since?: unknown}}} ask @param {string} pid
   *  @returns {{refusal: NoticeRefusal, n?: undefined, previous?: undefined, prior?: undefined, nid?: undefined} | {refusal?: undefined, n: number, previous: string | null, prior: {readonly [field: string]: unknown} | null, nid: string | null}} */
  #noticeRefusal({ notice, final, fields }, pid) {
    /* DEC-49 REGION is-notice-state */
    const nid = str(notice);
    if (!nid) {
      if (final === "stopped") return { refusal: refuse("NOTICE_NOT_OPEN", "a stop names the notice it stops", { notice: null }) };
      const open = this.#openNotice(pid);
      if (open) return { refusal: refuse("NOTICE_ALREADY_OPEN", "the project already has an open notice; a change is a new revision of it",
                                         { notice: open.notice_id }) };
      return { n: 1, previous: null, prior: null, nid: null };
    }
    const n = this.#notice(nid);
    const latest = this.#noticesOfProject(pid).at(-1);
    const rev = n ? this.#latestRevision(nid) : null;
    const status = n ? this.#status(nid) : null;
    if (!n || n.project !== pid || !latest || latest.notice_id !== nid || !rev || rev.status === "stopped"
        || !(status === "open" || (status === "closed" && final === "stopped")))
      return { refusal: refuse("NOTICE_NOT_OPEN", "that notice is not this project's open notice", { notice: nid }) };
    /** @type {{readonly [field: string]: unknown, readonly since?: unknown}} the revision as this module stored it */
    const prior = /** @type {{readonly [field: string]: unknown}} its own table's JSON (R3) */ (parse(rev.json) || {});
    if (/** @type {string} */ (fields.since) < /** @type {string} */ (prior.since))
      return { refusal: refuse("NOTICE_SINCE_EARLIER", `the notice already says the work began on ${prior.since}`, { notice: nid }) };
    if (final !== "stopped" && ["wording", "body", "matter", "since", "collaborate"].every((k) => (prior[k] ?? null) === (fields[k] ?? null)))
      return { refusal: refuse("NOTICE_UNCHANGED", "the revision changes nothing the notice says", { notice: nid }) };
    /* END DEC-49 REGION is-notice-state */
    return { n: rev.revision + 1, previous: rev.digest, prior, nid };
  }

  /* R2: the notice id a first revision takes, reserved per project per UTC day so two identical prepares agree. */
  /** @param {string} pid @param {number} todayMs @returns {string | null} */
  #reserve(pid, todayMs) {
    const day = dateOf(todayMs);
    const r = this.#reserved.get(pid);
    if (r && r.day === day && !this.#notice(r.id)) return r.id;
    /* K1145: drawn in record-core R6's shape and NOT recorded: the draw runs in a transaction rolled back at once,
       which takes the id back out of record-core's ledger (its R7), so prepare writes nothing durable. The post
       records it through record-core R75 in its own transaction (R4); an id spent meanwhile answers NOTICE_STALE. */
    /** @type {string | null} */
    let id = null;
    this.record.transact(() => {
      id = this.record.mintOpaqueId(NOTICE_ID_PREFIX, day.slice(0, 4), "", (x) => !!this.#notice(x));
      return { ok: false, reason: "DRAW_ONLY" };
    });
    if (id) this.#reserved.set(pid, { day, id });
    return id;
  }

  /** R1, R2, R3, R6, R11: the revision that would be published, and nothing changed.
   * @param {PrepareArgs} [args] @returns {Promise<PrepareAnswer>} */
  async prepareNotice({ project = null, notice = null, wording = null, body = null, matter = null, since = null,
                        collaborate = false, handoff = null, final = null, viewer = null, by = null } = {}) {
    const nowMs = this.#nowMs(), todayMs = Math.floor(nowMs / DAY_MS) * DAY_MS;
    const c = await this.#callerRefusal({ project, by, viewer, final, notice }, "noticeprepare");
    if (c.refusal !== undefined) return c.refusal;
    const checked = this.#fieldRefusal({ wording, body, matter, handoff, final, since }, c.pid, todayMs);
    if (checked.refusal) return checked.refusal;
    /** @type {(v: unknown) => v is string} text with something besides spaces, as `str` reads it */
    const said = (v) => typeof v === "string" && !!v.trim();
    const fields = { wording: checked.wording, body: said(body) ? body : null, matter: said(matter) ? matter : null,
                     since: checked.since, collaborate: yes(collaborate) };
    const s = this.#noticeRefusal({ notice, final, fields }, c.pid);
    if (s.refusal !== undefined) return s.refusal;
    const nid = s.nid || this.#reserve(c.pid, todayMs);
    if (!nid) return { ok: false, reason: "MINT_EXHAUSTED", detail: "no free notice id could be drawn; nothing was published" };
    /* R3: exactly these fields; absent ones omitted; never a member's name, handle or id. */
    /** @type {Revision} */
    const revision = {
      format: NOTICE_FORMAT, group: c.slug, notice: nid, revision: s.n, previous: s.previous,
      wording: fields.wording, ...(fields.body ? { body: fields.body } : null), ...(fields.matter ? { matter: fields.matter } : null),
      since: fields.since, posted: dateOf(todayMs), collaborate: fields.collaborate,
      ...(fields.collaborate ? { doorbell: DOORBELL_PATH } : null),
      status: final === "stopped" ? "stopped" : "open",
      ...(final === "stopped" && said(handoff) ? { handoff } : null),
      others_welcome: OTHERS_WELCOME,
    };
    const text = canonicalJson(revision) ?? "";   /* a revision is a plain object, so always text */
    const digest = sha256HexSync(text);
    const key = `${c.member}\u0000${digest}`;
    const held = this.#held.get(key);
    if (held && held.expiresMs > nowMs) return held.answer;   /* R2: the same inputs answer byte for byte */
    const expiresMs = nowMs + PREPARED_TTL_MS;
    const caution = !this.#anyPublishedEdition() && this.#openCount(s.nid) >= 2 ? CAUTION_TWO_OPEN : null;
    /** @type {Prepared} */
    const answer = { ok: true, revision: text, digest, statement: td.decode(noticeStatement(nid, s.n, digest)),
                     warning: OUTWARD_ACT_WARNING, caution, expires: this.#stamp(expiresMs) };
    this.#held.set(key, { answer, expiresMs, pid: c.pid, nid, n: s.n, revision, text, digest, final, firstRevision: !s.nid });
    return answer;
  }

  /** R4, R5, R6, R11: publishes the revision `by` prepared, with its signature, and the `posted` attestation over it,
   *  in one transaction.
   * @param {PostArgs} [args] @returns {Promise<PostAnswer>} */
  async postNotice({ digest = null, signature = null, acknowledged = null, by = null, viewer = null } = {}) {
    const nowMs = this.#nowMs();
    const member = this.#member(by);
    const held = member ? this.#held.get(`${member}\u0000${str(digest)}`) : null;
    /* R4: R1's caller refusals again, at this instant; with nothing prepared, the caller's own. */
    if (!str(by) || isMachineIdentity(by) || !member) {
      /* DEC-49 REGION is-notice-caller */
      return refuse("MACHINE_CANNOT_POST_NOTICE", "a notice is posted by a member signed in as themselves");
      /* END DEC-49 REGION is-notice-caller */
    }
    if (held) {
      const c = await this.#callerRefusal({ project: held.pid, by, viewer, final: held.final, notice: held.firstRevision ? null : held.nid }, "noticepost");
      if (c.refusal !== undefined) return c.refusal;
      const st = this.#noticeRefusal({ notice: held.firstRevision ? null : held.nid, final: held.final,
                                       fields: held.revision }, held.pid);
      if (st.refusal && st.refusal.reason !== "NOTICE_UNCHANGED") return st.refusal;
    }
    /* DEC-49 REGION is-notice-post */
    if (acknowledged !== true)
      return refuse("NOTICE_WARNING_NOT_ACKNOWLEDGED", "acknowledged must be exactly true: the warning was read");
    if (!held || held.expiresMs <= nowMs)
      return refuse("NOTICE_STALE", "no prepared notice from you with this digest is held, or it has expired: prepare again");
    const keys = (this.#call(() => this.credentials.attestingKeys(), /** @type {AttestingKey[]} */ ([])) || []).filter((k) => k.member_id === member).map((k) => k.key_b64);
    const v = await verifySshsig(String(signature ?? ""), noticeStatement(held.nid, held.n, held.digest), NS_NOTICE, keys);
    if (!v.ok) return refuse("NOTICE_SIGNATURE_REFUSED", `the signature was refused: ${v.reason}`, { verifier: v.reason });
    /* END DEC-49 REGION is-notice-post */
    const at = this.#stamp(nowMs);
    const att = this.#attestation({ nid: held.nid, pid: held.pid, kind: "posted", asOfMs: nowMs,
                                    revisionDigest: held.digest, revisionStatus: held.revision.status });
    const signed = await this.#sign(att.digest);
    if (!signed) return refuse("NOTICE_NO_INSTANCE_KEY", NO_INSTANCE_KEY_DETAIL);
    /** @type {{ok: true} | NoticeRefusal} */
    const out = this.record.transact(() => {
      const latest = this.#latestRevision(held.nid);
      if ((latest ? latest.revision : 0) !== held.n - 1 || (held.firstRevision && this.#notice(held.nid)))
        return refuse("NOTICE_STALE", "the notice moved since this was prepared: prepare again");
      if (held.firstRevision) {
        /* R4 (N503): the notice id enters record-core's ledger here, inside this transaction (its R75), so it is held
           from this instant; one spent meanwhile (drawn, recorded or seeded) is refused and nothing is written. */
        const rec = this.#try(() => this.record.recordOpaqueId(held.nid));
        if (!rec || rec.ok !== true)
          return refuse("NOTICE_STALE", "the notice id this was prepared with is already spent: prepare again",
                        { opaque_id: rec ? rec.reason ?? null : null });
        this.sql.exec(`INSERT INTO nn_notices (notice_id, project, opened_at) VALUES (?,?,?)`, held.nid, held.pid, at);
      }
      this.sql.exec(`INSERT INTO nn_revisions (notice_id, revision, digest, json, status, signature, signer_key, published_at)
                     VALUES (?,?,?,?,?,?,?,?)`, held.nid, held.n, held.digest, held.text, held.revision.status,
                    String(signature), v.keyB64, at);
      this.#insertAttestation(held.nid, "posted", held.digest, att, signed, at);
      return { ok: true };
    });
    if (!out || out.ok !== true) {
      /* R4: a spent notice id is never offered again: the next prepare draws a fresh one (record-core R6 skips it). */
      if (out && "opaque_id" in out) {
        this.#held.delete(`${member}\u0000${held.digest}`);
        if (this.#reserved.get(held.pid)?.id === held.nid) this.#reserved.delete(held.pid);
      }
      return out;
    }
    this.#held.delete(`${member}\u0000${held.digest}`);
    return { ok: true, notice: held.nid, revision: held.n, published_at: at,
             attestation: { kind: "posted", as_of: att.json.as_of, digest: att.digest, json: att.json } };
  }

  /* ================================================================ the activity level (R7–R10, R28) */

  /* R8: the member acts on the project's records (the project's own bundle and every bundle naming it) between two
     instants: a history entry with a member author (not a machine, actor class, non-member author or AI run) and a
     writer that is not mechanical. */
  /** @param {string} pid @param {number} fromMs @param {number} toMs @returns {ManifestActRow[]} */
  #memberActs(pid, fromMs, toMs) {
    const lo = this.#stamp(Math.max(0, fromMs - 1000)), hi = this.#stamp(toMs + 1000);
    return this.#rows(`SELECT m.bundle_id, m.snap_key, m.kind, m.base, m.author, m.created, m.writer, m.operation
                         FROM manifest m JOIN bundles b ON b.bundle_id = m.bundle_id
                        WHERE (b.project = ? OR b.bundle_id = ?) AND m.created >= ? AND m.created <= ?
                        ORDER BY m.created, m.rowid`, pid, pid, lo, hi).map(actOf)
      .filter((r) => { const t = Date.parse(r.created); return Number.isFinite(t) && t >= fromMs && t < toMs; })
      .filter((r) => str(r.author) && !isMachineIdentity(r.author) && r.writer !== "mechanical");
  }

  /* R9: `{level, weeks_counted, window, as_of, method}` over the 13 complete weeks before `as_of`; with the counted
     weeks' labels for the seals (R12). */
  /** @param {string} pid @param {number} asOfMs @returns {{activity: Activity, weeks: string[]}} */
  #activity(pid, asOfMs) {
    const end = weekStartOf(asOfMs), start = end - ACTIVITY_WINDOW * WEEK_MS;
    const weeks = new Set(this.#memberActs(pid, start, end).map((r) => weekLabel(weekStartOf(Date.parse(r.created)))));
    return { activity: { level: levelOf(weeks.size), weeks_counted: weeks.size, window: ACTIVITY_WINDOW,
                         as_of: dateOf(asOfMs), method: ACTIVITY_METHOD_VERSION },
             weeks: [...weeks].sort() };
  }

  /** R10: the method, with no credential; the earlier labels that name the same method are listed with it.
   * @returns {MethodAnswer} */
  activityMethod() {
    return { ok: true, method: ACTIVITY_METHOD, version: ACTIVITY_METHOD_VERSION, earlier_labels: ACTIVITY_METHOD_EARLIER_LABELS };
  }

  /* ================================================================ attestations (R12, R13) */

  /* R12: exactly these fields, every one a fact the copy computes. */
  /** @param {{nid: string, pid: string, kind: string, asOfMs: number, revisionDigest?: string | null, revisionStatus?: string | null, status?: string | null}} ask
   *  @returns {{json: AttestationJson, digest: string}} */
  #attestation({ nid, pid, kind, asOfMs, revisionDigest = null, revisionStatus = null, status = null }) {
    const { activity, weeks } = this.#activity(pid, asOfMs);
    const rev = revisionDigest ?? this.#latestRevision(nid)?.digest ?? null;
    const st = status ?? (revisionStatus === "stopped" ? "stopped" : this.#status(nid));
    /** @type {{case_id: string, edition: number}[]} publication's `cases` and `published_cases` (its R40) */
    const caseRows = /** @type {{case_id: string, edition: number}[]} */ (this.#call(() => this.#rows(`SELECT c.case_id, p.edition FROM cases c JOIN published_cases p ON p.case_id = c.case_id
                                                 WHERE c.project_id = ? AND p.ratified_at IS NOT NULL ORDER BY c.case_id, p.edition`, pid), /** @type {Row[]} */ ([])));
    const cases = caseRows
      .map((r) => ({ case: r.case_id, edition: Number(r.edition) }));
    const seals = weeks.length ? /** @type {{week: string, seal: string, token_sha: string | null, untimestamped: number | null}[]} its own tables */ (this.#rows(`SELECT s.week, s.seal, r.token_sha, r.untimestamped FROM nn_week_seals s
                                              LEFT JOIN nn_week_roots r ON r.week = s.week
                                             WHERE s.project = ? AND s.week IN (${weeks.map(() => "?").join(",")}) ORDER BY s.week`, pid, ...weeks))
      .map((r) => ({ week: r.week, seal: r.seal, timestamp_sha: r.token_sha ?? null, untimestamped: !!r.untimestamped })) : [];
    const openings = /** @type {{case_id: string, edition: number, week: string}[]} its own table */ (this.#rows(`SELECT case_id, edition, week FROM nn_openings WHERE project=? ORDER BY case_id, edition, week`, pid))
      .map((r) => ({ case: r.case_id, edition: Number(r.edition), week: r.week }));
    /** @type {AttestationJson} */
    const json = { format: ATTESTATION_FORMAT, group: this.#slug(), notice: nid, as_of: dateOf(asOfMs), kind,
                   revision: rev, status: st, activity, cases, seals, openings };
    return { json, digest: sha256HexSync(canonicalJson(json)) };
  }

  /* R13: signed with the instance key over attestation's statement (its R5) under the new attestation's own format,
     `ATTESTATION_FORMAT`; one issued before T31 stays signed, and verifies, over its earlier label. Null when no key is
     bound. */
  /** @param {string} digest @returns {Promise<{signature: string, key_id: string} | null>} */
  async #sign(digest) {
    try {
      const r = await this.attestation.instanceSign(instanceStatement(ATTESTATION_FORMAT, digest));
      return r && r.ok ? { signature: r.signature, key_id: r.key_id } : null;
    } catch { return null; }
  }
  /** @param {string} nid @param {string} kind @param {string} ref @param {{json: AttestationJson, digest: string}} att
   *  @param {{signature: string, key_id: string}} signed @param {string} at @returns {void} */
  #insertAttestation(nid, kind, ref, att, signed, at) {
    this.sql.exec(`INSERT INTO nn_attestations (notice_id, kind, ref, as_of, level, status, json, digest, signature, key_id, published_at)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?)`, nid, kind, ref, att.json.as_of, att.json.activity.level, att.json.status,
                  canonicalJson(att.json), att.digest, signed.signature, signed.key_id, at);
  }
  /* Issues one attestation of `kind` (each once, by `ref`), signed; null when one is held already or no key is bound. */
  /** @param {string} nid @param {string} kind @param {string} ref @param {number} nowMs @param {string | null} [status]
   *  @returns {Promise<Issued | {missed: true} | null>} */
  async #issue(nid, kind, ref, nowMs, status = null) {
    if (this.#one(`SELECT 1 AS x FROM nn_attestations WHERE notice_id=? AND kind=? AND ref=?`, nid, kind, ref)) return null;
    /* every caller names a notice it read from `nn_notices` */
    const n = /** @type {NoticeRow} */ (this.#notice(nid));
    const att = this.#attestation({ nid, pid: n.project, kind, asOfMs: nowMs, status });
    const signed = await this.#sign(att.digest);
    if (!signed) return { missed: true };
    const at = this.#stamp(nowMs);
    /** @type {{ok: true, existed?: true}} */
    const r = this.record.transact(() => {
      if (this.#one(`SELECT 1 AS x FROM nn_attestations WHERE notice_id=? AND kind=? AND ref=?`, nid, kind, ref)) return { ok: true, existed: true };
      this.#insertAttestation(nid, kind, ref, att, signed, at);
      return { ok: true };
    });
    return r && r.existed ? null : { kind, notice: nid, as_of: att.json.as_of, level: att.json.activity.level };
  }

  /** R12, R13: the monthly attestations (each month's first day UTC, while open), the closings and the lapses.
   * @param {unknown} [now] the instant, milliseconds or the text of them; absent is the clock
   * @returns {Promise<AttestTicked>} */
  async attestTick(now = this.#nowMs()) {
    const nowMs = Number(now);
    /** @type {Omit<AttestTicked, "ok">} */
    const out = { monthly: [], missed: [], closed: [], lapsed: [], openings: [] };
    const month = monthOf(nowMs), monthStart = monthStartOf(nowMs);
    const checkClosed = this.#closedCheckDay !== dateOf(nowMs);
    for (const n of /** @type {NoticeRow[]} its own table */ (this.#rows(`SELECT * FROM nn_notices ORDER BY notice_id`))) {
      if (this.#status(n.notice_id) !== "open") continue;
      if (checkClosed && this.#closed(n.project)) {
        const r = await this.#issue(n.notice_id, "closed", "", nowMs, "closed");
        if (r && !r.missed) { out.closed.push(n.notice_id); continue; }
      }
      if (Date.parse(n.opened_at) >= monthStart) continue;
      if (this.#one(`SELECT 1 AS x FROM nn_attestations WHERE notice_id=? AND kind='monthly' AND ref=?`, n.notice_id, month)
          || this.#one(`SELECT 1 AS x FROM nn_misses WHERE notice_id=? AND month=?`, n.notice_id, month)) continue;
      const r = await this.#issue(n.notice_id, "monthly", month, nowMs);
      if (r && "missed" in r) {
        this.sql.exec(`INSERT OR IGNORE INTO nn_misses (notice_id, month, at) VALUES (?,?,?)`, n.notice_id, month, this.#stamp(nowMs));
        out.missed.push({ notice: n.notice_id, month });
        continue;
      }
      if (!r) continue;
      out.monthly.push(r);
      if (this.#lapses(n.notice_id, month)) {
        const l = await this.#issue(n.notice_id, "lapsed", "", nowMs, "lapsed");
        if (l && !l.missed) out.lapsed.push(n.notice_id);
      }
    }
    if (checkClosed) this.#closedCheckDay = dateOf(nowMs);
    for (const q of /** @type {{case_id: string, edition: number}[]} its own table */ (this.#rows(`SELECT case_id, edition FROM nn_open_requests WHERE settled_at IS NULL ORDER BY case_id, edition`))) {
      const r = await this.openSeals({ case: q.case_id, edition: q.edition, now: nowMs });
      if (r && r.ok && r.opened.length) out.openings.push({ case: q.case_id, edition: Number(q.edition), weeks: r.opened });
    }
    return { ok: true, ...out };
  }
  /* R12: `Dormant` at this month's monthly and the previous month's, with no revision published between them. */
  /** @param {string} nid @param {string} month @returns {boolean} */
  #lapses(nid, month) {
    const cur = /** @type {AttestationRow | null} its own table */ (this.#one(`SELECT * FROM nn_attestations WHERE notice_id=? AND kind='monthly' AND ref=?`, nid, month));
    const d = new Date(`${month}-01T00:00:00Z`);
    const prevMonth = monthOf(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
    const prev = /** @type {AttestationRow | null} its own table */ (this.#one(`SELECT * FROM nn_attestations WHERE notice_id=? AND kind='monthly' AND ref=?`, nid, prevMonth));
    if (!cur || !prev || cur.level !== "Dormant" || prev.level !== "Dormant") return false;
    return !this.#one(`SELECT 1 AS x FROM nn_revisions WHERE notice_id=? AND published_at > ? AND published_at <= ?`,
                      nid, prev.published_at, cur.published_at);
  }
  /** The monthly and closing tick's due: now when an open notice lacks this month's monthly, or the day's closing
   *  check has not run, or an opening waits to be retried; else null.
   * @param {unknown} [now] @returns {number | null} */
  attestDue(now = this.#nowMs()) {
    try {
      const nowMs = Number(now), month = monthOf(nowMs), monthStart = monthStartOf(nowMs);
      const open = this.#allNotices().filter((n) => this.#status(n.notice_id) === "open");
      if (open.length && this.#closedCheckDay !== dateOf(nowMs)) return nowMs;
      if (open.some((n) => Date.parse(n.opened_at) < monthStart
          && !this.#one(`SELECT 1 AS x FROM nn_attestations WHERE notice_id=? AND kind='monthly' AND ref=?`, n.notice_id, month)
          && !this.#one(`SELECT 1 AS x FROM nn_misses WHERE notice_id=? AND month=?`, n.notice_id, month))) return nowMs;
      if (this.#one(`SELECT 1 AS x FROM nn_open_requests WHERE settled_at IS NULL`)) return nowMs;
      return null;
    } catch { return null; }
  }
  /** R17 (N507): its next wake, the next UTC day (the day's closing check, a month's first day, a retried opening)
   *  while a notice is open or an opening is kept; null when neither, so an idle instance holds no timer (scheduler
   *  R15). A notice posted later, or an opening kept, is what wakes it again.
   * @param {unknown} [now] @returns {number | null} */
  attestWake(now = this.#nowMs()) {
    try {
      const nowMs = Number(now);
      const busy = !!this.#one(`SELECT 1 AS x FROM nn_open_requests WHERE settled_at IS NULL`)
        || this.#allNotices().some((n) => this.#status(n.notice_id) === "open");
      return busy ? Math.floor(nowMs / DAY_MS) * DAY_MS + DAY_MS : null;
    } catch { return null; }
  }

  /* ================================================================ the seals (R14–R16) */

  /* The first week not yet sealed at `nowMs`: the week after the last sealed one; on the first run, the last complete
     week (weeks before this module shipped cannot be proven). */
  /** @param {number} nowMs @returns {number} */
  #sealFrom(nowMs) {
    const done = /** @type {{week: string}[]} its own table */ (this.#rows(`SELECT week FROM nn_week_roots`)).map((r) => weekStartFromLabel(r.week)).filter((x) => x !== null);
    return done.length ? Math.max(...done) + WEEK_MS : weekStartOf(nowMs) - WEEK_MS;
  }
  /* The weeks still to seal at `nowMs`: from `#sealFrom` to the last complete week, at most eight per tick. */
  /** @param {number} nowMs @returns {number[]} */
  #weeksToSeal(nowMs) {
    const lastComplete = weekStartOf(nowMs) - WEEK_MS;
    /** @type {number[]} */
    const out = [];
    for (let s = this.#sealFrom(nowMs); s <= lastComplete && out.length < 8; s += WEEK_MS) out.push(s);
    return out;
  }
  /* R14 (N507): when the next seal falls due. The earliest member act (R8) not yet sealed, on a project that is not
     `closed`: in a complete week, it is due now; in the week under way, at that week's end; with none, null. Acts are
     read in order of their instant, so the first that qualifies decides. */
  /** @param {number} nowMs @returns {number | null} */
  #sealNext(nowMs) {
    const from = this.#sealFrom(nowMs), current = weekStartOf(nowMs);
    /** @type {Map<string | null, boolean>} */
    const projects = new Map(/** @type {[string | null, boolean][]} */ ([]));
    /** @type {(pid: string | null) => boolean | undefined} */
    const live = (pid) => {
      if (!projects.has(pid)) projects.set(pid, !!pid && this.#isProject(pid) && !this.#closed(pid));
      return projects.get(pid);
    };
    for (const row of this.sql.exec(`SELECT m.created, m.author, m.writer, b.bundle_id, b.object_type, b.project
                                     FROM manifest m JOIN bundles b ON b.bundle_id = m.bundle_id
                                    WHERE m.created >= ? AND (b.object_type = 'project' OR b.project IS NOT NULL)
                                    ORDER BY m.created, m.rowid`, this.#stamp(Math.max(0, from - 1000)))) {
      const r = sealActOf(row);
      const t = Date.parse(r.created);
      if (!Number.isFinite(t) || t < from || !str(r.author) || isMachineIdentity(r.author) || r.writer === "mechanical") continue;
      if (!live(r.object_type === "project" ? r.bundle_id : r.project)) continue;
      return t < current ? nowMs : weekStartOf(t) + WEEK_MS;
    }
    return null;
  }
  /** R14: due now when a complete week holds a member act not yet sealed; else null.
   * @param {unknown} [now] @returns {number | null} */
  sealDue(now = this.#nowMs()) {
    try { const n = Number(now); return this.#sealNext(n) === n ? n : null; } catch { return null; }
  }
  /** R14 (N507): the instant the next seal falls due, or null when the instance has nothing to seal, so an idle
   *  instance holds no timer (scheduler R15).
   * @param {unknown} [now] @returns {number | null} */
  sealWake(now = this.#nowMs()) { try { return this.#sealNext(Number(now)); } catch { return null; } }

  /** R14, R15: seals each complete week's member acts for every project not closed, and timestamps the week's root
   *  once. Answers `{ok, sealed: [{week, projects, timestamped}]}`.
   * @param {unknown} [now] @returns {Promise<SealTicked>} */
  async sealTick(now = this.#nowMs()) {
    const nowMs = Number(now);
    /** @type {{week: string, projects: number, timestamped: boolean}[]} */
    const sealed = [];
    for (const start of this.#weeksToSeal(nowMs)) {
      const week = weekLabel(start);
      if (this.#one(`SELECT 1 AS x FROM nn_week_roots WHERE week=?`, week)) continue;
      /** @type {{pid: string, leaves: SealLeaf[], pos: number[], size: number, secret: string, seal: string, position: number}[]} */
      const projects = [];
      for (const { bundle_id: pid = "" } of this.#rows(`SELECT bundle_id FROM bundles WHERE object_type='project' ORDER BY bundle_id`).map((b) => bundlesRowOf(b) ?? {})) {
        const acts = this.#memberActs(pid, start, start + WEEK_MS);
        if (!acts.length || this.#closed(pid)) continue;
        const leaves = acts.map((m) => /** @type {SealLeaf} */ ({ bundle: m.bundle_id, digest: this.#digestAfter(m), operation: m.operation || m.kind || "promotion",
                                          at: m.created, salt: randomHex() }));
        const size = slotsFor(leaves.length, SEAL_SLOTS), secret = randomHex();
        const pos = randomPositions(leaves.length, size);
        /* `randomPositions` answers one position for each leaf, so `pos[i]` is always there */
        const levels = treeOf(new Map(leaves.map((l, i) => [pos[i] ?? 0, leafHash(l)])), size, secret);
        projects.push({ pid, leaves, pos, size, secret, seal: rootOf(levels), position: 0 });
      }
      /** @type {string | null} */
      let root = null;
      /** @type {number | null} */
      let size = null;
      /** @type {string | null} */
      let secret = null;
      /** @type {{response: string | null, tokenSha: string | null, attempts: TsaAttempt[]} | null} */
      let ts = null;
      if (projects.length) {
        size = slotsFor(projects.length, WEEK_SLOTS); secret = randomHex();
        const pos = randomPositions(projects.length, size);
        projects.forEach((p, i) => { p.position = pos[i] ?? 0; });   /* one position for each project */
        root = rootOf(treeOf(new Map(projects.map((p) => [p.position, weekLeafHash(p.seal)])), size, secret));
        ts = await this.#timestamp(root);
      }
      const at = this.#stamp(nowMs);
      this.record.transact(() => {
        if (this.#one(`SELECT 1 AS x FROM nn_week_roots WHERE week=?`, week)) return { ok: true };
        for (const p of projects) {
          this.sql.exec(`INSERT INTO nn_week_seals (project, week, seal, size, secret, position) VALUES (?,?,?,?,?,?)`,
                        p.pid, week, p.seal, p.size, p.secret, p.position);
          p.leaves.forEach((l, i) => this.sql.exec(`INSERT INTO nn_week_leaves (project, week, position, bundle_id, digest, operation, at, salt)
                                                    VALUES (?,?,?,?,?,?,?,?)`, p.pid, week, p.pos[i] ?? null, l.bundle, l.digest, l.operation, l.at, l.salt));
        }
        this.sql.exec(`INSERT INTO nn_week_roots (week, root, size, secret, response, token_sha, untimestamped, attempts, sealed_at)
                       VALUES (?,?,?,?,?,?,?,?,?)`, week, root, size, secret, ts && ts.response ? ts.response : null,
                      ts && ts.tokenSha ? ts.tokenSha : null, root && !(ts && ts.response) ? 1 : 0,
                      ts ? JSON.stringify(ts.attempts) : null, at);
        return { ok: true };
      });
      sealed.push({ week, projects: projects.length, timestamped: !!(ts && ts.response) });
    }
    return { ok: true, sealed };
  }
  /* The bundle's digest after the act: the `bundle.md` digest its history entry records (record-core R42), as the
     bundle's own digest is taken (record-core R41), else the first file's, else the entry's base. */
  /** @param {ManifestActRow} m @returns {string} */
  #digestAfter(m) {
    const e = this.#try(() => this.record.manifestEntry(m.bundle_id, m.snap_key));
    /* record-core's file list (its R42), each file read as it was written */
    const files = e && Array.isArray(e.files) ? e.files.map(entryFileOf) : [];
    const f = files.find((x) => x && x.name === "bundle.md" && x.sha256) || files.find((x) => x && x.sha256);
    const sha = f ? f.sha256 : null;
    return typeof sha === "string" && sha ? sha : m.base || "";
  }
  /* R15: one RFC 3161 request over the week's root, through the host governor, trying `TSA_ENDPOINTS` in order. Answers
     `{response, tokenSha, attempts}`; `response` null when every authority failed (the week stays counted). */
  /** @param {string} root @returns {Promise<{response: string | null, tokenSha: string | null, attempts: TsaAttempt[]}>} */
  async #timestamp(root) {
    /** @type {TsaAttempt[]} */
    const attempts = [];
    for (const endpoint of TSA_ENDPOINTS) {
      const attempted = this.#stamp();
      try {
        const { der } = timestampRequest(root);
        const g = await governedFetch(endpoint, {
          userAgent: tsaUserAgent(this.env.VERSION), governor: this.governor,
          fetch: /** @type {(u: string, init: FetchInit) => Promise<Response>} */ ((u, init) => this.fetch(u, { ...init, method: "POST", body: der,
            headers: { ...(init && init.headers), "content-type": TSA_CONTENT_TYPE, accept: TSA_ACCEPT } })) });
        if ("refusedByGovernor" in g) { attempts.push({ service: endpoint, attempted, ok: false, note: `governed: ${g.reason}` }); continue; }
        if (!g.res.ok) { attempts.push({ service: endpoint, attempted, ok: false, note: `http ${g.res.status}` }); continue; }
        const bytes = new Uint8Array(await g.res.arrayBuffer());
        const parsed = parseTimestampResponse(bytes, root);
        if (!parsed.ok) { attempts.push({ service: endpoint, attempted, ok: false, note: parsed.reason }); continue; }
        attempts.push({ service: endpoint, attempted, ok: true });
        return { response: b64(bytes), tokenSha: sha256Bytes(parsed.token), attempts };
      } catch (e) {
        /* its own catch: read for its message only */
        const message = e && typeof e === "object" && "message" in e ? e.message : undefined;
        attempts.push({ service: endpoint, attempted, ok: false, note: String(message || e).slice(0, 120) });
      }
    }
    return { response: null, tokenSha: null, attempts };
  }

  /* ================================================================ openings (R17, R18) */

  /** R17: called by ratification once an edition is committed. Publishes, for each sealed week of the case's project,
   *  the leaves of acts on the bundles the edition publishes (its members and its cited parts), with their salts, paths
   *  and the week's timestamp; once per (case, edition, week). A `published` attestation follows. A week still being
   *  worked is opened once sealed: the request is kept and retried by the attestation tick.
   * @param {{case?: unknown, caseId?: unknown, edition?: unknown, now?: unknown}} [args] @returns {Promise<Opened | NothingToOpen>} */
  async openSeals({ case: caseArg = null, caseId = null, edition = null, now = null } = {}) {
    /* publication's `cases`, `published_cases` and `case_documents` (its R40), joined as its stated tables */
    const id = str(caseArg ?? caseId), ed = Number(edition);
    const nowMs = now != null && Number.isFinite(Number(now)) ? Number(now) : this.#nowMs();
    const owner = id && Number.isInteger(ed) ? /** @type {{project_id: string} | null} */ (this.#try(() => this.#one(
      `SELECT c.project_id FROM cases c JOIN published_cases p ON p.case_id = c.case_id
        WHERE c.case_id=? AND p.edition=? AND p.ratified_at IS NOT NULL`, id, ed))) : null;
    if (!owner || !id) {   /* `owner` is read only for an `id`, so this is `!owner` */
      /* K1154: an edition whose case document is committed (publication R40's `case_documents.ratified_at`) but which
         is not yet published whole (its R53) is opened by no call; the request is kept, and the attestation tick opens
         it once the edition is whole, so nothing of an unpublished member is revealed (R16). An edition with no
         committed case document keeps nothing. */
      const committed = id && Number.isInteger(ed) ? /** @type {{project_id: string} | null} */ (this.#try(() => this.#one(
        `SELECT c.project_id FROM case_documents d JOIN cases c ON c.case_id = d.case_id
          WHERE d.case_id=? AND d.edition=? AND d.ratified_at IS NOT NULL`, id, ed))) : null;
      if (committed)
        this.sql.exec(`INSERT OR IGNORE INTO nn_open_requests (case_id, edition, project, requested_at) VALUES (?,?,?,?)`,
                      id, ed, committed.project_id, this.#stamp(nowMs));
      return { ok: false, reason: "NO_PUBLISHED_EDITION", case: id, edition: Number.isInteger(ed) ? ed : null, kept: !!committed,
               detail: committed ? "the edition's case document is committed and the edition is not yet published whole; it is "
                 + "opened once it is" : "no ratified edition of that case is held, so there is nothing to open" };
    }
    const pid = owner.project_id;
    this.sql.exec(`INSERT OR IGNORE INTO nn_open_requests (case_id, edition, project, requested_at) VALUES (?,?,?,?)`,
                  id, ed, pid, this.#stamp(nowMs));
    const bundles = new Set(/** @type {{bundle_id: string}[]} publication's `published_case_members` (its R40) */ (this.#rows(`SELECT bundle_id FROM published_case_members WHERE case_id=? AND edition=?`, id, ed)).map((r) => r.bundle_id));
    const cited = this.#try(() => this.publication.caseCitedParts(/** @type {{case: null, edition: null}} publication states none of its arguments yet */ (/** @type {unknown} */ ({ case: id, edition: ed }))));
    for (const p of cited && Array.isArray(cited.parts) ? cited.parts : []) bundles.add(p.bundle_id);
    const slug = this.#slug();
    /** @type {string[]} */
    const opened = [];
    for (const s of /** @type {WeekSealRow[]} its own table */ (this.#rows(`SELECT * FROM nn_week_seals WHERE project=? ORDER BY week`, pid))) {
      if (this.#one(`SELECT 1 AS x FROM nn_openings WHERE case_id=? AND edition=? AND week=?`, id, ed, s.week)) continue;
      const all = /** @type {WeekLeafRow[]} its own table */ (this.#rows(`SELECT * FROM nn_week_leaves WHERE project=? AND week=? ORDER BY position`, pid, s.week));
      const chosen = all.filter((l) => bundles.has(l.bundle_id));
      if (!chosen.length) continue;
      /** @type {(l: WeekLeafRow) => SealLeaf} */
      const leafOf = (l) => ({ bundle: l.bundle_id, digest: l.digest, operation: l.operation, at: l.at, salt: l.salt });
      const levels = treeOf(new Map(all.map((l) => [l.position, leafHash(leafOf(l))])), s.size, s.secret);
      /* a week that holds a project seal has its root, its size and its secret, written in the same transaction */
      const root = /** @type {WeekRootRow & {size: number, secret: string}} its own table */ (this.#one(`SELECT * FROM nn_week_roots WHERE week=?`, s.week));
      const peers = /** @type {{seal: string, position: number}[]} its own table */ (this.#rows(`SELECT seal, position FROM nn_week_seals WHERE week=?`, s.week));
      const wl = treeOf(new Map(peers.map((p) => [p.position, weekLeafHash(p.seal)])), root.size, root.secret);
      /** @type {Opening} */
      const opening = {
        format: OPENING_FORMAT, method: SEAL_METHOD.version, group: slug, case: id, edition: ed, week: s.week,
        seal: s.seal, size: s.size,
        leaves: chosen.map((l) => ({ leaf: leafOf(l), position: l.position, path: pathOf(levels, l.position) })),
        seal_position: s.position, seal_path: pathOf(wl, s.position), week_root: root.root, week_size: root.size,
        timestamp: root.response ?? null, untimestamped: !!root.untimestamped,
      };
      this.sql.exec(`INSERT OR IGNORE INTO nn_openings (case_id, edition, week, project, json, published_at) VALUES (?,?,?,?,?,?)`,
                    id, ed, s.week, pid, canonicalJson(opening), this.#stamp(nowMs));
      opened.push(s.week);
    }
    /* A `published` attestation follows, on the notice the case carries (R19). */
    const nid = this.noticeReferenceOf(pid);
    /** @type {Issued | null} */
    let attestation = null;
    let keyMissing = false;
    if (nid) {
      const r = await this.#issue(nid, "published", `${id}#${ed}`, nowMs);
      if (r && r.missed) keyMissing = true; else attestation = r;
    }
    /* Settled once the week holding the request is sealed and the attestation is issued. */
    /* the request was kept above, so it is there */
    const req = /** @type {{requested_at: string}} its own table */ (this.#one(`SELECT requested_at FROM nn_open_requests WHERE case_id=? AND edition=?`, id, ed));
    const reqWeek = weekLabel(weekStartOf(Date.parse(req.requested_at)));
    if (!keyMissing && this.#one(`SELECT 1 AS x FROM nn_week_roots WHERE week=?`, reqWeek))
      this.sql.exec(`UPDATE nn_open_requests SET settled_at=? WHERE case_id=? AND edition=? AND settled_at IS NULL`,
                    this.#stamp(nowMs), id, ed);
    return { ok: true, case: id, edition: ed, project: pid, opened, attestation };
  }

  /** R18: pure; see `seals.mjs`. @param {unknown} opening @returns {OpeningVerdict} */
  verifyOpening(opening) { return verifyOpening(opening); }

  /* ================================================================ R19 */

  /** R19: the notice id of the project's open notice, else its most recent, else null.
   * @param {unknown} project @returns {string | null} */
  noticeReferenceOf(project) {
    const pid = str(project);
    if (!pid) return null;
    const open = this.#openNotice(pid);
    if (open) return open.notice_id;
    const last = this.#noticesOfProject(pid).at(-1);
    return last ? last.notice_id : null;
  }

  /* ================================================================ public reads (R20, R21) */

  /** @param {unknown} att an attestation's JSON as stored (R12) @returns {Opening[]} */
  #openingsFor(att) {
    /** @type {{readonly openings?: unknown}} */
    const a = att && typeof att === "object" ? att : {};
    /** @type {readonly {case: SqlValue, edition: SqlValue, week: SqlValue}[]} its own attestation's `openings` (R12) */
    const refs = /** @type {readonly {case: SqlValue, edition: SqlValue, week: SqlValue}[]} */ (isList(a.openings) ? a.openings : []);
    return refs.map((o) => {
      const row = /** @type {{json: string} | null} its own table */ (this.#one(`SELECT json FROM nn_openings WHERE case_id=? AND edition=? AND week=?`, o.case, o.edition, o.week));
      return /** @type {Opening | null} its own table's JSON (R17) */ (parse(/** @type {string} `JSON.parse` reads a missing row's `undefined` as text, and refuses it */ (row?.json)));
    }).filter((o) => !!o);
  }

  /** R20: every revision and attestation ever published, ordered by notice, then first-published instant.
   * @param {{after?: unknown, limit?: unknown}} [args] @returns {PublicPage} */
  noticesPublic({ after = null, limit = null } = {}) {
    const cap = clamp(limit, PUBLIC_LIMIT, PUBLIC_LIMIT_MAX);
    const cur = parse(typeof after === "string" && after ? safeAtob(after) : "null");
    /** @type {readonly unknown[]} its own cursor (`next` below), read back */
    const pos = isList(cur) && cur.length === 4 ? cur : ["", "", -1, -1];
    const rows = /** @type {{notice_id: string, published_at: string, tie: number, n: number}[]} its own tables */ (this.#rows(
      `SELECT * FROM (
         SELECT notice_id, published_at, 0 AS tie, revision AS n FROM nn_revisions
         UNION ALL SELECT notice_id, published_at, 1 AS tie, seq AS n FROM nn_attestations)
        WHERE (notice_id, published_at, tie, n) > (?, ?, ?, ?)
        ORDER BY notice_id, published_at, tie, n LIMIT ?`, String(pos[0]), String(pos[1]), Number(pos[2]), Number(pos[3]), cap + 1));
    const truncated = rows.length > cap;
    if (truncated) rows.length = cap;
    /** @type {PublicItem[]} */
    const items = rows.map((r) => {
      /* each row was just read from the table it names, so its full row is there */
      if (r.tie === 0) {
        const v = /** @type {RevisionRow} its own table */ (this.#one(`SELECT * FROM nn_revisions WHERE notice_id=? AND revision=?`, r.notice_id, r.n));
        return { type: "revision", notice: v.notice_id, revision: v.revision, digest: v.digest,
                 json: /** @type {Revision} its own table's JSON (R3) */ (parse(v.json)),
                 signature: v.signature, published_at: v.published_at };
      }
      const a = /** @type {AttestationRow} its own table */ (this.#one(`SELECT * FROM nn_attestations WHERE seq=?`, r.n));
      const json = /** @type {AttestationJson} its own table's JSON (R12) */ (parse(a.json));
      return { type: "attestation", notice: a.notice_id, kind: a.kind, digest: a.digest, json,
               signature: { instance_signature: a.signature, key_id: a.key_id }, published_at: a.published_at,
               openings: this.#openingsFor(json) };
    });
    const last = rows.at(-1);
    return { ok: true, items, limit: cap, truncated,
             next: truncated && last ? btoa(JSON.stringify([last.notice_id, last.published_at, last.tie, last.n])) : null };   /* truncated holds rows */
  }

  /** R21: the group slug, its owners' keys and the copy's keys, never a name, handle or member id. A key is listed
   *  while its member owns a project, or once it has signed a revision, a published edition or a public docket entry
   *  (docket R5, N520).
   * @returns {GroupKeys} */
  groupKeysPublic() {
    /** @type {Set<string | null>} */
    const signed = new Set([
      ...(/** @type {{k: string}[]} its own table */ (this.#rows(`SELECT DISTINCT signer_key AS k FROM nn_revisions`))).map((r) => r.k),
      ...this.#call(() => this.#rows(`SELECT DISTINCT attestor_key AS k FROM published_bundles`).map((r) => keyB64Of(r.k)), /** @type {(string | null)[]} */ ([])),
      ...this.#call(() => this.docket.docketSigners().map((s) => keyB64Of(s.keyB64)), /** @type {(string | null)[]} */ ([])),
    ]);
    /** @type {OwnerKey[]} */
    const owners = [];
    for (const s of this.#call(() => this.credentials.signerList().signers, /** @type {never[]} */ ([])) || []) {
      const owns = this.#call(() => this.membership.ownsAnyProject(s.member_id), /** @type {boolean} */ (false));
      if (!owns && !signed.has(s.key_b64)) continue;
      /* R21 (N505): a revoked key's date is its own `status_at` (credentials R8, R21); null when that was never
         recorded, never a date this copy saw it. */
      const at = str(s.status_at);
      owners.push({ key: `ssh-ed25519 ${s.key_b64}`, status: s.attests ? "attests" : "revoked",
                    ...(s.attests ? {} : { revoked_on: at && Number.isFinite(Date.parse(at)) ? dateOf(Date.parse(at)) : null }),
                    first_listed: str(s.added) ? String(s.added).slice(0, 10) : null });
    }
    const used = new Set(/** @type {{key_id: string}[]} its own table */ (this.#rows(`SELECT DISTINCT key_id FROM nn_attestations`)).map((r) => r.key_id));
    const copy = (this.#call(() => this.attestation.instanceKeys(), /** @type {InstanceKey[]} */ ([])) || []).filter((k) => used.has(k.key_id))
      .map((k) => ({ key_id: k.key_id, public_key: k.public_key, first_used: k.first_used, label: COPY_KEY_LABEL }));
    return { ok: true, group: this.#slug(), owners, copy };
  }

  /* ================================================================ member reads (R22, R23) */

  /** R22: a viewer who can see the project reads its notices, the next monthly and any lapse date, the monthlies missed
   *  for want of a key, and its sealed weeks (never the salts).
   * @param {{project?: unknown, viewer?: unknown}} [args] @returns {MemberNotices | NoticeRefusal | RequiredRefusal} */
  noticesOf({ project = null, viewer = null } = {}) {
    const pid = str(project);
    if (!pid) return required("notices", "project", "a project id");
    const sight = this.#sightRefusal(pid, viewer);
    if (sight) return sight;
    const nowMs = this.#nowMs();
    const notices = this.#noticesOfProject(pid).map((n) => {
      const status = this.#status(n.notice_id);
      const attestations = /** @type {AttestationRow[]} its own table */ (this.#rows(`SELECT * FROM nn_attestations WHERE notice_id=? ORDER BY seq`, n.notice_id))
        .map((a) => ({ kind: a.kind, as_of: a.as_of, digest: a.digest,
                       json: /** @type {AttestationJson} its own table's JSON (R12) */ (parse(a.json)), published_at: a.published_at }));
      const monthlies = attestations.filter((a) => a.kind === "monthly");
      const lastLevel = attestations.at(-1);
      const lastMonthly = monthlies.at(-1);
      const revisedSince = lastMonthly && this.#one(`SELECT 1 AS x FROM nn_revisions WHERE notice_id=? AND published_at > ?`,
                                                    n.notice_id, lastMonthly.published_at);
      return {
        notice: n.notice_id, status, opened_at: n.opened_at,
        revisions: this.#revisions(n.notice_id).map((v) => ({ revision: v.revision, digest: v.digest,
                                                              json: /** @type {Revision} its own table's JSON (R3) */ (parse(v.json)),
                                                              published_at: v.published_at })),
        attestations,
        level: lastLevel ? { level: lastLevel.json.activity.level, as_of: lastLevel.as_of } : null,
        next_monthly: status === "open" ? dateOf(nextMonthStart(nowMs)) : null,
        lapse_date: status === "open" && lastMonthly && lastMonthly.json.activity.level === "Dormant" && !revisedSince
          ? dateOf(nextMonthStart(Date.parse(`${lastMonthly.as_of}T00:00:00Z`))) : null,
        missed_monthlies: /** @type {MissRow[]} its own table */ (this.#rows(`SELECT month, at FROM nn_misses WHERE notice_id=? ORDER BY month`, n.notice_id)),
      };
    });
    const sealed_weeks = /** @type {{week: string, seal: string, untimestamped: number | null}[]} its own tables */ (this.#rows(`SELECT s.week, s.seal, r.untimestamped FROM nn_week_seals s
                                       LEFT JOIN nn_week_roots r ON r.week = s.week WHERE s.project=? ORDER BY s.week`, pid))
      .map((r) => ({ week: r.week, seal: r.seal, timestamped: !r.untimestamped }));
    return { ok: true, project: pid, notices, sealed_weeks, methodVersion: ACTIVITY_METHOD_VERSION };
  }

  /** R23: a directory submission's fields, prefilled, for a published case edition the viewer can see. Sends nothing.
   * @param {{case?: unknown, caseId?: unknown, edition?: unknown, viewer?: unknown}} [args] @returns {Submission | RequiredRefusal} */
  directorySubmission({ case: caseArg = null, caseId = null, edition = null, viewer = null } = {}) {
    const id = str(caseArg ?? caseId);
    if (!id) return required("directorysubmission", "case", "a case id");
    const want = edition == null || edition === "" ? null : Number(edition);
    /* publication's `cases`, `published_cases` and `case_documents` (its R40) */
    const row = /** @type {{project_id: string, edition: number, scope: string | null} | null} */ (this.#try(() => this.#one(
      `SELECT c.project_id, p.edition, p.scope FROM cases c JOIN published_cases p ON p.case_id = c.case_id
        WHERE c.case_id=? AND p.ratified_at IS NOT NULL ${want === null ? "" : "AND p.edition=?"}
        ORDER BY p.edition DESC LIMIT 1`, id, ...(want === null ? [] : [want]))));
    if (!row || this.#try(() => this.membership.sight(row.project_id, viewer)) !== "full")
      return { ok: false, reason: "NO_PUBLISHED_EDITION", case: id, edition: want,
               detail: "no published edition of that case answers here for you; one you cannot see answers the same" };
    const ed = Number(row.edition);
    const doc = /** @type {{text: string} | null} */ (this.#try(() => this.#one(`SELECT text FROM case_documents WHERE case_id=? AND edition=? AND sig_armored IS NOT NULL`, id, ed)));
    const p = doc ? parseFrontmatter(doc.text) : null;
    const heading = p && typeof p.body === "string" ? (/^#\s+(.+)$/m.exec(p.body) || [])[1] : null;
    const title = (p && p.data && str(p.data.title)) || str(heading) || null;
    return { ok: true, group: this.#slug(), case: id, edition: ed,
             link: `?op=publishedcase&caseId=${encodeURIComponent(id)}&edition=${ed}`, title, summary: str(row.scope) || null,
             sends: word("network-notices.nothing_copy_fields") };
  }
}

/** @type {(s: string) => string} */
const safeAtob = (s) => { try { return atob(s); } catch { return "null"; } };
/** @type {(bytes: Uint8Array) => string} */
const sha256Bytes = (bytes) => createSha256().update(bytes).hex();

/* The member acts and reads answer their own refusals with code, check and translation (DEC-49). */
const prepareNoticeBare = NetworkNotices.prototype.prepareNotice;
/* the method reads its one argument only, so it is handed that one */
/** @this {NetworkNotices} @param {PrepareArgs} [args] */
NetworkNotices.prototype.prepareNotice = async function (args) { return withRow(await prepareNoticeBare.call(this, args)); };
const postNoticeBare = NetworkNotices.prototype.postNotice;
/* the method reads its one argument only, so it is handed that one */
/** @this {NetworkNotices} @param {PostArgs} [args] */
NetworkNotices.prototype.postNotice = async function (args) { return withRow(await postNoticeBare.call(this, args)); };

/** @type {WeakMap<NoticesHost, NetworkNotices>} */
const instances = new WeakMap();

/** K61: the one instance per host; at creation it creates and declares its tables (whole store only, R26). Its notice
 *  ids enter record-core's ledger when posted (R4, record-core R75), so it registers no mint seed.
 * @param {NoticesHost} host @param {NetworkNoticesDeps} [deps] read on the first call for that host only
 * @returns {NetworkNotices} */
export function networkNoticesOf(host, deps) {
  let n = instances.get(host);
  if (!n) {
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    n = new NetworkNotices({ ...d, host, storage, record, membership, env: d.env ?? host.env ?? null });
    instances.set(host, n);
    n.migrate();
    record.declarePurge("network-notices", NETWORK_NOTICES_TABLES.map((name) => ({ name, keys: [] })));
    /* public-read R18 (K1150): the reads served at the group's public address; the answer is kept, so a refused
       registration is seen. */
    const publicRead = d.publicRead || publicReadOf(host);
    n.publicReadsRegistration = publicRead.registerPublicReads("network-notices", networkNoticesPublicReads(n));
  }
  return n;
}

/** Which purge declaration names one of this module's tables (record-core R21): a table's name, or a declaration
 *  `{name}`. @param {unknown} t @returns {boolean} */
export function networkNoticesOwns(t) {
  /** @type {{readonly name?: unknown} | null} */
  const declared = t && typeof t === "object" ? t : null;
  const name = typeof t === "string" ? t : t && declared && declared.name;
  return NETWORK_NOTICES_TABLES.some((x) => x === name);   /* as `includes`: no table is named NaN */
}

/** The module's member ops (K3): `by` and `viewer` are the control plane's stamps, read from the query, never the
 *  body. `op-declarations` declares them, `control-plane` routes them and `plane` composes them (L11).
 * @param {NetworkNotices} m @param {URL} url @param {unknown} body the request's body, as the door decoded it
 * @returns {NoticesOps} */
export function networkNoticesOps(m, url, body) {
  /** @type {(k: string) => string | null} */
  const q = (k) => url.searchParams.get(k);
  /** @type {{readonly [field: string]: unknown}} its own door's request body (R2), read field by field */
  const b = body && typeof body === "object" ? /** @type {{readonly [field: string]: unknown}} */ (body) : {};
  /** @type {(k: string) => unknown} */
  const pick = (k) => (b[k] !== undefined && b[k] !== null ? b[k] : url.searchParams.has(k) ? q(k) : null);
  const stamps = { by: q("by") ?? q("author"), viewer: q("viewer") };
  return {
    noticeprepare: () => m.prepareNotice({ project: pick("project"), notice: pick("notice"), wording: pick("wording"),
      body: pick("body"), matter: pick("matter"), since: pick("since"), collaborate: pick("collaborate"),
      handoff: pick("handoff"), final: pick("final"), ...stamps }),
    noticepost: () => m.postNotice({ digest: pick("digest"), signature: pick("signature"),
      acknowledged: b.acknowledged === true || q("acknowledged") === "true" ? true : b.acknowledged ?? q("acknowledged"), ...stamps }),
    notices: () => m.noticesOf({ project: q("project"), viewer: stamps.viewer }),
    directorysubmission: () => m.directorySubmission({ case: q("case"), edition: q("edition"), viewer: stamps.viewer }),
  };
}

/* R31 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
/** @type {Readonly<{noticeprepare: DeclaredOp, noticepost: DeclaredOp}>} */
export const DECLARED_OPS = Object.freeze({
  noticeprepare: { classes: ["admin","member"], machineClasses: [], mutating: false, weight: "read", description: localize("network-notices.declared.noticeprepare", "read: a working-on notice's next revision composed for its owner to sign, keyed by project, with its statement and digest; stores nothing and writes nothing"),
    fields: { accepts: ["project","notice","wording","body","matter","since","collaborate","handoff","final"], requires: ["project","wording","since"] } },
  noticepost: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "attested", description: localize("network-notices.declared.noticepost", "project-directed: keyed by a project, reached from the project; an owner's signed notice"),
    fields: { accepts: ["digest","signature","acknowledged"], requires: ["digest","signature","acknowledged"] } },
});

/** The credential-free reads served at the group's public address (`public-read` R18), under the names K1150 fixed:
 *  name → `{read(params), params}`; a read is handed only the parameters it declares.
 * @param {NetworkNotices} m @returns {NoticesPublicReads} */
export function networkNoticesPublicReads(m) {
  return {
    activitymethod: { read: () => m.activityMethod(), params: [] },                                          /* R10 */
    noticespublic: { read: (/** @type {{readonly after?: unknown, readonly limit?: unknown}} */ a) => m.noticesPublic({ after: a.after ?? null, limit: a.limit ?? null }), params: ["after", "limit"] },  /* R20 */
    groupkeyspublic: { read: () => m.groupKeysPublic(), params: [] },                                       /* R21 */
  };
}

/** The scheduler's two consumers (scheduler R5's `working-on-seal` and `working-on-attest`), each `{due, wake, tick}`.
 * @param {NetworkNotices} m
 * @returns {{"working-on-seal": NoticesConsumer<{workingonseal: SealTicked}>, "working-on-attest": NoticesConsumer<{workingonattest: AttestTicked}>}} */
export function networkNoticesConsumers(m) {
  return {
    "working-on-seal": { due: (now) => m.sealDue(now), wake: (now) => m.sealWake(now), tick: async (now) => ({ workingonseal: await m.sealTick(now) }) },
    "working-on-attest": { due: (now) => m.attestDue(now), wake: (now) => m.attestWake(now), tick: async (now) => ({ workingonattest: await m.attestTick(now) }) },
  };
}
