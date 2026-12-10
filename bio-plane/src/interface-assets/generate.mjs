/* interface-assets' generator (R1, R5–R7, R10; K1043): writes `index.mjs` beside it from the design stream's visual language
   and page as committed at ASSETS_COMMIT, read from git so the working copy never moves it. Kept beside the module and
   imported by nothing in the product, so it is not bundled; its test imports `shellCss` to state R7's transform, and
   `indexSource` to regenerate index.mjs from its own bodies.
   Run from anywhere: node bio-plane/src/interface-assets/generate.mjs
   A later commit is carried only by a later requirement naming it (R1, R5): change COMMIT here, rerun, and rerun the
   tests. `shell.css` is regenerated with it (R7), never edited by hand. */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const COMMIT = "2a64c5ae77"; // R10 (T51): the design branch's last merge into tranche/T51 (DEC-359), the commit `site` takes
const DIR = "docs/development/ux-substrate/visual-language";
const PAGE = "docs/development/ux-substrate/screens/page.src.html";

/* R7: which of the page's rules are product rules, and how they are rewritten. */
const PHONE = '.mk-device[data-device="phone"] ';
const PHONE_QUERY = "@media (max-width: 760px)";
const PHONE_WEIGHT = ":root:root "; // K3295: the prefix's (0,2,0), matching every element, so each phone rule wins as in the design
/* K3295: the design's unprefixed product classes that carried mk- components draw: the graph's edges (.e, .e-*) and
   chips (.gchip), the areas' .cell, the front's states (.st and its .st-a…), .row, and .tw (a table's scrolling wrapper, K4081). */
const PRODUCT = /^(e|e-[\w-]+|gchip|cell|st|st-[a-z]|row|tw)$/;
const MOCK_ONLY = ["mk-device", "mk-scaler", "mk-mockctl", "mk-osprompt", "vtabs", "vstage", "vhead", "vnav", "vdots", "vwhat", "vsay"];
const PAGE_OWN = ["anat", "asfig", "viewer", "vlist"];
const EXCLUDED = new Set([...MOCK_ONLY, ...PAGE_OWN]);

/**
 * The page's one <style>, its {{…}} placeholders (where the page inlines the faces and the stylesheet) removed (R7).
 * @param {string} html the page's text
 * @returns {string}
 * @throws {Error} when the page holds no <style>
 */
export function pageStyle(html) {
  const m = /<style>([\s\S]*?)<\/style>/.exec(html);
  if (!m) throw new Error("page.src.html: no <style>");
  return (m[1] ?? "").replace(/\{\{[A-Z_]+\}\}/g, "");
}

/** @typedef {{ prelude: string, block: string }} CssItem a rule's or a block at-rule's prelude and block */
/** @typedef {{ phone: boolean, sel: string }} Carried a carried selector, and whether it was a phone rule's */

/* A stylesheet's top-level items: {prelude, block} for a rule or an at-rule with a block. Comments are dropped; strings
   are kept whole, so a brace or a comma inside one never splits. */
/** @param {string} css @returns {CssItem[]} */
function items(css) {
  /** @type {CssItem[]} */
  const out = [];
  let i = 0, prelude = "";
  /** @param {number} j @returns {number} */
  const skipString = (j) => { const q = css[j]; j++; while (j < css.length && css[j] !== q) j += css[j] === "\\" ? 2 : 1; return j + 1; };
  while (i < css.length) {
    const c = css[i];
    if (c === "/" && css[i + 1] === "*") { const e = css.indexOf("*/", i + 2); i = e < 0 ? css.length : e + 2; continue; }
    if (c === '"' || c === "'") { const e = skipString(i); prelude += css.slice(i, e); i = e; continue; }
    if (c === "{") {
      let depth = 1, j = i + 1, block = "";
      while (j < css.length && depth > 0) {
        const d = css[j];
        if (d === "/" && css[j + 1] === "*") { const e = css.indexOf("*/", j + 2); j = e < 0 ? css.length : e + 2; continue; }
        if (d === '"' || d === "'") { const e = skipString(j); block += css.slice(j, e); j = e; continue; }
        if (d === "{") depth++;
        if (d === "}" && --depth === 0) break;
        block += d; j++;
      }
      out.push({ prelude: prelude.trim().replace(/\s+/g, " "), block: block.trim() });
      prelude = ""; i = j + 1; continue;
    }
    if (c === ";" && prelude.trim().startsWith("@")) { prelude = ""; i++; continue; }
    prelude += c; i++;
  }
  return out;
}

/* A selector list split at its top-level commas (never inside (), [] or a string). */
/** @param {string} prelude @returns {string[]} */
function selectors(prelude) {
  /** @type {string[]} */
  const out = [];
  let depth = 0, cur = "";
  /** @type {string | null} */
  let q = null;
  for (const c of prelude) {
    if (q) { cur += c; if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) { out.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** @param {string} sel @returns {string[]} */
const classes = (sel) => [...sel.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1] ?? "");
/* R7: a selector is carried when it names an mk- or cs- class, or one of PRODUCT's, and no mock-only or page class;
   `.mk-page` becomes `.cs-frame`, and a phone rule's prefix PHONE_WEIGHT. Answers {phone, sel} or null. */
/** @param {string} sel @returns {Carried | null} */
function carry(sel) {
  const phone = sel.startsWith(PHONE);
  const rest = phone ? sel.slice(PHONE.length).trim() : sel;
  const named = classes(rest);
  if (!named.some((c) => /^(mk|cs)-/.test(c) || PRODUCT.test(c)) || named.some((c) => EXCLUDED.has(c))) return null;
  const out = rest.replace(/\.mk-page(?![\w-])/g, ".cs-frame");
  return { phone, sel: phone ? PHONE_WEIGHT + out : out };
}

/** The selectors when every one is carried, else null. @param {(Carried | null)[]} s @returns {Carried[] | null} */
function allCarried(s) {
  /** @type {Carried[]} */
  const out = [];
  for (const x of s) { if (!x) return null; out.push(x); }
  return out;
}

/** @param {string} block @returns {string} */
const decls = (block) => block.split("\n").map((l) => l.trim()).filter(Boolean).join(" ");

/* R7: shell.css from the page's <style>: the product rules in source order, then every rule written under the phone
   frame inside the 760 px query, its prefix PHONE_WEIGHT. A rule whose selectors are not all carried is not carried; a
   rule mixing phone and other selectors is carried as one rule of each. An @media block keeps its carried rules. */
/**
 * @param {string} html the design page's text
 * @returns {string} shell.css's text
 * @throws {Error} when the page holds no <style>
 */
export function shellCss(html) {
  /** @type {string[]} */
  const general = [];
  /** @type {string[]} */
  const phone = [];
  for (const it of items(pageStyle(html))) {
    if (it.prelude.startsWith("@media")) {
      const inner = items(it.block).flatMap((r) => {
        const s = allCarried(selectors(r.prelude).map(carry));
        return s && s.every((x) => !x.phone) ? [`  ${s.map((x) => x.sel).join(", ")} { ${decls(r.block)} }`] : [];
      });
      if (inner.length) general.push(`${it.prelude} {\n${inner.join("\n")}\n}`);
      continue;
    }
    if (it.prelude.startsWith("@")) continue;
    const s = allCarried(selectors(it.prelude).map(carry));
    if (!s || !s.length) continue;
    const body = decls(it.block);
    const plain = s.filter((x) => !x.phone), ph = s.filter((x) => x.phone);
    if (plain.length) general.push(`${plain.map((x) => x.sel).join(", ")} { ${body} }`);
    if (ph.length) phone.push(`  ${ph.map((x) => x.sel).join(", ")} { ${body} }`);
  }
  return "/* GENERATED by bio-plane/src/interface-assets/generate.mjs (interface-assets R7) from the product rules of\n"
    + `   ${PAGE}'s <style> at ${COMMIT}. Never edited by hand. */\n`
    + general.join("\n") + "\n" + (phone.length ? `${PHONE_QUERY} {\n${phone.join("\n")}\n}\n` : "");
}

/** @typedef {{ type: string, body: string, encoding?: string }} SourceFile a file as the generator writes it */
/** @param {string} name @param {SourceFile} f @returns {[string, SourceFile]} */
const file = (name, f) => [name, f];

/**
 * index.mjs's text for the files read at a commit, in their order (R1, R3, R6, R7): a face (base64) as a literal inside
 * its own function, compiled and evaluated only when its body is read; every other file a frozen literal.
 * @param {string} commit the design commit the files were read at
 * @param {[string, SourceFile][]} files each published name and its file
 * @returns {string}
 */
export function indexSource(commit, files) {
  const lit = JSON.stringify;
  const faces = files.filter(([, f]) => f.encoding === "base64");
  /** @type {[string, string][]} */
  const entries = files.map(([name, f]) => [name, f.encoding === "base64" ? `face(() => ${lit(f.body)})`
    : `Object.freeze({ type: ${lit(f.type)}, body: ${lit(f.body)} })`]);
  return `/* GENERATED: do not edit by hand. interface-assets R1–R10 (DEC-138; N897 (1); N559; N1039; K3254): the visual
   language's stylesheet, the design page's product rules (shell.css), icons, ${faces.length} faces (base64) and their three
   licences, read from ${DIR}/ and ${PAGE} at ASSETS_COMMIT. civicsmith.css is civicsmith.css followed by faces.css with
   each url("fonts/<f>") rewritten to url("/app/assets/fonts/<f>") (R1, R2). A face's body is built on its first read,
   never parsed in the global scope (R6). The map and each entry are frozen (R3); the module imports nothing (R4).
   Written by generate.mjs beside this file; bio-plane/test/m/interface-assets/assets.test.mjs checks every entry
   byte for byte against git. */
/**
 * One published file (R1): its media type and its body, a face's bytes as base64.
 * @typedef {Object} AssetFile
 * @property {"text/css" | "image/svg+xml" | "font/woff2" | "text/plain"} type
 * @property {string} body the file's text, or a face's bytes as base64 where \`encoding\` says so
 * @property {"base64"} [encoding] on a face only
 */
/**
 * The published files by name (R1, R7), the map and each file frozen (R3).
 * @typedef {Readonly<{
${entries.map(([name]) => ` *   ${lit(name)}: Readonly<AssetFile>,`).join("\n")}
 * }>} AssetFiles
 */
/** @type {string} the design commit the files are read at (R1, R10) */
export const ASSETS_COMMIT = ${lit(commit)};
/** @type {(read: () => string) => Readonly<AssetFile>} a face whose base64 is built on its first read (R6) */
const face = (read) => Object.freeze({ type: "font/woff2", encoding: "base64", get body() { return read(); } });
/** @type {AssetFiles} */
export const ASSET_FILES = Object.freeze({
${entries.map(([name, e]) => `  ${lit(name)}: ${e},`).join("\n")}
});
`;
}

function main() {
  const HERE = dirname(fileURLToPath(import.meta.url));
  const ROOT = join(HERE, "../../..");
  /** @param {string[]} args @returns {Buffer} */
  const git = (args) => execFileSync("git", args, { cwd: ROOT, maxBuffer: 1 << 26 });
  /** @param {string} path @returns {Buffer} */
  const at = (path) => git(["show", `${COMMIT}:${path}`]);
  /** @param {string} path @returns {Buffer} */
  const show = (path) => at(`${DIR}/${path}`);

  const faces = git(["ls-tree", "--name-only", `${COMMIT}`, `${DIR}/fonts/`]).toString("utf8").split("\n")
    .filter((p) => p.endsWith(".woff2")).map((p) => p.slice(`${DIR}/fonts/`.length)).sort();
  if (faces.length !== 15) throw new Error(`expected 15 faces at ${COMMIT}, found ${faces.length}`);

  const css = show("civicsmith.css").toString("utf8")
    + show("faces.css").toString("utf8").replace(/url\("fonts\/([^"]+)"\)/g, 'url("/app/assets/fonts/$1")');
  /** @type {[string, SourceFile][]} */
  const files = [
    ["civicsmith.css", { type: "text/css", body: css }],
    ["shell.css", { type: "text/css", body: shellCss(at(PAGE).toString("utf8")) }],
    ["icons.svg", { type: "image/svg+xml", body: show("icons.svg").toString("utf8") }],
    ...faces.map((f) => file(`fonts/${f}`, { type: "font/woff2", encoding: "base64", body: show(`fonts/${f}`).toString("base64") })),
    ...["source-serif-4", "source-sans-3", "source-code-pro"].map((n) =>
      file(`fonts/OFL-${n}.txt`, { type: "text/plain", body: show(`fonts/OFL-${n}.txt`).toString("utf8") })),
  ];
  const out = indexSource(COMMIT, files);
  writeFileSync(join(HERE, "index.mjs"), out);
  console.log(`interface-assets: ${files.length} files at ${COMMIT}, ${out.length} bytes`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
