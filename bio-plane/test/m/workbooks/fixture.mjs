/* workbooks over the modules it uses, each the real one (record-core, membership, promotion, content with the
   provenance it builds on the same host), on a real SQLite database (node:sqlite) standing in for a Durable Object's
   storage, at the plane's shape (`sql.exec` answers a cursor), with an evidence store in memory (R2's shape) holding
   captures and tables. `calculations` is the real module (merged, K1595), its tables declared over captured CSVs and
   its sight that of their sources; the engine is a function the test hands as `ctx.recompute`, or the real
   `sheet-worker` engine. Workbooks are built here as OOXML bytes, so
   each fixture is readable where it is used. Every test drives `workbooks` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { calculationsOf } from "../../../src/calculations/index.mjs";
import { workbooksOf } from "../../../src/workbooks/index.mjs";
import { zipStored } from "../../../src/workbooks/xlsxwrite.mjs";
/** @import { StatementSync } from "node:sqlite" */
/** @import { EvidenceBucket, EvidenceBytes } from "../../../src/record-core/index.mjs" */
/** @import { ExtractionService } from "../../../src/content/index.mjs" */
/** @import { Engine } from "../../../src/workbooks/index.mjs" */

/** A value node:sqlite binds. @typedef {null | number | bigint | string | Uint8Array} Binding */
/** A row node:sqlite answers, column to value. @typedef {{[column: string]: Binding}} StoredRow */
/** A row the test's storage answers, column to value: the tables these tests read hold no blob.
 *  @typedef {{readonly [column: string]: null | number | bigint | string}} Row */
/**
 * A cursor as workerd's `sql.exec` answers one: an iterator over the rows, read once as they are asked for, with
 * `toArray()` (the rows not yet read) and `one()` (the one row left, else it throws).
 * @typedef {{next: () => IteratorResult<Row, undefined>, return?: () => IteratorResult<Row, undefined>, [Symbol.iterator]: () => Cursor, toArray: () => Row[], one: () => Row}} Cursor
 */
/**
 * The storage stand-in: the node:sqlite database (`db`), its SQL answering cursors, every row of a statement (`rows`),
 * and its transactions (savepoints, rolled back when `fn` throws).
 * @typedef {{readonly db: DatabaseSync, readonly sql: {readonly exec: (q: string, ...args: unknown[]) => Cursor}, readonly rows: (q: string, ...a: unknown[]) => Row[], readonly transactionSync: <T>(fn: () => T) => T, readonly storage?: undefined}} Storage
 */
/** The host the modules are built on: the storage, and the engine when the test hands one. @typedef {{readonly storage: Storage, readonly recompute?: Engine}} Host */
/** The evidence bucket stand-in: `m` maps each key to its bytes. @typedef {EvidenceBucket & {m: Map<string, Uint8Array>}} Bucket */
/**
 * A cell spec: a number (`5`, `{n: "0.1"}`), text (`{s}`), a boolean (`{b}`), an error (`{e}`), or a formula
 * (`{f, v?, t?}`: `v` its cached value, `t` the cached type: n (default), str, b, e).
 * @typedef {number | {n?: string | number, s?: string, b?: boolean, e?: string, f?: string, v?: string | number, t?: string} | null | undefined} CellSpec
 */
/** A sheet of an xlsx the fixture builds. @typedef {{name: string, cells: {readonly [ref: string]: CellSpec}, hidden?: boolean, hiddenRows?: number[], hiddenCols?: [number, number][]}} SheetSpec */
/** The facts of a capture's reading, as extraction would hold them. @typedef {{chain: unknown[], pageCount: number}} ReadingFacts */
/** A capture's text units and their index state, as extraction's `unitsOf` answers a page of them.
 *  @typedef {{units: unknown[], state: unknown, next?: unknown, counts?: unknown, read_through?: unknown, total?: unknown}} UnitsHeld */
/** The readings extraction would provide, by capture sha, which the fixture writes. @typedef {{readings: {[sha: string]: ReadingFacts}, units: {[sha: string]: UnitsHeld}}} Readings */
/**
 * How `capture` holds a document: its name, its project, whether it was retrieved directly (a receipt), its chain's
 * cap, and the parts it is held in.
 * @typedef {{name?: string, project?: string | null, direct?: boolean, cap?: string | null, parts?: Uint8Array[] | null}} CaptureOptions
 */
/** A captured document: its capture sha and its bundle. @typedef {{capSha: string, bundleId: string}} Captured */
/** A cited figure: its content id, its capture sha and its bundle. @typedef {{contentId: string, capSha: string, bundleId: string}} Figure */
/** A workbook as `seeded` holds it: its capture and its project. @typedef {{captureSha: string, project: string}} At */
/** What a test may give a world after it is made: its project, its workbook's capture, and both (`seeded` gives all
 *  three). @typedef {{P?: string, cap?: string, at?: At}} Seat */
/** What `world` is given: the engine (`ctx.recompute`) and the clock's first instant. @typedef {{recompute?: Engine | undefined, now?: string}} WorldOptions */

/** @param {string | Uint8Array} s @returns {string} */
export const sha = (s) => createHash("sha256").update(s).digest("hex");
/* A binding as node:sqlite takes it: undefined as null, a boolean as 1 or 0, any other byte view as the blob of its
   bytes, as node:sqlite binds them; a value node:sqlite cannot bind is refused here with node:sqlite's own words. */
/** @param {unknown} v @param {number} i its place among the bindings, from 0 @returns {Binding} */
const bind = (v, i) => {
  if (v === undefined || v === null) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number" || typeof v === "bigint" || typeof v === "string" || v instanceof Uint8Array) return v;
  if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  throw new TypeError(`Provided value cannot be bound to SQLite parameter ${i + 1}.`);
};
/* A row node:sqlite answered, copied column by column; the tables these tests read hold no blob. */
/** @param {StoredRow} r @returns {Row} */
const rowOf = (r) => {
  /** @type {{[column: string]: null | number | bigint | string}} */
  const row = {};
  for (const [column, value] of Object.entries(r)) {
    if (value instanceof Uint8Array) throw new TypeError(`fixture storage: column ${column} holds a blob`);
    Object.defineProperty(row, column, { value, writable: true, enumerable: true, configurable: true });
  }
  return row;
};

/* A cursor over a statement's rows that reads them as they are asked for, as a Durable Object's `sql.exec` cursor does:
   a statement is stepped a row at a time, never answered whole (R20: the module under test must not depend on a
   materialised answer). Statements are kept by their text; one still being stepped is not reused. */
/** @param {Iterator<StoredRow, unknown, undefined>} it @param {() => void} release @returns {Cursor} */
function lazyCursor(it, release) {
  let done = false;
  /** @returns {IteratorResult<Row, undefined>} */
  const step = () => { if (done) return { done: true, value: undefined }; const n = it.next(); if (n.done) { done = true; release(); return { done: true, value: undefined }; } return { done: false, value: rowOf(n.value) }; };
  /** @type {Cursor} */
  const c = {
    next: step,
    return() { if (!done) { done = true; it.return?.(); release(); } return { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = /** @type {Row[]} */ ([]); for (let n = step(); !n.done; n = step()) out.push(n.value); return out; },
    one() { const r = c.toArray(), [first] = r; if (r.length !== 1 || !first) throw new Error(`Expected exactly one result, got ${r.length}`); return first; },
  };
  return c;
}
/** @param {Row[]} rows @returns {Cursor} */
function eager(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() { const v = rows[i]; return i < rows.length && v !== undefined ? (i++, { done: false, value: v }) : { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() { const r = c.toArray(), [first] = r; if (r.length !== 1 || !first) throw new Error(`Expected exactly one result, got ${r.length}`); return first; },
  };
  return c;
}

/** A fresh storage stand-in over a new node:sqlite database in memory. @returns {Storage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** A prepared statement and whether a cursor is still stepping it. @typedef {{st: StatementSync, busy: boolean}} Slot */
  const pool = new Map(/** @type {Array<[string, Slot[]]>} */ ([]));
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {Cursor} */
    exec(q, ...args) {
      const slots = pool.get(q) ?? [];
      if (!pool.has(q)) pool.set(q, slots);
      let slot = slots.find((s) => !s.busy);
      if (!slot) { slot = { st: db.prepare(q), busy: false }; slots.push(slot); }
      const held = slot;
      const { st } = held, bound = args.map(bind);
      if (!st.columns().length) { st.run(...bound); return eager([]); }
      held.busy = true;
      return lazyCursor(st.iterate(...bound)[Symbol.iterator](), () => { held.busy = false; });
    },
  };
  return {
    db, sql,
    /** @param {string} q @param {...unknown} a @returns {Row[]} */
    rows: (q, ...a) => [...sql.exec(q, ...a)],
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** A member's id as the plane writes it. @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const MACHINE = "class:ai";
export const NOW = "2026-10-06T01:00:00.000Z";
const LAYER = [{ step: "layer", tier: 1, container: "pdf", cap: null, measured_by: null, calibration: null }];

/* ---- workbooks as bytes ---- */

/** @param {unknown} s @returns {string} */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A cell spec: a number (`5`, `"0.1"` with `n`), text (`{s}`), a boolean (`{b}`), an error (`{e}`), or a formula
 *  (`{f, v?, t?}`: `v` its cached value, `t` the cached type: n (default), str, b, e).
 *  @param {string} ref @param {CellSpec} spec @returns {string} */
function cellXml(ref, spec) {
  if (spec === null || spec === undefined) return "";
  if (typeof spec === "number") return `<c r="${ref}"><v>${spec}</v></c>`;
  if (spec.n !== undefined) return `<c r="${ref}"><v>${spec.n}</v></c>`;
  if (spec.s !== undefined) return `<c r="${ref}" t="inlineStr"><is><t>${esc(spec.s)}</t></is></c>`;
  if (spec.b !== undefined) return `<c r="${ref}" t="b"><v>${spec.b ? 1 : 0}</v></c>`;
  if (spec.e !== undefined) return `<c r="${ref}" t="e"><v>${esc(spec.e)}</v></c>`;
  if (spec.f !== undefined) {
    const t = spec.t && spec.t !== "n" ? ` t="${spec.t}"` : "";
    return `<c r="${ref}"${t}><f>${esc(spec.f)}</f>${spec.v === undefined ? "" : `<v>${esc(spec.v)}</v>`}</c>`;
  }
  throw new Error(`bad cell spec ${JSON.stringify(spec)}`);
}
/* the digits a cell reference ends with, and the letters it starts with: a spec's reference has both */
/** @param {string} ref @returns {string} */
const digitsOf = (ref) => { const m = /[0-9]+$/.exec(ref); if (!m) throw new TypeError(`no row in the cell reference ${ref}`); return m[0]; };
/** @param {string} ref @returns {string} */
const lettersOf = (ref) => { const m = /^[A-Z]+/.exec(ref); if (!m) throw new TypeError(`no column in the cell reference ${ref}`); return m[0]; };

/** An xlsx: `sheets` [{name, cells: {A1: spec}, hidden?, hiddenRows?: [r], hiddenCols?: [[min, max]]}], `names`
 *  {name: "Sheet!$A$1:$A$3"}.
 *  @param {SheetSpec[]} sheets @param {{names?: {readonly [name: string]: string}}} [options] @returns {Uint8Array} */
export function xlsx(sheets, { names = {} } = {}) {
  const head = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  /** @param {SheetSpec} s @returns {string} */
  const sheetXml = (s) => {
    const rows = new Map(/** @type {Array<[number, Array<[string, CellSpec]>]>} */ ([]));
    /** @param {number} r @returns {Array<[string, CellSpec]>} */
    const rowAt = (r) => {
      const had = rows.get(r);
      if (had) return had;
      /** @type {Array<[string, CellSpec]>} */
      const fresh = [];
      rows.set(r, fresh);
      return fresh;
    };
    for (const [ref, spec] of Object.entries(s.cells)) rowAt(Number(digitsOf(ref))).push([ref, spec]);
    for (const r of s.hiddenRows || []) rowAt(r);
    /** @param {string} ref @returns {number} */
    const colNum = (ref) => [...lettersOf(ref)].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
    const body = [...rows.keys()].sort((a, b) => a - b).map((r) => {
      const hidden = (s.hiddenRows || []).includes(r) ? ` hidden="1"` : "";
      const cs = rowAt(r).sort((a, b) => colNum(a[0]) - colNum(b[0])).map(([ref, spec]) => cellXml(ref, spec)).join("");
      return `<row r="${r}"${hidden}>${cs}</row>`;
    }).join("");
    const hiddenCols = s.hiddenCols || [];
    const cols = hiddenCols.length ? `<cols>${hiddenCols.map(([a, b]) => `<col min="${a}" max="${b}" width="9" hidden="1"/>`).join("")}</cols>` : "";
    return `${head}<worksheet xmlns="${ns}">${cols}<sheetData>${body}</sheetData></worksheet>`;
  };
  /** @type {Array<[string, string]>} */
  const files = [
    ["[Content_Types].xml", `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${head}<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}"${s.hidden ? ` state="hidden"` : ""} r:id="rId${i + 1}"/>`).join("")}</sheets>${Object.keys(names).length ? `<definedNames>${Object.entries(names).map(([n, r]) => `<definedName name="${esc(n)}">${esc(r)}</definedName>`).join("")}</definedNames>` : ""}</workbook>`],
    ["xl/_rels/workbook.xml.rels", `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rIdS" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${head}<styleSheet xmlns="${ns}"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i) => /** @type {[string, string]} */ ([`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)])),
  ];
  return zipStored(files);
}

/** The analysis most tests use: three inputs B2:B4 (one a hidden row's), their total, a share, and a constant in a
 *  formula. Sheet "Model"; D1 tells copies apart. */
let copies = 0;
/** @returns {Uint8Array} */
export const BASIC = () => xlsx([{ name: "Model", cells: {
  D1: { s: `copy ${++copies}` },
  A1: { s: "item" }, B1: { s: "amount" },
  A2: { s: "rent" }, B2: { n: "1200.50" },
  A3: { s: "power" }, B3: { n: "300" },
  A4: { s: "water" }, B4: { n: "99.5" },
  A5: { s: "total" }, B5: { f: "SUM(B2:B4)", v: "1600" },
  B6: { f: "B5*1.1", v: "1760" },
} }]);

/* ---- the evidence store ---- */

/** An evidence bucket in memory, R2's shape: `get` answers an object with `text()` and `arrayBuffer()`, or null.
 *  @returns {Bucket} */
export function bucket() {
  const m = new Map(/** @type {Array<[string, Uint8Array]>} */ ([]));
  return {
    m,
    /** @param {string} k */
    async head(k) { const b = m.get(k); return m.has(k) && b ? { key: k, size: b.byteLength } : null; },
    /** @param {string} k */
    async get(k) {
      const b = m.get(k);
      if (!m.has(k) || !b) return null;
      return { text: async () => new TextDecoder().decode(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
    },
    /** @param {string} k @param {EvidenceBytes} b */
    async put(k, b) { m.set(k, b instanceof Uint8Array ? b : new TextEncoder().encode(String(b))); return { key: k }; },
  };
}

/** @param {unknown} v @returns {string} */
const csvField = (v) => { const x = v === null || v === undefined ? "" : String(v); return /[",\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };

/**
 * The real modules on one storage, workbooks over them, the evidence bucket (`ev`), the readings extraction would give
 * (`ex`) and a clock the test controls; its helpers make members, captures, cited figures, projects, tables and
 * calculations. A test may set its `P` (the project `calc` files in), `cap` and `at`.
 * @param {WorldOptions} [options]
 */
export function world({ recompute = undefined, now = NOW } = {}) {
  const st = storage();
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now };
  const ev = bucket();
  /** @type {Host} */
  const host = recompute !== undefined ? { storage: st, recompute } : { storage: st };
  const record = recordOf(host, { evidence: ev, evidencePrefix: "" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => clock.now });
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  promotion.registerFact("citedBy", "connections", () => []);
  promotion.registerFact("caseMember", "publication", () => false);
  /** @type {Readings} */
  const ex = { readings: {}, units: {} };
  /** @type {ExtractionService} */
  const extraction = {
    readingOf: (s) => { const f = ex.readings[s]; return f ? { reading: { page_boxes: null }, chain: f.chain, pageCount: f.pageCount, textContainer: null, captureFormat: null } : null; },
    unitsOf: (s) => ex.units[String(s)] || { units: [], state: null }, /* the key as an index reads it */
    capturesReadFor: () => [],
    onReading: () => ({ ok: true }),
  };
  const content = contentOf(host, { record, membership, extraction, now: () => clock.now });
  /* content's provenance: the one instance on this host, which content made */
  const prov = provenanceOf(host);
  prov.migrate();
  content.migrate();
  /* a cited figure's text is a provider the test controls, as extraction's units would give it */
  const passages = new Map(/** @type {Array<[unknown, string]>} */ ([]));
  const passageText = content.passageText.bind(content);
  content.passageText = (id) => { const held = passages.get(id); return passages.has(id) && held !== undefined ? held : passageText(id); };
  record.setSetting("jurisdiction_profiles", ["test-port-ellery"], "admin");
  const calculations = calculationsOf(host, { record, membership, content, provenance: prov, now: () => clock.now });
  const wb = workbooksOf(host, { record, membership, provenance: prov, content, calculations, now: () => clock.now });
  let n = 0;
  const tablesHeld = new Map(/** @type {Array<[string, string]>} */ ([]));
  const w = Object.assign({
    st, host, record, membership, promotion, prov, content, calculations, wb, clock, ex, ev,
    /** @param {string} q @param {...unknown} a @returns {Row[]} */
    rows: (q, ...a) => st.rows(q, ...a),
    /** @param {string} t @returns {number} */
    count: (t) => {
      const [first] = st.rows(`SELECT COUNT(*) AS n FROM ${t}`);
      const c = first ? first.n : undefined;
      if (typeof c !== "number") throw new TypeError(`fixture count: COUNT(*) answered ${String(c)}`);
      return c;
    },
    /** Every row of every table whose name starts `prefix`, by table. @param {string} [prefix] @returns {{[table: string]: Row[]}} */
    snapshot(prefix = "workbook") {
      /** @type {{[table: string]: Row[]}} */
      const out = {};
      for (const { name } of st.rows(`SELECT name FROM sqlite_master WHERE type='table' AND name LIKE ? ORDER BY name`, `${prefix}%`))
        out[String(name)] = st.rows(`SELECT * FROM ${name}`);
      return out;
    },
    /** @param {string} id @param {{role?: string}} [options] @returns {void} */
    member(id, { role = "member" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, 'active', '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role);
    },
    /** A captured document holding `data` (bytes or text), in `project` when given: its capture sha and bundle.
     *  @param {string | Uint8Array} data @param {CaptureOptions} [options] @returns {Captured} */
    capture(data, { name = `cap${++n}`, project = null, direct = false, cap = null, parts = null } = {}) {
      const buf = typeof data === "string" ? new TextEncoder().encode(data) : data;
      const capSha = sha(buf);
      const id = `INFO-2026-${String(++n).padStart(4, "0")}-${name}`;
      const text = `capture ${name} ${capSha}`;
      const r = promotion.promote({ bundleId: id, base: null, snapKey: `k${n}`, author: V("alice"), ...(project ? { project } : {}),
        files: [{ path: "bundle.md", text: infoMd(id, project) }, { path: `snapshots/${name}.txt`, text },
                { path: "data/provenance.json", text: JSON.stringify({ documents: [provDoc(`snapshots/${name}.txt`, capSha, parts ? parts.map((x, i) => ({ file: `p${i}`, sha256: sha(x), bytes: x.length })) : undefined)] }) }],
        meta: { object_type: "information" },
        register: [{ sha256: capSha, path: `snapshots/${name}.txt`, encoding: "utf8", bytes: buf.length }] });
      if (!r.ok) throw new Error(`fixture capture refused: ${JSON.stringify(r).slice(0, 400)}`);
      /* a capture held in parts is stored only as its parts, each under its own hash (D-533) */
      if (parts) for (const x of parts) ev.m.set(sha(x), x); else ev.m.set(capSha, buf);
      ex.readings[capSha] = { chain: cap ? [{ ...LAYER[0], cap }] : LAYER, pageCount: 3 };
      if (direct) prov.recordReceipt({ address: `https://example.org/${name}`, addressNorm: `example.org/${name}`, captureSha: capSha, retrieved: "2026-09-01T00:00:00Z" });
      return { capSha, bundleId: id };
    },
    /** A cited figure: a passage whose text is `text`, minted as content; its content id.
     *  @param {string} text @param {CaptureOptions} [opts] @returns {Figure} */
    figure(text, opts = {}) {
      const { capSha, bundleId } = w.capture(`figure source ${++n}`, opts);
      const m = content.mint({ bundleId, captureSha: capSha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("alice") });
      if (!m.ok) throw new Error(`fixture mint refused: ${JSON.stringify(m).slice(0, 300)}`);
      passages.set(m.content_id, text);
      return { contentId: m.content_id, capSha, bundleId };
    },
    passages,
    /** A project owned by `owner`, with `participants` joined.
     *  @param {string} title @param {string} owner @param {string[]} [participants] @returns {string} */
    project(title, owner, participants = []) {
      const r = promotion.promote({ base: null, snapKey: `p${++n}`, author: V(owner), ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title) }], meta: { object_type: "project" } });
      if (!r.ok) throw new Error(`fixture project refused: ${JSON.stringify(r).slice(0, 400)}`);
      for (const m of participants)
        st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated) VALUES (?,?,'joined',0,'t','t')`, r.bundleId, m);
      membership.reindexProjectSight(r.bundleId);
      return r.bundleId;
    },
    /** A table declared by bob through calculations over a captured CSV (filed in `project` when given): its sha.
     *  `fields` [[name, type]], `rows` arrays of values as the CSV writes them.
     *  @param {Array<[string, string]>} fields @param {unknown[][]} rows
     *  @param {{project?: string | null, direct?: boolean, cap?: string | null}} [options] @returns {Promise<string>} */
    async table(fields, rows, { project = null, direct = false, cap = null } = {}) {
      const key = JSON.stringify([fields, rows, project, direct, cap]);
      const had = tablesHeld.get(key);
      if (tablesHeld.has(key) && had !== undefined) return had;
      const text = [fields.map(([f]) => f), ...rows].map((r) => r.map(csvField).join(",")).join("\n") + "\n";
      const { capSha, bundleId } = w.capture(`${text}`, { project, direct, cap });
      const m = content.mint({ bundleId, captureSha: capSha, extent: { kind: "document" }, mintedBy: V("bob") });
      if (!m.ok) throw new Error(`fixture mint refused: ${JSON.stringify(m).slice(0, 300)}`);
      const r = await calculations.declareTable({ source: m.content_id, schema: { fields: fields.map(([name, type]) => ({ name, type })) },
                                                 header: fields.map(([f]) => f), by: V("bob") });
      if (!r.ok) throw new Error(`fixture table refused: ${JSON.stringify(r).slice(0, 300)}`);
      tablesHeld.set(key, r.sha);
      return r.sha;
    },
  }, /** @type {Seat} */ ({}), {
    /** A calculation created by bob through calculations, filed in the world's `P`: its id.
     *  @param {{readonly [field: string]: unknown}} fields @returns {Promise<string>} */
    async calc(fields) {
      const r = await calculations.create({ question: "What is left of the budget?", period: { from: "2024-07-01", to: "2025-06-30" },
                                            project: w.P, by: V("bob"), ...fields });
      if (!r.ok || typeof r.calc_id !== "string") throw new Error(`fixture calculation refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.calc_id;
    },
  });
  return w;
}

/** alice an administrator; bob and carol members; P a project bob owns that carol has joined; a workbook held in P:
 *  the world with its `P`, its workbook's capture `cap` and `at` ({captureSha, project}) given.
 *  @param {WorldOptions} [opts] @param {Uint8Array} [book] */
export async function seeded(opts = {}, book = BASIC()) {
  const w = world(opts);
  w.member("alice", { role: "admin" });
  w.member("bob");
  w.member("carol");
  w.member("dave");
  const P = w.project("Rates", "bob", ["carol"]);
  w.P = P;
  const cap = w.capture(book).capSha;
  w.cap = cap;
  const r = await w.wb.addWorkbook({ captureSha: cap, question: "What does the service cost?", period: "FY2025", project: P, by: V("bob") });
  if (!("ok" in r) || !r.ok) throw new Error(`fixture add refused: ${JSON.stringify(r)}`);
  /** @type {At} */
  const at = { captureSha: cap, project: P };
  return Object.assign(w, { P, cap, at });
}

/** @param {string} id @param {string | null} project @returns {string} */
function infoMd(id, project) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          ...(project ? [`project: ${project}`] : []),
          "current_state: collected", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** @param {string} file @param {string} capSha @param {Array<{file: string, sha256: string, bytes: number}> | undefined} parts */
function provDoc(file, capSha, parts) {
  return { file, ...(parts ? { parts } : {}), locator: `https://example.org/${file}`, retrieved: "2026-09-27T00:00:00Z",
           authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
           capture: { method: "acquire", grade: "B", actor_class: "session", sha256: capSha, encoding: "utf8", bytes: 1 },
           origin: { kind: "named_request" } };
}

/** @param {string} title @returns {string} */
function projMd(title) {
  return ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
          "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
          `objective: "Find out."`, "references: []", "state_history: []", "---", "", "## Objective", "", "Find out.", ""]
    .join("\n");
}
