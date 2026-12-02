#!/usr/bin/env node
/* Build the engine wasm and its glue, from `engine/` (IronCalc at the pinned commit, with its xlsx reader).
 *
 * The output is a GENERATED ARTIFACT this member owns and commits (PROCESS-MECHANICS §14): `assets/sheet-engine.wasm`,
 * `src/enginelib.mjs` and `src/enginelib-tz.mjs`. The fleet bundle's manifest pins the wasm's bytes (bundler R4), and
 * `src/contract.mjs` holds its length and SHA-256 as constants (R13), so a rebuild that changes a byte fails the
 * suite until those are updated on purpose.
 *
 * Run from sheet-worker/: `npm run build:engine` (needs rustup's `wasm32-unknown-unknown` target and
 * `wasm-bindgen-cli` at the version below: `cargo install wasm-bindgen-cli --version 0.2.126 --locked`). Then
 * `npm run build` for the bundle. Steps:
 *   1. refuses unless engine/Cargo.toml, engine/src/lib.rs and src/contract.mjs name the same IronCalc commit;
 *   2. `cargo build --release --locked --target wasm32-unknown-unknown`, with the build paths remapped so the bytes
 *      do not depend on where the checkout or the cargo home are;
 *   3. `wasm-bindgen --target web`;
 *   4. appends a custom section `bio-engine` naming the commit, the toolchain and the length and SHA-256 of the code
 *      before the section, which the member reads at run time (R13);
 *   5. renders the glue: its time-zone snippet becomes `enginelib-tz.mjs`, and `resetEngine()` is appended so the
 *      member can start each request on a fresh instance (R12); both state their types in comments (`withTypes`);
 *   6. prints the wasm's length and SHA-256, and exits 1 when they are not `contract.mjs`'s constants.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ENGINE_VERSION, WASM_BYTES, WASM_SHA256, ENGINE_SECTION } from "../src/contract.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ENGINE = join(ROOT, "engine");
export const WASM_BINDGEN_VERSION = "0.2.126";

/**
 * @typedef {Object} EngineFacts what the `bio-engine` section names
 * @property {string} engine
 * @property {string} commit
 * @property {string[]} features
 * @property {string} rustc
 * @property {string} wasm_bindgen
 * @property {number} code_bytes
 * @property {string} code_sha256
 */
/** @typedef {{ cwd: string, stdio: "inherit", env: typeof process.env }} RunOptions */

/** @param {Uint8Array} b @returns {string} */
const sha256 = (b) => createHash("sha256").update(b).digest("hex");
/** @param {string} cmd @param {string[]} args @param {RunOptions} [opts] @returns {string} */
const run = (cmd, args, opts) => (opts
  ? execFileSync(cmd, args, { encoding: "utf8", cwd: opts.cwd, stdio: opts.stdio, env: opts.env })
  : execFileSync(cmd, args, { encoding: "utf8" }));

/** The `bio-engine` custom section appended to `code`: id 0, size, name, JSON payload.
 *  @param {Uint8Array} code @param {EngineFacts} facts @returns {Buffer} */
export function withEngineSection(code, facts) {
  /** @param {number} n @returns {number[]} */
  const leb = (n) => {
    /** @type {number[]} */
    const out = [];
    do { let b = n & 0x7f; n >>>= 7; if (n) b |= 0x80; out.push(b); } while (n);
    return out;
  };
  const name = Buffer.from(ENGINE_SECTION, "utf8");
  const payload = Buffer.from(JSON.stringify(facts), "utf8");
  const body = Buffer.concat([Buffer.from(leb(name.length)), name, payload]);
  return Buffer.concat([code, Buffer.from([0]), Buffer.from(leb(body.length)), body]);
}

/** @typedef {readonly [line: string, jsdoc: string, times: number]} TypeLine one line of generated code and its types */

/** The types the build states on wasm-bindgen's glue (S4), each a JSDoc line put before every copy of the one line it
 *  names. Comments only: the glue runs exactly as wasm-bindgen wrote it.
 *  @type {ReadonlyArray<TypeLine>} */
const GLUE_TYPES = [
  ["static __wrap(ptr) {", "/** @param {number} ptr @returns {Book} */", 1],
  ["const obj = Object.create(Book.prototype);", "/** @type {Book} */", 1],
  ["free() {", "/** @returns {void} */", 1],
  ["let deferred1_0;", "/** @type {number | undefined} */", 2],
  ["let deferred1_1;", "/** @type {number | undefined} */", 2],
  ["let deferred2_0;", "/** @type {number | undefined} */", 1],
  ["let deferred2_1;", "/** @type {number | undefined} */", 1],
  ["__wbg_Error_92b29b0548f8b746: function(arg0, arg1) {", "/** @param {number} arg0 @param {number} arg1 @returns {number} */", 1],
  ["__wbg___wbindgen_number_get_394265ed1e1b84ee: function(arg0, arg1) {", "/** @param {number} arg0 @param {number} arg1 @returns {void} */", 1],
  ["__wbg___wbindgen_string_get_b0ca35b86a603356: function(arg0, arg1) {", "/** @param {number} arg0 @param {number} arg1 @returns {void} */", 1],
  ["__wbg___wbindgen_throw_344f42d3211c4765: function(arg0, arg1) {", "/** @param {number} arg0 @param {number} arg1 @returns {never} */", 1],
  ["__wbg_get_507a50627bffa49b: function(arg0, arg1) {", "/** @param {number} arg0 @param {number} arg1 @returns {number} */", 1],
  ["__wbg_get_unchecked_6e0ad6d2a41b06f6: function(arg0, arg1) {", "/** @param {number} arg0 @param {number} arg1 @returns {number} */", 1],
  ["__wbg_ic_tz_all_226d418cbbbea3ce: function() {", "/** @returns {number} */", 1],
  ["__wbg_ic_tz_parts_2b239fa8002bfad9: function(arg0, arg1, arg2) {", "/** @param {number} arg0 @param {number} arg1 @param {number} arg2 @returns {number} */", 1],
  ["__wbg_ic_tz_validate_79634f1397393595: function(arg0, arg1) {", "/** @param {number} arg0 @param {number} arg1 @returns {boolean} */", 1],
  ["__wbg_length_370319915dc99107: function(arg0) {", "/** @param {number} arg0 @returns {number} */", 1],
  ["__wbg_now_86c0d4ba3fa605b8: function() {", "/** @returns {number} */", 1],
  ["__wbg_random_039a7d5d06e0d333: function() {", "/** @returns {number} */", 1],
  ["__wbindgen_object_drop_ref: function(arg0) {", "/** @param {number} arg0 @returns {void} */", 1],
  ["const BookFinalization = (typeof FinalizationRegistry === 'undefined')",
    "/** @type {{ register: (target: object, held: number, token: object) => void, unregister: (token: object) => void }} */", 1],
  ["function addHeapObject(obj) {", "/** @param {unknown} obj @returns {number} */", 1],
  ["function dropObject(idx) {", "/** @param {number} idx @returns {void} */", 1],
  ["let cachedDataViewMemory0 = null;", "/** @type {DataView | null} */", 1],
  ["function getDataViewMemory0() {", "/** @returns {DataView} */", 1],
  ["function getStringFromWasm0(ptr, len) {", "/** @param {number} ptr @param {number} len @returns {string} */", 1],
  ["let cachedUint8ArrayMemory0 = null;", "/** @type {Uint8Array | null} */", 1],
  ["function getUint8ArrayMemory0() {", "/** @returns {Uint8Array} */", 1],
  ["function getObject(idx) { return heap[idx]; }", "/** @param {number} idx */", 1],
  ["function isLikeNone(x) {", "/** @param {unknown} x @returns {boolean} */", 1],
  ["function passArray8ToWasm0(arg, malloc) {",
    "/** @param {Uint8Array} arg @param {(size: number, align: number) => number} malloc @returns {number} */", 1],
  ["function passStringToWasm0(arg, malloc, realloc) {",
    "/** @param {string} arg @param {(size: number, align: number) => number} malloc "
    + "@param {(ptr: number, oldSize: number, newSize: number, align: number) => number} [realloc] @returns {number} */", 1],
  ["function takeObject(idx) {", "/** @param {number} idx */", 1],
  ["function decodeText(ptr, len) {", "/** @param {number} ptr @param {number} len @returns {string} */", 1],
  ["cachedTextEncoder.encodeInto = function (arg, view) {",
    "/** @param {string} arg @param {Uint8Array} view @returns {{ read: number, written: number }} */", 1],
  ["function __wbg_finalize_init(instance, module) {", "/** @param {WebAssembly.Instance} instance @param {WebAssembly.Module} module */", 1],
  ["function expectedResponseType(type) {", "/** @param {string} type @returns {boolean} */", 1],
  ["function initSync(module) {", "/** @returns {{ memory: { buffer: ArrayBuffer } }} the instance's exports */", 1],
];

/** The types the build states on IronCalc's time-zone helpers (S4), as `GLUE_TYPES`.
 *  @type {ReadonlyArray<TypeLine>} */
const TZ_TYPES = [
  ["const _fmtCache = new Map();", "/** @type {Map<string, Intl.DateTimeFormat>} */", 1],
  ["function getFormatter(tz) {", "/** @param {string} tz @returns {Intl.DateTimeFormat} */", 1],
  ["export function ic_tz_validate(name) {", "/** @param {string} name @returns {boolean} */", 1],
  ["export function ic_tz_all() {", "/** @returns {string[]} */", 1],
  ["export function ic_tz_parts(ms, tz) {", "/** @param {number} ms @param {string} tz @returns {(number | undefined)[]} */", 1],
  ["const p = {};", "/** @type {{ [part: string]: number }} */", 1],
];

/** Generated code with its types stated: each line `types` names gets its JSDoc line before it, at its indent. Every
 *  named line must appear exactly the times given, so a generator whose output changed is read again, not half-typed.
 *  @param {string} code @param {ReadonlyArray<TypeLine>} types @returns {string} */
export function withTypes(code, types) {
  const seen = new Map(types.map(([named]) => [named, 0]));
  /** @type {string[]} */
  const out = [];
  for (const line of code.split("\n")) {
    const typed = types.find(([named]) => line.trim() === named);
    if (typed) {
      out.push((/^\s*/.exec(line)?.[0] ?? "") + typed[1]);
      seen.set(typed[0], (seen.get(typed[0]) ?? 0) + 1);
    }
    out.push(line);
  }
  for (const [named, , times] of types) {
    const found = seen.get(named) ?? 0;
    if (found !== times) throw new Error(`the generated code holds "${named}" ${found} time(s), not ${times}; read it again`);
  }
  return out.join("\n");
}

/** The glue as committed: wasm-bindgen's output with the snippet import re-pointed and the reset appended.
 *  @param {string} glue @returns {string} */
export function renderGlue(glue) {
  const SNIPPET = /^import \{ ic_tz_all, ic_tz_parts, ic_tz_validate \} from '\.\/snippets\/[^']+\/inline0\.js';$/m;
  if (!SNIPPET.test(glue)) throw new Error("wasm-bindgen's glue no longer imports the time-zone snippet as expected");
  if (!/^let wasmModule, wasmInstance, wasm;$/m.test(glue) || !/^let heap = new Array\(1024\)/m.test(glue))
    throw new Error("wasm-bindgen's glue no longer declares the state resetEngine() clears");
  return "/* GENERATED by scripts/build-engine.mjs from wasm-bindgen " + WASM_BINDGEN_VERSION + "'s glue for engine/ "
    + "(IronCalc " + ENGINE_VERSION + "), with its types stated in comments. Do not edit; rebuild. */\n"
    + withTypes(glue.replace(SNIPPET, "import { ic_tz_all, ic_tz_parts, ic_tz_validate } from './enginelib-tz.mjs';"), GLUE_TYPES)
    + "\n/* Appended by the build: drop the instance and every cache tied to it, so the next initSync starts a fresh one. */\n"
    + "/** @returns {void} */\n"
    + "export function resetEngine() {\n"
    + "    wasm = undefined; wasmInstance = undefined; wasmModule = undefined;\n"
    + "    cachedDataViewMemory0 = null; cachedUint8ArrayMemory0 = null;\n"
    + "    heap = new Array(1024).fill(undefined); heap.push(undefined, null, true, false); heap_next = heap.length;\n"
    + "}\n";
}

/** @returns {void} */
function main() {
  const cargo = readFileSync(join(ENGINE, "Cargo.toml"), "utf8");
  const lib = readFileSync(join(ENGINE, "src/lib.rs"), "utf8");
  const revs = [...cargo.matchAll(/rev = "([0-9a-f]{40})"/g)].map((m) => m[1]);
  const libCommit = (lib.match(/pub const ENGINE_COMMIT: &str = "([0-9a-f]{40})";/) || [])[1];
  if (!revs.length || revs.some((r) => r !== ENGINE_VERSION) || libCommit !== ENGINE_VERSION) {
    console.error(`REFUSED [COMMIT_DISAGREES]: Cargo.toml ${JSON.stringify(revs)}, lib.rs ${libCommit}, `
      + `contract.mjs ${ENGINE_VERSION}`);
    process.exit(2);
  }
  const bindgen = run("wasm-bindgen", ["--version"]).trim();
  if (bindgen !== `wasm-bindgen ${WASM_BINDGEN_VERSION}`) {
    console.error(`REFUSED [WASM_BINDGEN_VERSION]: found "${bindgen}", need ${WASM_BINDGEN_VERSION}`);
    process.exit(2);
  }
  const rustc = run("rustc", ["--version"]).trim();
  const cargoHome = process.env.CARGO_HOME || join(homedir(), ".cargo");
  const target = process.env.CARGO_TARGET_DIR || join(ENGINE, "target");
  const RUSTFLAGS = [`--remap-path-prefix=${cargoHome}=/cargo`, `--remap-path-prefix=${ENGINE}=/engine`].join(" ");
  run("cargo", ["build", "--release", "--locked", "--target", "wasm32-unknown-unknown"],
    { cwd: ENGINE, stdio: "inherit", env: { ...process.env, CARGO_TARGET_DIR: target, RUSTFLAGS } });

  const out = mkdtempSync(join(tmpdir(), "sheet-engine-"));
  run("wasm-bindgen", ["--target", "web", "--out-dir", out, "--out-name", "sheet_engine",
    join(target, "wasm32-unknown-unknown/release/sheet_engine.wasm")]);
  const code = readFileSync(join(out, "sheet_engine_bg.wasm"));
  const wasm = withEngineSection(code, {
    engine: "ironcalc", commit: ENGINE_VERSION, features: ["xlsx"], rustc, wasm_bindgen: WASM_BINDGEN_VERSION,
    code_bytes: code.length, code_sha256: sha256(code),
  });
  writeFileSync(join(ROOT, "assets/sheet-engine.wasm"), wasm);
  const snippetDir = readdirSync(join(out, "snippets"))[0];
  if (snippetDir === undefined) throw new Error("wasm-bindgen wrote no snippets folder");
  writeFileSync(join(ROOT, "src/enginelib-tz.mjs"),
    "/* GENERATED by scripts/build-engine.mjs: IronCalc's time-zone helpers (its `browser_tz.rs` inline JS), with their "
    + "types stated in comments. */\n"
    + withTypes(readFileSync(join(out, "snippets", snippetDir, "inline0.js"), "utf8").replace(/^\s+/gm, (s) => s.replace(/^ {8}/, "")), TZ_TYPES));
  writeFileSync(join(ROOT, "src/enginelib.mjs"), renderGlue(readFileSync(join(out, "sheet_engine.js"), "utf8")));

  const facts = { bytes: wasm.length, sha256: sha256(wasm) };
  console.log(`sheet-worker: assets/sheet-engine.wasm ${facts.bytes} B, sha256 ${facts.sha256} (${rustc})`);
  if (facts.bytes !== WASM_BYTES || facts.sha256 !== WASM_SHA256) {
    console.error(`sheet-worker: contract.mjs pins ${WASM_BYTES} B / ${WASM_SHA256}; set WASM_BYTES and WASM_SHA256 `
      + `to the values above if this rebuild is intended.`);
    process.exit(1);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
