/* capture-sources: the archive lookup over Memento (RFC 7089), tested at the module's
 * interface (build/requirements/capture-sources.md R37). Each test names R37 in its
 * title and carries its negative control. The archive's answers are the recorded
 * fixtures under `fixtures/memento/` (their README says how they were made); nothing
 * here reaches the network. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  WAYBACK_MEMENTO, mementoEndpoints, readHttpDate, acceptDatetime, parseLinkFormat, parseTimeMap, timeMapCandidates,
  readMementoAnswer, mementoRow, mementoHop,
} from "../../../src/capture-sources/memento.mjs";
import { EMPTY_BODY_DIGEST, selectCapture } from "../../../src/cdx.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
/** @import { MementoArchive, MementoArchiveGiven, LinkParse, LinkRefusal, MementoRefusal, TimeMap, TimeMapCandidates, TimeMapMemento, TimeMapConsidered, MementoAnswer, MementoRedirect, MementoRead } from "../../../src/capture-sources/memento.mjs" */
/** @import { CdxSelection, CdxChoice, CdxEntry, CdxRejection } from "../../../src/cdx.mjs" */

/** A recorded answer as its fixture holds it.
 * @typedef {{url?: string, status?: number, headers: {[name: string]: string}}} RecordedAnswer */

/** A recorded answer, from the text of one of this file's own fixtures under `fixtures/memento/`.
 * @param {string} text @returns {RecordedAnswer} */
const fxj = (text) => /** @type {RecordedAnswer} a recorded answer, read from this module's own fixture */ (JSON.parse(text));

/** A value the test expects there.
 * @template T @param {T | null | undefined} x @param {string} [what] @returns {T} */
function must(x, what) {
  assert.ok(x !== undefined && x !== null, what);
  return x;
}
/** @param {LinkParse} p @returns {LinkRefusal} */
function linkRefused(p) {
  assert.ok(!p.ok, "the link-format text is refused");
  return p;
}
/** @param {TimeMap | LinkRefusal | MementoRefusal} p @returns {TimeMap} */
function timeMapOf(p) {
  assert.ok(p.ok, "the TimeMap is read");
  return p;
}
/** @param {TimeMap | LinkRefusal | MementoRefusal} p @returns {LinkRefusal | MementoRefusal} */
function timeMapRefused(p) {
  assert.ok(!p.ok, "the TimeMap is refused");
  return p;
}
/** @param {TimeMapCandidates} c @returns {{ok: true, candidates: TimeMapMemento[], considered: TimeMapConsidered[]}} */
function candidatesOf(c) {
  assert.ok(c.ok, "there are candidates");
  return c;
}
/** @param {TimeMapCandidates} c @returns {{ok: false, reason: string, detail: string, considered: TimeMapConsidered[]}} */
function noCandidates(c) {
  assert.ok(!c.ok, "there is no candidate");
  return c;
}
/** @param {MementoAnswer} a @returns {MementoRedirect} */
function redirectOf(a) {
  assert.ok(a.ok && a.kind === "redirect", "a redirect");
  return a;
}
/** @param {MementoAnswer} a @returns {MementoRead} */
function mementoOf(a) {
  assert.ok(a.ok && a.kind === "memento", "a memento");
  return a;
}
/** @param {MementoAnswer} a @returns {MementoRefusal | LinkRefusal} */
function answerRefused(a) {
  assert.ok(!a.ok, "the answer is refused");
  return a;
}
/** @param {CdxSelection} s @returns {CdxChoice} */
function chosenOf(s) {
  assert.ok(s.ok, "a capture is chosen");
  return s.chosen;
}
/** @param {CdxSelection} s @returns {{ok: false, reason: string, detail: string, considered: CdxRejection[]}} */
function noneOf(s) {
  assert.ok(!s.ok, "no capture is chosen");
  return s;
}
const ORIG = "https://records.example.gov/minutes/2026-03.pdf";
const WB = "https://web.archive.org/web";
const SHA = "a".repeat(64);
/** @type {Readonly<MementoArchive>} */
const OTHER = Object.freeze({ name: "Example Archive", via: "arxiv.example.net",
  timegate: "https://arxiv.example.net/timegate/", timemap: "https://arxiv.example.net/timemap/" });

test("R37: an archive is a descriptor naming its TimeGate and TimeMap; the Wayback Machine is one such archive", () => {
  assert.ok(Object.isFrozen(WAYBACK_MEMENTO));
  assert.deepEqual(mementoEndpoints(WAYBACK_MEMENTO, ORIG),
    { timegate: `${WB}/${ORIG}`, timemap: `${WB}/timemap/link/${ORIG}` });
  assert.deepEqual(mementoEndpoints(OTHER, "http://a.example.org"),
    { timegate: "https://arxiv.example.net/timegate/http://a.example.org", timemap: "https://arxiv.example.net/timemap/http://a.example.org" });
  /* The raw form of a Wayback memento is its id_ replay, as R32's; another flag is replaced, not stacked. */
  assert.equal(WAYBACK_MEMENTO.raw(`${WB}/20260303120000/${ORIG}`), `${WB}/20260303120000id_/${ORIG}`);
  assert.equal(WAYBACK_MEMENTO.raw(`${WB}/20260303120000im_/${ORIG}`), `${WB}/20260303120000id_/${ORIG}`);
  assert.equal(WAYBACK_MEMENTO.raw(`${WB}/20260303120000id_/${ORIG}`), `${WB}/20260303120000id_/${ORIG}`);
  /* Negative controls: a descriptor without both https endpoints, an address that is not http(s). */
  /** @type {MementoArchiveGiven[]} */
  const descriptors = [null, {}, { timegate: WB + "/" }, { timegate: "http://x.example/", timemap: "https://x.example/" }, "x"];
  for (const a of descriptors)
    assert.equal(mementoEndpoints(a, ORIG), null, JSON.stringify(a));
  for (const addr of ["records.example.gov/x", "ftp://x.example/", "", null, 5]) assert.equal(mementoEndpoints(WAYBACK_MEMENTO, addr), null, String(addr));
});

test("R37: Accept-Datetime and Memento-Datetime are RFC 1123 dates, read and written exactly", () => {
  for (const at of ["20260303120000", "2026-03-03T12:00:00Z", "2026-03-03T12:00:00.000Z", Date.UTC(2026, 2, 3, 12)])
    assert.equal(acceptDatetime(at), "Tue, 03 Mar 2026 12:00:00 GMT", String(at));
  assert.deepEqual(readHttpDate("Tue, 03 Mar 2026 12:00:00 GMT"), { timestamp: "20260303120000", archived_at: "2026-03-03T12:00:00Z" });
  assert.deepEqual(readHttpDate(acceptDatetime("20000620180259")), { timestamp: "20000620180259", archived_at: "2000-06-20T18:02:59Z" });
  /* Negative controls: not an instant; not RFC 1123; a wrong weekday; a day that does not exist. */
  for (const at of [null, undefined, "", "yesterday", "2026", NaN, Infinity, {}]) assert.equal(acceptDatetime(at), null, String(at));
  for (const s of ["2026-03-03T12:00:00Z", "Tue, 3 Mar 2026 12:00:00 GMT", "Tue, 03 Mar 2026 12:00:00 UTC", "Wed, 03 Mar 2026 12:00:00 GMT",
                   "Sun, 31 Feb 2026 12:00:00 GMT", "Tue, 03 Mar 2026 24:00:00 GMT", null, 5])
    assert.equal(readHttpDate(s), null, String(s));
});

test("R37: link-format (RFC 6690, RFC 7089 §5) is read entry by entry, and one malformed entry refuses the whole text", () => {
  const p = parseLinkFormat('<https://a.example/x>; rel="original first", <https://b.example/y>;rel=memento;datetime="Tue, 03 Mar 2026 12:00:00 GMT";title="a, \\"quoted\\"; one"');
  assert.equal(p.ok, true);
  assert.deepEqual(p.links, [
    { uri: "https://a.example/x", rel: ["original", "first"] },
    { uri: "https://b.example/y", rel: ["memento"], datetime: "Tue, 03 Mar 2026 12:00:00 GMT", title: 'a, "quoted"; one' },
  ]);
  assert.deepEqual(parseLinkFormat("  \n "), { ok: true, links: [] });
  /* Negative controls, each naming the entry that failed. */
  const m = linkRefused(parseLinkFormat(readFileSync(new URL("./fixtures/memento/timemap-malformed.txt", import.meta.url), "utf8")));
  assert.equal(m.ok, false);
  assert.equal(m.reason, "MEMENTO_LINK_MALFORMED");
  assert.equal(m.entry, 1);
  assert.match(m.detail, /entry 1 does not begin with "<"/);
  /** @type {Array<[string, number]>} */
  const malformed = [["<https://a.example/x", 0], ["<>; rel=original", 0], ['<https://a.example/>; rel="original', 0],
                            ["<https://a.example/>; =x", 0], ["<https://a.example/> junk", 0], ["<https://a.example/>, <https://b.example/>; rel=", 1]];
  for (const [t, entry] of malformed) {
    const r = linkRefused(parseLinkFormat(t));
    assert.deepEqual([r.ok, r.reason, r.entry], [false, "MEMENTO_LINK_MALFORMED", entry], t);
  }
  assert.equal(linkRefused(parseLinkFormat(null)).reason, "MEMENTO_LINK_MALFORMED");
  assert.equal(timeMapRefused(parseTimeMap(readFileSync(new URL("./fixtures/memento/timemap-malformed.txt", import.meta.url), "utf8"))).reason, "MEMENTO_LINK_MALFORMED");
});

test("R37: a TimeMap gives its original, TimeGate and TimeMap, and every memento placed by its own datetime, newest first", () => {
  const w = timeMapOf(parseTimeMap(readFileSync(new URL("./fixtures/memento/wayback-timemap.txt", import.meta.url), "utf8")));
  assert.equal(w.ok, true);
  assert.equal(w.original, ORIG);
  assert.equal(w.timegate, "https://web.archive.org");
  assert.equal(w.timemap, null, "rel=self is not rel=timemap");
  assert.deepEqual(w.mementos.map((m) => [m.timestamp, m.archived_at]),
    [["20260310093000", "2026-03-10T09:30:00Z"], ["20260303120000", "2026-03-03T12:00:00Z"], ["20260301120000", "2026-03-01T12:00:00Z"]]);
  assert.equal(must(w.mementos[0]).uri, `${WB}/20260310093000/${ORIG}`);
  assert.equal(must(w.mementos[0]).datetime, "Tue, 10 Mar 2026 09:30:00 GMT");
  /* Negative control: the memento with no datetime is refused, never placed (its URI's digits are not read as its time). */
  assert.deepEqual(w.refused, [{ uri: `${WB}/20260305000000/${ORIG}`, refused: "no datetime" }]);
  /* Another archive, in the RFC's own example form. */
  const o = timeMapOf(parseTimeMap(readFileSync(new URL("./fixtures/memento/rfc7089-timemap.txt", import.meta.url), "utf8")));
  assert.equal(o.ok, true);
  assert.equal(o.original, "http://a.example.org");
  assert.equal(o.timegate, "http://arxiv.example.net/timegate/http://a.example.org");
  assert.deepEqual(o.mementos.map((m) => m.timestamp), ["20091027204954", "20000621011731", "20000620180259"]);
  assert.deepEqual(o.refused, []);
  /* Negative controls: no original; a datetime that is not RFC 1123. */
  const none = timeMapRefused(parseTimeMap('<https://web.archive.org/web/20260303120000/x>; rel="memento"; datetime="Tue, 03 Mar 2026 12:00:00 GMT"'));
  assert.equal(none.reason, "MEMENTO_NO_ORIGINAL");
  const odd = timeMapOf(parseTimeMap(`<${ORIG}>; rel=original, <${WB}/1/x>; rel=memento; datetime="2026-03-03"`));
  assert.deepEqual(odd.refused, [{ uri: `${WB}/1/x`, refused: 'datetime "2026-03-03" is not an RFC 1123 date' }]);
  assert.deepEqual(odd.mementos, []);
});

test("R37: the candidates are the mementos at or before the bound, newest first; one outside the window is listed, never tried", () => {
  const w = timeMapOf(parseTimeMap(readFileSync(new URL("./fixtures/memento/wayback-timemap.txt", import.meta.url), "utf8")));
  const all = candidatesOf(timeMapCandidates(w));
  assert.equal(all.ok, true);
  assert.deepEqual(all.candidates.map((m) => m.timestamp), ["20260310093000", "20260303120000", "20260301120000"]);
  assert.deepEqual(all.considered, [{ timestamp: null, uri: `${WB}/20260305000000/${ORIG}`, refused: "no datetime" }]);
  /* Negative control: a memento outside the window. */
  const win = candidatesOf(timeMapCandidates(w, { notAfter: "20260304000000" }));
  assert.deepEqual(win.candidates.map((m) => m.timestamp), ["20260303120000", "20260301120000"]);
  assert.ok(win.considered.some((c) => c.timestamp === "20260310093000" && c.refused === "later than the requested bound 20260304000000"));
  const empty = noCandidates(timeMapCandidates(w, { notAfter: "20260201000000" }));
  assert.equal(empty.ok, false);
  assert.equal(empty.reason, "NO_USABLE_CAPTURE");
  assert.equal(empty.considered.length, 4);
  assert.equal(noCandidates(timeMapCandidates(null)).reason, "NO_USABLE_CAPTURE");
});

test("R37: a TimeGate's negotiated redirect is read as where it sends, and a memento as its datetime and its Link relations", () => {
  const g = readMementoAnswer(fxj(readFileSync(new URL("./fixtures/memento/timegate-302.json", import.meta.url), "utf8")));
  assert.deepEqual(g, { ok: true, kind: "redirect", status: 302, location: `${WB}/20260303120000/${ORIG}`, vary_accept_datetime: true,
    original: ORIG, timegate: null, timemap: `${WB}/timemap/link/${ORIG}` });
  const m = readMementoAnswer(fxj(readFileSync(new URL("./fixtures/memento/memento-200.json", import.meta.url), "utf8")));
  assert.deepEqual(m, { ok: true, kind: "memento", status: 200, memento_uri: `${WB}/20260303120000id_/${ORIG}`,
    memento_datetime: "Tue, 03 Mar 2026 12:00:00 GMT", timestamp: "20260303120000", archived_at: "2026-03-03T12:00:00Z",
    mimetype: "application/pdf", original: ORIG, timegate: `${WB}/${ORIG}`, timemap: `${WB}/timemap/link/${ORIG}` });
  /* Headers as a Headers object read the same. */
  const h = fxj(readFileSync(new URL("./fixtures/memento/memento-200.json", import.meta.url), "utf8"));
  assert.deepEqual(readMementoAnswer({ ...h, headers: new Headers(h.headers) }), m);
  /* An archived redirect is a memento with its own status. */
  const r = mementoOf(readMementoAnswer(fxj(readFileSync(new URL("./fixtures/memento/memento-301.json", import.meta.url), "utf8"))));
  assert.deepEqual([r.ok, r.kind, r.status, r.timestamp], [true, "memento", 301, "20260310093000"]);
  /* A relative Location is resolved against the TimeGate's address. */
  assert.equal(redirectOf(readMementoAnswer({ url: `${WB}/${ORIG}`, status: 302, headers: { location: "/web/20260303120000/x" } })).location, `${WB}/20260303120000/x`);
  /* Negative controls: a TimeGate answer with no Memento-Datetime that is not a redirect; a redirect with no Location;
     a Memento-Datetime that is not a date; a memento that names no original; a malformed Link header. */
  const nd = answerRefused(readMementoAnswer(fxj(readFileSync(new URL("./fixtures/memento/memento-no-datetime.json", import.meta.url), "utf8"))));
  assert.deepEqual([nd.ok, nd.reason], [false, "MEMENTO_NO_DATETIME"]);
  assert.match(nd.detail, /HTTP 200.*no Memento-Datetime/);
  assert.equal(answerRefused(readMementoAnswer({ url: "x", status: 302, headers: {} })).reason, "MEMENTO_NOT_NEGOTIATED");
  assert.equal(answerRefused(readMementoAnswer({ status: 200, headers: { "Memento-Datetime": "2026-03-03", Link: `<${ORIG}>; rel=original` } })).reason, "MEMENTO_BAD_DATETIME");
  assert.equal(answerRefused(readMementoAnswer({ status: 200, headers: { "Memento-Datetime": "Tue, 03 Mar 2026 12:00:00 GMT" } })).reason, "MEMENTO_NO_ORIGINAL");
  assert.equal(answerRefused(readMementoAnswer({ status: 200, headers: { "Memento-Datetime": "Tue, 03 Mar 2026 12:00:00 GMT", Link: "nope" } })).reason, "MEMENTO_LINK_MALFORMED");
  assert.equal(answerRefused(readMementoAnswer()).reason, "MEMENTO_NO_DATETIME");
});

test("R37: a fetched memento feeds the same selection as a CDX row: 200 only, non-empty only, within the bound", () => {
  const ok = mementoRow(readMementoAnswer(fxj(readFileSync(new URL("./fixtures/memento/memento-200.json", import.meta.url), "utf8"))), { sha256: SHA.toUpperCase(), bytes: 6255 });
  const redirect = mementoRow(readMementoAnswer(fxj(readFileSync(new URL("./fixtures/memento/memento-301.json", import.meta.url), "utf8"))), { sha256: SHA, bytes: 0 });
  /** @type {CdxEntry[]} */
  const both = [redirect, ok];
  /** @type {CdxEntry[]} */
  const okOnly = [ok];
  assert.deepEqual(ok, { urlkey: null, timestamp: "20260303120000", original: ORIG, mimetype: "application/pdf", statuscode: "200", digest: SHA });
  const s = selectCapture(both);
  assert.equal(s.ok, true);
  assert.deepEqual(s.chosen, { urlkey: null, timestamp: "20260303120000", archived_at: "2026-03-03T12:00:00Z", original: ORIG,
    mimetype: "application/pdf", statuscode: "200", digest: SHA, warc_record_length: null });
  assert.deepEqual(s.rejected, [{ timestamp: "20260310093000", refused: "statuscode 301, not 200" }]);
  /* Negative controls: an empty memento is refused by R29's own reason; one outside the window by R30's. */
  const emptyRow = must(mementoRow(readMementoAnswer(fxj(readFileSync(new URL("./fixtures/memento/memento-200.json", import.meta.url), "utf8"))), { sha256: SHA, bytes: 0 }));
  assert.equal(emptyRow.digest, EMPTY_BODY_DIGEST);
  assert.deepEqual(noneOf(selectCapture([emptyRow])).considered, [{ timestamp: "20260303120000", refused: localize("capture-sources.cdx.digest_is_the_empty_body", "digest is the empty-body digest: the capture holds nothing") }]);
  assert.deepEqual(noneOf(selectCapture(okOnly, { notAfter: "20260302000000" })).considered,
    [{ timestamp: "20260303120000", refused: "later than the requested bound 20260302000000" }]);
  /* Not a memento, or no digest of the plane's: no row. */
  /** @type {Array<MementoAnswer | null>} */
  const notMementos = [readMementoAnswer(fxj(readFileSync(new URL("./fixtures/memento/timegate-302.json", import.meta.url), "utf8"))), readMementoAnswer(fxj(readFileSync(new URL("./fixtures/memento/memento-no-datetime.json", import.meta.url), "utf8"))), null];
  for (const a of notMementos)
    assert.equal(mementoRow(a, { sha256: SHA, bytes: 1 }), null);
  for (const sha256 of [undefined, "", "abc", "z".repeat(64), "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"])
    assert.equal(mementoRow(readMementoAnswer(fxj(readFileSync(new URL("./fixtures/memento/memento-200.json", import.meta.url), "utf8"))), { sha256, bytes: 1 }), null, String(sha256));
});

test("R37: the memento's hop is R34's shape for any archive, every fact from what the archive answered, never from the request", () => {
  const answer = mementoOf(readMementoAnswer(fxj(readFileSync(new URL("./fixtures/memento/memento-200.json", import.meta.url), "utf8"))));
  const chosen = chosenOf(selectCapture([mementoRow(answer, { sha256: SHA, bytes: 6255 })]));
  const h = mementoHop(chosen, answer.memento_uri, { archive: WAYBACK_MEMENTO, answer });
  assert.deepEqual(Object.keys(h).sort(), ["asserts", "bound", "document_address", "evidence", "unsigned_reason", "via", "who"]);
  assert.equal(h.who, word("capture-sources.name.internet_archive_wayback"));
  assert.equal(h.via, "archive.org");
  assert.equal(h.asserts, localize("capture-sources.memento.these_bytes_were_served_for", "these bytes were served for {original} at {archived_at}, with HTTP status {statuscode}", { original: ORIG, archived_at: "2026-03-03T12:00:00Z", statuscode: "200" }));
  for (const part of ["Memento-Datetime: Tue, 03 Mar 2026 12:00:00 GMT", `memento ${WB}/20260303120000id_/${ORIG}`, `rel="original" ${ORIG}`,
    `rel="timegate" ${WB}/${ORIG}`, `rel="timemap" ${WB}/timemap/link/${ORIG}`, "mimetype application/pdf",
    localize("capture-sources.memento.sha_256_digest_computed_by", "SHA-256 {digest}, computed by your team's Civicsmith over the bytes it received, not a digest the archive stated", { digest: SHA })])
    assert.ok(h.evidence.includes(part), part);
  assert.equal(h.bound, false);
  assert.match(h.unsigned_reason, /no cryptographic attestation exists over a Internet Archive Wayback Machine memento; this is a dated third-party claim we are trusting, not verifying/);
  assert.equal(h.document_address, ORIG);
  /* Another archive names itself. */
  const o = mementoHop(chosen, "https://arxiv.example.net/web/x", { archive: OTHER, answer });
  assert.deepEqual([o.who, o.via], ["Example Archive", "arxiv.example.net"]);
  /* Negative control: the address the caller asked about is not the document address; the archive's rel="original" is.
     A TimeGate asked for one address that answers a memento of another records the other. */
  const asked = "https://records.example.gov/asked-for.pdf";
  const moved = mementoOf(readMementoAnswer({ url: `${WB}/20260303120000id_/${asked}`, status: 200,
    headers: { "Memento-Datetime": "Tue, 03 Mar 2026 12:00:00 GMT", Link: `<${ORIG}>; rel="original"` } }));
  assert.equal(moved.original, ORIG);
  const mh = mementoHop(chosenOf(selectCapture([mementoRow(moved, { sha256: SHA, bytes: 1 })])), moved.memento_uri, { answer: moved });
  assert.equal(mh.document_address, ORIG);
  assert.ok(!mh.asserts.includes(asked));
  /* With no answer recorded, the hop says so rather than inventing a datetime. */
  assert.ok(mementoHop(chosen, answer.memento_uri).evidence.includes(localize("capture-sources.memento.no_memento_datetime_was_recorded", "no Memento-Datetime was recorded with this hop")));
});
