/* G55 tier 1 (R30): money holds its last jurisdiction view, so a write is not a rebuild of it. Driven at the interface:
   `recordFact`, `viewBuilds()`, and the store. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, sha } from "./fixture.mjs";
/** @import { Money } from '../../../src/money/index.mjs' */

const PROFILES = "jurisdiction_profiles";

/** An answer's `code`, or undefined where it has none. @param {object} r */
const codeOf = (r) => ("code" in r ? r.code : undefined);
/** The id of the fact an answer wrote, or undefined where it wrote none. @param {object} r */
const factIdOf = (r) => ("fact_id" in r ? r.fact_id : undefined);
/** A read's partial mark (R31), each member undefined where the read has none. @param {object} x */
const markOf = (x) => ({ partial: "partial" in x ? x.partial : undefined, ingest: "ingest" in x ? x.ingest : undefined,
  partial_says: "partial_says" in x ? x.partial_says : undefined, ingests: "ingests" in x ? x.ingests : undefined });
/** The fact `readFact` answers, where it answers one. @param {Money} m @param {unknown} factId @param {unknown} viewer */
const factOf = (m, factId, viewer) => {
  const r = m.readFact({ factId, viewer });
  assert.ok("fact" in r && r.fact, JSON.stringify(r));
  return r.fact;
};

test("R30: 500 recordFact raise viewBuilds by at most one", () => {
  const w = seeded();
  const before = w.m.viewBuilds();
  for (let i = 0; i < 500; i++) w.rec();
  assert.ok(w.m.viewBuilds() - before <= 1, `the view was built ${w.m.viewBuilds() - before} times for 500 facts`);
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM money_facts`)[0].n, 500);
});

test("R30: a changed profiles setting is seen by the next fact, and the view is rebuilt once for it", () => {
  const w = seeded();
  w.rec();
  const held = w.m.viewBuilds();
  w.rec();
  assert.equal(w.m.viewBuilds(), held, "an unchanged setting builds nothing");
  w.record.setSetting(PROFILES, [], "test");
  const none = w.m.recordFact(w.fact());
  assert.equal(none.ok, false, "no active profile gives no fiscal year");
  assert.equal(none.code, "MONEY_BAD_PERIOD");
  assert.equal(w.m.viewBuilds(), held + 1);
  w.m.recordFact(w.fact());
  assert.equal(w.m.viewBuilds(), held + 1, "the empty view is held too");
  w.record.setSetting(PROFILES, ["test-port-ellery"], "test");
  assert.equal(w.m.recordFact(w.fact()).ok, true);
  assert.equal(w.m.viewBuilds(), held + 2);
});

test("R30: a null, non-list or unreadable setting is keyed as the empty list and answers as before", () => {
  const w = seeded();
  /* the setter refuses these, so a damaged store is made by the raw row */
  /** @param {string} text */
  const raw = (text) => w.st.sql.exec(`INSERT INTO settings (name, value, set_by, set_at) VALUES (?, ?, 't', '2026-10-01')`, PROFILES, text);
  raw("null");
  const a = w.m.recordFact(w.fact());
  const built = w.m.viewBuilds();
  for (const text of ['{"not":"a list"}', "not json {", "[]"]) {
    raw(text);
    assert.equal(codeOf(w.m.recordFact(w.fact())), "MONEY_BAD_PERIOD", text);
    assert.equal(w.m.viewBuilds(), built, `${text} is the empty list: one view`);
  }
  assert.equal(codeOf(a), "MONEY_BAD_PERIOD");
  /* a period that needs no profile still writes: a stated zone and range */
  const ok = w.m.recordFact(w.fact({ period: { from: "2014-07-01", to: "2015-07-01", zone: "America/Halifax" } }));
  assert.equal(ok.ok, true);
});

test("R30: a fact written through the held view is the fact written through a fresh one, field for field", () => {
  const warm = seeded(), cold = seeded();
  for (let i = 0; i < 20; i++) warm.rec();
  /** @param {Record<string, unknown>} r */
  const strip = (r) => { const { fact_id: _f, at: _a, from_entity: _fe, from_fund: _ff, to_entity: _te, to_fund: _tf,
    source_capture_sha: _s, sight_bundle: _b, ...rest } = r; return rest; };
  const row = (w, id) => w.one(`SELECT * FROM money_facts WHERE fact_id=?`, id);
  const a = row(warm, warm.rec({ period: { fiscal: "FY2013-14" }, codes: [] }));
  const b = row(cold, cold.rec({ period: { fiscal: "FY2013-14" }, codes: [] }));
  assert.deepEqual(strip(a), strip(b));
  assert.equal(a.period_key, "FY2013-14");
  assert.equal(sha("ledger"), a.source_capture_sha);
});

test("R30: recordFact inside an outer transaction commits and rolls back with it", () => {
  const w = seeded();
  const count = () => w.rows(`SELECT COUNT(*) AS n FROM money_facts`)[0].n;
  const kept = w.record.transact(() => { w.rec(); return { ok: true }; });
  assert.equal(kept.ok, true);
  assert.equal(count(), 1);
  assert.throws(() => w.record.transact(() => { w.rec(); w.rec(); throw new Error("outer fails"); }), /outer fails/);
  assert.equal(count(), 1, "a throw in the outer transaction takes the nested facts with it");
  const refused = w.record.transact(() => { w.rec(); return { ok: false, reason: "OUTER_REFUSES" }; });
  assert.equal(refused.ok, false);
  assert.equal(count(), 1, "so does an outer refusal");
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM money_concerns`)[0].n, 0);
});

test("R30: a fact is written twice for one (table, row, binding) source: money is not idempotent by source", () => {
  const w = seeded();
  w.bindings.set("BIND-1", { adopted: true, table: "T-1", roles: {}, capture_sha: w.cap });
  const f = () => w.fact({ source: { table: "T-1", row: "7", binding: "BIND-1" } });
  const a = w.m.recordFact(f()), b = w.m.recordFact(f());
  assert.equal(a.ok, true);
  assert.equal(b.ok, true);
  assert.notEqual(a.fact_id, b.fact_id);
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM money_facts WHERE source_table='T-1' AND source_row='7' AND source_binding='BIND-1'`)[0].n, 2);
  /* the same two inside one outer transaction that fails leave neither */
  assert.throws(() => w.record.transact(() => { w.m.recordFact(f()); w.m.recordFact(f()); throw new Error("x"); }), /x/);
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM money_facts`)[0].n, 2);
});

/* ---- tier 2 (R31): the partial marker ---- */

/** @param {{ m: Money, fact(over: Record<string, unknown>): unknown }} w @param {string | null} key @param {number} row
 *  @param {Record<string, unknown>} [over] */
const ingestFact = (w, key, row, over = {}) =>
  w.m.recordFact(w.fact({ source: { table: "T-1", row: String(row), binding: "BIND-1", ...(key === null ? {} : { ingest: key }) }, ...over }));
const tabled = () => { const w = seeded(); w.bindings.set("BIND-1", { adopted: true, table: "T-1", roles: {}, capture_sha: w.cap }); return w; };
/** @param {{ m: Money, city: unknown, cap: unknown }} w @param {unknown} id @param {unknown} other */
const reads = (w, id, other) => {
  const read = w.m.readFact({ factId: id, viewer: "member:ann" });
  const listed = w.m.moneyOf({ entity: w.city, viewer: "member:ann" });
  assert.ok("facts" in listed);
  const edges = w.m.neighbours({ node: w.city, viewer: "member:ann" }).items;
  assert.ok(edges);
  const recorded = w.m.recordedBy({ captureSha: w.cap, viewer: "member:ann" });
  assert.ok("items" in recorded);
  return {
    readFact: "fact" in read ? read.fact : undefined,
    moneyOf: listed.facts.find((f) => f.fact_id === id),
    neighbours: edges.find((i) => i.id === id),
    recordedBy: recorded.items.find((i) => i.record === id),
    summable: w.m.summable({ factIds: [id, other], viewer: "member:ann" }),
    reconcile: w.m.reconcile({ a: id, b: other, viewer: "member:ann" }),
  };
};
/** The reads that answer a fact's own row. @type {ReadonlyArray<"readFact" | "moneyOf" | "neighbours" | "recordedBy">} */
const ROW_READS = ["readFact", "moneyOf", "neighbours", "recordedBy"];
/** The reads that answer over several facts. @type {ReadonlyArray<"summable" | "reconcile">} */
const SET_READS = ["summable", "reconcile"];

test("R31: a fact of an open ingest is answered partial by every read, with the key and a sentence", () => {
  const w = tabled();
  const plain = w.rec();
  w.m.markIngest("ING-1", true);
  const id = factIdOf(ingestFact(w, "ING-1", 1));
  const r = reads(w, id, plain);
  for (const k of ROW_READS) {
    const v = r[k];
    assert.ok(v, k);
    const mark = markOf(v);
    assert.equal(mark.partial, true, k);
    assert.equal(mark.ingest, "ING-1", k);
    assert.ok(typeof mark.partial_says === "string" && mark.partial_says.includes("ING-1"), k);
  }
  for (const k of SET_READS) { const mark = markOf(r[k]); assert.equal(mark.partial, true, k); assert.deepEqual(mark.ingests, ["ING-1"], k); }
  /* a fact with no key is never partial, and a read of it says nothing of an ingest */
  const p = reads(w, plain, plain === id ? plain : w.rec());
  assert.ok(p.readFact);
  assert.equal(p.readFact.partial, undefined);
  assert.ok(p.moneyOf);
  assert.equal(p.moneyOf.ingest, undefined);
});

test("R31: closing the ingest removes the marker; an ingest never closed (stopped) keeps it", () => {
  const w = tabled();
  w.m.markIngest("ING-1", true); w.m.markIngest("ING-2", true);
  const a = factIdOf(ingestFact(w, "ING-1", 1)), b = factIdOf(ingestFact(w, "ING-2", 2));
  assert.equal(w.m.markIngest("ING-1", false).ok, true);
  assert.equal(w.m.markIngest("ING-1", false).ok, true, "closing twice is idempotent");
  assert.equal(factOf(w.m, a, "member:ann").partial, undefined);
  assert.equal(factOf(w.m, b, "member:ann").partial, true, "ING-2 never closed: stopped");
  assert.equal(w.m.markIngest("ING-1", true).ok, true, "an ingest may be opened again");
  assert.equal(factOf(w.m, a, "member:ann").partial, true);
});

test("R31: a key never opened marks nothing, and a fact without a key (an old fact) never reads partial", () => {
  const w = tabled();
  const id = factIdOf(ingestFact(w, "ING-9", 1));
  assert.equal(factOf(w.m, id, "member:ann").partial, undefined);
  const old = w.rec();
  w.m.markIngest("ING-9", true);
  assert.equal(factOf(w.m, old, "member:ann").partial, undefined);
  assert.equal(factOf(w.m, id, "member:ann").partial, true);
});

test("R31: the marker rides the caller's transaction, with the facts", () => {
  const w = tabled();
  assert.throws(() => w.record.transact(() => { w.m.markIngest("ING-1", true); ingestFact(w, "ING-1", 1); throw new Error("slice fails"); }), /slice fails/);
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM money_ingests`)[0].n, 0);
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM money_facts`)[0].n, 0);
  w.record.transact(() => { w.m.markIngest("ING-1", true); ingestFact(w, "ING-1", 1); return { ok: true }; });
  w.record.transact(() => { ingestFact(w, "ING-1", 2); w.m.markIngest("ING-1", false); return { ok: true }; });
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM money_facts WHERE source_ingest='ING-1'`)[0].n, 2);
  const listed = w.m.moneyOf({ entity: w.city, viewer: "member:ann" });
  assert.ok("facts" in listed);
  assert.equal(listed.facts.some((f) => f.partial), false);
});

test("R31: refusals - an ingest key rides a table row source alone; markIngest takes a key and a boolean", () => {
  const w = tabled();
  assert.equal(codeOf(w.m.recordFact(w.fact({ source: { capture_sha: w.cap, extent: { kind: "pdf-page", page: 3 }, ingest: "ING-1" } }))), "UNKNOWN_FIELD");
  assert.equal(codeOf(ingestFact(w, "", 1)), "UNKNOWN_FIELD");
  assert.equal(codeOf(ingestFact(w, "x".repeat(201), 1)), "UNKNOWN_FIELD");
  assert.equal(codeOf(w.m.markIngest("", true)), "NO_INGEST");
  assert.equal(codeOf(w.m.markIngest("ING-1", "yes")), "NO_INGEST");
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM money_facts`)[0].n, 0);
});

test("R31: a fact with a key is otherwise the fact without one, field for field", () => {
  const a = tabled(), b = tabled();
  const ida = factIdOf(ingestFact(a, "ING-1", 1)), idb = factIdOf(ingestFact(b, null, 1));
  assert.ok(typeof ida === "string" && typeof idb === "string");
  const ra = a.one(`SELECT * FROM money_facts WHERE fact_id=?`, ida);
  const rb = b.one(`SELECT * FROM money_facts WHERE fact_id=?`, idb);
  assert.ok(ra && rb);
  /** @param {Record<string, unknown>} row */
  const strip = ({
 fact_id: _f, at: _a, source_ingest: _i, from_entity: _1, to_entity: _2, from_fund: _3, to_fund: _4, sight_bundle: _5, ...rest }) => rest;
  assert.deepEqual(strip(ra), strip(rb));
  assert.equal(ra.source_ingest, "ING-1");
  assert.equal(rb.source_ingest, null);
});
