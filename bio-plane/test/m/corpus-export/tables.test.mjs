/* corpus-export — every declared table, by class, paged (R7, R8, R9), and the import's page checks (R3), over the T33
   owners' world (`rich.mjs`). Driven at the module's interface. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { rich, ANN, BOSS } from "./rich.mjs";
import { must, tableIn, rowsTable, ruleTable, named, fields } from "./expect.mjs";
import { verifyCorpusExport, PAGE_ROWS, PAGE_BYTES, canonical } from "../../../src/corpus-export/index.mjs";
/** @import { CorpusExport } from '../../../src/corpus-export/index.mjs' */
/** @import { RowsTable } from '../../../src/corpus-export/tables.mjs' */
/** @import { RecordCore, TableEntry } from '../../../src/record-core/index.mjs' */

/** A row as the store holds it, read column by column. @typedef {{readonly [column: string]: unknown}} HeldRow */
/** The world's read of its store, as the helpers use it. @typedef {{readonly rows: (q: string, ...a: unknown[]) => ReadonlyArray<HeldRow>}} Reads */

/** @param {unknown} n @returns {string} */
const quote = (n) => `"${n}"`;
/* Every row of a table in its key order (its primary key columns, else rowid), as the store holds it. */
/** @param {Reads} w @param {string} table @returns {ReadonlyArray<HeldRow>} */
function heldRows(w, table) {
  const cols = w.rows(`PRAGMA table_info(${quote(table)})`);
  const pk = cols.filter((c) => Number(c.pk) > 0).sort((a, b) => Number(a.pk) - Number(b.pk)).map((c) => quote(c.name));
  return w.rows(`SELECT * FROM ${quote(table)} ORDER BY ${pk.length ? pk.join(", ") : "rowid"}`);
}
/* Every row the manifest's pages of one table carry, each page fetched alone. */
/** @param {{readonly ce: CorpusExport}} w @param {RowsTable} entry @returns {unknown[]} */
function carriedRows(w, entry) {
  /** @type {unknown[]} */
  const out = [];
  for (const p of entry.pages) {
    const g = w.ce.exportPage({ table: entry.table, index: p.index, after: p.after });
    assert.ok(g.ok, `${entry.table} page ${p.index}`);
    assert.equal(g.sha256, p.sha256, `${entry.table} page ${p.index}: fetched alone, the same bytes`);
    out.push(...g.rows);
  }
  return out;
}
/** @param {{readonly record: RecordCore}} w @param {string} module @param {Array<string | TableEntry>} entries */
const declare = (w, module, entries) => {
  const r = w.record.declareTable(module, entries);
  assert.deepEqual(r, { ok: true });
};
/* A stored table's declaration, exported as `exp` says. */
/** @param {string} name @param {string} exp @returns {TableEntry} */
const stored = (name, exp) => ({ name, purge: "clear", expunge: "none", export: exp, sight: "group", derive: "stored", version_chain: false });
/* A derived-rebuildable table's declaration, keyed by `k`, with the stored tables it is rebuilt from when `from` is given. */
/** @param {string} name @param {string[]} [from] @returns {TableEntry} */
function derived(name, from) {
  if (from) return { name, purge: "clear", expunge: "none", export: "yes", sight: "group", derive: "derived-rebuildable", version_chain: false, key: ["k"], rebuild: () => [], from };
  return { name, purge: "clear", expunge: "none", export: "yes", sight: "group", derive: "derived-rebuildable", version_chain: false, key: ["k"], rebuild: () => [] };
}

function populated() {
  const w = rich();
  const p = w.person("Ada Lane");
  const org = w.entity("institution", "Harbour Board", { sector: "government" });
  const c = w.capture("minutes");
  w.line("holds", p, w.entity("office", "Harbour Master"), { from: "2020-01-01" });
  w.eventOn(c, "meeting", [{ entity: p, role: "speaker" }]);
  w.factOn(c, { from: { entity: org, as_written: "Harbour Board" }, to: { entity: p, as_written: "Ada Lane" } });
  const tie = w.p.declareTie({ entity: org, kind: "employer", note: "I worked there", attribution: "name", by: ANN });
  assert.equal(tie.ok, true, JSON.stringify(tie));
  const home = w.p.recordPersonFact({ person: p, kind: "address", value: "12 Elm Row",
    valid: { valid: { from: null, to: null, precision: "day", zone: "UTC" }, basis: "the letter" },
    citation: { captureSha: c.captureSha, extent: { kind: "pdf-page", page: 0 } }, by: ANN });
  assert.equal(home.ok, true, JSON.stringify(home));
  return { w, p, org, c };
}

test("R7 the export carries every declared table under its owner with its classes: yes with its rows, admin-only marked, never named with no row, derived-rebuildable as its rule", () => {
  const { w } = populated();
  const declared = w.record.declaredTables();
  const x = w.ce.exportManifest({});
  assert.deepEqual(x.tables.map((t) => [t.owner, t.table]), declared.map((d) => [d.module, d.name]), "every declaration, in its order");
  let seen = { yes: 0, admin: 0, never: 0, rule: 0 };
  for (const [i, d] of declared.entries()) {
    const t = must(x.tables[i], d.name);
    assert.deepEqual(t.classes, { purge: d.purge, expunge: d.expunge, export: d.export, sight: d.sight, derive: d.derive,
                                  version_chain: d.version_chain }, d.name);
    if (d.export === "never") {
      assert.deepEqual([t.carried, t.rows, t.pages], ["named", null, []], `${d.name}: named, no row`);
      seen.never++;
    } else if (d.derive === "derived-rebuildable") {
      assert.deepEqual([t.carried, t.rows, t.pages], ["rule", null, []], `${d.name}: its rule, no row`);
      const { rule } = ruleTable(t);
      assert.equal(rule.owner, d.module);
      assert.deepEqual(rule.key, d.key);
      assert.deepEqual(rule.from, d.from, `${d.name}: its from exactly as declaredTables answers it`);
      seen.rule++;
    } else {
      assert.equal(t.carried, "rows", d.name);
      const r = rowsTable(t);
      assert.equal(r.admin_only === true, d.export === "admin-only", `${d.name}: admin-only marked exactly when so declared`);
      const held = r.held ? heldRows(w, d.name) : [];
      /* export_log gains this export's own row after it is read */
      assert.equal(r.rows, held.length - (d.name === "export_log" ? 1 : 0), `${d.name}: every row`);
      const carried = carriedRows(w, r).map(canonical);
      const want = held.map(canonical);
      /* export_log gains this export's own row after it is read; every other table is carried whole */
      if (d.name === "export_log") assert.deepEqual(carried, want.slice(0, carried.length));
      else assert.deepEqual(carried, want, `${d.name}: the rows, whole, in key order`);
      seen[d.export === "yes" ? "yes" : "admin"]++;
    }
  }
  assert.ok(seen.yes && seen.admin && seen.never && seen.rule, JSON.stringify(seen));
  /* members' ties are never carried (K1490): people declares them `never` (N594, K1791), so the tie is held here and
     named with its owner and class, and no part of it travels, nor can its page be fetched */
  assert.equal(must(declared.find((d) => d.name === "member_ties")).export, "never", "people's declaration (N594)");
  assert.equal(w.rows(`SELECT * FROM member_ties`).length, 1);
  assert.deepEqual((({ owner, table, carried, rows }) => ({ owner, table, carried, rows }))(tableIn(x, "member_ties")),
                   { owner: "people", table: "member_ties", carried: "named", rows: null });
  assert.equal(JSON.stringify(x).includes("I worked there"), false);
  assert.equal(w.ce.exportPage({ table: "member_ties", index: 0 }).reason, "EXPORT_TABLE_NOT_CARRIED");
  /* a never table holding a row here (a person's address) carries none of it */
  const never = x.tables.filter((t) => t.classes.export === "never").map((t) => t.table);
  assert.ok(never.includes("source_person_links") && never.includes("person_contacts") && never.includes("leases"));
  assert.equal(w.rows(`SELECT * FROM person_contacts`).length, 1);
  assert.equal(JSON.stringify(x).includes("12 Elm Row"), false);
  for (const [, b] of w.pagesFor(x)) for (const v of ["12 Elm Row", "I worked there"]) assert.equal(new TextDecoder().decode(b).includes(v), false, v);
  /* the entities tables are exported (B0.13) */
  assert.ok(x.tables.find((t) => t.table === "entities" && t.carried === "rows" && t.rows > 0));
  assert.ok(x.tables.find((t) => t.table === "event_when_cache" && t.carried === "rule"));
});

test("R7 a derived-rebuildable table travels as its rule naming its from exactly as declaredTables answers it: a list as given, null when not stated", () => {
  const w = rich();
  for (const t of ["probe_src_a", "probe_src_b", "probe_cache_from", "probe_cache_bare"])
    w.st.sql.exec(`CREATE TABLE ${t} (k TEXT PRIMARY KEY, v TEXT)`);
  w.st.sql.exec(`INSERT INTO probe_cache_from VALUES ('a', 'derived one')`);
  w.st.sql.exec(`INSERT INTO probe_cache_bare VALUES ('b', 'derived two')`);
  declare(w, "probe", [stored("probe_src_a", "yes"), stored("probe_src_b", "yes"),
                       derived("probe_cache_from", ["probe_src_b", "probe_src_a"]), derived("probe_cache_bare")]);
  const x = w.ce.exportManifest({});
  const withFrom = tableIn(x, "probe_cache_from"), bare = tableIn(x, "probe_cache_bare");
  /* a list given at declaration travels as given, in its order */
  assert.deepEqual([withFrom.carried, withFrom.rows, withFrom.pages], ["rule", null, []]);
  assert.deepEqual(ruleTable(withFrom).rule.from, ["probe_src_b", "probe_src_a"]);
  assert.deepEqual(ruleTable(withFrom).rule.owner, "probe");
  /* none stated: null, said not stated, never an empty list and never filled */
  assert.deepEqual([bare.carried, bare.rows, bare.pages], ["rule", null, []]);
  assert.equal(ruleTable(bare).rule.from, null);
  assert.match(ruleTable(bare).rule.rebuild, /did not state/);
  /* every derived-rebuildable entry in the store, the owners' own among them, follows declaredTables exactly */
  for (const d of w.record.declaredTables().filter((e) => e.derive === "derived-rebuildable"))
    assert.deepEqual(ruleTable(tableIn(x, d.name)).rule.from, d.from ?? null, d.name);
  /* the rule's tables' rows never travel, and their pages cannot be fetched */
  assert.equal(JSON.stringify(x).includes("derived one") || JSON.stringify(x).includes("derived two"), false);
  for (const name of ["probe_cache_from", "probe_cache_bare"])
    assert.equal(w.ce.exportPage({ table: name, index: 0 }).reason, "EXPORT_TABLE_NOT_CARRIED");
  /* a stored table's entry names no rule */
  assert.equal(fields(tableIn(x, "probe_src_a")).rule, undefined);
});

test("R7 a table declared after an export was taken is named by the next export", () => {
  const w = rich();
  const first = w.ce.exportManifest({});
  assert.equal(first.tables.some((t) => t.table === "late_table"), false);
  w.st.sql.exec(`CREATE TABLE late_table (k TEXT PRIMARY KEY, v TEXT)`);
  w.st.sql.exec(`INSERT INTO late_table VALUES ('a', 'one')`);
  declare(w, "probe", [stored("late_table", "yes")]);
  const next = w.ce.exportManifest({});
  const t = tableIn(next, "late_table");
  assert.deepEqual([t.owner, t.carried, t.rows], ["probe", "rows", 1]);
  assert.equal(next.counts.tables, first.counts.tables + 1);
});

test("R8 rows travel in pages in key order, each within the stated bound, with index, row count and SHA-256, fetched and resumed alone", () => {
  const w = rich();
  w.st.sql.exec(`CREATE TABLE probe_many (a TEXT, b INTEGER, v TEXT, PRIMARY KEY (a, b))`);
  w.st.sql.exec(`CREATE TABLE probe_wide (v TEXT)`);
  /* 2,345 rows inserted out of key order; 40 rows of 20 KB, a page bound by bytes */
  for (let i = 2344; i >= 0; i--) w.st.sql.exec(`INSERT INTO probe_many VALUES (?, ?, ?)`, `k${i % 7}`, i, `row ${i}`);
  for (let i = 0; i < 40; i++) w.st.sql.exec(`INSERT INTO probe_wide VALUES (?)`, "x".repeat(20000) + i);
  declare(w, "probe", [stored("probe_many", "yes"), stored("probe_wide", "admin-only")]);
  const x = w.ce.exportManifest({});
  const many = rowsTable(tableIn(x, "probe_many")), wide = rowsTable(tableIn(x, "probe_wide"));
  assert.deepEqual([PAGE_ROWS, PAGE_BYTES], [1000, 262144]);
  assert.deepEqual(many.page_bound, { rows: PAGE_ROWS, bytes: PAGE_BYTES });
  assert.deepEqual(many.key, ["a", "b"]);
  assert.deepEqual(many.pages.map((p) => [p.index, p.rows]), [[0, 1000], [1, 1000], [2, 345]]);
  assert.deepEqual(wide.key, ["rowid"]);
  assert.ok(wide.pages.length >= 4, "a page bound by bytes");
  for (const t of [many, wide]) {
    for (const p of t.pages) {
      assert.ok(p.rows <= PAGE_ROWS && p.rows > 0);
      assert.match(p.sha256, /^[0-9a-f]{64}$/);
      const g = w.ce.exportPage({ table: t.table, index: p.index, after: JSON.stringify(p.after) });
      assert.ok(g.ok, "fetched alone, from its after");
      assert.deepEqual([g.sha256, g.bytes.length, g.rows.length], [p.sha256, p.bytes, p.rows], "fetched alone, from its after");
      assert.ok(canonical(g.rows).length <= PAGE_BYTES + g.rows.length, "within the byte bound");
      /* resumed: the page's next names the following page's after */
      const following = t.pages[p.index + 1];
      assert.deepEqual(g.next, following ? following.after : null);
    }
    assert.deepEqual(carriedRows(w, t).map(canonical), heldRows(w, t.table).map((r) => {
      const { ...row } = r; return canonical(row);
    }), `${t.table}: the pages, joined, are the table in key order`);
  }
  /* a page is refused by name when its table cannot travel */
  assert.equal(w.ce.exportPage({ table: "leases", index: 0 }).reason, "EXPORT_TABLE_NOT_CARRIED");
  assert.equal(w.ce.exportPage({ table: "event_when_cache", index: 0 }).reason, "EXPORT_TABLE_NOT_CARRIED");
  assert.equal(w.ce.exportPage({ table: "no_such", index: 0 }).reason, "EXPORT_TABLE_UNKNOWN");
  assert.equal(w.ce.exportPage({ table: "probe_many", index: -1 }).reason, "EXPORT_PAGE_MALFORMED");
});

test("R8 the export of a large declared table stays within the plane's CPU and memory bounds (measured: 200,000 rows)", () => {
  const w = rich();
  w.st.sql.exec(`CREATE TABLE probe_large (id INTEGER PRIMARY KEY, a TEXT, b TEXT, n INTEGER)`);
  w.st.db.exec("BEGIN");
  const ins = w.st.db.prepare(`INSERT INTO probe_large VALUES (?, ?, ?, ?)`);
  for (let i = 1; i <= 200000; i++) ins.run(i, `ENT-2026-${String(i).padStart(6, "0")}`, "a value of some length ".repeat(4), i * 7);
  w.st.db.exec("COMMIT");
  declare(w, "probe", [stored("probe_large", "yes")]);
  global.gc?.();
  const heap0 = process.memoryUsage().heapUsed, cpu0 = process.cpuUsage();
  const x = w.ce.exportManifest({});
  const cpu = process.cpuUsage(cpu0), heap = process.memoryUsage().heapUsed - heap0;
  const t = rowsTable(tableIn(x, "probe_large"));
  assert.equal(t.rows, 200000);
  assert.equal(t.pages.length, Math.ceil(200000 / PAGE_ROWS));
  const ms = (cpu.user + cpu.system) / 1000;
  console.log(`# R8 measured: 200,000 rows, ${t.pages.length} pages, ${Math.round(ms)} ms CPU, heap delta ${Math.round(heap / 1048576)} MB`);
  assert.ok(ms < 30000, `within 30 s CPU (${ms} ms)`);
  assert.ok(heap < 128 * 1048576, `within 128 MB (${heap} bytes)`);
});

test("R9 an expunged row is not carried and its tombstone travels in its place, holding none of the removed content", () => {
  const { w, p, c } = populated();
  const f = w.p.recordPersonFact({ person: p, kind: "birth", value: "1970-05-01",
    valid: { valid: { from: null, to: null, precision: "day", zone: "UTC" }, basis: "the cv" },
    citation: { captureSha: c.captureSha, extent: { kind: "pdf-page", page: 0 } }, by: ANN });
  assert.equal(f.ok, true);
  const before = rowsTable(tableIn(w.ce.exportManifest({}), "person_facts"));
  assert.equal(before.rows, 1);
  assert.deepEqual(before.tombstones, []);
  const gone = w.p.expunge({ id: f.fact_id, ground: "unlawful", reason: "held unlawfully", by: BOSS });
  assert.equal(gone.ok, true, JSON.stringify(gone));
  const x = w.ce.exportManifest({});
  const t = rowsTable(tableIn(x, "person_facts"));
  assert.equal(t.rows, 0, "the removed row is not carried");
  assert.equal(t.tombstones.length, 1);
  const stone = must(t.tombstones[0], "the tombstone");
  assert.deepEqual(Object.keys(stone).sort(), ["at", "ground", "key", "table"]);
  assert.deepEqual([stone.table, stone.ground], ["person_facts", "unlawful"]);
  assert.equal(JSON.stringify(x).includes("1970-05-01"), false, "none of the removed content, anywhere in the export");
  for (const [sha, bytes] of w.pagesFor(x)) assert.equal(new TextDecoder().decode(bytes).includes("1970-05-01"), false, String(sha));
  /* every later export carries it */
  assert.deepEqual(rowsTable(tableIn(w.ce.exportManifest({}), "person_facts")).tombstones, t.tombstones);
});

test("R3 every table page is re-derived on import: a changed page, a page missing from the sequence and a declared table neither carried nor named are refused by name", () => {
  const { w } = populated();
  w.st.sql.exec(`CREATE TABLE probe_many (k INTEGER PRIMARY KEY, v TEXT)`);
  for (let i = 0; i < 2500; i++) w.st.sql.exec(`INSERT INTO probe_many VALUES (?, ?)`, i, `v${i}`);
  declare(w, "probe", [stored("probe_many", "yes")]);
  const x = w.ce.exportManifest({});
  const bytes = new Map([...w.bytesFor(x)]);
  const declared = w.record.declaredTables();
  const ok = verifyCorpusExport({ manifest: x, bytes, declared });
  assert.equal(ok.verified, true, JSON.stringify(ok.failures?.slice(0, 3)));
  assert.equal(ok.counts.pages, x.tables.reduce((n, t) => n + t.pages.length, 0));
  const t = rowsTable(tableIn(x, "probe_many"));
  const [p0, p1] = [must(t.pages[0], "page 0"), must(t.pages[1], "page 1")];
  /* A copy of the export, tampered: probe_many's entry edited, the rest as exported. */
  /** @param {(e: RowsTable) => RowsTable} edit */
  const withMany = (edit) => ({ ...x, tables: x.tables.map((e) => (e.table === "probe_many" ? edit(rowsTable(e)) : e)) });
  /* every page, not a sample: a changed page is refused there */
  for (const p of t.pages) {
    const r = verifyCorpusExport({ manifest: x, declared, bytes: new Map([...bytes, [p.sha256, new TextEncoder().encode("tampered")]]) });
    assert.deepEqual(named(r), [{ reason: "PAGE_HASH_MISMATCH", table: "probe_many", page: p.index }]);
  }
  /* a page dropped from the sequence */
  const m1 = withMany((e) => ({ ...e, pages: e.pages.filter((_, i) => i !== 1) }));
  assert.deepEqual(named(verifyCorpusExport({ manifest: m1, bytes, declared })).map((f) => f.reason).slice(0, 1), ["PAGE_MISSING"]);
  assert.deepEqual(named(verifyCorpusExport({ manifest: m1, bytes, declared }))[0], { reason: "PAGE_MISSING", table: "probe_many", page: 1 });
  /* a page's stated rows not what its bytes hold, and a page moved to another index */
  const m2 = withMany((e) => ({ ...e, pages: e.pages.map((p, i) => (i === 2 ? { ...p, rows: 7 } : p)) }));
  assert.deepEqual(named(verifyCorpusExport({ manifest: m2, bytes, declared })), [{ reason: "PAGE_ROWS_MISMATCH", table: "probe_many", page: 2 }]);
  const m3 = withMany((e) => ({ ...e, pages: e.pages.map((p, i) => (i === 0 ? { ...p, sha256: p1.sha256, bytes: p1.bytes }
    : i === 1 ? { ...p, sha256: p0.sha256, bytes: p0.bytes } : p)) }));
  assert.deepEqual(named(verifyCorpusExport({ manifest: m3, bytes, declared })).map((f) => f.reason), ["PAGE_MISPLACED", "PAGE_MISPLACED"]);
  /* a declared table the manifest neither carries nor names */
  const m4 = { ...x, tables: x.tables.filter((e) => e.table !== "person_contacts"), counts: { ...x.counts, tables: x.counts.tables - 1 } };
  assert.deepEqual(named(verifyCorpusExport({ manifest: m4, bytes, declared })), [{ reason: "TABLE_NOT_CARRIED", table: "person_contacts" }]);
  /* a never table that carries rows */
  const m5 = { ...x, tables: x.tables.map((e) => (e.table === "person_contacts" && e.carried === "named"
    ? { owner: e.owner, table: e.table, classes: e.classes, carried: e.carried, rows: e.rows, pages: [p0], why: e.why } : e)) };
  assert.ok(named(verifyCorpusExport({ manifest: m5, bytes, declared })).some((f) => f.reason === "TABLE_NEVER_CARRIED"));
  /* a page's bytes missing */
  const r6 = verifyCorpusExport({ manifest: x, declared, bytes: new Map([...bytes].filter(([k]) => k !== p0.sha256)) });
  assert.deepEqual(named(r6), [{ reason: "BYTES_MISSING", table: "probe_many", page: 0 }]);
  /* the stated table count is checked */
  const m7 = { ...x, counts: { ...x.counts, tables: x.counts.tables + 1 } };
  assert.deepEqual(named(verifyCorpusExport({ manifest: m7, bytes, declared })), [{ reason: "COUNTS_MISMATCH", path: "counts.tables" }]);
});
