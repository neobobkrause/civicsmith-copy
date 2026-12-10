/* reading-pipeline R40 (fix round 6, G13; K4571): a large text is read whole, in pieces by a cursor. A plain text with no
   blank line makes each LINE a unit, and a 12 MB log is 120,000 of them, far more than one answer or the index's bound
   (extraction R22) holds. `read(document, {pieces: {cursor, maxUnits}, unitsBudget})` answers the next piece of units
   within the bound, a cursor to the one after it, and `more`; a cursor that no longer matches the bytes is refused. The
   first piece is the reading as it was, with its units; a later one is its units alone. Each test names the requirement
   ids it checks in its title. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { read, CAPTURE_TEXT_UNIT_CAP } from "../../../src/reading-pipeline/index.mjs";
import { bucket, evidenceStore, hold, doc, sha } from "./fixture.mjs";
/** @import { ReadArgs, ReadAnswer, ReadDocument, PieceCursor, TextUnit } from '../../../src/reading-pipeline/index.mjs' */
/** @import { Bucket } from './fixture.mjs' */

const BUDGET = 2 * 1024 * 1024, MAX_UNITS = 4096;

/* 120,000 lines of exactly 100 bytes with their break, then ENDMARKER: 12,000,060 bytes, no blank line anywhere. */
const LINES = 120000;
/** @returns {string} */
function longLog() {
  /** @type {string[]} */
  const out = new Array(LINES + 1);
  for (let i = 0; i < LINES; i++) out[i] = `line ${String(i).padStart(6, "0")} ` + "council-minutes ".repeat(5).padEnd(87, ".");
  out[LINES] = "ENDMARKER" + " ".repeat(51);
  return out.join("\n");
}
/** @type {(i: number) => string} */
const lineOf = (i) => `line ${String(i).padStart(6, "0")} ` + "council-minutes ".repeat(5).padEnd(87, ".");

/** @type {(b: Bucket, document: ReadDocument, opts?: ReadArgs) => Promise<ReadAnswer>} */
const readOf = (b, document, opts = {}) => read(document, { evidence: evidenceStore(b), env: {}, storeName: "bio", ...opts });
/** @type {(cursor?: string | null, extra?: ReadArgs) => ReadArgs} */
const pieceOpts = (cursor = null, extra = {}) => ({ unitsBudget: BUDGET, cursor, maxUnits: MAX_UNITS, ...extra });
/** @type {(c: string) => PieceCursor} */
const decode = (c) => /** @type {PieceCursor} a cursor this module wrote (R2: its own channel) */ (JSON.parse(Buffer.from(c, "base64url").toString()));
/** @type {(o: unknown) => string} */
const encode = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");

/* Every piece until `more` is false, each handed the cursor the one before answered. */
/**
 * @param {Bucket} b
 * @param {ReadDocument} document
 * @param {ReadArgs} [extra]
 * @returns {Promise<ReadAnswer[]>}
 */
async function allPieces(b, document, extra = {}) {
  /** @type {ReadAnswer[]} */
  const pieces = [];
  /** @type {string | null | undefined} */
  let cursor = null;
  for (let guard = 0; guard < 500; guard++) {
    const out = await readOf(b, document, pieceOpts(cursor, extra));
    pieces.push(out);
    if (out.more !== true) break;
    cursor = out.cursor;
  }
  return pieces;
}

test("R40 R15 R33: the 12,000,060 B text read in pieces is the whole read once: every line appears exactly once, in order, with the extents and seq the whole read gives, and the last piece has more false", async () => {
  const text = longLog();
  assert.equal(Buffer.byteLength(text), 12000060);
  const b = bucket();
  const d = await hold(b, text);
  const document = doc({ digest: d, bytes: 12000060, ct: "text/plain", format: "undetermined", fromText: true });
  const whole = await readOf(b, document, { unitsBudget: Infinity });
  assert.ok(whole.text_units);
  assert.equal(whole.text_units.length, LINES + 1, "the reference: every line is a unit");
  assert.equal(whole.text_units_over_bound, undefined);

  const pieces = await allPieces(b, document);
  assert.ok(pieces.length > 20 && pieces.length < 60, `${pieces.length} pieces`);
  const units = pieces.flatMap((p) => { assert.ok(p.text_units); return p.text_units; });
  assert.equal(units.length, LINES + 1);
  assert.deepEqual(units.map((u) => [u.extent.para, u.seq]), whole.text_units.map((u) => [u.extent.para, u.seq]));
  assert.equal(sha(JSON.stringify(units)), sha(JSON.stringify(whole.text_units)), "the pieces are the whole's units, byte for byte");
  const u0 = units[0], uLast = units[LINES - 1], uEnd = units[LINES];
  assert.ok(u0 && uLast && uEnd);
  assert.equal(u0.text, lineOf(0));
  assert.equal(uLast.text, lineOf(LINES - 1));
  assert.equal(uEnd.text, "ENDMARKER", "the last line is in the text");
  assert.equal(new Set(units.map((u) => u.seq)).size, LINES + 1, "no line twice");

  pieces.forEach((p, i) => {
    const last = i === pieces.length - 1;
    assert.equal(p.more, !last, `piece ${i}`);
    assert.equal(p.cursor === null, last, `piece ${i}`);
    assert.ok(p.text_units);
    assert.ok(p.text_units.length >= 1 && p.text_units.length <= MAX_UNITS, `piece ${i} within the unit bound`);
    assert.equal(p.text_units_over_bound, undefined, "a piece names no skipped run: nothing is left out");
    assert.equal(p.text_units_skipped, undefined);
    assert.ok(p.piece);
    assert.equal(p.piece.units, p.text_units.length);
    assert.equal(p.reading !== undefined, i === 0, "the first piece is the reading, a later one its units alone");
  });
  const through = pieces.map((p) => p.read_through);
  assert.deepEqual([...through].sort((x, y) => Number(x) - Number(y)), through, "progress only grows");
  const first = pieces[0];
  assert.ok(first);
  assert.equal(through[through.length - 1], first.total, "the last piece has read through the end");
  assert.equal(first.total, 12000060, "total is the text's bytes");

  /* R35: the first piece's reading counts the words of the whole text, and the pieces' own words add up to them */
  assert.ok(first.reading && whole.reading);
  assert.equal(first.reading.words_total, whole.reading.words_total);
  assert.ok(first.piece);
  assert.equal(first.piece.units_total, LINES + 1);
  assert.equal(pieces.reduce((n, p) => { assert.ok(p.piece); return n + p.piece.words; }, 0), whole.reading.words_total);
  /* R14/R17: the reading is over the whole text, whatever its first piece holds */
  assert.ok(first.reading.provenance && whole.reading.provenance);
  assert.equal(first.reading.provenance.text_sha256, whole.reading.provenance.text_sha256);
  assert.equal(first.reading.text_chars, whole.reading.text_chars);
});

test("R40: the same text held only in parts (an upload, profiled from no byte) is read in the same pieces", async () => {
  const text = longLog();
  const bytes = Buffer.from(text);
  const b = bucket();
  const cut = [0, 8 * 1024 * 1024, bytes.length];
  /** @type {{sha256: string, bytes: number}[]} */
  const parts = [];
  for (let i = 0; i < 2; i++) {
    const part = bytes.subarray(cut[i], cut[i + 1]);
    parts.push({ sha256: await hold(b, part), bytes: part.length });
  }
  const document = { ...doc({ digest: sha(bytes), bytes: bytes.length, ct: "text/plain", format: "undetermined", fromText: false, parts }),
                     profile: { profiled_from_text: false, format: { format: "undetermined", confidence: "none", signals: [] },
                                source_content_type: "text/plain" } };
  const pieces = await allPieces(b, document);
  const units = pieces.flatMap((p) => p.text_units);
  assert.equal(units.length, LINES + 1);
  const uEnd = units[LINES];
  assert.ok(uEnd);
  assert.equal(uEnd.text, "ENDMARKER");
  const last = pieces[pieces.length - 1];
  assert.ok(last);
  assert.equal(last.more, false);
});

test("R40: a cursor that no longer matches the bytes is refused, with no reading and no units: another capture's cursor, a cursor over a text of another length, an offset that is no unit's start, and one that is no cursor", async () => {
  const b = bucket();
  const text = longLog();
  const d = await hold(b, text);
  const document = doc({ digest: d, bytes: text.length, ct: "text/plain", format: "undetermined", fromText: true });
  const first = await readOf(b, document, pieceOpts());
  /* G68: the first piece hands on a window cursor (`w`); a cursor of the kind it replaced (`t`, the offset in characters and the
     text's length in characters) is still read, and refused when it does not fit. This ASCII text has a character for each byte. */
  assert.ok(typeof first.cursor === "string");
  const win = decode(first.cursor);
  assert.equal(win.k, "w");
  const cur = { v: 1, s: win.s, k: "t", c: text.length, o: win.ob, p: win.p, q: win.q, r: win.r };
  assert.equal(cur.s, d);
  first.cursor = encode(cur);

  const other = await hold(b, text.slice(0, 100000) + " changed");
  const otherDoc = doc({ digest: other, bytes: 100008, ct: "text/plain", format: "undetermined", fromText: true });
  /** @type {[string, ReadDocument, unknown][]} */
  const asks = [
    ["another capture", otherDoc, cur],
    ["another length", document, { ...cur, c: cur.c + 1 }],
    ["not a unit's start", document, { ...cur, o: cur.o + 3 }],
    ["past the end", document, { ...cur, o: text.length + 5 }],
    ["a negative offset", document, { ...cur, o: -1 }],
    ["another shape", document, { ...cur, k: "u" }],
    ["no cursor", document, { o: 5 }],
    ["not base64", document, "12 !"]];
  for (const [name, document2, cursor] of asks) {
    const out = await readOf(b, document2, pieceOpts(typeof cursor === "string" ? cursor : encode(cursor)));
    assert.equal(out.refused && out.refused.code, "CURSOR_MISMATCH", name);
    assert.ok(out.refused);
    assert.equal(typeof out.refused.why, "string", name);
    assert.equal(out.reading, undefined, name);
    assert.equal(out.text_units, undefined, name);
  }
  /* the right cursor still reads */
  const next = await readOf(b, document, pieceOpts(first.cursor));
  assert.ok(next.text_units);
  const n0 = next.text_units[0];
  assert.ok(n0 && first.text_units);
  assert.equal(n0.text, lineOf(first.text_units.length));
  assert.equal(n0.extent.para, first.text_units.length);
});

test("R40: a cursor handed for a capture that cannot be read in pieces is refused; with none, a capture of another format is read as before", async () => {
  const b = bucket();
  const bytes = Buffer.from(Array.from({ length: 300 }, (_, i) => (i * 37 + 11) % 256));
  const d = await hold(b, bytes);
  const document = doc({ digest: d, bytes: bytes.length, ct: "application/octet-stream", format: "undetermined", fromText: false });
  const none = await readOf(b, document, pieceOpts());
  assert.ok(none.reading, "read whole, as before");
  assert.equal(none.more, undefined);
  const withCursor = await readOf(b, document, pieceOpts(encode({ v: 1, s: d, k: "t", c: 10, o: 0, p: 0, q: 0, r: 0 })));
  assert.equal(withCursor.refused && withCursor.refused.code, "NOT_PIECEWISE");
  assert.equal(withCursor.reading, undefined);
});

test("R40 (control): a text that fits one piece answers it with more false and no cursor, the units the read without pieces gives, and the grain unchanged: paragraphs by blank line, a one-line text one unit, HTML by its visible text", async () => {
  const b = bucket();
  /** @type {[string, string, string, string][]} */
  const cases = [
    ["lines", "title\nfirst sentence.\nsecond sentence.\nthird one", "text/plain", "undetermined"],
    ["paragraphs", "First line\nstill the first\n\n   \t\nSecond\r\n\r\nThird  \n", "text/plain", "undetermined"],
    ["one line", "only", "text/plain", "undetermined"],
    ["html", "<html><body><h1>Budget</h1><p>First paragraph\nwraps.</p><nav>skip me</nav><p>Second</p></body></html>", "text/html", "html"]];
  for (const [name, body, ct, format] of cases) {
    const d = await hold(b, body);
    const document = doc({ digest: d, bytes: Buffer.byteLength(body), ct, format, fromText: true });
    const plain = await readOf(b, document, { unitsBudget: BUDGET });
    const piecewise = await readOf(b, document, pieceOpts());
    assert.deepEqual(piecewise.text_units, plain.text_units, name);
    assert.equal(piecewise.more, false, name);
    assert.equal(piecewise.cursor, null, name);
    assert.ok(piecewise.piece && plain.text_units);
    assert.equal(piecewise.piece.units_total, plain.text_units.length, name);
    assert.deepEqual({ ...piecewise.reading, words_read: undefined }, { ...plain.reading, words_read: undefined }, name);
    assert.ok(piecewise.reading && plain.reading);
    assert.equal(piecewise.reading.words_read, plain.reading.words_read, name);
    assert.equal(plain.more, undefined, `${name}: without a cursor, no piece`);
  }
});

test("R40 (control): paragraphs and HTML read in pieces are the whole read once, (a unit larger than a piece's budget is R41's)", async () => {
  const b = bucket();
  const paras = Array.from({ length: 5000 }, (_, i) => `Paragraph ${i} wraps\nover two lines of the minutes.`).join("\n\n");
  const dp = await hold(b, paras);
  const docP = doc({ digest: dp, bytes: Buffer.byteLength(paras), ct: "text/plain", format: "undetermined", fromText: true });
  const wholeP = await readOf(b, docP, { unitsBudget: Infinity });
  const piecesP = await allPieces(b, docP, { maxUnits: 700 });
  assert.ok(piecesP.length >= 8);
  assert.deepEqual(piecesP.flatMap((p) => p.text_units), wholeP.text_units);

  const page = "<html><body><main>" + Array.from({ length: 3000 }, (_, i) => `<p>Passage ${i} of the notice.</p>`).join("") + "</main><footer>Contact</footer></body></html>";
  const dh = await hold(b, page);
  const docH = doc({ digest: dh, bytes: Buffer.byteLength(page), ct: "text/html", format: "html", fromText: true });
  const wholeH = await readOf(b, docH, { unitsBudget: Infinity });
  const piecesH = await allPieces(b, docH, { maxUnits: 1000 });
  assert.equal(piecesH.length, 3);
  assert.deepEqual(piecesH.flatMap((p) => p.text_units), wholeH.text_units);

});

test("R41: a line or paragraph over the unit cap is carried whole as consecutive units, run 0, 1, ..., never cut; every piece is at least one unit, so a tiny budget still moves", async () => {
  const b = bucket();
  const words = Array.from({ length: 40000 }, (_, i) => `w${i}`).join(" ");   /* ~ 250 KB: two runs */
  const body = [words, "after one", "after two"].join("\n\n");
  const dg = await hold(b, body);
  const docG = doc({ digest: dg, bytes: body.length, ct: "text/plain", format: "undetermined", fromText: true });
  /** @type {TextUnit[]} */
  const got = [];
  /** @type {string | null | undefined} */
  let cursor = null;
  for (let i = 0; i < 9; i++) {
    const out = await readOf(b, docG, { unitsBudget: 100, cursor, maxUnits: 10 });
    assert.ok(out.text_units);
    got.push(...out.text_units);
    if (!out.more) break;
    cursor = out.cursor;
  }
  const n = Math.ceil(words.length / CAPTURE_TEXT_UNIT_CAP);
  assert.ok(n >= 2);
  assert.deepEqual(got.map((u) => [u.extent.para, u.extent.run, u.seq]),
    [...Array.from({ length: n }, (_, k) => [0, k, k]), [1, null, n], [2, null, n + 1]]);
  assert.ok(got.every((u) => u.truncated === undefined && u.text.length <= CAPTURE_TEXT_UNIT_CAP));
  assert.equal(got.slice(0, n).map((u) => u.text).join(""), words, "the runs are the paragraph, none of it lost");
});

test("R40 R15 (control): without pieces a text over the wire's bound is read as before: the units that fit, the rest named", async () => {
  const b = bucket();
  const text = Array.from({ length: 6000 }, (_, i) => lineOf(i)).join("\n");
  const d = await hold(b, text);
  const out = await readOf(b, doc({ digest: d, bytes: text.length, ct: "text/plain", format: "undetermined", fromText: true }));
  assert.ok(out.text_units);
  assert.ok(out.text_units.length < 6000);
  assert.equal(out.text_units_over_bound, 6000 - out.text_units.length);
  assert.ok(Array.isArray(out.text_units_skipped));
  assert.equal(out.more, undefined);
});
