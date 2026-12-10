/* R50's row census (promotion R50, N319, K431), computed EXACTLY as R50 words it, so `row-census.test.mjs` can hold
   promotion's frozen `ROW_CENSUS` against the tree (P4: promotion cannot read a later module's table).

     files   every `.mjs`/`.js` in any module's `paths` (`build/modules.json`) that git tracks (`git ls-files`: the index's
             list, read from the working tree, so an untracked file or an installed `node_modules` is never read; a stamp
             adds a new file to the index before it reads the census), less tests (a `test/`
             directory, `*.test.mjs`, `*.control.mjs`) and scripts that run when imported (`bio-plane/scripts/`,
             `bio-plane/migrate/`);
     table   an exported plain object;
     row     one of its values whose string `check` matches /^C-\d+/, its code the key, a missing `where` or
             `translation` null;
     once    one table object reached by two exports, or one row object in two tables, counts once; two distinct row
             objects with one check id count twice;
     digest  lines `JSON.stringify([check, code, where, translation])`, sorted by check, then code, then the line
             itself, in code-unit order (the third key R50's wording since N350, PROMOTION #15, T14), joined by "\n"
             with no trailing newline, SHA-256 over UTF-8, lowercase hex.

   SCRIPTS THAT RUN WHEN IMPORTED: R50 names, since N350 (T14), every fleet member's `scripts/` (agent-worker's build
   writes its bundle when imported, measured; sheet-worker's too, T35) and, since T48,
   `bio-plane/src/journey-check/journey.mjs` (it runs its journey, then exits; N1056) beside its first two. They are
   left out as R50 leaves out `bio-plane/scripts/`, returned in `scripts`, and the suite fails by name if any of them
   holds a `check:` key, so leaving them out cannot move the census. Every other file is imported.
   A file node cannot import (it reaches `cloudflare:` or a browser global) is NOT skipped silently: it is returned in
   `unimportable`, and a file among them whose text holds a row literal (`check: 'C-…'`) is returned in `blind`, which
   the suite fails on by name — a census that could not read a table it was told to read is not a census. */
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const ROW_LITERAL = /\bcheck\s*:\s*["'`]C-\d/;
export const CHECK_KEY = /\bcheck\s*:/;
/* Every fleet member's `scripts/` by its shape, a top-level directory's own `scripts/` (bio-plane's is EXCLUDED below), never
   a hand-kept list of members: the list named before T35 missed `sheet-worker` and `agent-runner`, whose builds the
   census then imported and ran (PROMOTION #33, T35). */
/* N1056 (K3192, PROMOTION #46, T48): `journey-check`'s `journey.mjs` runs its journey and exits when imported, so the census
   that imported it never reached its end (T47's close red T). */
const SCRIPTS = [/^[^/]+\/scripts\//, /^bio-plane\/src\/journey-check\/journey\.mjs$/];
const EXCLUDED = [/(^|\/)test\//, /\.test\.mjs$/, /\.control\.mjs$/, /^bio-plane\/scripts\//, /^bio-plane\/migrate\//];

/**
 * @typedef {Object} CensusRow a row the census read: its table's key as `code`, a missing `where` or `translation` null
 * @property {string} check
 * @property {string} code
 * @property {string | null} where
 * @property {string | null} translation
 * @property {string} file the repository-relative file whose export holds it
 * @property {string} table the export's name
 */
/**
 * @typedef {Object} RowLine what a census line is made of: any object carrying check, code, where, translation
 * @property {string} check
 * @property {string} code
 * @property {string | null | undefined} [where]
 * @property {string | null | undefined} [translation]
 */
/** @typedef {{ file: string, error: string }} Unimportable a file node could not import, and the first line of why */
/** @typedef {{ file: string, checkKey: boolean }} ScriptFile a script left out, and whether its text holds a `check:` key */
/**
 * @typedef {Object} Census `censusRows`'s answer
 * @property {string[]} files
 * @property {CensusRow[]} rows
 * @property {Unimportable[]} unimportable
 * @property {string[]} blind
 * @property {ScriptFile[]} scripts
 */

/** The files R50 names, repository-relative and sorted, under `root` (a checkout of the repository).
 * @param {string} root
 * @returns {string[]} */
export function censusFiles(root) {
  const modules = JSON.parse(readFileSync(join(root, "build", "modules.json"), "utf8")).modules;
  const paths = [...new Set(modules.flatMap((m) => m.paths || []))];
  const tracked = execFileSync("git", ["-C", root, "ls-files", "-z", "--", ...paths], { encoding: "utf8", maxBuffer: 1 << 28 })
    .split("\0").filter(Boolean);
  return [...new Set(tracked)].filter((f) => /\.(mjs|js)$/.test(f) && !EXCLUDED.some((re) => re.test(f))).sort();
}
/** R50's files that are scripts running when imported, beyond the two it names (see the header).
 * @param {string} f
 * @returns {boolean} */
export const isScript = (f) => SCRIPTS.some((re) => re.test(f));

/** @param {unknown} v */
const plain = (v) => v !== null && typeof v === "object" && !Array.isArray(v)
  && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);

/** The rows, as `{check, code, where, translation, file, table}`, and the files that could not be read.
 * @param {string} root
 * @returns {Promise<Census>} */
export async function censusRows(root) {
  const files = censusFiles(root);
  /** @type {Set<unknown>} */
  const seenTables = new Set();
  /** @type {Set<unknown>} */
  const seenRows = new Set();
  /** @type {CensusRow[]} */
  const rows = [];
  /** @type {Unimportable[]} */
  const unimportable = [];
  /** @type {string[]} */
  const blind = [];
  /** @type {ScriptFile[]} */
  const scripts = [];
  for (const f of files) {
    if (isScript(f)) { scripts.push({ file: f, checkKey: CHECK_KEY.test(readFileSync(join(root, f), "utf8")) }); continue; }
    let mod;
    try { mod = await import(pathToFileURL(join(root, f)).href); }
    catch (e) {
      unimportable.push({ file: f, error: (String(e instanceof Error ? e.message || e : e).split("\n")[0] ?? "").slice(0, 160) });
      if (ROW_LITERAL.test(readFileSync(join(root, f), "utf8"))) blind.push(f);
      continue;
    }
    for (const name of Object.keys(mod).sort()) {
      let table;
      try { table = mod[name]; } catch { continue; }
      if (!plain(table) || seenTables.has(table)) continue;
      seenTables.add(table);
      for (const code of Object.keys(table)) {
        const row = table[code];
        if (!row || typeof row !== "object" || typeof row.check !== "string" || !/^C-\d+/.test(row.check)) continue;
        if (seenRows.has(row)) continue;
        seenRows.add(row);
        rows.push({ check: row.check, code, where: row.where ?? null, translation: row.translation ?? null,
                    file: f, table: name });
      }
    }
  }
  return { files, rows, unimportable, blind, scripts };
}

/** @param {RowLine} r
 * @returns {string} */
export const lineOf = (r) => JSON.stringify([r.check, r.code, r.where, r.translation]);
/* R50 (N350): by check, then code, then the line itself, so no two rows ever tie and the digest never depends on the
   order the rows were read in. */
/** @param {RowLine} a
 * @param {RowLine} b */
const byCheckCodeLine = (a, b) => (a.check < b.check ? -1 : a.check > b.check ? 1 : a.code < b.code ? -1 : a.code > b.code ? 1
  : lineOf(a) < lineOf(b) ? -1 : lineOf(a) > lineOf(b) ? 1 : 0);

/** R50's `{rows, digest}` over a list of rows (any objects carrying check, code, where, translation).
 * @param {RowLine[]} rows
 * @returns {{ rows: number, digest: string, lines: string[] }} */
export function censusOf(rows) {
  const lines = [...rows].sort(byCheckCodeLine).map(lineOf);
  return { rows: lines.length, digest: createHash("sha256").update(lines.join("\n"), "utf8").digest("hex"), lines };
}
