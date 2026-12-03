/* sources — the person behind material given to the group (requirements: `build/requirements/sources.md`; Intake
 * Doctrine §2a, DEC-78 items 2, 3 and 5; Bob's K509 (1), (4), (5); T33-22: K1449, K1492 (3)). A source is the knocker who handed material over,
 * and later whoever is revealed behind them, held as a dated, attributed history of disclosures, never one overwritten
 * field. It also answers what of a source may be published, and to whom, and how far the source is known (the ladder).
 * And it holds the mark that a capture is a result a member reached on their own paid account (a member-keyed outside
 * source, R16–R18): cited at a lower grade, never reproducible by the public, marked one capture at a time by the
 * member who captured it, never in bulk and never unattended.
 *
 * A new module (K509 (1), N364): nothing moves. Its tables (`./schema.mjs`) are append-only and exempt from purge
 * (R13), each declared with its classes (R19). Its rows are its own family, C-121 (`./checks.mjs`, R14).
 *
 * WHERE A SOURCE COMES FROM (R1). `doorbell` is earlier in the order and cannot call this module, so a source is
 * derived at read from the knocks the doorbell pulled into a capture (its R18, R13, R14) and minted on first read and
 * kept: one per pseudonym, one per knock sent without a secret. A pulled knock's bytes are filed under their own digest
 * (doorbell R13), so the capture's digest is the knock's `sha256`; the capture's own `source` is rebuilt from the row
 * exactly as doorbell R13 composes it. A capture that is not a pulled knock has no source here: the capturing member is never
 * recorded as the source of what someone else gave them (R12).
 *
 * WHO SEES WHAT. A source is seen by a viewer naming a member (the inbox's fence, doorbell R3); a machine credential
 * or no viewer is answered `NO_SUCH_SOURCE`. A stored value is read only by the members its entry lists (R5), each
 * read logged. `by` and `viewer` are the control plane's stamps, never a body's.
 *
 * REACHED as `sourcesOf(ctx, deps)` (K61): one instance per Durable Object storage, created on the first call with
 * `deps` and returned to every later caller. At creation it creates its tables and declares them to purge, every one
 * exempt (R13). `deps`:
 *   record, membership, doorbell, provenance  the modules it uses, through their factories on the same storage unless
 *                                 a test passes its own (`doorbell` and `provenance` are reached lazily, on first use).
 *   now                           the module's clock, milliseconds since the epoch (default: the wall clock).
 *
 * THE OPS (routed and stamped by `control-plane`, layer 11; `sourcesOps` below): `sourcedisclose` (R2–R5),
 * `sourcelink` (R6), `sourceconsent` and `sourceconsentwithdraw` (R7), `knockerconsent` (R11, no account), `sourcekeyed`
 * (R16; `keyedResultOf`, R17, is read in process by the modules that grade a fact citing a capture), and the
 * reads `sourceof` (R1), `sourcerung` (R9), `sourcereadlog` (R5) and `sourcepublishable` (R8, at this module's own
 * instant: a request names none). `sourceChangesSince` (R20) is read in process by `case-carriage` and has no route. */

import { isMachineIdentity, BASIS_GRADES, TESTIMONY_GRADE } from "../record-grammar/index.mjs";
import { recordOf, stampInstant, instantOrder, mintExhausted } from "../record-core/index.mjs";
import { membershipOf, listenerRefusal } from "../membership/index.mjs";
import { doorbellOf } from "../doorbell/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { SOURCES_CHECKS, noSuchSource, badDisclosure, noEvidence, noSightList, consentNotStanding,
         SECRET_NOT_RECOGNISED_ANSWER, machineCannotMark, notYourCapture, noSuchCapture, noService } from "./checks.mjs";
import { SOURCES_TABLE_CLASSES, migrateSources } from "./schema.mjs";
import { word } from "../setup-words/index.mjs";
import { localize } from "../setup-words/index.mjs";

/** @import { RecordCore, SqlHandle, MintExhausted, TableEntry, JsonValue, JsonRecord } from "../record-core/index.mjs" */
/** @import { Membership, SqlHandle as MembershipSql } from "../membership/index.mjs" */
/** @import { ListenerRefused } from "../member-roster/index.mjs" */
/** @import { SourcesRefusal } from "./checks.mjs" */

export { SOURCES_CHECKS, SECRET_NOT_RECOGNISED_ANSWER } from "./checks.mjs";

/* ---- the kinds this module states ---- */

/**
 * A value handed in whose fields this module reads one by one, each checked before it is used.
 * @typedef {{readonly [field: string]: unknown}} Fields
 */
/**
 * R1: what `sourceOf` reads: the capture's digest, and the control plane's viewer stamp.
 * @typedef {{captureSha?: JsonValue | undefined, viewer?: unknown}} SourceOfArgs
 */
/**
 * R5, R9: what `readLog` and `rungOf` read: the source's id, and the control plane's viewer stamp.
 * @typedef {{source?: unknown, viewer?: unknown}} SourceReadArgs
 */
/**
 * R2–R5: what `recordDisclosure` reads; `by` is the control plane's stamp.
 * @typedef {{source?: unknown, revealed?: unknown, how?: unknown, knownTo?: unknown, recorded?: unknown,
 *   claimedBy?: unknown, claimedAt?: unknown, confirms?: unknown, evidence?: unknown, sight?: unknown,
 *   by?: unknown}} DisclosureArgs
 */
/**
 * R6: what `linkClaim` reads; `by` is the control plane's stamp.
 * @typedef {{source?: unknown, to?: unknown, evidence?: unknown, knockerSecret?: unknown, by?: unknown}} LinkArgs
 */
/**
 * R7: what `recordConsent` and `withdrawConsent` read (a withdrawal names no evidence); `by` is the control plane's stamp.
 * @typedef {{source?: unknown, entry?: unknown, audience?: unknown, evidence?: unknown, by?: unknown}} ConsentArgs
 */
/**
 * R8: what `publishableAt` reads.
 * @typedef {{source?: unknown, audience?: unknown, at?: unknown}} PublishableArgs
 */
/**
 * R20: what `sourceChangesSince` reads.
 * @typedef {{source?: unknown, since?: unknown, limit?: unknown, after?: unknown}} ChangesArgs
 */
/**
 * R16: what `markKeyedResult` reads; `by` is the control plane's stamp.
 * @typedef {{captureSha?: unknown, service?: unknown, terms?: unknown, by?: unknown}} MarkArgs
 */
/**
 * A list handed in whose members this module checks one by one.
 * @typedef {ReadonlyArray<unknown>} List
 */
/**
 * R2: a disclosure's evidence: a statement, or a citation with an optional note. Only a citation is "public elsewhere"
 * evidence (R8).
 * @typedef {{statement: string} | {cite: string} | {cite: string, note: string}} Evidence
 */
/**
 * A Durable Object's storage, as this module and the modules it reaches on it read it.
 * @typedef {{sql: SqlHandle & MembershipSql, transactionSync?: <T>(fn: () => T) => T, storage?: undefined}} SourcesStorage
 */
/**
 * R1: a knock the doorbell pulled into a capture (its R18), as `pulledKnocksOf` answers it: no contact (its R16).
 * @typedef {{knock_id: string, sha256: string, bytes: number, received: string, pseudonym?: string | null,
 *   knocker_digest?: string | null}} PulledKnock
 */
/**
 * R1, R15: the receipt of a pulled knock a source stands behind, as `source_knocks` keeps it.
 * @typedef {{knock_id: string, sha256: string, bytes: number, received: string}} KnockReceipt
 */
/**
 * R15: one knock of a pseudonym, as the doorbell's `knocksOf` answers it (its R15).
 * @typedef {{knock_id: string, sha256: string, bytes: number, received: string, status: string,
 *   capture_sha: string | null}} PseudonymKnock
 */
/**
 * R15: one page of a pseudonym's knocks (the doorbell's R15), or its refusal (`ok: false`).
 * @typedef {{ok: boolean, knocks?: PseudonymKnock[], truncated?: boolean, next?: string | null}} KnockPage
 */
/**
 * R6, R11: a presented secret's digest and pseudonym, as the doorbell's `knockerDigestOf` answers them (its R14); both
 * null when it recognises none.
 * @typedef {{knocker_digest: string | null, pseudonym?: string | null, basis?: string}} KnockerDigest
 */
/**
 * R11: the doorbell's rate refusal of an attempt (its R2, R17), answered as the knock's own is.
 * @typedef {{ok: false, reason: string, code?: string, check?: string, translation?: string, detail?: string, stated?: string}} KnockRateRefusal
 */
/**
 * What this module asks of the doorbell (its R14, R15, R17, R18): its own instance on the same storage, or a test's.
 * @typedef {Object} DoorbellReads
 * @property {(captureSha: string) => PulledKnock[]} pulledKnocksOf every knock pulled into a capture, oldest first
 * @property {(args: {pseudonym: string, limit: number, after: string | null}) => KnockPage} knocksOf a pseudonym's knocks
 * @property {(secret: string) => Promise<KnockerDigest>} knockerDigestOf a secret's digest and pseudonym
 * @property {(args: {sourceAddress: unknown, now: number}) => Promise<KnockRateRefusal | null>} knockAttempt an attempt
 *   counted as a knock from its source: null when admitted
 */
/**
 * R16, R17: what this module asks of provenance (its R4 and its capture axis): a capture's home, and the letter or
 * ceiling its route earns.
 * @typedef {Object} ProvenanceReads
 * @property {(captureSha: string) => {bundleId: string} | null} homeOf the capture's home, or null
 * @property {(captureSha: string) => {grade?: string | null, ceiling?: string | null} | null} captureGrade its letter
 */
/**
 * K61: what `sourcesOf` takes beside the storage: the modules it uses, each by default its own instance on the same
 * storage (the doorbell and provenance reached on first use), and the module's clock, milliseconds since the epoch.
 * @typedef {Object} SourcesDeps
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {DoorbellReads | (() => DoorbellReads)} [doorbell]
 * @property {ProvenanceReads | (() => ProvenanceReads)} [provenance]
 * @property {(() => number | string) | null} [now]
 */
/**
 * K61: what the class is made with: `sourcesOf`'s deps, resolved, and the storage.
 * @typedef {Object} SourcesMade
 * @property {SourcesStorage} storage
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {DoorbellReads | (() => DoorbellReads) | null} [doorbell]
 * @property {ProvenanceReads | (() => ProvenanceReads) | null} [provenance]
 * @property {(() => number | string) | null} [now]
 */
/**
 * R1: a source's row (`sources`), as this module's own table holds it.
 * @typedef {{source_id: string, pseudonym: string | null, knocker_digest: string | null, first_knock: string,
 *   minted_at: string}} SourceRow
 */
/**
 * R2–R6: a disclosure's row (`source_entries`), as this module's own table holds it.
 * @typedef {{seq: number, entry_id: string, source_id: string, kind: string, attribute: string | null,
 *   value: string | null, recorded: number, how: string, known_to: string, evidence_json: string,
 *   claimed_by: string | null, claimed_at: string | null, confirms: string | null, link_to: string | null,
 *   basis: string | null, by: string, at: string}} EntryRow
 */
/**
 * R16: a mark's row (`source_keyed_marks`), as this module's own table holds it.
 * @typedef {{seq: number, capture_sha: string, service: string, terms: string | null, by: string, at: string}} MarkRow
 */
/**
 * R1: the capture's own `source`, as doorbell R13 composes it.
 * @typedef {{kind: string, named: boolean, pseudonym: string | null,
 *   receipt: {knock_id: string, sha256: string, bytes: number, received: string}}} StatedSource
 */
/**
 * R2–R5: one entry of a history as a viewer reads it: a value only to a listed member (else `withheld`), a hostile
 * one as the exposer's claim, never confirmed (R3), one recorded without its value with the note that says so (R4).
 * @typedef {{entry: string, source: string, kind: string, attribute?: string, how: string, knownTo: string,
 *   recorded: boolean, evidence: Evidence | null, by: string, at: string, superseded_by: string | null,
 *   to?: string, basis?: string | null, confirms?: string, claimed_by?: string | null, claimed_at?: string | null,
 *   confirmed?: false, claim?: string, note?: string, value?: string | null, withheld?: true}} EntryView
 */
/**
 * R1: a capture's source as it stood when received, the source's history beside it, and, where more than one pulled
 * knock stands behind the capture, each one's source.
 * @typedef {{ok: true, captureSha: string, sourceId: string, source: StatedSource, history: EntryView[],
 *   sources?: {sourceId: string, source: StatedSource}[]}} SourceOfAnswer
 */
/**
 * R5: one read under sight.
 * @typedef {{source: string, entry: string, reader: string, at: string}} ReadLogRow
 */
/**
 * R5: the read log: every read to an administrator (`all`), a listed member's entries' reads to that member (`listed`).
 * @typedef {{ok: true, source: string, scope: string, log: ReadLogRow[]}} ReadLogAnswer
 */
/**
 * R9: the ladder for a viewer: the rung, the ladder lowest first, the entries the rung rests on and the hostile claims
 * beside it, and for a source proved by its secret the knocker's pseudonym and the continuity sentence.
 * @typedef {{ok: true, source: string, rung: string, ladder: ReadonlyArray<string>,
 *   knocker?: {pseudonym: string, how: string}, basis: EntryView[], claims: EntryView[]}} RungAnswer
 */
/**
 * R10: what each listener is called with after a commit: ids and rungs, never a value (R13).
 * @typedef {{source: string, entry: string, rung_before: string, rung_after: string}} DisclosureEvent
 */
/**
 * R10: a listener a later module registers once at start; what it answers is not read.
 * @typedef {(event: DisclosureEvent) => unknown} DisclosureListener
 */
/**
 * R2–R6: an entry to append, checked: what was revealed, how, to whom it is known, with its evidence; for a link the
 * other source and the basis; for a stored value the members who may read it.
 * @typedef {{ok?: undefined, kind: string, attribute: string | null, value: string | null, recorded: boolean, how: string,
 *   knownTo: string, evidence: Evidence, claimedBy: string | null, claimedAt: string | null, confirms: string | null,
 *   linkTo: string | null, basis: string | null, sight: string[]}} DisclosurePlan
 */
/**
 * R2–R6: an entry appended: what it is, how many listeners were called, and the source's rung before and after. No
 * value (R13).
 * @typedef {{ok: true, source: string, entry: string, kind: string, attribute?: string, how: string, knownTo: string,
 *   recorded: boolean, by: string, at: string, to?: string, basis?: string | null, confirmed?: false, claim?: string,
 *   sight?: string[], rung_before: string, rung_after: string, notified: number}} AppendAnswer
 */
/**
 * R7, R11: a consent or a withdrawal to record, checked.
 * @typedef {{ok?: undefined, noop?: undefined, act: string, entry: string, audience: string}} ConsentPlan
 */
/**
 * R7, R11: a consent that already stands, or a withdrawal of one that does not: nothing to record.
 * @typedef {{ok?: undefined, noop: true, standing: string | null, entry: string, audience: string}} ConsentNoop
 */
/**
 * R7, R11: a consent or a withdrawal recorded, with the audience now standing and the sentence it answers with.
 * @typedef {{ok: true, source: string, entry: string, audience: string, act: string, at: string,
 *   standing: string | null, statement: string, notified: number}} ConsentAnswer
 */
/**
 * R7: a consent that already stood (`existed`), or a withdrawal of one that did not (`withdrawn: false`): nothing written.
 * @typedef {{ok: true, existed?: true, withdrawn?: false, source: string, entry: string, audience: string,
 *   standing: string | null, statement: string}} ConsentUnchanged
 */
/**
 * R11: a knocker's consent or withdrawal, recorded (`act`, `at`) or already standing (`existed`).
 * @typedef {{ok: true, existed?: true, entry: string, audience: string, act?: string, at?: string,
 *   statement: string}} SecretConsentAnswer
 */
/**
 * R8: one entry that may be shown to the audience, with its basis.
 * @typedef {{entry: string, kind: string, attribute?: string, how: string, knownTo: string, recorded: boolean,
 *   basis: string, to?: string, value?: string, confirmed?: false, claim?: string}} PublishableEntry
 */
/**
 * R8: what may be shown to the audience at the instant asked.
 * @typedef {{ok: true, source: string, audience: string, at: string, entries: PublishableEntry[]}} PublishableAnswer
 */
/**
 * R20: one instant at which what R8 answers could have changed.
 * @typedef {{at: string, act: string, entry: string}} SourceChange
 */
/**
 * R20: the changes after `since`, a page of at most `limit`, or, for a `since` that is not an instant, no list.
 * @typedef {{ok: true, source: string, since: string, at: string, changes: SourceChange[], limit: number,
 *   truncated: boolean, next: string | null} | {ok: true, source: string, changes: null, since_invalid: true}} ChangesAnswer
 */
/**
 * R16: a mark recorded, or the same mark already standing (`existed`).
 * @typedef {{ok: true, existed?: true, captureSha: string, service: string, terms: string | null, by: string,
 *   at: string}} MarkAnswer
 */
/**
 * R17: a marked capture's latest mark, and the grade a fact citing it is capped at.
 * @typedef {{member_keyed: true, service: string, by: string, at: string, reproducible_by_public: false,
 *   grade_cap: string}} KeyedResult
 */
/**
 * The Durable Object routes this module answers, each a function of no arguments answering what its service answers.
 * @typedef {Object} SourcesOps
 * @property {() => SourceOfAnswer | SourcesRefusal | MintExhausted} sourceof
 * @property {() => AppendAnswer | SourcesRefusal} sourcedisclose
 * @property {() => Promise<AppendAnswer | SourcesRefusal>} sourcelink
 * @property {() => ConsentAnswer | ConsentUnchanged | SourcesRefusal} sourceconsent
 * @property {() => ConsentAnswer | ConsentUnchanged | SourcesRefusal} sourceconsentwithdraw
 * @property {() => Promise<SecretConsentAnswer | Readonly<SourcesRefusal> | KnockRateRefusal>} knockerconsent
 * @property {() => MarkAnswer | SourcesRefusal} sourcekeyed
 * @property {() => RungAnswer | SourcesRefusal} sourcerung
 * @property {() => ReadLogAnswer | SourcesRefusal} sourcereadlog
 * @property {() => PublishableAnswer | SourcesRefusal} sourcepublishable
 */
export { SOURCES_SCHEMA, SOURCES_TABLES, SOURCES_TABLE_CLASSES } from "./schema.mjs";

/** R2: the vocabularies. An audience is ordered lowest to highest. */
export const KINDS = Object.freeze(["pseudonym_link", "attribute", "name"]);
export const ATTRIBUTES = Object.freeze(["occupation", "employer", "role"]);
export const HOWS = Object.freeze(["self", "filing", "third_party", "hostile"]);
export const AUDIENCES = Object.freeze(["member", "group", "public"]);
/** R9: the ladder, lowest first. */
export const RUNGS = Object.freeze(["unknown", "same_knocker", "partly_known", "known_to_group", "publicly_known"]);
/** R6: a link's basis, strongest first. */
export const LINK_BASES = Object.freeze(["same_secret", "evidence"]);
/** R11: a presented secret shorter than this is never recognised (doorbell R14's floor, K497). */
export const SECRET_MIN = 20;
/** Bounds on what a member writes: a value, an exposer's name, a statement of evidence, a citation. */
export const VALUE_MAX = 400, CLAIMED_BY_MAX = 200, EVIDENCE_MAX = 2000;
/** R16: bounds on a mark: the vendor's name, and its terms as the member states them. */
export const SERVICE_MAX = 200, TERMS_MAX = 2000;

/** R7: the sentences a consent and a withdrawal answer with (DEC-78 item 5(d)). */
export const CONSENT_STATEMENT = word("sources.consent_permanent_anything");
export const WITHDRAWAL_STATEMENT = word("sources.withdrawal_binds_later");
/** R4: what an entry recorded without its value reads as (DEC-78 item 5(c)). */
export const NOT_RECORDED = word("sources.known_group_recorded");
/** R3: the sentence a hostile disclosure reads as (DEC-78 item 5(b)). */
/** @param {unknown} claimedBy @param {unknown} at @returns {string} */
export const claimSentence = (claimedBy, at) =>
  word("sources.named_confirmed_group", { claimed_by: String(claimedBy), at: String(String(at).slice(0, 10)) });

const HEX64 = /^[0-9a-f]{64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** @param {unknown} v @returns {string} */
const str = (v) => (typeof v === "string" ? v.trim() : "");
/** @param {unknown} v @returns {v is Fields} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);
/** @param {string} a an audience @returns {number} */
const rank = (a) => AUDIENCES.indexOf(a);
/** This module's own JSON column, read back. @param {string | null | undefined} s @returns {unknown} */
const safeJson = (s) => { try { return s == null ? null : JSON.parse(s); } catch { return null; } };
/** R2: an entry's evidence, as this module wrote it (`evidenceOf`'s answer). @param {string | null | undefined} s
 *  @returns {Evidence | null} */
const evidenceJson = (s) => /** @type {Evidence | null} */ (safeJson(s));
/** @param {unknown} v @returns {v is DisclosureListener} */
const isListener = (v) => typeof v === "function";
/** @param {number} n @returns {string} */
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** R2: evidence is a non-empty statement, or a citation `{cite, note?}`; anything else is none. Only a citation is
 *  "public elsewhere" evidence (R8). */
/** @param {unknown} v @returns {Evidence | null} */
export function evidenceOf(v) {
  if (typeof v === "string" && v.trim() && v.length <= EVIDENCE_MAX) return { statement: v.trim() };
  if (isObj(v) && typeof v.cite === "string" && v.cite.trim() && v.cite.length <= EVIDENCE_MAX) {
    const note = typeof v.note === "string" && v.note.trim() ? v.note.trim().slice(0, EVIDENCE_MAX) : null;
    return note ? { cite: v.cite.trim(), note } : { cite: v.cite.trim() };
  }
  return null;
}

/** R20: an ISO 8601 instant: a date that exists, a time of day (seconds and a fraction optional) and its zone, `Z`
 *  or an offset `±HH:MM`. A date alone, a local time with no zone, and anything `Date.parse` reads but ISO 8601 does
 *  not spell (`"2026"`, `"Sep 30 2026"`) are not instants. */
const INSTANT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(?:Z|[+-](\d{2}):(\d{2}))$/;
/** @param {unknown} v @returns {boolean} */
export function isInstant(v) {
  if (typeof v !== "string") return false;
  const m = INSTANT.exec(v);
  if (!m || Number(m[4]) > 23 || Number(m[5]) > 59 || Number(m[6] ?? 0) > 59 || Number(m[7] ?? 0) > 23 || Number(m[8] ?? 0) > 59)
    return false;
  const day = `${m[1]}-${m[2]}-${m[3]}`;
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day && Number.isFinite(Date.parse(v));
}

/** R20: the most changes one answer carries, and the default (N90's bound). */
export const CHANGES_LIMIT_DEFAULT = 200, CHANGES_LIMIT_MAX = 1000;
/** The first instant `stampInstant` no longer spells with a four-digit year. */
const INSTANT_SPELLED_MAX = 253402300800000; /* Date.parse("+010000-01-01T00:00:00Z") */

/** A date `YYYY-MM-DD` that exists, or a readable ISO instant. */
/** @param {unknown} v @returns {boolean} */
function isWhen(v) {
  if (typeof v !== "string" || !v) return false;
  if (DATE.test(v)) { const d = new Date(`${v}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v; }
  return /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v));
}

export class Sources {
  /** @type {SqlHandle} */ #sql;
  /** @type {RecordCore} */ #record;
  /** @type {Membership} */ #membership;
  /** @type {DoorbellReads | (() => DoorbellReads) | null} */ #doorbellRef;
  /** @type {ProvenanceReads | (() => ProvenanceReads) | null} */ #provenanceRef;
  /** @type {() => number | string} */ #clock;
  /** @type {{module: string, fn: DisclosureListener}[]} */ #listeners = [];

  /** @param {SourcesMade} made */
  constructor({ storage, record, membership, doorbell = null, provenance = null, now = null }) {
    this.#sql = storage.sql;
    this.#record = record;
    this.#membership = membership;
    this.#doorbellRef = doorbell;
    this.#provenanceRef = provenance;
    this.#clock = typeof now === "function" ? now : () => Date.now();
    migrateSources(this.#sql);
    /* R13, R19: every table declared with its classes, each exempt from purge. */
    const entries = SOURCES_TABLE_CLASSES.map(/** @returns {string | TableEntry} */ (e) => ({
      name: e.name, purge: e.purge, expunge: e.expunge, export: e.export, sight: e.sight, derive: e.derive,
      version_chain: e.version_chain }));
    const declared = record.declareTable("sources", entries);
    if (declared && declared.ok === false)
      throw new Error(`sources: record-core refused its table declaration: ${declared.reason} (${declared.table})`);
  }

  /** The doorbell; a TypeError, as reading a member of none would raise, when none was handed in.
   *  @returns {DoorbellReads} */
  get #doorbell() {
    const d = typeof this.#doorbellRef === "function" ? this.#doorbellRef() : this.#doorbellRef;
    if (!d) throw new TypeError("sources: no doorbell was handed in");
    return d;
  }
  /** Provenance, made on first use; a TypeError, as reading a member of none would raise, when none was handed in.
   *  @returns {ProvenanceReads} */
  get #provenance() {
    if (typeof this.#provenanceRef === "function") this.#provenanceRef = this.#provenanceRef();
    if (!this.#provenanceRef) throw new TypeError("sources: no provenance was handed in");
    return this.#provenanceRef;
  }
  /** Rows of this module's own tables, each read as the kind its table holds (R2: its own channel).
   *  @template {{[column: string]: unknown}} T @param {string} q @param {...unknown} a @returns {T[]} */
  #rows(q, ...a) { return /** @type {T[]} */ ([...this.#sql.exec(q, ...a)]); }
  /** The first such row, or null. @template {{[column: string]: unknown}} T @param {string} q @param {...unknown} a
   *  @returns {T | null} */
  #one(q, ...a) { const r = /** @type {T[]} */ ([...this.#sql.exec(q, ...a)]); return r[0] ?? null; }
  /** @returns {number} */
  #nowMs() { const n = Number(this.#clock()); return Number.isFinite(n) ? n : Date.parse(String(this.#clock())); }
  /** @returns {string} */
  #instant() { return stampInstant("millisecond", this.#nowMs()); }

  /* ---- who is asking ---- */

  /** The member a stamp names (a bare member id, `member:<id>`, or the founder), or null: a machine credential, an
   *  empty stamp, or a member not on the roster as active names no one. */
  /** @param {unknown} stamp @returns {string | null} */
  #memberOf(stamp) {
    if (typeof stamp !== "string" || !stamp.trim()) return null;
    const s = stamp.trim();
    if (s === "admin" || s === "member:admin") return "admin";
    if (isMachineIdentity(s)) return null;
    const id = s.startsWith("member:") ? s.slice(7) : s;
    if (!id || id.includes(":")) return null;
    const facts = this.#membership.memberFacts(id);
    return facts && facts.status === "active" ? id : null;
  }

  /** @param {string} member @returns {boolean} */
  #isAdmin(member) {
    try { return this.#membership.activeAdmins().includes(member); } catch { return false; }
  }

  /* ---- R1: a source from a capture ---- */

  /** @param {unknown} id @returns {SourceRow | null} */
  #source(id) { return typeof id === "string" && id ? this.#one(`SELECT * FROM sources WHERE source_id = ?`, id) : null; }

  /** Every knock pulled into the capture, oldest received first: the doorbell's one keyed read (its R18). */
  /** @param {string} captureSha @returns {PulledKnock[]} */
  #pulledKnocks(captureSha) {
    const list = this.#doorbell.pulledKnocksOf(captureSha);
    return Array.isArray(list) ? list.filter((k) => k && typeof k.knock_id === "string" && k.sha256 === captureSha) : [];
  }

  /** R1: doorbell R13's `source`, verbatim, from the knock's row. */
  /** @param {PulledKnock} k @returns {StatedSource} */
  static stated(k) {
    return { kind: "knocker", named: false, pseudonym: k.pseudonym ?? null,
             receipt: { knock_id: k.knock_id, sha256: k.sha256, bytes: k.bytes, received: k.received } };
  }

  /** R1: the source behind one pulled knock, minted and kept on first read. In the caller's transaction. */
  /** @param {PulledKnock} k @returns {string | null} */
  #sourceFor(k) {
    /** @type {{source_id: string} | null} */
    const held = this.#one(`SELECT source_id FROM source_knocks WHERE knock_id = ?`, k.knock_id);
    if (held) return held.source_id;
    /** @type {{source_id: string} | null} */
    const minted = k.pseudonym
      ? this.#one(`SELECT source_id FROM sources WHERE pseudonym = ?`, k.pseudonym)
      : this.#one(`SELECT source_id FROM sources WHERE first_knock = ? AND pseudonym IS NULL`, k.knock_id);
    /** @type {string | null | undefined} */
    let id = minted?.source_id;
    if (!id) {
      const year = new Date(this.#nowMs()).getUTCFullYear();
      id = this.#record.mintOpaqueId("SRC", year, "", (x) => !!this.#source(x));
      if (!id) return null;
      this.#sql.exec(`INSERT INTO sources (source_id, pseudonym, knocker_digest, first_knock, minted_at) VALUES (?, ?, ?, ?, ?)`,
                     id, k.pseudonym ?? null, k.pseudonym ? (k.knocker_digest ?? null) : null, k.knock_id, this.#instant());
      this.#bindKnocks(this.#source(id));
    }
    this.#bindKnock(k, id);
    return id;
  }

  /** R15: one `source_knocks` row per pulled knock a source stands behind, written once and never changed. */
  /** @param {KnockReceipt} k @param {string} sourceId @returns {void} */
  #bindKnock(k, sourceId) {
    this.#sql.exec(`INSERT OR IGNORE INTO source_knocks (knock_id, source_id, capture_sha, bytes, received) VALUES (?, ?, ?, ?, ?)`,
                   k.knock_id, sourceId, k.sha256, Number(k.bytes) || 0, String(k.received));
  }

  /** R15: every pulled knock of a pseudonym's source bound to it, from the doorbell's `knocksOf` (its R15), when the source
   *  is minted and before each act that may move its rung (R10), so a capture the source stands behind has its row
   *  whichever of its captures was read (reevaluation R28 reads them). A knock without a secret is its source's only
   *  knock, bound when read. In the caller's transaction; a doorbell that does not answer binds nothing more. */
  /** @param {SourceRow | null} src @returns {void} */
  #bindKnocks(src) {
    if (!src || !src.pseudonym) return;
    /** @type {string | null} */
    let after = null;
    for (;;) {
      /** @type {KnockPage} */
      let page;
      try { page = this.#doorbell.knocksOf({ pseudonym: src.pseudonym, limit: 1000, after }); } catch { return; }
      if (!page || page.ok === false || !Array.isArray(page.knocks)) return;
      for (const k of page.knocks)
        if (k && k.status === "pulled" && typeof k.knock_id === "string" && HEX64.test(String(k.sha256)) && k.capture_sha === k.sha256)
          this.#bindKnock(k, src.source_id);
      if (!page.truncated || !page.next) return;
      after = page.next;
    }
  }

  /** R1: the source as it stood when the capture was received (the capture's own `source`, verbatim), and beside it the
   *  source's current history, each value read as R5 allows. */
  /** @param {SourceOfArgs} [args] @returns {SourceOfAnswer | SourcesRefusal | MintExhausted} */
  sourceOf(args = {}) {
    const { captureSha, viewer } = isObj(args) ? args : {};
    const reader = this.#memberOf(viewer);
    if (!reader || typeof captureSha !== "string" || !HEX64.test(captureSha)) return noSuchSource(null, { captureSha: captureSha !== undefined && HEX64.test(String(captureSha)) ? captureSha : null });
    const knocks = this.#pulledKnocks(captureSha);
    const k0 = knocks[0];
    if (!k0) return noSuchSource(null, { captureSha });
    const ids = this.#record.transact(() => {
      /** @type {string[]} */
      const out = [];
      for (const k of knocks) {
        const id = this.#sourceFor(k);
        if (!id) return mintExhausted("SRC");
        out.push(id);
      }
      return out;
    });
    if (!Array.isArray(ids)) return ids;
    const first = ids[0];
    if (first === undefined) return noSuchSource(null, { captureSha });
    return { ok: true, captureSha, sourceId: first, source: Sources.stated(k0),
             history: this.#history(first, reader),
             ...(knocks.length > 1 ? { sources: knocks.map((k, i) => ({ sourceId: ids[i] ?? first, source: Sources.stated(k) })) } : {}) };
  }

  /* ---- reading a history (R2–R5) ---- */

  /** @param {string} sourceId @param {string | null} [at] @returns {EntryRow[]} */
  #entries(sourceId, at = null) {
    /** @type {EntryRow[]} */
    const all = this.#rows(`SELECT * FROM source_entries WHERE source_id = ? ORDER BY seq`, sourceId);
    return at == null ? all : all.filter((e) => instantOrder(e.at, at) <= 0);
  }

  /** R2: a later entry of the same kind and attribute (for a link, the same other source) supersedes an earlier one. A
   *  hostile claim is a claim on its own track (R3): only a later hostile claim supersedes it, and it supersedes only
   *  a hostile claim, so a confirmation never erases the claim it confirms. */
  /** @param {EntryRow[]} entries @returns {Map<string, string>} */
  static #supersession(entries) {
    /** @param {EntryRow} e */
    const key = (e) => `${e.how === "hostile" ? "claim" : "firm"}|${e.kind}|${e.attribute ?? ""}|${e.link_to ?? ""}`;
    const last = new Map(/** @type {[string, string][]} */ ([]));
    const by = new Map(/** @type {[string, string][]} */ ([]));
    for (const e of entries) {
      const k = key(e);
      const prev = last.get(k);
      if (prev !== undefined) by.set(prev, e.entry_id);
      last.set(k, e.entry_id);
    }
    return by;
  }

  /** @param {string} entryId @returns {string[]} */
  #sightOf(entryId) {
    /** @type {{member_id: string}[]} */
    const rows = this.#rows(`SELECT member_id FROM source_sight WHERE entry_id = ? ORDER BY member_id`, entryId);
    return rows.map((r) => r.member_id);
  }

  /** One entry as `reader` may read it: its value only to a listed member, each such read logged (R5); a hostile one
   *  as the exposer's claim, never confirmed (R3); one recorded without its value, with none (R4). */
  /** @param {EntryRow} e @param {string | null} reader @param {Map<string, string>} supersededBy @param {boolean} log
   *  @returns {EntryView} */
  #view(e, reader, supersededBy, log) {
    /** @type {EntryView} */
    const out = { entry: e.entry_id, source: e.source_id, kind: e.kind, ...(e.attribute ? { attribute: e.attribute } : {}),
                  how: e.how, knownTo: e.known_to, recorded: !!e.recorded, evidence: evidenceJson(e.evidence_json),
                  by: e.by, at: e.at, superseded_by: supersededBy.get(e.entry_id) ?? null };
    if (e.link_to) Object.assign(out, { to: e.link_to, basis: e.basis });
    if (e.confirms) out.confirms = e.confirms;
    if (e.how === "hostile")
      Object.assign(out, { claimed_by: e.claimed_by, claimed_at: e.claimed_at, confirmed: false,
                           claim: claimSentence(e.claimed_by, e.claimed_at) });
    if (e.kind === "pseudonym_link") return out;
    if (!e.recorded) { out.note = NOT_RECORDED; return out; }
    if (reader && this.#sightOf(e.entry_id).includes(reader)) {
      out.value = e.value;
      if (log) this.#sql.exec(`INSERT INTO source_reads (source_id, entry_id, reader, at) VALUES (?, ?, ?, ?)`,
                              e.source_id, e.entry_id, reader, this.#instant());
    } else out.withheld = true;
    return out;
  }

  /** @param {string} sourceId @param {string | null} reader @returns {EntryView[]} */
  #history(sourceId, reader) {
    const entries = this.#entries(sourceId);
    const sup = Sources.#supersession(entries);
    return this.#record.transact(() => entries.map((e) => this.#view(e, reader, sup, true)));
  }

  /** R5: the read log, to the members listed on an entry (their entries' reads) and to administrators (every read). */
  /** @param {SourceReadArgs} [args] @returns {ReadLogAnswer | SourcesRefusal} */
  readLog(args = {}) {
    const { source, viewer } = isObj(args) ? args : {};
    const reader = this.#memberOf(viewer);
    const src = this.#source(source);
    if (!reader || !src) return noSuchSource(source);
    const id = src.source_id;
    /** @type {ReadLogRow[]} */
    const all = this.#rows(`SELECT source_id AS source, entry_id AS entry, reader, at FROM source_reads WHERE source_id = ? ORDER BY seq`, id);
    if (this.#isAdmin(reader)) return { ok: true, source: id, scope: "all", log: all };
    /** @type {{entry_id: string}[]} */
    const sighted = this.#rows(`SELECT s.entry_id FROM source_sight s JOIN source_entries e ON e.entry_id = s.entry_id
                                 WHERE e.source_id = ? AND s.member_id = ?`, id, reader);
    const listed = new Set(sighted.map((r) => r.entry_id));
    return { ok: true, source: id, scope: "listed", log: all.filter((r) => listed.has(r.entry)) };
  }

  /* ---- the ladder (R9) ---- */

  /** R9: the rung and the entries it rests on, from the current (unsuperseded) entries. A hostile claim never raises
   *  the rung (R3: it is not confirmed); it is answered beside it. */
  /** @param {string} sourceId
   *  @returns {{rung: string, basis: EntryRow[], claims: EntryRow[], sup: Map<string, string>, pseudonym: string | null}} */
  #rung(sourceId) {
    const src = this.#source(sourceId);
    const entries = this.#entries(sourceId);
    const sup = Sources.#supersession(entries);
    const current = entries.filter((e) => !sup.has(e.entry_id));
    const firm = current.filter((e) => e.how !== "hostile");
    const names = firm.filter((e) => e.kind === "name");
    const pub = names.filter((e) => e.known_to === "public");
    const attrs = firm.filter((e) => e.kind === "attribute");
    /** @type {EntryRow[]} */
    const sameSecret = this.#rows(`SELECT * FROM source_entries WHERE (source_id = ? OR link_to = ?) AND basis = 'same_secret' ORDER BY seq`,
                                  sourceId, sourceId);
    let rung = "unknown";
    /** @type {EntryRow[]} */
    let basis = [];
    if (pub.length) { rung = "publicly_known"; basis = pub; }
    else if (names.length) { rung = "known_to_group"; basis = names; }
    else if (attrs.length) { rung = "partly_known"; basis = attrs; }
    else if ((src && src.pseudonym) || sameSecret.length) { rung = "same_knocker"; basis = sameSecret; }
    return { rung, basis, claims: current.filter((e) => e.how === "hostile"), sup, pseudonym: src ? src.pseudonym : null };
  }

  /** R9: the ladder for a viewer, with who knows and how; a withheld value stays withheld (R5). */
  /** @param {SourceReadArgs} [args] @returns {RungAnswer | SourcesRefusal} */
  rungOf(args = {}) {
    const { source, viewer } = isObj(args) ? args : {};
    const reader = this.#memberOf(viewer);
    const src = this.#source(source);
    if (!reader || !src) return noSuchSource(source);
    const r = this.#rung(src.source_id);
    const views = this.#record.transact(() => ({
      basis: r.basis.map((e) => this.#view(e, reader, r.sup, true)),
      claims: r.claims.map((e) => this.#view(e, reader, r.sup, true)),
    }));
    return { ok: true, source: src.source_id, rung: r.rung, ladder: RUNGS,
             ...(r.rung === "same_knocker" && r.pseudonym
               ? { knocker: { pseudonym: r.pseudonym, how: word("doorbell.continuity") } } : {}),
             basis: views.basis, claims: views.claims };
  }

  /* ---- listeners (R10) ---- */

  /** R10: a later module registers once at start; each listener is called after every R2, R6, R7 or R11 commit. */
  /** @param {unknown} module the registering module's name @param {unknown} fn the listener
   *  @returns {ListenerRefused | {ok: true, module: string}} */
  onDisclosure(module, fn) {
    const refused = listenerRefusal(this.#listeners, module, fn, { slot: "onDisclosure" });
    if (refused) return refused;
    /* membership's R81 has refused a name that is not a non-empty string and a listener that is not a function */
    if (typeof module !== "string" || !isListener(fn)) throw new TypeError("sources: a malformed listener was not refused");
    this.#listeners.push({ module, fn });
    return { ok: true, module };
  }

  /** R10, R13: the payload names ids and rungs, never a value; a listener's failure never undoes the act. */
  /** @param {string} source @param {string} entry @param {string} before @param {string} after
   *  @returns {{module: string, ok: boolean, result?: unknown}[]} */
  #notify(source, entry, before, after) {
    /** @type {{module: string, ok: boolean, result?: unknown}[]} */
    const out = [];
    for (const { module, fn } of this.#listeners) {
      try { out.push({ module, ok: true, result: fn({ source, entry, rung_before: before, rung_after: after }) }); }
      catch { out.push({ module, ok: false }); }
    }
    return out;
  }

  /* ---- recording a disclosure (R2–R5) ---- */

  /** R2–R5 (`op=sourcedisclose`). */
  /** @param {DisclosureArgs} [args] @returns {AppendAnswer | SourcesRefusal} */
  recordDisclosure(args = {}) {
    /** @type {DisclosureArgs} */
    const a = isObj(args) ? args : {};
    const by = this.#memberOf(a.by);
    const src = this.#source(a.source);
    if (!by || !src) return noSuchSource(a.source);
    const w = this.#disclosureRefusal(a, src);
    if (w.ok === false) return w;
    return this.#append(src.source_id, w, by);
  }

  /** R2–R5, in order: the fields (BAD_DISCLOSURE, naming the field), the evidence (NO_EVIDENCE), the sight list
   *  (NO_SIGHT_LIST). Answers the entry to write, or the refusal. */
  /** @param {DisclosureArgs} a @param {SourceRow} src @returns {DisclosurePlan | SourcesRefusal} */
  #disclosureRefusal(a, src) {
    const rv = isObj(a.revealed) ? a.revealed : null;
    const kind = rv ? rv.kind : undefined;
    if (!rv || typeof kind !== "string" || !KINDS.includes(kind))
      return badDisclosure("revealed.kind", `what was revealed is one of ${KINDS.join(", ")}`);
    /** @type {string | null} */
    let attribute = null;
    if (kind === "attribute") {
      const named = rv.attribute;
      if (typeof named !== "string" || !ATTRIBUTES.includes(named))
        return badDisclosure("revealed.attribute", `an attribute is one of ${ATTRIBUTES.join(", ")}`);
      attribute = named;
    } else if (rv.attribute !== undefined)
      return badDisclosure("revealed.attribute", "only an attribute names which attribute it is");
    const how = a.how, knownTo = a.knownTo;
    if (typeof how !== "string" || !HOWS.includes(how)) return badDisclosure("how", `how it became known is one of ${HOWS.join(", ")}`);
    if (typeof knownTo !== "string" || !AUDIENCES.includes(knownTo)) return badDisclosure("knownTo", `to whom it is known is one of ${AUDIENCES.join(", ")}`);
    if (a.recorded !== undefined && typeof a.recorded !== "boolean")
      return badDisclosure("recorded", "recorded is true (the value is stored) or false (known, not stored)");
    const recorded = a.recorded !== false;
    /** @type {string | null} */
    let linkTo = null;
    /** @type {string | null} */
    let value = null;
    if (kind === "pseudonym_link") {
      const to = this.#source(rv.to);
      if (!to || to.source_id === src.source_id)
        return badDisclosure("revealed.to", "a pseudonym link names another source this caller may see");
      if (rv.value !== undefined) return badDisclosure("revealed.value", "a pseudonym link carries no value: it names the other source");
      linkTo = to.source_id;
    } else if (recorded) {
      const stated = rv.value;
      if (typeof stated !== "string" || !stated.trim() || stated.length > VALUE_MAX)
        return badDisclosure("revealed.value", `a stored detail carries its value, at most ${VALUE_MAX} characters`);
      value = stated.trim();
    } else if (rv.value !== undefined)
      return badDisclosure("revealed.value", "a detail recorded as known without its value carries no value");
    /** @type {string | null} */
    let claimedBy = null;
    /** @type {string | null} */
    let claimedAt = null;
    if (how === "hostile") {
      claimedBy = str(a.claimedBy);
      if (!claimedBy || claimedBy.length > CLAIMED_BY_MAX)
        return badDisclosure("claimedBy", `a hostile disclosure names who made the claim, at most ${CLAIMED_BY_MAX} characters`);
      if (a.claimedAt !== undefined && a.claimedAt !== null && !isWhen(a.claimedAt))
        return badDisclosure("claimedAt", "when the claim was made is a date written YYYY-MM-DD, or an instant");
      claimedAt = a.claimedAt ? String(a.claimedAt) : null;
    } else if (a.claimedBy !== undefined || a.claimedAt !== undefined)
      return badDisclosure("claimedBy", "only a hostile disclosure is stored as someone's claim");
    /** @type {string | null} */
    let confirms = null;
    if (a.confirms !== undefined && a.confirms !== null) {
      /** @type {{entry_id: string, how: string} | null} */
      const h = typeof a.confirms === "string"
        ? this.#one(`SELECT entry_id, how FROM source_entries WHERE entry_id = ? AND source_id = ?`, a.confirms, src.source_id) : null;
      if (!h || h.how !== "hostile" || how === "hostile")
        return badDisclosure("confirms", "a confirmation names a hostile disclosure of this source, and is not hostile itself");
      confirms = h.entry_id;
    }
    const evidence = evidenceOf(a.evidence);
    if (!evidence) return noEvidence();
    /** @type {string[]} */
    let sight = [];
    const listed = a.sight;
    if (value !== null) {
      if (!isList(listed) || !listed.length)
        return noSightList("a stored value needs a non-empty list of the members who may read it");
      const members = listed.map((m) => this.#memberOf(m));
      const named = members.filter((m) => m !== null);
      const unknown = members.length - named.length;
      if (unknown)
        return noSightList(`the sight list names ${unknown} id(s) that name no active member`, { count: unknown });
      sight = [...new Set(named)];
    } else if (listed !== undefined && !(isList(listed) && listed.length === 0))
      return badDisclosure("sight", "only a stored value has a sight list");
    return { kind, attribute, value, recorded, how, knownTo, evidence, claimedBy, claimedAt, confirms,
             linkTo, basis: linkTo ? "evidence" : null, sight };
  }

  /** Appends one entry and notifies (R2, R6, R10). A link (R6) that moves the linked source's rung (a `same_secret`
   *  basis proves it too, R9) notifies for that source as well, with the same entry. The answer carries no value (R13). */
  /** @param {string} sourceId @param {DisclosurePlan} w @param {string} by @returns {AppendAnswer} */
  #append(sourceId, w, by) {
    const before = this.#rung(sourceId).rung;
    const linkedBefore = w.linkTo ? this.#rung(w.linkTo).rung : null;
    const at = this.#instant();
    const entryId = `SRCE-${hex(8)}`;
    this.#record.transact(() => {
      this.#bindKnocks(this.#source(sourceId));
      if (w.linkTo) this.#bindKnocks(this.#source(w.linkTo));
      this.#sql.exec(`INSERT INTO source_entries (entry_id, source_id, kind, attribute, value, recorded, how, known_to,
                        evidence_json, claimed_by, claimed_at, confirms, link_to, basis, by, at)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                     entryId, sourceId, w.kind, w.attribute, w.value, w.recorded ? 1 : 0, w.how, w.knownTo,
                     JSON.stringify(w.evidence), w.claimedBy, w.how === "hostile" ? (w.claimedAt || at) : null,
                     w.confirms, w.linkTo, w.basis, by, at);
      for (const m of w.sight) this.#sql.exec(`INSERT INTO source_sight (entry_id, member_id) VALUES (?, ?)`, entryId, m);
      return { ok: true };
    });
    const after = this.#rung(sourceId).rung;
    const notified = this.#notify(sourceId, entryId, before, after);
    const linkedAfter = w.linkTo ? this.#rung(w.linkTo).rung : null;
    if (w.linkTo && linkedAfter !== null && linkedBefore !== null && linkedAfter !== linkedBefore)
      notified.push(...this.#notify(w.linkTo, entryId, linkedBefore, linkedAfter));
    return { ok: true, source: sourceId, entry: entryId, kind: w.kind, ...(w.attribute ? { attribute: w.attribute } : {}),
             how: w.how, knownTo: w.knownTo, recorded: w.recorded, by, at,
             ...(w.linkTo ? { to: w.linkTo, basis: w.basis } : {}),
             ...(w.how === "hostile" ? { confirmed: false, claim: claimSentence(w.claimedBy, w.claimedAt || at) } : {}),
             ...(w.sight.length ? { sight: w.sight } : {}),
             rung_before: before, rung_after: after, notified: notified.length };
  }

  /* ---- R6: two sources claimed as one person ---- */

  /** R6 (`op=sourcelink`). A presented `knockerSecret` whose digest is either source's knocker digest makes the claim's
   *  basis `same_secret`; the secret is never stored or answered. The claim merges nothing. */
  /** @param {LinkArgs} [args] @returns {Promise<AppendAnswer | SourcesRefusal>} */
  async linkClaim(args = {}) {
    /** @type {LinkArgs} */
    const a = isObj(args) ? args : {};
    const by = this.#memberOf(a.by);
    const src = this.#source(a.source), to = this.#source(a.to);
    if (!by || !src) return noSuchSource(a.source);
    if (!to) return noSuchSource(a.to);
    if (to.source_id === src.source_id) return badDisclosure("to", "a pseudonym link names another source");
    const evidence = evidenceOf(a.evidence);
    if (!evidence) return noEvidence();
    let basis = "evidence";
    if (typeof a.knockerSecret === "string" && a.knockerSecret.length >= SECRET_MIN) {
      const d = await this.#digestOf(a.knockerSecret);
      if (d && [src.knocker_digest, to.knocker_digest].some((k) => k && k === d.knocker_digest)) basis = "same_secret";
    }
    return this.#append(src.source_id, { kind: "pseudonym_link", attribute: null, value: null, recorded: true,
                                         how: basis === "same_secret" ? "self" : "third_party", knownTo: "group",
                                         evidence, claimedBy: null, claimedAt: null, confirms: null,
                                         linkTo: to.source_id, basis, sight: [] }, by);
  }

  /** @param {string} secret @returns {Promise<KnockerDigest | null>} */
  async #digestOf(secret) {
    try {
      const d = await this.#doorbell.knockerDigestOf(secret);
      return d && typeof d.knocker_digest === "string" && d.knocker_digest ? d : null;
    } catch { return null; }
  }

  /* ---- R7, R8: consent and what may be published ---- */

  /** The audience rank consented for an entry at `at` (or now): a consent raises it to its audience, a withdrawal
   *  lowers it below its audience; -1 when none stands. */
  /** @param {string} entryId @param {string | null} [at] @returns {number} */
  #standing(entryId, at = null) {
    let level = -1;
    /** @type {{act: string, audience: string, at: string}[]} */
    const acts = this.#rows(`SELECT act, audience, at FROM source_consents WHERE entry_id = ? ORDER BY seq`, entryId);
    for (const c of acts) {
      if (at != null && instantOrder(c.at, at) > 0) continue;
      level = c.act === "consent" ? Math.max(level, rank(c.audience)) : Math.min(level, rank(c.audience) - 1);
    }
    return level;
  }

  /** R7: one consent or withdrawal, the refusals common to both arms (the audience, the entry, the standing). Answers
   *  the row to write, `{noop}` when nothing would change, or the refusal. */
  /** @param {string} sourceId @param {unknown} entryId @param {unknown} audience @param {boolean} withdraw
   *  @returns {ConsentPlan | ConsentNoop | SourcesRefusal} */
  #consentPlan(sourceId, entryId, audience, withdraw) {
    if (typeof audience !== "string" || !AUDIENCES.includes(audience)) return badDisclosure("audience", `an audience is one of ${AUDIENCES.join(", ")}`);
    /** @type {{entry_id: string} | null} */
    const e = typeof entryId === "string"
      ? this.#one(`SELECT entry_id FROM source_entries WHERE entry_id = ? AND source_id = ?`, entryId, sourceId) : null;
    if (!e) return consentNotStanding("the entry named is not in this source's history", { entry: typeof entryId === "string" ? entryId.slice(0, 64) : null });
    const level = this.#standing(e.entry_id);
    const held = AUDIENCES[level];
    if (!withdraw) {
      if (held !== undefined && rank(audience) < level)
        return consentNotStanding(`consent to the ${held} audience already stands`, { standing: held });
      if (rank(audience) === level) return { noop: true, standing: audience, entry: e.entry_id, audience };
      return { act: "consent", entry: e.entry_id, audience };
    }
    if (level < rank(audience)) return { noop: true, standing: held ?? null, entry: e.entry_id, audience };
    return { act: "withdraw", entry: e.entry_id, audience };
  }

  /** @param {string} sourceId @param {ConsentPlan} plan @param {{evidence?: Evidence | null, via: string, by: string}} how
   *  @returns {ConsentAnswer} */
  #writeConsent(sourceId, plan, { evidence = null, via, by }) {
    const before = this.#rung(sourceId).rung;
    const at = this.#instant();
    this.#record.transact(() => {
      this.#bindKnocks(this.#source(sourceId));
      this.#sql.exec(`INSERT INTO source_consents (source_id, entry_id, act, audience, evidence_json, via, by, at)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                     sourceId, plan.entry, plan.act, plan.audience, evidence ? JSON.stringify(evidence) : null, via, by, at);
      return { ok: true };
    });
    const level = this.#standing(plan.entry);
    const notified = this.#notify(sourceId, plan.entry, before, this.#rung(sourceId).rung);
    return { ok: true, source: sourceId, entry: plan.entry, audience: plan.audience, act: plan.act, at,
             standing: AUDIENCES[level] ?? null,
             statement: plan.act === "consent" ? CONSENT_STATEMENT : WITHDRAWAL_STATEMENT, notified: notified.length };
  }

  /** R7 (`op=sourceconsent`): a member records the source's consent, with its evidence. */
  /** @param {ConsentArgs} [args] @returns {ConsentAnswer | ConsentUnchanged | SourcesRefusal} */
  recordConsent(args = {}) {
    /** @type {ConsentArgs} */
    const a = isObj(args) ? args : {};
    const by = this.#memberOf(a.by);
    const src = this.#source(a.source);
    if (!by || !src) return noSuchSource(a.source);
    const audience = a.audience;
    if (typeof audience !== "string" || !AUDIENCES.includes(audience)) return badDisclosure("audience", `an audience is one of ${AUDIENCES.join(", ")}`);
    const evidence = evidenceOf(a.evidence);
    if (!evidence) return noEvidence();
    const plan = this.#consentPlan(src.source_id, a.entry, audience, false);
    if (plan.ok === false) return plan;
    if (plan.noop) return { ok: true, existed: true, source: src.source_id, entry: plan.entry, audience: plan.audience,
                            standing: plan.standing, statement: CONSENT_STATEMENT };
    return this.#writeConsent(src.source_id, plan, { evidence, via: "member", by });
  }

  /** R7 (`op=sourceconsentwithdraw`): binds only later publications. */
  /** @param {ConsentArgs} [args] @returns {ConsentAnswer | ConsentUnchanged | SourcesRefusal} */
  withdrawConsent(args = {}) {
    /** @type {ConsentArgs} */
    const a = isObj(args) ? args : {};
    const by = this.#memberOf(a.by);
    const src = this.#source(a.source);
    if (!by || !src) return noSuchSource(a.source);
    const plan = this.#consentPlan(src.source_id, a.entry, a.audience, true);
    if (plan.ok === false) return plan;
    if (plan.noop) return { ok: true, withdrawn: false, source: src.source_id, entry: plan.entry, audience: plan.audience,
                            standing: plan.standing, statement: WITHDRAWAL_STATEMENT };
    return this.#writeConsent(src.source_id, plan, { via: "member", by });
  }

  /** R8: each entry that may be shown to `audience` at `at`, with its value (none for an entry recorded without one)
   *  and its basis; every other entry is left out, and nothing is said about it. Its answer is not a read under sight:
   *  it answers only what consent or the public record already opens to that audience, so it logs nothing (R5, K539).
   *  It writes nothing and never throws. A stated `at` is for in-plane callers (R20's among them); the route asks at
   *  this module's own instant and passes none (`sourcesOps`, K3045). */
  /** @param {PublishableArgs} [args] @returns {PublishableAnswer | SourcesRefusal} */
  publishableAt(args = {}) {
    const { source, audience, at = null } = isObj(args) ? args : {};
    try {
      const src = this.#source(source);
      if (!src) return noSuchSource(source);
      if (typeof audience !== "string" || !AUDIENCES.includes(audience)) return badDisclosure("audience", `an audience is one of ${AUDIENCES.join(", ")}`);
      if (at != null && !(typeof at === "string" && !Number.isNaN(Date.parse(at))))
        return badDisclosure("at", "the instant asked about is an ISO 8601 instant");
      const when = typeof at === "string" ? at : this.#instant();
      const entries = this.#entries(src.source_id, when);
      const sup = Sources.#supersession(entries);
      /** @type {PublishableEntry[]} */
      const out = [];
      for (const e of entries) {
        if (sup.has(e.entry_id)) continue;
        const ev = safeJson(e.evidence_json);
        /** @type {string | null} */
        let basis = null;
        if (this.#standing(e.entry_id, when) >= rank(audience)) basis = "consent";
        else if (e.known_to === "public" && isObj(ev) && typeof ev.cite === "string" && !e.confirms) basis = "public_elsewhere";
        if (!basis) continue;
        /** @type {PublishableEntry} */
        const row = { entry: e.entry_id, kind: e.kind, ...(e.attribute ? { attribute: e.attribute } : {}), how: e.how,
                      knownTo: e.known_to, recorded: !!e.recorded, basis, ...(e.link_to ? { to: e.link_to } : {}),
                      ...(e.value != null ? { value: e.value } : {}) };
        if (e.how === "hostile")
          Object.assign(row, { confirmed: false, claim: claimSentence(e.claimed_by, e.claimed_at) });
        out.push(row);
      }
      return { ok: true, source: src.source_id, audience, at: when, entries: out };
    } catch {
      return noSuchSource(source);
    }
  }

  /* ---- R20: the instants at which what R8 answers could have changed ---- */

  /** R20 (in-plane only: no route, no viewer). Each disclosure appended to `source` (R2, R6) and each consent and
   *  withdrawal recorded for it (R7, R11) at an instant after `since` and at or before the read's own instant, in
   *  recorded order, each `{at, act, entry}` and nothing else (R5, R13: no value, audience, evidence, member or sight).
   *  A caller asks R8 at each `at`, and at `since`, to find a state that held only inside the interval.
   *
   *  Recorded order is the instant, then, at one instant, disclosures before consents (a consent names an entry
   *  already appended), then each table's own order. Every `at` here is written by `#instant()`, one spelling
   *  (`stampInstant("millisecond")`), so instants compare as text; `since` is put in that spelling first, its
   *  fraction past the millisecond dropped, which keeps "after" exact for instants held to the millisecond. `next`
   *  names the last change answered (`d<seq>` or `c<seq>`); an `after` that names no change of this source reads as
   *  absent, from the first. It writes nothing, logs no read and never throws. */
  /** @param {ChangesArgs} [args] @returns {ChangesAnswer | SourcesRefusal} */
  sourceChangesSince(args = {}) {
    const { source, since, limit, after } = isObj(args) ? args : {};
    try {
      const src = this.#source(source);
      if (!src) return noSuchSource(source);
      const id = src.source_id;
      if (typeof since !== "string" || !isInstant(since)) return { ok: true, source: id, changes: null, since_invalid: true };
      const n = typeof limit === "number" || (typeof limit === "string" && limit.trim()) ? Math.trunc(Number(limit)) : NaN;
      const lim = Number.isFinite(n) ? Math.min(CHANGES_LIMIT_MAX, Math.max(1, n)) : CHANGES_LIMIT_DEFAULT;
      /* a `since` past year 9999 is after every instant held: its spelling would otherwise sort first as text */
      const sinceMs = Date.parse(since);
      const from = sinceMs >= INSTANT_SPELLED_MAX ? "9999-12-31T23:59:59.999Z" : stampInstant("millisecond", sinceMs);
      const at = this.#instant();
      let cAt = "", cRank = -1, cSeq = -1;
      const cur = typeof after === "string" ? /^([dc])(\d{1,15})$/.exec(after) : null;
      if (cur) {
        /** @type {{at: string} | null} */
        const row = this.#one(cur[1] === "d" ? `SELECT at FROM source_entries WHERE seq = ? AND source_id = ?`
                                             : `SELECT at FROM source_consents WHERE seq = ? AND source_id = ?`, Number(cur[2]), id);
        if (row) { cAt = row.at; cRank = cur[1] === "d" ? 0 : 1; cSeq = Number(cur[2]); }
      }
      /** @type {{at: string, r: number, seq: number, entry: string, act: string}[]} */
      const rows = this.#rows(
        `SELECT at, r, seq, entry, act FROM (
           SELECT at, 0 AS r, seq, entry_id AS entry, 'disclosure' AS act FROM source_entries WHERE source_id = ?
           UNION ALL
           SELECT at, 1 AS r, seq, entry_id AS entry, CASE act WHEN 'consent' THEN 'consent' ELSE 'withdrawal' END AS act
             FROM source_consents WHERE source_id = ?)
         WHERE at > ? AND at <= ? AND (at > ? OR (at = ? AND (r > ? OR (r = ? AND seq > ?))))
         ORDER BY at, r, seq LIMIT ?`,
        id, id, from, at, cAt, cAt, cRank, cRank, cSeq, lim + 1);
      const truncated = rows.length > lim;
      const page = rows.slice(0, lim);
      const last = page[page.length - 1];
      return { ok: true, source: id, since, at, changes: page.map((c) => ({ at: c.at, act: c.act, entry: c.entry })),
               limit: lim, truncated, next: truncated && last ? `${last.r === 0 ? "d" : "c"}${last.seq}` : null };
    } catch {
      return noSuchSource(source);
    }
  }

  /* ---- R11: consent by the knocker's own secret, no account ---- */

  /** R11 (`op=knockerconsent`). Counted in the knock's rate windows as a knock from its source (doorbell R2, R17; K530);
   *  a rate refusal answers as the knock's does. Every other failure answers `SECRET_NOT_RECOGNISED`, byte for byte
   *  the same. `sourceAddress` and `now` are the control plane's, as for a knock. */
  /** Every failure, a malformed call among them, answers alike, so the argument may be any value.
   *  @param {unknown} [args] `{knockerSecret, entry, audience, withdraw?, sourceAddress, now}`
   *  @returns {Promise<SecretConsentAnswer | Readonly<SourcesRefusal> | KnockRateRefusal>} */
  async consentBySecret(args = {}) {
    /** @type {Fields} */
    const a = isObj(args) ? args : {};
    const bell = this.#doorbell;
    /** @type {KnockRateRefusal | null} */
    let rate;
    try {
      /* The instant is the control plane's stamp when it sends one, else this module's own clock, never a third: an
         attempt counted on another clock lands in another window, and the doorbell's prune of every bucket but the
         current window's two would drop the others' counts (doorbell R2's window is one clock's). */
      const stamped = a.now != null && a.now !== "" && Number.isFinite(Number(a.now)) ? Number(a.now) : null;
      rate = await bell.knockAttempt({ sourceAddress: a.sourceAddress ?? null, now: stamped ?? this.#nowMs() });
    } catch { return SECRET_NOT_RECOGNISED_ANSWER; }
    if (rate && rate.ok === false) return rate;
    const secret = typeof a.knockerSecret === "string" ? a.knockerSecret : "";
    const d = await this.#digestOf(secret.length >= SECRET_MIN ? secret : "\u0000".repeat(SECRET_MIN));
    if (secret.length < SECRET_MIN || !d || (a.withdraw !== undefined && typeof a.withdraw !== "boolean"))
      return SECRET_NOT_RECOGNISED_ANSWER;
    /** @type {SourceRow | null} */
    const src = this.#one(`SELECT * FROM sources WHERE knocker_digest = ?`, d.knocker_digest);
    if (!src) return SECRET_NOT_RECOGNISED_ANSWER;
    const plan = this.#consentPlan(src.source_id, a.entry, a.audience, a.withdraw === true);
    if (plan.ok === false) return SECRET_NOT_RECOGNISED_ANSWER;
    if (plan.noop) return { ok: true, existed: true, entry: plan.entry, audience: plan.audience,
                            statement: a.withdraw === true ? WITHDRAWAL_STATEMENT : CONSENT_STATEMENT };
    const w = this.#writeConsent(src.source_id, plan, { via: "secret", by: `knocker:${src.pseudonym}` });
    return { ok: true, entry: w.entry, audience: w.audience, act: w.act, at: w.at, statement: w.statement };
  }

  /* ---- R16–R18: a member-keyed result ---- */

  /** R16: the capture's own document, `{actor}`, from its home bundle's `data/provenance.json` (`provenance.homeOf`,
   *  its R4; the document `acquisition` R16 writes), or null when the record holds no such capture. */
  /** @param {string} captureSha @returns {{actor: string | null} | null} */
  #captureDocument(captureSha) {
    const home = this.#provenance.homeOf(captureSha);
    if (!home || typeof home.bundleId !== "string") return null;
    const f = this.#record.readFile(home.bundleId, "data/provenance.json");
    const reg = f && "text" in f && typeof f.text === "string" ? safeJson(f.text) : null;
    /** @type {List} */
    const docs = isObj(reg) && isList(reg.documents) ? reg.documents : [];
    const doc = docs.find((d) => isObj(d) && isObj(d.capture)
                                 && String(d.capture.sha256 ?? "").toLowerCase().replace(/^sha256:/, "") === captureSha);
    if (!isObj(doc) || !isObj(doc.capture)) return null;
    return { actor: typeof doc.capture.actor === "string" ? doc.capture.actor : null };
  }

  /** R16 (`op=sourcekeyed`): a member marks a capture they made as a result from a member-keyed outside source (a paid
   *  people-search database or another fee-bearing record), reached by their own act on their own account under the
   *  vendor's terms. Only that member's own act (R18: never a machine, a daemon or a scheduled consumer), one capture
   *  per act; the mark holds the vendor and the terms, never a query, a search term or a result not captured (R18:
   *  every other field of the call is dropped). Refusals, in order: `MACHINE_CANNOT_MARK`, `NO_SERVICE` (naming the
   *  field), `NO_SUCH_CAPTURE`, `NOT_YOUR_CAPTURE`; each writes nothing. Appended once with `by` and the instant; the
   *  same mark again writes nothing. */
  /** A call that is not an object reads as one naming nothing, so it is refused as a machine's (R16, R18).
   *  @param {unknown} [args] `MarkArgs` @returns {MarkAnswer | SourcesRefusal} */
  markKeyedResult(args = {}) {
    /** @type {Fields} */
    const a = isObj(args) ? args : {};
    const by = this.#memberOf(a.by);
    if (!by) return machineCannotMark();
    const service = str(a.service);
    if (!service || service.length > SERVICE_MAX)
      return noService("service", `the service is the vendor's name, at most ${SERVICE_MAX} characters`);
    if (a.terms !== undefined && a.terms !== null && (typeof a.terms !== "string" || a.terms.length > TERMS_MAX))
      return noService("terms", `the vendor's terms, when stated, are text of at most ${TERMS_MAX} characters`);
    const terms = str(a.terms) || null;
    const captureSha = typeof a.captureSha === "string" ? a.captureSha.trim().toLowerCase() : null;
    if (!captureSha || !HEX64.test(captureSha)) return noSuchCapture(null);
    /** @type {{actor: string | null} | null} */
    let doc;
    try { doc = this.#captureDocument(captureSha); } catch { doc = null; }
    if (!doc) return noSuchCapture(captureSha);
    if (this.#memberOf(doc.actor) !== by) return notYourCapture(captureSha);
    const last = this.#lastMark(captureSha);
    if (last && last.service === service && (last.terms ?? null) === terms && last.by === by)
      return { ok: true, existed: true, captureSha, service, terms, by, at: last.at };
    const at = this.#instant();
    this.#record.transact(() => {
      this.#sql.exec(`INSERT INTO source_keyed_marks (capture_sha, service, terms, by, at) VALUES (?, ?, ?, ?, ?)`,
                     captureSha, service, terms, by, at);
      return { ok: true };
    });
    return { ok: true, captureSha, service, terms, by, at };
  }

  /** @param {string} captureSha @returns {MarkRow | null} */
  #lastMark(captureSha) {
    return this.#one(`SELECT * FROM source_keyed_marks WHERE capture_sha = ? ORDER BY seq DESC LIMIT 1`, captureSha);
  }

  /** R17: a marked capture's `{member_keyed: true, service, by, at, reproducible_by_public: false, grade_cap}` (its
   *  latest mark), else null; never throws. `grade_cap` is one rank below the letter `provenance.captureGrade` answers
   *  for the capture, in `BASIS_GRADES`' order, D staying D. Where it answers no letter (received, unrecorded or an
   *  unruled route) the cap is one rank below the ceiling it names, the most a leg on it could carry; an authored
   *  observation, which earns none, is held at the testimony grade. */
  /** @param {unknown} captureSha @returns {KeyedResult | null} */
  keyedResultOf(captureSha) {
    try {
      const sha = typeof captureSha === "string" ? captureSha.trim().toLowerCase() : "";
      if (!HEX64.test(sha)) return null;
      const m = this.#lastMark(sha);
      if (!m) return null;
      return { member_keyed: true, service: m.service, by: m.by, at: m.at, reproducible_by_public: false,
               grade_cap: this.#gradeCap(sha) };
    } catch { return null; }
  }

  /** @param {string} sha @returns {string} */
  #gradeCap(sha) {
    /* BASIS_GRADES is never empty, and every index read here is within it */
    const weakest = BASIS_GRADES[BASIS_GRADES.length - 1] ?? TESTIMONY_GRADE;
    /** @param {string} letter @returns {string} */
    const below = (letter) => BASIS_GRADES[Math.min(BASIS_GRADES.indexOf(letter) + 1, BASIS_GRADES.length - 1)] ?? weakest;
    /** @type {{grade?: string | null, ceiling?: string | null} | null} */
    let g = null;
    try { g = this.#provenance.captureGrade(sha); } catch { g = null; }
    const grade = g ? g.grade : null, ceiling = g ? g.ceiling : null;
    if (typeof grade === "string" && BASIS_GRADES.includes(grade)) return below(grade);
    if (typeof ceiling === "string" && BASIS_GRADES.includes(ceiling)) return below(ceiling);
    return BASIS_GRADES.includes(TESTIMONY_GRADE) ? TESTIMONY_GRADE : weakest;
  }
}

/* K61: one instance per storage. */
/** @type {WeakMap<SourcesStorage, Sources>} */
const OF = new WeakMap();
/** @param {SourcesStorage | {storage: SourcesStorage}} ctx the Durable Object's state, or its storage
 *  @param {SourcesDeps} [deps] @returns {Sources} */
export function sourcesOf(ctx, deps = {}) {
  const storage = ctx.storage ? ctx.storage : ctx;
  let s = OF.get(storage);
  if (!s) {
    const record = deps.record ?? recordOf(ctx);
    s = new Sources({ storage, record, membership: deps.membership ?? membershipOf(ctx, { record }),
                      doorbell: deps.doorbell ?? (() => doorbellOf(ctx)),
                      provenance: deps.provenance ?? (() => provenanceOf(ctx, { record })), now: deps.now ?? null });
    OF.set(storage, s);
  }
  return s;
}

/* The Durable Object routes this module answers (the control plane routes and stamps them, layer 11). `url` carries
   the stamps (`by`, `viewer`, and for `knockerconsent` the connecting `source` and `now`), read after the body is
   spread so a caller's own copy never wins (D-136). */
export const SOURCES_OP_NAMES = Object.freeze(["knockerconsent", "sourceconsent", "sourceconsentwithdraw", "sourcedisclose",
  "sourcekeyed", "sourcelink", "sourceof", "sourcepublishable", "sourcereadlog", "sourcerung"]);

/** `s` is read only when an arm runs, so a caller listing the arms' names hands in none (a TypeError, as reading a
 *  member of none would raise, when an arm then runs).
 *  @param {Sources | null} s @param {URL} url the request, carrying the control plane's stamps
 *  @param {JsonValue} body the parsed body, null when none
 *  @returns {SourcesOps} */
export function sourcesOps(s, url, body) {
  /** @param {string} k */
  const q = (k) => url.searchParams.get(k);
  /** @returns {Sources} */
  const own = () => { if (!s) throw new TypeError("sources: no instance was handed in"); return s; };
  /** @type {JsonRecord} */
  const b = isObj(body) ? body : {};
  /* each arm hands on the fields its service reads (`DECLARED_OPS`' accepts), the stamps after them, so a caller's
     own copy of a stamp never wins */
  return {
    sourceof: () => own().sourceOf({ captureSha: q("capture") ?? b.captureSha, viewer: q("viewer") }),
    sourcedisclose: () => own().recordDisclosure({ source: b.source, revealed: b.revealed, how: b.how, knownTo: b.knownTo,
      recorded: b.recorded, claimedBy: b.claimedBy, claimedAt: b.claimedAt, confirms: b.confirms, evidence: b.evidence,
      sight: b.sight, by: q("by") }),
    sourcelink: () => own().linkClaim({ source: b.source, to: b.to, evidence: b.evidence, knockerSecret: b.knockerSecret,
                                        by: q("by") }),
    sourceconsent: () => own().recordConsent({ source: b.source, entry: b.entry, audience: b.audience, evidence: b.evidence,
                                               by: q("by") }),
    sourceconsentwithdraw: () => own().withdrawConsent({ source: b.source, entry: b.entry, audience: b.audience, by: q("by") }),
    knockerconsent: () => own().consentBySecret({ ...b, sourceAddress: q("source"), now: q("now") }),
    sourcekeyed: () => own().markKeyedResult({ captureSha: b.captureSha, service: b.service, terms: b.terms, by: q("by") }),
    sourcerung: () => own().rungOf({ source: q("source_id") ?? b.source, viewer: q("viewer") }),
    sourcereadlog: () => own().readLog({ source: q("source_id") ?? b.source, viewer: q("viewer") }),
    /* R8 (T47; K3045): evaluated at this module's own instant; a `now` or `at` in the query or the body is never read */
    sourcepublishable: () => own().publishableAt({ source: q("source_id") ?? b.source, audience: q("audience") ?? b.audience }),
  };
}

/* R21 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  sourcedisclose: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("sources.declared.sourcedisclose", "source-directed: a member appends one disclosure to a source's history — what was revealed, how, to whom it is known, with its evidence — keyed by source id; never edited, a later entry superseding it on read"),
    fields: { accepts: ["source","revealed","how","knownTo","recorded","claimedBy","claimedAt","confirms","evidence","sight"], requires: ["source","revealed","how","knownTo","evidence"] } },
  sourcelink: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("sources.declared.sourcelink", "source-directed: a member claims that two sources are one person, with evidence, keyed by the source pair; recorded as a disclosure and merging nothing"),
    fields: { accepts: ["source","to","evidence","knockerSecret"], requires: ["source","to","evidence"] } },
  sourceconsent: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: "act.sourceconsent.label.about-knocker",
    fields: { accepts: ["source","entry","audience","evidence"], requires: ["source","entry","audience","evidence"] } },
  sourceconsentwithdraw: { classes: ["admin","member","probe"], mutating: true, weight: "reversible", description: localize("sources.declared.sourceconsentwithdraw", "source-directed: a member records the withdrawal of a source's consent for one disclosure and one audience, keyed by (source, entry); binds only later publications, and what is published stays published"),
    fields: { accepts: ["source","entry","audience"], requires: ["source","entry","audience"] } },
  /* R22 (T51; K4206): `requires` is empty by design: every failure answers SECRET_NOT_RECOGNISED, naming no field (R11). The
     weight and description are op-grades' hand row for this op (its ground and sentence), which the declaration must agree with. */
  knockerconsent: { classes: null, mutating: true, weight: "credential", description: localize("sources.declared.knockerconsent", "a source, proving who they are by their knocker secret and holding no account, consents to or withdraws from one disclosure for one audience (sources R11)"),
    fields: { accepts: ["knockerSecret","entry","audience","withdraw"], requires: [] } },
});
