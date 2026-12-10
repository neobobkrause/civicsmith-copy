/* content: the extent grammar (R1–R10, R33), its catalogue rows (R38's C-45 share) and R40. Pure: no record. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import {
  CONTENT_EXTENT_KINDS, CONTENT_EXTENT_DOCUMENT_ONLY, canonicalExtent, describeExtent, contentIdFor, contentCitedAs,
  citationExtent, citationContentId, extentRelation, checkContentExtent, mintUndetermined, ENVELOPE_ITEM_KINDS,
  CONTENT_EXTENT_OWN_CHECKS, pageBoxesOf, unitChainKind, unitTargetOf,
} from "../../../src/content/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";

/** @import { Ctx, Container, Refusal } from "../../../src/content/extent-core.mjs" */
/** @import { Chain } from "../../../src/textchain.mjs" */

const H = "a".repeat(64);
/** @param {Ctx} [o] @returns {Ctx} */
const ctxOf = (o = {}) => ({ chain: [{ step: "layer", tier: 1 }], pageCount: null, container: {}, ...o });
/** @param {Refusal | null} r */
const code = (r) => (r ? r.code : null);
/** A refusal the grammar answered; no refusal fails the test. @param {Refusal | null} r @returns {Refusal} */
const refusalOf = (r) => {
  if (!r) assert.fail("expected a refusal, got none");
  return r;
};
/** A refusal's figure, a sentence; any other fails the test. @param {Refusal} r @returns {string} */
const detailOf = (r) => {
  if (typeof r.detail !== "string") assert.fail(`expected a detail sentence, got ${JSON.stringify(r.detail)}`);
  return r.detail;
};
/** @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const present = (v, what) => {
  if (v == null) assert.fail(`expected ${what}, got ${v}`);
  return v;
};

test("R1: exactly the eight kinds, envelope and doc-part are extents; dom is C-45.4; anything else, a missing field or a malformed value is C-45.3", () => {
  assert.deepEqual(Object.keys(CONTENT_EXTENT_KINDS).sort(),
    ["doc-para", "doc-part", "doc-table", "document", "envelope", "image", "pdf-page", "sheet-cell", "sheet-range", "slide-shape"]);
  const dom = checkContentExtent({ kind: "dom", selector: "p" }, ctxOf());
  assert.equal(code(dom), "CONTENT_EXTENT_NO_PRODUCER"); assert.equal(refusalOf(dom).check, "C-45.4");
  for (const bad of [null, "document", {}, { kind: "chapter" }, { kind: "pdf-page" }, { kind: "pdf-page", page: -1 },
                     { kind: "pdf-page", page: 0, rect: [0, 0, 1] }, { kind: "sheet-cell", sheet: "S" },
                     { kind: "sheet-cell", sheet: "S", cell: "1A" }, { kind: "doc-para", para: 1.5 },
                     { kind: "slide-shape", slide: 0 }, { kind: "sheet-range", sheet: "S", range: "A1:" },
                     { kind: "doc-table", table: -1 }, { kind: "image" }, { kind: "image", part: "xyz" },
                     { kind: "image", part: H, page: 0 }, { kind: "envelope", item: "comment", part: "p" },
                     { kind: "doc-part" }, { kind: "doc-part", part: 7 }, { kind: "doc-part", part: "", ref: "" }, { kind: "doc-part", ref: ["fn"] }]) {
    const r = checkContentExtent(bad, ctxOf());
    assert.equal(code(r), "CONTENT_EXTENT_UNREADABLE", JSON.stringify(bad));
    assert.equal(refusalOf(r).check, "C-45.3");
    assert.ok(refusalOf(r).translation && refusalOf(r).detail);
  }
  /* a malformed extent is never read as the whole document */
  assert.notEqual(checkContentExtent({ kind: "pdf-page", page: "x" }, ctxOf()), null);
  for (const good of [{ kind: "document" }, { kind: "pdf-page", page: 0 }, { kind: "sheet-cell", sheet: "S", cell: "B2" },
                      { kind: "slide-shape", slide: 1 }, { kind: "doc-para", para: 0 }, { kind: "sheet-range", sheet: "S", range: "A1:B2" },
                      { kind: "doc-table", table: 0 }, { kind: "image", part: H, cited_as: "bytes" }, { kind: "image", page: 0 },
                      { kind: "envelope", item: "comment", part: "word/comments.xml", n: 0 },
                      { kind: "doc-part", part: "word/footnotes.xml", ref: "fn:3" }, { kind: "doc-part", ref: "fn:3" }, { kind: "doc-part", part: "word/footnotes.xml" }])
    assert.equal(checkContentExtent(good, ctxOf()), null, JSON.stringify(good));
});

test("R2: one canonical form per extent (rect corners ordered, A1 $ and case removed, part lowercased, fixed field order); describeExtent keeps a caller's ref", () => {
  assert.equal(canonicalExtent({ kind: "pdf-page", page: 2, rect: [10, 20, 1, 2] }),
               canonicalExtent({ rect: [1, 2, 10, 20], page: 2, kind: "pdf-page", ref: "anything" }));
  assert.equal(canonicalExtent({ kind: "sheet-cell", sheet: "S", cell: "$b$14" }),
               canonicalExtent({ kind: "sheet-cell", sheet: "S", cell: "B14" }));
  assert.equal(canonicalExtent({ kind: "sheet-range", sheet: "S", range: "$C$10:a1" }),
               canonicalExtent({ kind: "sheet-range", sheet: "S", range: "A1:C10" }));
  assert.equal(canonicalExtent({ kind: "image", part: H.toUpperCase(), cited_as: "bytes" }),
               canonicalExtent({ kind: "image", part: H }));
  assert.equal(canonicalExtent({ kind: "document", page: 3 }), canonicalExtent({ kind: "document" }));
  assert.notEqual(canonicalExtent({ kind: "slide-shape", slide: 2, shape: 1 }), canonicalExtent({ kind: "slide-shape", slide: 2 }));
  assert.equal(describeExtent({ kind: "pdf-page", page: 0 }), "page 1");
  assert.equal(describeExtent({ kind: "pdf-page", page: 0, rect: [0, 0, 1, 1] }), "page 1, a region of it");
  assert.equal(describeExtent({ kind: "doc-para", para: 3 }), "¶4");
  assert.equal(describeExtent({ kind: "sheet-cell", sheet: "S", cell: "B2" }), "S!B2");
  assert.equal(describeExtent({ kind: "slide-shape", slide: 7, shape: 3 }), "slide 7");
  assert.equal(describeExtent({ kind: "document" }), word("content.why.whole_document"));
  assert.equal(describeExtent({ kind: "pdf-page", page: 0, ref: "  the top half  " }), "the top half");
  assert.equal(describeExtent({ kind: "document", ref: "   " }), word("content.why.whole_document"));
});

test("R3: the content id is SHA-256 over {v:1, capture_sha, canonical extent, canonical chain or null}; one passage under one chain has one id, another chain another", () => {
  const e = { kind: "pdf-page", page: 1 };
  /** @type {Chain} */
  const chain = [{ step: "layer", tier: 1 }];
  /* the canonical form, written out for the two shapes hashed here: an object of plain members, sorted by key, and a
     chain, a list of such objects */
  /** @param {{readonly [member: string]: unknown}} o @returns {string} */
  const canon = (o) => `{${Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, x]) => `${JSON.stringify(k)}:${JSON.stringify(x)}`).join(",")}}`;
  /** @param {Chain} c @returns {string} */
  const canonChain = (c) => `[${c.map(canon).join(",")}]`;
  const want = createHash("sha256").update(canon({ v: 1, capture_sha: "c", extent: canonicalExtent(e), chain: canonChain(chain) })).digest("hex");
  assert.equal(contentIdFor("c", e, chain), want);
  assert.equal(contentIdFor("c", { ...e, ref: "x" }, chain), want, "the human form is not in the address");
  assert.notEqual(contentIdFor("c", e, [{ step: "ocr", engine: "t" }]), want);
  assert.notEqual(contentIdFor("c", e, null), contentIdFor("c", e, []), "a null chain is not an empty one");
  assert.match(contentIdFor("c", e, null), /^[0-9a-f]{64}$/);
});

test("R4: cited_as is bytes for an image (never undetermined), text otherwise, envelope for an envelope item", () => {
  assert.equal(contentCitedAs({ kind: "image", part: H }), "bytes");
  assert.equal(contentCitedAs({ kind: "image", page: 0, cited_as: "text" }), "text");
  for (const k of ["document", "pdf-page", "sheet-cell", "doc-para", "slide-shape", "sheet-range", "doc-table"])
    assert.equal(contentCitedAs({ kind: k }), "text");
  assert.equal(contentCitedAs({ kind: "envelope" }), "envelope");
  assert.equal(code(checkContentExtent({ kind: "doc-para", para: 0, cited_as: "bytes" }, ctxOf())), "CONTENT_EXTENT_UNREADABLE");
});

test("R5: a citation naming no part is document; citationContentId answers a 64-hex id, else null", () => {
  assert.deepEqual(citationExtent({ target: "INFO-1" }), { kind: "document" });
  assert.deepEqual(citationExtent({ target: "INFO-1", extent_kind: "" }), { kind: "document" });
  assert.deepEqual(citationExtent({ target: "INFO-1", extent_kind: "pdf-page", extent_page: 3 }), { kind: "pdf-page", page: 3 });
  assert.deepEqual(citationExtent({ target: "INFO-1", extent: { kind: "doc-para", para: 2 } }), { kind: "doc-para", para: 2 });
  assert.equal(citationContentId({ content_id: ` ${H} ` }), H);
  for (const v of [undefined, null, "", "abc", H.toUpperCase(), 7]) assert.equal(citationContentId({ content_id: v }), null);
});

test("R6: extentRelation answers same, narrower, wider, disjoint or unreadable", () => {
  /** @param {number} page @param {number[]} [rect] */
  const P = (page, rect) => ({ kind: "pdf-page", page, ...(rect ? { rect } : {}) });
  assert.equal(extentRelation(P(1), P(1)), "same");
  assert.equal(extentRelation({ kind: "document" }, P(1)), "narrower");
  assert.equal(extentRelation(P(1), { kind: "document" }), "wider");
  assert.equal(extentRelation(P(1), P(1, [0, 0, 5, 5])), "narrower");
  assert.equal(extentRelation(P(1, [0, 0, 10, 10]), P(1, [1, 1, 5, 5])), "narrower");
  assert.equal(extentRelation(P(1, [1, 1, 5, 5]), P(1, [0, 0, 10, 10])), "wider");
  assert.equal(extentRelation(P(1, [0, 0, 5, 5]), P(1, [4, 4, 9, 9])), "disjoint");
  assert.equal(extentRelation(P(1), P(2)), "disjoint");
  assert.equal(extentRelation(P(1), { kind: "doc-para", para: 1 }), "disjoint");
  assert.equal(extentRelation({ kind: "doc-para", para: 1 }, { kind: "doc-para", para: 1, run: 2 }), "narrower");
  assert.equal(extentRelation({ kind: "slide-shape", slide: 2 }, { kind: "slide-shape", slide: 2, shape: 0 }), "narrower");
  assert.equal(extentRelation({ kind: "sheet-cell", sheet: "S" }, { kind: "sheet-cell", sheet: "S", cell: "A1" }), "narrower");
  assert.equal(extentRelation({ kind: "dom" }, P(1)), "unreadable");
  assert.equal(extentRelation(null, P(1)), "unreadable");
  assert.equal(extentRelation({ kind: "pdf-page" }, P(1, [0, 0, 1, 1])), "unreadable", "a coarse field missing");
  const env = { kind: "envelope", item: "comment", part: "word/comments.xml", n: 0 };
  assert.equal(extentRelation(env, { ...env }), "same");
  assert.equal(extentRelation({ kind: "document" }, env), "narrower");
  assert.equal(extentRelation(env, { ...env, n: 1 }), "disjoint");
});

test("R6: extentRelation relates a sheet's cells and ranges, and a table's cells, by the cells they name (N759)", () => {
  /** @param {unknown} cell @param {string} [sheet] */
  const C = (cell, sheet = "S") => ({ kind: "sheet-cell", sheet, ...(cell === undefined ? {} : { cell }) });
  /** @param {unknown} range @param {string} [sheet] */
  const R = (range, sheet = "S") => ({ kind: "sheet-range", sheet, range });
  /** @param {number} table @param {unknown} [cell] */
  const T = (table, cell) => ({ kind: "doc-table", table, ...(cell === undefined ? {} : { cell }) });
  /** @param {unknown} outer @param {unknown} inner @param {string} rel @param {string} back */
  const both = (outer, inner, rel, back) => {
    assert.equal(extentRelation(outer, inner), rel, `${JSON.stringify(outer)} / ${JSON.stringify(inner)}`);
    assert.equal(extentRelation(inner, outer), back, `${JSON.stringify(inner)} / ${JSON.stringify(outer)}`);
  };
  /* a cell inside a range: narrower, and the range wider; every corner and the inside, $ and case read away */
  for (const cell of ["B2", "B10", "D2", "D10", "C5", "$c$5", "d10"]) both(R("B2:D10"), C(cell), "narrower", "wider");
  both(R("D10:B2"), C("C5"), "narrower", "wider");
  /* a cell outside the range, by a row or a column, or on another sheet: disjoint */
  for (const cell of ["A5", "E5", "C1", "C11", "A1", "Z99"]) both(R("B2:D10"), C(cell), "disjoint", "disjoint");
  both(R("B2:D10"), C("C5", "T"), "disjoint", "disjoint");
  /* a cell and its one-cell range name one place */
  both(R("C5:C5"), C("C5"), "same", "same");
  both(R("C5"), C("$C$5"), "same", "same");
  /* two ranges: same, narrower, wider, disjoint (apart, or overlapping with neither inside the other) */
  both(R("B2:D10"), R("$D$10:b2"), "same", "same");
  both(R("A1:Z100"), R("B2:D10"), "narrower", "wider");
  both(R("B2:D10"), R("B2:D9"), "narrower", "wider");
  both(R("B2:D10"), R("C1:C10"), "disjoint", "disjoint");
  both(R("B2:D10"), R("E1:F4"), "disjoint", "disjoint");
  both(R("B2:D10"), R("C5:E12"), "disjoint", "disjoint");
  both(R("B2:D10", "S"), R("B2:D10", "T"), "disjoint", "disjoint");
  /* the whole sheet holds every cell and range on it */
  both(C(undefined), R("B2:D10"), "narrower", "wider");
  both(C(undefined), C("B2"), "narrower", "wider");
  both(C(undefined, "T"), R("B2:D10"), "disjoint", "disjoint");
  /* a table's cell inside its table: narrower; another cell or another table: disjoint; the same: same */
  both(T(0), T(0, "B3"), "narrower", "wider");
  both(T(0, "B3"), T(0, "$b$3"), "same", "same");
  both(T(0), T(0), "same", "same");
  both(T(0, "B3"), T(0, "B4"), "disjoint", "disjoint");
  both(T(0), T(1, "B3"), "disjoint", "disjoint");
  /* a table and a sheet are different documents' grids: disjoint; the document holds them all */
  both(T(0, "B3"), C("B3"), "disjoint", "disjoint");
  both(T(0), R("A1:C3"), "disjoint", "disjoint");
  for (const e of [C("B3"), R("A1:C3"), T(0), T(0, "B3")]) both({ kind: "document" }, e, "narrower", "wider");
  /* a missing coarse field, or a cell or range present and unreadable, is unreadable, never narrower */
  for (const bad of [{ kind: "sheet-range", range: "A1:B2" }, { kind: "sheet-cell", cell: "A1" }, R("A1:"), R(undefined),
                     C("1A"), C(7), { kind: "doc-table", cell: "A1" }, T(-1), T(0, "B"), T(0, 3)]) {
    const grid = bad.kind === "doc-table" ? [T(0), T(0, "B3")] : [R("A1:Z100"), C("B3"), C(undefined)];
    for (const ok of grid) both(ok, bad, "unreadable", "unreadable");
  }
});

test("R7: checkContentExtent refuses what the context bounds, with the figure in detail (C-45.1, C-45.2, C-45.11, C-45.12)", () => {
  /** @param {unknown} e @param {Ctx} c */
  const out = (e, c) => { const r = checkContentExtent(e, ctxOf(c)); assert.equal(code(r), "CONTENT_EXTENT_OUT_OF_RANGE", JSON.stringify(e)); assert.equal(refusalOf(r).check, "C-45.1"); return refusalOf(r); };
  assert.match(detailOf(out({ kind: "pdf-page", page: 3 }, { pageCount: 3 })), /3 page/);
  out({ kind: "sheet-cell", sheet: "Nope", cell: "A1" }, { container: { sheets: [{ name: "S", rows: 10, cols: 5 }] } });
  assert.match(detailOf(out({ kind: "sheet-cell", sheet: "S", cell: "A11" }, { container: { sheets: [{ name: "S", rows: 10, cols: 5 }] } })), /10 row/);
  /* the sheet as the record holds it, its used range beside its grid */
  const usedSheet = { name: "S", rows: 10, cols: 5, usedRows: 2 };
  assert.equal(checkContentExtent({ kind: "sheet-cell", sheet: "S", cell: "A10" },
    ctxOf({ container: { sheets: [usedSheet] } })), null, "an empty cell exists: the grid, never the used range");
  out({ kind: "doc-para", para: 4 }, { container: { paragraphs: 4 } });
  out({ kind: "slide-shape", slide: 3 }, { container: { slides: [{ shapes: 2 }, { shapes: 2 }] } });
  out({ kind: "slide-shape", slide: 1, shape: 2 }, { container: { slides: [{ shapes: 2 }] } });
  out({ kind: "doc-table", table: 1 }, { container: { tables: [{ rows: 2, cols: 2 }] } });
  out({ kind: "image", part: H, cited_as: "bytes" }, { container: { office: true, images: [{ part: "b".repeat(64) }] } });
  const nc = checkContentExtent({ kind: "pdf-page", page: 0 }, { chain: null, pageCount: 2, container: {} });
  assert.equal(code(nc), "CONTENT_EXTENT_NO_CHAIN"); assert.equal(refusalOf(nc).check, "C-45.2");
  assert.equal(checkContentExtent({ kind: "document" }, { chain: null, pageCount: 2, container: {} }), null, "a whole document needs no chain");
  const notc = checkContentExtent({ kind: "image", part: H, cited_as: "bytes" }, ctxOf({ container: { office: false, format: "pdf" } }));
  assert.equal(code(notc), "CONTENT_EXTENT_NOT_A_CONTAINER"); assert.equal(refusalOf(notc).check, "C-45.11");
  const unp = checkContentExtent({ kind: "image", page: 0, rect: [0, 0, 1, 1] },
    ctxOf({ pageCount: 2, container: { container_name: "pdf", images: [{ page: 1, rect: [0, 0, 1, 1] }] } }));
  assert.equal(code(unp), "CONTENT_EXTENT_NO_IMAGE_PAINTED"); assert.equal(refusalOf(unp).check, "C-45.12");
  /* A bound the context does not hold is not a refusal. */
  for (const e of [{ kind: "pdf-page", page: 99 }, { kind: "sheet-cell", sheet: "Any", cell: "ZZ9" }, { kind: "doc-para", para: 99 },
                   { kind: "slide-shape", slide: 99 }, { kind: "doc-table", table: 99 }])
    assert.equal(checkContentExtent(e, ctxOf()), null, JSON.stringify(e));
  /* the catalogue's document-only pass skips every record arm */
  assert.equal(checkContentExtent({ kind: "pdf-page", page: 99 }, CONTENT_EXTENT_DOCUMENT_ONLY), null);
});

test("R7 (K665): an embedded image part cited as text is C-45.2 even over a capture that has a chain; the same part cited as bytes is admitted", () => {
  const c = ctxOf({ chain: [{ step: "layer", tier: 1 }], container: { office: true, images: [{ part: H }] } });
  const r = checkContentExtent({ kind: "image", part: H, cited_as: "text" }, c);
  assert.equal(code(r), "CONTENT_EXTENT_NO_CHAIN"); assert.equal(refusalOf(r).check, "C-45.2");
  assert.ok(refusalOf(r).translation && refusalOf(r).detail);
  assert.equal(checkContentExtent({ kind: "image", part: H, cited_as: "bytes" }, c), null, "the negative control: bytes");
  assert.equal(checkContentExtent({ kind: "image", part: H }, c), null, "an image part is bytes by default (R4)");
});

test("R8: an extent admitted without its bound held answers exactly one undetermined {level, why}", () => {
  const u1 = present(mintUndetermined({ kind: "image", part: H, cited_as: "bytes" }, ctxOf({ container: { office: null, kind_why: "unknown kind" } })), "an undetermined statement");
  assert.deepEqual(Object.keys(u1).sort(), ["level", "why"]); assert.equal(u1.level, "container_kind");
  assert.equal(present(mintUndetermined({ kind: "image", part: H, cited_as: "bytes" }, ctxOf({ container: { office: true } })), "an undetermined statement").level, "image_list");
  assert.equal(present(mintUndetermined({ kind: "image", page: 0 }, ctxOf({ container: { page_images_why: "no list held" } })), "an undetermined statement").level, "page_images");
  assert.equal(present(mintUndetermined({ kind: "pdf-page", page: 0, rect: [0, 0, 1, 1] }, ctxOf({ pageCount: 2, pageBoxes: null })), "an undetermined statement").level, "page_box");
  assert.equal(mintUndetermined({ kind: "pdf-page", page: 0 }, ctxOf({ pageCount: 2 })), null, "page set held, no rect: nothing unheld");
  assert.equal(mintUndetermined({ kind: "image", part: H, cited_as: "bytes" }, ctxOf({ container: { office: true, images: [] } })), null);
  /* every other bound R7 skips because the context does not hold it is stated, one level, naming what was not held */
  /** @param {unknown} e @param {Ctx} c */
  const lvl = (e, c) => { const u = mintUndetermined(e, ctxOf(c)); if (u) assert.deepEqual(Object.keys(u).sort(), ["level", "why"]); return u && u.level; };
  /** @type {Container} */
  const grid = { sheets: [{ name: "S", rows: 10, cols: 5 }, { name: "O", rows: null, cols: null }] };
  /** @type {Array<[unknown, Ctx, string | null]>} */
  const cases = [
    [{ kind: "pdf-page", page: 0 }, {}, "page_set"], [{ kind: "pdf-page", page: 0 }, { pageCount: 1 }, null],
    [{ kind: "pdf-page", page: 0, rect: [0, 0, 1, 1] }, {}, "page_set"],
    [{ kind: "image", page: 0 }, { container: { container_name: "pdf", images: [] } }, "page_set"],
    [{ kind: "sheet-cell", sheet: "S", cell: "A1" }, {}, "sheet_list"], [{ kind: "sheet-cell", sheet: "S", cell: "A1" }, { container: grid }, null],
    [{ kind: "sheet-cell", sheet: "O", cell: "A1" }, { container: grid }, "sheet_grid"],
    [{ kind: "sheet-range", sheet: "O", range: "A1:B2" }, { container: grid }, "sheet_grid"],
    [{ kind: "sheet-range", sheet: "S", range: "A1:B2" }, { container: grid }, null],
    [{ kind: "doc-para", para: 0 }, {}, "paragraph_count"], [{ kind: "doc-para", para: 0 }, { container: { paragraphs: 3 } }, null],
    [{ kind: "slide-shape", slide: 1 }, {}, "slide_list"], [{ kind: "slide-shape", slide: 1 }, { container: { slides: [{ shapes: null }] } }, null],
    [{ kind: "slide-shape", slide: 1, shape: 0 }, { container: { slides: [{ shapes: null }] } }, "shape_count"],
    [{ kind: "slide-shape", slide: 1, shape: 0 }, { container: { slides: [{ shapes: 2 }] } }, null],
    [{ kind: "doc-table", table: 0 }, {}, "table_list"], [{ kind: "doc-table", table: 0 }, { container: { tables: [{ rows: 2, cols: 2 }] } }, null],
    [{ kind: "doc-table", table: 0, cell: "A1" }, { container: { tables: [{}] } }, "table_grid"],
    [{ kind: "envelope", item: "comment", part: "word/comments.xml", n: 0, at: { kind: "doc-para", para: 1 } }, {}, "paragraph_count"],
    [{ kind: "envelope", item: "comment", part: "word/comments.xml", n: 0, at: { kind: "doc-para", para: 1 } }, { container: { paragraphs: 3 } }, "envelope_items"],
    [{ kind: "document" }, {}, null],
  ];
  for (const [e, c, want] of cases) assert.equal(lvl(e, c), want, JSON.stringify([e, c]));
  assert.match(present(mintUndetermined({ kind: "sheet-cell", sheet: "O", cell: "A1" }, ctxOf({ container: grid })), "an undetermined statement").why, /grid for sheet 'O'/);
  /* the catalogue's document-only pass states nothing */
  assert.equal(mintUndetermined({ kind: "doc-para", para: 0 }, CONTENT_EXTENT_DOCUMENT_ONLY), null);
});

test("R9: a pdf-page rect is bounded by its page's MediaBox, refused C-45.1 naming the box; no box held is undetermined, stated", () => {
  const boxes = { boxes: [{ media_box: [0, 0, 612, 792], rotate: 90 }, { media_box: [0, 0, 100, 100] }], of_page: [0, 1, null] };
  const c = ctxOf({ pageCount: 3, pageBoxes: boxes });
  const off = checkContentExtent({ kind: "pdf-page", page: 0, rect: [0, 0, 999999, 999999] }, c);
  assert.equal(code(off), "CONTENT_EXTENT_OUT_OF_RANGE");
  assert.match(detailOf(refusalOf(off)), /MediaBox \[0, 0, 612, 792\]/); assert.match(detailOf(refusalOf(off)), /rotated 90/);
  assert.equal(code(checkContentExtent({ kind: "pdf-page", page: 1, rect: [50, 50, 101, 60] }, c)), "CONTENT_EXTENT_OUT_OF_RANGE", "overlapping is off the page");
  assert.equal(checkContentExtent({ kind: "pdf-page", page: 0, rect: [612.0005, 0, 0, 792] }, c), null, "flush to 0.001 pt");
  assert.equal(checkContentExtent({ kind: "pdf-page", page: 1, rect: [10, 10, 20, 20] }, c), null);
  assert.equal(checkContentExtent({ kind: "pdf-page", page: 2, rect: [0, 0, 9e9, 9e9] }, c), null, "no box for that page: admitted");
  assert.match(present(mintUndetermined({ kind: "pdf-page", page: 2, rect: [0, 0, 1, 1] }, c), "an undetermined statement").why, /MediaBox for page 2/);
  assert.equal(mintUndetermined({ kind: "pdf-page", page: 1, rect: [0, 0, 1, 1] }, c), null);
  assert.equal(pageBoxesOf({ boxes: [{ media_box: [0, 0, 0, 5] }], of_page: [0] }), null, "a box enclosing no area makes the whole list unheld");
  assert.equal(checkContentExtent({ kind: "pdf-page", page: 0, rect: [0, 0, 9e9, 9e9] }, CONTENT_EXTENT_DOCUMENT_ONLY), null);
});

test("R10: a rect states its space; only user space is addressed, and any other is refused C-45.13, never read as user space", () => {
  for (const kind of ["pdf-page", "image"]) {
    const r = checkContentExtent({ kind, page: 0, rect: [0, 0, 5, 5], space: "image-px" }, ctxOf({ pageCount: 1 }));
    assert.equal(code(r), "CONTENT_EXTENT_NOT_USER_SPACE"); assert.equal(refusalOf(r).check, "C-45.13");
    assert.equal(refusalOf(r).translation, CONTENT_EXTENT_OWN_CHECKS.CONTENT_EXTENT_NOT_USER_SPACE.translation);
  }
  assert.equal(checkContentExtent({ kind: "pdf-page", page: 0, rect: [0, 0, 5, 5], space: "user" }, ctxOf()), null);
  assert.equal(canonicalExtent({ kind: "pdf-page", page: 0, rect: [0, 0, 5, 5], space: "user" }),
               canonicalExtent({ kind: "pdf-page", page: 0, rect: [0, 0, 5, 5] }), "unstated is user space: one address");
  assert.deepEqual(citationExtent({ target: "INFO-1", extent_kind: "pdf-page", extent_page: 0, extent_rect: [0, 0, 1, 1], extent_space: "image-px" }).space, "image-px");
  assert.equal(extentRelation({ kind: "pdf-page", page: 0, rect: [0, 0, 9, 9] }, { kind: "pdf-page", page: 0, rect: [1, 1, 2, 2], space: "image-px" }), "unreadable");
  /* N252: the space is read by text-chain's rectSpace (its R87): a space that is not a non-empty string is unreadable,
     refused C-45.13 and unreadable to the relation, never read as user space; null is unstated, user space */
  for (const space of ["", "  ", 0, 7, true, {}, ["user"]]) {
    const e = { kind: "pdf-page", page: 0, rect: [0, 0, 5, 5], space };
    assert.equal(code(checkContentExtent(e, ctxOf({ pageCount: 1 }))), "CONTENT_EXTENT_NOT_USER_SPACE", JSON.stringify(space));
    assert.equal(extentRelation({ kind: "pdf-page", page: 0 }, e), "unreadable", JSON.stringify(space));
  }
  assert.equal(checkContentExtent({ kind: "image", page: 0, rect: [0, 0, 5, 5], space: null }, ctxOf({ pageCount: 1 })), null);
  assert.equal(extentRelation({ kind: "pdf-page", page: 0 }, { kind: "pdf-page", page: 0, rect: [0, 0, 5, 5], space: null }), "narrower");
});

test("R33: an office document's envelope items are citable through an envelope extent, never as the body", () => {
  assert.deepEqual(Object.keys(ENVELOPE_ITEM_KINDS).sort(), ["comment", "core-property", "speaker-note", "tracked-change"]);
  const c = ctxOf({ container: { paragraphs: 5 } });
  const ok = { kind: "envelope", item: "comment", part: "word/comments.xml", at: { kind: "doc-para", para: 2 }, n: 0 };
  assert.equal(checkContentExtent(ok, c), null);
  assert.equal(checkContentExtent({ kind: "envelope", item: "core-property", part: "docProps/core.xml", name: "creator", n: 0 }, c), null);
  /** @param {unknown} e */
  const bad = (e) => assert.equal(code(checkContentExtent(e, c)), "CONTENT_EXTENT_UNREADABLE", JSON.stringify(e));
  bad({ ...ok, item: "formula" });
  bad({ ...ok, part: "" });
  bad({ ...ok, n: -1 });
  bad({ kind: "envelope", item: "core-property", part: "docProps/core.xml", n: 0 });
  bad({ ...ok, at: { kind: "sheet-cell", sheet: "S", cell: "A1" } });
  bad({ ...ok, cited_as: "text" });
  bad({ kind: "doc-para", para: 1, cited_as: "envelope" });
  assert.equal(code(checkContentExtent({ ...ok, at: { kind: "doc-para", para: 9 } }, c)), "CONTENT_EXTENT_OUT_OF_RANGE", "its anchor is an address");
  assert.equal(code(checkContentExtent(ok, { chain: null, pageCount: null, container: {} })), "CONTENT_EXTENT_NO_CHAIN");
  assert.match(describeExtent(ok), /^envelope: a comment at ¶3$/);
  assert.equal(contentCitedAs(ok), "envelope");
  assert.notEqual(canonicalExtent(ok), canonicalExtent({ ...ok, n: 1 }), "two comments on one paragraph are two items");
  assert.notEqual(contentIdFor("c", ok, null), contentIdFor("c", { ...ok, item: "tracked-change" }, null));
  assert.match(present(canonicalExtent(ok), "a canonical form"), /"cited_as":"envelope"/);
});

test("R14: a unit's chain kind is how its extent was read: the page's covering steps, mixed where they differ", () => {
  const MIXED = [
    { step: "layer", tier: 1, extent: { kind: "pages", pages: [0, 1] } },
    { step: "pixels", tier: 3, cap: "C", extent: { kind: "pages", pages: [2] } },
    { step: "ocr", engine: "t", version: "5", tier: 3, cap: "C", extent: { kind: "pages", pages: [2] } },
  ];
  assert.equal(unitChainKind(MIXED, unitTargetOf({ kind: "pdf-page", page: 0 })), "layer");
  assert.equal(unitChainKind(MIXED, unitTargetOf({ kind: "pdf-page", page: 2 })), "ocr");
  assert.equal(unitChainKind(MIXED, unitTargetOf({ kind: "document" })), "mixed", "a whole-document unit of a mixed document");
  assert.equal(unitChainKind([{ step: "layer", tier: 1 }, { step: "ocr", engine: "t" }], unitTargetOf({ kind: "document" })), "ocr");
  assert.equal(unitChainKind(null, null), null);
  assert.equal(unitChainKind(MIXED, unitTargetOf({ kind: "pdf-page", page: 7 })), null, "no step covers the page");
  assert.equal(unitChainKind([{ step: "typed", member: "m", text_sha256: "x" }], null), "typed");
});

test("R40: no place is named in this module's behaviour or outward text", () => {
  const dir = fileURLToPath(new URL("../../../src/content/", import.meta.url));
  for (const f of readdirSync(dir)) {
    const text = readFileSync(dir + f, "utf8");
    assert.doesNotMatch(text, /\b(Oakland|Alameda|Berkeley|California)\b/i, f);
  }
});
