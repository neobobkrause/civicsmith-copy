/* Reading a Wayback CDX index, and deciding which row (if any) may stand in for
 * a document we cannot reach directly.
 *
 * PURE ON PURPOSE. Every judgement the archive fallback makes lives here and
 * none of the plumbing does, so the rules can be asserted against fixtures in
 * milliseconds and the network path has nothing to decide.
 *
 * Everything below is written against MEASURED behaviour, 2026-07-31, through
 * the plane's own egress (MEASUREMENTS.md). Three of the assumptions the design
 * document carried were wrong, and each one is a refusal here rather than a
 * comment:
 *
 *   1. `length` is the COMPRESSED WARC RECORD SIZE, not the body length. A row
 *      declaring 6255 fetched at 32,564 bytes. It is never a fixity check and
 *      never a size check on our bytes, so nothing here compares it to anything.
 *   2. A shared digest can mean an EMPTY BODY. 3I42H3S6NNFQ2MSVX7XZKYAYSCX5QBYJ
 *      is base32(SHA-1(empty)) and appeared twice in a five-row sample, on two
 *      301s. Digest equality that costs nothing to produce is not evidence, so
 *      the empty digest is excluded by name.
 *   3. Most rows are not 200. Three of five sampled were usable. A fallback
 *      taking "the most recent row" records a redirect as the document.
 *
 * The through-line is the same one D-104 encodes for governed refusals: an
 * equality or an outcome that costs nothing to produce must never be read as
 * evidence.
 */

/** base32(SHA-1("")). Wayback computes its digest over the response BODY, so
 *  every empty-bodied capture in the index carries this exact value. Two rows
 *  agreeing on it agree on nothing. */
import { word, localize } from "./setup-words/index.mjs";

/** @import { JsonValue } from "./record-grammar/bundle.mjs" */

/**
 * One cell of a CDX row: a JSON value as the index wrote it, or absent where the row was shorter than its header.
 * @typedef {JsonValue | undefined} CdxCell
 */
/**
 * One row of a CDX index, keyed by the header's names (R27): `timestamp`, `original`, `statuscode`, `digest`,
 * `mimetype`, `length`, `urlkey` among them, each as the index wrote it.
 * @typedef {{[column: string]: CdxCell}} CdxRow
 */
/**
 * What `rowRefusal` and `selectCapture` are handed as a row: a row, or anything else, which is "not a row" (R29).
 * @typedef {CdxRow | string | number | boolean | null | undefined} CdxEntry
 */
/**
 * `parseCdx`'s answer (R27).
 * @typedef {{ok: true, rows: CdxRow[]} | {ok: false, reason: string, detail?: string}} CdxParse
 */
/**
 * A row refused, or later than the bound, with its reason (R30).
 * @typedef {Object} CdxRejection
 * @property {CdxCell} timestamp the row's own timestamp; for an entry that is not a row, the entry itself when it is empty, else absent
 * @property {string} refused
 */
/**
 * The capture chosen to stand in for the document (R31, R36).
 * @typedef {Object} CdxChoice
 * @property {string | null} urlkey the archive's own key for the address, `null` when the row carried none
 * @property {CdxCell} timestamp 14 digits, as the row wrote it
 * @property {string | null} archived_at
 * @property {CdxCell} original a non-empty address
 * @property {CdxCell | null} mimetype
 * @property {string} statuscode
 * @property {CdxCell} digest
 * @property {string | null} warc_record_length the archive's compressed record size, never compared
 */
/**
 * `selectCapture`'s answer (R30, R31).
 * @typedef {{ok: true, chosen: CdxChoice, rejected: CdxRejection[], usable_count: number}
 *   | {ok: false, reason: string, detail: string, considered: CdxRejection[]}} CdxSelection
 */
/**
 * The facts of a chosen capture a hop and a replay address read: `selectCapture`'s `chosen`, or any record of its shape.
 * @typedef {{readonly urlkey?: CdxCell, readonly timestamp?: CdxCell, readonly archived_at?: CdxCell,
 *   readonly original?: CdxCell, readonly mimetype?: CdxCell, readonly statuscode?: CdxCell, readonly digest?: CdxCell,
 *   readonly warc_record_length?: CdxCell}} CdxChosenFacts
 */
/**
 * The archive's provenance hop (R34, R36).
 * @typedef {Object} ArchiveHop
 * @property {string} who
 * @property {string} asserts
 * @property {string} evidence
 * @property {false} bound
 * @property {string} unsigned_reason
 * @property {string} via
 * @property {CdxCell} document_address the CDX original
 */

export const EMPTY_BODY_DIGEST = "3I42H3S6NNFQ2MSVX7XZKYAYSCX5QBYJ";

/** MEASURED: `output=json` returns an ARRAY OF ARRAYS whose first element is a
 *  header row, not an array of objects. Read by mapping the header rather than
 *  by column position, because the column set is theirs to change. */
/**
 * @param {unknown} text the archive's `output=json` answer; anything else is refused, never thrown
 * @returns {CdxParse}
 */
export function parseCdx(text) {
  /** @type {JsonValue} */
  let raw;
  try { raw = /** @type {JsonValue} decodes the archive's JSON answer, this module's own channel (R27) */ (JSON.parse(String(text))); } catch (e) { return { ok: false, reason: "CDX_UNPARSEABLE", detail: String(e instanceof Error ? e.message || e : e) }; }
  if (!Array.isArray(raw)) return { ok: false, reason: "CDX_NOT_AN_ARRAY" };
  if (raw.length === 0) return { ok: true, rows: [] };
  const header = raw[0];
  if (!Array.isArray(header) || !header.includes("timestamp") || !header.includes("original")) {
    return { ok: false, reason: "CDX_NO_HEADER", detail: localize("capture-sources.cdx.the_first_row_does_not", "the first row does not name timestamp and original") };
  }
  /** @type {CdxRow[]} */
  const rows = [];
  for (let i = 1; i < raw.length; i++) {
    const r = raw[i];
    if (!Array.isArray(r)) continue;
    /** @type {CdxRow} builds a CdxRow */
    const o = {};
    for (let c = 0; c < header.length; c++) o[String(header[c])] = r[c];
    rows.push(o);
  }
  return { ok: true, rows };
}

const TS_RE = /^\d{14}$/;

/** The 14-digit CDX timestamp as an ISO instant. Their format is
 *  YYYYMMDDhhmmss in UTC. */
/**
 * @param {unknown} ts
 * @returns {string | null}
 */
export function cdxTimestampToIso(ts) {
  if (!TS_RE.test(String(ts || ""))) return null;
  const s = String(ts);
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10)}:${s.slice(10, 12)}:${s.slice(12, 14)}Z`;
}

/** Is this row a capture that could stand in for the document?
 *
 *  Returns null when it is usable, or the reason it is not. Stated as reasons
 *  rather than a boolean because an operator asking "why did the fallback not
 *  fire" deserves an answer per row. */
/**
 * @param {CdxEntry} row
 * @returns {string | null}
 */
export function rowRefusal(row) {
  if (!row || typeof row !== "object") return "not a row";
  if (!TS_RE.test(String(row.timestamp || ""))) return "timestamp is not 14 digits";
  if (typeof row.original !== "string" || !row.original) return "no original URL";
  /* MEASURED (3): most rows are not 200. A 301 is the archive faithfully
     recording a redirect, which is a true fact about that fetch and not a copy
     of the document. */
  if (String(row.statuscode) !== "200") return `statuscode ${row.statuscode}, not 200`;
  /* MEASURED (2): the empty-body digest. */
  if (!row.digest) return localize("capture-sources.cdx.no_digest", "no digest");
  if (String(row.digest) === EMPTY_BODY_DIGEST) return localize("capture-sources.cdx.digest_is_the_empty_body", "digest is the empty-body digest: the capture holds nothing");
  return null;
}

/** Choose the capture to fall back to.
 *
 *  Newest usable row wins. "Newest" and not "closest to some target date":
 *  the fallback fires because we cannot reach the document NOW, so the most
 *  recent thing the archive holds is the best available answer to the question
 *  actually being asked.
 *
 *  Every rejected row is returned with its reason. A fallback that says only
 *  "nothing suitable" when the index holds forty redirects is unauditable. */
/**
 * @param {CdxEntry[] | null | undefined} rows
 * @param {{notAfter?: unknown}} [options] `notAfter`: 14 digits; absent or empty is no bound
 * @returns {CdxSelection}
 */
export function selectCapture(rows, { notAfter = null } = {}) {
  /** @type {CdxRejection[]} */
  const considered = [];
  /** @type {CdxRow[]} */
  const usable = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    const why = rowRefusal(r);
    /* rowRefusal refuses every entry that is not a row, so the second and third tests change nothing; they say so to the checker. */
    if (why || r === null || typeof r !== "object") {
      considered.push({ timestamp: r !== null && typeof r === "object" ? r.timestamp : (r ? undefined : r), refused: why || "not a row" });
      continue;
    }
    if (notAfter && String(r.timestamp) > String(notAfter)) {
      considered.push({ timestamp: r.timestamp, refused: word("capture-sources.refused.later_requested_bound", { not_after: String(notAfter) }) });
      continue;
    }
    usable.push(r);
  }
  usable.sort((a, b) => (String(a.timestamp) < String(b.timestamp) ? 1 : -1));
  const chosen = usable[0];
  if (!chosen) {
    return { ok: false, reason: "NO_USABLE_CAPTURE",
             detail: localize("capture-sources.cdx.the_index_holds_no_200", "the index holds no 200 response with a non-empty body for this address"),
             considered };
  }
  return {
    ok: true,
    chosen: {
      /* R36: the archive's own key for the address (SURT form), carried verbatim so the
         hop can name which index entry it read; `null` when the row carried none. */
      urlkey: typeof chosen.urlkey === "string" && chosen.urlkey ? chosen.urlkey : null,
      timestamp: chosen.timestamp,
      archived_at: cdxTimestampToIso(chosen.timestamp),
      original: chosen.original,
      mimetype: chosen.mimetype || null,
      statuscode: String(chosen.statuscode),
      digest: chosen.digest,
      /* Carried but explicitly NOT used as a size or fixity check. MEASURED:
         it is the compressed WARC record size. Recorded so the provenance hop
         can state their claim verbatim, never so anything can compare it. */
      warc_record_length: chosen.length === undefined ? null : String(chosen.length),
    },
    rejected: considered,
    usable_count: usable.length,
  };
}

/** The replay address that returns the archived bytes without the Wayback
 *  overlay or link rewriting. MEASURED: `id_` works and returns the raw body. */
/**
 * @param {CdxChosenFacts | null | undefined} chosen
 * @returns {string | null}
 */
export function replayLocator(chosen) {
  if (!chosen || !TS_RE.test(String(chosen.timestamp || ""))) return null;
  return `https://web.archive.org/web/${chosen.timestamp}id_/${chosen.original}`;
}

/** The CDX query for one document address. `limit` is negative on purpose:
 *  Wayback reads a negative limit as "the last N rows", so the newest captures
 *  arrive without paging the whole index of a URL that may have thousands. */
/**
 * @param {unknown} address
 * @param {{limit?: unknown}} [options] `limit`: a whole number; anything else asks 40
 * @returns {string}
 */
export function cdxQuery(address, { limit = 40 } = {}) {
  const u = new URL("https://web.archive.org/cdx/search/cdx");
  u.searchParams.set("url", String(address).replace(/^https?:\/\//, ""));
  u.searchParams.set("output", "json");
  /* A limit that is not a whole non-zero number (absent, NaN, a word, 0) asks the default 40, never `limit=NaN`
     or `limit=0`, which the archive would read as something nobody asked. */
  const n = Math.abs(Math.trunc(Number(limit)));
  u.searchParams.set("limit", String(-(Number.isFinite(n) && n > 0 ? n : 40)));
  u.searchParams.set("fl", "urlkey,timestamp,original,mimetype,statuscode,digest,length");
  return u.toString();
}

/** The SECOND hop of the provenance chain, and it is deliberately weaker than
 *  the first.
 *
 *  What an archive gives us is a named party's dated, machine-readable,
 *  internally consistent claim. Nothing about it is signed: there is no
 *  attestation over a Wayback capture and no timestamp token. So `bound` is
 *  false and the honest word for what this is appears in the text. We are
 *  trusting the Archive's operational integrity, not verifying it, and the
 *  chain says so rather than implying otherwise by omission.
 *
 *  RULED: transitive trust is accepted where DISCLOSED in the chain, with grade
 *  and confidence adjusted, and what is inherited is the FACT OF PUBLICATION,
 *  never the credibility of the content. */
/**
 * @param {CdxChosenFacts} chosen
 * @param {unknown} replay the replay address the caller fetched
 * @param {{mementoDatetime?: unknown, warcSource?: unknown}} [options] the replay's `Memento-Datetime` and `x-archive-src`, when given
 * @returns {ArchiveHop}
 */
export function archiveHop(chosen, replay, { mementoDatetime = null, warcSource = null } = {}) {
  return {
    who: word("capture-sources.name.internet_archive_wayback"),
    asserts: localize("capture-sources.cdx.these_bytes_were_served_for", "these bytes were served for {original} at {archived_at}, with HTTP status {statuscode}", { original: String(chosen.original), archived_at: String(chosen.archived_at), statuscode: String(chosen.statuscode) }),
    evidence: [
      chosen.urlkey ? `CDX urlkey ${chosen.urlkey}` : localize("capture-sources.cdx.the_cdx_record_carried_no", "the CDX record carried no urlkey"),
      localize("capture-sources.cdx.cdx_record_timestamp_timestamp_digest", "CDX record: timestamp {timestamp}, digest {digest} (base32 SHA-1, over the body as they stored it)", { timestamp: String(chosen.timestamp), digest: String(chosen.digest) }),
      chosen.mimetype ? `mimetype ${chosen.mimetype}` : null,
      chosen.warc_record_length ? localize("capture-sources.cdx.warc_record_length_warc_record", "WARC record length {warc_record_length}, which is THEIR compressed record size and not the length of what we received", { warc_record_length: String(chosen.warc_record_length) }) : null,
      mementoDatetime ? `Memento-Datetime: ${mementoDatetime}` : null,
      warcSource ? `x-archive-src: ${warcSource}` : null,
      `replayed from ${replay}`,
    ].filter(Boolean).join("; "),
    /* Not cryptographic, and said plainly. This is delegated attestation. */
    bound: false,
    unsigned_reason: word("cdx.unsigned_reason"),
    via: "archive.org",
    /* D-524: the document these bytes are a capture OF, as a named key, as
       `driveHop` carries it. The capture is FILED under the CDX original while
       `op=acquire` answers `locator` as the replay address it fetched, so a
       register row built from that answer names the replay; this key is what
       lets op=monitor find the row for the bundle's own address. Taken from the
       CDX record this instance fetched, never from the request (D-112). */
    document_address: chosen.original,
  };
}
