/* member-roster's generator for R61: `build/modules.json` as it stands in the product tree becomes
   `bio-plane/src/member-roster/order.mjs`, the ids in the file's order. Run from the repository root:
     node bio-plane/src/member-roster/order-build.mjs            write order.mjs
     node bio-plane/src/member-roster/order-build.mjs --check    exit 1, naming the first difference, when order.mjs is stale
   `--modules <file>` and `--out <file>` name other paths (the tests' fixtures). Never imported by the module, so never
   bundled (a plane bundled for the Worker cannot read the file at run time, R61). */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { localize } from "../setup-words/index.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../..");
export const MODULES_PATH = join(ROOT, "build/modules.json");
export const ORDER_PATH = join(ROOT, "bio-plane/src/member-roster/order.mjs");

/**
 * Whether `v` is a list (`Array.isArray`), whose entries are read one by one, each as unknown.
 * @param {unknown} v
 * @returns {v is unknown[]}
 */
const isList = (v) => Array.isArray(v);

/**
 * Whether `v` is neither null nor undefined: a value whose fields can be read, as JavaScript reads them (a primitive's
 * from its prototype), each as unknown.
 * @param {unknown} v
 * @returns {v is Object<string, unknown>}
 */
const readable = (v) => v !== null && v !== undefined;

/* The ids of a parsed copy of the file, in the file's order; the file's own mistakes are named, never written out. */
/**
 * @param {unknown} file the parsed file: a list of `{id}`, or an object whose `modules` is one
 * @returns {string[]}
 * @throws {Error} when the file holds no modules list, an entry has no non-empty string `id`, or an id is repeated
 */
export function idsOf(file) {
  const list = isList(file) ? file : readable(file) ? file.modules : undefined;
  if (!isList(list)) throw new Error("member-roster order build: the file holds no modules list");
  /** @type {Set<string>} */
  const seen = new Set();
  return list.map((m) => {
    if (!readable(m) || typeof m.id !== "string" || !m.id) throw new Error("member-roster order build: a module without an id");
    if (seen.has(m.id)) throw new Error(`member-roster order build: module ${m.id} is not distinct`);
    seen.add(m.id);
    return m.id;
  });
}

/* The text of order.mjs for the file's bytes. */
/**
 * @param {Buffer} bytes the file's bytes, UTF-8
 * @returns {string}
 * @throws {Error} as `idsOf`, and when the bytes are not JSON
 */
export function render(bytes) {
  const ids = idsOf(JSON.parse(bytes.toString("utf8")));
  const body = ids.map((id) => `  ${JSON.stringify(id)},`).join("\n");
  return `/* GENERATED: do not edit by hand. member-roster R61 (N1115, N1171; K657, K3268): the ids of build/modules.json (${ids.length}
   modules) in the order the file holds them. Written by \`node bio-plane/src/member-roster/order-build.mjs\` from the
   repository root (\`--check\` finds it stale); bio-plane/test/m/member-roster/module-order.test.mjs holds it equal to the file. */
export const MODULE_IDS = Object.freeze([
${body}
]);
`;
}

/* The first difference between the file on disk and what the generator writes, or null. */
/**
 * @param {string} have the file on disk
 * @param {string} want what the generator writes
 * @returns {string | null}
 */
export function firstDifference(have, want) {
  if (have === want) return null;
  const a = have.split("\n"), b = want.split("\n");
  for (let i = 0; i < Math.max(a.length, b.length); i++)
    if (a[i] !== b[i]) return localize("member-roster.order-build.line_have_the_file_gives", "line {v1}: have {stringify}, the file gives {stringify_2}", { v1: String(i + 1), stringify: String(JSON.stringify(a[i] ?? null)), stringify_2: String(JSON.stringify(b[i] ?? null)) });
  return "differs";
}

/**
 * Writes order.mjs, or with `--check` compares it; answers the exit code.
 * @param {string[]} argv the arguments after the script's path
 * @returns {number}
 */
function main(argv) {
  /**
   * The argument after `name`, or `dflt` when `name` is not given.
   * @param {string} name
   * @param {string} dflt
   * @returns {string | undefined} undefined when `name` is the last argument
   */
  const opt = (name, dflt) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : dflt; };
  const bytes = readFileSync(opt("--modules", MODULES_PATH));
  const out = opt("--out", ORDER_PATH);
  const want = render(bytes);
  if (argv.includes("--check")) {
    /** @type {string | null} */
    let have = null;
    try { have = readFileSync(out, "utf8"); } catch { /* absent */ }
    const d = have === null ? localize("member-roster.order-build.the_generated_list_is_absent", "the generated list is absent") : firstDifference(have, want);
    if (d) { process.stderr.write(localize("member-roster.order-build.out_is_stale", "member-roster: {out} is stale: {d}\n", { out: String(out), d: String(d) })); return 1; }
    process.stdout.write("member-roster: order.mjs matches modules.json\n");
    return 0;
  }
  writeFileSync(out, want);
  process.stdout.write(`member-roster: wrote ${out}\n`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
