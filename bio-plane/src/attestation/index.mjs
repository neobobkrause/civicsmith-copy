/* attestation — co-attestation and the instance's own key (requirements: `build/requirements/attestation.md`). It asks
 * the timestamp authorities `signatures` names for a trusted timestamp over a capture's hash, and on request a
 * co-archive of its locator (R1–R3); it answers every attestation the record holds for a capture (R7); and it holds the
 * instance's signing key, which signs this instance's receipt for an archive-sourced capture (R4) and the statements
 * later modules ask it to sign (R5, R6). A timestamp proves that the bytes existed at an instant. It never proves where
 * they came from, and never the credibility of their content.
 *
 * Split from `provenance` with N512 (K617, K1193; T25; `build/plan/draft-T25-splits.md` P-2), with no change of
 * meaning: from its `index.mjs`, `attest` and `attestStatus` with their header, `RECEIPT_KIND`, `STATEMENT_KIND`,
 * `instanceStatement`, `attestationsOf` and the receipt block (`receiptStatement`, the key, `signReceipt`,
 * `instanceSign`, `instanceKeyBound`, `instanceKeys`, `signedReceipts`, the `signingKey` option); C-89 from its
 * `checks.mjs` (now `./checks.mjs`); `receipt_keys` and `signed_receipts` from its `schema.mjs` (now `./schema.mjs`);
 * `attestOp` from its `ops.mjs` (now `./ops.mjs`). Provenance R31–R34, R56, R57, R49 and R39 are R1–R7 and R8 here.
 * The comments moved with the code; where one named a provenance requirement that moved, it names this module's.
 *
 * REACHED as `attestationOf(host, deps)` (K61): one instance per host (the Durable Object's `ctx`), created on the first
 * call with `deps` and returned to every later caller. At creation it creates its tables and declares them to
 * record-core's purge (`receipt_keys` exempt, `signed_receipts` keyed to no bundle; R10).
 * `deps`:
 *   record, provenance  the modules it uses, `recordOf(host)` and `provenanceOf(host)` unless a test passes its own.
 *   now           the module's clock, an ISO instant (default: the wall clock); a key's `first_used` and a receipt's
 *                 `signed_at` read it.
 *   instanceName  the instance's name in its receipts (R4), default `unnamed`.
 *   signingKey    the instance's receipt-signing key (R4, K59): an Ed25519 private key, PKCS#8, base64; held as a
 *                 secret by the operator and replaceable. Absent or unreadable, no key is bound (R6): `signReceipt`
 *                 and `instanceSign` answer `RECEIPT_NO_KEY`, and `instanceKeyBound` false. */

import { isPublicHttpsLocator, createSha256 } from "../record-grammar/index.mjs";
import { timestampRequest, parseTimestampResponse, TSA_ENDPOINTS, TSA_CONTENT_TYPE, TSA_ACCEPT, ARCHIVE_SAVE_BASE,
         ARCHIVE_SERVICE, archiveLocatorFrom } from "../tsa.mjs";
import { recordOf } from "../record-core/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { PROVENANCE_ACT_CHECKS } from "../provenance/checks.mjs";
import { ARCHIVE_DEPTH_MAX } from "../ooxml.mjs";
import { ATTEST_CHECKS } from "./checks.mjs";
import { migrateAttestation, ATTESTATION_TABLES, ATTESTATION_EXEMPT } from "./schema.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** @import { RecordCore, RecordContext, RecordStorage, SqlHandle, Row, TableEntry, Refusal as RecordRefusal } from "../record-core/index.mjs" */

export { ATTEST_CHECKS } from "./checks.mjs";
export { ATTESTATION_SCHEMA, ATTESTATION_TABLES, ATTESTATION_EXEMPT, migrateAttestation } from "./schema.mjs";

/* ---- the kinds this module's entries accept and hand back ---- */

/**
 * R1: what `op=attest` asks: the capture's digest, and whether a co-archive of `locator` is also asked (R3). Any value
 * may stand in each member; one that is not as described is refused or ignored as `attest` says.
 * @typedef {{readonly sha256?: unknown, readonly archive?: unknown, readonly locator?: unknown}} AttestBody
 */
/**
 * R2, R3, R8: what `attest` hands the network with a locator: an RFC 3161 request (a POST of the DER request, with the
 * authority's content type and accept), or the co-archive's save (redirects followed).
 * @typedef {{method?: "POST", body?: Uint8Array, headers?: {"content-type": string, accept: string}, redirect?: "follow"}} AttestFetchInit
 */
/**
 * R2, R3, R8: the network as `attest` asks it: an RFC 3161 request to an authority, or the co-archive's save locator.
 * @typedef {(url: string, init: AttestFetchInit) => Promise<Response>} AttestFetch
 */
/**
 * R1: what `holds(sha)` answers: whether the plane's own acquisition receipt names the hash (`acquired: true`), or
 * only the register (`registered: true`); null (or undefined) when the record could not be asked.
 * @typedef {{readonly acquired?: unknown, readonly registered?: unknown} | null | undefined} HoldsAnswer
 */
/**
 * R1–R3: what `attest` works with. `head(sha)` and `put(sha, bytes)` are the evidence store by digest (`head`'s answer
 * is read only for whether it is truthy); `fetch` the network (R8); `holds(sha)` asks the record whether a receipt or
 * the register names the hash (provenance's `registerHolds`, its R5), answering an object whose `acquired` or
 * `registered` is `true`, or null when the record could not be asked; a throw is read as null. `now` the clock, an ISO
 * instant (default: the wall clock).
 * @typedef {Object} AttestDeps
 * @property {(sha: string) => Promise<unknown>} head
 * @property {(sha: string, bytes: Uint8Array) => Promise<unknown>} put
 * @property {AttestFetch} fetch
 * @property {(sha: string) => HoldsAnswer | Promise<HoldsAnswer>} [holds]
 * @property {() => string} [now]
 */
/**
 * R2, R3: one attempt `attest` made, failed or not: an authority's (`kind: "rfc3161"` on success, with the token's
 * digest and size) or the co-archive's (`kind: "co-archive"` on success, with the archived locator). A failure carries
 * its `note`.
 * @typedef {Object} AttestAttempt
 * @property {string} service the authority's endpoint, or `signatures.ARCHIVE_SERVICE`
 * @property {string} attempted the instant, to the second
 * @property {boolean} ok
 * @property {string} [note]
 * @property {"rfc3161" | "co-archive"} [kind]
 * @property {string} [token_sha256]
 * @property {number} [token_bytes]
 * @property {string} [archived_locator]
 */
/**
 * R2: the token `attest` stored, as `op=attest` records it.
 * @typedef {Object} AttestToken
 * @property {string} file `snapshots/timestamp-<first 12 hex>.tsr`
 * @property {"rfc3161"} kind
 * @property {string} service the authority that answered
 * @property {string} sha256 the token's own digest, under which the evidence store holds it
 * @property {number} bytes
 * @property {string} over the capture's digest
 */
/**
 * R1: how a capture with no object under its whole hash is held, when an acquisition receipt names it.
 * @typedef {{form: "parts", on: "acquisition_receipt", detail: string}} HeldInParts
 */
/**
 * R1–R3: `attest`'s answer when the capture was asked about: `ok` when a token was obtained (with `attestation`),
 * else `reason: "NO_ATTESTATION"`; every attempt in `attempts`.
 * @typedef {Object} AttestDone
 * @property {boolean} ok
 * @property {AttestAttempt[]} attempts
 * @property {{service: string, locator: string}} [archive] the co-archive's archived locator (R3)
 * @property {AttestToken} [attestation]
 * @property {HeldInParts} [held]
 * @property {"NO_ATTESTATION"} [reason]
 * @property {string} note
 */
/**
 * R1: a refusal of `attest`: `BAD_SHA` and `NO_SUCH_CAPTURE` with a sentence; `CAPTURE_HELD_IN_PARTS` (C-89.1) with its
 * catalogue row and the digest asked about.
 * @typedef {{ok: false, reason: "BAD_SHA", detail: string}
 *   | {ok: false, reason: "NO_SUCH_CAPTURE", detail: string}
 *   | {ok: false, reason: "CAPTURE_HELD_IN_PARTS", code: "CAPTURE_HELD_IN_PARTS", check: string, translation: string, sha256: string, detail: string}} AttestRefusal
 */
/** R1–R3: everything `attest` answers. @typedef {AttestDone | AttestRefusal} AttestAnswer */
/**
 * R4, R5: a refusal under one of the receipt's rows (provenance's C-103.6, C-103.7), with one fixed sentence.
 * @typedef {{ok: false, reason: "RECEIPT_MALFORMED" | "RECEIPT_NO_KEY", code: "RECEIPT_MALFORMED" | "RECEIPT_NO_KEY", check: string, translation: string, detail: string}} ReceiptRefusal
 */
/**
 * R4: what a receipt states: the instance's name, the instant the bytes were fetched, the retrieval locator and the
 * capture's digest.
 * @typedef {Object} ReceiptFields
 * @property {string} instance
 * @property {string} retrieved
 * @property {string} retrievalLocator
 * @property {string} captureSha
 */
/** R4: what `signReceipt` is asked; any value may stand in each, one that is not as R4 says being `RECEIPT_MALFORMED`. @typedef {{readonly captureSha?: unknown, readonly retrievalLocator?: unknown, readonly retrieved?: unknown}} ReceiptAsk */
/** R4: a signed receipt. @typedef {{ok: true, statement: string, signature: string, key_id: string, public_key: string}} SignedReceipt */
/** R5: a signed statement. @typedef {{ok: true, signature: string, key_id: string, public_key: string}} SignedStatement */
/** R5: a key that has signed. @typedef {{key_id: string, public_key: string, first_used: string}} InstanceKey */
/**
 * R4: a receipt kept for a capture, verified against the public key it was signed with (null when that key is not
 * held).
 * @typedef {Object} KeptReceipt
 * @property {string} capture_sha
 * @property {string} retrieval_locator
 * @property {string} retrieved
 * @property {string} statement
 * @property {string} signature
 * @property {string} key_id
 * @property {string | null} public_key
 * @property {boolean} verified
 */
/**
 * R7: one attestation the record holds, as `attestationsOf` answers it: an RFC 3161 token (`rfc3161`) or a co-archive
 * (`co_archive`), each naming the bundle and path it is recorded in; `inherited` when it is an archive's that the
 * capture was cut out of.
 * @typedef {Object} RecordedAttestation
 * @property {"rfc3161" | "co_archive"} kind
 * @property {string} [service]
 * @property {string} [file]
 * @property {string} [token_sha]
 * @property {string} [locator]
 * @property {string} [at] the matching attempt's instant, as the entry records it
 * @property {string} bundle
 * @property {string} path
 * @property {{from: string, through: number[]}} [inherited]
 */
/**
 * R7: `attestationsOf`'s answer, or its refusal `BAD_SHA`.
 * @typedef {{ok: true, sha256: string, registered: boolean, attestations: RecordedAttestation[], undetermined?: string, note: string}
 *   | {ok: false, reason: "BAD_SHA", detail: string}} AttestationsAnswer
 */
/**
 * R7: what this module asks of `provenance`: the capture's home (its R4), or null when none. A seam without `homeOf`
 * (a register a caller hands in that does not answer homes) is taken; `attestationsOf` then answers that the home's
 * register cannot be read.
 * @typedef {{homeOf?: (captureSha: string) => {readonly bundleId: string} | null}} ProvenanceSeam
 */
/** R4, R5, R10: the storage this module's tables are in. @typedef {RecordStorage & {sql: SqlHandle}} AttestationStorage */
/**
 * What `new Attestation` takes (the header's `deps`).
 * @typedef {Object} AttestationOptions
 * @property {AttestationStorage} storage
 * @property {RecordCore} record
 * @property {ProvenanceSeam} provenance
 * @property {(() => string) | null} [now]
 * @property {unknown} [instanceName] a non-empty text, else `unnamed`
 * @property {unknown} [signingKey] a non-blank text, else no key is bound
 */
/**
 * What `attestationOf` reads on its first call; `record`, `provenance` and `storage` default to the host's.
 * @typedef {Object} AttestationDeps
 * @property {AttestationStorage} [storage]
 * @property {RecordCore} [record]
 * @property {ProvenanceSeam} [provenance]
 * @property {(() => string) | null} [now]
 * @property {unknown} [instanceName]
 * @property {unknown} [signingKey]
 */
/** The host `attestationOf` takes: a Durable Object's state (`{storage}`) or that storage itself, exactly as record-core
 *  takes it (`recordOf`'s `RecordContext | RecordStorage`), since the instance hands the host to `recordOf` and
 *  `provenanceOf` and reads its SqlStorage for its own tables (R10). @typedef {RecordContext | RecordStorage} AttestationHost */
/** A JSON object as parsed, read member by member. @typedef {{readonly [key: string]: unknown}} JsonObject */
/** R7: a register document entry that names the capture, as the climb to its archives reads it. @typedef {{capture: JsonObject, container: unknown}} RecordedEntry */
/** R7: one capture's record. @typedef {{registered: boolean, entries: RecordedEntry[], attestations: RecordedAttestation[], why: string | null}} RecordedFor */

/** The module's name, under which it declares its tables to record-core's purge. */
export const ATTESTATION_MODULE = "attestation";

const te = new TextEncoder();
/** @param {Uint8Array} bytes @returns {string} */
const hexOf = (bytes) => createSha256().update(bytes).hex();
/** @param {ArrayBuffer} b @returns {string} */
const hexBytes = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
/** @param {unknown} v @returns {v is JsonObject} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {string} iso @returns {string} */
const secondOf = (iso) => String(iso).replace(/\.\d+Z$/, "Z");
/** @param {ArrayBuffer | Uint8Array} bytes @returns {string} */
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
/** @param {string} s @returns {Uint8Array} */
const unb64 = (s) => Uint8Array.from(atob(String(s)), (c) => c.charCodeAt(0));
/* A JSON parse that answers null for text that does not parse. */
/** @param {string} text @returns {unknown} */
function safeJson(text) {
  try { return JSON.parse(text); } catch { return null; }
}
/* A digest as the register keys it: a `sha256:` prefix and case ignored (provenance R5). */
/** @param {unknown} v @returns {string | null} */
const bareSha = (v) => (typeof v === "string" ? v.trim().replace(/^sha256:/, "").toLowerCase() : null);
/* What a failed attempt notes: the error's message, else the thrown value, as text. */
/** @param {unknown} e @returns {string} */
const failNote = (e) => String((e instanceof Error && e.message) || e).slice(0, 120);
/* A list, read element by element. */
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);

/* A refusal carrying its catalogue row. The code is a literal at each site, so DEC-49's guard reads which code a region
   mints. The receipt's rows are provenance's C-103 (its R58), imported. */
/** @param {"RECEIPT_MALFORMED" | "RECEIPT_NO_KEY"} code @param {string} detail @returns {ReceiptRefusal} */
const actRefusal = (code, detail) => {
  const row = code === "RECEIPT_MALFORMED" ? PROVENANCE_ACT_CHECKS.RECEIPT_MALFORMED : PROVENANCE_ACT_CHECKS.RECEIPT_NO_KEY;
  return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail };
};

/* Trusted timestamps: why the plane asks for them at all.
 *
 * A trusted timestamp (RFC 3161) is a signature by a third party over a hash and an instant, under a key outside our
 * control, so it proves the capture EXISTED at the claimed instant, which is the part an attacker holding a write
 * token cannot forge.
 *
 * Every attempt is recorded, successes and failures alike, in the shape C-18.1 requires. The doctrine is explicit
 * that a failed attempt is recorded with its reason and never omitted: a provenance register showing no attempt and
 * one showing an attempt that failed are different claims, and collapsing them would let an absence read as a
 * success. */
/** R1–R3 — `attest({sha256, archive, locator}, {head, put, fetch, holds, now})`. `head(sha)` and `put(sha, bytes)`
 *  are the evidence store by digest; `fetch` the network (R8: only the compiled endpoints `signatures` names are
 *  asked); `holds(sha)` asks the record whether a receipt or the register names the hash (provenance's
 *  `registerHolds`, its R5), and answers null when the record could not be asked. Answers `{ok, attempts, archive?,
 *  attestation?, held?, note}` or a refusal (`BAD_SHA`, `CAPTURE_HELD_IN_PARTS`, `NO_SUCH_CAPTURE`). Never throws for
 *  a well-formed call. */
/**
 * @param {AttestBody | null | undefined} body
 * @param {AttestDeps} deps
 * @returns {Promise<AttestAnswer>}
 */
export async function attest(body, deps) {
  const sha = typeof body?.sha256 === "string" ? body.sha256.toLowerCase() : "";
  if (!body || !/^[0-9a-f]{64}$/.test(sha))
    return { ok: false, reason: "BAD_SHA", detail: localize("attestation.index.attest_takes_sha", "attest takes the sha256 of a capture already in the store") };
  const { head, put, fetch: fetchFn, holds, now = () => new Date().toISOString() } = deps;
  /* D-530: A MISS ON THE WHOLE-HASH KEY IS NOT ABSENCE. A document over one part
     is stored ONLY as its parts, each under its own hash, and never under the
     whole's (D-469, D-476), so this head misses for every such capture - and the
     setup surface attests the whole hash straight after acquiring it. The
     refusal it gave, "nothing in this store has that hash; capture the document
     before attesting it", was false for bytes the record holds and sent a member
     to capture them again. So a miss asks the store the whole-document question
     (Intake Doctrine section 8, D-476's `registerholds`), and three answers are
     kept apart:
       - the plane's own ACQUISITION RECEIPT names the hash: the plane hashed
         these bytes as they arrived and keeps them in parts, and no caller can
         write that row. The hash is attested, and the answer says how it is held.
       - only the REGISTER names it: a row `op=promote` wrote from what its caller
         named, without reading R2 (D-45). A timestamp is not rested on that
         alone, and the bytes are not called absent either: CAPTURE_HELD_IN_PARTS.
       - neither, or the store did not answer: NO_SUCH_CAPTURE, saying what was
         asked rather than that nothing anywhere holds the bytes. */
  /** @type {HeldInParts | null} */
  let held = null;
  if (!(await head(sha))) {
    /** @type {HoldsAnswer} */
    let holdsAnswer = null;
    try { holdsAnswer = typeof holds === "function" ? await holds(sha) : null; } catch { holdsAnswer = null; }
    if (holdsAnswer && holdsAnswer.acquired === true) {
      held = { form: "parts", on: "acquisition_receipt",
               detail: localize("attestation.index.held_in_parts", "no object is stored under this hash, because the document was captured in parts and only its parts are stored, each under its own hash. Your team's Civicsmith hashed the whole document as it arrived and recorded that receipt, which is what this attestation rests on.") };
    } else {
      /* DEC-49 REGION is-attest-parts */
      if (holdsAnswer && holdsAnswer.registered === true)
        return { ok: false, reason: "CAPTURE_HELD_IN_PARTS", code: "CAPTURE_HELD_IN_PARTS",
          check: ATTEST_CHECKS.CAPTURE_HELD_IN_PARTS.check, translation: ATTEST_CHECKS.CAPTURE_HELD_IN_PARTS.translation,
          sha256: sha,
          detail: localize("attestation.index.register_names_bytes", "the record's register names these bytes, but no object is stored under this hash and your team's Civicsmith holds no receipt of having acquired them, which is the shape of a document kept only in parts. A register row is written from what the promoting caller named, so a timestamp is not rested on it alone. Nothing here says the bytes are missing.") };
      /* END DEC-49 REGION is-attest-parts */
      return { ok: false, reason: "NO_SUCH_CAPTURE",
               detail: holdsAnswer
                 ? localize("attestation.index.no_such_capture", "no object is stored under that hash, the register holds no row for it under a record that exists, and your team's Civicsmith holds no receipt of having acquired it")
                 : localize("attestation.index.no_such_capture_unasked", "no object is stored under that hash, and the store could not be asked whether its register or an acquisition receipt names it, so this is not a finding that the record lacks the bytes") };
    }
  }

  const stamp = () => secondOf(now());
  /** @type {AttestAttempt[]} */
  const attempts = [];
  /** @type {{token: Uint8Array, tokenSha: string, service: string} | null} */
  let got = null;
  for (const endpoint of TSA_ENDPOINTS) {
    const attempted = stamp();
    try {
      const { der } = timestampRequest(sha);
      const res = await fetchFn(endpoint, {
        method: "POST", body: der,
        headers: { "content-type": TSA_CONTENT_TYPE, accept: TSA_ACCEPT },
      });
      if (!res.ok) {
        attempts.push({ service: endpoint, attempted, ok: false, note: `http ${res.status}` });
        continue;
      }
      const parsed = parseTimestampResponse(new Uint8Array(await res.arrayBuffer()), sha);
      if (!parsed.ok) {
        attempts.push({ service: endpoint, attempted, ok: false, note: parsed.reason });
        continue;
      }
      const tokenSha = hexBytes(await crypto.subtle.digest("SHA-256", parsed.token));
      await put(tokenSha, parsed.token);
      got = { token: parsed.token, tokenSha, service: endpoint };
      attempts.push({ service: endpoint, attempted, ok: true, kind: "rfc3161",
                      token_sha256: tokenSha, token_bytes: parsed.token.length });
      break;
    } catch (e) {
      attempts.push({ service: endpoint, attempted, ok: false, note: failNote(e) });
    }
  }

  /* The opt-in second path. Off unless the caller asks, because asking a
     public archive to fetch a URL publishes the fact of interest, and that
     is a tactical judgement rather than a default. */
  /** @type {{service: string, locator: string} | null} */
  let archive = null;
  if (body.archive === true) {
    const attempted = stamp();
    const locator = typeof body.locator === "string" ? body.locator : "";
    if (!isPublicHttpsLocator(locator)) {
      attempts.push({ service: ARCHIVE_SERVICE, attempted, ok: false,
                      note: word("attestation.note.public_https_locator") });
    } else {
      try {
        const res = await fetchFn(ARCHIVE_SAVE_BASE + locator, { redirect: "follow" });
        const archived = archiveLocatorFrom(res, locator);
        if (res.ok && archived) {
          archive = { service: ARCHIVE_SERVICE, locator: archived };
          attempts.push({ service: ARCHIVE_SERVICE, attempted, ok: true,
                          kind: "co-archive", archived_locator: archived });
        } else {
          attempts.push({ service: ARCHIVE_SERVICE, attempted, ok: false,
                          note: res.ok ? word("attestation.note.archived_returned_locator") : `http ${res.status}` });
        }
      } catch (e) {
        attempts.push({ service: ARCHIVE_SERVICE, attempted, ok: false, note: failNote(e) });
      }
    }
  }

  if (got) return {
    ok: true,
    attempts,
    ...(archive ? { archive } : undefined),
    attestation: {
      file: `snapshots/timestamp-${got.tokenSha.slice(0, 12)}.tsr`,
      kind: "rfc3161", service: got.service, sha256: got.tokenSha, bytes: got.token.length,
      over: sha,
    },
    note: word("attestation.note.trusted_timestamp_capture"),
    ...(held ? { held } : undefined),
  };
  return {
    ok: false,
    attempts,
    ...(archive ? { archive } : undefined),
    reason: "NO_ATTESTATION",
    note: word("attestation.note.attempt_recorded_register"),
  };
}

/** The HTTP status `op=attest` answers each outcome with (the control plane's envelope keeps it).
 *  @param {{readonly ok?: unknown, readonly reason?: unknown} | null | undefined} a `attest`'s answer
 *  @returns {number} */
export function attestStatus(a) {
  if (a && a.ok) return 200;
  const reason = a && a.reason;
  return reason === "BAD_SHA" ? 400 : reason === "CAPTURE_HELD_IN_PARTS" ? 409 : reason === "NO_SUCH_CAPTURE" ? 404 : 502;
}

/* ======================================================================= *
 * R4, R5: THE INSTANCE KEY'S STATEMENTS. A receipt (R4) is `bio-receipt/1`; a later module's statement (R5) is
 * any other kind, so no statement signed for a later module can be read as a receipt.
 * ======================================================================= */

/** The kind of R4's receipt statement, and the form of every statement kind (R5). */
export const RECEIPT_KIND = "bio-receipt/1";
export const STATEMENT_KIND = /^[a-z][a-z0-9-]*\/[0-9]+$/;

/** R5 — exactly `${kind}\nsha256: ${sha}\n`. Throws when `kind` is the receipt's or not of `STATEMENT_KIND`'s form.
 *  @param {unknown} kind `<name>/<version>`, never `RECEIPT_KIND`
 *  @param {unknown} sha the digest stated, written as text
 *  @returns {string}
 *  @throws {Error} when `kind` is not a statement kind */
export function instanceStatement(kind, sha) {
  if (typeof kind !== "string" || !STATEMENT_KIND.test(kind) || kind === RECEIPT_KIND)
    throw new Error(`instanceStatement: kind ${JSON.stringify(kind)} is ${kind === RECEIPT_KIND ? "the receipt's own"
      : "not of the form <name>/<version>"}; a statement for a later module is never a receipt`);
  return `${kind}\nsha256: ${sha}\n`;
}

/** R4 — the exact statement a receipt signs, UTF-8.
 *  @param {ReceiptFields} fields
 *  @returns {string} */
export function receiptStatement({ instance, retrieved, retrievalLocator, captureSha }) {
  return `${RECEIPT_KIND}\ninstance: ${instance}\nfetched: ${retrieved}\nlocator: ${retrievalLocator}\nsha256: ${captureSha}\n`;
}

/** @returns {ReceiptRefusal} */
const noKey = () => actRefusal("RECEIPT_NO_KEY",
  localize("attestation.index.no_key_detail", "your team's Civicsmith holds no receipt-signing key it can read, so nothing is signed. Whoever hosts your team's Civicsmith sets one as a secret; nothing is claimed signed until then"));

/* ======================================================================= *
 * THE MODULE
 * ======================================================================= */

export class Attestation {
  /** @type {SqlHandle} */ #sql;
  /** @type {RecordCore} */ #record;
  /** @type {ProvenanceSeam} */ #provenance;
  /** @type {() => string} */ #now;
  /** @type {string} */ #instanceName;
  /** @type {string | null} */ #signingKey;

  /** @param {AttestationOptions} options */
  constructor({ storage, record, provenance, now, instanceName, signingKey }) {
    this.#sql = storage.sql;
    this.#record = record;
    this.#provenance = provenance;
    this.#now = typeof now === "function" ? now : () => new Date().toISOString();
    this.#instanceName = typeof instanceName === "string" && instanceName ? instanceName : "unnamed";
    this.#signingKey = typeof signingKey === "string" && signingKey.trim() ? signingKey.trim() : null;
    /** @type {{ok: true} | RecordRefusal | undefined} what record-core's purge answered this module's declaration, set by `attestationOf` */
    this.purgeDeclared;
  }

  /** @param {string} q @param {...(string | null)} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.#sql.exec(q, ...a)]; }

  /** This module's tables (R10), created or brought up to shape. Called by the host at every boot; idempotent.
   *  @returns {{ok: true}} */
  migrate() {
    migrateAttestation(this.#sql);
    return { ok: true };
  }

  /** R7 · K171 (13), K176 — every attestation the record holds for a capture, for `filings`' exhibits (its R9): read
   *  from the document entries of the capture's home (provenance R4) that name it, in the order recorded, each naming
   *  the bundle and the file it is recorded in. Two eras of the same facts are read alike: the daemon's `timestamp
   *  {authority, token_file}` and bare `co_archive` locator (State Rules v1.5 §4.1), and `op=attest`'s answer as the
   *  plane records it, `attestations: [{kind: "rfc3161", service, file, sha256}]` and `co_archive {service, locator}`.
   *  `at` is the instant of the entry's matching attempt, when the entry recorded one. It asks no authority and
   *  verifies no token's signature, and says so. An empty list is the earned "none recorded" only when the home's
   *  register was read; with no home (a capture registered only by its parts has none under the whole's digest) or an
   *  unreadable register the answer is `undetermined`, with why (provenance R37).
   *
   *  N688 · K1852 (1): a file cut out of a captured archive carries the archive's co-attestation unchanged. When an
   *  entry naming the capture states `capture.method: "unpacked"` with a `container` block (provenance R42), the same
   *  read is applied to `container.archive_sha256`, and to that archive's own archive in turn, through at most
   *  `ARCHIVE_DEPTH_MAX` archives (ooxml R30). Each of an archive's attestations is answered as its entry states it,
   *  with `inherited: {from, through}`: `from` the archive whose entry records it, `through` the entry indexes from
   *  that archive down to this capture, outermost first (the shape of provenance R59's `archive.through`). The
   *  capture's own come first and carry no `inherited`. A chain past the bound, an archive whose register cannot be
   *  read, or a container block that names no archive, is stated in `undetermined` beside what was read. */
  /** @param {unknown} captureSha @returns {AttestationsAnswer} */
  attestationsOf(captureSha) {
    const s = bareSha(captureSha);
    if (!s || !/^[0-9a-f]{64}$/.test(s))
      return { ok: false, reason: "BAD_SHA", detail: localize("attestation.index.takes_sha_of_capture", "attestationsOf takes the sha256 of a capture: 64 hex characters") };
    const own = this.#recordedFor(s);
    /** @type {RecordedAttestation[]} */
    const out = [...own.attestations];
    const why = own.why ? [own.why] : [];
    let unpacked = false;
    /* Each archive this capture (or an archive above it) was cut out of, nearest first, read as the capture's own
       record is read. `through` is the indexes from the archive just read down to the capture; `depth` the number of
       archives read on this chain so far. */
    /** @param {RecordedEntry[]} entries @param {number[]} through @param {number} depth @returns {void} */
    const climb = (entries, through, depth) => {
      for (const d of entries) {
        if (d.capture.method !== "unpacked") continue;
        unpacked = true;
        const c = isObj(d.container) ? d.container : null;
        const archive = c ? bareSha(c.archive_sha256) : null;
        const index = c ? c.index : null;
        const named = through.length ? word("attestation.archive_above_through", { through: String(through.join(", ")) }) : "this capture";
        if (!archive || !/^[0-9a-f]{64}$/.test(archive) || typeof index !== "number" || !Number.isInteger(index) || index < 0) {
          why.push(word("attestation.record_states_cut", { named: String(named) }));
          continue;
        }
        const path = [index, ...through];
        if (depth >= ARCHIVE_DEPTH_MAX) {
          why.push(localize("attestation.index.nest_deeper", "the archives it was cut out of nest deeper than ARCHIVE_DEPTH_MAX ({max}): the archive {archive} (through entries {path}) was not read, so its attestations are not here", { max: String(ARCHIVE_DEPTH_MAX), archive, path: path.join(", ") }));
          continue;
        }
        const above = this.#recordedFor(archive);
        for (const a of above.attestations) out.push({ ...a, inherited: { from: archive, through: path } });
        if (above.why) why.push(word("attestation.archive_cut_through", { archive: String(archive), path: String(path.join(", ")), why: String(above.why) }));
        climb(above.entries, path, depth + 1);
      }
    };
    climb(own.entries, [], 0);
    const note = word("attestation.note.read_record_holds", { value: unpacked ? word("attestation.capture_cut_captured") : "" });
    return { ok: true, sha256: s, registered: own.registered, attestations: out,
             ...(why.length ? { undetermined: why.join("; ") } : undefined), note };
  }

  /* One capture's record, as R7 reads it: whether a register row names it under an existing bundle, the document
     entries of its home's register that name it (each with a `capture` block), the attestations those entries state,
     each naming its bundle and path, and why the answer is undetermined, when it is. Reads only; never throws. */
  /** @param {string} s @returns {RecordedFor} */
  #recordedFor(s) {
    const PATH = "data/provenance.json";
    const seam = this.#provenance;
    if (typeof seam.homeOf !== "function")
      return { registered: false, entries: [], attestations: [], why: word("attestation.home_cannot_read", { path: String(PATH) }) };
    const home = seam.homeOf(s);
    /** @param {string} why @returns {RecordedFor} */
    const none = (why) => ({ registered: !!home, entries: [], attestations: [], why });
    if (!home)
      return none(word("attestation.register_row_names"));
    const f = this.#record.readFile(home.bundleId, PATH);
    if (!f) return none(word("attestation.home_carries", { bundle_id: String(home.bundleId), path: String(PATH) }));
    if (!("text" in f) || typeof f.text !== "string") return none(word("attestation.home_held_blob", { path: String(PATH) }));
    const reg = safeJson(f.text);
    if (!isObj(reg) || !isList(reg.documents)) return none(word("attestation.home_cannot_read", { path: String(PATH) }));
    /** @param {unknown} v @returns {string | null} */
    const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
    /** @type {RecordedEntry[]} */
    const entries = [];
    /** @type {RecordedAttestation[]} */
    const out = [];
    const documents = reg.documents;
    for (const d of documents) {
      if (!isObj(d)) continue;
      const capture = d.capture;
      if (!isObj(capture) || bareSha(capture.sha256) !== s) continue;
      entries.push({ capture, container: d.container });
      /** @type {JsonObject[]} */
      const tries = isList(d.attestation_attempts) ? d.attestation_attempts.filter(isObj) : [];
      /** @param {(a: JsonObject) => unknown} match @returns {{at: string} | undefined} */
      const when = (match) => { const a = tries.find(match); const at = a ? a.attempted : null; return typeof at === "string" && at.trim() ? { at } : undefined; };
      const where = { bundle: home.bundleId, path: PATH };
      const timestamp = d.timestamp;
      if (isObj(timestamp)) {
        const service = str(timestamp.service) || str(timestamp.authority);
        const file = str(timestamp.token_file);
        out.push({ kind: "rfc3161", ...(service ? { service } : undefined),
                   ...(file ? { file } : undefined),
                   ...(service ? when((a) => a.ok === true && a.service === service && a.kind !== "co-archive") : undefined), ...where });
      }
      /** @type {readonly unknown[]} */
      const recorded = isList(d.attestations) ? d.attestations : [];
      for (const t of recorded) {
        if (!isObj(t) || t.kind !== "rfc3161") continue;
        const tokenSha = bareSha(t.sha256);
        const service = str(t.service), file = str(t.file);
        out.push({ kind: "rfc3161", ...(service ? { service } : undefined),
                   ...(file ? { file } : undefined), ...(tokenSha ? { token_sha: tokenSha } : undefined),
                   ...when((a) => a.ok === true && tokenSha && bareSha(a.token_sha256) === tokenSha), ...where });
      }
      const coArchive = d.co_archive;
      /** @type {{service?: string | null, locator: string | null} | null} */
      const co = typeof coArchive === "string" ? { service: null, locator: str(coArchive) }
               : isObj(coArchive) ? { service: str(coArchive.service), locator: str(coArchive.locator) } : null;
      if (co && co.locator)
        out.push({ kind: "co_archive", ...(co.service ? { service: co.service } : undefined), locator: co.locator,
                   ...when((a) => a.ok === true && a.kind === "co-archive" && a.archived_locator === co.locator), ...where });
    }
    return { registered: true, entries, attestations: out, why: null };
  }

  /* ===================================================================== *
   * R4 · K59: THE INSTANCE SIGNS ITS OWN RECEIPT FOR AN ARCHIVE-SOURCED CAPTURE (ARCHIVE-FALLBACK §Shape on the
   * capture): that on this date it fetched these bytes from this retrieval locator and they hashed to this value.
   * One key per instance, held as a secret and replaceable by the operator; every public key it signed with is kept,
   * so a receipt signed before a replacement stays verifiable against the key it was signed with.
   * ===================================================================== */

  /** The exact statement a receipt signs, UTF-8 (`receiptStatement`, above).
   *  @param {ReceiptFields} fields @returns {string} */
  static receiptStatement(fields) { return receiptStatement(fields); }

  /* The bound key, or null when none is bound or the one bound cannot be read (not base64, not an Ed25519 PKCS#8
     key): an unreadable key is no key (R6), so every door that asks answers `RECEIPT_NO_KEY` rather than throwing. */
  /** @returns {Promise<{priv: CryptoKey, pub: string, keyId: string} | null>} */
  async #key() {
    if (!this.#signingKey) return null;
    try {
      const priv = await crypto.subtle.importKey("pkcs8", unb64(this.#signingKey), { name: "Ed25519" }, true, ["sign"]);
      const jwk = await crypto.subtle.exportKey("jwk", priv);
      if (typeof jwk.x !== "string") return null;   /* no public part: an unreadable key, as reading `x` would throw */
      const pub = Uint8Array.from(atob(jwk.x.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - jwk.x.length % 4) % 4)), (c) => c.charCodeAt(0));
      return { priv, pub: b64(pub), keyId: hexOf(pub) };
    } catch {
      return null;
    }
  }

  /* The instance key's one signing site (R4, R5): signs `statement`, UTF-8, and records the key in `receipt_keys`
     the first time it signs anything; null when no key is bound. */
  /** @param {string} statement @returns {Promise<{signature: string, key_id: string, public_key: string, at: string} | null>} */
  async #signWith(statement) {
    const key = await this.#key();
    if (!key) return null;
    const signature = b64(await crypto.subtle.sign({ name: "Ed25519" }, key.priv, te.encode(statement)));
    const at = this.#now();
    this.#sql.exec(`INSERT OR IGNORE INTO receipt_keys (key_id, public_key, first_used) VALUES (?, ?, ?)`,
                   key.keyId, key.pub, at);
    return { signature, key_id: key.keyId, public_key: key.pub, at };
  }

  /** R4 — signs and keeps the receipt for an archive-sourced capture. Answers `{ok, statement, signature, key_id,
   *  public_key}`, or `RECEIPT_NO_KEY` when no key is bound (stated, never a silent skip), or `RECEIPT_MALFORMED`. */
  /** @param {ReceiptAsk} [ask] @returns {Promise<SignedReceipt | ReceiptRefusal>} */
  async signReceipt({ captureSha, retrievalLocator, retrieved } = {}) {
    const s = bareSha(captureSha);
    if (!s || !/^[0-9a-f]{64}$/.test(s) || typeof retrievalLocator !== "string" || !retrievalLocator
        || typeof retrieved !== "string" || !retrieved)
      return actRefusal("RECEIPT_MALFORMED",
        localize("attestation.index.receipt_names", "a receipt names the capture's sha256, the retrieval locator and the instant it was fetched"));
    const statement = receiptStatement({ instance: this.#instanceName, retrieved, retrievalLocator, captureSha: s });
    const signed = await this.#signWith(statement);
    if (!signed) return noKey();
    this.#sql.exec(`INSERT OR REPLACE INTO signed_receipts
                      (capture_sha, retrieval_locator, retrieved, statement, signature, key_id, signed_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)`, s, retrievalLocator, retrieved, statement, signed.signature,
                   signed.key_id, signed.at);
    return { ok: true, statement, signature: signed.signature, key_id: signed.key_id, public_key: signed.public_key };
  }

  /** R5 · DEC-111: the statement the instance key signs for a later module (`instanceStatement`, above). */
  /** @param {unknown} kind @param {unknown} sha @returns {string} @throws {Error} as `instanceStatement` */
  instanceStatement(kind, sha) { return instanceStatement(kind, sha); }

  /** R5 — signs a statement `instanceStatement` makes with the instance key of R4, recording the key in
   *  `receipt_keys`: `{ok, signature, key_id, public_key}`, or `RECEIPT_NO_KEY` when no key is bound. Any other text
   *  throws, as `instanceStatement` does, before the key is asked: this door never signs a receipt (R4's statement). */
  /** @param {unknown} statement @returns {Promise<SignedStatement | ReceiptRefusal>} @throws {Error} for a text `instanceStatement` does not make */
  async instanceSign(statement) {
    const m = typeof statement === "string" ? /^([^\n]*)\nsha256: ([^\n]*)\n$/.exec(statement) : null;
    if (!m || instanceStatement(m[1], m[2]) !== statement)
      throw new Error("instanceSign: the statement is not one instanceStatement makes");
    const signed = await this.#signWith(statement);
    if (!signed) return noKey();
    return { ok: true, signature: signed.signature, key_id: signed.key_id, public_key: signed.public_key };
  }

  /** R6 · N504 — whether an instance key is bound, so that `instanceSign` would sign: `true` or `false`, a key that
   *  cannot be read answering `false`. It signs nothing and writes nothing (`receipt_keys` and every `first_used` stay
   *  as they were), so a later module can ask before its first real statement. Asynchronous, as reading the key is;
   *  never rejects. */
  /** @returns {Promise<boolean>} */
  async instanceKeyBound() {
    try { return !!(await this.#key()); } catch { return false; }
  }

  /** R5 — every key that has signed anything, `[{key_id, public_key, first_used}]` in the order first used; the
   *  private part is never stored, so never answered. */
  /** @returns {InstanceKey[]} */
  instanceKeys() {
    return this.#rows(`SELECT key_id, public_key, first_used FROM receipt_keys ORDER BY first_used, key_id`)
      .map((r) => /** @type {InstanceKey} decodes a `receipt_keys` row (R10: this module's own table) */
        ({ key_id: r.key_id, public_key: r.public_key, first_used: r.first_used }));
  }

  /** R4 — the receipts signed for a capture, each verified against the public key it was signed with (kept). */
  /** @param {unknown} captureSha @returns {Promise<KeptReceipt[]>} */
  async signedReceipts(captureSha) {
    const s = bareSha(captureSha) || "";
    /** @type {KeptReceipt[]} */
    const out = [];
    for (const row of this.#rows(`SELECT sr.*, k.public_key FROM signed_receipts sr
                                  LEFT JOIN receipt_keys k ON k.key_id = sr.key_id
                                 WHERE sr.capture_sha = ? ORDER BY sr.retrieved`, s)) {
      const r = /** @type {{capture_sha: string, retrieval_locator: string, retrieved: string, statement: string, signature: string, key_id: string, public_key: string | null}} decodes a `signed_receipts` row and its key (R10: this module's own tables) */ (row);
      let verified = false;
      if (r.public_key) {
        try {
          const pub = await crypto.subtle.importKey("raw", unb64(r.public_key), { name: "Ed25519" }, false, ["verify"]);
          verified = await crypto.subtle.verify({ name: "Ed25519" }, pub, unb64(r.signature), te.encode(r.statement));
        } catch { verified = false; }
      }
      out.push({ capture_sha: r.capture_sha, retrieval_locator: r.retrieval_locator, retrieved: r.retrieved,
                 statement: r.statement, signature: r.signature, key_id: r.key_id, public_key: r.public_key ?? null,
                 verified });
    }
    return out;
  }
}

/** @type {WeakMap<object, Attestation>} */
const instances = new WeakMap();

/** The one attestation instance for `host` (the Durable Object's `ctx`, with its `storage`); `deps` are read on the
 *  first call only. At creation it creates its tables and declares them to purge (record-core R21, R46; R10):
 *  `signed_receipts` keyed to no bundle, `receipt_keys` exempt. Provenance is reached first, so the module earlier in
 *  the order declares its own tables first. The declaration's answer is kept as `purgeDeclared`. */
/** @param {AttestationHost} host @param {AttestationDeps} [deps] @returns {Attestation} */
export function attestationOf(host, deps) {
  let a = instances.get(host);
  if (!a) {
    /** @type {AttestationDeps} */
    const d = deps || {};
    const record = d.record || recordOf(host);
    /** @type {*} the host handed to provenance, left unstated: `provenanceOf` takes a host with a storage whose `sql` is its
        `Sql`, where this module takes record-core's host (a bare storage among it, which a caller hands only with its own
        provenance) and record-core's `SqlHandle` (whose rows end `void`, where provenance states `undefined`); it waits on
        provenance's `Sql` taking record-core's `SqlHandle` */
    const provenanceHost = host;
    const provenance = d.provenance || provenanceOf(provenanceHost, { record });
    /* The host is a Durable Object's state (`{storage}`) or that storage itself, as record-core takes it; this module's
       own tables (R10) live in its SqlStorage, which the reader has no description of, read here as this module's channel. */
    const storage = d.storage || /** @type {AttestationStorage} */ (host.storage ? host.storage : host);
    a = new Attestation({ ...d, storage, record, provenance });
    instances.set(host, a);
    a.migrate();
    /** @type {Array<string | TableEntry>} */
    const tables = [];
    for (const t of ATTESTATION_TABLES) tables.push({ name: t.name, keys: [...t.keys] });
    a.purgeDeclared = record.declarePurge(ATTESTATION_MODULE, tables,
                                          { exempt: [...ATTESTATION_EXEMPT] });
  }
  return a;
}

export { attestOp } from "./ops.mjs";
