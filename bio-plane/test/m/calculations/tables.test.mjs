/* calculations: declared tables (R1–R3). */
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { seeded, V, MACHINE, sha } from "./fixture.mjs";
import { canonicalCsv, parseCsv, ROLES, MONEY_ROLES, KEY_ROLES, ROSTER_ROLES, TABLE_MAX_BYTES, TABLE_MAX_CELLS }
  from "../../../src/calculations/index.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
/** @import { Given, GivenRecord, ReadTableAnswer } from "../../../src/calculations/index.mjs" */
/** @import { PlainRow } from "./fixture.mjs" */
/** An act's answer as the heap fixture reports it. @typedef {{ ok: boolean, reason?: string, growth_mb: number, output: unknown }} HeapAct */
/** An act answering a figure. @typedef {HeapAct & { output: { value: string } }} HeapFigureAct */
/** An act answering a table: its row count and its first row. @typedef {HeapAct & { output: { rows: number, first: { readonly [column: string]: unknown } } }} HeapTableAct */
/** What the module's own heap fixture writes as its last line: the table declared, the heap it held, and each act's measure.
 *  @typedef {{ declared: unknown, held_mb: number, acts: { sum: HeapAct, evaluate: HeapAct, "select and count": HeapFigureAct,
 *    "group by dept": HeapTableAct, sort: HeapTableAct, [act: string]: HeapAct } }} HeapReport */
/** What `readTable` answers of a table found. @param {ReadTableAnswer} r */
const foundTable = (r) => { if (!r.ok || !r.found) assert.fail("the table is read"); return r; };
/** A value there, not null. @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => { assert.ok(v != null); return v; };
/** A list's member at `i`, there. @template T @param {readonly T[]} list @param {number} i @returns {T} */
const nth = (list, i) => { const v = list.at(i); assert.ok(v !== undefined); return v; };

/** An answer's refusal code, or "ok". @param {{ readonly ok?: unknown, readonly reason?: unknown } | null | undefined} r @returns {unknown} */
const code = (r) => (r && r.ok === false ? r.reason : "ok");
const F = [{ name: "vendor", type: "string" }, { name: "amount", type: "number", currency: "USD" }, { name: "paid", type: "date" }];
const HEADER = F.map((f) => f.name);
const CSV = "vendor,amount,paid\r\nAcme,\"1,200.50\",2025-08-01\nBeta,n/a,2025-09-31\n\"Gamma, Inc.\",300,2025-10-02\n";

test("R1 declareTable's refusals in order, each with a negative control: NO_SOURCE, the extent's refusal (NO_SUCH_CONTENT, a hidden source answered alike), NO_HEADER, BAD_SCHEMA naming the field, TABLE_TOO_LARGE naming the bound; a refusal writes nothing", async () => {
  const w = seeded();
  const source = w.csv(CSV);
  const good = { source, schema: { fields: F }, header: HEADER, by: V("bob") };
  const before = w.snapshot();
  assert.equal(code(await w.c.declareTable({ ...good, source: null })), "NO_SOURCE");
  assert.equal(code(await w.c.declareTable({ ...good, source: " " })), "NO_SOURCE");
  assert.equal(code(await w.c.declareTable({ ...good, source: "f".repeat(64) })), "NO_SUCH_CONTENT", "a content id the record does not hold");
  const P = w.project("Private", "alice");
  const hidden = w.csv(`${CSV}\r\n`, { project: P });
  const h = await w.c.declareTable({ ...good, source: hidden, by: V("carol") });
  const absent = await w.c.declareTable({ ...good, source: "e".repeat(64), by: V("carol") });
  assert.equal(code(h), "NO_SUCH_CONTENT", "a source the declarer may not see answers as an absent one");
  assert.deepEqual({ ...h, content_id: null }, { ...absent, content_id: null });
  for (const header of [undefined, null, [], ["a", "a"], ["a", ""], [1, 2]])
    assert.equal(code(await w.c.declareTable({ ...good, header })), "NO_HEADER", JSON.stringify(header));
  /** @type {[GivenRecord, string | null][]} each schema, and the field its refusal names */
  const badSchemas = [
    [{ fields: [] }, null], [{ fields: F.slice(0, 2) }, null],
    [{ fields: [F[0], { name: "amount", type: "money" }, F[2]] }, "amount"],
    [{ fields: [F[0], { name: "amt", type: "number" }, F[2]] }, "amt"],
    [{ fields: [F[0], { name: "amount", type: "number", currency: "dollars" }, F[2]] }, "amount"],
    [{ fields: F, primaryKey: "vendor" }, "primaryKey"],
  ];
  for (const [schema, field] of badSchemas) {
    const r = await w.c.declareTable({ ...good, schema });
    assert.equal(code(r), "BAD_SCHEMA", JSON.stringify(schema));
    if (r.ok) assert.fail("refused");
    assert.equal(r.field, field, "the refusal names the field");
  }
  const ragged = w.csv("vendor,amount,paid\nAcme,1,2025-01-01,extra\n");
  assert.equal(code(await w.c.declareTable({ ...good, source: ragged })), "BAD_SCHEMA", "a row wider than the header");
  assert.deepEqual(w.snapshot(), { ...before, ...pick(w.snapshot(), before) }, "no calculations table gained a row");
  assert.equal(w.count("calc_tables"), 0);
  /* the bounds: cells, then bytes */
  const wide = Array.from({ length: 1000 }, (/** @type {unknown} */ _, /** @type {number} */ i) => `c${i}`);
  const many = w.csv(`${wide.join(",")}\n${Array.from({ length: 1001 }, () => wide.map(() => "1").join(",")).join("\n")}\n`);
  const tooMany = await w.c.declareTable({ source: many, schema: { fields: wide.map((name) => ({ name, type: "integer" })) }, header: wide, by: V("bob") });
  assert.equal(code(tooMany), "TABLE_TOO_LARGE");
  if (tooMany.ok) assert.fail("refused");
  assert.equal(tooMany.bound, "cells");
  assert.equal(tooMany.max, TABLE_MAX_CELLS);
  const big = w.csv(`a\n${"x".repeat(1024 * 1024)}\n`.repeat(1) + `${"y".repeat(1024 * 1024)}\n`.repeat(20));
  const tooBig = await w.c.declareTable({ source: big, schema: { fields: [{ name: "a", type: "string" }] }, header: ["a"], by: V("bob") });
  assert.equal(code(tooBig), "TABLE_TOO_LARGE");
  if (tooBig.ok) assert.fail("refused");
  assert.equal(tooBig.bound, "bytes");
  assert.equal(tooBig.max, TABLE_MAX_BYTES);
  assert.equal(w.count("calc_tables"), 0, "nothing written by any refusal");
  /* negative controls: under the cell bound, and the good declaration */
  const under = w.csv(`${wide.join(",")}\n${Array.from({ length: 1000 }, () => wide.map(() => "2").join(",")).join("\n")}\n`);
  assert.equal(TABLE_MAX_CELLS, 1000000, "N571: back to 1,000,000 over calc-grammar's streamed table (K1576's 500,000 lifted)");
  assert.equal((await w.c.declareTable({ source: under, schema: { fields: wide.map((name) => ({ name, type: "integer" })) }, header: wide, by: V("bob") })).ok, true, "1,000,000 cells, the bound itself, is admitted");
  assert.equal((await w.c.declareTable(good)).ok, true);
});

test("R1 a table of 1,000,000 cells, the bound, is declared and evaluated as calc-grammar's streamed table within a Worker's heap: every act runs in a heap capped at 128 MB, and each calculation grows the heap over the held table by a few MB", (t) => {
  const run = execFileSync(process.execPath, ["--expose-gc", "--max-old-space-size=128", fileURLToPath(new URL("./fixtures/heap.mjs", import.meta.url))],
    { encoding: "utf8", maxBuffer: 1 << 20, env: { ...process.env, CALC_HEAP_CHILD: "1" } });
  const out = /** @type {HeapReport} the module's own heap fixture's last line */ (JSON.parse(String(run.trim().split("\n").at(-1))));
  assert.deepEqual(out.declared, { rows: 100000, cells: 1000000 }, "the bound's own size, declared");
  t.diagnostic(`held after declaring: ${out.held_mb.toFixed(1)} MB`);
  for (const [name, a] of Object.entries(out.acts)) {
    t.diagnostic(`${name}: heap over the held table ${a.growth_mb.toFixed(1)} MB`);
    assert.equal(a.ok, true, `${name}: ${a.reason}`);
    assert.ok(a.growth_mb < 35, `${name}: ${a.growth_mb.toFixed(1)} MB, under the 35 MB K1576 measured for 500,000 cells as row objects`);
  }
  /* every row read: the answers over all 100,000 rows */
  assert.deepEqual(out.acts.sum.output, { value: "49950000", sign: "+", precision: "exact" });
  assert.deepEqual(out.acts.evaluate.output, out.acts.sum.output, "evaluate answers what create stores");
  assert.equal(out.acts["select and count"].output.value, "5000");
  assert.equal(out.acts["group by dept"].output.rows, 20);
  assert.deepEqual(out.acts["group by dept"].output.first.sum, { value: "2450000", sign: "+", precision: "exact" });
  assert.equal(out.acts.sort.output.first.amount, "999", "a table result over the streamed input, stored as row objects");
});

/** @param {{ [table: string]: PlainRow[] }} now @param {{ [table: string]: PlainRow[] }} before */
function pick(now, before) {
  /** @type {{ [table: string]: PlainRow[] | undefined }} */
  const out = {};
  for (const k of Object.keys(now)) if (!k.startsWith("calc_") && k !== "calculations") out[k] = now[k];
  for (const k of Object.keys(before)) if (k.startsWith("calc_") || k === "calculations") out[k] = before[k];
  return out;
}

test("R1 a table is held as canonical RFC 4180 UTF-8 CSV plus its schema, keyed by the canonical bytes' sha256, its bytes in the evidence store; a value that does not parse as its column's type is held undetermined, never coerced", async () => {
  const w = seeded();
  const r = await w.c.declareTable({ source: w.csv(CSV), schema: { fields: F }, header: HEADER, by: V("bob") });
  assert.equal(r.ok, true);
  const rows = present(parseCsv(CSV).rows).slice(1);
  const canonical = canonicalCsv(HEADER, rows);
  assert.equal(canonical, "vendor,amount,paid\r\nAcme,\"1,200.50\",2025-08-01\r\nBeta,n/a,2025-09-31\r\n\"Gamma, Inc.\",300,2025-10-02\r\n");
  assert.equal(r.sha, sha(canonical), "keyed by the sha256 of the canonical bytes");
  assert.ok(w.ev);
  assert.equal(new TextDecoder().decode(w.ev.m.get(r.sha)), canonical, "the bytes are in the evidence store, as written");
  assert.deepEqual(r.schema, { fields: F });
  assert.equal(r.rows, 3);
  assert.equal(r.undetermined.count, 2);
  assert.deepEqual(r.undetermined.cells.map((c) => [c.row, c.column]), [[1, "amount"], [1, "paid"]]);
  const read = foundTable(await w.c.readTable({ sha: r.sha, viewer: V("carol") }));
  assert.equal(read.found, true);
  assert.deepEqual(read.page.rows, [["Acme", "1,200.50", "2025-08-01"], ["Beta", "n/a", "2025-09-31"], ["Gamma, Inc.", "300", "2025-10-02"]], "held as written: n/a is not zero and the impossible date is not moved");
  assert.deepEqual(read.table.fields, F, "the shape workbooks reads (K1563 (6))");
  assert.deepEqual(present(read.table.rows)[0], { vendor: "Acme", amount: "1,200.50", paid: "2025-08-01" });
  assert.equal(read.table.grade_facts.capture_grade, "B");
  assert.equal(read.table.grade_facts.grade, "B");
  const absentTable = await w.c.readTable({ sha: "0".repeat(64), viewer: V("carol") });
  assert.equal(absentTable.found, false);
  /* the same table from a source with a different line ending and no header row is the same table */
  const again = await w.c.declareTable({ source: w.csv("Acme,\"1,200.50\",2025-08-01\r\nBeta,n/a,2025-09-31\r\n\"Gamma, Inc.\",300,2025-10-02"), schema: { fields: F }, header: HEADER, by: V("bob") });
  assert.equal(again.sha, r.sha);
  assert.equal(again.already, true);
  assert.equal(w.count("calc_tables"), 1);
  /* a workbook range is a source too: its typed cells, in row then column order */
  /** @type {[string, string][]} each cell's address and value */
  const laid = [["A1", "vendor"], ["B1", "amount"], ["C1", "paid"], ["A2", "Acme"], ["B2", "1,200.50"], ["C2", "2025-08-01"]];
  const cells = laid
    .map(([cell, value]) => ({ source: { cell }, value, type: "s" }));
  const range = await w.c.declareTable({ source: w.sheet(cells, "A1:C2"), schema: { fields: F }, header: HEADER, by: V("bob") });
  assert.equal(range.ok, true);
  assert.equal(range.rows, 1);
  assert.equal(new TextDecoder().decode(w.ev.m.get(range.sha)), "vendor,amount,paid\r\nAcme,\"1,200.50\",2025-08-01\r\n");
  /* no evidence store bound: refused, nothing written */
  const bare = seeded({ evidence: false });
  const src = bare.csv(CSV);
  assert.equal(code(await bare.c.declareTable({ source: src, schema: { fields: F }, header: HEADER, by: V("bob") })), "SOURCE_NOT_READ");
});

test("R1 with no evidence store bound a table's bytes cannot be held: refused NO_EVIDENCE_STORE, nothing written, its why naming the group's Civicsmith as your group's Civicsmith, never this instance, and says the store is not set up (DEC-149; CONTENT #14 J2)", async () => {
  const w = seeded({ evidence: false });
  /** @type {[string, string][]} each cell's address and value */
  const laid = [["A1", "vendor"], ["B1", "amount"], ["C1", "paid"], ["A2", "Acme"], ["B2", "12"], ["C2", "2025-08-01"]];
  const cells = laid.map(([cell, value]) => ({ source: { cell }, value, type: "s" }));
  const r = await w.c.declareTable({ source: w.sheet(cells, "A1:C2"), schema: { fields: F }, header: HEADER, by: V("bob") });
  assert.equal(code(r), "NO_EVIDENCE_STORE");
  if (r.ok) assert.fail("refused");
  assert.equal(r.detail, localize("calculations.index.your_teams_civicsmith_has_no", "your team's Civicsmith has no evidence store set up, so a table's bytes cannot be held. Nothing was written."));
  assert.doesNotMatch(r.detail, /\b(this|the) instance\b|\bcopy\b|\bplane\b|\bserver\b|\bbound\b/);
  assert.equal(w.count("calc_tables"), 0);
});

test("R2 a column may carry a role from the closed lists (money roles, person and entity keys naming how they resolve, roster roles); a declaration is the member's and a machine may not declare one (K1468)", async () => {
  const w = seeded();
  assert.deepEqual(MONEY_ROLES, ["amount", "payer", "payee", "fund", "account", "period", "kind", "phase", "stage", "basis", "currency"]);
  assert.deepEqual(KEY_ROLES, ["person_key", "entity_key"]);
  assert.deepEqual(ROSTER_ROLES, ["roster_person", "roster_organisation", "roster_post", "roster_period"]);
  for (const r of [...MONEY_ROLES, ...KEY_ROLES, ...ROSTER_ROLES]) assert.ok(ROLES.includes(r));
  const fields = [{ name: "who", type: "string" }, { name: "amount", type: "number" }];
  const source = w.csv("who,amount\nS-00012,10\n");
  /** @param {Given} roles @param {string} [by] */
  const declare = (roles, by = V("bob")) => w.c.declareTable({ source, schema: { fields }, header: ["who", "amount"], roles, by });
  assert.equal(code(await declare({ who: { role: "payee", scheme: "vendor" } }, MACHINE)), "MEMBER_ACT_ONLY", "a machine may not declare a table");
  assert.equal(code(await declare({ who: { role: "payee", scheme: "vendor" } }, "")), "MEMBER_ACT_ONLY");
  const bad = [
    { who: { role: "importance" } },                              // not in the closed lists
    { who: { role: "payee" } },                                   // names no way it resolves
    { who: { role: "payee", scheme: "vendor", space: "vendor" } }, // names two
    { amount: { role: "amount", scheme: "x" } },                  // a value role names no resolver
    { nobody: { role: "amount" } },                               // not a column
    { who: { role: "person_key", crosswalk: { table: "x", from: "a", to: "b" } } }, // a crosswalk is a declared table's sha
    { who: { role: "crosswalk_from" } },                          // one end of a crosswalk
  ];
  for (const roles of bad) assert.equal(code(await declare(roles)), "BAD_SCHEMA", JSON.stringify(roles));
  assert.equal(w.count("calc_tables"), 0);
  const ok = await declare({ who: { role: "payee", scheme: "vendor" }, amount: { role: "amount" } });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.roles, { who: { role: "payee", scheme: "vendor" }, amount: { role: "amount" } });
  /* a crosswalk names a table declared with both crosswalk ends */
  const cw = await w.c.declareTable({ source: w.csv("vendor_no,entity\nS-00012,ENT-2026-0007\n"), schema: { fields: [{ name: "vendor_no", type: "string" }, { name: "entity", type: "string" }] },
    header: ["vendor_no", "entity"], roles: { vendor_no: { role: "crosswalk_from" }, entity: { role: "crosswalk_to" } }, by: V("bob") });
  assert.equal(cw.ok, true);
  const via = await w.c.declareTable({ source: w.csv("who,amount\nS-00012,11\n"), schema: { fields }, header: ["who", "amount"],
    roles: { who: { role: "person_key", crosswalk: { table: cw.sha, from: "vendor_no", to: "entity" } } }, by: V("bob") });
  assert.equal(via.ok, true);
  const notCw = await w.c.declareTable({ source: w.csv("who,amount\nS-00012,12\n"), schema: { fields }, header: ["who", "amount"],
    roles: { who: { role: "person_key", crosswalk: { table: ok.sha, from: "who", to: "amount" } } }, by: V("bob") });
  assert.equal(code(notCw), "BAD_SCHEMA", "a table not declared as a crosswalk is not one");
});

test("R3 a table may carry a vintage under a key the member names; tablesAt answers the vintage valid at the date through civil-time.validAt, or undetermined with the reason, never the latest by default", async () => {
  const w = seeded();
  const fields = [{ name: "x", type: "integer" }];
  /** @param {number} n @param {{ from: string | null, to: string | null }} valid @param {{ supersedes?: string }} [extra] */
  const vint = (n, valid, extra = {}) => w.table(`x\n${n}\n`, fields, { vintage: { key: "rates", valid, basis: "the schedule's own dates", ...extra } });
  const a = await vint(1, { from: "2023-01-01", to: "2023-12-31" });
  const b = await vint(2, { from: "2024-01-01", to: "2024-12-31" });
  /** @param {string} date @param {string} [viewer] */
  const at = (date, viewer = V("carol")) => w.c.tablesAt({ key: "rates", at: date, viewer });
  assert.equal((await at("2023-06-01")).table, a.sha, "the vintage valid at the date, though a later one is held");
  assert.equal((await at("2023-06-01")).state, "determined");
  assert.equal((await at("2024-02-29")).table, b.sha);
  const none = await at("2025-03-01");
  if (none.ok === false) assert.fail("answered, not refused");
  assert.equal(none.state, "undetermined");
  assert.equal(none.table, null, "never the latest by default");
  assert.match(none.why, /no vintage/);
  const c = await vint(3, { from: "2024-06-01", to: null });
  const two = await at("2024-07-01");
  if (two.ok === false) assert.fail("answered, not refused");
  assert.equal(two.state, "undetermined");
  assert.match(two.why, /undetermined|valid on/);
  const open = await at("2026-01-01");
  if (open.ok === false) assert.fail("answered, not refused");
  assert.equal(open.state, "undetermined", "a null bound is not stated, never always");
  assert.match(open.why, /no end is stated/);
  assert.equal(present(present(open.vintages).find((v) => v.sha === c.sha)).at, "undetermined");
  const d = await vint(4, { from: "2022-01-01", to: "2022-12-31" });
  const e = await vint(5, { from: "2022-06-01", to: "2022-12-31" });
  const both = await at("2022-07-01");
  if (both.ok === false) assert.fail("answered, not refused");
  assert.equal(both.state, "undetermined");
  assert.match(both.why, /2 vintages are each valid/);
  assert.ok([d.sha, e.sha].every((s) => present(both.vintages).some((v) => v.sha === s)));
  assert.equal(code(w.c.tablesAt({ key: "", at: "2023-01-01", viewer: V("bob") })), "NO_KEY");
  assert.equal(code(w.c.tablesAt({ key: "rates", at: "2023-02-30", viewer: V("bob") })), "NO_DATE");
  assert.equal(code(await w.c.declareTable({ source: w.csv("x\n9\n"), schema: { fields }, header: ["x"], vintage: { key: "rates", valid: { from: "2023-13-01" } }, by: V("bob") })), "BAD_SCHEMA");
  assert.equal(code(await w.c.declareTable({ source: w.csv("x\n9\n"), schema: { fields }, header: ["x"], vintage: { key: "rates", valid: { from: null, to: null }, supersedes: "0".repeat(64) }, by: V("bob") })), "BAD_SCHEMA", "it supersedes a held table");
});

test("R1 (K5148) a declaration of held bytes with other roles or schema replaces them and answers replaced: [field], never a bare already; the key stays the bytes; the next ingest sees the corrected roles and writes only the rows not yet held (R14)", async () => {
  const w = seeded();
  w.person("Pat Quill", "P001");
  const acme = w.entity("Acme Paving", "institution");
  const FIELDS = [{ name: "payer", type: "string" }, { name: "payee", type: "string" }, { name: "amount", type: "number" }];
  const cwFields = [{ name: "vendor_no", type: "string" }, { name: "entity", type: "string" }];
  const cwRoles = { vendor_no: { role: "crosswalk_from" }, entity: { role: "crosswalk_to" } };
  /* the first crosswalk names S-1 only; the corrected one also names S-2 */
  const cw1 = await w.table(`vendor_no,entity\nS-1,${acme}\n`, cwFields, { roles: cwRoles });
  const cw2 = await w.table(`vendor_no,entity\nS-1,${acme}\nS-2,${acme}\n`, cwFields, { roles: cwRoles });
  /** @param {{ sha: string }} cw */
  const roles = (cw) => ({ payer: { role: "payer", scheme: "ellery_person" }, payee: { role: "payee", crosswalk: { table: cw.sha, from: "vendor_no", to: "entity" } }, amount: { role: "amount" } });
  const text = "payer,payee,amount\nP001,S-1,5\nP001,S-2,6\n";
  const a = await w.table(text, FIELDS, { roles: roles(cw1) });
  const bind = { amount: "amount", payer: "payer", payee: "payee", kind: { value: "payment" }, phase: { value: "actual" },
    stage: { value: "paid" }, basis: { value: "cash" }, currency: { value: "USD" }, period: { value: "2025-07-01/2026-06-30" } };
  const b = w.c.adoptBinding({ table: a.sha, roles: bind, by: V("bob") });
  if (!b.ok) assert.fail(b.detail);
  const one = await w.c.ingestMoney({ binding: b.binding, rows: "all", reason: "the whole ledger", by: V("bob") });
  w.clock.now = new Date(Date.parse(w.clock.now) + 60000).toISOString();   /* an act's key names its instant */
  if (!one.ok || !("written" in one)) assert.fail("the rows are ingested");
  assert.deepEqual(one.written.map((x) => x.row), [0]);
  assert.deepEqual(one.not_written.map((x) => [x.row, x.reason]), [[1, "PAYEE_NOT_IDENTIFIED"]]);
  /* a re-declaration with the same roles and schema is the held table, as before */
  const same = await w.c.declareTable({ source: w.csv(text), schema: { fields: FIELDS }, header: ["payer", "payee", "amount"], roles: roles(cw1), by: V("bob") });
  assert.equal(same.already, true);
  assert.equal(same.replaced, undefined);
  /* the same file with the corrected crosswalk: held as B, named in replaced, the key the bytes' */
  const b2 = await w.c.declareTable({ source: w.csv(text), schema: { fields: FIELDS }, header: ["payer", "payee", "amount"], roles: roles(cw2), by: V("bob") });
  assert.equal(b2.ok, true);
  assert.equal(b2.sha, a.sha, "the key stays the bytes");
  assert.deepEqual(b2.replaced, ["roles"]);
  assert.notEqual(b2.already, true, "never a bare already");
  assert.deepEqual(b2.roles, roles(cw2));
  assert.equal(w.count("calc_tables"), 3);
  assert.deepEqual(foundTable(await w.c.readTable({ sha: a.sha, viewer: V("bob") })).roles, roles(cw2), "the corrected roles are the held ones");
  /* a different schema (a typed column read as text) is named too, with its cells recounted */
  const s2 = await w.c.declareTable({ source: w.csv(text), schema: { fields: [FIELDS[0], FIELDS[1], { name: "amount", type: "string" }] }, header: ["payer", "payee", "amount"], roles: roles(cw2), by: V("bob") });
  assert.deepEqual(s2.replaced, ["schema"]);
  if (s2.ok === false) assert.fail("answered, not refused");
  assert.equal(nth(present(s2.schema).fields, 2).type, "string");
  const back = await w.c.declareTable({ source: w.csv(text), schema: { fields: FIELDS }, header: ["payer", "payee", "amount"], roles: roles(cw1), by: V("bob") });
  assert.deepEqual(back.replaced, ["roles", "schema"]);
  const fixed = await w.c.declareTable({ source: w.csv(text), schema: { fields: FIELDS }, header: ["payer", "payee", "amount"], roles: roles(cw2), by: V("bob") });
  assert.deepEqual(fixed.replaced, ["roles"]);
  /* the walker's second ingest: the payee the new crosswalk names is seen, and only the row not yet held is written */
  const two = await w.c.ingestMoney({ binding: b.binding, rows: "all", reason: "the whole ledger", by: V("bob") });
  if (!two.ok || !("written" in two)) assert.fail("the rows are ingested");
  assert.deepEqual(two.written.map((x) => x.row), [1]);
  assert.deepEqual(two.not_written.map((x) => [x.row, x.reason]), [[0, "ROW_ALREADY_WRITTEN"]]);
  assert.equal(nth(w.rows(`SELECT COUNT(*) AS n FROM money_facts`), 0).n, 2, "facts already written stay; none twice");
});
