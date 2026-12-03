/* court-citations: the build (R3–R6). Reads the two pinned Free Law Project packages' files (`pins.json`), expands
 * their Python regular-expression templates exactly as each package's own loader does, translates every pattern to
 * JavaScript (translate.mjs), checks each against the package's own examples, and writes the one generated data
 * module, `court-data.mjs`. Run from the repository root: `node court-citations/build.mjs` (writes the file) or
 * `node court-citations/build.mjs --check` (verifyFresh). Build time only: nothing at run time imports this file. */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { translate, Untranslatable } from "./translate.mjs";
/** @import { Reporter, Edition, Court, CourtDates, Source, SourceFile, Wheel } from "./index.mjs" */

/**
 * One pinned package, as `pins.json` names it (R3).
 * @typedef {Object} Pin
 * @property {string} package
 * @property {string} version
 * @property {string} [dir] its folder under `vendor/`
 * @property {string} url
 * @property {string} project
 * @property {Wheel | null} wheel
 * @property {string} licence
 * @property {string} licence_file
 * @property {Readonly<Record<string, string>>} files each file the build reads, with its SHA-256
 */
/**
 * The pins: the packages the build reads, at their versions.
 * @typedef {Object} Pins
 * @property {readonly Pin[]} packages
 */
/**
 * A pattern that could not be shipped (R5): its package, the entry's key, the Python pattern, and why.
 * @typedef {Object} Untranslated
 * @property {string} package
 * @property {string} key
 * @property {string} pattern
 * @property {string} why
 */
/**
 * What the build answers (R4, R5). `text` is the data module it made; `file` is where it wrote it, or null.
 * @typedef {{ ok: true, file: string | null, untranslated: Untranslated[], text: string }
 *   | { ok: false, file: null, untranslated: Untranslated[], why: string, absent: boolean }} BuildResult
 */
/**
 * What the build is handed; every part has a default.
 * @typedef {Object} BuildOptions
 * @property {string | undefined} [reportersDir] the reporters-db package's folder
 * @property {string | undefined} [courtsDir] the courts-db package's folder
 * @property {string} [out] where the data module is written
 * @property {boolean} [write] false: nothing is written
 * @property {Pins} [pins] the packages read, at their versions
 */
/**
 * R6's answer: true only for a byte-identical committed file; null where it could not check.
 * @typedef {Object} Freshness
 * @property {boolean | null} fresh
 * @property {string} why
 */
/**
 * The templates a package's own file holds, by name, nested as the file nests them.
 * @typedef {{ readonly [name: string]: string | Templates }} Templates
 */
/**
 * One edition of a reporter as reporters-db's `reporters.json` gives it.
 * @typedef {Object} RawEdition
 * @property {string | null} [start]
 * @property {string | null} [end]
 * @property {string[]} [regexes]
 */
/**
 * One reporter entry as reporters-db's `reporters.json` gives it.
 * @typedef {Object} RawReporter
 * @property {string} name
 * @property {string} cite_type
 * @property {Record<string, RawEdition>} editions
 * @property {Record<string, string>} variations
 * @property {string[]} [examples]
 * @property {readonly string[]} [mlz_jurisdiction]
 */
/**
 * One court as courts-db's `courts.json` gives it, once its templates are expanded.
 * @typedef {Object} RawCourt
 * @property {string} id
 * @property {string} name
 * @property {string} [parent]
 * @property {string | null} [citation_string]
 * @property {string | null | undefined} [type]
 * @property {string | null} [level]
 * @property {string | null} [system]
 * @property {string | null} [jurisdiction]
 * @property {CourtDates[] | undefined} [dates]
 * @property {string | undefined} [location]
 * @property {string[]} regex
 * @property {string[]} [examples]
 */
/**
 * A package's files as read: its pin, each file with its SHA-256, and each file's text by its path.
 * @typedef {Object} PackageText
 * @property {Pin} pin
 * @property {SourceFile[]} files
 * @property {Record<string, string>} text
 */
/** @typedef {{ absent: string } | { wrong: string }} PackageUnread */
/** @typedef {{ ok: string } | { why: string }} Translation */
/** @typedef {{ source: string, python: string }} Pattern */

const HERE = dirname(fileURLToPath(import.meta.url));
/** @type {Pins | null} */
let pinsRead = null;
/** @returns {Pins} the module's own pins file, read on first use */
function ownPins() {
  /** @type {Pins} decodes the module's own pins file */
  const p = pinsRead ?? /** @type {Pins} */ (JSON.parse(readFileSync(join(HERE, "pins.json"), "utf8")));
  pinsRead = p;
  return p;
}
/** @type {(name: string) => string} the folder of a pinned package under `vendor/` */
const pinDir = (name) => {
  const dir = ownPins().packages.find((p) => p.package === name)?.dir;
  if (dir === undefined) throw new TypeError(`pins.json names no folder for ${name}`);
  return dir;
};
/** The committed data module. @type {string} */
export const DATA_FILE = join(HERE, "court-data.mjs");
/** @type {(name: string) => string} the default folder of a pinned package */
const defaultDir = (name) => join(HERE, "vendor", pinDir(name));
const FLAGS = { reporters: "u", courts: "iu" };

/* ---- Python's string.Template and str helpers, as the packages' loaders use them ---- */
const TEMPLATE = /\$(?:(\$)|([_a-zA-Z][_a-zA-Z0-9]*)|\{([_a-zA-Z][_a-zA-Z0-9]*)\}|())/g;
/**
 * Python's Template.substitute (safe: safe_substitute).
 * @param {string} tpl
 * @param {Readonly<Record<string, string>>} vars
 * @param {boolean} safe
 * @returns {string}
 */
function substitute(tpl, vars, safe) {
  return tpl.replace(TEMPLATE, /** @type {(m: string, esc: string | undefined, named: string | undefined, braced: string | undefined) => string} */ (m, esc, named, braced) => {
    if (esc !== undefined) return "$";
    const k = named ?? braced;
    if (k !== undefined) {
      if (Object.hasOwn(vars, k)) return String(vars[k]);
      if (safe) return m;
      throw new Error(`template variable ${k} is not defined`);
    }
    if (safe) return m;
    throw new Error(`invalid template placeholder at "${tpl.slice(tpl.indexOf(m), tpl.indexOf(m) + 12)}"`);
  });
}
const PY_SPACE = "\\t\\n\\v\\f\\r\\x1c-\\x20\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
/** @type {(s: string) => string[]} */
const splitlines = (s) => { const a = s.split(/\r\n|[\n\r\v\f\x1c\x1d\x1e\x85\u2028\u2029]/); if (a.at(-1) === "") a.pop(); return a; };
/* courts-db's strip_punc: runs of two or more white-space characters become one space; the ends are trimmed. */
/** @type {(s: string) => string} */
export const stripPunc = (s) => s.replace(new RegExp(`[${PY_SPACE}]{2,}`, "gu"), " ").replace(new RegExp(`^[${PY_SPACE}]+|[${PY_SPACE}]+$`, "gu"), "");
/* Python 3.7+ re.escape: the characters it escapes. */
/** @type {(s: string) => string} */
const pyEscape = (s) => s.replace(/[()[\]{}?*+\-|^$\\.&~# \t\n\r\v\f]/g, (c) => `\\${c}`);

/* ---- reporters-db: utils.process_variables and recursive_substitute ---- */
/**
 * @param {Templates} raw
 * @returns {Record<string, string>}
 */
function processVariables(raw) {
  /** @type {Record<string, string>} */
  const flat = {};
  (/** @type {(d: Templates, parent: string) => void} */ function flatten(d, parent) {
    for (const [k, v] of Object.entries(d)) {
      if (k.endsWith("#")) continue;
      const key = [parent, k].filter(Boolean).join("_");
      if (v && typeof v === "object") flatten(v, key); else flat[key] = v;
    }
  })(raw, "");
  for (const [k, v] of Object.entries({ ...flat })) flat[`${k}_optional`] = `(?:${v} ?)?`;
  /** @type {Record<string, string>} */
  const out = {};
  for (const [k, v] of Object.entries(flat)) out[k] = recursiveSubstitute(v, flat);
  return out;
}
/**
 * @param {string} tpl
 * @param {Readonly<Record<string, string>>} vars
 * @returns {string}
 */
function recursiveSubstitute(tpl, vars) {
  let old = tpl;
  for (let n = 0; n < 100; n++) { const next = substitute(old, vars, true); if (next === old) return next; old = next; }
  throw new Error(`max_depth exceeded for template '${tpl}'`);
}

/* ---- courts-db: utils.load_courts_db ---- */
/** @type {string[]} */
const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "nineth", "tenth", "eleventh",
  "twelveth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];
/** @type {[string, string | null][]} each tens word, and its own ordinal where it is pushed */
const TENS = [["twenty", null], ["thirty", "thirtieth"], ["fourty", "fortieth"], ["fifty", "fiftieth"], ["sixty", "sixtieth"],
  ["seventy", "seventieth"], ["eighty", "eightieth"], ["ninety", "ninetieth"]];
for (const [tens, tenth] of TENS) {
  if (tenth !== null) ORDINALS.push(tenth);
  for (const u of ["first", "secondth", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "nineth"]) ORDINALS.push(`${tens}(-| )${u}`);
}
ORDINALS.push("one[- ]hundredth");

/**
 * @param {string} text courts.json
 * @param {Readonly<Record<string, string>>} variables
 * @returns {RawCourt[]}
 */
function loadCourts(text, variables) {
  let temp = text;
  for (const [, a, b] of [...text.matchAll(/\$\{(\d+)-(\d+)\}/g)]) {
    temp = temp.replaceAll(`\${${a}-${b}}`, `((${ORDINALS.slice(Number(a) - 1, Number(b)).join(")|(")}))`);
  }
  /** @type {RawCourt[]} decodes the module's own pinned courts.json */
  const data = /** @type {RawCourt[]} */ (JSON.parse(substitute(temp, variables, false).replaceAll("\\", "\\\\")));
  for (const k of data) {
    if ("parent" in k && !["dates", "type", "location"].every((f) => f in k)) {
      const parent = data.find((x) => x.id === k.parent);
      if (!parent) throw new TypeError(`court ${k.id}: its parent ${k.parent} is not in courts.json`);
      if (!("dates" in k)) k.dates = parent.dates;
      if (!("type" in k)) k.type = parent.type;
      if (!("location" in k)) k.location = parent.location;
    }
  }
  return data;
}

/* ---- reading the pinned files ---- */
/**
 * @param {Pins} pins
 * @param {string} name
 * @param {string} dir
 * @returns {PackageText | PackageUnread}
 */
function readPackage(pins, name, dir) {
  const p = pins.packages.find((x) => x.package === name);
  if (!p) throw new TypeError(`the pins name no package ${name}`);
  /** @type {SourceFile[]} */
  const files = [];
  /** @type {Record<string, string>} */
  const text = {};
  for (const [rel, sha] of Object.entries(p.files)) {
    const path = join(dir, rel);
    if (!existsSync(path)) return { absent: `${name}: ${rel} is not in ${dir}` };
    const bytes = readFileSync(path);
    const got = createHash("sha256").update(bytes).digest("hex");
    if (got !== sha) return { wrong: `${name}: ${rel} is not the pinned ${p.version} (SHA-256 ${got})` };
    files.push({ name: rel, sha256: sha });
    text[rel] = bytes.toString("utf8");
  }
  return { pin: p, files, text };
}

/**
 * A package file's text, which readPackage read.
 * @param {PackageText} pkg
 * @param {string} rel
 * @returns {string}
 */
function fileText(pkg, rel) {
  const t = pkg.text[rel];
  if (t === undefined) throw new TypeError(`${pkg.pin.package}: ${rel} is not among its pinned files`);
  return t;
}

/** @type {(source: string, flags: string) => RegExp} */
const anchored = (source, flags) => new RegExp(`^(?:${source})$`, flags);
/**
 * @param {string} src
 * @param {boolean} ignoreCase
 * @returns {Translation}
 */
function tryTranslate(src, ignoreCase) {
  try { return { ok: translate(src, { ignoreCase }).source }; } catch (e) { if (e instanceof Untranslatable) return { why: e.message }; throw e; }
}

/** R5's check for one entry: every example must match a translated pattern whole. A failure withholds all of the
 * entry's patterns (the packages give examples per entry, not per pattern), each listed with the example.
 * @param {string} kind
 * @param {string} key
 * @param {readonly string[]} examples
 * @param {readonly Pattern[]} patterns
 * @param {string} flags
 * @param {(e: string) => string} prepare
 * @param {Untranslated[]} untranslated
 * @returns {boolean}
 */
function checkExamples(kind, key, examples, patterns, flags, prepare, untranslated) {
  const compiled = patterns.map((p) => anchored(p.source, flags));
  const failed = examples.filter((e) => !compiled.some((r) => r.test(prepare(e))));
  if (!failed.length) return true;
  for (const p of patterns) untranslated.push({ package: kind, key, pattern: p.python, why: `translation fails the package's example(s): ${failed.map((e) => JSON.stringify(e)).join(", ")}` });
  return false;
}

/**
 * @param {PackageText} pkg
 * @param {Untranslated[]} untranslated
 * @returns {{ reporters: Reporter[], counts: Record<string, number> }}
 */
function buildReporters(pkg, untranslated) {
  const base = "reporters_db/data/";
  /** @type {Templates} decodes the module's own pinned regexes.json */
  const templates = /** @type {Templates} */ (JSON.parse(fileText(pkg, `${base}regexes.json`)));
  const vars = processVariables(templates);
  /** @type {Record<string, RawReporter[]>} decodes the module's own pinned reporters.json */
  const raw = /** @type {Record<string, RawReporter[]>} */ (JSON.parse(fileText(pkg, `${base}reporters.json`)));
  /** @type {Reporter[]} */
  const reporters = [];
  let editions = 0, variations = 0, patterns = 0;
  for (const [key, list] of Object.entries(raw)) {
    for (const d of list) {
      variations += Object.keys(d.variations).length;
      /** @type {{ key: string, start: string | null, end: string | null, patterns: Pattern[] }[]} */
      const eds = [];
      /** @type {Pattern[]} */
      const all = [];
      for (const [ek, ev] of Object.entries(d.editions)) {
        editions++;
        const spellings = [ek, ...Object.keys(d.variations).filter((v) => d.variations[v] === ek)]
          .sort((a, b) => b.length - a.length || (a < b ? -1 : a > b ? 1 : 0));
        const alt = `(?:${spellings.map(pyEscape).join("|")})`;
        /** @type {Pattern[]} */
        const pats = [];
        for (const tpl of ev.regexes ?? ["$full_cite"]) {
          let py = recursiveSubstitute(tpl, vars);
          if (py.includes("$edition") || py.includes("${edition}")) py = substitute(py, { edition: alt }, true);
          const r = tryTranslate(py, false);
          if ("why" in r) untranslated.push({ package: "reporters-db", key: `${key} / ${ek}`, pattern: tpl, why: r.why });
          else { const p = { source: r.ok, python: tpl }; pats.push(p); all.push(p); }
        }
        eds.push({ key: ek, start: ev.start ?? null, end: ev.end ?? null, patterns: pats });
      }
      const examples = d.examples ?? [];
      const ok = checkExamples("reporters-db", key, examples, all, FLAGS.reporters, (e) => e, untranslated);
      /** @type {Edition[]} */
      const shipped = eds.map((e) => {
        const kept = ok ? e.patterns.map((p) => p.source) : [];
        patterns += kept.length;
        return { key: e.key, start: e.start, end: e.end, patterns: kept };
      });
      reporters.push({ key, name: d.name, cite_type: d.cite_type, editions: shipped, variations: { ...d.variations }, examples });
    }
  }
  return { reporters, counts: { reporters: Object.keys(raw).length, entries: reporters.length, editions, variations, patterns } };
}

/**
 * @param {PackageText} pkg
 * @param {Untranslated[]} untranslated
 * @returns {{ courts: Court[], counts: Record<string, number> }}
 */
function buildCourts(pkg, untranslated) {
  const base = "courts_db/data/";
  /** @type {Record<string, string>} decodes the module's own pinned variables.json */
  const variables = /** @type {Record<string, string>} */ (JSON.parse(fileText(pkg, `${base}variables.json`)));
  for (const rel of Object.keys(pkg.text).filter((r) => r.startsWith(`${base}places/`) && r.endsWith(".txt")).sort()) {
    variables[rel.slice(`${base}places/`.length, -4)] = `(${splitlines(fileText(pkg, rel)).join("|")})`;
  }
  const data = loadCourts(fileText(pkg, `${base}courts.json`), variables);
  let source = 0, shipped = 0;
  const courts = data.map((c) => {
    /** @type {Pattern[]} */
    const pats = [];
    for (const raw of c.regex) {
      source++;
      const py = raw.replaceAll("\\\\", "\\");
      const r = tryTranslate(py, true);
      if ("why" in r) untranslated.push({ package: "courts-db", key: c.id, pattern: py, why: r.why });
      else pats.push({ source: r.ok, python: py });
    }
    // courts-db matches a court's name as one more pattern (gather_regexes); it is shipped apart from `patterns`.
    const namePy = c.name.replaceAll("\\\\", "\\"), nr = tryTranslate(namePy, true);
    if ("why" in nr) untranslated.push({ package: "courts-db", key: c.id, pattern: namePy, why: `the name, as a pattern: ${nr.why}` });
    const all = "why" in nr ? pats : [...pats, { source: nr.ok, python: namePy }];
    const examples = c.examples ?? [];
    const ok = checkExamples("courts-db", c.id, examples, all, FLAGS.courts, stripPunc, untranslated);
    const patterns = ok ? pats.map((p) => p.source) : [];
    shipped += patterns.length;
    /** @type {Court} */
    const court = { id: c.id, name: c.name, citation_string: c.citation_string ?? null, type: c.type ?? null, level: c.level ?? null,
      system: c.system ?? null, jurisdiction: c.jurisdiction ?? null, dates: c.dates ?? [], patterns,
      name_pattern: ok && "ok" in nr ? nr.ok : null, examples };
    return court;
  });
  return { courts, counts: { courts: courts.length, patterns: source, patterns_shipped: shipped } };
}

/**
 * @param {PackageText} pkg
 * @param {Record<string, number>} counts
 * @param {string} pattern_flags
 * @returns {Source}
 */
function sourceEntry(pkg, counts, pattern_flags) {
  const p = pkg.pin, licence_text = fileText(pkg, p.licence_file);
  const copyright = licence_text.split("\n").find((l) => /^Copyright/.test(l)) ?? null;
  return { package: p.package, version: p.version, licence: p.licence, url: p.url, project: p.project, wheel: p.wheel,
    files: pkg.files, counts, pattern_flags, copyright, licence_text };
}

/** R11: the data is held as data, one JSON text written as a single string literal (a line continued per entry, so the
 * file stays legible), parsed on first read by index.mjs; evaluating this module builds nothing but the string.
 * @param {readonly Source[]} sources
 * @param {readonly Reporter[]} reporters
 * @param {readonly Court[]} courts
 * @returns {string}
 */
function render(sources, reporters, courts) {
  const json = `{"SOURCES":${JSON.stringify(sources)},\n"REPORTERS":[\n${reporters.map((x) => JSON.stringify(x)).join(",\n")}\n],\n`
    + `"COURTS":[\n${courts.map((x) => JSON.stringify(x)).join(",\n")}\n]}`;
  const literal = json.split("\n").map((l) => JSON.stringify(l).slice(1, -1)).join("\\\n");
  const notice = sources.map((s) => `// ${s.package} ${s.version}: ${s.copyright} (${s.licence}; full text in SOURCES).`).join("\n");
  return `// GENERATED by court-citations/build.mjs from the pinned Free Law Project packages (court-citations/pins.json).
// Do not edit: regenerate from the repository root with \`node court-citations/build.mjs\` (PROCESS-MECHANICS §14).
${notice}
// This file reproduces their data, translated; their copyright notices, conditions and disclaimer are carried whole
// in SOURCES[].licence_text, as their licence requires.
// The data is one JSON text, {SOURCES, REPORTERS, COURTS}, held as a string (each line ends in a continuation, so the
// text has no line breaks of its own); index.mjs parses it on first read (R11).
export const DATA = "${literal}";
`;
}

/** R4–R5. With write: false, nothing is written and `text` carries the result (verifyFresh). `pins` defaults to
 * pins.json; a test passes its own to build a small package of its own.
 * @param {BuildOptions} [options]
 * @returns {BuildResult}
 */
export function buildCourtCitations({ reportersDir = defaultDir("reporters-db"), courtsDir = defaultDir("courts-db"), out = DATA_FILE, write = true, pins = ownPins() } = {}) {
  const rp = readPackage(pins, "reporters-db", reportersDir), cp = readPackage(pins, "courts-db", courtsDir);
  if (!("pin" in rp)) return unread(rp);
  if (!("pin" in cp)) return unread(cp);
  /** @type {Untranslated[]} */
  const untranslated = [];
  const r = buildReporters(rp, untranslated), c = buildCourts(cp, untranslated);
  const sources = [sourceEntry(rp, r.counts, FLAGS.reporters), sourceEntry(cp, c.counts, FLAGS.courts)];
  const text = render(sources, r.reporters, c.courts);
  if (write) writeFileSync(out, text);
  return { ok: true, file: write ? out : null, untranslated, text };
}

/**
 * The build's answer when a package's file is absent or not at its pinned version.
 * @param {PackageUnread} p
 * @returns {BuildResult}
 */
function unread(p) {
  /** @type {Untranslated[]} */
  const untranslated = [];
  return "absent" in p ? { ok: false, file: null, untranslated, why: p.absent, absent: true }
    : { ok: false, file: null, untranslated, why: p.wrong, absent: false };
}

/**
 * R6: rebuild without writing; fresh only when byte-identical to the committed file.
 * @param {{ reportersDir?: string, courtsDir?: string, file?: string }} [options] the packages' folders and the file checked; each has a default
 * @returns {Freshness}
 */
export function verifyFresh({ reportersDir, courtsDir, file = DATA_FILE } = {}) {
  /** @type {BuildResult} */
  let b;
  try { b = buildCourtCitations({ reportersDir, courtsDir, write: false }); } catch (e) { return { fresh: false, why: `the build failed: ${e instanceof Error ? e.message : undefined}` }; }
  if (!b.ok) return b.absent ? { fresh: null, why: `could not check: ${b.why}` } : { fresh: false, why: b.why };
  if (!existsSync(file)) return { fresh: false, why: `${file} is not there` };
  const committed = readFileSync(file);
  return Buffer.from(b.text, "utf8").equals(committed) ? { fresh: true, why: "byte-identical to a rebuild from the pinned packages" }
    : { fresh: false, why: `${file} differs from a rebuild from the pinned packages; regenerate with \`node court-citations/build.mjs\`` };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes("--check")) { const v = verifyFresh(); console.log(JSON.stringify(v)); process.exit(v.fresh ? 0 : 1); }
  const b = buildCourtCitations();
  if (!b.ok) { console.error(b.why); process.exit(1); }
  for (const u of b.untranslated) console.log(`untranslated: ${u.package} ${u.key}: ${u.why}`);
  console.log(`wrote ${b.file}; ${b.untranslated.length} untranslated`);
}
