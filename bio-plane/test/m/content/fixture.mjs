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
/** @import { EvidenceBucket, EvidenceBytes } from "../../../src/record-core/index.mjs" */
/** @import { Chain } from "../../../src/textchain.mjs" */
/** @import { HeldReading, HeldCells } from "../../../src/extraction/index.mjs" */
/** @import { UnitsGiven } from "../../../src/content/index.mjs" */

/** A value node:sqlite binds or answers. @typedef {null | number | bigint | string | Uint8Array} SqlBinding */
/** A value of the test's tables, none of which holds a blob. @typedef {null | number | bigint | string} ColumnValue */
/** A row node:sqlite answers, column to value. @typedef {{readonly [column: string]: ColumnValue}} Row */
/**
 * A cursor as workerd's `sql.exec` answers one: an iterator over the rows, read once, with `toArray()` and `one()`.
 * @typedef {{next: () => IteratorResult<Row, undefined>, [Symbol.iterator]: () => Cursor, toArray: () => Row[], one: () => Row}} Cursor
 */
/**
 * The storage stand-in: the database, its SQL (answering cursors, refusing a long pattern as workerd does) and its
 * transactions (savepoints, rolled back when `fn` throws).
 * @typedef {{readonly db: DatabaseSync, readonly sql: {readonly exec: (q: string, ...args: unknown[]) => Cursor}, readonly transactionSync: <T>(fn: () => T) => T}} Storage
 */
/** An evidence bucket stand-in: `held` maps each object key to its bytes. @typedef {EvidenceBucket & {held: Map<string, Uint8Array>}} Bucket */
/** A capture held as a file of an information bundle. @typedef {{path: string, text: string, sha: string}} Cap */
/** A reading's facts as extraction would hold them (`chain`, `pageCount`, `pageBoxes`, `containerExtent`, `captureFormat`, ...). @typedef {{[fact: string]: unknown}} ReadingFacts */
/** One indexed text unit as extraction would answer it (`extent`, `ref`, `text`, `truncated`). @typedef {{readonly [member: string]: unknown}} StandInUnit */
/** A capture's indexed units and their index state. @typedef {{readonly units: StandInUnit[], readonly state: unknown}} UnitsHeld */
/** A typed cell of a held sheet, as `cellsOf` answers it; `source.cell` is its A1 address. @typedef {{source: {cell: string, [member: string]: unknown}, [member: string]: unknown}} HeldCell */
/** The rows and columns `cellsOf` is asked for (1-based, inclusive). @typedef {{fromRow?: number | undefined, toRow?: number | undefined, fromCol?: number | undefined, toCol?: number | undefined}} CellsAsk */
/** One call of the stand-in's `cellsOf`, as recorded. @typedef {{sha: unknown, sheet: string, fromRow: number | undefined, toRow: number | undefined, fromCol: number, toCol: number}} CellsOfCall */
/** What extraction hands a reading listener after a write. @typedef {{captureSha: string, chainAfter?: unknown, unitsBefore?: UnitsGiven | null | undefined, [member: string]: unknown}} ReadingEvent */
/** A reading listener registered with the stand-in. @typedef {(e: ReadingEvent) => unknown} ReadingListener */
/**
 * The extraction stand-in `content` is handed: `cellsOf` (which a test may replace or delete), `readingOf`, `unitsOf`,
 * `capturesReadFor` and `onReading`.
 * @typedef {{cellsOf?: (sha: unknown, sheet: string, ask?: CellsAsk) => Promise<HeldCells | null>, readingOf: (sha: string) => HeldReading | null,
 *            unitsOf: (sha: unknown) => UnitsHeld, capturesReadFor: (bundleId: string) => {capture_sha: string, at: null}[],
 *            onReading: (module: string, fn: ReadingListener) => {ok: boolean}}} ExtractionStandIn
 */
/**
 * The readings extraction would provide, which the test controls, and the stand-in over them (`provider`).
 * @typedef {{readings: {[sha: string]: ReadingFacts}, units: {[sha: string]: UnitsHeld}, listeners: {module: string, fn: ReadingListener}[],
 *            readFor: {[bundleId: string]: string[]}, heldSheets: {[sha: string]: {[sheet: string]: HeldCell[]}}, cellsRangeMax: number,
 *            cellsOfCalls: CellsOfCall[], provider: ExtractionStandIn}} Readings
 */

/** @param {string | Uint8Array} s @returns {string} */
export const sha = (s) => createHash("sha256").update(typeof s === "string" ? Buffer.from(s, "utf8") : s).digest("hex");
/* A binding as node:sqlite takes it; anything else is handed on for SQLite to judge. */
/** @param {unknown} v @returns {SqlBinding} */
const bind = (v) => /** @type {SqlBinding} */ (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);

/* workerd's `sql.exec` answers a cursor, never an array: rows are read by iterating it (or its `toArray()`/`one()`),
   and `[0]` or `.length` of it is undefined. It also refuses a LIKE or GLOB pattern over 50 bytes ("LIKE or GLOB
   pattern too complex"), which node:sqlite does not (K313). This storage answers as workerd does, so code that indexes
   a cursor or writes a long pattern fails here as it would in the Durable Object (K316). */
export const WORKERD_PATTERN_CAP = 50;
/** @param {Row[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() { const v = rows[i]; return i < rows.length && v !== undefined ? (i++, { done: false, value: v }) : { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray(), [first] = rest;
      if (rest.length !== 1 || !first) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return first;
    },
  };
  return c;
}

/** @returns {Storage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {Cursor} */
    exec(q, ...args) {
      const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => (m[1] ?? "").replace(/''/g, "'"));
      const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
      if ([...literal, ...bound].some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
        throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => /** @type {Row} */ ({ ...r })) : (st.run(...args.map(bind)), []));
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
/** @param {{[key: string]: Uint8Array}} [objects] @returns {Bucket} */
export function bucket(objects = {}) {
  const held = new Map(Object.entries(objects));
  return {
    held,
    /** @param {string} k */
    async head(k) { const b = held.get(k); return b !== undefined ? { size: b.length } : null; },
    /** @param {string} k */
    async get(k) {
      const h = held.get(k);
      if (h === undefined) return null;
      const b = Buffer.from(h);
      return { arrayBuffer: async () => new Uint8Array(b.buffer, b.byteOffset, b.length).slice().buffer };
    },
    /** @param {string} k @param {EvidenceBytes} bytes */
    async put(k, bytes) {
      if (typeof bytes !== "string" && !(bytes instanceof Uint8Array) && !(bytes instanceof ArrayBuffer))
        throw new TypeError("bucket stand-in: holds bytes, a string or an ArrayBuffer, not a stream");
      held.set(k, typeof bytes === "string" ? Buffer.from(bytes) : Buffer.from(bytes)); return { key: k };
    },
  };
}

/** The readings extraction would provide: `readings[sha] = {chain, pageCount, containerExtent, textContainer,
 *  captureFormat, pageBoxes}`, `units[sha] = {units, state}`; `onReading` records listeners. */
/** @returns {Readings} */
export function readings() {
  /* `cellsOf` as extraction answers it (its ranged read of a held sheet, G41): `r.heldSheets[sha][sheet]` is the sheet's
     whole typed cell list, standing for the held file; rows are 1-based as A1 is, the box is inclusive, and a call stops at
     `r.cellsRangeMax` in-extent cells, naming the row it stopped before as `next_row`. */
  /** @param {unknown} sha @param {string} sheet @param {CellsAsk} [ask] @returns {Promise<HeldCells | null>} */
  const cellsOf = async (sha, sheet, { fromRow, toRow, fromCol = 1, toCol = Infinity } = {}) => {
    r.cellsOfCalls.push({ sha, sheet, fromRow, toRow, fromCol, toCol });
    const held = r.heldSheets[String(sha)]; /* the key as an index reads it */
    const all = held && held[sheet];
    if (!Array.isArray(all)) return { cells: null, reason: "cells_not_held", why: "stand-in: no such held sheet" };
    /* An absent bound compares false, as undefined does. */
    const lo = fromRow ?? NaN, hi = toRow ?? NaN;
    /** @param {HeldCell} c */
    const at = (c) => {
      const m = /^([A-Z]+)(\d+)$/.exec(c.source.cell);
      if (!m) throw new TypeError(`stand-in: not an A1 address: ${c.source.cell}`);
      const [, letters = "", digits = ""] = m;
      return { col: [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0), row: Number(digits) };
    };
    const inBox = all.filter((c) => { const p = at(c); return p.row >= lo && p.row <= hi && p.col >= fromCol && p.col <= toCol; })
      .sort((a, b) => (at(a).row - at(b).row) || (at(a).col - at(b).col));
    if (inBox.length <= r.cellsRangeMax) return { cells: inBox, interpreted: { sheet, from_row: lo, /* content always asks from a row */ to_row: Math.min(hi, Math.max(...all.map((c) => at(c).row))) }, next_row: null };
    const kept = inBox.slice(0, r.cellsRangeMax), last = kept[kept.length - 1];
    if (!last) throw new TypeError("stand-in: no cell kept under cellsRangeMax");
    const lastRow = at(last).row;
    const whole = kept.filter((c) => at(c).row < lastRow);
    return { cells: whole, interpreted: { sheet, from_row: lo, /* content always asks from a row */ to_row: lastRow - 1 }, next_row: lastRow };
  };
  /** @type {Readings} */
  const r = { readings: {}, units: {}, listeners: [], readFor: {}, heldSheets: {}, cellsRangeMax: 20000, cellsOfCalls: [],
    provider: {
      cellsOf,
      readingOf: (s) => { const f = r.readings[s]; return f ? { reading: { page_boxes: f.pageBoxes ?? null }, chain: null,
        pageCount: null, textContainer: null, captureFormat: null, ...f } : null; },
      unitsOf: (s) => r.units[String(s)] || { units: [], state: null }, /* the key as an index reads it */
      capturesReadFor: (b) => (r.readFor[b] || []).map((capture_sha) => ({ capture_sha, at: null })),
      onReading: (module, fn) => { r.listeners.push({ module, fn }); return { ok: true }; },
    } };
  return r;
}

/** A member's id as the plane writes it. @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;

/** A unit a test hands `read`: its extent, ref (default `u<i>`), text and whether it was truncated. @typedef {{extent?: unknown, ref?: unknown, text?: unknown, truncated?: unknown}} UnitGiven */
/**
 * The real modules on one storage, `content` over the extraction stand-in (`ex`), and a clock the test controls.
 * The answer is the world as built here (its `promotion` is promotion's own instance, a kind promotion does not name).
 * @param {{now?: string, evidence?: EvidenceBucket | null}} [options]
 */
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
    /** @param {string} q @param {...unknown} a @returns {Row | null} */
    row: (q, ...a) => st.sql.exec(q, ...a).toArray()[0] ?? null,
    /** @param {string} q @param {...unknown} a @returns {Row[]} */
    rows: (q, ...a) => st.sql.exec(q, ...a).toArray(),
    /** @param {string} t @returns {number} */
    count: (t) => {
      const n = st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n;
      if (typeof n !== "number") throw new TypeError(`fixture count: COUNT(*) answered ${String(n)}`);
      return n;
    },
    /** Every row of every table, as JSON text by table. @returns {{[table: string]: string}} */
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        out[String(name)] = JSON.stringify(st.sql.exec(`SELECT * FROM ${name}`).toArray());
      return out;
    },
    /** A capture, held as a file of an information bundle. @param {string} name @param {string} [text] @returns {Cap} */
    cap: (name, text = `bytes of ${name}`) => ({ path: `snapshots/${name}.txt`, text, sha: sha(text) }),
    /** An information bundle holding `captures`, registered in that order (provenance's first-held order). */
    /** @param {string} id @param {readonly Cap[]} [captures] @param {{locator?: string | null}} [options] */
    doc(id, captures = [], { locator = null } = {}) {
      /** @type {{path: string, text: string}[]} */
      const files = [{ path: "bundle.md", text: infoMd(id) }];
      for (const c of captures) files.push({ path: c.path, text: c.text });
      files.push({ path: "data/provenance.json",
        text: JSON.stringify({ documents: captures.map((c) => provDoc(c, locator ? { locator } : {})) }, null, 2) });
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
    /** A capture read: its reading facts, and optionally its text units and their index state. */
    /** @param {string} capSha @param {ReadingFacts} [facts] @param {readonly UnitGiven[] | null} [units] @param {unknown} [state] @returns {void} */
    read(capSha, facts = {}, units = null, state = "whole") {
      w.ex.readings[capSha] = { chain: LAYER, ...facts };
      if (units) w.ex.units[capSha] = { units: units.map((u, i) => ({ extent: u.extent, ref: u.ref ?? `u${i}`, text: u.text,
                                                                        truncated: !!u.truncated })), state };
    },
  };
  return w;
}

/** A text layer's chain, unscoped. @type {Chain} */
export const LAYER = [{ step: "layer", tier: 1, container: "pdf", cap: null, measured_by: null, calibration: null }];
/** A mixed chain: a text layer over pages 0–1, OCR over page 2. @type {Chain} */
export const MIXED = [
  { step: "layer", tier: 1, container: "pdf", cap: null, extent: { kind: "pages", pages: [0, 1] } },
  { step: "pixels", tier: 3, cap: "C", extent: { kind: "pages", pages: [2] } },
  { step: "ocr", engine: "tess", version: "5", tier: 3, cap: "C", measured_by: "cal-1", extent: { kind: "pages", pages: [2] } },
];

/** @param {string} id @returns {string} */
export function infoMd(id) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          "current_state: collected", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** @param {string} id @returns {string} */
export function inqMd(id) {
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "Question ${id}"`,
          "current_state: open", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "---", "",
          "## Question", "", "What happened?", ""].join("\n");
}

/** A register document for one capture. @param {{path: string, text: string, sha: string}} c @param {{locator?: string}} [extra] */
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
/** @returns {Uint8Array} */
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
  const head = Buffer.from("%PDF-1.4\n", "latin1");
  const parts = [head];
  /** @type {number[]} */
  const offsets = [];
  let pos = head.length;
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
