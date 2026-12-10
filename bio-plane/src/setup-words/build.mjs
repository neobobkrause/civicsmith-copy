/* setup-words' generator (R10, R15–R18): `docs/development/ux-substrate/screens/words.json` as it stands in the product
   tree, plus every `localize(id, en)` call in the product's source, becomes `bio-plane/src/setup-words/rows.mjs` and the
   design's review list `words-unreviewed.json`. Run from the repository root:
     node bio-plane/src/setup-words/build.mjs            write rows.mjs and words-unreviewed.json
     node bio-plane/src/setup-words/build.mjs --check    exit 1, naming the first difference, when either is stale
     node bio-plane/src/setup-words/build.mjs --pseudo   write the pseudo-locale rows (R17), never committed
   `--words <file>`, `--out <file>`, `--unreviewed <file>` and `--root <dir>` name other paths (the tests' fixtures);
   the review list is written beside `--out` unless named. Never imported by the module (R4), so never bundled. The
   parser is the vendored acorn (vendor/). */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "./vendor/acorn.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../../..");
export const WORDS_PATH = join(ROOT, "docs/development/ux-substrate/screens/words.json");
export const ROWS_PATH = join(HERE, "rows.mjs");
export const PSEUDO_PATH = join(HERE, "rows.pseudo.mjs");
const WORDS_FROM_ROOT = "docs/development/ux-substrate/screens/words.json";
const ROWS_FROM_ROOT = "bio-plane/src/setup-words/rows.mjs";

/**
 * @param {string} message
 * @returns {Error}
 */
const fail = (message) => new Error(`setup-words build: ${message}`);

/**
 * A word of `words.json` as the generator reads it (R1): its key, its English, its note (absent or null is none) and
 * its protected mark.
 * @typedef {Object} DesignWord
 * @property {string} key
 * @property {string} en
 * @property {string | null} note
 * @property {boolean} protected true exactly when the file's protected is true
 */
/**
 * One row the generator writes (R1, R15): key, English, note or null, means or null, protected, origin.
 * @typedef {[key: string, en: string, note: string | null, means: string | null, protected: boolean, origin: "design" | "code"]} Row
 */
/**
 * A `localize(id, en)` call of one source text (R15), at its line.
 * @typedef {Object} Call
 * @property {string} id
 * @property {string} en
 * @property {number} line
 */
/**
 * A `localize(id, en)` call of the product's source (R15, R16), with the module and file that hold it.
 * @typedef {Object} PlacedCall
 * @property {string} id
 * @property {string} en
 * @property {string} module
 * @property {string} file
 * @property {number} line
 */
/**
 * What the generator writes for a tree.
 * @typedef {Object} Built
 * @property {Row[]} rows the list (R15)
 * @property {string} sha the SHA-256 of words.json's bytes, hex
 * @property {string} text rows.mjs's text
 * @property {string} review words-unreviewed.json's text (R16)
 */
/**
 * A node of the parser's syntax tree, read by its own fields.
 * @typedef {{ readonly type: string, readonly [field: string]: unknown }} AstNode
 */

/**
 * @param {unknown} v
 * @returns {v is AstNode}
 */
const isNode = (v) => typeof v === "object" && v !== null && "type" in v && typeof v.type === "string";
/**
 * The node in a field, or undefined.
 * @param {AstNode} n
 * @param {string} field
 * @returns {AstNode | undefined}
 */
const nodeAt = (n, field) => { const v = n[field]; return isNode(v) ? v : undefined; };
/**
 * A value's elements when it is a list (`Array.isArray`), the list itself; undefined for anything else.
 * @param {unknown} v
 * @returns {readonly unknown[] | undefined}
 */
const listOf = (v) => (Array.isArray(v) ? v : undefined);
/**
 * The entries of a list field, as the parser gives them (holes and all), or none.
 * @param {AstNode} n
 * @param {string} field
 * @returns {readonly unknown[]}
 */
const listAt = (n, field) => listOf(n[field]) ?? [];
/**
 * The string in a field, or undefined.
 * @param {AstNode} n
 * @param {string} field
 * @returns {string | undefined}
 */
const stringAt = (n, field) => { const v = n[field]; return typeof v === "string" ? v : undefined; };

/* R14's id: dotted, at least two segments, each of letters, digits, `_` and `-`. */
export const ID_RE = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)+$/;
const PLACEHOLDER = /\{[A-Za-z0-9_]+\}/g;
/* R18: an ICU formatted argument, `{name, plural, …}`, `{name, select, …}` (an ICU argument type after the name); other
   braces with a comma, such as a shape written in a sentence, are text. */
const FORMATTED = /\{\s*[A-Za-z0-9_]+\s*,\s*(plural|select|selectordinal|number|date|time|spellout|ordinal|duration)\s*[,}]/;

/* R1's sibling rule: the nearest dotted prefix of at least two segments holding `<prefix>.means` or `<prefix>.does`
   other than the word itself; a word whose key ends in `.means` or `.does` has none. */
/**
 * @param {string} key
 * @param {Map<string, DesignWord>} byKey
 * @returns {string | null}
 */
function meaningOf(key, byKey) {
  const s = key.split(".");
  if (s.at(-1) === "means" || s.at(-1) === "does") return null;
  for (let n = s.length - 1; n >= 2; n--)
    for (const end of ["means", "does"]) {
      const k = `${s.slice(0, n).join(".")}.${end}`;
      const sibling = k === key ? undefined : byKey.get(k);
      if (sibling) return sibling.en;
    }
  return null;
}

/* The design rows R1 describes, from the file's bytes, each with its origin "design" (R15). */
/**
 * @param {Buffer} bytes the bytes of words.json
 * @returns {Row[]}
 * @throws {Error} when the file holds no words list, a word lacks a string key and en or has a note that is not a string, or a key repeats
 */
export function rowsOf(bytes) {
  const file = JSON.parse(bytes.toString("utf8"));
  const list = listOf(typeof file === "object" && file !== null && "words" in file ? file.words : undefined);
  if (!list) throw fail("the file holds no words list");
  /** @type {DesignWord[]} */
  const words = [];
  const byKey = new Map(/** @type {Array<[string, DesignWord]>} */ ([]));
  for (const w of list) {
    const key = typeof w === "object" && w !== null && "key" in w ? w.key : undefined;
    const en = typeof w === "object" && w !== null && "en" in w ? w.en : undefined;
    if (typeof key !== "string" || typeof en !== "string") throw fail(`a word without a string key and en (${String(key)})`);
    const note = typeof w === "object" && w !== null && "note" in w ? w.note : undefined;
    if (note !== undefined && note !== null && typeof note !== "string") throw fail(`word ${key} has a note that is not a string`);
    if (byKey.has(key)) throw fail(`key ${key} is not distinct`);
    /** @type {DesignWord} */
    const word = { key, en, note: note ?? null, protected: typeof w === "object" && w !== null && "protected" in w && w.protected === true };
    byKey.set(key, word);
    words.push(word);
  }
  return words.map((w) => [w.key, w.en, w.note, meaningOf(w.key, byKey), w.protected, "design"]);
}

/**
 * @param {Buffer} bytes the bytes of words.json
 * @returns {string} their SHA-256, hex
 */
export const versionOf = (bytes) => createHash("sha256").update(bytes).digest("hex");

/* ---- R15: the extraction ------------------------------------------------------------------------------------- */

/* Generated artifacts (the manifest's table) and the shapes of file the extraction never reads. */
const GENERATED_FILES = new Set([
  "bio-plane/src/setup-words/rows.mjs",
  "bio-plane/src/case-checker/program.mjs",
  "site/src/pages.mjs",
  "court-citations/court-data.mjs",
  "bio-plane/src/member-roster/order.mjs",
  "bio-plane/src/wizard-scripts/screen-registry.mjs",
  "bio-plane/src/wizard-scripts/front-doors.mjs",
  "bio-plane/src/wizard-scripts/civicsmith-library.mjs",
]);
const SKIP_DIR = /(^|\/)(node_modules|dist|vendor|vendored|fixtures?|testdata|generated|coverage|\.git)\//;
/* a test file is not product source: a module's `tests` paths, a `test` or `tests` directory, a `*.test.*` file */
const TEST_FILE = /(^|\/)(tests?\/|[^/]*\.test\.)/;
const JS_EXT = /\.(mjs|js|cjs)$/;

/* The module owning each tracked JavaScript file under a module's `paths`: the longest path prefix wins. */
/**
 * The strings of a list field of a module's entry in build/modules.json; absent is none.
 * @param {object} m
 * @param {"paths" | "tests"} field
 * @returns {string[]}
 */
function pathsOf(m, field) {
  const v = field === "paths" ? ("paths" in m ? m.paths : undefined) : ("tests" in m ? m.tests : undefined);
  if (v === undefined || v === null) return [];
  const list = listOf(v);
  if (!list) throw fail(`build/modules.json: a module's ${field} is not a list of paths`);
  /** @type {string[]} */
  const paths = [];
  for (const p of list) {
    if (typeof p !== "string") throw fail(`build/modules.json: a module's ${field} is not a list of paths`);
    paths.push(p);
  }
  return paths;
}

/**
 * @param {string} root
 * @returns {[file: string, module: string][]}
 */
function ownedFiles(root) {
  const list = JSON.parse(readFileSync(join(root, "build/modules.json"), "utf8"));
  const modules = listOf(typeof list === "object" && list !== null && "modules" in list ? list.modules : undefined);
  if (!modules) throw fail("build/modules.json holds no modules list");
  /** @type {[path: string, module: string][]} */
  const prefixes = [];
  /** @type {string[]} */
  const tests = [];
  for (const m of modules) {
    if (typeof m !== "object" || m === null) throw fail("build/modules.json: a module is not an object");
    const id = "id" in m ? m.id : undefined;
    if (typeof id !== "string") throw fail("build/modules.json: a module has no id");
    for (const p of pathsOf(m, "paths")) prefixes.push([p, id]);
    for (const p of pathsOf(m, "tests")) tests.push(p);
  }
  prefixes.sort((a, b) => b[0].length - a[0].length);
  /**
   * @param {string} file
   * @param {string} p
   * @returns {boolean}
   */
  const inPath = (file, p) => file === p || (p.endsWith("/") && file.startsWith(p)) || file.startsWith(`${p}/`);
  /** @type {string[]} */
  let tracked;
  try { tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 }).split("\0").filter(Boolean); }
  catch (e) { throw fail(`cannot list the tracked files of ${root}: ${e instanceof Error ? e.message : String(e)}`); }
  /** @type {[file: string, module: string][]} */
  const out = [];
  for (const file of tracked.sort()) {
    if (!JS_EXT.test(file) || GENERATED_FILES.has(file) || SKIP_DIR.test(`/${file}`) || TEST_FILE.test(file) || tests.some((p) => inPath(file, p))) continue;
    const owner = prefixes.find(([p]) => inPath(file, p));
    if (owner) out.push([file, owner[1]]);
  }
  return out;
}

/**
 * The string a literal argument writes out, or null.
 * @param {unknown} node
 * @returns {string | null}
 */
const literalOf = (node) => {
  if (!isNode(node)) return null;
  if (node.type === "Literal" && typeof node.value === "string") return node.value;
  if (node.type === "TemplateLiteral" && listAt(node, "expressions").length === 0) {
    const quasi = listAt(node, "quasis")[0];
    const value = isNode(quasi) ? quasi.value : undefined;
    const cooked = typeof value === "object" && value !== null && "cooked" in value ? value.cooked : undefined;
    return typeof cooked === "string" ? cooked : null;
  }
  return null;
};

/* The names a binding pattern declares. */
/**
 * @param {unknown} p a binding pattern
 * @param {Set<string>} into
 * @returns {void}
 */
function namesIn(p, into) {
  if (!isNode(p)) return;
  if (p.type === "Identifier") { const name = stringAt(p, "name"); if (name !== undefined) into.add(name); }
  else if (p.type === "ObjectPattern") listAt(p, "properties").forEach((q) => { if (isNode(q)) namesIn(q.type === "RestElement" ? q.argument : q.value, into); });
  else if (p.type === "ArrayPattern") listAt(p, "elements").forEach((q) => namesIn(q, into));
  else if (p.type === "AssignmentPattern") namesIn(p.left, into);
  else if (p.type === "RestElement") namesIn(p.argument, into);
}

/* The names a scope-making node declares for its own body: its parameters and function name, `var`s anywhere inside it
   (not inside a nested function), and the lets, consts, classes and functions of its statement lists. Import bindings
   are left out: `localize` imported is the call the build reads. */
/**
 * @param {AstNode} node a scope-making node
 * @returns {Set<string>}
 */
function declared(node) {
  /** @type {Set<string>} */
  const into = new Set();
  /**
   * @param {unknown} n
   * @param {boolean} top
   * @returns {void}
   */
  const hoist = (n, top) => {
    if (!isNode(n)) return;
    if (n.type === "VariableDeclaration") for (const d of listAt(n, "declarations")) { if (n.kind === "var" || top) namesIn(isNode(d) ? d.id : undefined, into); }
    else if (n.type === "FunctionDeclaration" || n.type === "ClassDeclaration") {
      const id = nodeAt(n, "id");
      if (id) { if (top) { const name = stringAt(id, "name"); if (name !== undefined) into.add(name); } return; }
    }
    if (/Function/.test(n.type) || n.type === "ClassBody") return;
    for (const k of Object.keys(n)) {
      const v = n[k];
      const list = listOf(v);
      if (list) list.forEach((c) => hoist(c, false));
      else if (isNode(v)) hoist(v, false);
    }
  };
  if (/Function/.test(node.type)) {
    listAt(node, "params").forEach((q) => namesIn(q, into));
    const id = nodeAt(node, "id");
    if (node.type === "FunctionExpression" && id) { const name = stringAt(id, "name"); if (name !== undefined) into.add(name); }
    const body = nodeAt(node, "body");
    hoist(body, false);
    if (body && body.type === "BlockStatement") listAt(body, "body").forEach((st) => hoist(st, true));
  } else if (node.type === "Program" || node.type === "BlockStatement" || node.type === "StaticBlock") {
    listAt(node, "body").forEach((st) => hoist(st, true));
    listAt(node, "body").forEach((st) => hoist(st, false));
  } else if (node.type === "SwitchStatement") listAt(node, "cases").forEach((c) => { if (isNode(c)) listAt(c, "consequent").forEach((st) => hoist(st, true)); });
  else if (node.type === "CatchClause") namesIn(node.param, into);
  else if (/^For(In|Of)?Statement$/.test(node.type)) { const i = node.init ?? node.left; if (isNode(i) && i.type === "VariableDeclaration") hoist(i, true); }
  return into;
}

/* Every call `localize(<id>, <en>, …)` of one source text, in source order: { id, en, line }. A `localize` the file declares itself
   (a parameter, a local function or constant) is not the call. */
/**
 * @param {string} source a JavaScript text
 * @param {string} where its place, for the errors
 * @returns {Call[]}
 * @throws {Error} when the text cannot be parsed, or a call's id or sentence is not a string literal or its id not a dotted id
 */
export function callsOf(source, where) {
  /** @type {unknown} */
  let ast;
  const options = { ecmaVersion: "latest", locations: true, allowHashBang: true, allowReturnOutsideFunction: true };
  try { ast = parse(source, { ...options, sourceType: "module" }); }
  catch { try { ast = parse(source, { ...options, sourceType: "script" }); } catch (e) { throw fail(`${where} cannot be parsed: ${e instanceof Error ? e.message : String(e)}`); } }
  /** @type {Call[]} */
  const calls = [];
  const SCOPES = /^(Program|BlockStatement|StaticBlock|SwitchStatement|CatchClause|ForStatement|ForInStatement|ForOfStatement|FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/;
  /**
   * @param {unknown} node
   * @param {boolean} shadowed
   * @returns {void}
   */
  const visit = (node, shadowed) => {
    if (!isNode(node)) return;
    if (!shadowed && SCOPES.test(node.type) && declared(node).has("localize")) shadowed = true;
    const callee = node.type === "CallExpression" ? nodeAt(node, "callee") : undefined;
    if (!shadowed && callee && callee.type === "Identifier" && callee.name === "localize") {
      const [a, b] = listAt(node, "arguments");
      const id = literalOf(a), en = literalOf(b);
      const loc = node.loc;
      const start = typeof loc === "object" && loc !== null && "start" in loc ? loc.start : undefined;
      const at = typeof start === "object" && start !== null && "line" in start ? start.line : undefined;
      const line = typeof at === "number" ? at : 0;
      if (id === null) throw fail(`${where}:${line}: localize's id is not a string literal`);
      if (en === null) throw fail(`${where}:${line}: localize's sentence for ${id} is not a string literal`);
      if (!ID_RE.test(id)) throw fail(`${where}:${line}: ${JSON.stringify(id)} is not a word id`);
      calls.push({ id, en, line });
    }
    for (const k of Object.keys(node)) {
      const v = node[k];
      const list = listOf(v);
      if (list) list.forEach((c) => visit(c, shadowed));
      else if (isNode(v)) visit(v, shadowed);
    }
  };
  visit(ast, false);
  return calls;
}

/* The `localize` calls of the product's source: [{ id, en, module, file, line }], two different `en` for one id refused. */
/**
 * @param {string} root the tree's root
 * @returns {PlacedCall[]}
 * @throws {Error} as callsOf's, and when one id has two different sentences
 */
export function extract(root) {
  const first = new Map(/** @type {Array<[string, PlacedCall]>} */ ([]));
  for (const [file, module] of ownedFiles(root)) {
    for (const c of callsOf(readFileSync(join(root, file), "utf8"), file)) {
      const have = first.get(c.id);
      if (!have) first.set(c.id, { ...c, module, file });
      else if (have.en !== c.en)
        throw fail(`id ${c.id} has two sentences: ${have.file}:${have.line} ${JSON.stringify(have.en)} and ${file}:${c.line} ${JSON.stringify(c.en)}`);
    }
  }
  return [...first.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/* ---- the rows, the review list, the files ------------------------------------------------------------------- */

/* R15: the design's rows in the file's order, then one "code" row per extracted id the file lacks, in id order; R18
   refuses a formatted argument in any of them. Returns { rows, unreviewed }. */
/**
 * @param {readonly Row[]} designRows
 * @param {readonly PlacedCall[]} calls
 * @returns {{ rows: Row[], unreviewed: PlacedCall[] }}
 * @throws {Error} when a row holds a formatted argument (R18)
 */
export function combine(designRows, calls) {
  const held = new Set(designRows.map((r) => r[0]));
  const added = calls.filter((c) => !held.has(c.id));
  /** @type {Row[]} */
  const rows = [...designRows, ...added.map((c) => /** @type {Row} */ ([c.id, c.en, null, null, false, "code"]))];
  for (const r of rows) if (FORMATTED.test(r[1])) throw fail(`${r[0]} holds a formatted argument ({name, …}); word and localize do not render these yet (R18)`);
  const unreviewed = added.map(({ id, en, module, file, line }) => ({ id, en, module, file, line }));
  return { rows, unreviewed };
}

/**
 * @param {readonly PlacedCall[]} unreviewed
 * @returns {string}
 */
export const unreviewedText = (unreviewed) => `${JSON.stringify({ unreviewed }, null, 2)}\n`;

/**
 * The text of rows.mjs.
 * @param {readonly Row[]} rows
 * @param {string} sha
 * @returns {string}
 */
export function render(rows, sha) {
  const protectedCount = rows.filter((r) => r[4]).length;
  const codeCount = rows.filter((r) => r[5] === "code").length;
  const body = rows.map((r) => `  ${JSON.stringify(r)},`).join("\n");
  return `/* GENERATED: do not edit by hand. setup-words R10, R15 (R1's rule; DEC-179, DEC-257; K3366, K3930): the interface's word
   list, docs/development/ux-substrate/screens/words.json (${rows.length - codeCount} design words, ${protectedCount} protected; SHA-256
   ${sha}) followed by ${codeCount} sentences written first in code, each [key, en, note, means, protected, origin]: key,
   en, note (or null) and protected as the file gives them, means the en of the word's sibling .means or .does entry
   (the nearest dotted prefix of at least two segments holding one), or null, origin "design" (a row of the file) or
   "code" (a localize(id, en) call whose id the file lacks). WORDS_COMMIT is the first 10 hex digits of that SHA-256. The list
   and each row are frozen (R3). Written by \`node bio-plane/src/setup-words/build.mjs\` from the repository root
   (\`--check\` finds it stale); bio-plane/test/m/setup-words/ checks it. */
/**
 * One word of the list (R1, R15): its key, its English, its note or null, the English of its sibling .means or .does
 * entry or null, whether it is protected, and its origin.
 * @typedef {readonly [key: string, en: string, note: string | null, means: string | null, protected: boolean, origin: "design" | "code"]} WordRow
 */
/** @type {string} the list's version: the first 10 hex digits of the SHA-256 of words.json's bytes */
export const WORDS_COMMIT = ${JSON.stringify(sha.slice(0, 10))};
/** @type {WordRow[]} */
const rows = [
${body}
];
/** @type {readonly WordRow[]} the list, frozen with each row (R3) */
export const WORD_ROWS = Object.freeze(rows.map((row) => Object.freeze(row)));
`;
}

/* R17: every Latin letter an accented form, the sentence lengthened by about a third and bracketed, placeholders kept. */
const PSEUDO_LOWER = "åƀçðéƒĝĥïĵķļɱñöþǫŕšţüṽŵẋýž";
const PSEUDO_UPPER = "ÅƁÇÐÉƑĜĤÏĴĶĻṀÑÖÞǪŔŠŢÜṼŴẌÝŽ";
/**
 * @param {string} en
 * @returns {string}
 */
export function pseudo(en) {
  /**
   * @param {string} s
   * @returns {string}
   */
  const accent = (s) => s.replace(/[a-z]/g, (c) => PSEUDO_LOWER.charAt(c.charCodeAt(0) - 97)).replace(/[A-Z]/g, (c) => PSEUDO_UPPER.charAt(c.charCodeAt(0) - 65));
  const body = en.split(/(\{[A-Za-z0-9_]+\})/).map((p, i) => (i % 2 ? p : accent(p))).join("");
  const pad = Math.ceil(en.replace(PLACEHOLDER, "").length / 3);
  return `[${body}${pad ? ` ${"ƥáđ".repeat(Math.ceil(pad / 3)).slice(0, pad - 1)}` : ""}]`;
}

/**
 * @param {readonly Row[]} rows
 * @param {string} sha
 * @returns {string}
 */
export function renderPseudo(rows, sha) {
  const out = rows.map((r) => [r[0], pseudo(r[1]), ...r.slice(2)]);
  return `/* GENERATED PSEUDO-LOCALE ROWS (setup-words R17): never commit, never import from the module. Every en of the list at
   SHA-256 ${sha} transformed for a pseudo-locale walk. */
export const WORDS_COMMIT = ${JSON.stringify(sha.slice(0, 10))};
export const WORD_ROWS = Object.freeze([
${out.map((r) => `  ${JSON.stringify(r)},`).join("\n")}
].map((row) => Object.freeze(row)));
`;
}

/* The first difference between the file on disk and what the generator writes, or null: a word first (by its key, in
   the list's order), then the rest of the text. */
/**
 * @param {string} have
 * @param {string} want
 * @returns {string | null}
 */
export function firstDifference(have, want) {
  if (have === want) return null;
  const a = have.split("\n"), b = want.split("\n");
  /**
   * @param {string[]} lines
   * @returns {string[]}
   */
  const rowsOnly = (lines) => lines.filter((l) => l.startsWith("  [\""));
  const ra = rowsOnly(a), rb = rowsOnly(b);
  for (let i = 0; i < Math.max(ra.length, rb.length); i++)
    if (ra[i] !== rb[i]) {
      const key = (rb[i] ?? ra[i] ?? "").match(/^ {2}\["((?:[^"\\]|\\.)*)"/)?.[1];
      return `word ${i + 1} (${key}): have ${JSON.stringify(ra[i] ?? null)}, the file gives ${JSON.stringify(rb[i] ?? null)}`;
    }
  for (let i = 0; i < Math.max(a.length, b.length); i++)
    if (a[i] !== b[i]) return `line ${i + 1}: have ${JSON.stringify(a[i] ?? null)}, the file gives ${JSON.stringify(b[i] ?? null)}`;
  return "differs";
}

/**
 * Everything the generator writes for a tree.
 * @param {{ root?: string, wordsPath?: string }} [where] the tree's root and words.json's path; absent are this tree's
 * @returns {Built}
 * @throws {Error} as rowsOf's, extract's and combine's
 */
export function build({ root = ROOT, wordsPath = join(root, WORDS_FROM_ROOT) } = {}) {
  const bytes = readFileSync(wordsPath);
  const { rows, unreviewed } = combine(rowsOf(bytes), extract(root));
  const sha = versionOf(bytes);
  return { rows, sha, text: render(rows, sha), review: unreviewedText(unreviewed) };
}

/* The readers of this module's files that other modules' tests and scripts read (S5): each reads the file as it stands
   in this tree, from this module's own anchor, decodes it to its stated kind and hands it back. They change no file
   and keep nothing between calls. Each throws the file system's own error when the file is absent, and an Error
   beginning "setup-words build:" when the file does not have the kind stated. Never imported by the module (R4). */

/** @import { WordError } from "./index.mjs" */
/* The codes of the errors `word` and `localize` throw (R11, R14). */
const WORD_CODES = new Set(["UNKNOWN_WORD", "WORD_VAR_MISSING", "BAD_WORD_ID", "BAD_WORD_EN"]);
/**
 * R11, R14: true exactly when `e` is an error `word` or `localize` (index.mjs) throws: an Error whose `code` is one of
 * `UNKNOWN_WORD`, `WORD_VAR_MISSING`, `BAD_WORD_ID` or `BAD_WORD_EN` and whose message begins with that code.
 * @param {unknown} e a caught value
 * @returns {e is WordError}
 */
export const isWordError = (e) =>
  e instanceof Error && "code" in e && typeof e.code === "string" && WORD_CODES.has(e.code) && e.message.startsWith(`${e.code}: `);

/**
 * A JSON object of one of this module's files, read by its own fields.
 * @typedef {Readonly<Record<string, unknown>>} JsonObject
 */
/**
 * @param {unknown} v
 * @returns {v is JsonObject}
 */
const isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
/**
 * @param {unknown} v
 * @param {string} what
 * @returns {string[]}
 */
const stringsOf = (v, what) => {
  const list = listOf(v);
  if (!list) throw fail(`${what} is not a list`);
  return list.map((s, i) => { if (typeof s !== "string") throw fail(`${what}[${i}] is not a text`); return s; });
};
/**
 * @param {unknown} v
 * @param {string} what
 * @returns {Record<string, number>}
 */
const countsOf = (v, what) => {
  if (!isRecord(v)) throw fail(`${what} is not an object`);
  /** @type {Record<string, number>} */
  const out = {};
  for (const [k, n] of Object.entries(v)) { if (typeof n !== "number") throw fail(`${what}.${k} is not a number`); out[k] = n; }
  return out;
};

/**
 * @param {unknown} v
 * @param {string} what
 * @returns {Record<string, number | "*">}
 */
const readCountsOf = (v, what) => {
  if (!isRecord(v)) throw fail(`${what} is not an object`);
  /** @type {Record<string, number | "*">} */
  const out = {};
  for (const [k, n] of Object.entries(v)) { if (typeof n !== "number" && n !== "*") throw fail(`${what}.${k} is neither a number nor "*"`); out[k] = n; }
  return out;
};

/**
 * One word of `words.json` as the file holds it (R1): its key, its English, its protected mark, and, where the file
 * gives them, the source it was settled by and its note.
 * @typedef {Object} WordsFileWord
 * @property {string} key
 * @property {string} en
 * @property {boolean} protected
 * @property {string} [source]
 * @property {string} [note]
 */
/**
 * `docs/development/ux-substrate/screens/words.json` as it stands in the tree: its words in the file's order, and the
 * counts it states (`total`, `protected`, and one count for each key's first segment).
 * @typedef {Object} WordsFile
 * @property {WordsFileWord[]} words
 * @property {Record<string, number>} counts
 */
/**
 * The design's word list, `words.json`, as it stands in this tree (R1, R10): every word in the file's order, with each
 * field the file gives it, and the file's stated counts.
 * @returns {WordsFile}
 * @throws {Error} when the file is absent or a word lacks its key, English or protected mark
 */
export function readWordsFile() {
  /** @type {unknown} */
  const file = JSON.parse(readFileSync(WORDS_PATH, "utf8"));
  if (!isRecord(file)) throw fail("words.json is not an object");
  const list = listOf(file.words);
  if (!list) throw fail("words.json holds no words list");
  const words = list.map((w, i) => {
    if (!isRecord(w) || typeof w.key !== "string" || typeof w.en !== "string" || typeof w.protected !== "boolean")
      throw fail(`words.json: word ${i} lacks its key, en or protected mark`);
    /** @type {WordsFileWord} */
    const word = { key: w.key, en: w.en, protected: w.protected };
    if (typeof w.source === "string") word.source = w.source;
    if (typeof w.note === "string") word.note = w.note;
    return word;
  });
  return { words, counts: countsOf(file.counts, "words.json counts") };
}

/**
 * A string a module leaves unkeyed, with where it is and why (DEC-258).
 * @typedef {Object} UnkeyedString
 * @property {string} file
 * @property {number} line
 * @property {string} text
 * @property {string} why
 */
/**
 * One module's entry in `words-reads.json` (DEC-258): the keys of `words.json` it reads, its counts, the strings it
 * leaves unkeyed, and, where the file gives them, the keys it no longer reads, the files beside its folder that it
 * reads from, and the file's note and batch for it.
 * @typedef {Object} WordsReadsModule
 * @property {string[]} reads
 * @property {Record<string, number | "*">} counts each count, or "*" where the module reads every key (setup-words' own)
 * @property {UnkeyedString[]} unkeyed
 * @property {string[]} [retired]
 * @property {string[]} [files]
 * @property {string} [note]
 * @property {string} [batch]
 */
/**
 * `docs/development/ux-substrate/screens/words-reads.json` as it stands in the tree: each module's entry, by module name.
 * @typedef {Object} WordsReadsFile
 * @property {Record<string, WordsReadsModule>} modules
 */
/**
 * The design's record of which words each module reads, `words-reads.json`, as it stands in this tree (DEC-258).
 * @returns {WordsReadsFile}
 * @throws {Error} when the file is absent or an entry lacks its reads, counts or unkeyed list
 */
export function readWordsReads() {
  /** @type {unknown} */
  const file = JSON.parse(readFileSync(join(ROOT, "docs/development/ux-substrate/screens/words-reads.json"), "utf8"));
  if (!isRecord(file) || !isRecord(file.modules)) throw fail("words-reads.json holds no modules");
  /** @type {Record<string, WordsReadsModule>} */
  const modules = {};
  for (const [name, m] of Object.entries(file.modules)) {
    const at = `words-reads.json modules.${name}`;
    if (!isRecord(m)) throw fail(`${at} is not an object`);
    const unkeyedList = listOf(m.unkeyed);
    if (!unkeyedList) throw fail(`${at}.unkeyed is not a list`);
    const unkeyed = unkeyedList.map((u, i) => {
      if (!isRecord(u) || typeof u.file !== "string" || typeof u.line !== "number" || typeof u.text !== "string" || typeof u.why !== "string")
        throw fail(`${at}.unkeyed[${i}] lacks its file, line, text or why`);
      return { file: u.file, line: u.line, text: u.text, why: u.why };
    });
    /** @type {WordsReadsModule} */
    const entry = { reads: stringsOf(m.reads, `${at}.reads`), counts: readCountsOf(m.counts, `${at}.counts`), unkeyed };
    if (m.retired !== undefined) entry.retired = stringsOf(m.retired, `${at}.retired`);
    if (m.files !== undefined) entry.files = stringsOf(m.files, `${at}.files`);
    if (typeof m.note === "string") entry.note = m.note;
    if (typeof m.batch === "string") entry.batch = m.batch;
    modules[name] = entry;
  }
  return { modules };
}

/**
 * One module of the earlier process's module list, `build/modules.json`: its id, its layer, the paths of its code and
 * of its tests, and the modules it names as used.
 * @typedef {Object} ModuleListEntry
 * @property {string} id
 * @property {number} layer
 * @property {string[]} paths
 * @property {string[]} tests
 * @property {string[]} uses
 */
/**
 * `build/modules.json` as it stands in the tree: its status line, the paths it names as not product, and its modules in
 * the file's order.
 * @typedef {Object} ModuleList
 * @property {string} status
 * @property {string[]} not_product
 * @property {ModuleListEntry[]} modules
 */
/**
 * The earlier process's module list, `build/modules.json`, as it stands in this tree (the list the generator reads to
 * place each `localize` call, R15).
 * @returns {ModuleList}
 * @throws {Error} when the file is absent or a module lacks one of its fields
 */
export function readModuleList() {
  /** @type {unknown} */
  const file = JSON.parse(readFileSync(join(ROOT, "build/modules.json"), "utf8"));
  if (!isRecord(file) || typeof file.status !== "string") throw fail("build/modules.json holds no status");
  const list = listOf(file.modules);
  if (!list) throw fail("build/modules.json holds no modules list");
  const modules = list.map((m, i) => {
    if (!isRecord(m) || typeof m.id !== "string" || typeof m.layer !== "number") throw fail(`build/modules.json: module ${i} lacks its id or layer`);
    const at = `build/modules.json ${m.id}`;
    return { id: m.id, layer: m.layer, paths: stringsOf(m.paths, `${at}.paths`), tests: stringsOf(m.tests, `${at}.tests`), uses: stringsOf(m.uses, `${at}.uses`) };
  });
  return { status: file.status, not_product: stringsOf(file.not_product, "build/modules.json not_product"), modules };
}

/**
 * The owner's product rulings, `docs/development/DECISIONS.md`, as it stands in this tree: its whole text.
 * @returns {string}
 * @throws {Error} when the file is absent
 */
export const readDecisionsText = () => readFileSync(join(ROOT, "docs/development/DECISIONS.md"), "utf8");

/* A module's name in the earlier process's requirements folder: lower-case letters, digits and hyphens. */
const MODULE_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/**
 * The earlier process's requirements file of one module, `build/requirements/<module>.md`, as it stands in this tree:
 * its whole text.
 * @param {string} module the module's name
 * @bound module: lower-case letters, digits and single hyphens, neither first nor last
 * @returns {string}
 * @throws {Error} when the name is outside its bound, or the file is absent
 */
export function readRequirementsText(module) {
  if (!MODULE_NAME.test(module)) throw fail(`${JSON.stringify(module)} is not a module's name`);
  return readFileSync(join(ROOT, "build/requirements", `${module}.md`), "utf8");
}

/* The design files' folder: the Screens document, its registry and word files, and the visual language. */
const DESIGN_FROM_ROOT = "docs/development/ux-substrate";
/**
 * A path inside the design folder, from its parts: each part a name, never empty, `.` or `..`, and holding no `/` or `\`.
 * @param {string} path
 * @returns {string}
 */
const designPath = (path) => {
  const parts = path.split("/");
  for (const p of parts) if (p === "" || p === "." || p === ".." || p.includes("\\")) throw fail(`${JSON.stringify(path)} is not a path inside the design folder`);
  return join(ROOT, DESIGN_FROM_ROOT, ...parts);
};
/**
 * A file of the design folder, `docs/development/ux-substrate/<path>`, as it stands in this tree: its text, read as UTF-8.
 * @param {string} path the file's path inside the folder, its parts joined by `/` (`screens/registry.json`,
 *   `visual-language/civicsmith.css`)
 * @bound path: relative, its parts joined by "/", no part empty, "." or ".."
 * @returns {string}
 * @throws {Error} when the path is outside its bound, or the file is absent
 */
export const readDesignText = (path) => readFileSync(designPath(path), "utf8");
/**
 * A file of the design folder, `docs/development/ux-substrate/<path>`, as it stands in this tree: its bytes.
 * @param {string} path as readDesignText's
 * @bound path: relative, its parts joined by "/", no part empty, "." or ".."
 * @returns {Uint8Array}
 * @throws {Error} when the path is outside its bound, or the file is absent
 */
export const readDesignBytes = (path) => Uint8Array.from(readFileSync(designPath(path)));
/**
 * The names of the entries of a folder of the design folder, `docs/development/ux-substrate/<path>`, as it stands in
 * this tree, in name order.
 * @param {string} path as readDesignText's (`visual-language/fonts`)
 * @bound path: relative, its parts joined by "/", no part empty, "." or ".."
 * @returns {string[]}
 * @throws {Error} when the path is outside its bound, or the folder is absent
 */
export const listDesignFolder = (path) => readdirSync(designPath(path)).sort();

/**
 * A JavaScript text parsed by the vendored acorn (`ecmaVersion` latest, as a module), its syntax tree's root: a
 * `Program` node, each node read by its own fields (ESTree), with `start` and `end` offsets, and `loc` lines when asked.
 * @param {string} source a JavaScript text
 * @param {{ locations?: boolean }} [options] `locations` true adds each node's `loc`; absent is false
 * @returns {AstNode}
 * @throws {SyntaxError} when the text is not a JavaScript module
 */
export function parseModule(source, { locations = false } = {}) {
  /** @type {unknown} */
  const ast = parse(source, { ecmaVersion: "latest", sourceType: "module", locations });
  if (!isNode(ast)) throw fail("the parser gave no syntax tree");
  return ast;
}

/**
 * @param {string[]} argv
 * @returns {number} the exit code
 */
function main(argv) {
  /**
   * The word after `name`, or undefined when `name` is not given.
   * @param {string} name
   * @returns {string | undefined}
   */
  const given = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  /**
   * @param {string} name
   * @param {string} dflt
   * @returns {string}
   */
  const opt = (name, dflt) => {
    if (!argv.includes(name)) return dflt;
    const v = given(name);
    if (v === undefined) throw fail(`${name} names no path`);
    return v;
  };
  const root = opt("--root", ROOT);
  const out = opt("--out", argv.includes("--pseudo") ? (given("--root") ? join(root, ROWS_FROM_ROOT.replace("rows.mjs", "rows.pseudo.mjs")) : PSEUDO_PATH) : join(root, ROWS_FROM_ROOT));
  const review = opt("--unreviewed", join(dirname(out), "words-unreviewed.json"));
  /** @type {Built} */
  let made;
  try { made = build({ root, wordsPath: opt("--words", join(root, WORDS_FROM_ROOT)) }); }
  catch (e) { process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`); return 1; }
  if (argv.includes("--pseudo")) {
    writeFileSync(out, renderPseudo(made.rows, made.sha));
    process.stdout.write(`setup-words: wrote ${out}\n`);
    return 0;
  }
  if (argv.includes("--check")) {
    /**
     * @param {string} p
     * @returns {string | null}
     */
    const read = (p) => { try { return readFileSync(p, "utf8"); } catch { return null; } };
    const haveRows = read(out), haveReview = read(review);
    const d = haveRows === null ? "the generated list is absent" : firstDifference(haveRows, made.text);
    if (d) { process.stderr.write(`setup-words: ${out} is stale: ${d}\n`); return 1; }
    if (haveReview !== made.review) { process.stderr.write(`setup-words: ${review} is stale or absent\n`); return 1; }
    process.stdout.write("setup-words: rows.mjs and words-unreviewed.json match words.json and the source\n");
    return 0;
  }
  writeFileSync(out, made.text);
  writeFileSync(review, made.review);
  process.stdout.write(`setup-words: wrote ${out} and ${review}\n`);
  return 0;
}

/* Run as a program (Node gives the main script's absolute path as argv[1]): the generator's command line. */
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main(process.argv.slice(2));
