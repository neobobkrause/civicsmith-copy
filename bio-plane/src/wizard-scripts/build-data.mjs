/* wizard-scripts: writes the carried data from the design stream's files (R13, R22, R41, R42, R45; DEC-139 (5), DEC-148, DEC-266).
 *
 *   node bio-plane/src/wizard-scripts/build-data.mjs                     write the three files beside this one
 *   node bio-plane/src/wizard-scripts/build-data.mjs --check             exit 1, naming the first difference, when a carried
 *                                                                        file is not what its sources would generate
 *   --from <dir>  the directory of the vendored design files (default: the module's tests' `source/`, where each file
 *                 stands as it does at its commit: `registry.json` and `library-<commit>.json`)
 *   --out <dir>   where the generated files are written or checked (default: beside this file; the tests' fixtures)
 *
 * The sources are `SOURCES`, below, each at its own commit: the registry at the design commit the job's START names
 * (R41, R45; `7be06eb4cb` at T50, the design branch's last merge into `tranche/T50`, K3750; `958d998ccb`, then `1cc4a957f0` in T51's fix round, K4196, K4197, `aa8bdcd0b4` at FR-49, K4204, and `0310c4953d` in T51's fix round 2, K4311, and `654a735535` at DEC-396, R48; `43379a1a44` at DEC-402, R49, `f72b2f8a4c` at DEC-419, R50, `c752a602da` at R52, `b1adf4236d` at DEC-438, R53, and `4ff6ca0ed6`, where the design registry moved at PR 2032); the library's version 1 kept at
 * `d129238bf3` (DEC-148's, R22, K1790); with the newer libraries, the versions BOB adopts from each (`LIBRARY_ADOPTED`)
 * and the scripts he adds (`LIBRARY_ADDED`), K2241, R30, R32, R36, and the whole library re-taken from the file at the
 * design commit (`LIBRARY_RETAKEN`, R42); the front doors from the library at `DOORS_SOURCE` (R33, R41). It writes
 * `screen-registry.mjs`, `civicsmith-library.mjs` and `front-doors.mjs`, each naming its own source's commit, path and
 * SHA-256. A run on the same files writes the same bytes. Not part of the bundle: nothing imports it, and importing it (as
 * a test that reads every module file does) writes nothing: it runs only as a command.
 *
 * For the tests of the modules that carry and serve this data, which never reach these files by path: the vendored design
 * files are read through `designFileNames`, `readDesignFile`, `readRegistryFile` and `readLibraryFile`, a carried
 * generated file through `readGeneratedFile`, and the command is started through `runBuildData`. */
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sha256HexSync } from "../record-grammar/sha256.mjs";
import { screensFromFile, libraryFromFile, adoptedLibrary, doorsFromFile, deepFreeze, DOORS_SOURCE, ELSEWHERE, ELSEWHERE_FROZEN } from "./data.mjs";
/** @import { RegistryFile, LibraryFile, LibraryFileDoor, SourceOf, ElsewhereDoor } from "./data.mjs" */

/**
 * @typedef {Object} SourceFile a design file the carried data is generated from, by its commit and its name in `--from`
 * @property {string} commit
 * @property {string} file
 */
/** @typedef {"screen-registry.mjs" | "civicsmith-library.mjs" | "front-doors.mjs"} GeneratedName a generated file */
/**
 * @typedef {{"screen-registry.mjs": string, "civicsmith-library.mjs": string, "front-doors.mjs": string}} GeneratedFiles
 *   the text of each generated file, by its name
 */

/**
 * @typedef {Object} BuildDataRun what a run of this file's command left (R41)
 * @property {number | null} status its exit code: 0 when it wrote the files or `--check` found them as their sources
 *   generate them, 1 when a source could not be read or made into the data or `--check` found a file stale; null where
 *   the host ended it by a signal
 * @property {string} stdout what it wrote on its standard output: one line saying what it wrote or that the files match
 * @property {string} stderr what it wrote on its standard error: one line for each stale file, or the failure
 */

const here = dirname(fileURLToPath(import.meta.url));
/* the vendored design files stand in the module's tests' folder, each as it does at its commit */
const SOURCE_DIR = join(here, "../../test/m/wizard-scripts/source");
const REGISTRY_NAME = /^registry(?:-[0-9a-f]{10})?\.json$/;
const LIBRARY_NAME = /^library(?:-[0-9a-f]{10})?\.json$/;
/** @type {(message: string) => Error} */
const fail = (message) => new Error(`wizard-scripts build-data: ${message}`);
/** @type {(list: ReadonlyArray<unknown>) => string} */
const lines = (list) => `[\n${list.map((x) => `  ${JSON.stringify(x)},`).join("\n")}\n]`;

/** R41, R42: the files the carried data is generated from, each by its commit and the name it has in `--from`'s directory. */
/** @type {{registry: SourceFile, library: SourceFile, newer: ReadonlyArray<SourceFile>}} */
export const SOURCES = deepFreeze({
  registry: { commit: "4ff6ca0ed6", file: "registry.json" },
  library: { commit: "d129238bf3", file: "library.json" },
  newer: ["e08cd35ecb", "3660c18803", "3f40899950", "a0fab7abf0", "f90b187c7b", "4664e8efd4", "7be06eb4cb", "20c8001300", "2a64c5ae77", "1cc4a957f0"]
    .map((commit) => ({ commit, file: `library-${commit}.json` })),
});
/** The generated files, by name. */
/** @type {ReadonlyArray<GeneratedName>} */
export const GENERATED = Object.freeze(["screen-registry.mjs", "civicsmith-library.mjs", "front-doors.mjs"]);

const REGISTRY_HEAD = `/* GENERATED by build-data.mjs from the design stream's screen registry (wizard-scripts R13; DEC-139 (5);
 * K1565): every screen with its id, name and purpose, its declared and function acts as ops in the file's order, and
 * its owed acts apart, each with the number of acts before it. Do not edit: run build-data.mjs. */
import { deepFreeze } from "./data.mjs";
/** @import { Screen, SourceOf } from "./data.mjs" */
`;
const LIBRARY_HEAD = `/* GENERATED by build-data.mjs from the design stream's Civicsmith library (wizard-scripts R1, R13, R14, R22, R42; DEC-121
 * (1), (9); DEC-148, Bob's "S2: approved", 2026-10-06; K1784, K1785, K1790; R30, DEC-194 (5); DEC-266, DEC-279, DEC-281): the scripts shipped
 * with the release, read-only to every group, each version authored by the Civicsmith library; three required.
 * \`plane\` passes it to \`wizardRegister\` at start (a call without \`library\` registers it); the release suite runs
 * \`requiredFailures\` over it. A later version, or a new script, is carried only as BOB adopts it (K2241). Do not edit:
 * run build-data.mjs.
 *
 * An entry: \`{id, name, start, origin, scope, required, version, steps, author, approved: {by, at, ruling?}, source,
 * earlier?}\`: \`source\` the commit its steps come from; \`earlier\` each earlier version, \`[{version, steps, author,
 * approved, source}]\`, when BOB has adopted a newer one (R22; K2241). */
import { deepFreeze } from "./data.mjs";
/** @import { Script, SourceOf } from "./data.mjs" */
`;

const DOORS_HEAD = `/* GENERATED by build-data.mjs from the design stream's Civicsmith library (wizard-scripts R23, R33, R37; DEC-129 (7),
 * DEC-198 (4); N992): the home's front doors ("What brought you here?"), each \`{door, scripts}\` naming the file's script
 * ids in its order; \`startFrom\` answers a door with only the scripts offered to the viewer, and leaves out a door with
 * none; the sixth door, \`ELSEWHERE_DOOR\`, is always answered after them (R37). The doors' words are \`words.json\`'s \`door.front.*\`, read by the interface, not here. Do not edit: run
 * build-data.mjs. */
import { deepFreeze } from "./data.mjs";
/** @import { Door, ElsewhereDoor, SourceOf } from "./data.mjs" */
`;

/** The text of each generated file, from the files of `dir` that SOURCES names, and a line saying what was written.
 *  @param {string} dir
 *  @returns {{files: GeneratedFiles, summary: string}}
 *  @throws {Error} when a file of `dir` cannot be read or parsed, or the library or the doors cannot be made from them */
export function generate(dir) {
  /** @type {(x: SourceFile) => string} */
  const read = (x) => readFileSync(join(dir, x.file), "utf8");
  /** @type {(x: SourceFile, text: string) => SourceOf} */
  const source = (x, text) => ({ commit: x.commit, path: `docs/development/ux-substrate/screens/${x.file.startsWith("registry") ? "registry.json" : "library.json"}`, sha256: sha256HexSync(text) });
  const regText = read(SOURCES.registry);
  const libText = read(SOURCES.library);
  /* the design files are this module's own, vendored beside its tests (R2): each is decoded here as its kind */
  const screens = screensFromFile(/** @type {RegistryFile} */ (JSON.parse(regText)));
  const newer = SOURCES.newer.map((x) => ({ commit: x.commit, file: x.file, text: read(x) }));
  const library = adoptedLibrary(/** @type {LibraryFile} */ (JSON.parse(libText)), SOURCES.library.commit,
    newer.map((n) => ({ file: /** @type {LibraryFile} */ (JSON.parse(n.text)), commit: n.commit })));
  const registryText = `${REGISTRY_HEAD}
/** @type {SourceOf} */
export const SCREEN_REGISTRY_SOURCE = deepFreeze(${JSON.stringify(source(SOURCES.registry, regText))});

/** @type {Screen[]} */
export const SCREEN_REGISTRY = deepFreeze(${lines(screens)});
`;
  const libraryText = `${LIBRARY_HEAD}
/** @type {SourceOf} */
export const CIVICSMITH_LIBRARY_SOURCE = deepFreeze(${JSON.stringify(source(SOURCES.library, libText))});

/** R22, R30, R42 (K2241): the newer libraries BOB's adopted versions and added scripts come from, and the one the whole library is re-taken from, each at its own commit (\`LIBRARY_ADOPTED\`, \`LIBRARY_ADDED\`, \`LIBRARY_RETAKEN\`).
 *  @type {SourceOf[]} */
export const CIVICSMITH_LIBRARY_ADOPTED_SOURCES = deepFreeze(${lines(newer.map((n) => source(n, n.text)))});

/** @type {Script[]} */
export const CIVICSMITH_LIBRARY = deepFreeze(${lines(library)});
`;
  const doorsFile = newer.find((n) => n.commit === DOORS_SOURCE);
  if (!doorsFile) throw new Error(`the front doors come from the library at ${DOORS_SOURCE}, which is not given`);
  const all = doorsFromFile(/** @type {LibraryFile} */ (JSON.parse(doorsFile.text)));
  const doors = all.filter((d) => d.door !== ELSEWHERE);
  /* R37, R41: the sixth door, the file's when it holds one (normalised: it names no script), else DEC-227 (1)'s frozen data */
  const sixth = /** @type {{doors: LibraryFileDoor[]}} */ (JSON.parse(doorsFile.text)).doors.find((d) => d.door === ELSEWHERE);
  /** @type {ElsewhereDoor} */
  const elsewhere = sixth ? { door: sixth.door, scripts: [], opens: sixth.opens ?? sixth.door }
    : { door: ELSEWHERE_FROZEN.door, scripts: [], opens: ELSEWHERE_FROZEN.opens };
  const doorsText = `${DOORS_HEAD}
/** @type {SourceOf} */
export const FRONT_DOORS_SOURCE = deepFreeze(${JSON.stringify(source(doorsFile, doorsFile.text))});

/** @type {Door[]} */
export const FRONT_DOORS = deepFreeze(${lines(doors)});

/** R37, R41: the sixth door, always answered after these (${sixth ? "the file's own" : "DEC-227 (1)'s frozen data: the library holds none at this commit"}).
 *  @type {ElsewhereDoor} */
export const ELSEWHERE_DOOR = deepFreeze(${JSON.stringify(elsewhere)});
`;
  const last = SOURCES.newer.at(-1);
  if (!last) throw new Error("no newer library is given to re-take the library from");
  /** @type {GeneratedFiles} */
  const files = { "screen-registry.mjs": registryText, "civicsmith-library.mjs": libraryText, "front-doors.mjs": doorsText };
  return { files, summary: `${doors.length} front doors and the sixth from ${DOORS_SOURCE}; ${screens.length} screens and ${library.length} scripts `
    + `(registry ${SOURCES.registry.commit}, library ${SOURCES.library.commit}, re-taken from ${last.commit}: `
    + `${library.filter((e) => e.source === last.commit).length} scripts at the file's content)` };
}

/** The first difference between a carried file and what its sources generate: the first line that differs, or null.
 *  @param {string} have
 *  @param {string} want
 *  @returns {string | null} */
export function firstDifference(have, want) {
  if (have === want) return null;
  const a = have.split("\n"), b = want.split("\n");
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i], y = b[i];
    if (x !== y) return `line ${i + 1}: have ${JSON.stringify(x === undefined ? null : x.slice(0, 160))}, the sources give ${JSON.stringify(y === undefined ? null : y.slice(0, 160))}`;
  }
  return "differs";
}

/**
 * The names of the vendored design files (R41, R50): the registry and the library as they stand at the carried commits
 * (`registry.json`, `library.json`) and each earlier or newer one kept whole beside them, in name order.
 * @returns {string[]}
 * @throws {Error} when the folder is absent
 */
export function designFileNames() {
  return readdirSync(SOURCE_DIR).filter((n) => REGISTRY_NAME.test(n) || LIBRARY_NAME.test(n)).sort();
}

/**
 * A vendored design file's whole text, read as UTF-8, as it stands at its commit (R41, R50): what `generate` reads of
 * the default `--from`, and what each generated file's `sha256` is taken over.
 * @param {string} name the file's name, one of `designFileNames()`
 * @bound name: "registry.json", "library.json", or "registry-" or "library-" then ten lower-case hex digits then ".json"
 * @returns {string}
 * @throws {Error} when the name is outside its bound, or no such file is vendored
 */
export function readDesignFile(name) {
  if (typeof name !== "string" || !(REGISTRY_NAME.test(name) || LIBRARY_NAME.test(name))) throw fail(`${JSON.stringify(name)} is not a vendored design file's name`);
  return readFileSync(join(SOURCE_DIR, name), "utf8");
}

/** @type {(name: string) => object} a design file's text as the object it holds */
const decoded = (name) => {
  /** @type {unknown} */
  const file = JSON.parse(readDesignFile(name));
  if (typeof file !== "object" || file === null || Array.isArray(file)) throw fail(`${name} does not hold an object`);
  return file;
};

/**
 * A vendored screen registry as this module reads it (R13, R41): the file's screens, each with its acts.
 * @param {string} [name] the file's name; absent is the carried one, `SOURCES.registry.file`
 * @bound name: "registry.json", or "registry-" then ten lower-case hex digits then ".json"
 * @returns {RegistryFile}
 * @throws {Error} when the name is outside its bound, no such file is vendored, or it does not hold an object
 * @throws {SyntaxError} when the file is not JSON
 */
export function readRegistryFile(name = SOURCES.registry.file) {
  if (typeof name !== "string" || !REGISTRY_NAME.test(name)) throw fail(`${JSON.stringify(name)} is not a vendored registry's name`);
  /* the design files are this module's own, vendored beside its tests (R2): decoded here as its kind */
  return /** @type {RegistryFile} */ (decoded(name));
}

/**
 * A vendored Civicsmith library as this module reads it (R22, R42): the file's scripts, each with its versions, and its
 * front doors.
 * @param {string} [name] the file's name; absent is the library's version 1, `SOURCES.library.file`
 * @bound name: "library.json", or "library-" then ten lower-case hex digits then ".json"
 * @returns {LibraryFile}
 * @throws {Error} when the name is outside its bound, no such file is vendored, or it does not hold an object
 * @throws {SyntaxError} when the file is not JSON
 */
export function readLibraryFile(name = SOURCES.library.file) {
  if (typeof name !== "string" || !LIBRARY_NAME.test(name)) throw fail(`${JSON.stringify(name)} is not a vendored library's name`);
  /* the design files are this module's own, vendored beside its tests (R2): decoded here as its kind */
  return /** @type {LibraryFile} */ (decoded(name));
}

/**
 * A carried generated file's whole text, as it is committed beside this file (R41): what `--check` compares with what
 * the sources generate.
 * @param {GeneratedName} name one of `GENERATED`
 * @returns {string}
 * @throws {Error} when the file is absent
 */
export function readGeneratedFile(name) {
  return readFileSync(join(here, name), "utf8");
}

/**
 * Starts this file's command in a process of its own and waits for it (R41): `node build-data.mjs <args>`, as the head
 * of this file words its arguments (`--check`, `--from <dir>`, `--out <dir>`). Without `--check` it writes the three
 * generated files into `--out` (default: beside this file).
 * @param {ReadonlyArray<string>} [args] the command's arguments, in order; absent is none
 * @returns {BuildDataRun}
 * @throws {Error} when the host cannot start the program
 */
export function runBuildData(args = []) {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...args], { encoding: "utf8" });
  if (r.error) throw r.error;
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

/** @param {string[]} argv @returns {number} */
function main(argv) {
  /** @type {(name: string, dflt: string) => string} */
  const opt = (name, dflt) => { const i = argv.indexOf(name); const v = i >= 0 ? argv[i + 1] : undefined; return v ? v : dflt; };
  const from = opt("--from", SOURCE_DIR);
  const out = opt("--out", here);
  /** @type {{files: GeneratedFiles, summary: string}} */
  let made;
  try { made = generate(from); } catch (e) { console.error(`wizard-scripts build-data: ${e instanceof Error ? e.message : String(e)}`); return 1; }
  if (argv.includes("--check")) {
    let stale = 0;
    for (const name of GENERATED) {
      /** @type {string | null} */
      let have = null;
      try { have = readFileSync(join(out, name), "utf8"); } catch { /* absent */ }
      const d = have === null ? "the generated file is absent" : firstDifference(have, made.files[name]);
      if (d) { console.error(`wizard-scripts: ${join(out, name)} is stale: ${d}`); stale++; }
    }
    if (stale) return 1;
    console.log("wizard-scripts: screen-registry.mjs, civicsmith-library.mjs and front-doors.mjs match their sources");
    return 0;
  }
  for (const name of GENERATED) writeFileSync(join(out, name), made.files[name]);
  console.log(`wrote ${made.summary}`);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) process.exitCode = main(process.argv.slice(2));
