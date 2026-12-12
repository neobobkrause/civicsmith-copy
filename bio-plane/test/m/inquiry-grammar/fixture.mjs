/* inquiry-grammar's test helpers: the golden findings (`golden.json`, recorded from the check catalogue before the move,
   see `corpus.mjs`), a bundle judged by record-grammar's `checkBundle` with a given grammar list, and a fresh record
   whose grammar seam (record-core R67) the registration tests drive. No network, no clock read by the module. */
import { createHash } from "node:crypto";
import { checkBundle } from "../../../src/record-grammar/index.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { bundleFiles, registriesOf } from "./corpus.mjs";
import RECORDED from "./golden.json" with { type: "json" };
/** @import { Finding, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { BundleInput, BundleGrammar } from "../../../src/record-grammar/bundle.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */

/* The golden file's kinds, as the catalogue recorded them. A finding is record-grammar's in its members, its severity
   one of record-grammar's three, as every recorded finding's is. */
/**
 * @typedef {Object} GoldenFinding
 * @property {string} check
 * @property {'error' | 'warn' | 'info'} severity
 * @property {string} message
 * @property {boolean | undefined} [repairable]
 * @property {string[] | undefined} [repairs]
 * @property {string | undefined} [code]
 */
/** A bundle's findings: the version findings, and those under each registry variant, with and without this module's
 *  grammar (`<variant>-none`). @typedef {{readonly versions: GoldenFinding[], readonly [variant: string]: GoldenFinding[]}} GoldenBundle */
/** @typedef {{readonly check: string, readonly where: string, readonly translation: string}} GoldenRow */
/**
 * @typedef {Object} Golden
 * @property {{readonly [id: string]: GoldenBundle}} bundles
 * @property {{readonly [name: string]: {readonly [variant: string]: GoldenFinding[]}}} legs
 * @property {{readonly [name: string]: GoldenFinding[]}} grounds
 * @property {{readonly [name: string]: {readonly edges: GoldenFinding[], readonly disclosure: GoldenFinding[]}}} supersede
 * @property {{readonly [name: string]: {readonly findings: GoldenFinding[], readonly answer: boolean}}} lead
 * @property {{readonly [name: string]: ReadonlyArray<{readonly c28: GoldenFinding[], readonly c2510: GoldenFinding[]}>}} extent
 * @property {{readonly [code: string]: GoldenRow}} rows
 * @property {{readonly [code: string]: GoldenRow}} LEAD_CHECKS
 * @property {string} GROUND_LABEL_RE
 * @property {{readonly [source: string]: string}} EARNED_SOURCE_AXIS
 */

/** The golden file as imported, its kinds not yet read. @type {unknown} */
const recordedFile = RECORDED;
/** @type {Golden} */
export const GOLDEN = /** @type {Golden} decodes this module's own data file, golden.json */ (recordedFile);
export const NOW = Date.UTC(2026, 6, 2);   // 2026-07-02T00:00:00Z
/** @param {Uint8Array | string} b @returns {Promise<string>} */
const sha256 = async (b) => createHash("sha256").update(typeof b === "string" ? Buffer.from(b) : Buffer.from(b)).digest("hex");

/** A golden entry, which the corpus and the golden file both hold; a missing one fails the test here.
 *  @template T @param {T | undefined} entry @param {string} what @returns {T} */
export function recorded(entry, what) {
  if (entry === undefined) throw new RangeError(`golden.json records no ${what}`);
  return entry;
}

/** A value a test builds, its members not yet read. @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => !!v && typeof v === "object";
/** Freezes `o` and everything it holds, as a purity test hands it in: this module's reader of the values its tests build.
 *  @param {unknown} o */
export function freezeAll(o) {
  if (isMembers(o)) { Object.values(o).forEach(freezeAll); Object.freeze(o); }
}

/** The findings `fn(findings)` pushes, and what it answers.
 *  @template T @param {(findings: Finding[]) => T} fn @returns {{findings: Finding[], answer: T}} */
export function run(fn) {
  /** @type {Finding[]} */
  const findings = [];
  const answer = fn(findings);
  return { findings, answer };
}
/** JSON's view of a finding list, so a comparison with the golden file sees exactly what it holds.
 *  @param {readonly Finding[]} v @returns {Finding[]} */
export const plain = (v) => /** @type {Finding[]} decodes this module's own findings, written to JSON just here */ (JSON.parse(JSON.stringify(v)));

/** A bundle case judged by record-grammar's `checkBundle` under a registry variant, with `grammars`.
 *  @param {string} id @param {string} variant @param {readonly BundleGrammar[]} grammars @returns {Promise<Finding[]>} */
export async function judge(id, variant, grammars) {
  const [publishedRegistry, earnedRegistry] = registriesOf(variant);
  /** @type {BundleInput} */
  const input = { folderName: id, files: new Map(bundleFiles(id)), sha256, nowMs: NOW, publishedRegistry, earnedRegistry };
  return plain((await checkBundle(input, { grammars })).findings);
}

/** A fresh record (record-core), with no storage behind it: the grammar seam keeps its registrations in memory. */
/** @returns {RecordCore} */
export const freshRecord = () => recordOf({});

/** A stand-in for `basis-versions`' grammar (its R43): registered into the C-2.8 slot after this module's, it pushes
 *  the version findings the catalogue's `basisVersionFindings` pushed for that bundle (`golden.json`), so the whole
 *  list can be compared with the catalogue's in content and order. `seen` records each call's `object_type`. */
/** @param {RecordCore} record @param {(FrontValue | undefined)[]} [seen] */
export function versionStandIn(record, seen = []) {
  return record.registerGrammar("basis-versions", { ids: ["C-2.8"], arm: (ctx, findings) => {
    seen.push(ctx.fm ? ctx.fm.object_type : null);
    for (const x of recorded(GOLDEN.bundles[ctx.folderName], ctx.folderName).versions) findings.push(x);
  } });
}
