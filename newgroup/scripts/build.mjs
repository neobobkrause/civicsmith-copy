/* The installer's bundle (`npm run build`), as one function the freshness guard calls too (bio-plane/test/system/
   newgroup-bundle-fresh.test.mjs), so the guard cannot drift from the build.
 *
 * R72 (K3366): `setup-words`' list is 2.08 MB and the bundle carries only the rows the installer's own keys name. The
 * one difference from a plain esbuild bundle is a plugin that, when `setup-words/rows.mjs` is loaded, answers it with
 * exactly the rows whose key is in `src/words.mjs`'s KEYS (and the keys of the words-reads list for `setup-fleet.mjs`,
 * the plane leaf the installer imports, read through setup-words' own reader `readWordsReads`, never by path: S5).
 *
 * T51 fix round 6, G39 (R82): the bundle is pure ASCII, as every fleet bundle is (bundler R2), because V8 holds a script's whole
 * source two bytes a character once one character is above U+00FF. The build adds bundler's own recipe, `asciiOptions()` (comments
 * stripped, a licence banner kept, templates lowered, strings and identifiers written ASCII) and then its token-aware pass
 * `asciiOutput` over the result, so the installer has no recipe of its own to drift; `bundleOptions` returns the options, and the
 * pass is applied in `bundleText`, the one function the build and the freshness guard both call. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { asciiOptions, asciiOutput } from "../../bio-plane/scripts/fleet-bundle.mjs";
import { readWordsReads } from "../../bio-plane/src/setup-words/build.mjs";
/** @import { Plugin } from "esbuild" */
/** @import { AsciiOptions } from "../../bio-plane/scripts/fleet-bundle.mjs" */

/**
 * The options the installer's bundle is built with: esbuild's, with bundler's ASCII recipe spread in.
 * @typedef {{absWorkingDir: string, entryPoints: string[], bundle: true, format: "esm", platform: "neutral", outfile: string,
 *   plugins: Plugin[], logLevel: "silent"} & AsciiOptions} BundleOptions
 */

const NG = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

/* Every module the bundle holds, by its file: one esbuild pass with the rows and the generated release stubbed out. */
/** @returns {Promise<string[]>} */
async function bundledInputs() {
  const esbuild = await import("esbuild");
  /** @type {Plugin} */
  const stub = { name: "stub-big-inputs", setup(build) {
    build.onLoad({ filter: /setup-words[\\/]rows\.mjs$/ }, () => ({ loader: "js", contents: "export const WORDS_COMMIT = ''; export const WORD_ROWS = [];" }));
    build.onLoad({ filter: /newgroup[\\/]src[\\/]release\.mjs$/ }, () => ({ loader: "js",
      contents: "export const RELEASE_PACKED = '', RELEASE_FACTS = null, RELEASE_VERSION = '', RELEASE_MANIFEST = null, RELEASE_CONTAINERS = [];" }));
  } };
  const built = await esbuild.build({ absWorkingDir: NG, entryPoints: ["src/index.mjs"], bundle: true, format: "esm", platform: "neutral",
    write: false, metafile: true, plugins: [stub], logLevel: "silent" });
  return Object.keys(built.metafile.inputs).map((f) => path.resolve(NG, f));
}

/* The keys the bundle's rows are cut to, sorted: the installer's own (src/words.mjs), what `setup-fleet.mjs` reads, and the keys any
   other module the bundle holds names in a `word("…")` call (a module such as record-grammar's `document.mjs` reads some when it is
   loaded, and a row the bundle lacks would stop the installer at load, R72). */
/** @returns {Promise<string[]>} */
export async function bundledKeys() {
  const { KEYS } = await import("../src/words.mjs");
  const fleet = readWordsReads().modules["setup-fleet.mjs"]?.reads ?? [];
  /** @type {string[]} */
  const named = [];
  for (const f of await bundledInputs()) if (/\.mjs$/.test(f)) for (const m of readFileSync(f, "utf8").matchAll(/\bword\(\s*(["'])([A-Za-z0-9_.-]+)\1/g)) named.push(/** @type {string} the regex's second group, always present in a match */ (m[2]));
  return [...new Set([...KEYS, ...fleet, ...named])].sort();
}

/** @returns {Promise<BundleOptions>} */
export async function bundleOptions() {
  const keep = new Set(await bundledKeys());
  /** @type {Plugin} */
  const cutRows = {
    name: "cut-word-rows",
    setup(build) {
      build.onLoad({ filter: /setup-words[\\/]rows\.mjs$/ }, async () => {
        const mod = await import("../../bio-plane/src/setup-words/rows.mjs");
        const rows = mod.WORD_ROWS.filter((r) => keep.has(r[0]));
        return { loader: "js", contents:
          `export const WORDS_COMMIT = ${JSON.stringify(mod.WORDS_COMMIT)};\n`
          + `export const WORD_ROWS = Object.freeze(${JSON.stringify(rows)}.map((r) => Object.freeze(r)));\n` };
      });
    },
  };
  return { absWorkingDir: NG, entryPoints: ["src/index.mjs"], bundle: true, format: "esm", platform: "neutral",
    outfile: "dist/newgroup.bundled.mjs", plugins: [cutRows], logLevel: "silent", ...asciiOptions() };
}

/* The bundle's text, built in memory with the esbuild the caller holds, then through bundler's ASCII pass (R82): a character above
   U+007F in a string or regex literal or a banner is written \uXXXX, and one anywhere else refuses the build `[NON_ASCII_REMAINS]`. */
/**
 * @param {typeof import("esbuild")} esbuild
 * @returns {Promise<string>}
 */
export async function bundleText(esbuild) {
  const built = await esbuild.build({ ...(await bundleOptions()), write: false });
  /* One entry point written to memory: esbuild hands back its one output file. */
  const out = /** @type {import("esbuild").OutputFile} */ (built.outputFiles[0]);
  return asciiOutput(Buffer.from(out.contents)).toString("latin1");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const esbuild = await import("esbuild");
  const { writeFileSync } = await import("node:fs");
  const text = await bundleText(esbuild);
  writeFileSync(path.join(NG, "dist/newgroup.bundled.mjs"), text);
  console.log(`built dist/newgroup.bundled.mjs (${text.length} bytes, ${(await bundledKeys()).length} words)`);
}
