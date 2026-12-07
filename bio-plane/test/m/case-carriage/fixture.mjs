/* case-carriage over the modules it uses, each the real one (record-core, membership, promotion, provenance from
   provenance's fixture; `sources` and `accepted-work` made on the same host), on a real SQLite database (node:sqlite)
   standing in for a Durable Object's storage, never publication's fixture, which is later in the order (seam map
   `build/extraction/publication-split-2.md` §5). Extraction's units are a stand-in answering exactly the shape of its
   `unitsOf` (its R36), which the test sets (`w.units`); the knocks `sources` mints its sources from are pulled through a
   stand-in for the doorbell's one keyed read, `pulledKnocksOf` (its R18; `w.knock`); what case-import registers with
   `accepted-work` is a stand-in each test controls (`w.importer`). The case document is written with case-grammar's
   own line builders, as case-authoring writes it. Every test drives `case-carriage` at its interface.
   (T37; R9–R13) A photo is a capture whose bytes are only in the evidence store: record-core's `evidenceStore` (its R38)
   answers a stand-in keyed by digest (`w.evidence`), and the obscured copy is held in a stand-in bucket (`w.bucket`). The
   photos are PNGs built here (`makePng`) and read back by a decoder written here (`decodePng`), independent of
   `image-cover`, so a test checks each covered and uncovered pixel.
   (T38; R8, K2291 (2)) What an archive holds is read from acquisition's record of its listing (`archive_entries`, its
   R38); `w.listing` writes that record as a stand-in with the read contract's columns, as acquisition writes it when it
   first opens an archive (its own row at index -1, one row per entry). */
import { deflateSync, inflateSync } from "node:zlib";
import { world as provenanceWorld, sha, V, provDoc, infoMd, evidence } from "../provenance/fixture.mjs";
import { sourcesOf } from "../../../src/sources/index.mjs";
import { acceptedWorkOf } from "../../../src/accepted-work/index.mjs";
import { materialsLines, acceptedWorkBlockLines, sourceBlockLines } from "../../../src/case-grammar/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { caseCarriageOf } from "../../../src/case-carriage/index.mjs";
/** @import { CaseCarriage } from "../../../src/case-carriage/index.mjs" */
/** @import { PulledKnock } from "../../../src/doorbell/index.mjs" */
/** @import { FindingArgs, PageArgs, FlagHistoryArgs } from "../../../src/accepted-work/index.mjs" */

export { sha, V, provDoc, infoMd };
export const NOW = "2026-09-28T01:00:00Z";

/**
 * What a test sets for a capture's units (`w.units`): the members the extraction stand-in answers beside `capture_sha`,
 * as the test writes them.
 * @typedef {{readonly [member: string]: unknown}} UnitsGiven
 */
/**
 * What decides each answer of the importer stand-in (`w.importer`): the test's own functions.
 * @typedef {Object} ImporterState
 * @property {((args: FindingArgs) => unknown) | null} [finding]
 * @property {((args: FindingArgs) => unknown) | null} [openFlags]
 * @property {((args: PageArgs) => unknown) | null} [withdrawals]
 * @property {((args: FlagHistoryArgs) => unknown) | null} [flagHistory] null: none registered
 */
/** One read the importer stand-in answered. @typedef {[string, FindingArgs | PageArgs | FlagHistoryArgs]} ImporterCall */
/** One entry of the listing stand-in. @typedef {{name?: string | null, kind?: string, state?: string, sha256?: string}} ListingEntry */
/** A file added beside a document's capture. @typedef {{path: string, text: string}} DocFile */
/**
 * What `supplied` needs of a world: its document maker, its storage's SQL, its evidence stand-in's bytes and its receipts.
 * @typedef {{readonly doc: (id: string, options?: {text?: string}) => string,
 *            readonly st: {readonly sql: {readonly exec: (q: string, ...args: unknown[]) => unknown}},
 *            readonly evidence: {readonly held: Map<string, Uint8Array>},
 *            readonly receipt: (captureSha: string, via?: string, locator?: string | null) => unknown}} SuppliedWorld
 */
/** What the bucket stand-in keeps of a `put`. @typedef {{sha256?: string, customMetadata?: {[key: string]: string}}} BucketOptions */
/** The bytes and options the bucket stand-in holds under a key. @typedef {{bytes: Buffer, opts: BucketOptions}} BucketHeld */
/**
 * The bucket stand-in: what it holds and each call it was made.
 * @typedef {Object} BucketStandIn
 * @property {Map<string, BucketHeld>} held
 * @property {[string, string][]} calls
 * @property {(k: string, bytes: Uint8Array | ArrayBuffer, opts?: BucketOptions) => Promise<{key: string}>} put
 * @property {(k: string) => Promise<({arrayBuffer: () => Promise<Buffer>} & BucketOptions) | null>} get
 * @property {(k: string) => Promise<{size: number} | null>} head
 */
/**
 * A decoded PNG: its size, the colour at a pixel and its chunks' types in order.
 * @typedef {Object} DecodedPng
 * @property {number} width
 * @property {number} height
 * @property {(x: number, y: number) => Array<number | undefined>} at
 * @property {string[]} chunks
 */
/**
 * What `caseText` writes: the case, its edition and format, and the blocks' rows as case-grammar's builders take them.
 * @typedef {Object} CaseTextOptions
 * @property {string} [caseId]
 * @property {number} [edition]
 * @property {string} [format]
 * @property {unknown} [materials]
 * @property {unknown} [acceptedWork]
 * @property {unknown} [acceptedWorkFlags]
 * @property {unknown} [sources]
 */

/** @param {object} [extra] further dependencies of case-carriage, over the world's */
export function world(extra = {}) {
  const w = provenanceWorld({ now: NOW });
  const { host, record, membership, promotion, st } = w;
  /* sources (layer 3) over a stand-in for the doorbell's `pulledKnocksOf` (its R18; since T42-8, not capture's); its
     clock is the world's, in milliseconds. */
  /** @type {PulledKnock[]} */
  const knocks = [];
  const src = sourcesOf(host, { record, membership, now: () => Date.parse(w.clock.now),
    /* left unstated under ARCH's "A conversion leaves unstated what a provider cannot yet take": waits on sources stating
       the one read it takes (pulledKnocksOf) instead of the Doorbell class */
    doorbell: /** @type {any} */ ({ pulledKnocksOf: (/** @type {unknown} */ captureSha) => knocks.filter((k) => k.sha256 === captureSha) }) });
  const acceptedWork = acceptedWorkOf(host, { record, promotion });
  const units = new Map(/** @type {[string, UnitsGiven][]} */ ([]));
  /** @type {string[]} */
  const unitCalls = [];
  const extraction = { unitsOf: (/** @type {string} */ s) => { unitCalls.push(s); return units.has(s) ? { capture_sha: s, ...units.get(s) }
                                                                               : { capture_sha: s, units: [], state: null }; } };
  /* R11: record-core's evidence store over a stand-in keyed by digest (the instance was built without a bucket), and
     the bucket the copy is held in */
  const ev = evidence();
  record.evidenceStore = () => ({ head: (d) => ev.head(String(d)), get: (d) => ev.get(String(d)),
                                  put: (d, b) => ev.put(String(d), b) });
  const bucket = bucketStandIn();
  /** @type {CaseCarriage} */
  const cc = caseCarriageOf(host, { record, membership, promotion, sources: src, acceptedWork, extraction,
                                    now: () => w.clock.now, bucket, store: "bio", provenance: w.prov, ...extra });
  let n = 0, r = 0;
  const cw = {
    ...w,
    src, acceptedWork, units, unitCalls, cc, evidence: ev, bucket,
    /** (T39; R15) a receipt for `captureSha` through provenance (its R13), `via` default `direct`: a capture this copy
     *  fetched (its R62); `doorbell` a pulled knock; `unpacked` with `locator` a file cut from an archive.
     *  @param {string} captureSha @param {string} [via] @param {string | null} [locator] */
    receipt(captureSha, via = "direct", locator = null) {
      return w.prov.recordReceipt({ addressNorm: `e.org/r${++r}`, captureSha, retrieved: NOW, via, retrievalLocator: locator });
    },
    /** @param {string} id @param {{role?: string, status?: string}} [options] */
    member(id, { role = "member", status = "active" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, ?, '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role, status);
    },
    /** A knock pulled into the capture `captureSha` (doorbell R13), and its source minted as `sources` R1 mints it.
     *  @param {string} captureSha
     *  @param {{knockId?: string, pseudonym?: string | null, received?: string, viewer?: string}} [options] */
    knock(captureSha, { knockId = `KNOCK-${knocks.length + 1}`, pseudonym = null, received = NOW, viewer = V("olive") } = {}) {
      knocks.push({ knock_id: knockId, sha256: captureSha, bytes: 10, received, pseudonym,
                    knocker_digest: pseudonym ? `d-${pseudonym}` : null });
      const r = src.sourceOf({ captureSha, viewer });
      if (!r.ok) throw new Error(`fixture knock refused: ${JSON.stringify(r)}`);
      const minted = [...st.sql.exec(`SELECT source_id FROM source_knocks WHERE knock_id=?`, knockId)][0];
      if (!minted) throw new Error(`fixture knock minted no source: ${knockId}`);
      return minted.source_id;
    },
    /** A document (an information bundle) whose one capture is `text`, held inline; `files` added beside it, and
     *  `prov` extra fields on its provenance document. (T39) Fetched by this copy (a `direct` receipt, provenance R62)
     *  unless `fetched` is false, so it is carried as captured.
     *  @param {string} id
     *  @param {{text?: string, files?: readonly DocFile[], prov?: object, fetched?: boolean}} [options]
     *  @returns {string} */
    doc(id, { text = `the text of ${id}`, files = [], prov = {}, fetched = true } = {}) {
      const path = `snapshots/${id}.txt`;
      const res = promotion.promote({ bundleId: id, base: null, snapKey: `cc${++n}`, author: V("alice"),
        files: [{ path: "bundle.md", text: infoMd(id) }, { path, text }, ...files,
                { path: "data/provenance.json", text: JSON.stringify({ documents: [provDoc({ path, text }, prov)] }) }],
        meta: { object_type: "information" },
        register: [{ sha256: sha(text), path, encoding: "utf8", bytes: Buffer.byteLength(text) }] });
      if (!res.ok) throw new Error(`fixture doc refused: ${JSON.stringify(res).slice(0, 400)}`);
      if (fetched) cw.receipt(sha(text));
      return sha(text);
    },
    /** A member's firsthand observation, through provenance's `testify`: `{id, sha, text}`.
     *  @param {string} author @param {string} [words] */
    observe(author, words = `I saw it, ${author}.`) {
      const r = w.prov.testify({ words, observedAt: "2026-09-27", title: `Observation by ${author}`, author });
      if (!r.ok) throw new Error(`fixture testify refused: ${JSON.stringify(r).slice(0, 400)}`);
      const reg = w.row(`SELECT capture_sha, path FROM register WHERE bundle_id=?`, r.bundle_id);
      const path = reg ? reg.path : null;
      if (!reg || typeof path !== "string") throw new Error(`fixture testify registered no file: ${r.bundle_id}`);
      const file = record.readFile(r.bundle_id, path);
      if (!file) throw new Error(`fixture testify holds no file: ${r.bundle_id} ${path}`);
      return { id: r.bundle_id, sha: reg.capture_sha, text: "text" in file ? file.text : undefined };
    },
    /** case-import's registration with accepted-work, as a stand-in: `state.finding`, `state.openFlags` and (T46; R19)
     *  `state.withdrawals` decide each answer (no withdrawals: an empty history); (T47; R19) `state.flagHistory` the flags'
     *  history (accepted-work R9; none given: the flags open now, as when none was cleared; `null`: none registered);
     *  every read is recorded in the answered list.
     *  @param {ImporterState} state @returns {ImporterCall[]} */
    importer(state) {
      /** @type {ImporterCall[]} */
      const calls = [];
      const fns = {
        finding: (/** @type {FindingArgs} */ a) => { calls.push(["finding", a]); return state.finding ? state.finding(a) : null; },
        openFlags: (/** @type {FindingArgs} */ a) => { calls.push(["openFlags", a]); return state.openFlags ? state.openFlags(a) : null; },
        withdrawals: (/** @type {PageArgs} */ a) => { calls.push(["withdrawals", a]);
                              return state.withdrawals ? state.withdrawals(a) : { withdrawals: [], cursor: null }; },
        ...(state.flagHistory === null ? {} : { flagHistory: (/** @type {FlagHistoryArgs} */ a) => { calls.push(["flagHistory", a]);
          return state.flagHistory ? state.flagHistory(a) : state.openFlags ? state.openFlags(a) : { flags: [], complete: true }; } }) };
      const r = acceptedWork.registerAcceptedWork("case-import", fns);
      if (!r.ok) throw new Error(`fixture registration refused: ${JSON.stringify(r)}`);
      return calls;
    },
    /** (T41; D54, K2408) A project bundle, created as promotion creates one (membership R71): `owner` its sole owner,
     *  `visibility` its first setting (none recorded is `hidden`, membership R45).
     *  @param {string} id @param {{owner?: string, visibility?: string | null}} [options] @returns {string} */
    project(id, { owner = "olive", visibility = null } = {}) {
      const md = `---\nid: ${id}\nobject_type: project\n---\n`;
      record.transact(() => record.commit({ bundleId: id, type: "project", title: `Project ${id}`, project: null,
        snapKey: id, kind: "promotion", base: "", author: V(owner), writer: null, operation: null,
        files: [{ path: "bundle.md", text: md, sha256: sha(md), bytes: Buffer.byteLength(md) }],
        state: "active", priorState: null, group: "test-group", created: NOW, lastUpdated: NOW, criticality: null, at: NOW }));
      const made = membership.projectCreated({ projectId: id, ownerId: owner, visibility, by: owner });
      if (!made.ok) throw new Error(`fixture project refused: ${JSON.stringify(made)}`);
      return id;
    },
    /** Fence a bundle inside a project (record-core R34's `project`, which membership R43 fences by). A project id no
     *  project was made under has no participant and no setting, so it is hidden: since D54 (K2408) no viewer but a
     *  machine sees the bundle, the founder's included.
     *  @param {string} bundleId @param {string | null} projectId */
    fence: (bundleId, projectId) => st.sql.exec(`UPDATE bundles SET project = ? WHERE bundle_id = ?`, projectId, bundleId),
    tables: () => w.rows(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`).map((r) => r.name),
    /** acquisition's record of an archive's listing (its R38), as a stand-in: `entries` `[{name, kind?, state?, sha256?}]`
     *  in index order (`kind` default `file`, `state` `filed` when a digest is given, else `waiting`), or the names of
     *  `zip`'s entries when `entries` is a ZIP's bytes.
     *  @param {string} archiveSha @param {readonly ListingEntry[] | Uint8Array} entries */
    listing(archiveSha, entries) {
      /** @type {readonly ListingEntry[]} */
      const list = entries instanceof Uint8Array ? zipNames(entries).map((name) => ({ name })) : entries;
      st.sql.exec(`CREATE TABLE IF NOT EXISTS archive_entries (archive_sha TEXT NOT NULL, idx INTEGER NOT NULL, name TEXT, kind TEXT,
                   state TEXT NOT NULL, sha256 TEXT, PRIMARY KEY (archive_sha, idx))`);
      st.sql.exec(`INSERT OR IGNORE INTO archive_entries (archive_sha, idx, state) VALUES (?, -1, 'opened')`, archiveSha);
      list.forEach((e, i) => st.sql.exec(`INSERT OR REPLACE INTO archive_entries (archive_sha, idx, name, kind, state, sha256) VALUES (?,?,?,?,?,?)`,
        archiveSha, i, e.name ?? null, e.kind ?? "file", e.state ?? (e.sha256 ? "filed" : "waiting"), e.sha256 ?? null));
    },
    /** A photo: an information bundle whose capture `bytes` is held only in the evidence store, registered at
     *  `snapshots/<name>`, its home's provenance recording `contentType` (none when null). Answers its digest.
     *  @param {string} id @param {Uint8Array} bytes
     *  @param {{name?: string, contentType?: string | null, inEvidence?: boolean}} [options] @returns {string} */
    photo(id, bytes, { name = "photo.png", contentType = "image/png", inEvidence = true } = {}) {
      const b = Buffer.from(bytes), s = sha(b);
      cw.doc(id, { text: `the page about ${id}` });
      const path = `snapshots/${name}`;
      st.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered) VALUES (?, ?, ?, 'binary', ?, ?)`,
                  s, id, path, b.length, NOW);
      st.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?, ?, NULL, ?, ?, ?)`, id, path, s, b.length, s);
      const capture = { method: "acquire", grade: "B", sha256: s, encoding: "binary", bytes: b.length,
                        ...(contentType ? { content_type: contentType } : {}) };
      st.sql.exec(`UPDATE files SET content=? WHERE bundle_id=? AND path='data/provenance.json'`,
                  JSON.stringify({ documents: [{ file: path, capture }] }), id);
      if (inEvidence) ev.held.set(s, b);
      return s;
    },
  };
  return cw;
}

/** A document a member supplied: its bytes only in the evidence store, registered on its own bundle as a PDF, its
 *  home's provenance recording its type; `via` the receipt it arrives by (null: none, a capture with no receipt).
 *  Answers its digest.
 *  @param {SuppliedWorld} w @param {string} id @param {Uint8Array} bytes
 *  @param {{via?: string | null, name?: string, type?: string, stated?: number | null}} [options]
 *  @returns {string} */
export function supplied(w, id, bytes, { via = "doorbell", name = "file.pdf", type = "application/pdf", stated = null } = {}) {
  const b = Buffer.from(bytes), s = sha(b);
  w.doc(id, { text: `the page about ${id}` });
  const path = `snapshots/${name}`;
  w.st.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered) VALUES (?, ?, ?, 'binary', ?, ?)`,
                s, id, path, stated ?? b.length, NOW);
  w.st.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?, ?, NULL, ?, ?, ?)`, id, path, s, b.length, s);
  w.st.sql.exec(`UPDATE files SET content=? WHERE bundle_id=? AND path='data/provenance.json'`,
    JSON.stringify({ documents: [{ file: path, capture: { method: "acquire", sha256: s, encoding: "binary", bytes: b.length, content_type: type } }] }), id);
  w.evidence.held.set(s, b);
  if (via) w.receipt(s, via);
  return s;
}

/** The names of a ZIP's entries, read from its central directory as its end record locates it (so an archive stored
 *  inside it, uncompressed, is not mistaken for its own entries).
 *  @param {Uint8Array} zip @returns {string[]} */
export function zipNames(zip) {
  const z = Buffer.from(zip);
  /** @type {string[]} */
  const out = [];
  const record = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
  let end = -1;   // the last end record: the last place `indexOf` finds it, as `lastIndexOf` answers
  for (let at = z.indexOf(record); at !== -1; at = z.indexOf(record, at + 1)) end = at;
  let o = z.readUInt32LE(end + 16);
  for (let n = z.readUInt16LE(end + 10); n > 0; n--) {
    const len = z.readUInt16LE(o + 28);
    out.push(z.toString("utf8", o + 46, o + 46 + len));
    o += 46 + len + z.readUInt16LE(o + 30) + z.readUInt16LE(o + 32);
  }
  return out;
}

/** A bucket stand-in: `put(key, bytes, opts)` keeps the bytes and the options; `get(key)` answers them.
 *  @returns {BucketStandIn} */
export function bucketStandIn() {
  const held = new Map(/** @type {[string, BucketHeld][]} */ ([]));
  /** @type {[string, string][]} */
  const calls = [];
  return {
    held, calls,
    async put(k, bytes, opts = {}) { calls.push(["put", k]); held.set(k, { bytes: bytes instanceof Uint8Array ? Buffer.from(bytes) : Buffer.from(bytes), opts }); return { key: k }; },
    async get(k) { calls.push(["get", k]); const o = held.get(k); return o ? { arrayBuffer: async () => o.bytes, ...o.opts } : null; },
    async head(k) { calls.push(["head", k]); const o = held.get(k); return o ? { size: o.bytes.length } : null; },
  };
}

/* PNG, written and read here (8-bit RGB, not interlaced). */
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
/** @param {Uint8Array} b @returns {number} */
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = (crcTable[(c ^ x) & 0xff] ?? 0) ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** @param {string} type @param {Buffer} data @returns {Buffer} */
const chunk = (type, data) => {
  const t = Buffer.from(type, "latin1"), len = Buffer.alloc(4), c = Buffer.alloc(4);
  len.writeUInt32BE(data.length); c.writeUInt32BE(crc(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, c]);
};
/** An RGB PNG of `width` x `height` whose pixel (x, y) is `px(x, y)` → [r, g, b] (default a gradient, never black).
 *  @param {number} width @param {number} height @param {(x: number, y: number) => [number, number, number]} [px]
 *  @returns {Buffer} */
export function makePng(width, height, px = (x, y) => [40 + (x * 7) % 200, 40 + (y * 11) % 200, 120]) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    for (let x = 0; x < width; x++) { const [r, g, b] = px(x, y); raw.set([r, g, b], y * (width * 3 + 1) + 1 + x * 3); }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr),
                        chunk("tEXt", Buffer.from("Comment\u0000taken by a member", "latin1")),
                        chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
/** The channels of a PNG colour type (0, 2, 3, 4 or 6), else undefined. @param {number | undefined} type @returns {number | undefined} */
const channelsOf = (type) => (type === 0 ? 1 : type === 2 ? 3 : type === 3 ? 1 : type === 4 ? 2 : type === 6 ? 4 : undefined);
/** A filter's predictor (0 to 4) over the bytes left, above and above-left, else undefined.
 *  @param {number | undefined} f @param {number} a @param {number} up @param {number} c @returns {number | undefined} */
const predictor = (f, a, up, c) => {
  const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c);
  return f === 0 ? 0 : f === 1 ? a : f === 2 ? up : f === 3 ? (a + up) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? up : c) : undefined;
};
/** Decode an 8-bit, non-interlaced PNG of colour type 0, 2, 4 or 6 (or 3 with its palette): `{width, height, at(x, y)
 *  → [r, g, b], chunks}`.
 *  @param {Uint8Array} buf @returns {DecodedPng} */
export function decodePng(buf) {
  const b = Buffer.from(buf);
  /** @type {number | undefined} */
  let type = 0;
  let o = 8, width = 0, height = 0;
  /** @type {Buffer | null} */
  let palette = null;
  /** @type {Buffer[]} */
  const idat = [];
  /** @type {string[]} */
  const chunks = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), t = b.toString("latin1", o + 4, o + 8), data = b.subarray(o + 8, o + 8 + len);
    chunks.push(t);
    if (t === "IHDR") { width = data.readUInt32BE(0); height = data.readUInt32BE(4); type = data[9];
                        if (data[8] !== 8 || data[12] !== 0) throw new Error("decodePng: 8-bit, non-interlaced only"); }
    else if (t === "PLTE") palette = data;
    else if (t === "IDAT") idat.push(data);
    o += 12 + len;
  }
  const ch = channelsOf(type);
  if (ch === undefined) throw new Error("decodePng: colour type 0, 2, 3, 4 or 6 only");
  const stride = width * ch, raw = inflateSync(Buffer.concat(idat)), out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? out[y * stride + i - ch] ?? NaN : 0, up = y ? out[(y - 1) * stride + i] ?? NaN : 0;
      const c = i >= ch && y ? out[(y - 1) * stride + i - ch] ?? NaN : 0;
      out[y * stride + i] = ((line[i] ?? NaN) + (predictor(f, a, up, c) ?? NaN)) & 0xff;
    }
  }
  /** @param {number} x @param {number} y @returns {Array<number | undefined>} */
  const at = (x, y) => {
    const i = y * stride + x * ch;
    if (type === 3) {
      if (!palette) throw new TypeError("decodePng: colour type 3 with no palette");
      return [...palette.subarray((out[i] ?? NaN) * 3, (out[i] ?? NaN) * 3 + 3)];
    }
    return ch >= 3 ? [out[i], out[i + 1], out[i + 2]] : [out[i], out[i], out[i]];
  };
  return { width, height, at, chunks };
}

/** A `/6` case document's text, its blocks written with case-grammar's line builders: `materials` (R12 rows),
 *  `acceptedWork` and `acceptedWorkFlags` (R16), `sources` (R1).
 *  @param {CaseTextOptions} [options] @returns {string} */
export function caseText({ caseId = "CASE-2026-0001", edition = 1, format = "bio-case-document/6", materials = [],
                           acceptedWork = null, acceptedWorkFlags = null, sources = null } = {}) {
  return ["---", `format: ${format}`, `case_id: ${caseId}`, `case_edition: ${edition}`,
    ...(sources ? sourceBlockLines(sources) : []),
    ...materialsLines(materials),
    ...(acceptedWork || acceptedWorkFlags ? acceptedWorkBlockLines({ rows: acceptedWork || [], flags: acceptedWorkFlags || [] }) : []),
    "---", "", "## Scope", "", "The question.", ""].join("\n");
}

/** The front matter of `caseText(opts)`, as the commit hands it on. @param {CaseTextOptions} [opts] */
export const caseFm = (opts) => parseFrontmatter(caseText(opts)).data;
