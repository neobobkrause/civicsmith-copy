/* `localize`, the extraction, the review list, the pseudo-locale rows and the refusal of formatted arguments (R13–R18; K3930).
   The generator runs over fixture trees (a git repository in a temporary directory holding a module list, a
   words.json and some source), never over the real tree except for the invariants of the real list. The fixtures'
   sentences are test data, not the product's words. The lists the generator writes are read back by their rows, one
   JSON row to a line, as it writes them. */
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { WORD_ROWS, hasWord, localize, word } from "../../../src/setup-words/index.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../../../..");
const BUILD = join(ROOT, "bio-plane/src/setup-words/build.mjs");
const UNREVIEWED = join(ROOT, "bio-plane/src/setup-words/words-unreviewed.json");
/**
 * @param {string} en
 * @returns {string[]}
 */
const placeholders = (en) => [...en.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map((m) => m[1] ?? "");

/**
 * A word of a fixture's words.json.
 * @typedef {{ key: string, en: string, note?: string, protected?: boolean }} FixtureWord
 */
/**
 * A row as the generator writes it: [key, en, note, means, protected, origin].
 * @typedef {[key: string, en: string, note: string | null, means: string | null, protected: boolean, origin: string]} WrittenRow
 */
/**
 * An entry of the review list (R16).
 * @typedef {{ id: string, en: string, module: string, file: string, line: number }} Unreviewed
 */

/**
 * A value's elements when it is a list, else undefined.
 * @param {unknown} v
 * @returns {readonly unknown[] | undefined}
 */
const listOf = (v) => (Array.isArray(v) ? v : undefined);

/* a fixture tree: files by path; returns its root */
/**
 * @param {Readonly<Record<string, string>>} files
 * @param {readonly FixtureWord[]} wordsList
 * @returns {string}
 */
function tree(files, wordsList) {
  const dir = mkdtempSync(join(tmpdir(), "setup-words-ext-"));
  /**
   * @param {string} p
   * @param {string} text
   * @returns {void}
   */
  const put = (p, text) => { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), text); };
  put("build/modules.json", JSON.stringify({ modules: [
    { id: "mod-one", layer: 1, paths: ["src/one/"], tests: ["test/one/"], uses: [] },
    { id: "mod-two", layer: 1, paths: ["src/two/"], tests: ["test/two/"], uses: [] },
  ] }));
  put(join("docs", "development", "ux-substrate", "screens", "words.json"), JSON.stringify({ counts: { total: wordsList.length }, words: wordsList }));
  for (const [p, text] of Object.entries(files)) put(p, text);
  execFileSync("git", ["init", "-q"], { cwd: dir });
  execFileSync("git", ["add", "-A"], { cwd: dir });
  return dir;
}
/**
 * The generator run as a program over a tree: its exit code, and what it wrote (its output, with its errors on a failure).
 * @param {string} root
 * @param {string[]} args
 * @returns {{ code: number | null, out: string }}
 */
const run = (root, ...args) => {
  const r = spawnSync("node", [BUILD, "--root", root, ...args], { cwd: HERE, encoding: "utf8", stdio: "pipe" });
  return r.status === 0 ? { code: 0, out: r.stdout } : { code: r.status, out: `${r.stdout}${r.stderr}` };
};
/**
 * The rows a list the generator wrote holds, read from its row lines (each `  [<JSON row>],`).
 * @param {string} path
 * @returns {WrittenRow[]}
 */
const rowsOf = (path) => readFileSync(path, "utf8").split("\n").filter((l) => l.startsWith("  [")).map((l) => {
  const row = listOf(JSON.parse(l.slice(2, l.endsWith(",") ? -1 : undefined)));
  assert.ok(row && row.length === 6, l);
  const [key, en, note, means, held, origin] = row;
  assert.ok(typeof key === "string" && typeof en === "string" && typeof held === "boolean" && typeof origin === "string", l);
  assert.ok((note === null || typeof note === "string") && (means === null || typeof means === "string"), l);
  return [key, en, note, means, held, origin];
});
/**
 * The review list's text, read as R16 writes it; the test fails on any other shape.
 * @param {string} text
 * @returns {{ keys: string[], unreviewed: Unreviewed[], entryKeys: string[][] }}
 */
const reviewOf = (text) => {
  const raw = JSON.parse(text);
  assert.ok(typeof raw === "object" && raw !== null && "unreviewed" in raw);
  const list = listOf(raw.unreviewed);
  assert.ok(list);
  /** @type {Unreviewed[]} */
  const unreviewed = [];
  /** @type {string[][]} */
  const entryKeys = [];
  for (const e of list) {
    assert.ok(typeof e === "object" && e !== null && "id" in e && "en" in e && "module" in e && "file" in e && "line" in e);
    const { id, en, module, file, line } = e;
    assert.ok(typeof id === "string" && typeof en === "string" && typeof module === "string" && typeof file === "string" && typeof line === "number");
    unreviewed.push({ id, en, module, file, line });
    entryKeys.push(Object.keys(e));
  }
  return { keys: Object.keys(raw), unreviewed, entryKeys };
};
/**
 * The row of `key` in `rows`; the test fails when there is none.
 * @param {readonly WrittenRow[]} rows
 * @param {string} key
 * @returns {WrittenRow}
 */
const rowAt = (rows, key) => { const r = rows.find((x) => x[0] === key); assert.ok(r, key); return r; };
/**
 * The `i`th of a list; the test fails when there is none.
 * @template T
 * @param {readonly T[]} list
 * @param {number} i
 * @returns {T}
 */
const nth = (list, i) => { const v = list[i]; assert.ok(v !== undefined, `entry ${i}`); return v; };

/** @type {FixtureWord[]} */
const DESIGN = [
  { key: "fix.held.row", en: "Held {n} times", note: "a note", protected: true },
  { key: "fix.held.plain", en: "Plain", protected: false },
];
const SOURCE = [
  'import { localize } from "../setup-words/index.mjs";',
  'localize("fix.held.row", "Another draft of {n}", { n: 1 });',
  'localize("one.area.newid", "A new {name}", { name: "x" });',
  "localize(`one.area.template`, `Template sentence`);",
  'localize("one.area.newid", "A new {name}");',
  'function local(localize) { return localize(someId, someText); }',
  "const f = () => { const localize = (a) => a; return localize(1); };",
].join("\n");

test("R15 the extraction reads localize(id, en) calls of the product source with a parser: the file's rows come first with origin design (a call on a held id changes nothing: the row wins), then one code row per new id in id order with note and means null and protected false; a template literal without ${} counts as a literal, a localize the file declares itself is not the call, and tests, bundles, vendored code and fixtures are not read", () => {
  const root = tree({
    "src/one/a.mjs": SOURCE,
    "src/two/b.mjs": 'localize("two.area.second", "Second");\nlocalize("one.area.alpha", "Alpha");',
    "src/two/dist/bundle.mjs": 'localize("two.dist.dup", "Never read");',
    "src/two/vendor/v.mjs": 'localize("two.vendor.dup", "Never read");',
    "src/two/fixtures/f.mjs": 'localize("two.fixture.dup", "Never read");',
    "src/two/x.test.mjs": 'localize("two.test.dup", "Never read");',
    "test/one/c.mjs": 'localize("one.tests.dup", "Never read");',
    "elsewhere/z.mjs": 'localize("none.owned.dup", "Never read");',
  }, DESIGN);
  try {
    const out = join(root, "out/rows.mjs");
    mkdirSync(join(root, "out"));
    const r = run(root, "--out", out);
    assert.equal(r.code, 0, r.out);
    const rows = rowsOf(out);
    assert.deepEqual(rows.map((x) => x[0]), ["fix.held.row", "fix.held.plain", "one.area.alpha", "one.area.newid", "one.area.template", "two.area.second"]);
    assert.deepEqual(rows[0], ["fix.held.row", "Held {n} times", "a note", null, true, "design"]);
    assert.equal(nth(rows, 1)[5], "design");
    assert.deepEqual(rows[3], ["one.area.newid", "A new {name}", null, null, false, "code"]);
    assert.equal(nth(rows, 4)[1], "Template sentence");
    assert.ok(rows.slice(2).every((x) => x[5] === "code" && x[2] === null && x[3] === null && x[4] === false));
    assert.equal(run(root, "--check", "--out", out).code, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("R15 control: one id extracted with two different en fails naming both places, so does a non-literal en, a non-literal id, and an id that is not dotted; --check covers the extracted rows, failing when a sentence in the source changes", () => {
  /** @type {Array<[name: string, files: Readonly<Record<string, string>>, pattern: RegExp]>} */
  const cases = [
    ["two en", { "src/one/a.mjs": 'localize("one.area.same", "First");', "src/two/b.mjs": 'localize("one.area.same", "Second");' }, /one\.area\.same[^]*src\/one\/a\.mjs:1[^]*src\/two\/b\.mjs:1/],
    ["variable en", { "src/one/a.mjs": 'const s = "x";\nlocalize("one.area.v", s);' }, /src\/one\/a\.mjs:2/],
    ["template en", { "src/one/a.mjs": "localize(\"one.area.v\", `a ${b}`);" }, /src\/one\/a\.mjs:1/],
    ["variable id", { "src/one/a.mjs": "localize(id, \"x\");" }, /src\/one\/a\.mjs:1/],
    ["one argument", { "src/one/a.mjs": 'localize("one.area.v");' }, /src\/one\/a\.mjs:1/],
    ["bad id", { "src/one/a.mjs": 'localize("single", "x");' }, /single/],
  ];
  for (const [name, files, pattern] of cases) {
    const root = tree(files, DESIGN);
    try {
      const r = run(root, "--out", join(root, "rows.mjs"));
      assert.notEqual(r.code, 0, name);
      assert.match(r.out, pattern, name);
    } finally { rmSync(root, { recursive: true, force: true }); }
  }
  const root = tree({ "src/one/a.mjs": 'localize("one.area.new", "Draft");' }, DESIGN);
  try {
    const out = join(root, "rows.mjs");
    assert.equal(run(root, "--out", out).code, 0);
    assert.equal(run(root, "--check", "--out", out).code, 0);
    writeFileSync(join(root, "src/one/a.mjs"), 'localize("one.area.new", "Changed draft");');
    const stale = run(root, "--check", "--out", out);
    assert.notEqual(stale.code, 0);
    assert.match(stale.out, /one\.area\.new/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("R16 the generator writes words-unreviewed.json beside the list: one entry per code-origin row in id order with its id, en, module, file and line; the id the file holds is not listed; --check covers it", () => {
  const root = tree({ "src/one/a.mjs": SOURCE, "src/two/b.mjs": '\n\nlocalize("one.area.alpha", "Alpha");' }, DESIGN);
  try {
    const out = join(root, "rows.mjs");
    assert.equal(run(root, "--out", out).code, 0);
    const review = join(root, "words-unreviewed.json");
    const list = reviewOf(readFileSync(review, "utf8"));
    assert.deepEqual(list.keys, ["unreviewed"]);
    assert.deepEqual(list.unreviewed.map((e) => e.id), ["one.area.alpha", "one.area.newid", "one.area.template"]);
    assert.deepEqual(list.unreviewed[0], { id: "one.area.alpha", en: "Alpha", module: "mod-two", file: "src/two/b.mjs", line: 3 });
    assert.deepEqual(list.unreviewed[1], { id: "one.area.newid", en: "A new {name}", module: "mod-one", file: "src/one/a.mjs", line: 3 });
    assert.ok(!list.unreviewed.some((e) => e.id === "fix.held.row"));
    assert.equal(run(root, "--check", "--out", out).code, 0);
    writeFileSync(review, JSON.stringify({ unreviewed: [] }));
    const stale = run(root, "--check", "--out", out);
    assert.notEqual(stale.code, 0);
    assert.match(stale.out, /words-unreviewed\.json/);
    rmSync(review);
    assert.notEqual(run(root, "--check", "--out", out).code, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("R16 the real tree's review list is exactly its code-origin rows in id order, each placed in a file of the tree", () => {
  const { unreviewed: list, entryKeys } = reviewOf(readFileSync(UNREVIEWED, "utf8"));
  const code = WORD_ROWS.filter((r) => r[5] === "code");
  assert.deepEqual(list.map((e) => e.id), code.map((r) => r[0]));
  assert.deepEqual(list.map((e) => e.id), [...list.map((e) => e.id)].sort());
  for (const [i, e] of list.entries()) {
    assert.deepEqual(entryKeys[i], ["id", "en", "module", "file", "line"]);
    assert.equal(e.en, code.find((r) => r[0] === e.id)?.[1]);
    assert.ok(Number.isInteger(e.line) && e.line > 0);
  }
  assert.equal(run(ROOT, "--check").code, 0);
});

test("R17 --pseudo writes the rows with every en transformed: bracketed, lengthened by about a third, each {name} placeholder unchanged and in place, no ASCII letter left outside the placeholders; the module never imports the pseudo rows, and nothing else of a row changes", () => {
  const root = tree({ "src/one/a.mjs": 'localize("one.area.new", "Pay {amount} to {who}, now");' }, [...DESIGN, { key: "fix.held.two", en: "{a} and {b}: {a}" }, { key: "fix.held.digits", en: "No. 7: 100%" }]);
  try {
    const out = join(root, "pseudo.mjs");
    const r = run(root, "--pseudo", "--out", out);
    assert.equal(r.code, 0, r.out);
    const base = join(root, "rows.mjs");
    assert.equal(run(root, "--out", base).code, 0);
    const plain = rowsOf(base), rows = rowsOf(out);
    assert.equal(rows.length, plain.length);
    rows.forEach((row, i) => {
      const was = nth(plain, i);
      assert.equal(row[0], was[0]);
      assert.deepEqual(row.slice(2), was.slice(2));
      assert.deepEqual(placeholders(row[1]), placeholders(was[1]), row[0]);
      assert.match(row[1], /^\[.*\]$/s);
      assert.doesNotMatch(row[1].replace(/\{[A-Za-z0-9_]+\}/g, ""), /[A-Za-z]/, row[0]);
      assert.notEqual(row[1], was[1]);
      const own = was[1].replace(/\{[A-Za-z0-9_]+\}/g, "").length;
      assert.ok(row[1].length - 2 - was[1].length >= Math.floor(own / 4), row[0]);
    });
    assert.ok(rowAt(rows, "fix.held.digits")[1].includes("7"));
    assert.equal(rowAt(rows, "fix.held.two")[1].startsWith("[{a}"), true);
    assert.ok(!readFileSync(join(ROOT, "bio-plane/src/setup-words/index.mjs"), "utf8").includes("pseudo"));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("R17 over the whole real list: every sentence is transformed, every placeholder survives, no ASCII letter is left outside a placeholder", () => {
  const dir = mkdtempSync(join(tmpdir(), "setup-words-pseudo-"));
  try {
    const out = join(dir, "rows.pseudo.mjs");
    assert.equal(run(ROOT, "--pseudo", "--out", out).code, 0);
    const rows = rowsOf(out);
    assert.equal(rows.length, WORD_ROWS.length);
    rows.forEach((row, i) => {
      assert.deepEqual(placeholders(row[1]), placeholders(nth(WORD_ROWS, i)[1]), row[0]);
      assert.doesNotMatch(row[1].replace(/\{[A-Za-z0-9_]+\}/g, ""), /[A-Za-z]/, row[0]);
    });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("R18 a row whose en holds a plural, select or other formatted argument fails the generator, naming the id; so does a code row; a plain {name} placeholder does not, nor braces with a comma that name no ICU argument type", () => {
  const forms = ["{n, plural, one {a thing} other {things}}", "{who, select, a {x} other {y}}", "{ n , number}", "{d, date, short}"];
  for (const form of forms) {
    const root = tree({}, [...DESIGN, { key: "fix.held.formatted", en: `Has ${form}` }]);
    try {
      const r = run(root, "--out", join(root, "rows.mjs"));
      assert.notEqual(r.code, 0, form);
      assert.match(r.out, /fix\.held\.formatted/, form);
    } finally { rmSync(root, { recursive: true, force: true }); }
  }
  const root = tree({ "src/one/a.mjs": 'localize("one.area.formatted", "{n, plural, one {x} other {y}}");' }, DESIGN);
  try {
    const r = run(root, "--out", join(root, "rows.mjs"));
    assert.notEqual(r.code, 0);
    assert.match(r.out, /one\.area\.formatted/);
  } finally { rmSync(root, { recursive: true, force: true }); }
  /* braces with a comma that name no ICU argument type are text */
  const ok = tree({ "src/one/a.mjs": 'localize("one.area.plain", "{n} and {m}: a shape {amount, units}");' }, DESIGN);
  try { assert.equal(run(ok, "--out", join(ok, "rows.mjs")).code, 0); } finally { rmSync(ok, { recursive: true, force: true }); }
});

/**
 * The first row of the list whose English holds at least `count` placeholders (exactly, when `exact`); the test fails when none does.
 * @param {number} count
 * @param {boolean} exact
 * @returns {readonly [string, string, ...unknown[]]}
 */
const withPlaceholders = (count, exact) => {
  const r = WORD_ROWS.find((x) => (exact ? placeholders(x[1]).length === count : placeholders(x[1]).length >= count));
  assert.ok(r, `the list holds a word with ${count} placeholders`);
  return r;
};
/**
 * A pattern matching a text that holds each of `parts`, written out.
 * @param {string[]} parts
 * @returns {RegExp}
 */
const naming = (...parts) => new RegExp(parts.map((t) => `(?=[^]*${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`).join(""));

test("R14 R13 localize(id, en, vars) answers the list's row for id when it holds one, not en, and en when it does not, each {name} filled as word fills it; word and localize read one list", () => {
  const withVars = withPlaceholders(2, false);
  const none = withPlaceholders(0, true);
  assert.equal(localize(none[0], "a different draft"), none[1]);
  assert.equal(localize(none[0], "a different draft", { unused: 1 }), none[1]);
  const vars = Object.fromEntries(placeholders(withVars[1]).map((p, i) => [p, i === 0 ? "Ada" : 42]));
  assert.equal(localize(withVars[0], "draft {x}", vars), word(withVars[0], vars));
  assert.equal(localize("test.fixture.absent", "Hello {who}, {n}", { who: "Ada", n: 7 }), "Hello Ada, 7");
  assert.equal(localize("test.fixture.absent", "Hello {who}", { who: "{other}", extra: 1 }), "Hello {other}");
  assert.equal(localize("Test.Fixture-A_b.absent", "Plain"), "Plain");
  assert.equal(hasWord("test.fixture.absent"), false, "localize does not add to the list");
  /* a key of the file outside R14's id shape (it holds a `/`) is read by word only */
  for (const r of WORD_ROWS.filter((x) => /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)+$/.test(x[0]))) {
    const v = Object.fromEntries(placeholders(r[1]).map((p) => [p, `<${p}>`]));
    assert.equal(localize(r[0], "draft", v), word(r[0], v), r[0]);
  }
});

test("R14 control: a missing placeholder throws WORD_VAR_MISSING naming the id and the placeholder (for a held id and for en); a malformed id throws BAD_WORD_ID; an id with no row and no sentence throws; neither falls back to the id", () => {
  const withVars = withPlaceholders(1, false);
  const p = nth(placeholders(withVars[1]), 0);
  assert.throws(() => localize(withVars[0], "draft"), { code: "WORD_VAR_MISSING", message: naming(withVars[0], `{${p}}`) });
  for (const vars of [undefined, {}, { [p]: undefined }, { [p]: null }, { __proto__: { [p]: "x" } }])
    assert.throws(() => localize(withVars[0], "draft", vars), { code: "WORD_VAR_MISSING" });
  assert.throws(() => localize("test.fixture.absent", "Hello {who}"), { code: "WORD_VAR_MISSING", message: naming("test.fixture.absent", "{who}") });
  assert.throws(() => localize("test.fixture.absent", "Hello {who}", { other: 1 }), { code: "WORD_VAR_MISSING" });
  for (const id of ["single", "", "a..b", ".a.b", "a.b.", "a b.c", "a.b!", "a.b c", undefined, null, 7, {}])
    assert.throws(() => localize(id, "x"), { code: "BAD_WORD_ID" }, String(id));
  assert.throws(() => localize("test.fixture.absent"), { code: "BAD_WORD_EN" });
  assert.throws(() => localize("test.fixture.absent", 5), { code: "BAD_WORD_EN" });
});
