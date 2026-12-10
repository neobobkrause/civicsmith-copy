/* content R52 (fix round 6, G41; K4636, K4639, K4642, K4645): `cellsAt` THROUGH THE REAL EXTRACTION, on the walker's shape. A 1 MB CSV is read by `readHeld` (the
   write path `op=readheld` and the plane's ledger call) under the platform's single-value limit (`platform-sqlite.mjs`, TEST-SUPPORT #9's preload: run this
   file with `node --import <that file> --test`), its sheet's cells are held, not listed (`cells_held`), and a member's cited range is answered by `cellsAt` from the
   held file by `extraction.cellsOf`. The cells expected are the generator's own. Red by name until the providers merge (csv-reader, office-readers,
   reading-pipeline: the entry that emits `cells_held`; extraction: `cellsOf`); g41-cells.test.mjs is the same cases on a stand-in. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, bundle, bucket, doc, sha } from "../extraction/fixture.mjs";
import { registeredHomes } from "../provenance/fixtures.mjs";
import { contentOf } from "../../../src/content/index.mjs";
/** @import { MintAnswer } from "../../../src/content/index.mjs" */
/** @import { Cell } from "../../../src/content/notice.mjs" */
/** @import { Extent } from "../../../src/content/extent-core.mjs" */
/** @import { FreshStore } from "../extraction/fixture.mjs" */

/** What every answer of `cellsAt` holds: its cells, or null with a reason. @typedef {{readonly cells: readonly Cell[] | null}} CellsAtAnswer */

/** @param {MintAnswer} m @returns {string} the minted row's id */
const mintedId = (m) => {
  if (!("content_id" in m)) assert.fail(`expected a mint, got ${JSON.stringify(m)}`);
  return m.content_id;
};
/** @param {CellsAtAnswer} got @returns {readonly Cell[]} */
const cellsOf = (got) => {
  if (!got.cells) assert.fail(`expected cells, got ${JSON.stringify(got)}`);
  return got.cells;
};
/** The answer's `interpreted` rows, undefined where it names none. @param {CellsAtAnswer} got @returns {unknown} */
const interpretedIn = (got) => ("interpreted" in got ? got.interpreted : undefined);
/** The first row the answer names as interpreted. @param {CellsAtAnswer} got @returns {unknown} */
const fromRowIn = (got) => {
  const rows = interpretedIn(got);
  return typeof rows === "object" && rows !== null && "from_row" in rows ? rows.from_row : undefined;
};
/** The last row the answer names as interpreted. @param {CellsAtAnswer} got @returns {unknown} */
const toRowIn = (got) => {
  const rows = interpretedIn(got);
  return typeof rows === "object" && rows !== null && "to_row" in rows ? rows.to_row : undefined;
};
/** @param {CellsAtAnswer} got @returns {unknown} */
const truncatedIn = (got) => ("cells_truncated" in got ? got.cells_truncated : undefined);
/** @param {CellsAtAnswer} got @returns {unknown} */
const nextRowIn = (got) => ("next_row" in got ? got.next_row : undefined);
/** @param {CellsAtAnswer} got @returns {number} */
const nextRowOf = (got) => {
  const next = nextRowIn(got);
  if (typeof next !== "number") assert.fail(`expected a next_row, got ${JSON.stringify(next)}`);
  return next;
};
/** Line `r` (1-based) of the generator's lines. @param {string[]} lines @param {number} r @returns {string} */
const lineAt = (lines, r) => {
  const line = lines[r - 1];
  if (line === undefined) assert.fail(`no line ${r}`);
  return line;
};
/** A list, read element by element as values of no known kind. @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** An object read member by member. @param {unknown} v @returns {v is {readonly [member: string]: unknown}} */
const isRecord = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** The stored reading of capture `d`, which the read made. @param {FreshStore} w @param {string} d */
const readingAt = (w, d) => {
  const held = w.x.readingOf(d);
  if (!held || !held.reading) assert.fail(`expected a reading of ${d}`);
  return held.reading;
};
/** The reading's listed cells, by sheet. @param {FreshStore} w @param {string} d */
const listedCells = (w, d) => {
  const cells = readingAt(w, d).cells;
  if (!isRecord(cells)) assert.fail(`expected the reading's cells, got ${JSON.stringify(cells)}`);
  return cells;
};

/** @param {number} bytes @returns {string[]} */
const csv = (bytes) => {
  const rows = ["id,name,amount,note"];
  for (let n = 20, i = 0; n < bytes; i++) { const r = `${i},"name ${i}",${(i * 37) % 9973}.${i % 100},"council note ${i} budget line"`; rows.push(r); n += r.length + 1; }
  rows.push(`LASTROWMARK,"last name",1.00,"the final row of the sheet"`);
  return rows;
};
/** The generator's cell values of row `r` (1-based, the header is row 1): the four fields, none of which holds a comma.
 *  @param {string} line @returns {(string | undefined)[]} */
const fieldsOf = (line) => [...line.matchAll(/"([^"]*)"|([^,]+)/g)].map((m) => m[1] ?? m[2]);
const COLS = "ABCD";

/** @param {string[]} lines */
async function home(lines) {
  const evidence = bucket(), text = lines.join("\n") + "\n";
  const bytes = new TextEncoder().encode(text), d = sha(bytes);
  /* the capture's home is provenance's own: really promoted (its published fixture, K5044) */
  const homes = registeredHomes();
  const promoted = homes.register(d, { bundleId: "INFO-1", path: "table.csv", bytes: bytes.length, encoding: "binary" });
  assert.equal(promoted.ok, true, JSON.stringify(promoted).slice(0, 300));
  const w = fresh({ evidence, provenance: homes.provenance });
  bundle(w.s, "INFO-1");
  await evidence.put(`bio/captures/${d}`, bytes);
  const document = doc({ digest: d, bytes: bytes.length, ct: "text/csv", format: "csv", fromText: true });
  const provText = JSON.stringify({ documents: [document] });
  w.core.readFile = (b, p) => (b === "INFO-1" && p === "data/provenance.json" ? { text: provText, sha256: sha(provText) } : null);
  /* The read, to its end: the cursor loop `readHeld` answers `more` for. */
  let out = await w.x.readHeld({ sha: d, kind: "reading", storeName: "bio", env: {} });
  while (out && out.more) out = await w.x.readHeld({ sha: d, kind: "reading", storeName: "bio", env: {} });
  assert.deepEqual([out.ok, out.read], [true, true], JSON.stringify(out).slice(0, 300));
  const content = contentOf(w.ctx, { record: w.core, membership: w.membership, extraction: w.x,
                                    provenance: { capturesOf: () => [], onTestimony: () => ({ ok: true }),
                                                  versionChain: () => { throw new TypeError("this test reads no version chain"); } } });
  content.migrate();
  const cellsHeld = readingAt(w, d).cells_held;
  const sheet = isList(cellsHeld) ? cellsHeld[0] : undefined;
  /** @param {Extent} extent @returns {string} */
  const cite = (extent) => {
    const m = content.mint({ bundleId: "INFO-1", captureSha: d, extent: { ...extent, sheet }, mintedBy: "member:bo" });
    assert.equal(m.ok, true, JSON.stringify(m));
    return mintedId(m);
  };
  return { w, d, content, sheet, cite, lines };
}
/** @param {string[]} lines @param {number} from @param {number} to @param {number[]} [cols] */
const expectRows = (lines, from, to, cols = [1, 2, 3, 4]) => {
  /** @type {[string, string | undefined][]} */
  const out = [];
  for (let r = from; r <= to; r++) { const f = fieldsOf(lineAt(lines, r)); for (const c of cols) out.push([`${COLS[c - 1]}${r}`, f[c - 1]]); }
  return out;
};
/** @param {readonly Cell[]} cells */
const shape = (cells) => cells.map((c) => [c.source.cell, c.value]);

test("R52 (G41 a): the last rows of a 1 MB CSV's held sheet are answered from the held file, equal to the generator's cells, naming the rows interpreted", async () => {
  const { w, d, content, sheet, cite, lines } = await home(csv(1_048_576));
  assert.equal(typeof sheet, "string", "the reading names its sheet in cells_held (the sheet's cells are held, not listed)");
  if (typeof sheet !== "string") assert.fail("the reading names its sheet in cells_held");
  assert.equal(listedCells(w, d)[sheet], null);
  const n = lines.length;
  /** @type {CellsAtAnswer} */
  const got = await content.cellsAt(cite({ kind: "sheet-range", range: `A${n - 3}:D${n}` }));
  assert.deepEqual(shape(cellsOf(got)), expectRows(lines, n - 3, n));
  assert.deepEqual(interpretedIn(got), { sheet, from_row: n - 3, to_row: n });
  assert.equal(truncatedIn(got), undefined);
  assert.equal(cellsOf(got).at(-4)?.value, "LASTROWMARK");
});

test("R52 (G41 b): one cell of a 1 MB CSV's held sheet is one cell", async () => {
  const { content, cite, lines } = await home(csv(1_048_576));
  const n = lines.length;
  /** @type {CellsAtAnswer} */
  const got = await content.cellsAt(cite({ kind: "sheet-cell", cell: `D${n}` }));
  assert.deepEqual(shape(cellsOf(got)), expectRows(lines, n, n, [4]));
  /* K4647's numbering at its other end: row 1 is the sheet's first row (the header), column 1 is A. */
  /** @type {CellsAtAnswer} */
  const head = await content.cellsAt(cite({ kind: "sheet-range", range: "A1:B1" }));
  assert.deepEqual(shape(cellsOf(head)), expectRows(lines, 1, 1, [1, 2]));
  assert.deepEqual(fromRowIn(head), 1);
});

test("R52 (G41 b2): a column subset and a reversed-corner range of the held sheet answer exactly their cells", async () => {
  const { content, cite, lines } = await home(csv(1_048_576));
  const n = lines.length;
  /** @type {CellsAtAnswer} */
  const sub = await content.cellsAt(cite({ kind: "sheet-range", range: `B${n - 2}:C${n}` }));
  assert.deepEqual(shape(cellsOf(sub)), expectRows(lines, n - 2, n, [2, 3]));
  /** @type {CellsAtAnswer} */
  const rev = await content.cellsAt(cite({ kind: "sheet-range", range: `$C$${n}:b${n - 2}` }));
  assert.deepEqual(shape(cellsOf(rev)), shape(cellsOf(sub)));
});

test("R52 (G41 c): a small CSV lists its cells in the reading and `cellsAt` answers as before, with no `interpreted`", async () => {
  const lines = ["id,name,amount,note", `1,"a",2.50,"x"`, `2,"b",3.50,"y"`];
  const { w, content, sheet, d } = await home(lines);
  assert.equal(sheet, undefined, "a small sheet has no cells_held");
  assert.ok(readingAt(w, d).cells, "its cells are listed in the reading");
  const m = content.mint({ bundleId: "INFO-1", captureSha: d, extent: { kind: "sheet-range", sheet: Object.keys(listedCells(w, d))[0], range: "A2:D3" }, mintedBy: "member:bo" });
  assert.equal(m.ok, true, JSON.stringify(m));
  /** @type {CellsAtAnswer} */
  const got = await content.cellsAt(mintedId(m));
  assert.deepEqual(shape(cellsOf(got)), expectRows(lines, 2, 3));
  assert.equal("interpreted" in got, false);
});

test("R52 (G41 d): a range over the bound of one call (`CELLS_RANGE_MAX`) says `cells_truncated` and names `next_row`, with whole rows and no silent short list", async () => {
  const { content, cite, lines } = await home(csv(1_048_576));
  const n = lines.length;
  /** @type {CellsAtAnswer} */
  const got = await content.cellsAt(cite({ kind: "sheet-range", range: `A1:D${n}` }));
  assert.equal(truncatedIn(got), true);
  const next = nextRowIn(got);
  assert.ok(Number.isInteger(next) && typeof next === "number" && next > 1 && next <= n, `next_row ${String(next)}`);
  const nextRow = nextRowOf(got);
  assert.equal(cellsOf(got).length, (nextRow - 1) * 4, "whole rows, from the first up to the row before next_row");
  assert.deepEqual(toRowIn(got), nextRow - 1);
  assert.deepEqual(shape(cellsOf(got).slice(-4)), expectRows(lines, nextRow - 1, nextRow - 1));
});
