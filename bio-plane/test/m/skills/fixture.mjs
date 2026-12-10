/* skills' test fixture: the repository's documents, one normaliser for "found verbatim", a published answer
 * shaped as the plane's `op=affordances` with no target (`{catalog, vocabularies, capture_acts, fences}`), and the
 * fence families of the modules that own them, over which `machineFences` computes the published `fences` here as
 * the control plane computes them over its composed families (K585 (1)). The check catalogue is read nowhere (rule
 * 1), and each fence's row is tested by the module that holds it (K787). Nothing here reads a module later than
 * skills in the order (P4). */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { STRENGTH_BAR_CHECKS } from "../../../src/strength/index.mjs";
import { CONCLUDE_ACT_CHECKS } from "../../../src/basis-versions/index.mjs";
import { INQUIRY_GRAMMAR_CHECKS } from "../../../src/inquiry-grammar/index.mjs";
import { machineFences } from "../../../src/skillpack.mjs";
/** @import { MachineFence } from '../../../src/skillpack.mjs' */

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
export const SRC = ["bio-plane/src/skillpack.mjs", "bio-plane/src/skilldoctrine.mjs"];
/* The owners' fence families earlier in the order than skills, each the owner's own export: a namespace of
   `*_CHECKS` families, `machineFences`' argument (strength's C-32.9, basis-versions' C-32.2, inquiry-grammar's C-32.8). */
export const owners = Object.freeze({ STRENGTH_BAR_CHECKS, CONCLUDE_ACT_CHECKS, INQUIRY_GRAMMAR_CHECKS });

/** @param {string} rel a path from the repository root @returns {string} the file's text */
export const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

/* Markdown emphasis, code and blockquote marks removed, whitespace collapsed: a sentence wrapped across lines,
   quoted or set in bold is still the same sentence. Nothing else is folded, so a changed word is not found. */
/** @param {unknown} s @returns {string} */
export const norm = (s) => wordFold(String(s).replace(/^[ \t]*>[ \t]?/gm, "").replace(/[*`]/g, "").replace(/\s+/g, " ").trim());

/* The word conversion the rows carry (DEC-355: the team is written "team" where the canon says "group"; DEC-221:
   American spelling): both sides of a comparison are read through it, so a sentence the rows say with "team" is
   still the canon's sentence, and any other changed word is still not found. The canon's example label
   "asked by <handle>" is read as the row words it (DEC-372): "asked by" and the asking member's handle. */
/** @param {unknown} s @returns {string} */
export const wordFold = (s) => String(s).replace(/\bteam(s?)\b/g, "group$1").replace(/\blabeled\b/g, "labelled")
  .replace(/\bdefense\b/g, "defence").replace(/\bcatalog(s?)\b/g, "catalogue$1")
  .replace(/asked by <handle>"/g, ["asked by\"", "and", "the", "asking", "member's", "handle"].join(" "));

/* Whether `sentence` is in `text`, verbatim but for the normaliser; a quoted sentence may start with a
   letter the document capitalises at a sentence start, and only that first letter is compared either way. */
/** @param {unknown} text @param {unknown} sentence @returns {boolean} */
export function foundIn(text, sentence) {
  const t = norm(text), s = norm(sentence);
  if (!s) return false;
  const first = s.charAt(0);
  const flip = first === first.toUpperCase() ? first.toLowerCase() + s.slice(1) : first.toUpperCase() + s.slice(1);
  return t.includes(s) || t.includes(flip);
}

/* The span of a Markdown section: from its heading to the next heading of the same or a higher level. */
/** @param {string} text @param {string} headingStart @returns {string} */
export function section(text, headingStart) {
  const lines = text.split("\n");
  const i = lines.findIndex((l) => /^#+ /.test(l) && l.replace(/^#+ /, "").startsWith(headingStart));
  if (i < 0) return "";
  /** The number of `#` a heading line starts with. @param {string} l @returns {number} */
  const level = (l) => (l.match(/^#+/)?.[0] ?? "").length;
  const depth = level(lines[i] ?? "");
  let j = i + 1;
  while (j < lines.length && !(/^#+ /.test(lines[j] ?? "") && level(lines[j] ?? "") <= depth)) j++;
  return lines.slice(i, j).join("\n");
}

/* The canon: every document the requirements canon's "Canon" section lists (`requirements/README.md`). */
/** @returns {Set<string>} */
export function canonDocuments() {
  const text = read("requirements/README.md");
  const canon = text.slice(text.indexOf("## Canon"), text.indexOf("## Reference, not canon"));
  return new Set([...canon.matchAll(/^\| `([^`]+)` \|/gm)].flatMap((m) => (m[1] === undefined ? [] : [m[1]])));
}

/** An act of the fixture's catalogue, as the plane publishes one.
 *  @typedef {{id: string, label?: string, mode?: string, prompt?: string}} FixtureAct */
/** The fixture's published answer: its catalogue, vocabularies, capture acts and fences (`over` may add members, or
 *  put others in their place).
 *  The members are stated as the fixture writes them; a test that puts one in its place reads its own.
 *  @typedef {{catalog: FixtureAct[], vocabularies: {colours: string[], shapes: {round: string}},
 *    capture_acts: {id: string}[], fences: MachineFence[]}} Published */
/* A published answer in the plane's shape. Acts at each published mode, one vocabulary per kind of value. */
/** @template {object} [O={}]
 *  @param {O} [over] members put in place of, or beside, the fixture's; absent, none
 *  @returns {Published & O} */
export function published(over) {
  /** @type {FixtureAct[]} */
  const catalog = [
    { id: "act-b", label: "Adopt a version", mode: "session", prompt: "adopt it?" },
    { id: "act-a", mode: "admin-session" },
    { id: "act-m", label: "Read", mode: "machine" },
    { id: "act-n" },
  ];
  /** @type {Published} */
  const answer = {
    catalog,
    vocabularies: { colours: ["red", "green"], shapes: { round: "a circle" } },
    capture_acts: [{ id: "cap-1" }],
    fences: machineFences(owners),
  };
  /* `over`'s own members copied onto the fixture's own new answer, as a spread would. */
  return Object.assign(answer, over);
}

/* JavaScript string literals of a source file, outside comments, as their text. */
/** @param {string} src @returns {string[]} */
export function stringLiterals(src) {
  /** @type {string[]} */
  const out = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === "/" && d === "*") { const e = src.indexOf("*/", i + 2); i = e < 0 ? src.length : e + 2; continue; }
    if (c === "/" && d === "/") { const e = src.indexOf("\n", i); i = e < 0 ? src.length : e; continue; }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1, s = "";
      while (j < src.length && src[j] !== c) { if (src[j] === "\\") { s += src[j + 1]; j += 2; } else s += src[j++]; }
      out.push(s); i = j + 1; continue;
    }
    if (c === "/" && /[(,=:[!&|?{};\n]\s*$/.test(src.slice(Math.max(0, i - 8), i))) {
      let j = i + 1, cls = false;
      while (j < src.length && (cls || src[j] !== "/")) {
        if (src[j] === "\\") j++; else if (src[j] === "[") cls = true; else if (src[j] === "]") cls = false;
        j++;
      }
      i = j + 1; continue;
    }
    i++;
  }
  return out;
}

/* Guards and readers over a value of no known kind, for walking what a test is handed: a list, an object's fields
   (`Boolean(v) && typeof v === "object"`, arrays included), and those fields' values and entries (none for anything
   but an object). */
/** An object's fields, read as values of no known kind. @typedef {{readonly [field: string]: unknown}} AnyFields */
/** A list of values of no known kind. @typedef {readonly unknown[]} AnyList */
/** @param {unknown} v @returns {v is AnyList} */
export const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {v is AnyFields} */
export const isFields = (v) => Boolean(v) && typeof v === "object";
/** @param {unknown} v @returns {unknown[]} */
export const valuesOf = (v) => (isFields(v) ? Object.values(v) : []);
/** @param {unknown} v @returns {[string, unknown][]} */
export const entriesOf = (v) => (isFields(v) ? Object.entries(v) : []);
