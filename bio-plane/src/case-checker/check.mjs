/* case-checker — the one checker of a case file (requirements: `build/requirements/case-checker.md` R1–R12, R16–R18, R20, R22;
 * DEC-112 (3)(5)(6); `BIO_Publication_v0_1.md` §5C).
 *
 * `checkCaseFile({parts, documents?, keys?, lens?})` reads a case file's parts and recreates each finding from what they carry:
 * the integrity of every part and file (R2), the signatures and attestations (R3), the passages (R4), each grade
 * recomputed at the stated method version (R5), the bar (R6), the publication checks (R7), presentability (R8),
 * completion by documents supplied later (R9), the complete edition (R10) and each calculation recomputed by
 * `calc-grammar`'s evaluator (R20), composed into one result per finding (R11); beside them, how the case uses the
 * standards it measures against, judged offline over a carried `criteria` file (R22, through R21); the account's sentences
 * judged against what they cite (R24, `./account.mjs`); and each finding's pair under the lens asked for (R23,
 * `./lens.mjs`). It is built only from
 * pure code: `case-grammar`'s format, `case-catalogue`'s case-document checks (`checks.mjs`), `strength`'s method
 * (`method.mjs`), `content`'s extent grammar, `signatures`' verifier, `calc-grammar`'s evaluator, `answers`' sentence
 * checks (`sentences.mjs`) and this module's R21,
 * so the standalone program (R13) is this file and those, bundled. It reads nothing but its arguments, writes nothing, makes
 * no request and never throws (R1, R16); it answers a promise because a signature is verified by WebCrypto.
 *
 * Recreating shows a case intact and consistent, never true (R12): no answer composes a case-level strength, a single
 * verdict or an endorsement. Pairs are per finding and per axis. No place is named in this module's text (R17). */

import { parseFrontmatter } from "../record-grammar/frontmatter.mjs";
import { canonicalJson } from "../record-grammar/json.mjs";
import { createSha256, b64ToBytes } from "../record-grammar/sha256.mjs";
import { GRADE_AXES } from "../record-grammar/grades.mjs";
import { verifySshsig, ratifyStatement, caseRatifyStatement, captureAccountStatement, NS_RATIFY, normalizeKey,
         parseSshsig } from "../sshsig.mjs";
import { contentIdFor, extentRelation } from "../content/extent.mjs";
import { recomputePair, GRADING_METHOD_VERSIONS } from "../strength/method.mjs";
import { checkCaseDocument } from "../case-catalogue/checks.mjs";
import { caseFileManifestCheck, caseFileEntryOf, casePartDigest, CASE_FILE_MANIFEST_PATH, methodOf, materialsOf,
         acceptedWorkOf, standingOf, completeEditionOf, gradingFactsOf, passagesOf, GRADING_FACT_FIELDS,
         PASSAGE_FIELDS, calculationsOf, calculationFileText, provOf, CASE_FILE_PROV_PATH, lensOf, accountOf,
         biasApplicationsOf } from "../case-grammar/index.mjs";
import { evaluate, resultKey, METHOD as CALC_METHOD } from "../calc-grammar/index.mjs";
import { CATALOG_VERSION } from "../gate.mjs";
import { readStoredZip, asBytes } from "./zip.mjs";
import { checkStandardsUse } from "./standards.mjs";
import { checkAccount, listOfField, citeOf } from "./account.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { LENS_LIMIT_STATEMENT, lensOfArg, applicationOf, pairsUnderLens } from "./lens.mjs";

/** @import { FrontMap } from "../record-grammar/frontmatter.mjs" */
/** @import { SshsigVerdict } from "../sshsig.mjs" */
/** @import { StandardsUse, StandardsUnjudged } from "./standards.mjs" */
/** @import { AccountDeparture } from "./account.mjs" */
/** @import { Application, LensChange, NotApplied, Pair } from "./lens.mjs" */
/** @import { RecomputedPair, UnknownMethodVersion, RecomputeFailed } from "../strength/method.mjs" */

/* ============================================================ the kinds (R1, R11, R19, R20, R23) */

/** A value read from a case file or handed in as an object, read member by member, each member unknown until it is
 *  checked. @typedef {{[key: string]: unknown}} Row */
/** A list read from a case file or handed in, its members not yet read. @typedef {readonly unknown[]} List */
/**
 * R11: an entry of `missing[]` or `differs[]`: which check, what it is about, a sentence a reader can act on, and the
 * further fields the check names, each as the case file states it: a file's `sha256` and `origin`, a copy's SHA-256
 * (`copy`), a method `version`, an `axis` with the grade `recorded` and `recomputed` or the `bar`, a calculation (`calc`,
 * its `input`, its `result` with the value `stated`), or the account's `code`.
 * @typedef {{check: string, about: string, detail: string, [field: string]: unknown}} Entry
 */
/** R2, R19: a file's state: carried and matching its row, not carried, carried with other bytes, or supplied later (R9).
 *  @typedef {"intact" | "missing" | "differs" | "supplied"} FileState */
/**
 * R19: one file the manifest lists: its row (`path`, `kind`, `sha256`, `bytes`, `part`), what its path names (`finding`,
 * `ref`, `capture`, `calc`, `input`, by `case-grammar`'s `caseFileEntryOf`), its carried bytes when they match its row,
 * its state, and why it differs; `entry` is the `differs` entry the check makes of a file that differs.
 * @typedef {{path: string, kind: string, sha256: string, bytes: number | null, content: Uint8Array | null,
 *   state: FileState, part: number | null, finding: string | null, ref: string | null, capture: string | null,
 *   calc: string | null, input: string | null, detail: string | null, entry?: Entry}} CaseFileRow
 */
/** R2, R19: a listed part: its index and `sha256` as the manifest lists them, and its state.
 *  @typedef {{index: unknown, sha256: string | null, state: "missing" | "incomplete" | "intact" | "differs"}} PartState */
/**
 * R19: a case file read: the manifest (the same in every part), or null; every file it lists; every departure, each a
 * sentence; and each listed part's state.
 * @typedef {{manifest: Row | null, files: CaseFileRow[], departures: string[], parts: PartState[]}} CaseFileRead
 */
/**
 * R1: `checkCaseFile`'s arguments: the parts' bytes, documents supplied later (R9), the group's published keys (R3) and
 * the lens (R23); any may be absent or of any shape.
 * @typedef {{parts?: unknown, documents?: unknown, keys?: unknown, lens?: unknown}} CaseCheckArgs
 */
/** R1: a finding's result. @typedef {"recreated" | "recreated_in_part" | "did_not_recreate"} Result */
/** R6: whether a finding meets the bar, as `case-grammar`'s standing answers it, or `not_asked`.
 *  @typedef {boolean | "not_asked" | "no_bar" | null} BarMet */
/**
 * R1, R11: one finding recreated: its role, its result, what is missing and what differs, its pair (R5) and whether it
 * meets the bar (R6); under a lens (R23), the pair as published and the applications that changed it.
 * @typedef {{finding: string, role: string | null, result: Result, missing: Entry[], differs: Entry[], pair: Pair | null,
 *   bar_met: BarMet, as_published?: {pair: Pair | null, bar_met: BarMet}, lens_changes?: LensChange[]}} FindingAnswer
 */
/** R3: a signature's key, as the answer names it. @typedef {{key_fingerprint: string | null, listed_in_case_file: boolean | null,
 *  among_published_keys?: boolean | null}} KeyFacts */
/** R3: the case document's signature. @typedef {{file: string, verified: boolean, reason: string | null,
 *  key_fingerprint: string | null, listed_in_case_file: boolean | null, among_published_keys?: boolean | null}} CaseSignature */
/** R3: a member finding's signature. @typedef {{finding: string, verified: boolean, reason: string | null,
 *  key_fingerprint?: string | null, listed_in_case_file?: boolean | null, among_published_keys?: boolean | null}} FindingSignature */
/** R3: an attestation, by kind. @typedef {{ref: string, sha?: string, by_kind: string | null, by: string | null,
 *  state: "checked" | "fails" | "not_carried" | "unsigned", detail: string | null, key_fingerprint?: string | null,
 *  listed_in_case_file?: boolean | null, among_published_keys?: boolean | null}} AttestationAnswer */
/** R9: a document supplied later: its SHA-256 and bytes (null when it is not bytes), and whether it filled a gap.
 *  @typedef {{sha: string, bytes: Uint8Array, used: boolean} | {sha: null, bytes: null, used: boolean}} SuppliedDocument */
/** R20: a calculation recomputed. @typedef {{calc: string, result: string, differs: Entry[], missing: Entry[],
 *  supplied?: Array<{input: string, sha256: string}>, disclosed?: unknown, statement?: string,
 *  disclosed_entries?: {differs: Entry[], missing: Entry[]}}} CalculationAnswer */
/** R22: the criteria listed but not judged, naming the file to fetch.
 *  @typedef {{ok: null, file: string, sha256: string, detail: string, refusals?: undefined, unjudged?: undefined}} StandardsNotJudged */
/** R24: the account judged offline. @typedef {{sentences: number, judged: number, ok: boolean | null,
 *  departures: AccountDeparture[], malformed?: {reason: string, field: string}, not_judged: Array<{ord: number,
 *  cites: string[], detail: string}>}} AccountUse */
/** R23: the lens an answer was re-weighed under. @typedef {{name: string, statements: string[] | null,
 *  departure: string | null, not_applied: NotApplied[]}} LensAnswer */
/** R10: the complete edition compared. @typedef {{equal: boolean | null, sha256?: string | null,
 *  rendered_sha256?: string | null, detail: string | null}} CompleteEdition */
/** R18: another group's finding a finding rests on. @typedef {{group: string | null, case: string | null, edition: unknown,
 *  finding: string | null, manifest_sha: string | null}} RestsOn */
/**
 * R1: the whole answer: the case named, the checker's versions, integrity (R2, R9), signatures (R3), the publication
 * checks (R7), the calculations (R20), standards' use (R22), the copies carried (R8), the account (R24), the lens (R23),
 * each finding (R11), the complete edition (R10), the findings of other groups it rests on (R18), and the statement (R12).
 * @typedef {Object} CaseCheck
 * @property {string | null} format
 * @property {string | null} case
 * @property {number | null} edition
 * @property {string | null} group
 * @property {{grading_versions: string[], checks_version: string, calc_versions: string[]}} checker
 * @property {{intact: boolean, departures: string[], parts: PartState[], files: Array<{path: string, kind: string,
 *   sha256: string, state: FileState}>, documents: {used: string[], unmatched: Array<{sha256: string | null,
 *   bytes: number | null, detail: string}>, wanted: Array<{path: string, kind: string, sha256: string, detail: string}>}}} integrity
 * @property {{case: CaseSignature | null, findings: FindingSignature[], attestations: AttestationAnswer[],
 *   keys_checked: boolean, keys_statement: string | null}} signatures
 * @property {{ran: boolean, findings: unknown[], unasked: string[], stated_version: string | null, checker_version: string,
 *   statement: string | null}} publication_checks
 * @property {CalculationAnswer[]} calculations
 * @property {StandardsUse | StandardsNotJudged | null} standards_use
 * @property {Array<{ref: string | null, sha: string | null, copy: string, label: string | null}>} obscured
 * @property {AccountUse | null} account
 * @property {LensAnswer} lens
 * @property {string} lens_statement
 * @property {FindingAnswer[]} findings
 * @property {CompleteEdition} complete_edition
 * @property {RestsOn[]} rests_on_another_group
 * @property {string} rests_on_another_group_statement
 * @property {string} statement
 */
/**
 * R23: one finding re-weighed: its pair and bar under the lens, as published, and the applications that changed it.
 * @typedef {{finding: string, pair: Pair | null, bar_met: BarMet, as_published: {pair: Pair | null, bar_met: BarMet},
 *   lens_changes: LensChange[]}} ReweighedFinding
 */
/** R23: `reweigh`'s answer. @typedef {{lens: LensAnswer, lens_statement: string, findings: ReweighedFinding[]}} Reweighed */

/* ============================================================ the words (R1, R11, R18; the UX stream's, until it gives them) */

/** R1: the sentence every answer carries (R27: the design's words, read by key). */
export const RECREATION_STATEMENT = word("case-checker.recreation_statement");
/** R18: the sentence beside the findings another group published that a finding rests on. */
export const REST_ON_ANOTHER_GROUP_STATEMENT = word("case-checker.rest_on_another_group_statement");
/** R3: the sentence an answer carries when no published keys were given. */
export const KEYS_NOT_CHECKED_STATEMENT = word("case-checker.keys_not_checked_statement");
/** R7: the sentence when the stated catalogue version is not this checker's.
 *  @type {(stated: unknown, own: unknown) => string} */
export const CHECKS_VERSION_STATEMENT = (stated, own) => word("case-checker.text.publication_checks_ran",
  { own, stated: stated === null || stated === undefined ? localize("case-checker.check.none", "none") : String(stated) });

/** R20 (K1448): the sentence beside a calculation this checker does not recompute (a workbook, or a value from a third
 *  party's engine). */
export const NOT_RECOMPUTED_STATEMENT = word("case-checker.not_recomputed_statement");
/** R20: the three answers for a calculation. */
export const CALCULATION_RESULTS = Object.freeze(["agrees", "differs", "not_recomputed"]);

/** R1: the three results. */
export const RESULTS = Object.freeze(["recreated", "recreated_in_part", "did_not_recreate"]);
/** R13: each result in words, as the standalone program prints it (the design's words, read by key).
 *  @type {Readonly<{recreated: string, recreated_in_part: string, did_not_recreate: string}>} */
export const RESULT_WORDS = Object.freeze({ recreated: word("screen.imported.result.yes"),
  recreated_in_part: word("screen.imported.result.part"), did_not_recreate: word("screen.imported.result.no") });
/** R1: the checker's versions, stated in every answer. */
export const CHECKER_VERSIONS = Object.freeze({ grading_versions: [...GRADING_METHOD_VERSIONS], checks_version: CATALOG_VERSION,
                                                calc_versions: [CALC_METHOD] });
const versionsOut = () => ({ ...CHECKER_VERSIONS, grading_versions: [...CHECKER_VERSIONS.grading_versions],
                             calc_versions: [...CHECKER_VERSIONS.calc_versions] });

/* R3: the account statement a capturing member signs is `signatures.captureAccountStatement` (its R41), the one
   spelling `capture` signs and checks too (N530); it is pure, so the standalone program carries it. Stated in this
   module's readable specification (R14). `accountStatement` is that very function, kept under its earlier name. */
export const accountStatement = captureAccountStatement;
const te = new TextEncoder();
const td = new TextDecoder("utf-8", { fatal: false });

/* ============================================================ small pure helpers */

const HEX64 = /^[0-9a-f]{64}$/;
/** @type {(v: unknown) => v is Row} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** @type {(v: unknown) => v is List} */
const isList = (v) => Array.isArray(v);
/* `Number.isInteger` and `Number.isSafeInteger` are true of a number alone, so where `typeof … === "number"` is asked
   first below, it changes no answer: it lets the reader see the number. */
/** The objects of a list, in order; none when it is not a list (what `Array.isArray(v) ? v.filter(isObj) : []` answers).
 *  @type {(v: unknown) => Row[]} */
const rowsOf = (v) => (isList(v) ? v.filter(isObj) : []);
/** @type {(v: unknown) => string | null} */
const str = (v) => (typeof v === "string" ? v : null);
/** @type {(bytes: Uint8Array) => string} */
const shaOf = (bytes) => createSha256().update(bytes).hex();
/** @type {(bytes: Uint8Array | null | undefined) => string | null} */
const textOf = (bytes) => (bytes ? td.decode(bytes) : null);
/** A carried JSON file decoded: its value, null when there are no bytes, undefined when they are not JSON.
 *  @type {(bytes: Uint8Array | null | undefined) => unknown} */
const jsonOf = (bytes) => { try { return bytes ? JSON.parse(td.decode(bytes)) : null; } catch { return undefined; } };
/** A caught value's words: its message when it carries one, else itself (read only for its message, its own catch:
 *  ARCH's unknown-values decision, case 2).
 *  @type {(e: unknown) => string} */
const caughtWords = (e) => { const c = /** @type {{message?: unknown} | null | undefined} */ (e); return String(c && c.message ? c.message : c); };
/** `i` is below `bytes.length`, so the first `?? 0` is never taken (the other two stand for the bytes past the end).
 *  @type {(bytes: Uint8Array) => string} */
const b64 = (bytes) => {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = ((bytes[i] ?? 0) << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    /* each index is below 64, the alphabet's length, where `charAt` answers what indexing does */
    out += A.charAt((n >> 18) & 63) + A.charAt((n >> 12) & 63) + (i + 1 < bytes.length ? A.charAt((n >> 6) & 63) : "=") + (i + 2 < bytes.length ? A.charAt(n & 63) : "=");
  }
  return out;
};

/** An entry of `missing[]` or `differs[]` (R11): which check, what it is about, and a sentence a reader can act on.
 *  @type {(check: string, about: string, detail: string, more?: Row) => Entry} */
const entry = (check, about, detail, more = {}) => ({ check, about, ...more, detail });

const NOTHING = () => localize("case-checker.check.nothing", "nothing");
/** R9, R11: what a reader does to supply a material: "fetch the document whose SHA-256 is …, from … (archived at …)". */
/** @type {(mat: Row, kind: unknown) => string} */
const fetchMaterial = (mat, kind) => localize("case-checker.check.fetch_material", "fetch the {kind} whose SHA-256 is {sha}",
  { kind: kind === "observation" ? localize("case-checker.check.kind_observation", "observation") : localize("case-checker.check.kind_document", "document"),
    sha: String(mat.sha) })
  + (mat.origin ? `, ${localize("case-checker.check.from_origin", "from {origin}", { origin: mat.origin })}` : "")
  + (mat.archived_copy ? ` (${localize("case-checker.check.archived_at", "archived at {copy}", { copy: mat.archived_copy })})` : "");

/* ============================================================ the case file read (R1, R2, R9) */

/** The SSH fingerprint of a wire key (`SHA256:` and the unpadded base64 of its digest), as `ssh-keygen -l` prints it.
 *  @param {unknown} keyB64 the key's wire base64; anything else is null
 *  @returns {string | null} */
export function keyFingerprint(keyB64) {
  /* `asBytes` answers a `Uint8Array` as it is, so `?? new Uint8Array()` is never taken */
  try { return "SHA256:" + b64(asBytes(hexBytes(shaOf(b64ToBytes(keyB64)))) ?? new Uint8Array()).replace(/=+$/, ""); } catch { return null; }
}
/** @param {string} hex @returns {Uint8Array} */
function hexBytes(hex) { const o = new Uint8Array(hex.length / 2); for (let i = 0; i < o.length; i++) o[i] = parseInt(hex.slice(2 * i, 2 * i + 2), 16); return o; }

/** @type {(path: unknown) => Row | null} */
const entryOf = (path) => { const e = caseFileEntryOf(path); return isObj(e) ? e : null; };
/** A departure `case-grammar` names, in words. Each is an object, whose canonical JSON is always a text, so `?? ""` is
 *  never taken.
 *  @type {(d: unknown) => string} */
const departureWords = (d) => (typeof d === "string" ? d : isObj(d) && (d.detail || d.message)
  ? `${d.at ? `${d.at}: ` : ""}${String(d.detail || d.message)}` : canonicalJson(d) ?? "");

/** R19: the one reader of a case file. `parts` are the parts' bytes (`public-read` R6's stored ZIPs). Answers
 *  `{manifest, files: [{path, kind, sha256, bytes, content, state, part, finding, ref}], departures}`: `manifest` the
 *  parsed manifest (the same in every part), or null; each file the manifest lists, `content` its bytes when it is
 *  carried and matches its row, else null, and `state` one of `intact`, `missing` or `differs` (`finding` and `ref` read
 *  from its path by `case-grammar`'s `caseFileEntryOf`); `departures` every way the parts depart from `case-grammar`
 *  R13, each a sentence. Pure; never throws.
 *  @param {unknown} parts the parts' bytes; anything but a list is none
 *  @returns {CaseFileRead} */
export function readCaseFile(parts) {
  try { return readParts(parts); }
  catch (e) { return { manifest: null, files: [], departures: [word("case-checker.departures", { e: caughtWords(e).slice(0, 200) })], parts: [] }; }
}

/** @param {unknown} parts @returns {CaseFileRead} */
function readParts(parts) {
  /** @type {string[]} */
  const departures = [];
  const list = isList(parts) ? parts : [];
  if (!list.length) departures.push(word("case-checker.push.part_case_file"));
  /** @type {Array<{given: number, entries: Map<string, Uint8Array>}>} */
  const zips = [];
  list.forEach((p, i) => {
    const z = readStoredZip(p);
    /** @type {(problem: string) => string} */
    const given = (problem) => localize("case-checker.check.part_given_problem", "part {given} given: {problem}", { given: i + 1, problem });
    if (!z.ok) { departures.push(given(z.problem)); return; }
    for (const pr of z.problems) departures.push(given(pr));
    zips.push({ given: i + 1, entries: z.entries });
  });
  const mpath = CASE_FILE_MANIFEST_PATH;
  /** @type {string | null} */
  let manifestText = null;
  for (const z of zips) {
    const mb = z.entries.get(mpath);
    if (!mb) { departures.push(word("case-checker.push.part_given_carries", { given: z.given, mpath })); continue; }
    const t = textOf(mb);
    if (manifestText === null) manifestText = t;
    else if (t !== manifestText) departures.push(word("case-checker.push.part_given_carries_manifest", { given: z.given }));
  }
  /** @type {unknown} the manifest's JSON, this module's own format to read (R19) */
  let manifest = null;
  if (manifestText !== null) {
    try { manifest = JSON.parse(manifestText); } catch { departures.push(word("case-checker.push.manifest_json")); }
    if (manifest !== null && !isObj(manifest)) { departures.push(word("case-checker.push.manifest_json_object")); manifest = null; }
  }
  const manifestAt = departures.length;     /* the manifest's own departures are named here, once the files are read */
  /* a manifest that is not null is an object here: any other was set to null above */
  /** @type {Row} */
  const m = isObj(manifest) ? manifest : {};
  const listedParts = isList(m.parts) ? m.parts.filter(isObj) : [];
  const files = (isList(m.files) ? m.files.filter(isObj) : []).map((f) => {
    /** @type {Row} */
    const e = entryOf(f.path) || {};
    /** @type {CaseFileRow} */
    const row = { path: str(f.path) || "", kind: str(f.kind) || "", sha256: str(f.sha256) || "",
             bytes: (typeof f.bytes === "number" && Number.isSafeInteger(f.bytes)) ? f.bytes : null, content: null, state: "missing",
             part: (typeof f.part === "number" && Number.isSafeInteger(f.part)) ? f.part : null, finding: str(e.finding), ref: str(e.ref), capture: str(e.capture),
             calc: str(e.calc), input: str(e.input), detail: null };
    return row;
  });
  /* Which given ZIP is which listed part: the one carrying every file the manifest puts in it. */
  /** @type {Map<unknown, {given: number, entries: Map<string, Uint8Array>}>} */
  const partOf = new Map([]);
  for (const lp of listedParts) {
    const rows = files.filter((f) => f.part === lp.index);
    const z = zips.find((zz) => rows.length > 0 && rows.every((f) => zz.entries.has(f.path)) && ![...partOf.values()].includes(zz))
      || zips.find((zz) => rows.some((f) => zz.entries.has(f.path)) && ![...partOf.values()].includes(zz));
    if (z) partOf.set(lp.index, z);
  }
  /** @type {PartState[]} */
  const partStates = listedParts.map((lp) => {
    const z = partOf.get(lp.index);
    const rows = files.filter((f) => f.part === lp.index);
    if (!z) return { index: lp.index, sha256: str(lp.sha256), state: "missing" };
    if (!rows.every((f) => z.entries.has(f.path))) return { index: lp.index, sha256: str(lp.sha256), state: "incomplete" };
    /* every row's path is carried (asked just above), so `?? new Uint8Array()` is never taken */
    const carried = rows.map((f) => { const b = z.entries.get(f.path) ?? new Uint8Array(); return { path: f.path, sha256: shaOf(b), bytes: b.length, part: lp.index }; });
    const d = casePartDigest(carried, lp.index);
    const ok = d.sha256 === lp.sha256 && d.bytes === lp.bytes;
    return { index: lp.index, sha256: str(lp.sha256), state: ok ? "intact" : "differs" };
  });
  for (const f of files) {
    const z = f.part !== null ? partOf.get(f.part) : null;
    const b = z ? z.entries.get(f.path) : null;
    if (!b) continue;
    const sha = shaOf(b);
    if (sha !== f.sha256 || b.length !== f.bytes) {
      f.state = "differs";
      f.detail = localize("case-checker.check.file_differs_manifest", "{path} does not match the manifest: it has SHA-256 {sha} and {bytes} bytes, where the manifest lists {listed_sha} and {listed_bytes} bytes",
        { path: f.path, sha, bytes: b.length, listed_sha: f.sha256, listed_bytes: String(f.bytes) });
    } else { f.state = "intact"; f.content = b; }
  }
  /* A part whose files differ is answered by those files' own entries, for the findings that need them; only a part
     whose every file matches its row and still does not recompute its listed fingerprint departs as a whole. */
  for (const ps of partStates) if (ps.state === "differs" && files.filter((f) => f.part === ps.index).every((f) => f.state === "intact"))
    departures.push(word("case-checker.push.part_files_recompute", { index: String(ps.index), sha256: String(ps.sha256) }));
  const listedNames = new Set(files.map((f) => f.path));
  for (const z of zips) for (const name of z.entries.keys())
    if (name !== mpath && !listedNames.has(name)) departures.push(word("case-checker.push.part_given_carries_manifest_list", { given: z.given, name }));
  /* `case-grammar` R13: the manifest's departures, those relative to the case document's `materials:` rows (an
     `obscured` copy and its row) among them when the case document is carried as the manifest lists it. */
  if (manifest) {
    const named = caseFileManifestCheck(manifest, { materials: carriedMaterials(files) });
    departures.splice(manifestAt, 0, ...(isList(named) ? named : []).map(departureWords));
  }
  /* `m` is the manifest when it is an object, and it is null otherwise (set so above) */
  return { manifest: isObj(manifest) ? m : null, files, departures, parts: partStates };
}

/** G50: whether a file's path states no capture, or the capture whose SHA-256 is `sha` (both compared in lower case).
 *  @type {(f: CaseFileRow, sha: unknown) => boolean} */
const ownsCapture = (f, sha) => f.capture === null || f.capture === lowerSha(sha);
/** @type {(v: unknown) => string | null} */
const lowerSha = (v) => (typeof v === "string" ? v.toLowerCase() : null);

/** The case document's `materials:` rows (`case-grammar` R12), read from the carried case document when it is the bytes
 *  the manifest lists; null otherwise, so only what the manifest alone shows is checked. A file found here carries its
 *  bytes, so `textOf` answers a text and `?? ""` is never taken.
 *  @param {CaseFileRow[]} files @returns {Row[] | null} */
function carriedMaterials(files) {
  const doc = files.find((f) => f.kind === "case_document" && f.content);
  if (!doc) return null;
  const p = parseFrontmatter(textOf(doc.content) ?? "");
  const read = isObj(p.data) ? materialsOf(p.data) : null;
  return isObj(read) && isList(read.materials) ? read.materials.filter(isObj) : null;
}

/** A material row's `obscured` copy, which names its copy's SHA-256 as a text.
 *  @typedef {{copy: string, [field: string]: unknown}} Obscured */
/** @type {(v: unknown) => v is Obscured} */
const isObscured = (v) => isObj(v) && typeof v.copy === "string";
/** R8 (`case-grammar` R12's `obscured`): the copy a material row travels as, `{copy, label}`, or null.
 *  @type {(mat: unknown) => Obscured | null} */
const obscuredOf = (mat) => (isObj(mat) && isObscured(mat.obscured) ? mat.obscured : null);

/* ============================================================ the chain a finding rests on */

/* One finding's grading facts, as `strength` R35 answers them and R32 reads them: `{legs, levels?}`. */
/* Two lists of rows say the same: each row's `fields` (but `finding` and `ord`, which the file's place states), a field
   absent read as null and a list or map field as its value, compared as canonical JSON. */
/** @type {(list: List, fields: readonly string[]) => string | undefined} */
const rowsKey = (list, fields) => canonicalJson(list.map((r) => {
  const x = factRow(isObj(r) ? r : {});
  return Object.fromEntries(fields.filter((f) => f !== "finding" && f !== "ord").map((f) => [f, x[f] === undefined ? null : x[f]]));
}));
/** @type {(a: List, b: List, fields: readonly string[]) => boolean} */
const sameRows = (a, b, fields) => rowsKey(a, fields) === rowsKey(b, fields);
/** A leg's list and map fields, carried in the document's flat rows as canonical JSON in one value (`case-grammar` R17),
 *  read back as values; a field already a value is kept.
 *  @type {(leg: Row) => Row} */
const factRow = (leg) => {
  const out = { ...leg };
  for (const k of ["answer", "origins", "captures", "another_groups", "extent", "chain"]) {
    const v = out[k];
    if (typeof v === "string" && /^[[{]/.test(v)) { try { out[k] = JSON.parse(v); } catch { /* kept as given */ } }
  }
  return out;
};
/** A leg read by `factRow` when it is an object; any other value as it is.
 *  @type {(leg: unknown) => unknown} */
const factFields = (leg) => (isObj(leg) ? factRow(leg) : leg);

/* ============================================================ the passages (R4) */

/** R4: the text at an extent of a document's carried extracted text. The extracted text is `case-grammar`'s one
 *  spelling (its R17, `extractedTextOf`): the canonical JSON of the reading's units, each `{extent, ref, text}`. The text
 *  at an extent is every unit's text whose extent overlaps it by `content.extentRelation` (the same place, one inside
 *  the other), in the units' order; null when no unit does or the text is not that spelling.
 *  @param {string | null} extracted the extracted text; null is none (`JSON.parse` of null and of "" both answer no
 *    list, so `?? ""` changes no answer)
 *  @param {unknown} extent
 *  @returns {string | null} */
export function textAtExtent(extracted, extent) {
  /** @type {unknown} */
  let units;
  try { units = JSON.parse(extracted ?? ""); } catch { return null; }
  if (!isList(units)) return null;
  const e = isObj(extent) ? extent : { kind: "document" };
  /** @type {(u: unknown) => u is {text: string, extent: Row, [field: string]: unknown}} */
  const isHit = (u) => isObj(u) && typeof u.text === "string" && isObj(u.extent)
    && ["same", "narrower", "wider"].includes(extentRelation(u.extent, e));
  const hit = units.filter(isHit);
  return hit.length ? hit.map((u) => u.text).join("\n") : null;
}
/* A passage row's chain, handed to `content.contentIdFor` as it is. `contentIdFor` takes any value (it hashes its canonical
   JSON), but `content` states its chain as `text-chain`'s kind, which this module does not use: the kind is left unstated
   here until `content` states what `contentIdFor` takes (ARCH: "A conversion leaves unstated what a provider cannot yet
   take"). */
const chainOfRow = (r) => r.chain ?? null;
/** @type {(s: unknown) => string} */
const squash = (s) => String(s).replace(/\s+/g, " ").trim();

/* ============================================================ the answer */

/** R1: check a case file. Never throws; answers the whole answer, a malformed input included.
 *  @param {unknown} args a `CaseCheckArgs`; anything else is read as none given
 *  @returns {Promise<CaseCheck>} */
export async function checkCaseFile(args) {
  try { return await check(isObj(args) ? args : {}); }
  catch (e) {
    return malformed([localize("case-checker.check.input_unreadable", "the check could not read this input: {error}", { error: caughtWords(e).slice(0, 200) })], null);
  }
}

/** R1: malformed input names each departure, and every finding it can name does not recreate.
 *  @param {string[]} departures @param {unknown} manifest @returns {CaseCheck} */
function malformed(departures, manifest) {
  const m = isObj(manifest) ? manifest : {};
  /** @type {(f: unknown) => f is {finding: string, [field: string]: unknown}} */
  const isMember = (f) => isObj(f) && f.kind === "finding" && typeof f.finding === "string";
  const members = isList(m.files) ? [...new Set(m.files.filter(isMember).map((f) => f.finding))] : [];
  return {
    format: str(m.format), case: str(m.case), edition: (typeof m.edition === "number" && Number.isInteger(m.edition)) ? m.edition : null, group: str(m.group),
    checker: versionsOut(),
    integrity: { intact: false, departures, parts: [], files: [], documents: { used: [], unmatched: [], wanted: [] } },
    signatures: { case: null, findings: [], attestations: [], keys_checked: false, keys_statement: KEYS_NOT_CHECKED_STATEMENT },
    publication_checks: { ran: false, findings: [], unasked: [], stated_version: null, checker_version: CATALOG_VERSION, statement: null },
    calculations: [], standards_use: null, obscured: [], account: null,
    lens: { name: "as_published", statements: null, departure: null, not_applied: [] }, lens_statement: LENS_LIMIT_STATEMENT,
    findings: members.map((f) => ({ finding: f, role: null, result: "did_not_recreate", missing: [],
      differs: departures.map((d) => entry("integrity", "case file", d)), pair: null, bar_met: null })),
    complete_edition: { equal: null, detail: localize("case-checker.check.edition_not_compared", "the case file could not be read, so its complete edition was not compared") },
    rests_on_another_group: [], rests_on_another_group_statement: REST_ON_ANOTHER_GROUP_STATEMENT,
    statement: RECREATION_STATEMENT,
  };
}

/** @param {Row} args @returns {Promise<CaseCheck>} */
async function check({ parts, documents = [], keys = null, lens: lensArg = undefined }) {
  const lens = lensOfArg(lensArg);
  /** @type {{[finding: string]: Entry[]}} */
  const parentDiffers = {};    // finding → entries from the findings it rests on (R5)
  const read = readCaseFile(parts);
  if (!read.manifest) return malformed(read.departures, read.manifest);
  const m = read.manifest;
  const files = read.files;
  /** @type {{missing: Entry[], differs: Entry[]}} */
  const caseLevel = { missing: [], differs: [] };
  for (const d of read.departures) caseLevel.differs.push(entry("integrity", "case file", d));
  /* a file that differs always says why (`readParts` sets both at once), so `?? ""` is never taken */
  for (const f of files) if (f.state === "differs") f.entry = entry("integrity", f.path, f.detail ?? "", { sha256: f.sha256 });

  /* R9: bytes supplied later fill a gap when their SHA-256 is a missing file's recorded fingerprint, or a calculation
     input's stated SHA-256 that the case file lacks (R20 settles that below, so which documents were used is answered
     after the calculations). */
  /** @type {SuppliedDocument[]} */
  const supplied = [];
  for (const d of isList(documents) ? documents : []) {
    const b = asBytes(d);
    if (!b) { supplied.push({ sha: null, bytes: null, used: false }); continue; }
    const doc = { sha: shaOf(b), bytes: b, used: false };
    supplied.push(doc);
    for (const g of files.filter((f) => f.state === "missing" && f.sha256 === doc.sha)) { g.state = "supplied"; g.content = b; doc.used = true; }
  }
  /** @type {(kind: string, key: "finding" | null, value?: unknown) => CaseFileRow | null} */
  const fileOf = (kind, key, value) => files.find((f) => f.kind === kind && (key === null || f[key] === value)) || null;
  /* G50 (R2, R8, R19): the file of a material row. Under `bio-case-file/4` a `ref` on several rows has one file of each kind
     for each row, at a path that states the row's capture, so a file that states one belongs to the row whose `sha` it
     names (compared in lower case); a file that states none (every path of `/1`-`/3`, and a one-row `ref` of `/4`) is read
     by its `ref`, as it always was. */
  /** @type {(kind: string, mat: Row) => CaseFileRow | null} */
  const fileOfMaterial = (kind, mat) => files.find((f) => f.kind === kind && f.ref === mat.ref && ownsCapture(f, mat.sha)) || null;
  /** @type {(kind: string) => CaseFileRow[]} */
  const filesOf = (kind) => files.filter((f) => f.kind === kind);

  /* The case document and its front matter. */
  const docFile = fileOf("case_document", null);
  const docText = docFile && docFile.content ? textOf(docFile.content) : null;
  /** @type {FrontMap | null} */
  let fm = null;
  /** @type {string | null} */
  let body = null;
  /* the text is read only from the case document's file, so `docFile` is there whenever `docText` is: `?.path ?? ""`
     is never taken */
  if (docText !== null) {
    const p = parseFrontmatter(docText);
    fm = isObj(p.data) ? p.data : null;
    body = typeof p.body === "string" ? p.body : null;
    if (!fm) caseLevel.differs.push(entry("integrity", docFile?.path ?? "", localize("case-checker.check.no_front_matter", "the case document carries no front matter this checker can read")));
  }
  const docSha = docFile && docFile.content ? docFile.sha256 : null;
  if (!docFile) caseLevel.differs.push(entry("integrity", "case document", localize("case-checker.check.manifest_lists_no_case_document", "the manifest lists no case document")));
  else if (docFile.state === "missing") caseLevel.missing.push(entry("integrity", docFile.path, localize("case-checker.check.case_document_not_carried_fetch", "the case document is not carried; fetch the file whose SHA-256 is {sha}", { sha: docFile.sha256 }), { sha256: docFile.sha256 }));
  else if (docFile.entry) caseLevel.differs.push(docFile.entry);
  if (docSha && str(m.case_document_sha) && docSha !== m.case_document_sha)
    caseLevel.differs.push(entry("integrity", "case document", localize("case-checker.check.case_document_sha_differs", "the case document's SHA-256 is {sha}, where the manifest names {named}", { sha: docSha, named: m.case_document_sha })));
  if (fm && str(m.case) && fm.case_id !== m.case)
    caseLevel.differs.push(entry("integrity", "case document", localize("case-checker.check.case_document_names_case", "the case document names case {case}, where the manifest names {named}", { case: String(fm.case_id), named: m.case })));
  if (fm && (typeof m.edition === "number" && Number.isInteger(m.edition)) && fm.case_edition !== m.edition)
    caseLevel.differs.push(entry("integrity", "case document", localize("case-checker.check.case_document_names_edition", "the case document names edition {edition}, where the manifest names {named}", { edition: String(fm.case_edition), named: m.edition })));

  const method = fm ? methodOf(fm) : null;
  const materialsRead = fm ? materialsOf(fm) : null;
  /** @type {Row[]} */
  const materials = isObj(materialsRead) && isList(materialsRead.materials) ? materialsRead.materials.filter(isObj) : [];
  /** @type {Row[]} */
  const attestations = isObj(materialsRead) && isList(materialsRead.attestations) ? materialsRead.attestations.filter(isObj) : [];
  const grading = gradingContextOf(fm);
  const { acceptedRows } = grading;

  /* The roster and its roles, as the signed document states them. */
  const roster = fm && Array.isArray(fm.case_findings) ? fm.case_findings.map(String) : [];
  const roleRows = fm ? rowsOf(fm.case_roles) : [];
  const roleOf = new Map(roleRows.map((r) => [String(r.target ?? ""), r]));

  /* ---------------------------------------------------------- R3: signatures */
  const manifestKeys = (isList(m.keys) ? m.keys : []).filter(isObj).map((k) => ({ key: normalizeKey(k.key), fingerprint: str(k.fingerprint) }));
  for (const k of manifestKeys) if (k.key && k.fingerprint && keyFingerprint(k.key) !== k.fingerprint)
    caseLevel.differs.push(entry("signature", "signing keys", localize("case-checker.check.key_fingerprint_differs", "the case file lists a key whose fingerprint is {fingerprint}, beside the fingerprint {listed}", { fingerprint: String(keyFingerprint(k.key)), listed: k.fingerprint })));
  /* a key `normalizeKey` reads is a non-empty text, so dropping null is all `Boolean` drops */
  const allowed = manifestKeys.map((k) => k.key).filter((k) => k !== null && k !== "");
  const published = isList(keys) ? keys.map((k) => normalizeKey(isObj(k) ? k.key : k)).filter((k) => k !== null && k !== "") : null;
  /** @type {(keyB64: string | null | undefined) => KeyFacts} */
  const keyFacts = (keyB64) => ({ key_fingerprint: keyB64 ? keyFingerprint(keyB64) : null,
    listed_in_case_file: keyB64 ? allowed.includes(keyB64) : null,
    ...(published ? { among_published_keys: keyB64 ? published.includes(keyB64) : null } : {}) });
  /** @type {(armored: unknown) => string | null} */
  const embedded = (armored) => { try { return parseSshsig(armored).pubB64; } catch { return null; } };
  /** @type {(v: SshsigVerdict) => string} */
  const sigWords = (v) => (v.ok ? localize("case-checker.check.verifies", "verifies") : v.reason === "UNKNOWN_KEY" ? word("case-checker.text.made_key_case")
    : v.reason === "BAD_SIGNATURE" ? word("case-checker.text.verify_over_signs") : v.reason === "NAMESPACE" ? word("case-checker.text.made_purpose")
    : word("case-checker.text.read_signature"));
  /** @param {unknown} armored @param {Uint8Array} message
   *  @returns {Promise<{verified: boolean, reason: string | null, words: string} & KeyFacts>} */
  async function verifyOver(armored, message) {
    const v = await verifySshsig(armored, message, NS_RATIFY, allowed);
    /* a verdict is an object, and a key on it is read only where it is held: `"keyB64" in v` answers as reading it did */
    const key = ("keyB64" in v ? v.keyB64 : undefined) || embedded(armored);
    const pubOk = published && key ? published.includes(key) : true;
    return { verified: v.ok === true && pubOk, reason: v.ok ? (pubOk ? null : "NOT_PUBLISHED_KEY") : v.reason, ...keyFacts(key),
             words: v.ok && !pubOk ? localize("case-checker.check.not_published_key", "was made with a key that is not among the team's published keys") : sigWords(v) };
  }

  /** @type {{file: string | null, verified: boolean, reason: string | null, key_fingerprint?: string | null,
   *  listed_in_case_file?: boolean | null, among_published_keys?: boolean | null, words?: string}} */
  const sigCase = { file: null, verified: false, reason: null };
  const caseSig = fileOf("case_signature", null);
  if (!caseSig) caseLevel.differs.push(entry("signature", "case document", localize("case-checker.check.no_case_signature", "the case file carries no signature of the case document, so nobody can be shown to have signed it")));
  else if (!caseSig.content) {
    if (caseSig.state === "missing") caseLevel.missing.push(entry("signature", caseSig.path, localize("case-checker.check.case_signature_not_carried_fetch", "the case document's signature is not carried; fetch the file whose SHA-256 is {sha}", { sha: caseSig.sha256 }), { sha256: caseSig.sha256 }));
    /* a carried file without bytes that is not missing differs, and a file that differs has its entry, so this pushes
       that entry, as it always did */
    else caseLevel.differs.push(...(caseSig.entry ? [caseSig.entry] : []));
  } else if (fm && docSha) {
    /* `caseRatifyStatement` writes each into its text, as `String` does */
    const v = await verifyOver(textOf(caseSig.content), caseRatifyStatement(String(fm.case_id), String(fm.case_edition), docSha));
    /* what `Object.assign` set, member by member; `v` holds `among_published_keys` exactly when keys were published */
    sigCase.file = caseSig.path; sigCase.verified = v.verified; sigCase.reason = v.reason;
    sigCase.key_fingerprint = v.key_fingerprint; sigCase.listed_in_case_file = v.listed_in_case_file;
    if (v.among_published_keys !== undefined) sigCase.among_published_keys = v.among_published_keys;
    sigCase.words = v.words;
    if (!v.verified) caseLevel.differs.push(entry("signature", "case document",
      localize("case-checker.check.case_signature_says", "the case document's signature {words}", { words: v.words })));
  }

  /* ---------------------------------------------------------- the findings and their chains */
  /** @type {string[]} */
  const findingIds = [];
  /** @type {(id: string | null) => void} */
  const addFinding = (id) => { if (id && !findingIds.includes(id)) findingIds.push(id); };
  for (const id of roster) addFinding(id);
  /** @type {Map<string, {legs: List} | null | undefined>} */
  const facts = new Map([]);       // finding → grading facts, or undefined when unreadable
  /** @type {Map<string, string[]>} */
  const reachedBy = new Map([]);   // finding → [parent findings]
  /** @type {RestsOn[]} */
  const restsOn = [];
  /** @type {Map<string, Array<{from: string, answer: Row}>>} */
  const legAnswers = new Map([]);  // finding → [{from, answer}] (a leg's stated answer for a finding it rests on)
  /* The grading facts and passages the signed document states (`case-grammar` R17) are what recomputation reads; a
     finding's carried file (R13) must say the same, since only the document is signed. Without the blocks (a document
     that predates them), the files are read. */
  const signedFacts = fm ? gradingFactsOf(fm) : null;
  const signedPassages = fm ? passagesOf(fm) : null;
  /** @type {Set<string>} */
  const factsDiffer = new Set();
  /** @type {Set<string>} */
  const passagesDiffer = new Set();
  /** @type {(raw: unknown, key: string) => List | null} */
  const listOf = (raw, key) => { if (isList(raw)) return raw; if (!isObj(raw)) return null; const v = raw[key]; return isList(v) ? v : null; };
  for (let i = 0; i < findingIds.length; i++) {
    /* `i` is below the list's length, so `?? ""` is never taken */
    const id = findingIds[i] ?? "";
    const gf = fileOf("grading_facts", "finding", id);
    const raw = gf && gf.content ? jsonOf(gf.content) : null;
    const fileLegs = raw === undefined ? undefined : raw === null ? null : listOf(raw, "legs") ?? undefined;
    /** @type {{legs: List} | null | undefined} */
    let fx;
    if (signedFacts) {
      const docLegs = signedFacts[id] || [];
      fx = { legs: docLegs };
      if (isList(fileLegs) && !sameRows(fileLegs, docLegs, GRADING_FACT_FIELDS)) factsDiffer.add(id);
      if (fileLegs === undefined) factsDiffer.add(id);
    } else fx = fileLegs === undefined ? undefined : fileLegs === null ? null : { legs: fileLegs };
    facts.set(id, fx);
    for (const leg of fx ? fx.legs.filter(isObj) : []) {
      const target = str(leg.target);
      if (leg.kind === "inquiry" && target) {
        addFinding(target);
        reachedBy.set(target, [...(reachedBy.get(target) || []), id]);
        if (isObj(leg.answer)) legAnswers.set(target, [...(legAnswers.get(target) || []), { from: id, answer: leg.answer }]);
      }
    }
  }
  /* The materials a finding's chain reaches, through the findings it rests on (cycle-safe), and the imported legs. */
  /* G47: with several captures of one source (all of one `ref`), a leg that names captures reaches those, not the first
     material of the ref; a leg that names none of them reaches the first material of its ref, as before. */
  /** @type {(leg: Row) => Row[]} */
  const materialsOfLeg = (leg) => {
    const ofRef = materials.filter((x) => x.ref === leg.target);
    const named = ofRef.filter((x) => isList(leg.captures) && leg.captures.includes(x.sha));
    if (named.length) return named;
    if (ofRef.length) return ofRef.slice(0, 1);
    return materials.filter((x) => isList(leg.captures) && leg.captures.includes(x.sha)).slice(0, 1);
  };
  /**
   * The chain a finding rests on: the materials it reaches, the legs on other groups' findings, the legs whose target
   * the materials do not list, and the calculations.
   * @typedef {{mats: Row[], refs: Array<{from: string, leg: Row}>, unlisted: Array<{from: string, target: string, kind: string}>,
   *   calcs: string[]}} Chain
   */
  /** @param {string} id @param {Set<string>} [seen] @returns {Chain} */
  function chainOf(id, seen = new Set()) {
    if (seen.has(id)) return { mats: [], refs: [], unlisted: [], calcs: [] };
    seen.add(id);
    /** @type {Chain} */
    const out = { mats: [], refs: [], unlisted: [], calcs: [] };
    const fx = facts.get(id);
    for (const leg of fx ? fx.legs.filter(isObj) : []) {
      if (leg.kind === "imported") { out.refs.push({ from: id, leg }); continue; }   /* R18: not followed past */
      if (leg.kind === "inquiry") { const c = chainOf(String(leg.target ?? ""), seen); out.mats.push(...c.mats); out.refs.push(...c.refs); out.unlisted.push(...c.unlisted); out.calcs.push(...c.calcs); continue; }
      if (leg.kind === "calculation") { const t = String(leg.target ?? ""); if (!out.calcs.includes(t)) out.calcs.push(t); continue; }   /* R20 */
      if (leg.kind === "document" || leg.kind === "observation") {
        const mats = materialsOfLeg(leg);
        if (mats.length) { for (const mat of mats) if (!out.mats.includes(mat)) out.mats.push(mat); }
        else out.unlisted.push({ from: id, target: String(leg.target ?? ""), kind: leg.kind });
      }
    }
    return out;
  }

  /* ---------------------------------------------------------- R3: the attestations, by kind */
  const accountRows = fm ? rowsOf(fm.capture_accounts) : [];
  /** @type {AttestationAnswer[]} */
  const attestationAnswers = [];
  /* R3 (G47): a row that states a capture's `sha` is joined to that capture's material and keyed by (ref, sha), so with
     several captures of one source a failure of one is reported against it alone; a row without `sha` (an earlier
     document) is joined and keyed by `ref` as before, and reaches every material of that ref. */
  /** @type {(ref: unknown, sha: unknown) => unknown} */
  const attestKey = (ref, sha) => (sha ? `${ref}\u0000${sha}` : ref);
  /** @type {Map<unknown, Entry[]>} */
  const attestationFails = new Map([]);   // attestKey → [entry]
  /** @type {Map<unknown, Entry[]>} */
  const attestationGaps = new Map([]);
  /** @type {(map: Map<unknown, Entry[]>, mat: Row) => Entry[]} */
  const attestationsOf = (map, mat) => [...(map.get(mat.ref) || []), ...(mat.sha ? map.get(attestKey(mat.ref, mat.sha)) || [] : [])];
  for (const row of attestations) {
    const ref = str(row.ref) || "";
    const rowSha = str(row.sha);
    const key = attestKey(ref, rowSha);
    const mat = (rowSha ? materials.find((x) => x.ref === ref && x.sha === rowSha) : materials.find((x) => x.ref === ref)) || null;
    /** @type {AttestationAnswer} */
    const a = { ref, ...(rowSha ? { sha: rowSha } : {}), by_kind: str(row.by_kind), by: row.level === "group" || row.level === "project" ? null : str(row.by), state: "checked", detail: null };
    /** @type {(detail: string) => void} */
    const fail = (detail) => { a.state = "fails"; a.detail = detail; attestationFails.set(key, [...(attestationFails.get(key) || []), entry("signature", ref, detail, rowSha ? { sha256: rowSha } : {})]); };
    /** @type {(detail: string) => void} */
    const gap = (detail) => { a.state = "not_carried"; a.detail = detail; attestationGaps.set(key, [...(attestationGaps.get(key) || []), entry("signature", ref, detail, rowSha ? { sha256: rowSha } : {})]); };
    if (!mat) fail(localize("case-checker.check.attestation_names_material", "an attestation names material {ref}, which the case document's materials do not list", { ref }));
    else if (row.by_kind === "member") {
      if (row.signature == null || row.signature === "") { a.state = "unsigned"; a.detail = word("case-checker.detail.member_attestation_carries"); }
      else {
        const acct = accountRows.find((x) => String(x.capture ?? "") === mat.sha && String(x.by ?? "") === String(row.by ?? ""));
        /** @type {string | null} */
        let text = null;
        let armored = String(row.signature);
        try { if (acct && typeof acct.text_b64 === "string") text = td.decode(b64ToBytes(acct.text_b64)); } catch { text = null; }
        try { if (!/BEGIN SSH SIGNATURE/.test(armored)) armored = td.decode(b64ToBytes(armored)); } catch { /* left as given */ }
        if (text === null) gap(word("case-checker.gap.signed_account_attesting", { ref }));
        else {
          const v = await verifyOver(armored, captureAccountStatement(mat.sha, text));
          /* the members `Object.assign` set, in its order; `v` holds `among_published_keys` exactly when keys were published */
          a.key_fingerprint = v.key_fingerprint;
          a.listed_in_case_file = v.listed_in_case_file;
          if (published) a.among_published_keys = v.among_published_keys ?? null;
          if (!v.verified) fail(localize("case-checker.check.member_account_says", "the member's signed account attesting {ref} {words}", { ref, words: v.words }));
        }
      }
    } else if (row.by_kind === "group") {
      if (row.signature !== "case") fail(localize("case-checker.check.group_attestation_other_signature", "a team attestation of {ref} names a signature other than the case document's own", { ref }));
      else if (caseSig && !caseSig.content && caseSig.state === "missing") gap(word("case-checker.gap.group_attestation_case", { ref }));
      else if (!sigCase.verified) fail(localize("case-checker.check.group_attestation_fails", "the team's attestation of {ref} is the case document's signature, which {why}",
        { ref, why: caseSig ? localize("case-checker.check.does_not_verify", "does not verify") : localize("case-checker.check.case_file_does_not_carry", "the case file does not carry") }));
    } else if (row.by_kind === "project" || row.by_kind === "co_attestation") {
      const carried = mat.included !== true || files.some((f) => f.ref === ref && (!rowSha || ownsCapture(f, rowSha)));
      if (!carried) fail(row.by_kind === "project"
        ? localize("case-checker.check.project_attestation_unlisted", "a project attestation names {ref}, which the case file's manifest does not list", { ref })
        : localize("case-checker.check.co_attestation_unlisted", "a co-attestation names {ref}, which the case file's manifest does not list", { ref }));
    } else fail(localize("case-checker.check.attestation_unknown_kind", "an attestation of {ref} names a kind this checker does not know ({kind})", { ref, kind: String(row.by_kind) }));
    attestationAnswers.push(a);
  }

  /* ---------------------------------------------------------- R7: the publication checks */
  /** @type {{[member: string]: {basis: unknown, references: unknown}}} */
  const memberBasis = {};
  let basisAll = true;
  for (const id of roster) {
    const ff = fileOf("finding", "finding", id);
    const t = ff && ff.content ? textOf(ff.content) : null;
    const p = t !== null ? parseFrontmatter(t) : null;
    /* R28: each member's `{basis, references}` from its own bytes, so a leg its references sever is not counted (`strength` R2) */
    if (p && isObj(p.data) && isList(p.data.basis)) memberBasis[id] = { basis: p.data.basis, references: isList(p.data.references) ? p.data.references : [] };
    else basisAll = false;
  }
  const statedChecks = method && typeof method.checks === "string" ? method.checks : null;
  const pubFindings = fm ? checkCaseDocument(fm, { caseId: fm.case_id, edition: fm.case_edition, body, memberBasis }) : [];
  const unasked = [localize("case-checker.check.unasked_previous_edition", "C-21.1: the comparison with the case's previous edition, which this case file does not carry")];
  if (!basisAll) unasked.push(localize("case-checker.check.unasked_basis", "C-2.8's testimony-row and per-ground arms for each member whose basis the case file does not carry"));
  const publication_checks = { ran: !!fm, findings: pubFindings, unasked, stated_version: statedChecks, checker_version: CATALOG_VERSION,
    statement: statedChecks === CATALOG_VERSION ? null : CHECKS_VERSION_STATEMENT(statedChecks, CATALOG_VERSION) };
  for (const x of pubFindings) if (x && x.severity === "error")
    caseLevel.differs.push(entry("publication", "case document", localize("case-checker.check.publication_check_fails", "the case does not pass publication check {check}: {message}", { check: String(x.check), message: String(x.message) })));

  /* ---------------------------------------------------------- R10: the complete edition */
  const ceFile = fileOf("complete_edition", null);
  /** @type {CompleteEdition} */
  const complete_edition = { equal: null, sha256: ceFile ? ceFile.sha256 : null, rendered_sha256: null, detail: null };
  if (!ceFile) { complete_edition.equal = false; complete_edition.detail = word("case-checker.detail.case_file_carries"); caseLevel.differs.push(entry("complete_edition", "complete edition", complete_edition.detail)); }
  else if (!ceFile.content) {
    complete_edition.detail = ceFile.state === "missing" ? localize("case-checker.check.complete_edition_not_carried_fetch", "the complete edition is not carried; fetch the file whose SHA-256 is {sha}", { sha: ceFile.sha256 }) : ceFile.detail;
    /* a file that differs always says why, so the detail is a text and `?? ""` is never taken */
    (ceFile.state === "missing" ? caseLevel.missing : caseLevel.differs).push(entry("complete_edition", ceFile.path, complete_edition.detail ?? "", { sha256: ceFile.sha256 }));
  } else if (files.some((f) => f.kind !== "complete_edition" && f.kind !== "criteria" && f.state !== "intact" && f.state !== "supplied")) {
    /* Rendered from files that are missing or differ, it could not be the carried edition; what they lack is already
       entered for each finding that needs them, so the edition is not compared rather than counted against every one.
       The criteria file is not rendered from (`case-grammar` R14), so it does not hold the comparison back (R22). */
    complete_edition.detail = word("case-checker.detail.complete_edition_compared");
  } else {
    const caseFile = { format: m.format, group: m.group, case: m.case, edition: m.edition, case_document_sha: m.case_document_sha,
      keys: m.keys,
      files: files.filter((f) => f.content && f.kind !== "complete_edition")
        .map((f) => ({ path: f.path, kind: f.kind, sha256: f.sha256, bytes: f.bytes, content: f.content })) };
    /** @type {unknown} `case-grammar` states that it renders a text; any other value is read as an object's bytes, as before */
    const rendered = completeEditionOf(caseFile);
    const held = typeof rendered === "object" && rendered !== null && "bytes" in rendered ? rendered.bytes : undefined;
    const rb = typeof rendered === "string" ? te.encode(rendered) : asBytes(held !== undefined ? held : rendered);
    if (!rb) { complete_edition.detail = word("case-checker.detail.checker_render_complete"); caseLevel.differs.push(entry("complete_edition", ceFile.path, complete_edition.detail)); }
    else {
      complete_edition.rendered_sha256 = shaOf(rb);
      complete_edition.equal = complete_edition.rendered_sha256 === shaOf(ceFile.content);
      complete_edition.detail = complete_edition.equal ? word("case-checker.text.carried_complete_edition")
        : localize("case-checker.check.complete_edition_differs", "the carried complete edition (SHA-256 {sha}) is not the edition the rest of the case file renders (SHA-256 {rendered})",
                   { sha: complete_edition.sha256, rendered: complete_edition.rendered_sha256 });
      if (!complete_edition.equal) caseLevel.differs.push(entry("complete_edition", ceFile.path, complete_edition.detail));
    }
  }

  /* ---------------------------------------------------------- R20: the calculations */
  const calculations = fm ? recomputeCalculations(fm, files, supplied) : [];
  /** @type {string[]} */
  const used = [];
  /** @type {Array<{sha256: string | null, bytes: number | null, detail: string}>} */
  const unmatched = [];
  for (const doc of supplied) {
    if (doc.sha === null) unmatched.push({ sha256: null, bytes: null, detail: localize("case-checker.check.supplied_not_bytes", "a supplied document is not bytes, so it was not used") });
    else if (!doc.used) unmatched.push({ sha256: doc.sha, bytes: doc.bytes.length, detail: localize("case-checker.check.supplied_matches_nothing", "a supplied document (SHA-256 {sha}) matches no fingerprint this case file records as missing, and no calculation input it lacks, so it was not used", { sha: doc.sha }) });
    else if (!used.includes(doc.sha)) used.push(doc.sha);
  }
  /* R9 (K2143): every file the manifest lists that the case file lacks (absent, or carried with other bytes) and no
     document supplied filled, in the manifest's order, so a reader knows each file to fetch; the criteria file (R22)
     among them, though no finding's result rests on it. */
  const wanted = files.filter((f) => (f.state === "missing" || f.state === "differs") && !used.includes(f.sha256))
    .map((f) => ({ path: f.path, kind: f.kind, sha256: f.sha256,
                   detail: f.state === "differs"
                     ? localize("case-checker.check.carried_other_bytes_fetch", "{path} is carried with other bytes; fetch the file whose SHA-256 is {sha}", { path: f.path, sha: f.sha256 })
                     : localize("case-checker.check.not_carried_fetch", "{what} is not carried; fetch the file whose SHA-256 is {sha}", { what: f.path, sha: f.sha256 }) }));
  /* R2, R20: the calculations' PROV-O rendering, when carried, is what `case-grammar` R19 renders from the signed rows. */
  const provFile = files.find((f) => f.path === CASE_FILE_PROV_PATH) || null;
  if (fm && provFile && provFile.content && textOf(provFile.content) !== provOf(calculationsOf(fm)))
    caseLevel.differs.push(entry("calculation", provFile.path, localize("case-checker.check.provenance_file_differs", "the calculations' provenance file the case file carries is not the rendering of the calculations the signed case document states")));

  /* ---------------------------------------------------------- R22: how the case uses its standards, offline */
  const standards_use = standardsUseOf({ files, docText, materials, signedPassages, fileOf });

  /* ---------------------------------------------------------- R24: the account, offline */
  const account = fm ? accountUseOf({ fm, files, facts, materials, signedPassages, fileOfMaterial, caseLevel }) : null;

  /* ---------------------------------------------------------- per finding */
  const bar = fm && isObj(fm.required_strength) ? fm.required_strength : null;
  const { version } = grading;
  const strengthRows = fm ? rowsOf(fm.case_strength) : [];
  /** @type {FindingSignature[]} */
  const findingSigs = [];
  /** @type {FindingAnswer[]} */
  const findingsOut = [];
  const recomputeLegs = grading.recompute;
  /** @typedef {{missing?: Entry, differs?: Entry}} Gap */
  /** @type {(f: CaseFileRow, about: string, what: string) => Gap} */
  const fileGap = (f, about, what) => (f.state === "missing"
    ? { missing: entry("integrity", about, localize("case-checker.check.not_carried_fetch", "{what} is not carried; fetch the file whose SHA-256 is {sha}", { what, sha: f.sha256 }), { sha256: f.sha256 }) }
    : f.entry ? { differs: f.entry } : {});

  for (const id of findingIds) {
    const missing = [...caseLevel.missing], differs = [...caseLevel.differs];
    /** @type {(g: Gap) => void} */
    const put = (g) => { if (g.missing) missing.push(g.missing); if (g.differs) differs.push(g.differs); };
    const isMember = roster.includes(id);
    const role = isMember ? (str(roleOf.get(id)?.role) || null) : "reached";
    const ff = fileOf("finding", "finding", id);
    if (!ff) (isMember ? differs : missing).push(entry("integrity", id, localize("case-checker.check.no_published_bytes", "the case file carries no published bytes for finding {id}", { id })));
    else put(fileGap(ff, id, word("case-checker.file_gap.finding_published_bytes", { id })));

    /* R3: a member's signature, over its pinned version. */
    if (isMember) {
      const pin = str(roleOf.get(id)?.version_sha);
      const fs = fileOf("finding_signature", "finding", id);
      /** @type {FindingSignature} */
      const sig = { finding: id, verified: false, reason: null };
      if (ff && ff.content && pin && shaOf(ff.content) !== pin)
        differs.push(entry("integrity", id, localize("case-checker.check.carried_bytes_not_pinned", "finding {id}'s carried bytes are not the version the case pins ({pin})", { id, pin })));
      if (!fs) differs.push(entry("signature", id, localize("case-checker.check.no_finding_signature", "the case file carries no signature for finding {id}", { id })));
      else if (!fs.content) put(fileGap(fs, id, word("case-checker.file_gap.finding_signature", { id })));
      else if (pin) {
        const v = await verifyOver(textOf(fs.content), ratifyStatement(id, pin));
        /* what `Object.assign` set and `delete` left, in its order; `v` holds `among_published_keys` exactly when keys
           were published */
        sig.verified = v.verified; sig.reason = v.reason; sig.key_fingerprint = v.key_fingerprint; sig.listed_in_case_file = v.listed_in_case_file;
        if (v.among_published_keys !== undefined) sig.among_published_keys = v.among_published_keys;
        if (!v.verified) differs.push(entry("signature", id, localize("case-checker.check.finding_signature_says", "finding {id}'s signature {words}", { id, words: v.words })));
      }
      findingSigs.push(sig);
    }

    /* R4: the passages it relies on. */
    const pf = fileOf("passages", "finding", id);
    if (pf && !pf.content) put(fileGap(pf, id, word("case-checker.file_gap.finding_passages", { id })));
    const fileRows = pf && pf.content ? listOf(jsonOf(pf.content), "passages") : pf ? [] : [];
    const rows = signedPassages ? (signedPassages[id] || []) : fileRows;
    /* with the signed passages, `rows` is a list, so `?? []` is never taken */
    if (signedPassages && pf && pf.content && (fileRows === null || !sameRows(fileRows, rows ?? [], PASSAGE_FIELDS)))
      differs.push(entry("passage", id, localize("case-checker.check.carried_passages_differ", "finding {id}'s carried passages are not the passages the signed case document states", { id })));
    else if (rows === null) differs.push(entry("passage", id, localize("case-checker.check.passages_unreadable", "finding {id}'s passages cannot be read", { id })));
    for (const row of (rows || []).filter(isObj)) {
      const cap = str(row.capture_sha) || "";
      const mat = materials.find((x) => x.sha === cap) || null;
      const where = word("case-checker.where", { document: cap || word("case-checker.text.unnamed_document"), id });
      if (!HEX64.test(String(row.content_id ?? "")) || contentIdFor(cap, row.extent, chainOfRow(row)) !== row.content_id) {
        differs.push(entry("passage", id, localize("case-checker.check.passage_content_id_differs", "{where} does not recompute to the content id it states ({content_id})", { where, content_id: String(row.content_id) }))); continue; }
      const tf = mat && mat.kind === "observation" ? fileOfMaterial("observation", mat) : mat ? fileOfMaterial("extracted_text", mat) : null;
      /* a file is found only for a material, so `!mat` adds nothing below */
      if (!tf || !tf.content || !mat) {
        missing.push(entry("passage", id, localize("case-checker.check.passage_text_not_carried", "{where} cannot be found, because the document's extracted text is not carried", { where }) + (mat ? `; ${fetchMaterial(mat, "document")}` : ""),
          { sha256: tf ? tf.sha256 : cap, ...(mat && mat.origin ? { origin: mat.origin } : {}) }));
        continue;
      }
      const at = mat.kind === "observation" ? textOf(tf.content) : textAtExtent(textOf(tf.content), row.extent);
      if (at === null || typeof row.quoted !== "string" || !squash(at).includes(squash(row.quoted)))
        differs.push(entry("passage", id, localize("case-checker.check.passage_not_found", "{where} is not found where it is said to be: its quoted text is not in the document's text at that place", { where })));
    }

    /* R5: the pair, recomputed at the stated version. */
    const fx = facts.get(id);
    const gf = fileOf("grading_facts", "finding", id);
    /** @type {Pair | null} */
    let pair = null;
    if (gf && gf.content && factsDiffer.has(id))
      differs.push(entry("grade", id, localize("case-checker.check.carried_facts_differ", "finding {id}'s carried grading facts are not the facts the signed case document states", { id })));
    if (gf && !gf.content) put(fileGap(gf, id, word("case-checker.file_gap.finding_grading_facts", { id })));
    if (!fx && !gf) missing.push(entry("grade", id, localize("case-checker.check.no_grading_facts", "the case file carries no grading facts for finding {id}, so its grade cannot be recomputed", { id })));
    else if (!fx && gf && gf.content) differs.push(entry("grade", id, localize("case-checker.check.grading_facts_unreadable", "finding {id}'s grading facts cannot be read", { id })));
    else if (!fx) { /* not carried: entered above */ }
    else {
      const r = recomputeLegs(id, fx.legs);
      if (!r.ok && r.reason === "UNKNOWN_METHOD_VERSION")
        missing.push(entry("grade", id, localize("case-checker.check.grading_method_not_held", "the grade was set by grading method {version}, which this checker does not hold (it holds {held})",
          { version: version === null ? localize("case-checker.check.none_stated", "(none stated)") : version, held: GRADING_METHOD_VERSIONS.join(", ") }), { version }));
      else if (!r.ok) differs.push(entry("grade", id, localize("case-checker.check.grade_not_recomputed", "finding {id}'s grade could not be recomputed: {detail}", { id, detail: String(r.detail) })));
      else {
        const recomputed = r.pair;
        pair = recomputed;
        /* each axis whose answer is an object, in the axes' order: what `filter` then `map` answered */
        /** @type {Array<{from: string, rows: Row[]}>} */
        const recorded = isMember
          ? [{ from: word("case-checker.from.case_document"), rows: strengthRows.filter((x) => String(x.target ?? "") === id) }]
          : (legAnswers.get(id) || []).map((x) => ({ from: word("case-checker.from.grading_facts", { from: x.from }), rows: GRADE_AXES.flatMap((a) => { const v = x.answer[a]; return isObj(v) ? [{ axis: a, ...v }] : []; }) }));
        /* a member's list holds its one record, so `?.` is never taken */
        if (isMember && !recorded[0]?.rows.length) differs.push(entry("grade", id, localize("case-checker.check.no_recorded_pair", "the case document records no pair for finding {id}", { id })));
        for (const rec of recorded) for (const row of rec.rows) {
          const a = String(row.axis ?? "");
          const at = recomputed[a];
          if (!at) continue;
          const rg = row.grade ?? null, rs = String(row.state ?? "");
          if (rg !== at.grade || (rs && rs !== at.state)) {
            const d = entry("grade", id, localize("case-checker.check.grade_differs", "on {axis}, {from} records {recorded} for finding {id}, and it recomputes to {recomputed}", { axis: a, from: rec.from, recorded: String(rg ?? rs), id, recomputed: String(at.grade ?? at.state) }), { axis: a, recorded: rg ?? rs, recomputed: at.grade ?? at.state });
            differs.push(d);
            if (!isMember) for (const parent of reachedBy.get(id) || []) (parentDiffers[parent] ||= []).push(entry("grade", parent, localize("case-checker.check.rests_on_unrecomputed", "{parent} rests on {id}, whose stated grade on {axis} does not recompute", { parent, id, axis: a }), { axis: a }));
          }
        }
      }
    }

    /* R6: the bar, by `case-grammar`'s one reading of a standing (its R15), over the recomputed pair (or, where it
       could not be recomputed, the recorded one). A finding reached through a member's chain is not asked. */
    /** @type {BarMet} */
    let bar_met = "not_asked";
    if (isMember) {
      const p = pair || Object.fromEntries(GRADE_AXES.map((a) => {
        const row = strengthRows.find((x) => String(x.target ?? "") === id && x.axis === a);
        return [a, { state: row ? str(row.state) : null, grade: row ? row.grade ?? null : null }];
      }));
      const st = standingOf({ role, bar, pair: p });
      bar_met = isObj(st) ? st.meets : null;
      for (const a of isObj(st) && st.meets === false && Array.isArray(st.short) ? st.short : [])
        differs.push(entry("bar", id, localize("case-checker.check.short_of_bar", "on {axis}, finding {id} reaches {reached}, short of the bar the case records ({bar})", { axis: a, id, reached: String(p[a]?.grade ?? p[a]?.state ?? NOTHING()), bar: String(st.bar[a]) }), { axis: a, bar: st.bar[a] }));
    }

    /* R8, R2, R3: the material its chain reaches. */
    const chain = chainOf(id);
    if (isMember && role === "load_bearing")
      for (const u of chain.unlisted) differs.push(entry("presentability", id, localize("case-checker.check.chain_reaches_unlisted", "{id}'s chain reaches {kind} {target}, which the case document's materials do not list", { id, kind: u.kind, target: u.target })));
    for (const mat of chain.mats) {
      const what = mat.kind === "observation" ? localize("case-checker.check.the_observation", "the observation {ref}", { ref: String(mat.ref) })
        : localize("case-checker.check.the_document", "the document {ref}", { ref: String(mat.ref) });
      const lb = isMember && role === "load_bearing";
      /* R8 (DEC-180 (4)): a row carried as its copy is presentable when a file of kind `obscured` is carried at the copy's
         SHA-256 (R2 checks its bytes); its extracted text and the original's bytes are not asked: the original never
         travels. */
      const ob = obscuredOf(mat);
      if (ob) {
        const f = files.find((x) => x.kind === "obscured" && x.ref === mat.ref && ownsCapture(x, mat.sha) && x.sha256 === ob.copy) || null;
        if (f && f.entry) differs.push(f.entry);
        else if (!f || !f.content)
          missing.push(entry(lb ? "presentability" : "integrity", id, localize("case-checker.check.copy_not_carried_fetch", "the copy of {what} carried in its place (a photo with its marked areas obscured, or a member document cleaned) is not carried; fetch the file whose SHA-256 is {sha}", { what, sha: ob.copy }), { sha256: ob.copy, copy: ob.copy }));
        for (const e of attestationsOf(attestationFails, mat)) differs.push({ ...e, about: id });
        for (const e of attestationsOf(attestationGaps, mat)) missing.push({ ...e, about: id });
        continue;
      }
      const fetch = fetchMaterial(mat, mat.kind);
      /** @type {Array<[string, unknown]>} */
      const needs = mat.kind === "observation" ? [["observation", mat.sha]] : [["document", mat.sha], ["extracted_text", mat.text_sha]];
      if (lb && mat.included !== true)
        differs.push(entry("presentability", id, localize("case-checker.check.load_bearing_not_whole", "{id} is load-bearing and rests on {what}, which the case lists as not travelling whole", { id, what }), { sha256: mat.sha }));
      for (const [kind, signedSha] of needs) {
        const f = fileOfMaterial(kind, mat);
        if (f && f.content && signedSha && f.sha256 !== signedSha)
          differs.push(entry("integrity", id, localize("case-checker.check.carried_not_signed_bytes", "{carried} is not the bytes the signed case fingerprints ({sha})", {
            carried: kind === "extracted_text" ? localize("case-checker.check.carried_extracted_text", "the carried extracted text of {what}", { what })
              : kind === "observation" ? localize("case-checker.check.carried_observation", "the carried observation {ref}", { ref: String(mat.ref) })
              : localize("case-checker.check.carried_document", "the carried document {ref}", { ref: String(mat.ref) }), sha: signedSha }), { sha256: signedSha }));
        if (f && f.entry) differs.push(f.entry);
        else if ((!f || !f.content) && (mat.included === true || (f && f.state === "missing")))
          missing.push(entry(lb ? "presentability" : "integrity", id, localize("case-checker.check.subject_not_carried", "{subject} is not carried; {fetch}", {
            subject: kind === "extracted_text" ? localize("case-checker.check.extracted_text_of", "{what}'s extracted text", { what }) : what, fetch }),
            { sha256: f ? f.sha256 : mat.sha, ...(mat.origin ? { origin: mat.origin } : {}) }));
      }
      for (const e of attestationsOf(attestationFails, mat)) differs.push({ ...e, about: id });
      for (const e of attestationsOf(attestationGaps, mat)) missing.push({ ...e, about: id });
    }
    /* R20, R11: a calculation its chain rests on gives it that calculation's entries. */
    for (const calc of chain.calcs) {
      const c = calculations.find((x) => x.calc === calc);
      if (!c) { differs.push(entry("calculation", id, localize("case-checker.check.chain_rests_on_unlisted_calculation", "{id}'s chain rests on calculation {calc}, which the case document's calculations do not list", { id, calc }))); continue; }
      for (const e of c.differs) differs.push({ ...e, about: id });
      for (const e of c.missing) missing.push({ ...e, about: id });
    }
    /* R18: another group's finding, recreated up to that leg. */
    for (const { leg } of chain.refs) {
      const row = acceptedRows.find((r) => r.ref === leg.target) || null;
      const it = row ? { group: str(row.group), case: str(row.case), edition: Number.isInteger(row.edition) ? row.edition : row.edition ?? null, finding: str(row.finding), manifest_sha: str(row.manifest_sha) }
        : { group: null, case: null, edition: null, finding: String(leg.target ?? ""), manifest_sha: null };
      if (!restsOn.some((x) => canonicalJson(x) === canonicalJson(it))) restsOn.push(it);
    }

    /* `result` is set for every finding below, before anything reads it */
    findingsOut.push({ finding: id, role, result: "did_not_recreate", missing, differs, pair, bar_met });
  }
  /* A finding resting on one whose stated grade does not recompute differs too (R5). */
  for (const f of findingsOut) for (const e of parentDiffers[f.finding] || []) f.differs.push(e);
  for (const f of findingsOut) {
    f.missing = dedupe(f.missing); f.differs = dedupe(f.differs);
    f.result = f.differs.length ? "did_not_recreate" : f.missing.length ? "recreated_in_part" : "recreated";
  }

  /* R23: each finding's pair and bar under the lens asked for, by `reweigh` over this answer (K2529). A lens re-weighs;
     the result stays the check's. */
  const reweighed = reweigh({ parts, documents, answer: { findings: findingsOut }, lens: lensArg });
  const lensAnswer = reweighed.lens;
  if (lens.name !== "as_published") for (const f of findingsOut) {
    const w = reweighed.findings.find((x) => x.finding === f.finding);
    f.as_published = { pair: f.pair, bar_met: f.bar_met };
    f.lens_changes = w ? w.lens_changes : [];
    f.pair = w ? w.pair : null;
    f.bar_met = w ? w.bar_met : null;
  }

  return {
    format: str(m.format), case: str(m.case), edition: (typeof m.edition === "number" && Number.isInteger(m.edition)) ? m.edition : null, group: str(m.group),
    checker: versionsOut(),
    integrity: { intact: !read.departures.length && files.every((f) => f.state === "intact" || f.state === "supplied"),
      departures: read.departures, parts: read.parts,
      files: files.map((f) => ({ path: f.path, kind: f.kind, sha256: f.sha256, state: f.state })),
      documents: { used, unmatched, wanted } },
    signatures: { case: caseSig ? { file: caseSig.path, verified: sigCase.verified === true, reason: sigCase.reason ?? null,
        key_fingerprint: sigCase.key_fingerprint ?? null, listed_in_case_file: sigCase.listed_in_case_file ?? null,
        ...(published ? { among_published_keys: sigCase.among_published_keys ?? null } : {}) } : null,
      findings: findingSigs, attestations: attestationAnswers, keys_checked: !!published,
      keys_statement: published ? null : KEYS_NOT_CHECKED_STATEMENT },
    publication_checks,
    calculations,
    standards_use,
    /* each row kept has its copy (`obscuredOf`), so `?.` and `?? ""` are never taken */
    obscured: materials.filter(obscuredOf).map((x) => { const ob = obscuredOf(x); return { ref: str(x.ref), sha: str(x.sha), copy: ob?.copy ?? "", label: str(ob?.label) }; }),
    account,
    lens: lensAnswer, lens_statement: LENS_LIMIT_STATEMENT,
    findings: findingsOut.map((f) => ({ finding: f.finding, role: f.role, result: f.result, missing: f.missing, differs: f.differs, pair: f.pair, bar_met: f.bar_met,
      /* under a lens each finding holds both, set above, so neither `??` is taken */
      ...(lens.name !== "as_published" ? { as_published: f.as_published ?? { pair: null, bar_met: null }, lens_changes: f.lens_changes ?? [] } : {}) })),
    complete_edition,
    rests_on_another_group: restsOn, rests_on_another_group_statement: REST_ON_ANOTHER_GROUP_STATEMENT,
    statement: RECREATION_STATEMENT,
  };
}
/** @type {(list: Entry[]) => Entry[]} */
const dedupe = (list) => {
  /** @type {Set<string | undefined>} */
  const seen = new Set();
  return list.filter((e) => { const k = canonicalJson(e); if (seen.has(k)) return false; seen.add(k); return true; });
};

/* ============================================================ grading and the lens (R5, R18, R23) */

/** R5, R18: what recomputing a finding's pair reads from the signed document: the grading method version it states,
 *  the attribution level in force for each observation or attested capture (`observation_attributions:`, `case-grammar`
 *  R2; strength R29, R34) and the `accepted_work:` rows; `recompute(id, legs)` answers recomputePair's answer with
 *  `pair` beside it, a leg on another group's finding taking the row's pair as its fact.
 *  @param {FrontMap | null} fm
 *  @returns {GradingContext} */
function gradingContextOf(fm) {
  const method = fm ? methodOf(fm) : null;
  const version = method && typeof method.grading === "string" ? method.grading : null;
  const accepted = fm ? acceptedWorkOf(fm) : null;
  /** @type {Row[]} */
  const acceptedRows = isObj(accepted) && isList(accepted.rows) ? accepted.rows.filter(isObj) : [];
  /** @type {{[observationOrCapture: string]: string}} */
  const levels = {};
  for (const r of fm ? rowsOf(fm.observation_attributions) : []) {
    const k = str(r.observation) || str(r.capture);
    if (k && typeof r.level === "string") levels[k] = r.level;
  }
  /** @param {string | null} id @param {List} legs0 @returns {GradingAnswer} */
  function recompute(id, legs0) {
    const legs = legs0.map((leg) => {
      if (!isObj(leg) || leg.kind !== "imported") return leg;
      const row = acceptedRows.find((r) => r.ref === leg.target && (r.member === id || r.leg_of === id)) || acceptedRows.find((r) => r.ref === leg.target);
      return row && isObj(row.pair) ? { ...leg, answer: row.pair } : leg;    /* R18: the row's pair is that leg's fact */
    });
    const r = recomputePair({ legs: legs.map(factFields), levels: Object.keys(levels).length ? levels : null, version });
    if (!r.ok) return r;
    /* each axis in turn, as `Object.fromEntries` set them; `GRADE_AXES` are the axes `strength` answers (`capture`,
       `connection`, `testimony`) */
    /** @type {Pair} */
    const pair = {};
    for (const a of GRADE_AXES) { const x = r[/** @type {"capture" | "connection" | "testimony"} */ (a)]; pair[a] = { state: x.state, grade: x.grade ?? null }; }
    return { ...r, pair };
  }
  return { version, acceptedRows, levels, recompute };
}
/**
 * R5: `recomputePair`'s answer, with the pair by axis beside it when it recomputed.
 * @typedef {(RecomputedPair & {pair: Pair}) | UnknownMethodVersion | RecomputeFailed} GradingAnswer
 */
/**
 * R5, R18: what recomputing reads from the signed document, and the recomputation over it.
 * @typedef {{version: string | null, acceptedRows: Row[], levels: {[observationOrCapture: string]: string},
 *   recompute: (id: string | null, legs: List) => GradingAnswer}} GradingContext
 */

/** R23 (K2529): re-weigh an as-published answer under a lens, pure and synchronous, reading the case file's parts again
 *  (no signature is verified again; `documents` fill a file the parts lack, as R9). `answer` is `checkCaseFile`'s
 *  as-published answer (its findings' `pair`, `bar_met` and `role`). Answers `{lens: {name, statements, departure,
 *  not_applied}, lens_statement, findings: [{finding, pair, bar_met, as_published: {pair, bar_met}, lens_changes}]}`, a
 *  finding in the answer's order, `lens_changes` the applications that changed its pair (each `{finding, ord, target,
 *  statement, effect, from, to, how, through?}`). Under `as_published` each finding is answered as the answer gives it.
 *  Never throws.
 *  @param {unknown} args `{parts, documents?, answer, lens}`; anything else is read as none given
 *  @returns {Reweighed} */
export function reweigh(args) {
  const a = isObj(args) ? args : {};
  const lens = lensOfArg(a.lens);
  /** A finding of the answer handed in, as `checkCaseFile` answers it (this module's own item: its caller's answer is
   *  read as this module states it, ARCH's unknown-values decision, case 4); a finding that does not name itself is not
   *  read. `str` answers a text as it is, so `!!` changes nothing the filter keeps.
   *  @type {(f: unknown) => f is {finding: string, pair?: Pair | null, bar_met?: BarMet, role?: string | null}} */
  const isGiven = (f) => isObj(f) && !!str(f.finding);
  const given = isObj(a.answer) && isList(a.answer.findings) ? a.answer.findings.filter(isGiven) : [];
  /** @type {Reweighed} */
  const out = { lens: { name: lens.name, statements: lens.statements, departure: lens.departure, not_applied: [] }, lens_statement: LENS_LIMIT_STATEMENT,
    findings: given.map((f) => ({ finding: f.finding, pair: f.pair ?? null, bar_met: f.bar_met ?? null,
                                  as_published: { pair: f.pair ?? null, bar_met: f.bar_met ?? null }, lens_changes: [] })) };
  if (lens.name === "as_published") return out;
  try {
    const read = readCaseFile(a.parts);
    const files = read.files;
    for (const d of isList(a.documents) ? a.documents : []) {
      const b = asBytes(d); if (!b) continue;
      const h = shaOf(b);
      for (const g of files.filter((f) => f.state === "missing" && f.sha256 === h)) { g.state = "supplied"; g.content = b; }
    }
    const docFile = files.find((f) => f.kind === "case_document" && f.content) || null;
    /* the file found carries its bytes, so `textOf` answers a text and `?? ""` is never taken */
    const p = docFile ? parseFrontmatter(textOf(docFile.content) ?? "") : null;
    const fm = p && isObj(p.data) ? p.data : null;
    if (!fm) { out.lens.departure = word("case-checker.departure.case_document_carried"); for (const f of out.findings) { f.pair = null; f.bar_met = null; } return out; }
    const grading = gradingContextOf(fm);
    /* the grading facts the signed document states (`case-grammar` R17), or, for a document that predates them, the files */
    const signed = gradingFactsOf(fm);
    /** @type {Map<string, {legs: unknown[]}>} */
    const facts = new Map([]);
    for (const id of new Set([...given.map((f) => f.finding), ...Object.keys(isObj(signed) ? signed : {})])) {
      /** @type {List | null} */
      let legs = null;
      if (isObj(signed)) { const v = signed[id]; legs = isList(v) ? v : []; }
      else {
        const gf = files.find((f) => f.kind === "grading_facts" && f.finding === id && f.content);
        const raw = gf ? jsonOf(gf.content) : null;
        legs = isList(raw) ? raw : isObj(raw) && isList(raw.legs) ? raw.legs : null;
      }
      if (legs) facts.set(id, { legs: legs.map(factFields) });
    }
    /* an application read is an object, so `Boolean` and `!== null` keep the same ones */
    const published = (biasApplicationsOf(fm) || []).map(applicationOf).filter((x) => x !== null);
    const under = pairsUnderLens({ lens, facts, published, recompute: (legs) => grading.recompute(null, legs) });
    out.lens.not_applied = under.not_applied;
    const roster = Array.isArray(fm.case_findings) ? fm.case_findings.map(String) : [];
    const bar = isObj(fm.required_strength) ? fm.required_strength : null;
    for (const f of out.findings) {
      /* every finding answered is one of `given`, so `?.` is never taken */
      const role = given.find((g) => g.finding === f.finding)?.role ?? null;
      const pair = under.pairs.get(f.finding) ?? null;
      const st = roster.includes(f.finding) && pair ? standingOf({ role, bar, pair }) : null;
      f.pair = pair;
      f.bar_met = !roster.includes(f.finding) ? "not_asked" : isObj(st) ? st.meets : null;
      f.lens_changes = under.changes.get(f.finding) || [];
    }
    return out;
  } catch (e) {
    out.lens.departure = word("case-checker.departure.case_re_weighed", { e: caughtWords(e).slice(0, 200) });
    return out;
  }
}

/* ============================================================ standards' use, offline (R22) */

/** R22: the sentence beside a row frozen before T37, which carries no `captures` (`publication` R72), so whether its
 *  standard's whole text travels is not judged here; stated, never filled. The UX stream's words, later. */
export const CAPTURES_NOT_CARRIED_STATEMENT = word("case-checker.captures_not_carried_statement");

/** R22: R21 (`checkStandardsUse`) over the case document, the carried `criteria` file's rows, the document's
 *  `materials:` rows and its passages (each with the finding relying on it); null when the case file lists no
 *  `criteria` file. Each row carries `captures` as `publication` R72 froze them (only the captures the edition carries,
 *  T37), so `COPYRIGHTED_TEXT_CARRIED` and `COPYRIGHTED_PASSAGE_UNRELIED` are judged offline over them exactly as R21
 *  judges them at the ceremony. A row frozen before T37 carries no `captures`: for a judged row of a standard whose
 *  `access` is not `free`, `COPYRIGHTED_TEXT_CARRIED`, the check that needs them, is not judged for it and its standard
 *  is named in `unjudged` with that check. (`COPYRIGHTED_PASSAGE_UNRELIED` does not need them offline: its row's own
 *  passages are judged, and every passage a case file carries is a finding's, `case-grammar` R17.) A file listed but
 *  not carried, or carried with other bytes, is answered `{ok: null, detail}` naming the file to fetch. It changes no
 *  finding's result. Pure; never throws.
 *  @param {{files: CaseFileRow[], docText: string | null, materials: Row[], signedPassages: {[finding: string]: List} | null,
 *    fileOf: (kind: string, key: "finding" | null, value?: unknown) => CaseFileRow | null}} given
 *  @returns {StandardsUse | StandardsNotJudged | null} */
function standardsUseOf({ files, docText, materials, signedPassages, fileOf }) {
  const f = fileOf("criteria", null);
  if (!f) return null;
  if (!f.content) return { ok: null, file: f.path, sha256: f.sha256,
    detail: f.state === "missing" ? localize("case-checker.check.criteria_not_carried_fetch", "the criteria the case measures against are not carried; fetch the file whose SHA-256 is {sha}", { sha: f.sha256 })
      : localize("case-checker.check.criteria_not_judged", "the criteria the case measures against are not judged, because {why}", { why: String(f.detail) }) };
  if (docText === null) return { ok: null, file: f.path, sha256: f.sha256,
    detail: localize("case-checker.check.criteria_not_judged", "the criteria the case measures against are not judged, because {why}",
      { why: localize("case-checker.check.case_document_not_carried", "the case document is not carried") }) };
  const criteria = jsonOf(f.content);
  /** @type {Row[]} */
  const passages = [];
  /* the passages the signed document states; a document that predates the block, the carried files (as R4 reads them) */
  /** @type {Array<[unknown, unknown]>} */
  const byFinding = isObj(signedPassages) ? Object.entries(signedPassages)
    : files.filter((x) => x.kind === "passages" && x.content && x.finding).map((x) => { const v = jsonOf(x.content); return [x.finding, isList(v) ? v : isObj(v) ? v.passages : null]; });
  for (const [finding, rows] of byFinding)
    for (const r of isList(rows) ? rows : []) if (isObj(r)) passages.push({ ...factRow(r), finding });
  const r = checkStandardsUse({ text: docText, criteria: criteria === undefined ? null : criteria, materials, passages });
  if (!isList(criteria) || r.refusals?.some((x) => x.code === "MALFORMED")) return r;
  /* every row is an object with a non-empty `standard` (R21 names any other `MALFORMED`, answered just above), so
     `filter(isObj)` keeps every row and `str` answers each standard as it is */
  /** @type {StandardsUnjudged[]} */
  const blind = criteria.filter(isObj).filter((c) => c.stated !== "not held" && c.access !== "free" && !isList(c.captures))
    .map((c) => ({ standard: str(c.standard), portion: c.portion ?? null, body: c.body ?? null, check: "COPYRIGHTED_TEXT_CARRIED",
                   detail: CAPTURES_NOT_CARRIED_STATEMENT }));
  return blind.length ? { ...r, unjudged: [...(r.unjudged || []), ...blind] } : r;
}

/* ============================================================ the account, offline (R24) */

/** R24: the case document's `account:` block (`case-grammar` R23) judged by `checkAccount` over what the case file
 *  carries: each finding's signed conclusion (`case_conclusions:`, its claim, or what it says of an undetermined one),
 *  each leg (`<finding>#<ord>`: its target and ground, with its role), each passage (its `content_id`: its quoted text),
 *  each material carried (its `ref` and `sha`: its extracted text or observation), the statements its lens prints
 *  (`lens_statements:`, `case-grammar` R9) and the conclusions with their legs. A sentence citing material the case
 *  file lacks is not judged: it is named, and that is a `missing` entry for the case. Each departure is a `differs`
 *  entry for the case naming its code. Null for a document with no `account:` block. Pure; never throws.
 *  @param {{fm: FrontMap, files: CaseFileRow[], facts: Map<string, {legs: List} | null | undefined>, materials: Row[],
 *    signedPassages: {[finding: string]: List} | null, fileOfMaterial: (kind: string, mat: Row) => CaseFileRow | null,
 *    caseLevel: {missing: Entry[], differs: Entry[]}}} given
 *  @returns {AccountUse | null} */
function accountUseOf({ fm, files, facts, materials, signedPassages, fileOfMaterial, caseLevel }) {
  const rows = accountOf(fm);
  if (!Array.isArray(rows)) return null;
  /** @type {Array<{ref: string, text: string, role?: string}>} */
  const cited = [];
  /** @type {Set<string>} */
  const lacking = new Set();
  const conclRows = rowsOf(fm.case_conclusions);
  /* `str` answers a text as it is, so each `ref` pushed is the value tested */
  for (const c of conclRows) { const target = str(c.target); if (target)
    cited.push({ ref: target, text: String((c.claim_state === "adopted" ? c.claim : c.claim_detail ?? c.claim) ?? "") }); }
  /** @type {(id: string) => Row[]} */
  const legsOf = (id) => { const fx = facts.get(id); return fx && isList(fx.legs) ? fx.legs.filter(isObj) : []; };
  for (const id of facts.keys()) legsOf(id).forEach((leg, k) => {
    const ord = (typeof leg.ord === "number" && Number.isInteger(leg.ord)) ? leg.ord : k;
    cited.push({ ref: `${id}#${ord}`, text: [leg.target, leg.ground].filter((x) => typeof x === "string" && x).join(" "),
                 ...(typeof leg.role === "string" ? { role: leg.role } : {}) });
  });
  /** @type {List} */
  const passageRows = isObj(signedPassages) ? Object.values(signedPassages).flat()
    : files.filter((x) => x.kind === "passages" && x.content).flatMap((x) => { const v = jsonOf(x.content); return isList(v) ? v : isObj(v) && isList(v.passages) ? v.passages : []; });
  for (const p of passageRows.filter(isObj)) { const ref = str(p.content_id); if (ref) cited.push({ ref, text: String(p.quoted ?? "") }); }
  for (const mat of materials) {
    const tf = fileOfMaterial(mat.kind === "observation" ? "observation" : "extracted_text", mat);
    /** @type {string | null} */
    let text = null;
    if (tf && tf.content) {
      if (mat.kind === "observation") text = textOf(tf.content);
      /* the file carries its bytes, so `textOf` answers a text and `?? ""` is never taken */
      else { try { const u = JSON.parse(textOf(tf.content) ?? ""); text = isList(u) ? u.filter(isObj).map((x) => String(x.text ?? "")).join("\n") : null; } catch { text = null; } }
    }
    /* `Boolean` drops null and the empty text, as this filter does */
    for (const ref of [str(mat.ref), str(mat.sha)].filter((x) => x !== null).filter((x) => x !== "")) { if (text === null) lacking.add(ref); else cited.push({ ref, text }); }
  }
  /* each row kept names its finding as a text, which `str` answers as it is, so `?? ""` is never taken */
  const conclusions = conclRows.filter((c) => str(c.target)).map((c) => ({ finding: c.target, claim: str(c.claim), claim_state: str(c.claim_state),
    legs: legsOf(str(c.target) ?? "").map((leg, k) => ({ ord: (typeof leg.ord === "number" && Number.isInteger(leg.ord)) ? leg.ord : k, target: str(leg.target), role: str(leg.role) })) }));
  const lens = lensOf(fm);
  const printed = lens && Array.isArray(lens.statements) ? lens.statements.filter((x) => str(x.id)).map((x) => ({ bundle: x.bundle, id: x.id })) : [];
  /** @type {unknown[]} */
  const judged = [];
  /** @type {Array<{ord: number, cites: string[], detail: string}>} */
  const not_judged = [];
  rows.forEach((r, i) => {
    /* a cite read is an object, so dropping null and then those not lacking keeps what `c && lacking.has(c.key)` kept */
    const gone = (isObj(r) ? listOfField(r.cites) : []).map(citeOf).filter((c) => c !== null).filter((c) => lacking.has(c.key));
    const ord = isObj(r) && (typeof r.ord === "number" && Number.isInteger(r.ord)) ? r.ord : i;
    if (gone.length) not_judged.push({ ord, cites: gone.map((c) => c.key),
      detail: localize("case-checker.check.account_cites_not_carried", "account sentence {ord} cites {cites}, whose text this case file does not carry, so it is not judged; fetch it to judge it", { ord, cites: gone.map((c) => c.words).join(", ") }) });
    else judged.push(isObj(r) && !Number.isInteger(r.ord) ? { ...r, ord: i } : r);
  });
  const r = checkAccount({ account: judged, cited, printed, conclusions });
  /* an answer with `ok: true` always holds its departures, and one without holds none */
  const departures = r.ok === true ? r.departures : [];
  if (r.ok !== true) caseLevel.differs.push(entry("account", "account", localize("case-checker.check.account_unreadable", "the case document's account cannot be read ({field})", { field: String(r.field) }), { code: r.reason }));
  for (const x of departures) caseLevel.differs.push(entry("account", `account sentence ${x.ord}`, x.detail, { code: x.code }));
  for (const n of not_judged) caseLevel.missing.push(entry("account", `account sentence ${n.ord}`, n.detail));
  return { sentences: rows.length, judged: judged.length,
           ok: r.ok !== true || departures.length ? false : not_judged.length ? null : true,
           departures, ...(r.ok !== true ? { malformed: { reason: r.reason, field: r.field } } : {}), not_judged };
}

/* ============================================================ the calculations (R20) */

const BIO_CALC = /^bio-calc\/\d+$/;

/** R20: each calculation recomputed by `calc-grammar.evaluate` over the inputs the case file carries, at the method version
 *  its row states. An input the case file lacks (absent, or carried with other bytes) is filled by a supplied document
 *  whose SHA-256 is the input's stated one (R9), which is then marked used and named in the answer's `supplied`.
 *  Answers `[{calc, result, differs[], missing[], supplied?, disclosed?, statement?}]`. Pure; never throws.
 *  @param {FrontMap} fm @param {CaseFileRow[]} files @param {SuppliedDocument[]} [supplied]
 *  @returns {CalculationAnswer[]} */
function recomputeCalculations(fm, files, supplied = []) {
  /** @type {CalculationAnswer[]} */
  const out = [];
  for (const row of calculationsOf(fm)) {
    const calc = str(row.calc) || String(row.calc ?? "");
    /** @type {Entry[]} */
    const differs = [];
    /** @type {Entry[]} */
    const missing = [];
    /** @type {CalculationAnswer} */
    const a = { calc, result: "agrees", differs, missing };
    const disclosed = row.disclosed != null && row.disclosed !== "" && (row.recompute === "differs" || row.recompute === "unbound")
      ? row.disclosed : null;
    if (disclosed !== null) a.disclosed = disclosed;
    const recipe = row.recipe;
    const version = str(row.method_version);
    const recipeMethod = isObj(recipe) ? str(recipe.method) : null;
    /* A workbook, or a value from another engine: recomputed by the publishing copy's engine, never shown to agree. */
    if (!isObj(recipe) || !BIO_CALC.test(recipeMethod || "") || (version !== null && !BIO_CALC.test(version))) {
      out.push({ ...a, result: "not_recomputed", statement: NOT_RECOMPUTED_STATEMENT });
      continue;
    }
    /* Each input's bytes: the carried file's when they are the bytes its hash names, else a supplied document's (R9). */
    const hashes = isObj(row.inputs) ? row.inputs : null;
    /** @type {{[name: string]: {bytes: Uint8Array | null, file: CaseFileRow | null | undefined}}} */
    const inputBytes = {};
    /** @type {Array<{input: string, sha256: string}>} */
    const filled = [];
    for (const [name, sha] of Object.entries(hashes || {})) {
      const f = sha ? files.find((x) => x.kind === "calculation" && x.input === sha && x.calc === calc)
        || files.find((x) => x.kind === "calculation" && x.input === sha) : null;
      const b = f && f.content ? f.content : null;
      if (b && shaOf(b) === sha) {
        /* bytes are found only in a file, so `?.` is never taken */
        if (f?.state === "supplied") filled.push({ input: name, sha256: sha });    /* a listed file a document filled above */
        inputBytes[name] = { bytes: b, file: f }; continue;
      }
      const doc = sha ? supplied.find((s) => s.sha === sha) : null;
      if (doc) { doc.used = true; filled.push({ input: name, sha256: sha }); inputBytes[name] = { bytes: doc.bytes, file: f }; }
      else inputBytes[name] = { bytes: null, file: f };
    }
    if (filled.length) a.supplied = filled;
    const held = [version ?? recipeMethod, recipeMethod].find((v) => v !== CALC_METHOD) ?? null;
    if (held !== null) {
      missing.push(entry("calculation", calc, localize("case-checker.check.calculation_method_not_held", "calculation {calc} was computed by calculation method {held}, which this checker does not hold (it holds {holds})", { calc, held, holds: CALC_METHOD }), { calc, version: held }));
      out.push(settle(a, disclosed));
      continue;
    }
    /* The row's file (`calculations/<calc>/calculation.json`) must say what the signed row states: only the document is
       signed. */
    const rf = files.find((f) => f.kind === "calculation" && f.calc === calc && !f.input) || null;
    if (rf && rf.content && textOf(rf.content) !== calculationFileText(row))
      differs.push(entry("calculation", calc, localize("case-checker.check.calculation_file_differs", "calculation {calc}'s carried file is not the row the signed case document states", { calc }), { calc }));
    if (!hashes) { differs.push(entry("calculation", calc, localize("case-checker.check.calculation_inputs_unreadable", "calculation {calc}'s inputs cannot be read", { calc }), { calc })); out.push(settle(a, disclosed)); continue; }
    /** @type {{[name: string]: unknown}} */
    const bound = {};
    for (const [name, sha] of Object.entries(hashes)) {
      /* every input was read in the loop above, so `?? {…}` is never taken */
      const { bytes: b, file: f } = inputBytes[name] ?? { bytes: null, file: null };
      if (!b) {
        missing.push(entry("calculation", calc, f && f.state === "differs"
          ? localize("case-checker.check.input_not_carried_as_hashed", "input {name} of calculation {calc} is not carried as the bytes its hash names; fetch the file whose SHA-256 is {sha}", { name, calc, sha: String(sha) })
          : localize("case-checker.check.input_not_carried", "input {name} of calculation {calc} is not carried; fetch the file whose SHA-256 is {sha}", { name, calc, sha: String(sha) }), { calc, input: name, sha256: sha }));
        continue;
      }
      const v = jsonOf(b);
      if (v === undefined || v === null) { differs.push(entry("calculation", calc, localize("case-checker.check.input_unreadable_table", "input {name} of calculation {calc} is not a table or figure this checker can read", { name, calc }), { calc, input: name })); continue; }
      bound[name] = v;
    }
    if (missing.length || differs.length) { out.push(settle(a, disclosed)); continue; }
    /** @type {string | null} */
    let key = null;
    try { key = resultKey(recipe, hashes, { methodVersion: CALC_METHOD }); } catch { key = null; }
    if (key !== row.result_key)
      differs.push(entry("calculation", calc, localize("case-checker.check.result_key_differs", "calculation {calc}'s result key is stated as {stated}, and it recomputes to {recomputed}", { calc, stated: String(row.result_key), recomputed: String(key) }), { calc, result: "result_key", stated: row.result_key ?? null, recomputed: key }));
    let r;
    try { r = evaluate(recipe, bound); } catch (e) { r = { refused: "EVALUATE_FAILED", why: caughtWords(e).slice(0, 200) }; }
    const stated = isObj(row.results) && typeof row.result_key === "string" ? row.results[row.result_key] : undefined;
    /* `"refused" in r` is true wherever `r.refused` is a text, and `"result" in r` false only where it reads undefined */
    if (r && "refused" in r && typeof r.refused === "string")
      differs.push(entry("calculation", calc, localize("case-checker.check.evaluator_refuses", "calculation {calc} does not recompute: the evaluator refuses it ({refused}: {why})", { calc, refused: r.refused, why: String(r.why) }), { calc, result: row.result_key ?? null, stated: stated ?? null, recomputed: null }));
    else {
      const result = "result" in r ? r.result : undefined;
      if (stated === undefined || canonicalJson(stated) !== canonicalJson(result))
        differs.push(entry("calculation", calc, localize("case-checker.check.result_differs", "calculation {calc}'s result is stated as {stated}, and it recomputes to {recomputed}", { calc, stated: stated === undefined ? NOTHING() : canonicalJson(stated), recomputed: canonicalJson(result) }), { calc, result: row.result_key ?? null, stated: stated ?? null, recomputed: result }));
    }
    out.push(settle(a, disclosed));
  }
  return out;
}

/** R20: a calculation's answer from its entries. A row the document discloses as differing or unbound is answered with that
 *  disclosure: what it disclosed is not a `differs` (or `missing`) entry for being so.
 *  @param {CalculationAnswer} a @param {unknown} disclosed @returns {CalculationAnswer} */
function settle(a, disclosed) {
  const result = a.differs.length ? "differs" : a.missing.length ? "not_recomputed" : "agrees";
  if (disclosed !== null && result !== "agrees") return { ...a, result, disclosed_entries: { differs: a.differs, missing: a.missing }, differs: [], missing: [] };
  return { ...a, result };
}
