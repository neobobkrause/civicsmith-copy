/* pdf-reader's published fixtures: the answers its users read, made by this module's real code when a test calls them,
 * never stored. Each export is named for the answer it gives, so a user's test says which answer it means. */
import { extractPdfStructure, extractPdfRange, openPdfRange } from "../../../src/pdfstructure.mjs";
import { FONT_OBJS, FONTS, merged } from "./pdf.mjs";
import { indexed } from "./indexed.mjs";

/** @import { PdfStructure } from "../../../src/pdfstructure.mjs" */

/* The 16 MiB file of small objects (R37, R41, R42), offered here for other modules' tests and probes. */
export { smallObjectsPdf, smallObjectsShapeOf, SMALL_OBJECTS_BYTES, TEXT_LINE } from "./smallobjects.mjs";
/** @typedef {import("./smallobjects.mjs").SmallObjectsShape} SmallObjectsShape the two shapes of the file of small objects: text annotations, or a tagged structure tree */

/** The answer to bytes that are not a PDF: `extractPdfStructure` of the text "not a pdf" (R1, NOT_A_PDF).
 * @returns {Promise<PdfStructure>} */
export async function notAPdf() {
  return extractPdfStructure(new TextEncoder().encode("not a pdf"));
}

/* R50: a 30-page file with a cross-reference table, intact, with its `startxref` damaged, and cut at 70 percent. */
const PAGES_OF_FILE = 30;
/** @returns {Uint8Array} */
function pagesOfFile() {
  const objs = merged({ 1: "<< /Type /Catalog /Pages 2 0 R >>" }, FONT_OBJS);
  /** @type {string[]} */
  const kids = [];
  for (let i = 0; i < PAGES_OF_FILE; i++) {
    const pn = 100 + 2 * i;
    kids.push(`${pn} 0 R`);
    objs[pn] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << ${FONTS} >> /Contents ${pn + 1} 0 R >>`;
    objs[pn + 1] = { data: `BT /F1 12 Tf 40 700 Td (PAGE${String(i + 1).padStart(2, "0")}) Tj ET` };
  }
  objs[2] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${PAGES_OF_FILE} >>`;
  return indexed(objs, { xref: "table" });
}

/**
 * @typedef {Object} RangedNotesFiles the three files R50 reads
 * @property {Uint8Array} intact
 * @property {Uint8Array} damaged its `startxref` pointing nowhere
 * @property {Uint8Array} cut the first 70 percent of `intact`
 */
/** The three files R50 reads, made fresh: `intact`, `damaged` (its `startxref` pointing nowhere), `cut` (the first 70 percent).
 * @returns {RangedNotesFiles} */
export function rangedNotesFiles() {
  const intact = pagesOfFile();
  const text = Buffer.from(intact).toString("latin1");
  const damaged = new Uint8Array(Buffer.from(text.replace(/startxref\n\d+/, "startxref\n7"), "latin1"));
  return { intact, damaged, cut: intact.subarray(0, Math.floor(intact.length * 0.7)) };
}

/**
 * @typedef {Object} FileNotes the `notes` of each reading of one file (R50)
 * @property {string[]} whole `extractPdfStructure`'s
 * @property {string[]} open `openPdfRange`'s
 * @property {string[][]} ranges the two `range` calls' of the same open: pages 0-9, then 10-19
 * @property {string[]} direct `extractPdfRange`'s for pages 0-9
 */
/**
 * @typedef {Object} RangedNotes R50: the notes of each of the three files
 * @property {FileNotes} intact
 * @property {FileNotes} damaged
 * @property {FileNotes} cut
 */

/** The notes of each reading of one file; a file the module refuses is no file of this fixture.
 * @param {string} name
 * @param {Uint8Array} bytes
 * @returns {Promise<FileNotes>} */
async function notesOfFile(name, bytes) {
  const whole = await extractPdfStructure(bytes);
  const opened = await openPdfRange(bytes);
  if (!whole.ok || !opened.ok) throw new Error(`rangedNotes: the ${name} file was refused`);
  const first = await opened.range({ from: 0, count: 10 });
  const second = await opened.range({ from: 10, count: 10 });
  const direct = await extractPdfRange(bytes, { from: 0, count: 10 });
  if (!direct.ok) throw new Error(`rangedNotes: the ${name} file was refused`);
  return { whole: whole.notes, open: opened.notes, ranges: [first.notes, second.notes], direct: direct.notes };
}

/** R50: for each of the three files, the real answers a ranged read gives: `whole` (`extractPdfStructure`'s `notes`), `open`
 *  (`openPdfRange`'s `notes`), `ranges` (the `notes` of `range` for pages 0-9 then 10-19 of the same open), and `direct`
 *  (the `notes` of `extractPdfRange` for pages 0-9).
 * @returns {Promise<RangedNotes>} */
export async function rangedNotes() {
  const files = rangedNotesFiles();
  const intact = await notesOfFile("intact", files.intact);
  const damaged = await notesOfFile("damaged", files.damaged);
  const cut = await notesOfFile("cut", files.cut);
  return { intact, damaged, cut };
}
