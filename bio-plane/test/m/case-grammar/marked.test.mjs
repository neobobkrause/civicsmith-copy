/* case-grammar at its interface, T40 (N798; DEC-185 (1); K2394): R12's `obscured_marked` on a `document` row carried
   as its copy, optional and flat, read back as `obscured: {copy, label, marked}`, an absent one read by the label; and
   R14's complete edition picking the copy line or the unmarked line by `marked`, then printing the label word for word
   when there is one, every earlier edition rendering byte for byte. Each clause with its negative controls (K874). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import * as CG from "../../../src/case-grammar/index.mjs";
import { doc, sha } from "./helpers.mjs";
import { caseFileFixture, editionInput, PHOTO, PHOTO_ROW, OBSCURED_LABEL, PLAIN_PHOTO, PLAIN_PHOTO_ROW, PLAIN_PHOTO_COPY_BYTES,
         PHOTO_COPY_BYTES, MEMBER_DOC, MEMBER_DOC_ROW, COPY_CLEANED_LABEL, MINUTES } from "./casefile-fixture.mjs";
/** @import { FrontMap, FrontList } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { MaterialRead } from "../../../src/case-grammar/materials.mjs" */
/** @import { FixtureOptions } from "./casefile-fixture.mjs" */

/** @param {string} text */
const fmOf = (text) => parseFrontmatter(text).data;
/** A `materials:` row of the parsed front matter, asserted a map or list (the grammar may answer null data).
 *  @param {FrontMap | null} fm @param {number} i @returns {FrontMap | FrontList} */
const fmRow = (fm, i) => { const list = fm?.materials; assert.ok(Array.isArray(list)); const r = list[i]; assert.ok(typeof r === "object" && r !== null); return r; };
/** The rows `materialsOf` reads, asserted read (it answers null for front matter it cannot read).
 *  @param {unknown} fm @returns {MaterialRead[]} */
const rowsOf = (fm) => { const read = CG.materialsOf(fm); assert.ok(read && read.materials, "the rows are read"); return read.materials; };
/** The row at `i`, asserted there. @param {readonly MaterialRead[]} rows @param {number} [i] @returns {MaterialRead} */
const at = (rows, i = 0) => { const r = rows[i]; assert.ok(r, `row ${i}`); return r; };
/** A row's carried copy, asserted read. @param {MaterialRead} r */
const obscuredOf = (r) => { assert.ok(r.obscured, `${String(r.ref)} is carried as its copy`); return r.obscured; };
/** The case document of a fixture's files, asserted there. @param {ReadonlyMap<string, string>} files @returns {string} */
const caseMdOf = (files) => { const t = files.get("case.md"); assert.ok(t !== undefined); return t; };
/* `case-carriage`'s `PUBLISHED_LABEL` (DEC-185 (1)), as handed: this module names no label of its own. */
const PUBLISHED_LABEL = "Published as a copy with none of the original's metadata; the group holds the original";
const COPY = sha(PHOTO_COPY_BYTES);
const PLAIN_COPY = sha(PLAIN_PHOTO_COPY_BYTES);
const UNMARKED = { ...PLAIN_PHOTO_ROW, obscured: { copy: PLAIN_COPY, label: PUBLISHED_LABEL, marked: false } };
const MARKED = { ...PHOTO_ROW, obscured: { copy: COPY, label: OBSCURED_LABEL, marked: true } };

/* ===== R12 ===== */

test("R12 (T40) obscured_marked is written flat after obscured_label when handed, and read back as obscured: {copy, label, marked}", () => {
  assert.equal(CG.MATERIAL_OBSCURED_MARKED_FIELD, "obscured_marked");
  const lines = CG.materialsLines([UNMARKED, MARKED]);
  assert.deepEqual(lines.filter((l) => l.includes("obscured")), [`    obscured_copy: "${PLAIN_COPY}"`, `    obscured_label: "${PUBLISHED_LABEL}"`,
    "    obscured_marked: false", `    obscured_copy: "${COPY}"`, `    obscured_label: "${OBSCURED_LABEL}"`, "    obscured_marked: true"]);
  for (const format of [CG.CASE_DOCUMENT_FORMAT, CG.CASE_DOCUMENT_FORMAT_V6]) {
    const text = doc(format, lines);
    assert.deepEqual(parseFrontmatter(text).findings, []);
    const fm = fmOf(text);
    assert.deepEqual(Object.keys(fmRow(fm, 0)), [...CG.MATERIAL_FIELDS, ...CG.MATERIAL_OBSCURED_FIELDS, CG.MATERIAL_OBSCURED_MARKED_FIELD], "one flat row");
    assert.deepEqual(rowsOf(fm).map((r) => r.obscured), [
      { copy: PLAIN_COPY, label: PUBLISHED_LABEL, marked: false, kind: null }, { copy: COPY, label: OBSCURED_LABEL, marked: true, kind: null }], format);
  }
  /* a marked copy with no label, as written */
  assert.deepEqual(at(rowsOf(fmOf(doc(CG.CASE_DOCUMENT_FORMAT, CG.materialsLines([{ ...PHOTO_ROW, obscured: { copy: COPY, label: null, marked: true } }])))))
    .obscured, { copy: COPY, label: null, marked: true, kind: null });
});

test("R12 (T40) negative controls: a row handed no marked (or one that is no boolean) is written byte for byte as before T40, and reads marked by its label: non-null marked, null unmarked; an observation row never states it; never throws", () => {
  for (const marked of [undefined, null, "true", 1]) {
    const lines = CG.materialsLines([{ ...PHOTO_ROW, obscured: { ...PHOTO_ROW.obscured, marked } }]);
    assert.deepEqual(lines, CG.materialsLines([PHOTO_ROW]), String(marked));
    assert.equal(lines.some((l) => l.includes("obscured_marked")), false);
  }
  const back = rowsOf(fmOf(doc(CG.CASE_DOCUMENT_FORMAT, CG.materialsLines([PHOTO_ROW, PLAIN_PHOTO_ROW, MEMBER_DOC_ROW]))));
  assert.deepEqual(back.map((r) => obscuredOf(r).marked), [true, false, true], "by the label");
  /* the written word wins over the label, either way */
  /** @param {unknown} v @param {string | null} label */
  const hand = (v, label) => obscuredOf(at(rowsOf({ format: CG.CASE_DOCUMENT_FORMAT, materials: [{ ref: PHOTO, kind: "document", obscured_copy: COPY,
    obscured_label: label, obscured_marked: v }] }))).marked;
  assert.deepEqual([hand(false, "L"), hand("false", "L"), hand(true, null), hand("true", null), hand("maybe", "L"), hand(7, null)],
                   [false, false, true, true, true, false]);
  /* an observation row is never carried as its copy */
  assert.equal(CG.materialsLines([{ ...UNMARKED, kind: "observation" }]).some((l) => l.includes("obscured")), false);
  assert.equal(at(rowsOf(fmOf(doc(CG.CASE_DOCUMENT_FORMAT, CG.materialsLines([{ ref: MINUTES, kind: "document", included: true }]))))).obscured, null);
  assert.doesNotThrow(() => CG.materialsLines([{ ...PHOTO_ROW, obscured: { copy: COPY, get marked() { throw new Error("boom"); } } }]));
  assert.doesNotThrow(() => CG.materialsOf({ format: CG.CASE_DOCUMENT_FORMAT, materials: [{ kind: "document", get obscured_marked() { throw new Error("boom"); } }] }));
});

/* ===== R14 ===== */

/** @param {string} s */
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
/** @param {string} html */
const materialsSection = (html) => html.slice(html.indexOf("<h2>3. "), html.indexOf("<h2>4. "));
/** @param {string} part */
const lis = (part) => [...part.slice(0, part.indexOf("</ul>")).matchAll(/<li>([^<]*)<\/li>/g)]
  .map((m) => { const li = m[1]; assert.ok(li !== undefined); return li; });
/** The fixture with one row's lines replaced by `row`'s.
 *  @param {FixtureOptions} opts @param {unknown} from @param {unknown} row @returns {string} */
function editionWith(opts, from, row) {
  const { manifest, files } = caseFileFixture({ ...opts, fileFormat: CG.CASE_FILE_FORMAT });
  const swapped = new Map(files);
  swapped.set("case.md", caseMdOf(files).replace(CG.materialsLines([from]).slice(1).join("\n"), CG.materialsLines([row]).slice(1).join("\n")));
  assert.notEqual(swapped.get("case.md"), files.get("case.md"));
  return CG.completeEditionOf(editionInput(manifest, swapped));
}
/** @param {string} html @param {string} ref */
const listing = (html, ref) => { const m = materialsSection(html); return lis(m.slice(m.indexOf(`<h3>${ref} (document)</h3>`))); };

test("R14 (T40) an unmarked photo's copy carrying a label is listed by the unmarked line, then its label word for word; a marked one by the copy line, then its label", () => {
  const html = editionWith({ plainPhoto: true }, PLAIN_PHOTO_ROW, UNMARKED);
  assert.deepEqual(listing(html, PLAIN_PHOTO).slice(3, 5), [esc(`${CG.OBSCURED_WORDS.unmarked}${PLAIN_COPY}`), esc(PUBLISHED_LABEL)]);
  assert.equal(materialsSection(html).includes(esc(CG.OBSCURED_WORDS.copy)), false, "never the copy line for an unmarked photo");
  const marked = editionWith({ photo: true }, PHOTO_ROW, MARKED);
  assert.deepEqual(listing(marked, PHOTO).slice(4, 6), [esc(`${CG.OBSCURED_WORDS.copy}${COPY}`), esc(OBSCURED_LABEL)]);
  /* marked, with no label: the copy line alone */
  const bare = editionWith({ photo: true }, PHOTO_ROW, { ...PHOTO_ROW, obscured: { copy: COPY, label: null, marked: true } });
  assert.deepEqual(listing(bare, PHOTO).slice(4, 6), [esc(`${CG.OBSCURED_WORDS.copy}${COPY}`), esc(CG.SENTENCES.reliesOn)]);
  /* the same case file gives the same bytes */
  assert.equal(editionWith({ plainPhoto: true }, PLAIN_PHOTO_ROW, UNMARKED), html);
});

test("R14 (T40) negative controls: an edition whose rows state no obscured_marked renders the bytes it rendered before T40; a marked word written as the label reads gives the same bytes; a cleaned member document keeps its cleaned line", () => {
  /* pinned before T40: a marked photo's edition (T38) and the editions stating no obscured (pre-T37 goldens) */
  const t37 = caseFileFixture({ photo: true, fileFormat: CG.CASE_FILE_FORMAT });
  assert.equal(createHash("sha256").update(CG.completeEditionOf(editionInput(t37.manifest, t37.files))).digest("hex"),
               "910634ae4b5ee876b270213a84d13eafa65e717db54d8360ff5b1449e2c53a35");
  const golden = /** @type {{v7: {html: string}}} the module's own pinned editions, decoded */ (JSON.parse(readFileSync(new URL("./complete-v7-pre-t37-golden.json", import.meta.url), "utf8")));
  const plain = caseFileFixture({});
  assert.equal(CG.completeEditionOf(editionInput(plain.manifest, plain.files)), golden.v7.html);
  /* stating marked as the label already reads it changes no rendered byte */
  const photos = caseFileFixture({ photo: true, plainPhoto: true, fileFormat: CG.CASE_FILE_FORMAT });
  const before = CG.completeEditionOf(editionInput(photos.manifest, photos.files));
  const both = new Map(photos.files);
  both.set("case.md", caseMdOf(photos.files)
    .replace(CG.materialsLines([PHOTO_ROW]).slice(1).join("\n"), CG.materialsLines([MARKED]).slice(1).join("\n"))
    .replace(CG.materialsLines([PLAIN_PHOTO_ROW]).slice(1).join("\n"), CG.materialsLines([{ ...PLAIN_PHOTO_ROW, obscured: { ...PLAIN_PHOTO_ROW.obscured, marked: false } }]).slice(1).join("\n")));
  assert.notEqual(both.get("case.md"), photos.files.get("case.md"));
  assert.equal(materialsSection(CG.completeEditionOf(editionInput(photos.manifest, both))), materialsSection(before));
  /* a label stated with marked false is never printed by the copy line; a cleaned document's line is chosen by its bytes */
  const doc = editionWith({ memberDoc: true }, MEMBER_DOC_ROW, { ...MEMBER_DOC_ROW, obscured: { ...MEMBER_DOC_ROW.obscured, marked: false } });
  const lines = listing(doc, MEMBER_DOC);
  assert.equal(lines.includes(esc(`${CG.OBSCURED_WORDS.cleaned}${MEMBER_DOC_ROW.obscured.copy}`)), true);
  assert.equal(lines.includes(esc(COPY_CLEANED_LABEL)), true);
  assert.equal(lines.some((l) => l.startsWith(esc(CG.OBSCURED_WORDS.unmarked))), false);
});

test("R14 (K2538; DEC-185 (1)) every material carried as its copy is printed with its copy's label and as travelling with the case, never as not included; a material not included and not carried as a copy still says so", () => {
  const { manifest, files } = caseFileFixture({ photo: true, plainPhoto: true, memberDoc: true, fileFormat: CG.CASE_FILE_FORMAT });
  const swapped = new Map(files);
  swapped.set("case.md", caseMdOf(files).replace(CG.materialsLines([PLAIN_PHOTO_ROW]).slice(1).join("\n"), CG.materialsLines([UNMARKED]).slice(1).join("\n")));
  const html = CG.completeEditionOf(editionInput(manifest, swapped));
  const notIncluded = /not included/i;
  /** @type {[string, string, string][]} each material: its ref, its label, its carried line */
  const carriedRows = [[PHOTO, OBSCURED_LABEL, CG.OBSCURED_WORDS.copy], [PLAIN_PHOTO, PUBLISHED_LABEL, CG.OBSCURED_WORDS.unmarked],
                       [MEMBER_DOC, COPY_CLEANED_LABEL, CG.OBSCURED_WORDS.cleaned]];
  for (const [ref, label, carried] of carriedRows) {
    const lines = listing(html, ref);
    assert.equal(lines.includes(esc(label)), true, `${ref}: its label, word for word`);
    assert.equal(lines.some((l) => l.startsWith(esc(carried))), true, `${ref}: carried, as its copy, with the case`);
    assert.equal(lines.some((l) => notIncluded.test(l) || l.includes(esc("Included whole"))), false, `${ref}: never "not included"`);
  }
  /* negative control: an observation that does not travel whole, and states no obscured, is still listed as not included */
  const mats = materialsSection(html);
  const obs = mats.slice(mats.indexOf("<h3>INFO-2026-0009-observation (observation)</h3>"));
  assert.equal(lis(obs).includes(esc("Not included: only its fingerprint, origin and archived copy travel.")), true);
  /* and no case-grammar output names a copy "NOT INCLUDED" */
  assert.equal(html.includes("NOT INCLUDED"), false);
});
