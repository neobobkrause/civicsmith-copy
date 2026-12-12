/* retrieval-browse, T36 (T36-18; N715, N724; K1941, K1972, K1991, K2063), at the module's interface: who recorded a found
 * match (R1's `recorded`, R4 `registerRecordedBy`) and a `.docx` table's date or amount column as one result (R2). A
 * selection read (retrieval R77) and the four real `recordedBy` reads stay with `retrieval`'s tests (its R90).
 *
 * The four recording modules' reads (`events` R49, `standards` R49, `money` R24, `people` R36) are handed in as their
 * stated shape, so each arm here checks what the module does with what they answer. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { RECORDED_BY_MODULES, RECORDED_BY_LIMIT, RECORDED_NONE_REGISTERED } from "../../../src/retrieval-browse/index.mjs";
import { listenerRefusal, MODULE_ORDER } from "../../../src/membership/index.mjs";
import { canonicalExtent } from "../../../src/content/index.mjs";
import { fresh, hold, doc, docx, wp, wr } from "../extraction/fixture.mjs";
import { recordedByMalformedExtent } from "../events/fixtures.mjs";
import { word as WORD } from "../../../src/setup-words/index.mjs";
/** @import { World, WorldOptions, Capture, FixtureCursor, FixtureExtent } from './fixture.mjs' */
/** @import { FindArgs, FindAnswer, FindFound } from '../../../src/retrieval-browse/find.mjs' */
/** @import { FindItem, KindAnswer, Extent, Cell } from '../../../src/retrieval-browse/findin.mjs' */
/** @import { RecordedArgs, RecordedReadFn, Registration } from '../../../src/retrieval-browse/marks.mjs' */
/** @import { TextUnit } from '../../../src/extraction/index.mjs' */

/** @param {number} n @returns {FixtureExtent} */
const page = (n) => ({ kind: "pdf-page", page: n });
/** A find's answer, or the test fails showing the refusal. @param {FindAnswer} a @returns {FindFound} */
function found(a) { if (a.ok !== true) throw new Error(JSON.stringify(a)); return a; }
/** `v`, or the test fails naming `what`. @template T @param {T | null | undefined} v @param {string} what @returns {T} */
function must(v, what) { if (v === undefined || v === null) throw new Error(`no ${what}`); return v; }
/** @param {FixtureExtent} e @returns {unknown} the extent in content's canonical form, read back */
function canonical(e) { return JSON.parse(must(canonicalExtent(e), "canonical extent")); }

/** A row a recording module's read answers. @typedef {{ capture: string, extent: FixtureExtent, record: string, kind: string, field: string, by: string, at: string, withdrawn?: boolean, sight?: string[] }} MarkRow */
/** A recording module's read, each call logged. @typedef {{ calls: RecordedArgs[], recordedBy: RecordedReadFn }} LoggedRecorder */

/** A recording module's read as R49 states it: the rows a viewer may see that cite an extent of the capture. `rows`
 *  are `{capture, extent, record, kind, field, by, at, withdrawn, sight?}`, `sight` the viewers who may see the row
 *  (every viewer when absent). Each call is logged.
 *  @param {string} module @param {MarkRow[]} [rows] @param {{ truncated?: boolean }} [options] @returns {LoggedRecorder} */
function recorder(module, rows = [], { truncated = false } = {}) {
  /** @type {RecordedArgs[]} */
  const calls = [];
  return {
    calls,
    recordedBy(a) {
      calls.push(a);
      const items = rows.filter((r) => r.capture === a.captureSha && (!r.sight || r.sight.includes(a.viewer)))
        .map((r) => ({ module, record: r.record, kind: r.kind, field: r.field, extent: canonical(r.extent),
                       relation: null, by: r.by, at: r.at, withdrawn: !!r.withdrawn }));
      return { ok: true, module, capture_sha: a.captureSha, items, truncated };
    },
  };
}
/** @typedef {{ [module: string]: LoggedRecorder }} Recorders */
/** @returns {Recorders} */
const quiet = () => Object.fromEntries(RECORDED_BY_MODULES.map((m) => [m, recorder(m)]));
/** The read handed in for `m`, or the test fails. @param {Recorders} rec @param {string} m @returns {LoggedRecorder} */
const slot = (rec, m) => must(rec[m], `recorder ${m}`);

/** What a test's reading holds beside its content type: a sheet's or table's typed cells, written as JSON (a reader's
 *  answer states its cells' members `unknown`). @typedef {{ cells?: { readonly [sheet: string]: ReadonlyArray<unknown> | null } | null }} ReadingExtra */
/** Writes a capture's reading as extraction does. @typedef {(cap: Capture, bundleId: string, extra?: ReadingExtra) => FixtureCursor} ReadFn */
/** A world whose `read` writes a capture's reading. @typedef {World & { read: ReadFn }} ReadWorld */

/* A world with English, the four reads handed in, and two documents: a's page 0 holds an amount and a date, page 1 a
   requirement; b holds an amount. */
/** @param {Recorders} [recorders] @param {WorldOptions} [opts] */
function corpus(recorders = quiet(), opts = {}) {
  const base = world({ deps: { recorders }, ...opts });
  /** @type {ReadFn} */
  const read = (cap, bundleId, extra = {}) => base.st.sql.exec(`INSERT OR REPLACE INTO readings (capture_sha, bundle_id, content_type,
      reader_version, found, entity_count, reading, at) VALUES (?,?,?,1,0,0,?,?)`, cap.sha, bundleId, "generic",
    JSON.stringify({ content_type: "generic", entities: [], ...extra }), "2026-10-08T00:00:00Z");
  /** @type {ReadWorld} */
  const w = Object.assign(base, { read });
  const a = w.cap("a.pdf", "a bytes"), b = w.cap("b.pdf", "b bytes");
  w.doc("INFO-A", {}, { captures: [a] });
  w.doc("INFO-B", {}, { captures: [b] });
  w.read(a, "INFO-A"); w.read(b, "INFO-B");
  w.unit(a.sha, "INFO-A", 0, "The grant of $40,000 was awarded on March 5, 2026.");
  w.unit(a.sha, "INFO-A", 1, "The Clerk shall publish it.");
  w.unit(b.sha, "INFO-B", 0, "A fee of $10 applies.");
  return { w, a, b, recorders };
}
/** @param {World} w @param {FindArgs} args @returns {FindAnswer} */
const ask = (w, args) => w.rb.findIn({ viewer: V("vera"), ...args });
/** @param {World} w @param {FindArgs} args @returns {FindFound} */
const find = (w, args) => found(ask(w, args));
/** @param {FindFound} ans @param {string} k @returns {KindAnswer} */
const kindOf = (ans, k) => must(ans.kinds.find((x) => x.kind === k), `kind ${k}`);
/** @param {FindItem} m @returns {Extent} */
const extentOf = (m) => must(m.extent, "extent");
/** A registration's refusal, or the test fails showing the answer. @param {Registration} r */
function refusedRegistration(r) { if (r.ok !== false) throw new Error(JSON.stringify(r)); return r; }

test("R1 (N715; T50 N1191 (d)): each match carries recorded — every item of the four reads whose extent is the same as or narrower than the match's, with its module, record, kind, field, relation, by, at and withdrawn; a wider one (a whole-document fact) and a disjoint one are not; recorded: [] when none", () => {
  const rec = quiet();
  const a = { sha: world().cap("a.pdf", "a bytes").sha };
  const at = "2026-10-08T01:00:00Z";
  rec.events = recorder("events", [
    { capture: a.sha, extent: page(0), record: "EV-1", kind: "dated_fact", field: "extent", by: V("ann"), at },
    { capture: a.sha, extent: page(1), record: "EV-2", kind: "dated_fact", field: "extent", by: V("ann"), at }]);
  rec.money = recorder("money", [
    { capture: a.sha, extent: { kind: "pdf-page", page: 0, rect: [10, 10, 50, 20] }, record: "MF-1", kind: "money_fact",
      field: "source", by: V("vera"), at, withdrawn: true }]);
  rec.standards = recorder("standards", [
    { capture: a.sha, extent: { kind: "document" }, record: "STD-1", kind: "standard", field: "text", by: V("ann"), at }]);
  const { w, b } = corpus(rec);
  const ans = find(w, { scope: { ids: ["INFO-A", "INFO-B"] }, kinds: ["money", "requirements"] });
  const money = kindOf(ans, "money").items;
  const ofA = must(money.find((m) => m.capture_sha === a.sha), "a's amount"), ofB = must(money.find((m) => m.capture_sha === b.sha), "b's amount");
  assert.deepEqual(must(ofA.recorded, "recorded").map((x) => [x.module, x.record, x.kind, x.field, x.relation, x.by, x.at, x.withdrawn]), [
    ["events", "EV-1", "dated_fact", "extent", "same", V("ann"), at, false],
    ["money", "MF-1", "money_fact", "source", "narrower", V("vera"), at, true]]);
  assert.deepEqual(ofB.recorded, [], "nothing recorded from b");
  const req = must(kindOf(ans, "requirements").items[0], "requirement");
  assert.deepEqual(must(req.recorded, "recorded").map((x) => [x.record, x.relation]), [["EV-2", "same"]],
    "page 1's requirement: its own fact, never page 0's and never the whole document's");
  assert.ok([...money, req].every((m) => !("recorded_truncated" in m)));
  assert.deepEqual(ans.recorded_read, ["events", "standards", "money", "people"]);
});

test("R1 (N715): each of the four reads is called once per capture the call reads, in events, standards, money, people order, under the same viewer with limit 500 and no extent; a hidden record is neither shown nor counted; a truncated read marks its capture's matches recorded_truncated", () => {
  const rec = quiet();
  /** @type {string[]} */
  const order = [];
  for (const m of RECORDED_BY_MODULES) { const f = slot(rec, m).recordedBy; slot(rec, m).recordedBy = (x) => { order.push(m); return f(x); }; }
  const { w, a, b } = corpus(rec);
  const people = recorder("people", [
    { capture: a.sha, extent: page(0), record: "PF-1", kind: "person_fact", field: "citation", by: V("ann"), at: "t", sight: [V("ann")] }],
    { truncated: true });
  slot(rec, "people").recordedBy = (x) => { order.push("people"); return people.recordedBy(x); };
  order.length = 0;
  const vera = find(w, { scope: { ids: ["INFO-A", "INFO-B"] }, kinds: ["money"] });
  assert.deepEqual(order, ["events", "events", "standards", "standards", "money", "money", "people", "people"]);
  for (const m of ["events", "standards", "money"])
    assert.deepEqual(slot(rec, m).calls.slice(-2), [a.sha, b.sha].sort().map((s) => ({ captureSha: s, limit: RECORDED_BY_LIMIT, viewer: V("vera") })));
  assert.equal(RECORDED_BY_LIMIT, 500);
  /** @param {FindFound} ans */
  const ofA = (ans) => must(kindOf(ans, "money").items.find((m) => m.capture_sha === a.sha), "a's amount");
  assert.deepEqual(ofA(vera).recorded, [], "vera may not see the person fact: not shown");
  assert.equal(ofA(vera).recorded_truncated, true);
  assert.equal(must(kindOf(vera, "money").items.find((m) => m.capture_sha === b.sha), "b's amount").recorded_truncated, true);
  const ann = found(w.rb.findIn({ viewer: V("ann"), scope: { ids: ["INFO-A", "INFO-B"] }, kinds: ["money"] }));
  assert.deepEqual(must(ofA(ann).recorded, "recorded").map((x) => [x.module, x.record]), [["people", "PF-1"]]);
});

test("R1 (N715): a table result is related through its table.extent by content.extentRelation; a match with no extent is recorded by nothing; reading writes nothing", () => {
  const rec = quiet();
  /** @param {string} c @param {string} value @param {string} type */
  const cell = (c, value, type) => ({ source: { kind: "sheet-cell", ref: `S!${c}`, sheet: "S", cell: c }, value, type,
                                      declared: null, cached: null, formula: null });
  const xsha = world().cap("book.xlsx", "x").sha, msha = world().cap("min.pdf", "m").sha;
  rec.money = recorder("money", [
    { capture: xsha, extent: { kind: "sheet-range", sheet: "S", range: "A2:A3" }, record: "MF-9", kind: "money_fact", field: "source", by: V("ann"), at: "t" },
    { capture: xsha, extent: { kind: "sheet-cell", sheet: "S", cell: "B9" }, record: "MF-0", kind: "money_fact", field: "source", by: V("ann"), at: "t" }]);
  rec.events = recorder("events", [{ capture: msha, extent: { kind: "document" }, record: "EV-5", kind: "dated_fact", field: "extent", by: "x", at: "t" }]);
  const w2 = corpus(rec).w;
  const x2 = w2.cap("book.xlsx", "x");
  w2.doc("INFO-X", {}, { captures: [x2] });
  w2.read(x2, "INFO-X", { cells: { S: [cell("A1", "Amount (USD)", "text"), cell("A2", "5", "number"), cell("A3", "7", "number")] } });
  ask(w2, { scope: { capture: x2.sha }, kinds: ["money"] });
  const snap = () => JSON.stringify(w2.rows(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '%fts%' ORDER BY name`)
    .map((t) => [t.name, w2.rows(`SELECT * FROM "${t.name}"`)]));
  const before = snap();
  const [col] = kindOf(find(w2, { scope: { capture: x2.sha }, kinds: ["money"] }), "money").items;
  const colTable = must(must(col, "column").table, "table");
  assert.deepEqual([colTable.column, colTable.extent], ["A", { kind: "sheet-range", sheet: "S", range: "A2:A3" }]);
  /* content's relation (its R6) as it reads a range against a cell elsewhere: not the match's. */
  assert.deepEqual(must(must(col, "column").recorded, "recorded").map((r) => [r.record, r.relation]), [["MF-9", "same"]]);
  assert.equal(snap(), before, "a find with its recorder reads writes nothing");
  /* An events item without a place (extent null) relates to nothing. */
  const m = w2.cap("min.pdf", "m");
  w2.doc("INFO-M", {}, { captures: [m] });
  w2.st.sql.exec(`INSERT INTO readings (capture_sha, bundle_id, content_type, reader_version, found, entity_count, reading, at)
                  VALUES (?,?,'meeting_minutes',1,1,1,?,?)`, m.sha, "INFO-M",
    JSON.stringify({ entities: [{ kind: "legislation", key: "1", label: "Item one" }] }), "t");
  const ev = must(kindOf(find(w2, { scope: { capture: m.sha }, kinds: ["events"] }), "events").items[0], "event");
  assert.deepEqual([ev.extent, ev.recorded], [null, []]);
});

test("R1, R4 (N715): recorded_read names the reads that answered; recorded_not_read names each that refused, threw, answered a promise (its rejection caught) or answered another shape, with why, and the line saying no later module is registered; such a read changes nothing else", async () => {
  const rec = quiet();
  const malformed = recordedByMalformedExtent(); // events' real refusal, not a hand-built one
  slot(rec, "events").recordedBy = () => malformed;
  slot(rec, "standards").recordedBy = () => { throw new Error("standards broke"); };
  slot(rec, "money").recordedBy = async () => { throw new Error("rejected"); };
  slot(rec, "people").recordedBy = () => ({ ok: true, items: "none" });
  const { w, a } = corpus(rec);
  /** @type {unknown[]} */
  const unhandled = [];
  /** @param {unknown} e */
  const onUnhandled = (e) => unhandled.push(e);
  process.on("unhandledRejection", onUnhandled);
  const ans = find(w, { scope: { capture: a.sha }, kinds: ["money", "dates"] });
  /** @type {Promise<void>} */
  const settled = new Promise((r) => setTimeout(r, 20));
  await settled;
  process.off("unhandledRejection", onUnhandled);
  assert.deepEqual(unhandled, [], "a rejecting read never leaves an unhandled rejection");
  assert.deepEqual(ans.recorded_read, []);
  assert.deepEqual(ans.recorded_not_read.map((x) => [x.module, x.captures ?? null]),
    [["events", 1], ["standards", 1], ["money", 1], ["people", 1], [null, null]]);
  assert.match(must(ans.recorded_not_read[0], "not read 0").why, /refused: EXTENT_MALFORMED/);
  assert.match(must(ans.recorded_not_read[1], "not read 1").why, /threw: standards broke/);
  assert.match(must(ans.recorded_not_read[2], "not read 2").why, /promise/);
  assert.equal(must(ans.recorded_not_read[3], "not read 3").why, WORD("retrieval-browse.findin.read_another_shape"));
  assert.deepEqual(ans.recorded_not_read[4], { module: null, why: RECORDED_NONE_REGISTERED });
  assert.ok(ans.kinds.every((k) => k.items.length && k.items.every((m) => Array.isArray(m.recorded) && m.recorded.length === 0)));
  /* Nothing else moved: the same find with four quiet reads answers the same kinds, bar the recorded lists. */
  const calm = find(corpus().w, { scope: { capture: a.sha }, kinds: ["money", "dates"] });
  assert.deepEqual(ans.kinds, calm.kinds);
  assert.deepEqual(calm.recorded_read, [...RECORDED_BY_MODULES]);
  assert.deepEqual(calm.recorded_not_read, [{ module: null, why: RECORDED_NONE_REGISTERED }]);
});

test("R4 (N715): registerRecordedBy — a malformed registration and a second by one module are refused through membership's listenerRefusal; the four R1 names are held already; registered reads run after the four in the modules' total order, each answering into recorded, and one that throws is named in recorded_not_read and changes nothing else", () => {
  const { w, a } = corpus();
  const r = w.rb;
  /* Malformed registrations: a wrong `fn` is the point, so it is handed in as the read's kind unchecked. */
  for (const [m, f] of /** @type {[unknown, unknown][]} */ ([["", () => {}], [null, () => {}], ["citation", null], ["citation", "fn"]]))
    assert.deepEqual(r.registerRecordedBy(m, /** @type {RecordedReadFn} */ (f)), listenerRefusal([], m, f), `${m} ${typeof f}`);
  assert.equal(refusedRegistration(r.registerRecordedBy("events", () => {})).reason, "LISTENER_DECLARED", "one of the four");
  /** @type {[string, RecordedArgs?][]} */
  const calls = [];
  /** @type {RecordedReadFn} */
  const cite = (x) => { calls.push(["citation", x]); return { ok: true, module: "citation", capture_sha: x.captureSha, truncated: false,
    items: [{ module: "citation", record: "CIT-1", kind: "citation", field: "extent", extent: canonical(page(0)), relation: null,
              by: V("ann"), at: "t", withdrawn: false }] }; };
  /* Registered latest-module first. */
  assert.equal(r.registerRecordedBy("queue", () => { calls.push(["queue"]); throw new Error("late"); }).ok, true);
  assert.equal(r.registerRecordedBy("citation", cite).ok, true);
  const again = () => {};
  assert.deepEqual(r.registerRecordedBy("citation", again), listenerRefusal([{ module: "citation" }], "citation", again));
  assert.ok(MODULE_ORDER.indexOf("citation") < MODULE_ORDER.indexOf("queue"));
  const ans = find(w, { scope: { capture: a.sha }, kinds: ["money"] });
  assert.deepEqual(calls.map((c) => c[0]), ["citation", "queue"]);
  assert.deepEqual(must(calls[0], "first call")[1], { captureSha: a.sha, limit: RECORDED_BY_LIMIT, viewer: V("vera") });
  assert.deepEqual(ans.recorded_read, [...RECORDED_BY_MODULES, "citation"]);
  assert.deepEqual(ans.recorded_not_read.map((x) => x.module), ["queue"], "no 'none registered' line once one is");
  assert.match(must(ans.recorded_not_read[0], "not read").why, /threw: late/);
  assert.deepEqual(must(must(kindOf(ans, "money").items[0], "amount").recorded, "recorded").map((x) => [x.module, x.record, x.relation]), [["citation", "CIT-1", "same"]]);
});

/* N724: a `.docx` read from its bytes by `extraction`'s own read (its R1, R70: the cells as office-readers emits them,
   the text units as the reading's), held in this store as extraction holds a reading and its units. */
const DOCX_CT = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
/** @param {ReadWorld} w @param {string} bundleId @param {string} body */
async function heldDocx(w, bundleId, body) {
  const x = fresh();
  const bytes = docx(body);
  const digest = await hold(x.evidence, bytes);
  const r = await x.x.read(doc({ digest, bytes: bytes.length, ct: DOCX_CT, format: "docx", headers: [["content-type", DOCX_CT]] }));
  const real = w.cap(`${bundleId}.docx`, `docx bytes of ${bundleId}`);
  w.doc(bundleId, {}, { captures: [real] });
  const cells = must(must(r.reading, "the reading").cells, "the reading's cells");
  const units = must(r.text_units, "the reading's text units");
  w.read(real, bundleId, { cells });
  for (const u of units) w.unit(real.sha, bundleId, u.seq, u.text, u.extent);
  return { cap: real, cells, units };
}
/** @param {string[][]} rows */
const table = (rows) => `<w:tbl><w:tblGrid>${must(rows[0], "a row").map(() => "<w:gridCol/>").join("")}</w:tblGrid>`
  + rows.map((r) => `<w:tr>${r.map((t) => `<w:tc>${t ? wp(wr(t)) : "<w:p/>"}</w:tc>`).join("")}</w:tr>`).join("") + "</w:tbl>";

test("R2 (N724): a .docx table held as cells is a held table — its date column and its amount column are each one result naming the table (its capture, its doc-table extent, the column and the row count, its words the header), never one item per row or cell; other cells and the body are matched as paragraphs", async () => {
  const { w } = corpus();
  const body = wp(wr("A deposit of $5 was paid on March 2, 2026."))
    + table([["Paid on", "Amount ($)", "Payee"], ["2026-03-01", "$1,250.00", "Hall rental, $20 deposit"],
             ["2026-04-15", "312.50", "Chairs"], ["March 9, 2026", "40", "Refund"]])
    + wp(wr("Signed by the Treasurer."));
  const { cap, cells, units } = await heldDocx(w, "INFO-DOCX", body);
  assert.deepEqual(Object.keys(cells), ["table 1"]);
  assert.ok(units.length > 3 && units.every(/** @param {TextUnit} u */ (u) => must(u.extent, "extent").kind === "doc-para"), "a .docx's units are its paragraphs, a table's cells' included");
  const ans = find(w, { scope: { capture: cap.sha }, kinds: ["money", "dates"] });
  /** @param {FindItem} i */
  const show = (i) => (i.table ? ["table", i.words, i.table.column, i.table.rows, i.table.extent, i.table.capture_sha === i.capture_sha]
                                : ["para", i.as_read, extentOf(i).kind]);
  assert.deepEqual(kindOf(ans, "money").items.map(show), [
    ["para", "$5", "doc-para"], ["para", "$20", "doc-para"],
    ["table", "Amount ($)", "B", 3, { kind: "doc-table", table: 0 }, true]]);
  assert.deepEqual(kindOf(ans, "dates").items.map(show), [
    ["para", "March 2, 2026", "doc-para"], ["table", "Paid on", "A", 3, { kind: "doc-table", table: 0 }, true]]);
  assert.ok([...kindOf(ans, "money").items, ...kindOf(ans, "dates").items].every((i) => i.capture_sha === cap.sha));
  for (const i of [...kindOf(ans, "money").items, ...kindOf(ans, "dates").items].filter((x) => x.table))
    assert.deepEqual([i.origin, i.capture_sha, i.extent], ["search", cap.sha, must(i.table, "table").extent]);
  /* A table whose paragraphs are not one run in reading order (a nested table's paragraphs fall between its cells'):
     its amount column is still one result, and the paragraphs its cells name (their `paras`, T37) are left out. */
  const nested = `<w:tbl><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>`
    + `<w:tr><w:tc>${wp(wr("Fee"))}</w:tc><w:tc>${wp(wr("Note"))}</w:tc></w:tr>`
    + `<w:tr><w:tc>${wp(wr("$7"))}</w:tc><w:tc>${table([["Inner", "words"]])}</w:tc></w:tr>`
    + `<w:tr><w:tc>${wp(wr("$9"))}</w:tc><w:tc>${wp(wr("plain"))}</w:tc></w:tr></w:tbl>`;
  const { cap: c3, cells: k3 } = await heldDocx(w, "INFO-DOCX3", nested);
  assert.deepEqual(Object.keys(k3), ["table 1", "table 2"]);
  assert.deepEqual(kindOf(find(w, { scope: { capture: c3.sha }, kinds: ["money"] }), "money").items.map(show),
    [["table", "Fee", "A", 2, { kind: "doc-table", table: 0 }, true]]);
  /* The same table with a column of words only: nothing is a column, and its amounts are found where they are written. */
  const { cap: c2 } = await heldDocx(w, "INFO-DOCX2", table([["Item", "Note"], ["Paving", "about $30"], ["Lights", "none"]]));
  assert.deepEqual(kindOf(find(w, { scope: { capture: c2.sha }, kinds: ["money"] }), "money").items.map(show), [["para", "$30", "doc-para"]]);
});
