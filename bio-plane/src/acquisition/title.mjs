import { decodeText } from "../ooxml.mjs";
/** @import { DecodeResult } from '../ooxml.mjs' */
import { detectFormat } from "../formats.mjs";
/** @import { Detection } from '../formats.mjs' */
/* acquisition — a document's own title (R98; fix round 3, C25). A fact read from the fetched bytes so that every screen names
 * the document by the record's one rule, not a reading: `acquire` still answers no `reading` or `text_units` (R8). The
 * rule is `reading-pipeline` R34's: for an HTML page, the text of its first `<title>` element, else of its first heading
 * (`h1` to `h6`) in document order; markup removed, character references decoded, whitespace collapsed, trimmed, at most
 * 200 characters; one with no glyph is none. Nothing inside a comment, `script`, `style` or `template` is a title. That
 * module is later in the order than this one, so the rule is stated here beside its user and never imported. */

export const TITLE_MAX_CHARS = 200;

/** @type {{readonly [name: string]: string}} */
const HTML_ENTITIES = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", copy: "©", reg: "®",
  trade: "™", mdash: "—", ndash: "–", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“",
  rdquo: "”", bull: "•", middot: "·", sect: "§", para: "¶", deg: "°", times: "×",
  laquo: "«", raquo: "»", eacute: "é", egrave: "è", aacute: "á", iacute: "í",
  oacute: "ó", uacute: "ú", ntilde: "ñ", uuml: "ü", ouml: "ö", auml: "ä", ccedil: "ç" };
/** @param {string} s @returns {string} */
const decodeReferences = (s) => s.replace(/&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([A-Za-z][A-Za-z0-9]{1,8}));/g,
  /** @param {string} whole @param {string | undefined} dec @param {string | undefined} hex @param {string | undefined} name */
  (whole, dec, hex, name) => {
    if (name) return Object.prototype.hasOwnProperty.call(HTML_ENTITIES, name) ? HTML_ENTITIES[name] ?? whole : whole;
    const cp = dec !== undefined ? Number(dec) : parseInt(hex ?? "", 16);   /* `hex` takes part whenever `dec` does not */
    if (!(cp > 0 && cp <= 0x10ffff) || (cp >= 0xd800 && cp <= 0xdfff)) return whole;
    const ch = String.fromCodePoint(cp);
    return /^\s$/u.test(ch) ? " " : ch;
  });

/* A title with no glyph (only white space) is none. */
/** @param {string} s @returns {boolean} */
const hasGlyph = (s) => { for (const ch of s) if (!/\s/u.test(ch)) return true; return false; };

/** @param {unknown} s @returns {string | null} */
function cleanTitle(s) {
  if (typeof s !== "string") return null;
  const bare = decodeReferences(s.replace(/<\/?[A-Za-z][^\s>/]*(?:"[^"]*"|'[^']*'|[^'">])*>/g, "")).replace(/\s+/g, " ").trim();
  const t = [...bare].slice(0, TITLE_MAX_CHARS).join("").trimEnd();
  return hasGlyph(t) ? t : null;
}

/* The inner markup of the first element named `names` (a regex alternation) that has an end tag; a self-closing tag and a
   start tag with no end tag are no element. */
/** @param {string} markup @param {string} names @returns {string | null} */
function firstElementInner(markup, names) {
  const open = new RegExp(`<(${names})(?=[\\s>/])((?:"[^"]*"|'[^']*'|[^'">])*)>`, "gi");
  for (let m = open.exec(markup); m; m = open.exec(markup)) {
    if ((m[2] ?? "").endsWith("/")) continue;   /* the group always takes part in a match */
    const end = new RegExp(`</${m[1]}\\s*>`, "i").exec(markup.slice(open.lastIndex));
    if (end) return markup.slice(open.lastIndex, open.lastIndex + end.index);
  }
  return null;
}

/** R98 (fix round 4, C25): a title some other reader found (a PDF's Info or XMP title), cleaned as an HTML page's is: markup removed,
 *  whitespace collapsed, at most 200 characters; null for none. Pure; never throws.
 *  @param {unknown} s
 *  @returns {string | null} */
export function cleanedTitle(s) { try { return cleanTitle(s); } catch { return null; } }

/** R98: the title of an HTML page, or null when it states none. Pure; never throws.
 *  @param {unknown} html
 *  @returns {string | null} */
export function titleOfHtml(html) {
  try {
    if (typeof html !== "string" || !html) return null;
    const live = html
      .replace(/<!--[\s\S]*?(?:-->|$)/g, " ")
      .replace(/<(script|style|template)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?(?:<\/\1\s*>|$)/gi, " ")
      .replace(/<!\[CDATA\[[\s\S]*?(?:\]\]>|$)/g, " ");
    for (const names of ["title", "h[1-6]"]) {
      const t = cleanTitle(firstElementInner(live, names));
      if (t !== null) return t;
    }
    return null;
  } catch { return null; }
}

/** R120 (fix round 9, G131g): the `charset` a content type declares, else null. Pure; never throws.
 *  @param {unknown} contentType
 *  @returns {string | null} */
export function charsetOf(contentType) {
  const m = /charset\s*=\s*"?([A-Za-z0-9._:-]+)/i.exec(typeof contentType === "string" ? contentType : "");
  return m ? m[1] ?? null : null;   /* the group always takes part in a match */
}

/** R120: THE ONE DECODE of a capture's bytes as text here: `ooxml.decodeText` with the `charset` of the content type as the declaration
 *  (a header wins over a meta tag; a byte-order mark over both). Answers decodeText's own answer. Never throws.
 *  @param {unknown} bytes
 *  @param {unknown} [contentType]
 *  @param {{readonly kind?: string | null | undefined, readonly name?: string | null | undefined}} [options]
 *  @returns {DecodeResult} */
export function decodeAs(bytes, contentType = null, { kind = undefined, name = undefined } = {}) {
  return decodeText(bytes, { declared: charsetOf(contentType) ?? undefined, kind, name: name ?? charsetOf(contentType) });
}

/** R98, R120: the title of HTML bytes, decoded by `decodeText` (the content type's `charset`, else a meta declaration, else the
 *  bytes); null when the bytes cannot be decoded (`ENCODING_UNSUPPORTED`) or state no title. Pure; never throws.
 *  @param {unknown} bytes
 *  @param {unknown} [declaredContentType]
 *  @returns {string | null} */
export function titleOfBytes(bytes, declaredContentType = null) {
  try {
    if (!(bytes instanceof Uint8Array)) return null;
    const d = decodeAs(bytes, declaredContentType, { kind: "html" });
    return d.ok ? titleOfHtml(d.text) : null;
  } catch { return null; }
}

/** R17, R98, R120: the text a decode gave, or none where the bytes could not be decoded (`ENCODING_UNSUPPORTED` carries no text).
 *  @param {DecodeResult} d @returns {string | undefined} */
export const decodedText = (d) => (d.ok ? d.text : undefined);

/** R17, R101: `format-registry.detectFormat` over bytes held in memory (or none), which it answers at once: only a range source is
 *  answered later, and this module hands it one only where it awaits the answer.
 *  @param {Uint8Array | null | undefined} bytes @param {string | null | undefined} [contentType] @param {string | null | undefined} [name]
 *  @returns {Detection} */
export const detectHeld = (bytes, contentType, name) => /** @type {Detection} */ (detectFormat(bytes, contentType, name));
