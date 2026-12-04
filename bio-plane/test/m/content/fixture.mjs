/* content over the modules it uses, each the real one (record-core, membership, promotion, provenance), on a real
   SQLite database (node:sqlite) standing in for a Durable Object's storage at its shape (a cursor, workerd's pattern
   cap; below). The readings `content` reads through extraction (its R30 `readingOf`, R36 `unitsOf`) are a provider the
   test controls, as `contentOf`'s `deps.extraction` takes it. Every test drives `content` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
/** @import { SQLInputValue } from "node:sqlite" */
/** @import { EvidenceBucket, EvidenceBytes, EvidenceObject } from "../../../src/record-core/index.mjs" */
/** @import { SqlRow, SqlValue } from "../../../src/membership/index.mjs" */
/** @import { ExtractionSeam, ReadingGiven, ReadingReplaced, CellsAsk, CellsGiven } from "../../../src/content/index.mjs" */
/** @import { UnitsGiven, UnitGiven, CellGiven } from "../../../src/content/notice.mjs" */
/** @import { Chain } from "../../../src/textchain.mjs" */

/**
 * A statement's rows as workerd's cursor hands them (below): iterated, or read by `toArray()` / `one()`.
 * @typedef {{next: () => IteratorResult<SqlRow, undefined>, [Symbol.iterator]: () => Cursor, toArray: () => SqlRow[], one: () => SqlRow}} Cursor
 */
/** A capture as the fixture makes it: its path in the bundle, its text and that text's sha-256. @typedef {{path: string, text: string, sha: string}} Cap */
/** A held sheet's typed cell as the stand-in reads it: a cell whose source names its A1 address. @typedef {CellGiven & {readonly source: {readonly cell: string}}} HeldCell */
/** One reading listener registered through `onReading`. @typedef {{module: string, fn: (e: ReadingReplaced) => {staled: number}}} ReadingListener */
/** One call `cellsOf` was asked, as recorded. @typedef {{sha: string, sheet: string, fromRow: number, toRow: number, fromCol: number, toCol: number}} CellsOfCall */
/**
 * The readings extraction would provide (`readings()`), the state a test sets and the provider `content` reads.
 * @typedef {object} Readings
 * @property {{[sha: string]: ReadingGiven}} readings
 * @property {{[sha: string]: UnitsGiven}} units
 * @property {ReadingListener[]} listeners
 * @property {{[bundleId: string]: string[]}} readFor
 * @property {{[sha: string]: {[sheet: string]: HeldCell[]}}} heldSheets
 * @property {number} cellsRangeMax
 * @property {CellsOfCall[]} cellsOfCalls
 * @property {ExtractionSeam} provider
 */
/** A text unit as a test hands it to `w.read`. @typedef {{extent: unknown, ref?: string, text: string, truncated?: boolean}} UnitIn */

/** @param {string | Uint8Array} s */
export const sha = (s) => createHash("sha256").update(typeof s === "string" ? Buffer.from(s, "utf8") : s).digest("hex");
/* What node:sqlite is handed for a binding: undefined as null and a boolean as 1 or 0; a typed array as its bytes, as
   node:sqlite binds it; a value node:sqlite cannot bind is refused with node:sqlite's own error. */
/** @param {unknown} v @param {number} i @returns {SQLInputValue} */
const bind = (v, i) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "bigint" || v instanceof DataView) return v;
  if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  throw Object.assign(new TypeError(`Provided value cannot be bound to SQLite parameter ${i + 1}.`), { code: "ERR_INVALID_ARG_TYPE" });
};

/* workerd's `sql.exec` answers a cursor, never an array: rows are read by iterating it (or its `toArray()`/`one()`),
   and `[0]` or `.length` of it is undefined. It also refuses a LIKE or GLOB pattern over 50 bytes ("LIKE or GLOB
   pattern too complex"), which node:sqlite does not (K313). This storage answers as workerd does, so code that indexes
   a cursor or writes a long pattern fails here as it would in the Durable Object (K316). */
export const WORKERD_PATTERN_CAP = 50;
/** @param {SqlRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      const value = rows[i];
      if (i < rows.length && value !== undefined) { i++; return { done: false, value }; }
      return { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const [only] = rest;
      if (rest.length !== 1 || only === undefined) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return only;
    },
  };
  return c;
}

/* A row node:sqlite answers, copied column by column. The modules over this storage read text, integers and null (their
   tables hold no blob, membership's `SqlRow`); a blob is refused here, by name, rather than handed on as a column value. */
/** @param {{readonly [column: string]: unknown}} r @returns {SqlRow} */
function rowOf(r) {
  /** @type {{[column: string]: SqlValue}} */
  const row = {};
  for (const [column, value] of Object.entries(r)) {
    if (value instanceof Uint8Array) throw new TypeError(`stand-in storage: column ${column} answered a blob, which no table here holds`);
    if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "bigint") row[column] = value; else throw new TypeError(`stand-in storage: column ${column} answered a ${typeof value}, which node:sqlite never answers`);
  }
  return row;
}

export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {unknown[]} args @returns {Cursor} */
    exec(q, ...args) {
      const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => String(m[1]).replace(/''/g, "'"));
      const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
      if ([...literal, ...bound].some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
        throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map(rowOf) : (st.run(...args.map(bind)), []));
    },
  };
  return {
    db, sql,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** An evidence bucket stand-in keyed by the object key record-core composes. */
/** @param {{[key: string]: Uint8Array}} [objects] */
export function bucket(objects = {}) {
  const held = new Map(Object.entries(objects));
  return {
    held,
    /** @param {string} k */
    async head(k) { const b = held.get(k); return held.has(k) && b ? { size: b.length } : null; },
    /** @param {string} k @returns {Promise<EvidenceObject | null>} */
    async get(k) {
      const h = held.get(k);
      if (!held.has(k) || !h) return null;
      const b = Buffer.from(h);
      return { arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) };
    },
    /** @param {string} k @param {EvidenceBytes} bytes */
    async put(k, bytes) {
      if (typeof bytes === "string") held.set(k, Buffer.from(bytes));
      else if (bytes instanceof ArrayBuffer) held.set(k, Buffer.from(bytes));
      else if (bytes instanceof Uint8Array) held.set(k, Buffer.from(bytes));
      else throw new TypeError("The first argument must be of type string or an instance of Buffer, ArrayBuffer, or Array or an Array-like Object.");
      return { key: k };
    },
  };
}

/** The readings extraction would provide: `readings[sha] = {chain, pageCount, containerExtent, textContainer,
 *  captureFormat, pageBoxes}`, `units[sha] = {units, state}`; `onReading` records listeners. */
/** @returns {Readings} */
export function readings() {
  /** @type {Omit<Readings, "provider">} */
  const state = { readings: {}, units: {}, listeners: [], readFor: {}, heldSheets: {}, cellsRangeMax: 20000, cellsOfCalls: [] };
  /* `cellsOf` as extraction answers it (its ranged read of a held sheet, G41): `r.heldSheets[sha][sheet]` is the sheet's
     whole typed cell list, standing for the held file; rows are 1-based as A1 is, the box is inclusive, and a call stops at
     `r.cellsRangeMax` in-extent cells, naming the row it stopped before as `next_row`. */
  /** @param {string} sha @param {string} sheet @param {CellsAsk} ask @returns {Promise<CellsGiven>} */
  const cellsOf = async (sha, sheet, { fromRow, toRow, fromCol = 1, toCol = Infinity }) => {
    r.cellsOfCalls.push({ sha, sheet, fromRow, toRow, fromCol, toCol });
    const bySheet = r.heldSheets[sha];
    const all = bySheet && bySheet[sheet];
    if (!Array.isArray(all)) return { cells: null, reason: "cells_not_held", why: "stand-in: no such held sheet" };
    /** @param {HeldCell} c */
    const at = (c) => {
      const m = /^([A-Z]+)(\d+)$/.exec(c.source.cell);
      if (!m || m[1] === undefined) throw new Error(`stand-in: not an A1 cell: ${c.source.cell}`);
      return { col: [...m[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0), row: Number(m[2]) };
    };
    const inBox = all.filter((c) => { const p = at(c); return p.row >= fromRow && p.row <= toRow && p.col >= fromCol && p.col <= toCol; })
      .sort((a, b) => (at(a).row - at(b).row) || (at(a).col - at(b).col));
    if (inBox.length <= r.cellsRangeMax) return { cells: inBox, interpreted: { sheet, from_row: fromRow, to_row: Math.min(toRow, Math.max(...all.map((c) => at(c).row))) }, next_row: null };
    const kept = inBox.slice(0, r.cellsRangeMax), last = kept[kept.length - 1];
    if (last === undefined) throw new Error("stand-in: cellsRangeMax keeps no cell");
    const lastRow = at(last).row;
    const whole = kept.filter((c) => at(c).row < lastRow);
    return { cells: whole, interpreted: { sheet, from_row: fromRow, to_row: lastRow - 1 }, next_row: lastRow };
  };
  /** @type {ExtractionSeam} */
  const provider = {
    cellsOf,
    readingOf: (s) => { const held = r.readings[String(s)]; return (held ? { reading: { page_boxes: held.pageBoxes ?? null }, chain: null,
      pageCount: null, textContainer: null, captureFormat: null, ...held } : null); },
    unitsOf: (s) => r.units[String(s)] || { units: [], state: null },
    capturesReadFor: (b) => (r.readFor[b] || []).map((capture_sha) => ({ capture_sha, at: null })),
    onReading: (module, fn) => { r.listeners.push({ module, fn }); return { ok: true }; },
  };
  const r = Object.assign(state, { provider });
  return r;
}

/** @param {string} id */
export const V = (id) => `member:${id}`;

/** @param {{now?: string, evidence?: EvidenceBucket | null}} [opts] */
export function world({ now = "2026-09-27T03:00:00.000Z", evidence = null } = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now };
  const record = recordOf(host, { evidence, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => clock.now });
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  promotion.registerFact("citedBy", "connections", () => []);
  promotion.registerFact("caseMember", "publication", () => false);
  const prov = provenanceOf(host, { record, membership, promotion, now: () => clock.now });
  prov.migrate();
  const ex = readings();
  const content = contentOf(host, { record, membership, provenance: prov, extraction: ex.provider, now: () => clock.now });
  content.migrate();
  const w = {
    st, host, record, membership, promotion, prov, content, clock, ex,
    /** @param {string} q @param {unknown[]} a @returns {SqlRow | null} */
    row: (q, ...a) => st.sql.exec(q, ...a).toArray()[0] ?? null,
    /** @param {string} q @param {unknown[]} a */
    rows: (q, ...a) => st.sql.exec(q, ...a).toArray(),
    /** @param {string} t @returns {number} */
    count: (t) => {
      const n = st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n;
      if (typeof n !== "number") throw new TypeError(`COUNT(*) of ${t} answered ${typeof n}`);
      return n;
    },
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        out[String(name)] = JSON.stringify(st.sql.exec(`SELECT * FROM ${name}`).toArray());
      return out;
    },
    /** @param {string} name @param {string} [text] @returns {Cap} */
    cap: (name, text = `bytes of ${name}`) => ({ path: `snapshots/${name}.txt`, text, sha: sha(text) }),
    /** An information bundle holding `captures`, registered in that order (provenance's first-held order).
     *  @param {string} id @param {Cap[]} [captures] @param {{locator?: string | null}} [opts] */
    doc(id, captures = [], { locator = null } = {}) {
      const files = [{ path: "bundle.md", text: infoMd(id) }];
      for (const c of captures) files.push({ path: c.path, text: c.text });
      files.push({ path: "data/provenance.json",
        text: JSON.stringify({ documents: captures.map((c) => (locator ? provDoc(c, { locator }) : provDoc(c))) }, null, 2) });
      const r = promotion.promote({ bundleId: id, base: null, snapKey: `k${Math.random().toString(16).slice(2)}`,
        author: "member:alice", files, meta: { object_type: "information" },
        register: captures.map((c) => ({ sha256: c.sha, path: c.path, encoding: "utf8", bytes: Buffer.byteLength(c.text) })) });
      if (!r.ok) throw new Error(`fixture promote refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r;
    },
    /** An inquiry bundle (a target that is not a document). @param {string} id */
    inquiry(id) {
      const r = promotion.promote({ bundleId: id, base: null, snapKey: `k${Math.random().toString(16).slice(2)}`,
        author: "member:alice", files: [{ path: "bundle.md", text: inqMd(id) }], meta: { object_type: "inquiry" } });
      if (!r.ok) throw new Error(`fixture inquiry refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r;
    },
    /** A capture read: its reading facts, and optionally its text units and their index state.
     *  @param {string} capSha @param {ReadingGiven} [facts] @param {UnitIn[] | null} [units] @param {string | null} [state] */
    read(capSha, facts = {}, units = null, state = "whole") {
      w.ex.readings[capSha] = { chain: LAYER, ...facts };
      if (units) w.ex.units[capSha] = { units: units.map((u, i) => ({ extent: u.extent, ref: u.ref ?? `u${i}`, text: u.text,
                                                                        truncated: !!u.truncated })), state };
    },
  };
  return w;
}

/** A text layer's chain, unscoped. */
/** @type {Chain} */
export const LAYER = [{ step: "layer", tier: 1, container: "pdf", cap: null, measured_by: null, calibration: null }];
/** A mixed chain: a text layer over pages 0–1, OCR over page 2. */
/** @type {Chain} */
export const MIXED = [
  { step: "layer", tier: 1, container: "pdf", cap: null, extent: { kind: "pages", pages: [0, 1] } },
  { step: "pixels", tier: 3, cap: "C", extent: { kind: "pages", pages: [2] } },
  { step: "ocr", engine: "tess", version: "5", tier: 3, cap: "C", measured_by: "cal-1", extent: { kind: "pages", pages: [2] } },
];

/** @param {string} id */
export function infoMd(id) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          "current_state: collected", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** @param {string} id */
export function inqMd(id) {
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "Question ${id}"`,
          "current_state: open", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "---", "",
          "## Question", "", "What happened?", ""].join("\n");
}

/** @param {Cap} c @param {{locator?: string}} [extra] */
export function provDoc(c, extra = {}) {
  return {
    file: c.path, locator: `https://example.org/${c.path}`, retrieved: "2026-09-27T00:00:00Z",
    authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
    capture: { method: "acquire", grade: "B", actor_class: "session", sha256: c.sha, encoding: "utf8",
               bytes: Buffer.byteLength(c.text) },
    origin: { kind: "named_request" },
    ...extra,
  };
}

/** A one-page PDF (MediaBox [0 0 3 2]) painting one 3x2 8-bit grey image at [0, 0, 3, 2], assembled here with a
 *  correct cross-reference table. */
export function onePagePdf() {
  const px = Uint8Array.from({ length: 6 }, (_, i) => (i * 37 + 11) & 0xff);
  const data = deflateSync(Buffer.from(px));
  const content = Buffer.from("q 3 0 0 2 0 0 cm /Im Do Q", "latin1");
  const objs = [
    Buffer.from("<< /Type /Catalog /Pages 2 0 R >>", "latin1"),
    Buffer.from("<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "latin1"),
    Buffer.from("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 3 2] /Resources << /XObject << /Im 5 0 R >> >> /Contents 4 0 R >>", "latin1"),
    Buffer.concat([Buffer.from(`<< /Length ${content.length} >>\nstream\n`, "latin1"), content, Buffer.from("\nendstream", "latin1")]),
    Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width 3 /Height 2 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${data.length} >>\nstream\n`, "latin1"),
                   data, Buffer.from("\nendstream", "latin1")]),
  ];
  const header = Buffer.from("%PDF-1.4\n", "latin1");
  const parts = [header];
  /** @type {number[]} */
  const offsets = [];
  let pos = header.length;
  objs.forEach((o, i) => {
    offsets.push(pos);
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`, "latin1"), o, Buffer.from("\nendobj\n", "latin1")]);
    parts.push(b); pos += b.length;
  });
  const xref = [`xref\n0 ${objs.length + 1}\n`, "0000000000 65535 f \n",
    ...offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`),
    `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF\n`].join("");
  parts.push(Buffer.from(xref, "latin1"));
  return new Uint8Array(Buffer.concat(parts));
}
