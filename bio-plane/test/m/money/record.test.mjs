/* money's one append site at its interface: R1–R6, and what it keeps (R17, R19, R20, R21). */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, world, sha, MACHINE, ANN, BOB, OUTSIDER } from "./fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { MONEY_KINDS, PHASES, STAGES, BASES, PRECISIONS, STAGE_FAMILIES, kinds, phases, stages, bases, precisions, moneyOf }
  from "../../../src/money/index.mjs";
/** @import { Money } from "../../../src/money/index.mjs" */
/** @import { Row } from "../../../src/record-core/index.mjs" */
/** @import { Bound } from "./fixture.mjs" */
/** @import { MoneyKind } from "../../../src/money/vocab.mjs" */

/** The fact a viewer reads, the test failing where money answers none (R8).
 *  @param {Money} m @param {unknown} factId @param {unknown} viewer */
const factOf = (m, factId, viewer) => {
  const r = m.readFact({ factId, viewer });
  assert.ok(r.ok && r.fact);
  return r.fact;
};
/** The reason an answer names, where it names one. @param {object} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** The closed list a refusal names, where it names one. @param {object} r */
const listOf = (r) => ("list" in r ? r.list : undefined);
/** Whether a read found its fact, where it says. @param {object} r */
const foundOf = (r) => ("found" in r ? r.found : undefined);
/** @param {string} k @returns {k is MoneyKind} */
const isMoneyKind = (k) => MONEY_KINDS.includes(k);

/** @param {{ one(q: string, ...a: Bound[]): Row | null }} s @param {string} [t] */
const count = (s, t = "money_facts") => s.one(`SELECT count(*) AS n FROM ${t}`)?.n;

test("R1 a fact is written with every axis and read back exactly: a MNY- opaque id, the exact decimal and as_read kept", () => {
  const s = seeded();
  const r = s.m.recordFact(s.fact({ codes: [{ scheme: "ellery_funds", code: "100-01" }], concerns: [s.contract] }));
  assert.equal(r.ok, true);
  assert.match(r.fact_id, /^MNY-2026-[a-z0-9]{16}$/);
  const f = factOf(s.m, r.fact_id, ANN);
  assert.equal(f.amount, "1250000.00");
  assert.equal(f.as_read, "$1,250,000.00");
  assert.deepEqual([f.kind, f.phase, f.stage, f.basis, f.currency, f.sign, f.precision],
    ["expenditure", "actual", "paid", "modified accrual", "USD", "+", "exact"]);
  assert.deepEqual(f.period, { from: "2013-04-01", to: "2014-03-31", precision: "day", zone: "America/Halifax", fiscal: "FY2013-14", body: "*" });
  assert.deepEqual(f.codes, [{ scheme: "ellery_funds", code: "100-01" }]);
  assert.deepEqual(f.concerns, [s.contract]);
});

test("R1 a float-looking input is kept exact: '0.1' stays 0.1, and a JavaScript number is refused BAD_AMOUNT", () => {
  const s = seeded();
  const id = s.rec({ amount: "0.10", as_read: "$0.10" });
  assert.equal(factOf(s.m, id, ANN).amount, "0.10");
  assert.equal(s.one(`SELECT amount FROM money_facts WHERE fact_id=?`, id)?.amount, "0.10");
  for (const bad of [0.1, "1e5", "-12", "$12", "4.2 million", "12.3.4", "about 2"])
    assert.equal(reasonOf(s.m.recordFact(s.fact({ amount: bad }))), "BAD_AMOUNT", String(bad));
});

test("R1 the refusals come in their stated order, each naming its closed list, and nothing is written", () => {
  const s = seeded();
  /** @type {[object, string][]} */
  const cases = [
    [{ amount: undefined }, "NO_AMOUNT"],
    [{ amount: 5 }, "BAD_AMOUNT"],
    [{ as_read: " " }, "NO_AS_READ"],
    [{ currency: "" }, "NO_CURRENCY"],
    [{ sign: undefined }, "NO_SIGN"],
    [{ precision: "fuzzy" }, "UNKNOWN_PRECISION"],
    [{ precision: "range" }, "BAD_RANGE"],
    [{ amount: { low: "3", high: "2" }, precision: "range" }, "BAD_RANGE"],
    [{ kind: "spending" }, "UNKNOWN_MONEY_KIND"],
    [{ phase: "planned" }, "UNKNOWN_PHASE"],
    [{ basis: "vibes" }, "UNKNOWN_BASIS"],
    [{ stage: undefined }, "NO_STAGE"],
    [{ phase: "adopted" }, "STAGE_NOT_ACTUAL"],
    [{ stage: "collected" }, "UNKNOWN_STAGE"],
    [{ period: undefined }, "NO_PERIOD"],
    [{ period: { fiscal: "FY1999-00X", body: "Nobody" } }, "MONEY_BAD_PERIOD"],
    [{ period: { from: "2026-02-31", to: "2026-03-01" } }, "MONEY_BAD_PERIOD"],
    [{ period: { from: "2026-03-01", to: "2026-02-01" } }, "MONEY_BAD_PERIOD"],
    [{ codes: [{ scheme: "nowhere", code: "1" }] }, "UNKNOWN_CODE_SCHEME"],
    [{ kind: "balance", stage: "incurred", balance_class: "committed" }, "BALANCE_CLASS_NOT_IN_FAMILY"],
    [{ to: { entity: "ENT-2026-9999" } }, "NO_SUCH_ENTITY"],
    [{ concerns: ["EVT-2026-aaaaaaaaaaaaaaaa"] }, "NO_SUCH_EVENT"],
    [{ concerns: ["DUT-2026-0001"] }, "CONCERNS_DUTY"],
    [{ source: undefined }, "NO_SOURCE"],
  ];
  for (const [over, code] of cases) {
    const r = s.m.recordFact(s.fact(over));
    assert.equal(r.ok, false, code);
    assert.equal(r.reason, code, `${JSON.stringify(over)} answers ${r.reason}: ${"detail" in r ? r.detail : undefined}`);
  }
  assert.deepEqual(listOf(s.m.recordFact(s.fact({ kind: "x" }))), MONEY_KINDS);
  assert.deepEqual(listOf(s.m.recordFact(s.fact({ phase: "x" }))), PHASES);
  assert.deepEqual(listOf(s.m.recordFact(s.fact({ basis: "x" }))), BASES);
  assert.equal(count(s), 0);
  // the order: an absent amount is answered before every later fault
  assert.equal(reasonOf(s.m.recordFact(s.fact({ amount: undefined, kind: "x", source: undefined }))), "NO_AMOUNT");
  assert.equal(reasonOf(s.m.recordFact(s.fact({ kind: "x", period: undefined }))), "UNKNOWN_MONEY_KIND");
});

test("R1 the stage families: each kind takes only its family's stages, a stage only on an actual amount", () => {
  const s = seeded();
  for (const kind of MONEY_KINDS) for (const stage of STAGES) {
    const r = s.m.recordFact(s.fact({ kind, stage }));
    assert.ok(isMoneyKind(kind));
    assert.equal(r.ok, STAGE_FAMILIES[kind].includes(stage), `${kind}/${stage}: ${reasonOf(r)}`);
  }
  assert.equal(s.m.recordFact(s.fact({ phase: "proposed", stage: null })).ok, true);
});

test("R1 a range carries its low and high; an adjustment is a signed fact naming the fact it adjusts", () => {
  const s = seeded();
  const r = s.rec({ amount: { low: "1,900,000", high: "2,100,000" }, precision: "range", as_read: "$1.9 to $2.1 million" });
  assert.deepEqual(factOf(s.m, r, ANN).amount, { low: "1900000", high: "2100000" });
  const base = s.rec({ phase: "adopted", stage: null });
  const adj = s.rec({ phase: "adjusted", stage: null, sign: "-", amount: "50000", as_read: "(50,000)", adjusts: base });
  const f = factOf(s.m, adj, ANN);
  assert.deepEqual([f.sign, f.adjusts], ["-", base]);
  assert.deepEqual(factOf(s.m, base, ANN).adjustments, [adj]);
});

test("R1 a period is a date-time range with its zone (the profile's by default), or a fiscal key mapped through civil-time for the body", () => {
  const s = seeded();
  const a = s.rec({ period: { from: "2014-01-01", to: "2014-12-31" } });
  assert.equal(factOf(s.m, a, ANN).period.zone, "America/Halifax");
  const b = s.rec({ period: { fiscal: "HD2014", body: "Port Ellery Harbour District" } });
  const p = factOf(s.m, b, ANN).period;
  assert.deepEqual([p.from, p.to], ["2013-10-01", "2014-09-30"]);
  assert.equal(reasonOf(s.m.recordFact(s.fact({ period: { fiscal: "HD2014" } }))), "MONEY_BAD_PERIOD");
});

test("R1 balance_class is read against the family of the fund's held type (GASB 54 for a governmental fund)", () => {
  const s = seeded();
  /** @param {string} cls @param {string} [fund] */
  const bal = (cls, fund = s.general) => s.m.recordFact(s.fact({ kind: "balance", stage: "incurred", balance_class: cls, to: { fund }, from: null }));
  assert.equal(reasonOf(bal("committed")), "BALANCE_CLASS_NOT_IN_FAMILY");
  assert.equal(s.m.setFundType({ fund: s.general, type: "governmental", basis: "ACFR note 1", by: ANN }).ok, true);
  assert.equal(bal("committed").ok, true);
  assert.equal(reasonOf(bal("net_investment_in_capital_assets")), "BALANCE_CLASS_NOT_IN_FAMILY");
  s.m.setFundType({ fund: s.harbour, type: "proprietary", basis: "ACFR note 1", by: ANN });
  assert.equal(bal("unrestricted", s.harbour).ok, true);
  assert.equal(reasonOf(s.m.recordFact(s.fact({ balance_class: "committed" }))), "BALANCE_CLASS_NOT_IN_FAMILY");
  assert.equal(reasonOf(s.m.setFundType({ fund: s.city, type: "governmental", basis: "b", by: ANN })), "NOT_A_FUND");
});

test("R1 concerns: events, entities of kind contract, fund, program or proceeding, and lines; never another kind", () => {
  const s = seeded();
  const award = s.event("award", [s.contract]);
  const line = s.line();
  assert.equal(s.m.recordFact(s.fact({ concerns: [award, s.contract, s.general, line] })).ok, true);
  assert.equal(reasonOf(s.m.recordFact(s.fact({ concerns: [s.city] }))), "CONCERNS_KIND");
  assert.equal(reasonOf(s.m.recordFact(s.fact({ concerns: ["LIN-2026-nope000000000001"] }))), "NO_SUCH_LINE");
  assert.equal(reasonOf(s.m.recordFact(s.fact({ concerns: ["SRC-2026-0001"] }))), "CONCERNS_UNKNOWN");
  assert.equal(reasonOf(s.m.recordFact(s.fact({ from: { fund: s.city } }))), "NOT_A_FUND");
  const bare = seeded({ events: false });
  assert.equal(reasonOf(bare.m.recordFact(bare.fact({ concerns: ["EVT-2026-award00000000001"] }))), "NO_SUCH_EVENT");
});

test("R2 exactly one source, never a calculation, held and visible to the writer; adjusts names a held fact", () => {
  const s = seeded();
  /** @param {unknown} source */
  const r = (source) => reasonOf(s.m.recordFact(s.fact({ source })));
  assert.equal(r(undefined), "NO_SOURCE");
  assert.equal(r([{ capture_sha: s.cap }, { capture_sha: s.cap }]), "TWO_SOURCES");
  assert.equal(r({ capture_sha: s.cap, fact: "MNY-2026-aaaaaaaaaaaaaaaa" }), "TWO_SOURCES");
  assert.equal(r({ capture_sha: s.cap, table: "TBL-1", row: 1, binding: "BND-1" }), "TWO_SOURCES");
  assert.equal(r({ fact: "CALC-2026-0001" }), "SOURCE_IS_CALCULATION");
  assert.equal(r("CALC-2026-0001"), "SOURCE_IS_CALCULATION");
  assert.equal(r({ capture_sha: sha("never held") }), "SOURCE_NOT_HELD");
  assert.equal(r({ fact: "MNY-2026-aaaaaaaaaaaaaaaa" }), "SOURCE_NOT_HELD");
  assert.equal(r({ capture_sha: s.cap, extent: { kind: "bogus" } }), "SOURCE_EXTENT_UNREADABLE");
  s.project("PROJ-1", "bob");
  const hidden = s.held("INFO-H", sha("hidden"), { project: "PROJ-1" });
  assert.equal(reasonOf(s.m.recordFact(s.fact({ source: { capture_sha: hidden }, by: OUTSIDER }))), "SOURCE_NOT_HELD");
  assert.equal(s.m.recordFact(s.fact({ source: { capture_sha: hidden }, by: BOB })).ok, true);
  assert.equal(reasonOf(s.m.recordFact(s.fact({ adjusts: "MNY-2026-aaaaaaaaaaaaaaaa" }))), "ADJUSTS_NOT_HELD");
  const base = s.rec();
  const derived = s.rec({ source: { fact: base } });
  assert.deepEqual(factOf(s.m, derived, ANN).source, { fact: base });
  assert.deepEqual(factOf(s.m, base, ANN).cited_by, [derived]);
});

test("R3 the reading grade is the source's, never raised; a machine's reading carries its method; a typed transcription is a member's", () => {
  const s = seeded();
  const direct = s.rec();
  assert.equal(factOf(s.m, direct, ANN).grade.reading, "B");
  const upload = s.held("INFO-U", sha("uploaded"), { direct: false });
  const u = s.rec({ source: { capture_sha: upload } });
  const g = factOf(s.m, u, ANN).grade;
  assert.equal(g.reading, null);
  assert.ok(g.reading_basis !== null);
  assert.match(g.reading_basis, /unrecorded/);
  const onFact = s.rec({ source: { fact: direct }, method: "reader" });
  const f = factOf(s.m, onFact, ANN);
  assert.deepEqual([f.grade.reading, f.method], ["B", "reader"]);
  assert.equal(factOf(s.m, direct, ANN).method, "typed");
  assert.equal(reasonOf(s.m.recordFact(s.fact({ by: MACHINE, method: "typed" }))), "TYPED_NOT_MEMBER");
  assert.equal(reasonOf(s.m.recordFact(s.fact({ method: "guess" }))), "NO_METHOD");
  // the grade is the module's to assign: a caller's grade is a field outside the shape
  assert.equal(reasonOf(s.m.recordFact(s.fact({ grade: { reading: "A" } }))), "UNKNOWN_FIELD");
});

test("R3 each party's entity resolution grade is answered apart from the reading grade", () => {
  const s = seeded();
  s.resolution(s.cap, s.city, "C");
  s.resolution(s.cap, s.city, "A");
  const id = s.rec();
  assert.deepEqual(factOf(s.m, id, ANN).grade.parties, { from: "A", to: null });
});

test("R4 the machine writes only from a canonical table row read through a binding a member adopted, each party a registered entity; an identifier it states must be its entity's", () => {
  const s = seeded();
  s.bindings.set("BND-1", { adopted: ANN, table: "TBL-payments", roles: { from: "payer", to: "payee" }, capture_sha: s.cap });
  s.bindings.set("BND-2", { adopted: null, table: "TBL-payments", roles: {}, capture_sha: s.cap });
  const row = { table: "TBL-payments", row: 17, binding: "BND-1" };
  /** @param {object} over */
  const machine = (over) => s.m.recordFact(s.fact({ by: MACHINE, method: "table_binding", source: row,
    from: { entity: s.city, as_written: "City of Port Ellery" }, to: { entity: s.vendor, as_written: "Harbour Dredging Co" }, ...over }));
  const ok = machine({});
  assert.equal(ok.ok, true, "detail" in ok ? ok.detail : undefined);
  const f = factOf(s.m, ok.fact_id, ANN);
  assert.deepEqual(f.source, { table: "TBL-payments", row: "17", binding: "BND-1", capture_sha: s.cap });
  assert.equal(f.citation, word("money.citation", { source_row: "17", source_table: "TBL-payments", source_capture_sha: s.cap, source_binding: "BND-1" }));
  assert.equal(f.grade.reading, "B");
  assert.equal(s.one(`SELECT source_capture_sha FROM money_facts WHERE fact_id=?`, ok.fact_id)?.source_capture_sha, s.cap);
  assert.equal(reasonOf(machine({ source: { capture_sha: s.cap } })), "MACHINE_NEEDS_IDENTIFIERS");
  assert.equal(reasonOf(machine({ to: { as_written: "Harbour Dredging Co" } })), "MACHINE_NEEDS_IDENTIFIERS");
  assert.equal(reasonOf(machine({ to: null })), "MACHINE_NEEDS_IDENTIFIERS");
  const payee = s.entity("person", "Pat Payee");
  const idf = s.identify(payee, "ellery_person", "P002");
  assert.equal(machine({ to: { entity: payee, identifier: idf } }).ok, true);
  assert.equal(reasonOf(machine({ from: { entity: s.city, identifier: idf } })), "MACHINE_NEEDS_IDENTIFIERS");
  assert.equal(reasonOf(machine({ source: { ...row, binding: "BND-2" } })), "SOURCE_NOT_HELD", "a binding no member adopted");
  assert.equal(reasonOf(machine({ source: { ...row, binding: "BND-9" } })), "SOURCE_NOT_HELD");
  assert.equal(reasonOf(machine({ source: { ...row, table: "TBL-other" } })), "SOURCE_NOT_HELD");
  assert.equal(reasonOf(machine({ method: undefined })), "NO_METHOD");
  assert.equal(count(s), 2);
  const bare = seeded({ calculations: false });
  assert.equal(reasonOf(bare.m.recordFact(bare.fact({ source: row }))), "SOURCE_NOT_HELD");
});

test("R6 no field, flag or read marks a fact as the group's own: such a field is refused UNKNOWN_FIELD, and no read answers one", () => {
  const s = seeded();
  for (const field of ["ours", "own", "is_group", "group_money", "mine"]) {
    assert.equal(reasonOf(s.m.recordFact(s.fact({ [field]: true }))), "UNKNOWN_FIELD", field);
    assert.equal(reasonOf(s.m.recordFact(s.fact({ to: { entity: s.vendor, [field]: true } }))), "UNKNOWN_FIELD", field);
  }
  const id = s.rec();
  const f = factOf(s.m, id, ANN);
  assert.equal(JSON.stringify(f).match(/"(ours|own|is_group|mine|group_own)"/), null);
  const cols = s.rows(`PRAGMA table_info(money_facts)`).map((c) => c.name);
  assert.equal(cols.some((c) => /own|ours|group/.test(String(c))), false);
});

test("R17 kinds, phases, stages, bases and precisions answer the closed lists, frozen", () => {
  const { m } = world();
  /** @type {["kinds" | "phases" | "stages" | "bases" | "precisions", readonly string[]][]} */
  const named = [["kinds", MONEY_KINDS], ["phases", PHASES], ["stages", STAGES], ["bases", BASES], ["precisions", PRECISIONS]];
  for (const [fn, xs] of named) {
    assert.deepEqual(m[fn](), xs);
    assert.equal(Object.isFrozen(m[fn]()), true, fn);
  }
  /** @type {[() => readonly string[], readonly string[]][]} */
  const fns = [[kinds, MONEY_KINDS], [phases, PHASES], [stages, STAGES], [bases, BASES], [precisions, PRECISIONS]];
  for (const [fn, xs] of fns)
    assert.equal(fn(), xs, "the module-level functions answer the same frozen lists");
  assert.equal(MONEY_KINDS.length, 14);
  assert.deepEqual(STAGES, ["encumbered", "incurred", "paid", "assessed", "collected"]);
});

test("R19 the facts table is the stated read contract: signed amount, currency, kind, phase, stage, basis, period, the parties' entity and fund, withdrawal", () => {
  const s = seeded();
  const id = s.rec({ sign: "-", amount: "996", as_read: "(996)" });
  const row = s.one(`SELECT fact_id, amount, currency, sign, kind, phase, stage, basis, period_from, period_to, from_entity, from_fund,
                     to_entity, to_fund, source_capture_sha FROM money_facts WHERE fact_id=?`, id);
  assert.deepEqual(row, { fact_id: id, amount: "-996", currency: "USD", sign: "-", kind: "expenditure", phase: "actual", stage: "paid",
    basis: "modified accrual", period_from: "2013-04-01", period_to: "2014-03-31", from_entity: s.city, from_fund: s.general,
    to_entity: s.vendor, to_fund: null, source_capture_sha: s.cap });
  const onFact = s.rec({ source: { fact: id }, concerns: [s.contract, s.general] });
  assert.equal(s.one(`SELECT source_capture_sha FROM money_facts WHERE fact_id=?`, onFact)?.source_capture_sha, null);
  assert.deepEqual(s.rows(`SELECT fact_id, concerns FROM money_concerns WHERE fact_id=? ORDER BY concerns`, onFact),
    [s.contract, s.general].sort().map((c) => ({ fact_id: onFact, concerns: c })));
  assert.equal(s.one(`SELECT count(*) AS n FROM money_withdrawals WHERE fact_id=?`, id)?.n, 0);
  s.m.withdrawFact({ factId: id, reason: "misread", by: ANN });
  assert.equal(s.one(`SELECT count(*) AS n FROM money_withdrawals WHERE fact_id=?`, id)?.n, 1);
});

test("R20 one home per fact at the store's gate: one source never a calculation, no HYP- id, no duty, no total", () => {
  const s = seeded();
  assert.equal(reasonOf(s.m.recordFact(s.fact({ concerns: ["HYP-2026-0001"] }))), "HYPOTHESIS_ID");
  assert.equal(count(s), 0);
  const row = { fact_id: "MNY-2026-aaaaaaaaaaaaaaaa", source_capture_sha: s.cap, source_extent: '{"kind":"document"}', source_table: null, source_fact: null };
  assert.equal(s.record.storeGate("money", "money_facts", { ...row, source_fact: "MNY-2026-bbbbbbbbbbbbbbbb" }, "insert")?.reason, "ONE_SOURCE");
  assert.equal(s.record.storeGate("money", "money_facts", { ...row, source_table: "TBL-1" }, "insert")?.reason, "ONE_SOURCE");
  assert.equal(s.record.storeGate("money", "money_facts", { ...row, source_extent: null }, "insert")?.reason, "ONE_SOURCE");
  assert.equal(s.record.storeGate("money", "money_facts", { ...row, source_capture_sha: null }, "insert")?.reason, "ONE_SOURCE");
  assert.equal(s.record.storeGate("money", "money_facts", { ...row, source_capture_sha: null, source_extent: null, source_fact: "CALC-2026-0001" }, "insert")?.reason, "SOURCE_IS_CALCULATION");
  assert.equal(s.record.storeGate("money", "money_facts", { ...row, adjusts: "HYP-2026-0002" }, "insert")?.reason, "HYPOTHESIS_ID");
  assert.equal(s.record.storeGate("money", "money_facts", { ...row, total: "5" }, "insert")?.reason, "TOTAL_NOT_STORED");
  assert.equal(s.record.storeGate("money", "money_concerns", { fact_id: row.fact_id, concerns: "DUT-2026-0001" }, "insert")?.reason, "CONCERNS_DUTY");
  assert.equal(s.record.storeGate("money", "money_facts", row, "insert"), null);
  const cols = s.rows(`SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'money%'`).map((r) => r.name);
  for (const t of cols) assert.equal(s.rows(`PRAGMA table_info(${t})`).some((c) => /total|^sum/.test(String(c.name))), false, String(t));
});

test("R21 sight: a fact follows its source capture's visibility, a fact on a fact its source's; the tables are declared with their classes", () => {
  const s = seeded();
  s.project("PROJ-1", "bob");
  const hidden = s.held("INFO-H", sha("hidden"), { project: "PROJ-1" });
  const a = s.rec({ source: { capture_sha: hidden }, by: BOB });
  const b = s.rec({ source: { fact: a }, by: BOB });
  for (const id of [a, b]) {
    assert.equal(foundOf(s.m.readFact({ factId: id, viewer: BOB })), true);
    assert.equal(foundOf(s.m.readFact({ factId: id, viewer: OUTSIDER })), false);
    assert.equal(foundOf(s.m.readFact({ factId: id })), false, "an absent viewer sees nothing");
  }
  const decl = s.record.declaredTables().filter((d) => d.module === "money");
  assert.deepEqual(decl.map((d) => d.name).sort(), ["money_codes", "money_concerns", "money_facts", "money_fund_types",
    "money_ingests", "money_set_acts", "money_set_proposals", "money_sets", "money_withdrawals"]);
  /** @type {("purge" | "expunge" | "export" | "derive" | "version_chain")[]} */
  const marks = ["purge", "expunge", "export", "derive", "version_chain"];
  for (const d of decl) {
    assert.equal(d.sight, ["money_sets", "money_set_acts", "money_set_proposals", "money_ingests", "money_fund_types"].includes(d.name) ? "group" : "source", d.name);
    for (const c of marks) assert.notEqual(d[c], undefined, `${d.name}.${c}`);
  }
  const purged = s.record.purge({ bundleId: "INFO-H" });
  assert.equal(purged.scope, "INFO-H");
  assert.equal(s.one(`SELECT count(*) AS n FROM money_facts WHERE fact_id IN (?, ?)`, a, b)?.n, 0);
});

test("R3 money reached over a bare storage (K61) reads its source capture's grade as over the state that holds it", () => {
  const s = seeded();
  /* The same store, reached by its storage alone: provenance, which money reaches by default, answers the capture's grade. */
  const bare = moneyOf(s.st, { record: s.record, membership: s.membership, entities: s.e, events: null, lines: null });
  const r = bare.recordFact(s.fact());
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(r.grade.reading, "B");
  // control: the state that holds the storage answers the same grade
  assert.equal(factOf(s.m, s.rec(), ANN).grade.reading, "B");
});
