/* GATE: reads newgroup/src/index.mjs newgroup/src/ui.mjs newgroup/src/images.mjs newgroup/src/release.mjs newgroup/src/held.mjs newgroup/src/steps/*.mjs newgroup/src/words.mjs newgroup/scripts/build.mjs newgroup/dist/newgroup.bundled.mjs newgroup/package.json bio-plane/src/sshsig.mjs
 *
 * DIST-13 — THE INSTALLER'S BUNDLE IS BUILT FROM ITS SOURCE, AND NONE IS COMMITTED (installer R86, ARCH's decision "Committed
 * built files", 22 Nov 2026).
 *
 * `newgroup/dist/newgroup.bundled.mjs` is what `newgroup/DEPLOY.md`'s manual path pastes into a group's dashboard. It is built
 * from `newgroup/src` by `npm run build` whenever it is needed, and never committed: `newgroup/dist/` holds only a `.gitignore`.
 * The guard builds it in memory with `scripts/build.mjs`'s own `bundleText` (the function `npm run build` calls), so it reads
 * no copy that could lag its source.
 *
 * Arms: (A) the bundle embeds the RELEASE_VERSION `src/release.mjs` carries; (B) its RELEASE_PACKED literal (the release's gzip
 * as base64, R33), decoded and expanded, hashes equal to `src/release.mjs`'s RELEASE_PACKED expanded; (C) `newgroup/dist/`'s
 * `.gitignore` ignores everything but itself (R86); (D) the bundle holds no byte over 0x7F (R82).
 *
 * The record below is of the guard as it was while a bundle was committed (its arm (C) then compared that copy with a fresh build).
 * NEGATIVE CONTROL: RUN 2026-09-24 (DIST #6), declared before arming, each ALONE, the bundle restored by cp and verified
 * by sha256 AND cmp after each: (N1) THE ROW'S OWN — the 0.71.0 bundle restored (`git show f9736f5b:newgroup/dist/…`) ->
 * all three arms fail by name; (N2) THE LAG — the bundle as re-cut at cfe2d0cc (0.78.0, before DIST-9) -> (A) passes only
 * if the version agrees, and (C) fails by name. MEASURED (baseline 4/0): N1 -> 1 passed, 3 failed, (A) "0.71.0" vs "0.79.0",
 * (B) and (C) by name, as declared; N2, run with origin/main's bundle at 58293bf3 (0.79.0, built BEFORE DIST-11's
 * installer change) -> 3 passed, 1 failed, exactly (C), as declared: the version-only check reads that bundle as fresh.
 * Restored by cp, sha256 (b190fe6a…) and cmp.
 */
import "../stdio.mjs";                 /* D-282: a suite's own exit must not discard the suite's own output */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import { asciiOptions } from "../../scripts/fleet-bundle.mjs";
/** @import { AsciiOptions } from '../../scripts/fleet-bundle.mjs' */

const NG = fileURLToPath(new URL("../../../newgroup/", import.meta.url));
const DIST_IGNORE = NG + "dist/.gitignore";
let pass = 0, fail = 0;
/** @param {string} name @param {unknown} got @param {unknown} want */
const t = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  want ${JSON.stringify(want)} got ${JSON.stringify(got)}`}`);
};
/* The packed release (newgroup R33: the signed bytes gzipped, as base64) hashed as the bytes it holds once expanded. */
/** @param {string | null} s @returns {string} */
const shaPacked = (s) => createHash("sha256").update(gunzipSync(Buffer.from(s ?? "", "base64"))).digest("hex");
/** The JavaScript string literal `lit` (its quotes included) read as the language reads it: each escape (\n, \xHH, \uHHHH,
 *  \u{H…}, a line continuation, \<any other> as itself) decoded, so the guard runs no code from text (S9).
 *  @param {string} lit @returns {string} */
const unquote = (lit) => {
  const q = lit[0];
  if ((q !== '"' && q !== "'") || lit.length < 2 || lit[lit.length - 1] !== q) throw new SyntaxError("not a string literal: " + lit.slice(0, 40));
  /** @type {Record<string, string>} */
  const SIMPLE = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v" };
  let out = "";
  for (let i = 1; i < lit.length - 1; i++) {
    const c = lit[i] ?? "";
    if (c !== "\\") { out += c; continue; }
    const e = lit[++i] ?? "";
    const simple = SIMPLE[e];
    if (simple !== undefined) out += simple;
    else if (e === "0" && !/[0-9]/.test(lit[i + 1] ?? "")) out += "\0";
    else if (e === "x") { out += String.fromCharCode(parseInt(lit.slice(i + 1, i + 3), 16)); i += 2; }
    else if (e === "u" && lit[i + 1] === "{") { const end = lit.indexOf("}", i); out += String.fromCodePoint(parseInt(lit.slice(i + 2, end), 16)); i = end; }
    else if (e === "u") { out += String.fromCharCode(parseInt(lit.slice(i + 1, i + 5), 16)); i += 4; }
    else if (e === "\r") { if (lit[i + 1] === "\n") i++; }
    else if (e === "\n" || e === "\u2028" || e === "\u2029") { /* a line continuation adds nothing */ }
    else out += e;
  }
  return out;
};
/** The literal `NAME = "…"` or `NAME = '…'` (`NAME="…"` once the whitespace is minified, G39) evaluated, found by scanning its escapes (the esbuild output re-quotes it).
 *  @param {string} src @param {string} name @returns {string | null} */
const literal = (src, name) => {
  const at = src.match(new RegExp("\\b" + name + " ?= ?"));
  if (!at) return null;
  let j = (at.index ?? 0) + at[0].length; const q = src[j]; let k = j + 1;
  while (k < src.length) { if (src[k] === "\\") { k += 2; continue; } if (src[k] === q) break; k++; }
  return unquote(src.slice(j, k + 1));
};

console.log("\n--- DIST-13: newgroup's bundle, built fresh from newgroup/src (R86: none is committed) ---");
const releaseSrc = readFileSync(NG + "src/release.mjs", "utf8");
const want = { version: literal(releaseSrc, "RELEASE_VERSION"), source: shaPacked(literal(releaseSrc, "RELEASE_PACKED")) };

/* The build is READ from newgroup/package.json, never restated here: `npm run build` embeds the release and then runs
   `scripts/build.mjs`, which holds the esbuild options (T50, R72: the same bundle as a plain esbuild one, with `setup-words`' rows
   cut to the keys the installer reads). The guard builds with that script's own `bundleText`, so it cannot drift from the build. */
/* the installer's own package.json, decoded */
const ownPackage = /** @type {{scripts: {build: string}}} */ (JSON.parse(readFileSync(NG + "package.json", "utf8")));
const buildLine = ownPackage.scripts.build;
const { bundleText, bundleOptions } = await import("../../../newgroup/scripts/build.mjs");
const options = await bundleOptions();
t("PIN: newgroup's build is the script this guard mirrors (scripts/build.mjs: bundle, esm, neutral, dist/newgroup.bundled.mjs)",
  [/node scripts\/build\.mjs/.test(buildLine), options.bundle, options.format, options.platform, options.outfile],
  [true, true, "esm", "neutral", "dist/newgroup.bundled.mjs"]);
/* G39 (installer R82): the build carries bundler's ASCII recipe, and the bundle is pure ASCII (V8 holds a script's source two
   bytes a character once one character is above U+00FF). */
/** @type {ReadonlyArray<keyof AsciiOptions>} the members bundler's AsciiOptions states */
const ASCII_KEYS = ["charset", "legalComments", "minifyWhitespace", "supported"];
const ascii = asciiOptions();
t("PIN: the build carries bundler's ASCII options (R2) and nothing of its own beside them",
  Object.keys(ascii).map((k) => { const n = ASCII_KEYS.find((m) => m === k);
    return n !== undefined && JSON.stringify(options[n]) === JSON.stringify(ascii[n]); }), Object.keys(ascii).map(() => true));
const fresh = await bundleText(esbuild);
/* N1254: the test closes what it opens. esbuild's service is a child process that holds the suite's stdout pipe: left running it
   keeps a reader of that pipe (a runner, `| tail`) waiting for an end that never comes, though the suite itself has finished. */
await esbuild.stop();
t("(D) the bundle holds no byte over 0x7F", [...fresh].filter((c) => c.charCodeAt(0) > 0x7f).length, 0);

t("(A) the bundle embeds the RELEASE_VERSION src/release.mjs carries",
  literal(fresh, "RELEASE_VERSION"), want.version);
t("(B) the bundle's RELEASE_PACKED expands to the release src/release.mjs carries (by sha256)",
  shaPacked(literal(fresh, "RELEASE_PACKED")), want.source);
/* R86: no bundle is committed; newgroup/dist/ keeps only a .gitignore that ignores everything else in it, and the bundle is built
   there by scripts/build.mjs whenever it is needed (above, in memory, by the same function). */
t("(C) R86: newgroup/dist/ commits only its .gitignore, which ignores everything else there",
  readFileSync(DIST_IGNORE, "utf8"), "*\n!.gitignore\n");

console.log(`\nnewgroup-bundle-fresh: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
