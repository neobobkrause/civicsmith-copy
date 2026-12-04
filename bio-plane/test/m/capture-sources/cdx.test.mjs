/* capture-sources: the web archive (`cdx.mjs`), tested at the module's interface
 * (build/requirements/capture-sources.md R27–R36, R51, R52; R37 in `memento.test.mjs`). Each test names the
 * requirement id it checks in its title. The CDX answers below are this file's, in the
 * shape measured 2026-07-31 (an array of arrays whose first row is the header). */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_BODY_DIGEST, parseCdx, cdxTimestampToIso, rowRefusal, selectCapture, replayLocator, cdxQuery, archiveHop,
} from "../../../src/cdx.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
/** @import { CdxRow, CdxCell, CdxParse, CdxSelection, CdxChoice, CdxRejection, CdxChosenFacts } from "../../../src/cdx.mjs" */

const ORIG = "https://records.example.gov/minutes/2026-03.pdf";
const KEY = "gov,example,records)/minutes/2026-03.pdf";
const HEADER = ["urlkey", "timestamp", "original", "mimetype", "statuscode", "digest", "length"];
/** A usable CDX row at `ts`, with `over` written over it.
 * @param {CdxCell} ts @param {CdxRow} [over] @returns {CdxRow} */
function row(ts, over = {}) {
  /** @type {CdxRow} */
  const usable = { urlkey: KEY, timestamp: ts, original: ORIG, mimetype: "application/pdf",
    statuscode: "200", digest: "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", length: "6255" };
  /** @type {CdxRow} */
  const r = { ...usable, ...over };
  return r;
}

/** The rows of an index the test expects read.
 * @param {CdxParse} p @returns {CdxRow[]} */
function rowsOf(p) {
  assert.ok(p.ok, "the index is read");
  return p.rows;
}
/** The reason and detail of an index the test expects refused.
 * @param {CdxParse} p @returns {{ok: false, reason: string, detail?: string}} */
function refusalOf(p) {
  assert.ok(!p.ok, "the index is refused");
  return p;
}
/** The capture the test expects chosen.
 * @param {CdxSelection} s @returns {CdxChoice} */
function chosenOf(s) {
  assert.ok(s.ok, "a capture is chosen");
  return s.chosen;
}
/** The selection the test expects to choose nothing.
 * @param {CdxSelection} s @returns {{ok: false, reason: string, detail: string, considered: CdxRejection[]}} */
function noneOf(s) {
  assert.ok(!s.ok, "no capture is chosen");
  return s;
}

test("R27: parseCdx reads an output=json answer by its header, and refuses by name", () => {
  const text = JSON.stringify([HEADER, [KEY, "20260301120000", ORIG, "application/pdf", "200", "D1", "10"], "junk", null,
                                     [KEY, "20260302120000", ORIG]]);
  const p = parseCdx(text);
  assert.equal(p.ok, true);
  assert.deepEqual(p.rows, [
    { urlkey: KEY, timestamp: "20260301120000", original: ORIG, mimetype: "application/pdf", statuscode: "200", digest: "D1", length: "10" },
    { urlkey: KEY, timestamp: "20260302120000", original: ORIG, mimetype: undefined, statuscode: undefined, digest: undefined, length: undefined },
  ]);
  /* Keyed by the header's names, not by position. */
  const moved = parseCdx(JSON.stringify([["original", "timestamp"], [ORIG, "20260301120000"]]));
  assert.deepEqual(rowsOf(moved), [{ original: ORIG, timestamp: "20260301120000" }]);
  assert.deepEqual(parseCdx("[]"), { ok: true, rows: [] });
  const bad = refusalOf(parseCdx("{not json"));
  assert.equal(bad.reason, "CDX_UNPARSEABLE");
  assert.equal(typeof bad.detail, "string");
  assert.deepEqual(parseCdx('{"a":1}'), { ok: false, reason: "CDX_NOT_AN_ARRAY" });
  for (const t of ['[["urlkey","original"]]', '[["timestamp"]]', '["timestamp","original"]', "[5]"])
    assert.equal(refusalOf(parseCdx(t)).reason, "CDX_NO_HEADER", t);
  for (const v of [undefined, null, 5, {}]) assert.equal(parseCdx(v).ok, false);
});

test("R28: cdxTimestampToIso reads 14 digits as a UTC instant, else null", () => {
  assert.equal(cdxTimestampToIso("20260301120509"), "2026-03-01T12:05:09Z");
  assert.equal(cdxTimestampToIso(20260301120509), "2026-03-01T12:05:09Z");
  for (const v of ["2026030112050", "202603011205090", "2026-03-01", "abcdefghijklmn", "", null, undefined])
    assert.equal(cdxTimestampToIso(v), null, String(v));
});

test("R29: rowRefusal gives each reason in order, null for a row that may stand in", () => {
  assert.equal(EMPTY_BODY_DIGEST, "3I42H3S6NNFQ2MSVX7XZKYAYSCX5QBYJ");
  assert.equal(rowRefusal(row("20260301120000")), null);
  assert.equal(rowRefusal(row("20260301120000", { statuscode: 200 })), null);
  assert.equal(rowRefusal(null), "not a row");
  assert.equal(rowRefusal("x"), "not a row");
  assert.equal(rowRefusal(row("2026", { original: "" })), "timestamp is not 14 digits");
  assert.equal(rowRefusal(row("20260301120000", { original: "", statuscode: "301" })), "no original URL");
  assert.equal(rowRefusal(row("20260301120000", { statuscode: "301", digest: "" })), "statuscode 301, not 200");
  assert.equal(rowRefusal(row("20260301120000", { statuscode: "-" })), "statuscode -, not 200");
  assert.equal(rowRefusal(row("20260301120000", { digest: "" })), "no digest");
  assert.equal(rowRefusal(row("20260301120000", { digest: EMPTY_BODY_DIGEST })), localize("capture-sources.cdx.digest_is_the_empty_body", "digest is the empty-body digest: the capture holds nothing"));
});

test("R30: every refused or too-late row is listed with its reason; none usable is NO_USABLE_CAPTURE", () => {
  const rows = [row("20260301120000", { statuscode: "301" }), row("20260302120000", { digest: EMPTY_BODY_DIGEST }),
                row("20260305120000"), null];
  const s = noneOf(selectCapture(rows, { notAfter: "20260304000000" }));
  assert.equal(s.ok, false);
  assert.equal(s.reason, "NO_USABLE_CAPTURE");
  assert.equal(typeof s.detail, "string");
  assert.deepEqual(s.considered, [
    { timestamp: "20260301120000", refused: "statuscode 301, not 200" },
    { timestamp: "20260302120000", refused: localize("capture-sources.cdx.digest_is_the_empty_body", "digest is the empty-body digest: the capture holds nothing") },
    { timestamp: "20260305120000", refused: "later than the requested bound 20260304000000" },
    { timestamp: null, refused: "not a row" },
  ]);
  assert.equal(noneOf(selectCapture(null)).reason, "NO_USABLE_CAPTURE");
  assert.deepEqual(noneOf(selectCapture([])).considered, []);
});

test("R31: the newest usable row is chosen, whole, and the record length is carried verbatim", () => {
  const rows = [row("20260301120000", { length: 111 }), row("20260310120000", { statuscode: "302" }),
                row("20260303120000", { length: 333, digest: "NEWESTUSABLE" }), row("20260302120000")];
  const s = selectCapture(rows);
  assert.equal(s.ok, true);
  assert.deepEqual(s.chosen, { urlkey: KEY, timestamp: "20260303120000", archived_at: "2026-03-03T12:00:00Z", original: ORIG,
    mimetype: "application/pdf", statuscode: "200", digest: "NEWESTUSABLE", warc_record_length: "333" });
  assert.deepEqual(s.rejected, [{ timestamp: "20260310120000", refused: "statuscode 302, not 200" }]);
  assert.equal(s.usable_count, 3);
  const bare = chosenOf(selectCapture([row("20260301120000", { mimetype: undefined, length: undefined })]));
  assert.deepEqual([bare.mimetype, bare.warc_record_length], [null, null]);
  /* notAfter keeps the newest row at or before the bound. */
  assert.equal(chosenOf(selectCapture(rows, { notAfter: "20260302120000" })).timestamp, "20260302120000");
});

test("R32: replayLocator is the raw id_ replay of the chosen row, or null", () => {
  assert.equal(replayLocator({ timestamp: "20260303120000", original: ORIG }), `https://web.archive.org/web/20260303120000id_/${ORIG}`);
  /** @type {Array<CdxChosenFacts | null>} */
  const none = [null, {}, { timestamp: "2026", original: ORIG }];
  for (const c of none) assert.equal(replayLocator(c), null);
});

test("R33: cdxQuery asks for the newest rows of the address, with the named fields", () => {
  const u = new URL(cdxQuery("https://records.example.gov/a?b=1"));
  assert.equal(`${u.origin}${u.pathname}`, "https://web.archive.org/cdx/search/cdx");
  assert.equal(u.searchParams.get("url"), "records.example.gov/a?b=1");
  assert.equal(u.searchParams.get("output"), "json");
  assert.equal(u.searchParams.get("limit"), "-40");
  assert.equal(u.searchParams.get("fl"), "urlkey,timestamp,original,mimetype,statuscode,digest,length");
  assert.equal(new URL(cdxQuery("http://x.example/", { limit: 5 })).searchParams.get("limit"), "-5");
  assert.equal(new URL(cdxQuery("x.example/", { limit: -7 })).searchParams.get("limit"), "-7");
  assert.equal(new URL(cdxQuery("http://x.example/")).searchParams.get("url"), "x.example/");
  /* The default stands for any limit that is not a whole non-zero number. */
  for (const limit of [undefined, null, NaN, "x", 0, Infinity])
    assert.equal(new URL(cdxQuery("x.example/", { limit })).searchParams.get("limit"), "-40", String(limit));
  assert.equal(new URL(cdxQuery("x.example/", { limit: "12" })).searchParams.get("limit"), "-12");
  assert.equal(new URL(cdxQuery("x.example/", { limit: 7.9 })).searchParams.get("limit"), "-7");
});

const chosen = () => chosenOf(selectCapture([row("20260303120000")]));
const REPLAY = `https://web.archive.org/web/20260303120000id_/${ORIG}`;

test("R34: archiveHop states the archive's dated claim, unsigned and saying why", () => {
  const h = archiveHop(chosen(), REPLAY, { mementoDatetime: "Tue, 03 Mar 2026 12:00:00 GMT", warcSource: "ia-crawl-1.warc.gz" });
  assert.deepEqual(Object.keys(h).sort(), ["asserts", "bound", "document_address", "evidence", "unsigned_reason", "via", "who"]);
  assert.equal(h.who, word("capture-sources.name.internet_archive_wayback"));
  assert.equal(h.asserts, localize("capture-sources.cdx.these_bytes_were_served_for", "these bytes were served for {original} at {archived_at}, with HTTP status {statuscode}", { original: ORIG, archived_at: "2026-03-03T12:00:00Z", statuscode: "200" }));
  for (const part of ["timestamp 20260303120000", "digest ABCDEFGHIJKLMNOPQRSTUVWXYZ234567 (base32 SHA-1, over the body as they stored it)",
    "mimetype application/pdf", "WARC record length 6255, which is THEIR compressed record size and not the length of what we received",
    "Memento-Datetime: Tue, 03 Mar 2026 12:00:00 GMT", "x-archive-src: ia-crawl-1.warc.gz", `replayed from ${REPLAY}`])
    assert.ok(h.evidence.includes(part), part);
  assert.equal(h.bound, false);
  assert.match(h.unsigned_reason, /no cryptographic attestation.*dated third-party claim we are trusting, not verifying/);
  assert.equal(h.via, "archive.org");
  assert.equal(h.document_address, ORIG);
  const plain = archiveHop(chosenOf(selectCapture([row("20260303120000", { mimetype: undefined, length: undefined })])), REPLAY);
  assert.ok(!/Memento|x-archive-src|mimetype|WARC/.test(plain.evidence));
});

test("R35: every fact in the hop comes from the CDX record and the replay, never from a request", () => {
  const c = chosen();
  const h = archiveHop(c, REPLAY);
  /* The same record gives the same hop whatever else the caller holds; and a change in the
     record is a change in the hop. The function takes no request at all. */
  assert.equal(archiveHop.length, 2);
  assert.deepEqual(archiveHop({ ...c }, REPLAY), h);
  const other = archiveHop({ ...c, original: "https://elsewhere.example.org/x" }, REPLAY);
  assert.equal(other.document_address, "https://elsewhere.example.org/x");
  assert.ok(other.asserts.includes("https://elsewhere.example.org/x"));
});

test("R36: the chosen capture keeps the CDX urlkey and the hop's evidence names it", () => {
  const c = chosen();
  assert.equal(c.urlkey, KEY);
  assert.ok(archiveHop(c, REPLAY).evidence.includes(`CDX urlkey ${KEY}`));
  /* Through a parsed index, as the caller reads one. */
  const p = parseCdx(JSON.stringify([HEADER, [KEY, "20260303120000", ORIG, "text/html", "200", "D9", "99"]]));
  assert.ok(archiveHop(chosenOf(selectCapture(rowsOf(p))), REPLAY).evidence.includes(`CDX urlkey ${KEY}`));
  /* An index row with no urlkey: stated, never invented. */
  const none = chosenOf(selectCapture([row("20260303120000", { urlkey: undefined })]));
  assert.equal(none.urlkey, null);
  assert.ok(archiveHop(none, REPLAY).evidence.includes(localize("capture-sources.cdx.the_cdx_record_carried_no", "the CDX record carried no urlkey")));
});

/* R37 (Memento, RFC 7089): the Wayback CDX above is one source; the Memento lookup is
   tested in `memento.test.mjs`. */

test("R52: equality that costs nothing is not evidence: length never compared, empty digest and non-200 never chosen", () => {
  /* Two rows that differ only in length: the newer wins whatever the lengths say. */
  const s = selectCapture([row("20260301120000", { length: "1" }), row("20260302120000", { length: "999999" })]);
  assert.equal(chosenOf(s).timestamp, "20260302120000");
  const t = selectCapture([row("20260301120000", { length: "999999" }), row("20260302120000", { length: "1" })]);
  assert.equal(chosenOf(t).timestamp, "20260302120000");
  const only = selectCapture([row("20260309120000", { digest: EMPTY_BODY_DIGEST }), row("20260308120000", { statuscode: "404" }),
                              row("20260301120000")]);
  assert.equal(chosenOf(only).timestamp, "20260301120000");
});
