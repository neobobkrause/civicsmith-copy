/* The codifier captures (fixtures/codifier.json) as the text a reader is given, and the
 * independent answers R17 checks a reading against.
 *
 * TEXT. Each served document is HTML. A text producer gives it as paragraphs: the document's
 * own title first, then one paragraph per HTML paragraph (or table row), tags removed,
 * entities decoded and white space collapsed; I2's `{document, paragraphs}` shape, so a
 * reading can place what it reads (`doc-para`).
 *
 * THE ANSWERS come from the codifier's own markup, never from the reader: a code section's
 * document is one section, its title the heading; a charter article's sections are its
 * paragraphs opening with a bold `Section <n>.`; a subsection is a marker paragraph whose class
 * is `incr<k>` (or `incr_ml<k>`), nested by its indentation `k`. */
import fs from "node:fs";

/**
 * One document as the codifier served it.
 * @typedef {Object} CodifierDoc
 * @property {string} Id
 * @property {string} Title
 * @property {string} Content
 */
/**
 * One captured response: where and when it came from, the sha256 and length of its bytes, and the documents kept.
 * @typedef {Object} CodifierCapture
 * @property {string} source
 * @property {string} fetched
 * @property {number} status
 * @property {string} sha256
 * @property {number} bytes
 * @property {CodifierDoc[]} docs
 */
/**
 * The file `fixtures/codifier.json`: a note, the codifier's job the captures were made under, and the captures.
 * @typedef {Object} CodifierFile
 * @property {string} note
 * @property {{id: number, name: string, banner: string}} job
 * @property {CodifierCapture[]} captures
 */
/**
 * One paragraph of a served document, with the HTML class it was served under.
 * @typedef {Object} CodifierParagraph
 * @property {string} text
 * @property {string} cls
 */
/**
 * The text a reader is given for one served document: I2's paragraph shape.
 * @typedef {Object} CodifierText
 * @property {string} document
 * @property {Array<{para: number, text: string}>} paragraphs
 */
/**
 * A top-level section by the markup: its number, its title, and the paragraph it opens at.
 * @typedef {Object} CodifierSection
 * @property {string} number
 * @property {string} heading
 * @property {number} para
 */
/**
 * A subsection marker by the markup: its path within its section, its paragraph, and the marker as printed.
 * @typedef {Object} CodifierMarker
 * @property {string[]} path
 * @property {number} para
 * @property {string} printed
 */
/**
 * The answers from one served document's markup.
 * @typedef {Object} CodifierAnswers
 * @property {CodifierSection[]} sections
 * @property {CodifierMarker[]} markers
 * @property {CodifierParagraph[]} paragraphs
 */

/** @type {CodifierFile} */
export const CODIFIER = /** @type {CodifierFile} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/codifier.json", import.meta.url), "utf8")));

/** @param {string} s @returns {string} */
const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, "\"").replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, /** @param {string} _ @param {string} n */ (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, /** @param {string} _ @param {string} n */ (_, n) => String.fromCodePoint(parseInt(n, 16)));
/** @param {string} h @returns {string} */
const clean = (h) => decode(h.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** One served document's paragraphs, each with the HTML class it was served under.
 * @param {CodifierDoc} doc
 * @returns {CodifierParagraph[]} */
export function paragraphsOf(doc) {
  /** @type {CodifierParagraph[]} */
  const out = [{ text: clean(doc.Title), cls: "title" }];
  const parts = String(doc.Content || "").split(/(?=<p\b|<tr\b)|<\/p>|<\/tr>/i);
  for (const part of parts) {
    const tag = /^<(?:p|tr)\b([^>]*)>/i.exec(part);
    const cls = tag ? /\bclass="([^"]*)"/.exec(tag[1] ?? "") : null;
    const text = clean(part);
    if (text) out.push({ text, cls: cls ? cls[1] ?? "" : "" });
  }
  return out;
}

/** The text a reader is given for one served document: I2's paragraph shape.
 * @param {CodifierDoc} doc
 * @returns {CodifierText} */
export function textOf(doc) {
  const ps = paragraphsOf(doc);
  return { document: ps.map((p) => p.text).join("\n"),
           paragraphs: ps.map((p, i) => ({ para: i, text: p.text })) };
}

/** The answers from the markup: the top-level sections (number, title, the paragraph each
 *  opens at) and the subsection markers (each its path within its section), per document.
 * @param {CodifierDoc} doc
 * @returns {CodifierAnswers} */
export function answersOf(doc) {
  const ps = paragraphsOf(doc);
  /** @type {CodifierSection[]} */
  const sections = [];
  const article = /^ARTICLE /.test(doc.Title);
  if (!article) {
    const m = /^(\S+) - (.+?)\.?$/.exec(clean(doc.Title));
    if (!m) throw new TypeError(`no section number and title in ${doc.Title}`);
    sections.push({ number: m[1] ?? "", heading: m[2] ?? "", para: 0 });
  } else {
    const bold = [...String(doc.Content).matchAll(/<span class="bold">\s*Section (\d+)\.\s*([^<]*?)\.?\s*<\/span>/g)];
    let from = 0;
    for (const b of bold) {
      const i = ps.findIndex((p, k) => k > from && p.text.startsWith(`Section ${b[1]}.`));
      sections.push({ number: b[1] ?? "", heading: clean(b[2] ?? "").replace(/\.$/, ""), para: i });
      from = i;
    }
  }
  /* A subsection's path, as its indentation nests it: a marker is a child of the nearest
     marker above it indented less, within its own section. */
  const starts = sections.map((x) => x.para);
  /** @type {CodifierMarker[]} */
  const markers = [];
  /** @type {Array<{indent: number, value: string}>} */
  let stack = [];
  ps.forEach((p, i) => {
    if (starts.includes(i)) stack = [];
    const m = /\bincr(?:_ml)?(\d+)\b/.exec(p.cls);
    if (!m) return;
    const indent = Number(m[1]);
    for (let last = stack[stack.length - 1]; last && last.indent >= indent; last = stack[stack.length - 1]) stack.pop();
    const value = p.text.replace(/^\(?([A-Za-z0-9]+)[.)]$/, "$1");
    stack.push({ indent, value });
    markers.push({ path: stack.map((x) => x.value), para: i, printed: p.text });
  });
  return { sections, markers, paragraphs: ps };
}

/** Every served document, with where it came from.
 * @returns {Array<{capture: CodifierCapture, doc: CodifierDoc}>} */
export function servedDocuments() {
  /** @type {Array<{capture: CodifierCapture, doc: CodifierDoc}>} */
  const out = [];
  for (const c of CODIFIER.captures) for (const d of c.docs) out.push({ capture: c, doc: d });
  return out;
}
