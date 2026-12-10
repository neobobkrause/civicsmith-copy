/* The interface's word list at the module's interface (R3, R4, R10–R13, the design rows of R15; DEC-179, DEC-257; K3366). `WORD_ROWS` is read
   against `docs/development/ux-substrate/screens/words.json` as it stands in the tree, word by word, with R1's rule
   stated here independently of the generator. Nothing here pins a commit, a count or a key: the file is the contract. */
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as words from "../../../src/setup-words/index.mjs";
import { WORD_ROWS, WORDS_COMMIT, word, hasWord, localize } from "../../../src/setup-words/index.mjs";
/** @import { WordRow } from "../../../src/setup-words/rows.mjs" */

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../../../..");
const SOURCE = join(ROOT, "bio-plane/src/setup-words/index.mjs");
const BUILD = join(ROOT, "bio-plane/src/setup-words/build.mjs");
const FILE = join(ROOT, "docs", "development", "ux-substrate", "screens", "words.json");

/**
 * A word of words.json as R1 reads it.
 * @typedef {Object} FileWord
 * @property {string} key
 * @property {string} en
 * @property {string | null} note absent is null
 * @property {boolean} protected
 */
/**
 * words.json as the tests read it: its words in order and its stated counts.
 * @typedef {Object} WordsFile
 * @property {FileWord[]} words
 * @property {{ total: number, protected: number }} counts
 */

/**
 * A value's elements when it is a list, else undefined.
 * @param {unknown} v
 * @returns {readonly unknown[] | undefined}
 */
const listOf = (v) => (Array.isArray(v) ? v : undefined);

/**
 * words.json's text, read as R1 reads it (key, en, note, protected), with the counts it states.
 * @param {string} text
 * @returns {WordsFile}
 */
function fileOf(text) {
  const raw = JSON.parse(text);
  assert.ok(typeof raw === "object" && raw !== null && "words" in raw && "counts" in raw, "words.json holds words and counts");
  const list = listOf(raw.words);
  assert.ok(list, "words.json's words are a list");
  const counts = raw.counts;
  assert.ok(typeof counts === "object" && counts !== null && "total" in counts && "protected" in counts);
  const { total, protected: held } = counts;
  assert.ok(typeof total === "number" && typeof held === "number");
  /** @type {FileWord[]} */
  const out = [];
  for (const w of list) {
    assert.ok(typeof w === "object" && w !== null && "key" in w && "en" in w);
    const { key, en } = w;
    const note = "note" in w ? w.note : null;
    assert.ok(typeof key === "string" && typeof en === "string" && (note === null || note === undefined || typeof note === "string"), String(key));
    out.push({ key, en, note: note ?? null, protected: "protected" in w && w.protected === true });
  }
  return { words: out, counts: { total, protected: held } };
}

const bytes = readFileSync(FILE);
const file = fileOf(bytes.toString("utf8"));

/* The sibling a word's meaning is read from: the nearest dotted prefix (at least two segments) holding a `.means` or
   `.does` entry other than the word itself; none for a `.means`/`.does` entry. */
/**
 * @param {string} key
 * @param {Map<string, FileWord>} byKey
 * @returns {string | null}
 */
function siblingOf(key, byKey) {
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

/* R10's full check, as a list of failures, so a control can show it refusing a list that is wrong. */
/**
 * @param {ReadonlyArray<readonly (string | boolean | null)[]>} rows
 * @param {WordsFile} f
 * @returns {string[]}
 */
function failures(rows, f) {
  /** @type {string[]} */
  const out = [];
  const byKey = new Map(f.words.map((w) => /** @type {[string, FileWord]} */ ([w.key, w])));
  const designRows = rows.filter((r) => r[5] === "design");
  if (designRows.length !== f.words.length) out.push(`design rows ${designRows.length}, file ${f.words.length}`);
  if (rows.slice(0, f.words.length).some((r) => r[5] !== "design")) out.push("the file's rows do not come first");
  if (new Set(rows.map((r) => r[0])).size !== rows.length) out.push("keys not distinct");
  f.words.forEach((w, i) => {
    const want = [w.key, w.en, w.note ?? null, siblingOf(w.key, byKey), w.protected === true, "design"];
    try { assert.deepEqual(rows[i], want); } catch { out.push(`row ${i} (${w.key})`); }
  });
  return out;
}

/**
 * The generator run as a program: its exit code, and what it wrote (its output, with its errors on a failure).
 * @param {string[]} args
 * @returns {{ code: number | null, out: string }}
 */
const run = (...args) => {
  const r = spawnSync("node", [BUILD, ...args], { cwd: HERE, encoding: "utf8", stdio: "pipe" });
  return r.status === 0 ? { code: 0, out: r.stdout } : { code: r.status, out: `${r.stdout}${r.stderr}` };
};

/**
 * The row of `k`; the test fails when the list has none.
 * @param {string} k
 * @returns {WordRow}
 */
const at = (k) => {
  const r = WORD_ROWS.find((x) => x[0] === k);
  assert.ok(r, `the list holds ${k}`);
  return r;
};

test("R10 WORD_ROWS equals words.json in the tree word by word: one row per word of the file, in its order, keys distinct, each [key, en, note, means, protected] with key, en, protected and note (or null) as the file gives them and means the en of its sibling .means or .does entry, or null", () => {
  assert.ok(file.words.length > 0);
  assert.deepEqual(failures(WORD_ROWS, file), []);
  const design = WORD_ROWS.filter((r) => r[5] === "design");
  assert.equal(design.length, file.counts.total);
  assert.equal(design.filter((r) => r[4]).length, file.counts.protected);
  WORD_ROWS.forEach((r) => {
    assert.equal(r.length, 6);
    assert.equal(typeof r[0], "string");
    assert.equal(typeof r[1], "string");
    assert.ok(r[2] === null || typeof r[2] === "string");
    assert.ok(r[3] === null || typeof r[3] === "string");
    assert.equal(typeof r[4], "boolean");
    assert.ok(r[5] === "design" || r[5] === "code");
  });
  /* the sibling rule by example */
  assert.equal(at("weight.reversible.name")[3], at("weight.reversible.means")[1]);
  assert.equal(at("act.publish.label.ceremony")[3], at("act.publish.does")[1]);
  assert.equal(at("weight.reversible.means")[3], null);
  assert.equal(at("act.publish.does")[3], null);
  assert.equal(at("state.undetermined")[2], "the reason always follows");
  assert.equal(at("state.empty")[2], null);
});

test("R10 WORDS_COMMIT is the first 10 hex digits of the SHA-256 of the file's bytes, the list's version; the generator's --check passes on the tree", () => {
  assert.equal(WORDS_COMMIT, createHash("sha256").update(bytes).digest("hex").slice(0, 10));
  assert.match(WORDS_COMMIT, /^[0-9a-f]{10}$/);
  const r = run("--check");
  assert.equal(r.code, 0, r.out);
});

test("R10 control: a fixture file with one en changed makes --check fail, naming the first difference; so does one with a key dropped, one with a protected mark flipped, and one with a repeated key; the check refuses a list that differs in one word, its order, a count, a note, a means or a protected mark", () => {
  const dir = mkdtempSync(join(tmpdir(), "setup-words-"));
  /**
   * @param {number} i
   * @returns {FileWord}
   */
  const wordAt = (i) => { const w = file.words[i]; assert.ok(w, `the file holds a word ${i}`); return w; };
  try {
    /**
     * @param {string} name
     * @param {(f: WordsFile) => void} edit
     * @returns {string}
     */
    const variant = (name, edit) => {
      const f = structuredClone(file);
      edit(f);
      const p = join(dir, name);
      writeFileSync(p, JSON.stringify(f));
      return p;
    };
    /**
     * @param {WordsFile} f
     * @param {number} i
     * @returns {FileWord}
     */
    const wordOf = (f, i) => { const w = f.words[i]; assert.ok(w); return w; };
    const rows = join(ROOT, "bio-plane/src/setup-words/rows.mjs");
    const changed = variant("en.json", (f) => { wordOf(f, 3).en += "!"; });
    const r = run("--check", "--words", changed, "--out", rows);
    assert.notEqual(r.code, 0);
    assert.match(r.out, /stale: word \d+/);
    assert.match(r.out, new RegExp(wordAt(3).key.replace(/\./g, "\\.")), "names the word that differs");
    assert.notEqual(run("--check", "--words", variant("drop.json", (f) => { f.words.pop(); }), "--out", rows).code, 0);
    assert.notEqual(run("--check", "--words", variant("prot.json", (f) => { wordOf(f, 0).protected = !wordOf(f, 0).protected; }), "--out", rows).code, 0);
    const dup = run("--check", "--words", variant("dup.json", (f) => { wordOf(f, 1).key = wordOf(f, 0).key; }), "--out", rows);
    assert.notEqual(dup.code, 0);
    assert.match(dup.out, /not distinct/);
    assert.notEqual(run("--check", "--words", changed, "--out", join(dir, "absent.mjs")).code, 0);
    /* the writing form, over the fixture, agrees with the check */
    const out = join(dir, "rows.mjs");
    assert.equal(run("--words", changed, "--out", out).code, 0);
    assert.equal(run("--check", "--words", changed, "--out", out).code, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  /**
   * A copy of the list, changed by `f`.
   * @param {(c: (string | boolean | null)[][]) => void} f
   * @returns {(string | boolean | null)[][]}
   */
  const swap = (f) => { const c = WORD_ROWS.map((r) => [...r]); f(c); return c; };
  /**
   * @param {(string | boolean | null)[][]} c
   * @param {number} i
   * @returns {(string | boolean | null)[]}
   */
  const rowOf = (c, i) => { const r = c[i]; assert.ok(r); return r; };
  assert.notDeepEqual(failures(swap((c) => { rowOf(c, 3)[1] += "!"; }), file), []);
  assert.notDeepEqual(failures(swap((c) => { [c[0], c[1]] = [rowOf(c, 1), rowOf(c, 0)]; }), file), []);
  assert.notDeepEqual(failures(swap((c) => { c.splice(file.words.length - 1, 1); }), file), []);
  assert.notDeepEqual(failures(swap((c) => { c.push([...rowOf(c, 0)]); }), file), []);
  const noted = WORD_ROWS.findIndex((r) => r[2] !== null);
  assert.notDeepEqual(failures(swap((c) => { rowOf(c, noted)[2] = null; }), file), []);
  const meant = WORD_ROWS.findIndex((r) => r[3] !== null);
  assert.notDeepEqual(failures(swap((c) => { rowOf(c, meant)[3] = null; }), file), []);
  assert.notDeepEqual(failures(swap((c) => { rowOf(c, 0)[4] = !rowOf(c, 0)[4]; }), file), []);
});

test("R3 WORD_ROWS and each of its rows are frozen: no write changes the list, a row or a field", () => {
  "use strict";
  assert.ok(Object.isFrozen(WORD_ROWS));
  WORD_ROWS.forEach((r) => assert.ok(Object.isFrozen(r), r[0]));
  const first = JSON.stringify(WORD_ROWS[0]);
  const n = WORD_ROWS.length;
  const row = at(WORD_ROWS[0]?.[0] ?? "");
  const last = WORD_ROWS.at(-1);
  assert.ok(last);
  assert.throws(() => { Reflect.apply(Array.prototype.push, WORD_ROWS, [["x", "x", null, null, false]]); }, TypeError);
  assert.throws(() => { Object.defineProperty(WORD_ROWS, 0, { value: ["x", "x", null, null, false] }); }, TypeError);
  assert.throws(() => { Object.defineProperty(WORD_ROWS, "length", { value: 0 }); }, TypeError);
  assert.throws(() => { Reflect.apply(Array.prototype.sort, WORD_ROWS, []); }, TypeError);
  assert.throws(() => { Object.defineProperty(row, 1, { value: "changed" }); }, TypeError);
  assert.throws(() => { Object.defineProperty(row, 4, { value: !row[4] }); }, TypeError);
  assert.throws(() => { Reflect.apply(Array.prototype.push, row, ["extra"]); }, TypeError);
  assert.throws(() => { Object.defineProperty(last, "length", { value: 0 }); }, TypeError);
  assert.equal(WORD_ROWS.length, n);
  assert.equal(JSON.stringify(WORD_ROWS[0]), first);
});

test("R4 the module does nothing when loaded beyond defining its exports and imports only its own generated list: its exports are exactly WORDS_COMMIT, WORD_ROWS, hasWord, localize and word; its code never imports the generator or any other module; every load answers the same", async () => {
  const code = readFileSync(SOURCE, "utf8")
    .replace(/\/\*[^]*?\*\//g, " ")
    .replace(/"(?:[^"\\\n]|\\.)*"/g, '""');
  const imports = [...code.matchAll(/\bimport\b[^;]*;/g)].map((m) => m[0]);
  assert.equal(imports.length, 1);
  assert.match(readFileSync(SOURCE, "utf8"), /import \{ WORD_ROWS, WORDS_COMMIT \} from "\.\/rows\.mjs";/);
  assert.doesNotMatch(code, /\brequire\b|build\.mjs|\bprocess\b|\bDate\b|\bMath\b|\bfetch\b|\bsetTimeout\b/);
  assert.deepEqual(Object.keys(words).sort(), ["WORDS_COMMIT", "WORD_ROWS", "hasWord", "localize", "word"]);
  const again = await import("../../../src/setup-words/index.mjs?again");
  assert.equal(again.WORDS_COMMIT, WORDS_COMMIT);
  assert.deepEqual(again.WORD_ROWS, WORD_ROWS);
  assert.equal(again.word("weight.reversible.name"), word("weight.reversible.name"));
});

/* a placeholder's name is not spelling: the "labelled" checks read the English with each {name} removed (test-only) */
/**
 * @param {string} en
 * @returns {string}
 */
const unplaced = (en) => en.replace(/\{[A-Za-z0-9_]+\}/g, "");

/* two placeholders, one placeholder, and none, read from the file itself, not from a hand list */
/**
 * @param {string} en
 * @returns {string[]}
 */
const placeholders = (en) => [...new Set([...en.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map((m) => m[1] ?? ""))];
/**
 * The first row whose English holds `count` placeholders (at least `count` when `atLeast`); the test fails when none does.
 * @param {number} count
 * @param {boolean} atLeast
 * @returns {WordRow}
 */
const withPlaceholders = (count, atLeast) => {
  const r = WORD_ROWS.find((x) => (atLeast ? placeholders(x[1]).length >= count : placeholders(x[1]).length === count));
  assert.ok(r, `the file holds a word with ${count} placeholders`);
  return r;
};
/**
 * A pattern matching a text that holds each of `parts`, written out.
 * @param {string[]} parts
 * @returns {RegExp}
 */
const naming = (...parts) => new RegExp(parts.map((t) => `(?=[^]*${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`).join(""));
/**
 * The `i`th placeholder of a row's English.
 * @param {WordRow} r
 * @param {number} i
 * @returns {string}
 */
const nameAt = (r, i) => { const p = placeholders(r[1])[i]; assert.ok(p !== undefined); return p; };

test("R11 word(key, vars) returns the English of key with each {name} placeholder filled by vars[name], a string or a number as String gives it; a word with two placeholders is filled, a word with none is returned as the list holds it", () => {
  const two = withPlaceholders(2, true), one = withPlaceholders(1, false), none = withPlaceholders(0, false);
  const a = nameAt(two, 0), b = nameAt(two, 1);
  const filled = word(two[0], { [a]: "Ada", [b]: 42 });
  assert.equal(filled, two[1].split(`{${a}}`).join("Ada").split(`{${b}}`).join("42"));
  assert.doesNotMatch(filled, /\{[A-Za-z0-9_]+\}/);
  assert.equal(word(one[0], { [nameAt(one, 0)]: 0 }), one[1].split(`{${nameAt(one, 0)}}`).join("0"));
  assert.equal(word(none[0]), none[1]);
  assert.equal(word(none[0], {}), none[1]);
  /* a name the English does not hold is ignored; a value is written as String gives it, braces in it left alone */
  assert.equal(word(none[0], { extra: "x" }), none[1]);
  const n = nameAt(one, 0);
  assert.equal(word(one[0], { [n]: "{other}", extra: 1 }), one[1].split(`{${n}}`).join("{other}"));
  /* a placeholder repeated in one sentence is filled everywhere */
  const rep = WORD_ROWS.find((r) => [...r[1].matchAll(/\{([A-Za-z0-9_]+)\}/g)].length > placeholders(r[1]).length);
  if (rep) assert.doesNotMatch(word(rep[0], Object.fromEntries(placeholders(rep[1]).map((p) => [p, "v"]))), /\{[A-Za-z0-9_]+\}/);
  /* every word of the list is returned whole when its placeholders are given */
  for (const r of WORD_ROWS) {
    const vars = Object.fromEntries(placeholders(r[1]).map((p) => [p, `<${p}>`]));
    assert.equal(word(r[0], vars), r[1].replace(/\{([A-Za-z0-9_]+)\}/g, (_, /** @type {string} */ p) => `<${p}>`), r[0]);
  }
});

test("R11 control: an unknown key throws UNKNOWN_WORD naming the key; a missing placeholder throws WORD_VAR_MISSING naming the key and the placeholder; neither falls back to the key, another word or an empty string", () => {
  const two = withPlaceholders(2, true), one = withPlaceholders(1, false);
  assert.throws(() => word("no.such.word"), { code: "UNKNOWN_WORD", message: /no\.such\.word/ });
  assert.throws(() => word(""), { code: "UNKNOWN_WORD" });
  assert.throws(() => word(undefined), { code: "UNKNOWN_WORD" });
  assert.throws(() => word("constructor"), { code: "UNKNOWN_WORD" });
  assert.throws(() => word("__proto__"), { code: "UNKNOWN_WORD" });
  const a = nameAt(two, 0), b = nameAt(two, 1);
  for (const vars of [undefined, {}, { [b]: "x" }, { [a]: undefined, [b]: "x" }, { [a]: null, [b]: "x" }]) {
    assert.throws(() => word(two[0], vars), { code: "WORD_VAR_MISSING", message: naming(two[0], `{${a}}`) }, JSON.stringify(vars));
  }
  assert.throws(() => word(two[0], { [a]: "x" }), { code: "WORD_VAR_MISSING", message: naming(`{${b}}`) });
  /* an inherited property is not a value */
  assert.throws(() => word(two[0], { __proto__: { [a]: "x", [b]: "y" } }), { code: "WORD_VAR_MISSING" });
  assert.throws(() => word(one[0], { toString: "x" }), { code: "WORD_VAR_MISSING" });
});

test("R19 a value of vars that is a reason {key, vars} fills its placeholder with that reason's words, made the same way to any depth, never as String of the object: lines.why.stated_current_through with civil-time.why.business_count_roll whose why is civil-time.why.reader_failed draws the three sentences, two levels deep; localize fills the same way", () => {
  /**
   * @param {string} k
   * @returns {string}
   */
  const en = (k) => at(k)[1];
  const inner = { key: "civil-time.why.business_count_roll", vars: { why: { key: "civil-time.why.reader_failed" } } };
  const got = word("lines.why.stated_current_through", { why: inner, day: "Monday" });
  const want = en("civil-time.why.business_count_roll")
    .replace("{why}", en("civil-time.why.reader_failed"));
  assert.equal(got, en("lines.why.stated_current_through").replace("{why}", want).replace("{day}", "Monday"));
  assert.doesNotMatch(got, /object|\{[A-Za-z0-9_]+\}/);
  assert.equal(localize("lines.why.stated_current_through", "unused", { why: inner, day: "Monday" }), got);
  /* a reason with its own placeholder takes its own vars */
  const dated = word("lines.why.stated_current_through", { why: { key: "lines.why.stated_current_through", vars: { why: "a", day: "b" } }, day: "c" });
  assert.equal(dated, en("lines.why.stated_current_through").replace("{why}", en("lines.why.stated_current_through").replace("{why}", "a").replace("{day}", "b")).replace("{day}", "c"));
});

test("R19 control: an inner reason whose key the list lacks throws UNKNOWN_WORD naming it; a reason missing its own placeholder throws WORD_VAR_MISSING", () => {
  const bad = { key: "no.such.inner", vars: {} };
  assert.throws(() => word("lines.why.stated_current_through", { why: { key: "civil-time.why.business_count_roll", vars: { why: bad } }, day: "x" }), { code: "UNKNOWN_WORD", message: /no\.such\.inner/ });
  assert.throws(() => localize("lines.why.stated_current_through", "unused", { why: bad, day: "x" }), { code: "UNKNOWN_WORD" });
  assert.throws(() => word("lines.why.stated_current_through", { why: { key: "civil-time.why.business_count_roll" }, day: "x" }), { code: "WORD_VAR_MISSING", message: /civil-time\.why\.business_count_roll/ });
});

test("R12 hasWord(key) is true exactly when the list holds key: every key of the list, and none that is not", () => {
  for (const r of WORD_ROWS) assert.equal(hasWord(r[0]), true, r[0]);
  for (const k of ["no.such.word", "", "weight.reversible", "WEIGHT.REVERSIBLE.NAME", "constructor", "__proto__", "toString", undefined, null, 7])
    assert.equal(hasWord(k), false, String(k));
  const first = WORD_ROWS[0]?.[0] ?? "";
  assert.equal(hasWord(first), true);
  assert.equal(hasWord(`${first} `), false);
});

test("R13 the keys-only rule at this module's interface: a sentence is read through word from the list and only from it, so every key of the list answers its English filled, an unknown key never answers a sentence, and the list holds no key whose English is empty, so a module holding keys alone has a sentence to show", () => {
  for (const r of WORD_ROWS) {
    assert.ok(r[1].length > 0, r[0]);
    assert.ok(hasWord(r[0]));
    assert.notEqual(r[1], r[0], `${r[0]}: the English is not the key`);
  }
  for (const k of ["not.a.key", "weight.reversible.nam"]) {
    assert.equal(hasWord(k), false);
    assert.throws(() => word(k), { code: "UNKNOWN_WORD" });
  }
  /* placeholders are {name} with name of letters, digits and _; per R18 braces holding anything else are text and survive word() as written, and only an ICU formatted argument ({name, plural, …}) is refused, which no row of the list holds */
  const formatted = /\{\s*[A-Za-z0-9_]+\s*,\s*(plural|select|selectordinal|number|date|time|spellout|ordinal|duration)\s*[,}]/;
  for (const r of WORD_ROWS.filter((x) => x[5] === "design")) {
    assert.doesNotMatch(r[1], formatted, r[0]);
    const vars = Object.fromEntries([...r[1].matchAll(/\{([A-Za-z0-9_]+)\}/g)].map((m) => [m[1] ?? "", "x"]));
    /**
     * @param {string} t
     * @returns {number}
     */
    const braces = (t) => (t.replace(/\{[A-Za-z0-9_]+\}/g, "").match(/[{}]/g) ?? []).length;
    assert.equal(braces(word(r[0], vars)), braces(r[1]), `${r[0]}: other braces are text`);
  }
  /* DEC-221 (N1068): the file's English spells "labeled" */
  assert.deepEqual(WORD_ROWS.filter((r) => r[5] === "design" && /labelled/i.test(unplaced(r[1]))).map((r) => r[0]), []);
  assert.equal(hasWord("signin.founderhint"), WORD_ROWS.some((r) => r[0] === "signin.founderhint"));
});

test("R2 R5 R6 R7 R8 (their pinned commits and counts retired by R10): WORDS_COMMIT is no earlier pinned commit but the version of the file in the tree, and WORD_ROWS moves with the file, so no earlier list or count is kept; control: no row's en holds \"labelled\" (R8) and a list with one en re-spelled refuses", () => {
  for (const pinned of ["3660c18803", "e08cd35ecb", "3f40899950", "a0fab7abf0", "6f0d88d8d5", "4664e8efd4", "f498560a37"])
    assert.notEqual(WORDS_COMMIT, pinned);
  assert.equal(WORDS_COMMIT, createHash("sha256").update(bytes).digest("hex").slice(0, 10));
  assert.equal(WORD_ROWS.filter((r) => r[5] === "design").length, file.words.length);
  assert.deepEqual(WORD_ROWS.filter((r) => r[5] === "design" && /labelled/i.test(unplaced(r[1]))).map((r) => r[0]), []);
  const i = WORD_ROWS.findIndex((r) => /labeled/.test(r[1]));
  if (i >= 0) {
    const old = WORD_ROWS.map((r, j) => (j === i ? [r[0], r[1].replace("labeled", "labelled"), ...r.slice(2)] : r));
    assert.notDeepEqual(failures(old, file), []);
  }
});

test("R1 R10 readWordsFile hands back words.json as it stands in the tree: every word in the file's order with its key, en and protected mark as the file gives them, a note exactly where the file gives one, and the file's stated counts", async () => {
  const { readWordsFile } = await import("../../../src/setup-words/build.mjs");
  const read = readWordsFile();
  assert.deepEqual(read.words.map((w) => [w.key, w.en, w.note ?? null, w.protected]), file.words.map((w) => [w.key, w.en, w.note, w.protected]));
  assert.equal(read.counts.total, file.counts.total);
  assert.equal(read.counts.protected, file.counts.protected);
  assert.equal(read.words.length, read.counts.total);
});

test("R11 R14 isWordError is true exactly for an error word or localize throws (UNKNOWN_WORD, WORD_VAR_MISSING, BAD_WORD_ID), and false for a plain Error, an Error with another code, a look-alike object and a non-error", async () => {
  const { isWordError } = await import("../../../src/setup-words/build.mjs");
  /** @param {() => unknown} f @returns {unknown} */
  const caught = (f) => { try { f(); } catch (e) { return e; } assert.fail("no throw"); };
  const placed = WORD_ROWS.find((r) => /\{[A-Za-z0-9_]+\}/.test(r[1]));
  assert.ok(placed, "the list holds a word with a placeholder");
  const thrown = [
    caught(() => word("no.such.word.anywhere")),
    caught(() => word(placed[0], {})),
    caught(() => localize("notdotted", "x")),
  ];
  for (const e of thrown) assert.ok(isWordError(e), String(e));
  assert.equal(isWordError(new Error("UNKNOWN_WORD: x")), false);
  assert.equal(isWordError(Object.assign(new Error("OTHER: x"), { code: "OTHER" })), false);
  assert.equal(isWordError({ code: "UNKNOWN_WORD", message: "UNKNOWN_WORD: x" }), false);
  assert.equal(isWordError("UNKNOWN_WORD"), false);
  assert.equal(isWordError(undefined), false);
});
