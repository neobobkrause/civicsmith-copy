/* The owners' declarations this module's tests register with op-grades before any table is read (op-grades R49; K4168,
   K4225, K5159). Every owner that exports a `DECLARED_OPS` is registered, found from `build/modules.json` with no module
   listed by hand, as the plane registers them at start-up, so an op an owner declares (case-inputs' `casedetailsset`,
   case-import's `rerunstart`, contradiction's `contradictionflag`, and every other owner's) is graded and never unseen. Each
   owner's rows are read from the owner (K3268), never listed here. The search is kept here, not in test-support's collector,
   because this module uses nothing outside its own layer order (P4). Import this file before `affordances.mjs`: registration
   is refused once any table has been read, and happens once per process, at this file's evaluation. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { registerDeclaredOps } from "../../../src/op-grades/index.mjs";
import { readModuleList } from "../../../src/setup-words/build.mjs";

const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const { modules } = readModuleList();

/** @param {string} path @returns {string[]} */
const filesOf = (path) => {
  const abs = join(ROOT, path);
  if (!statSync(abs).isDirectory()) return [abs];
  return readdirSync(abs, { withFileTypes: true }).filter((e) => e.name !== "node_modules")
    .flatMap((e) => (e.isDirectory() ? filesOf(join(path, e.name)) : /\.(mjs|js)$/.test(e.name) ? [join(abs, e.name)] : []));
};

/** @type {{[op: string]: {id: string, row: unknown}}} */
const owners = {};
/** @type {string[]} */
const duplicates = [];
for (const mod of modules) for (const path of mod.paths) for (const file of filesOf(path)) {
  if (!/^export const DECLARED_OPS\b/m.test(readFileSync(file, "utf8"))) continue;
  for (const [op, row] of Object.entries((await import(pathToFileURL(file).href)).DECLARED_OPS)) {
    if (op in owners) duplicates.push(`${op} (${owners[op]?.id}, ${mod.id})`);
    else owners[op] = { id: mod.id, row };
  }
}
if (duplicates.length) throw new Error(`an op declared by two owners: ${duplicates.join("; ")}`);

/** The declarations registered, `{owner: {op: row}}`. @type {{[owner: string]: {[op: string]: unknown}}} */
export const REGISTERED = {};
for (const [op, { id, row }] of Object.entries(owners)) (REGISTERED[id] ??= {})[op] = row;
/* The rows are handed as the owners' files export them, read by path as any value: op-grades states the row it takes
   (`DeclaredRow`) and checks each at registration, but exports no reader that hands an owner's rows as that kind keeping
   this file's search, so the hand-on is left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;
registerDeclaredOps(unstated(REGISTERED));
