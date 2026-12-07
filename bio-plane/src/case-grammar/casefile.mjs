/* case-grammar — the case file's format: `bio-case-file/4` for a case file with a path that states a capture, `/3`
 * otherwise, and `/2` and `/1` files read as written (requirements: `build/requirements/case-grammar.md` R13; DEC-112 (3),
 * `BIO_Publication_v0_1.md` §5C "The case file"; K1134 (1); N717, K2004; T37: N757, DEC-180 (4), K2206; fix round 6, G50).
 * The one spelling of the format for
 * `public-read` (its R23, which writes it), `case-checker` (which checks it, and whose R14 is its readable
 * specification) and `case-import` (which imports it). Pure; nothing here throws.
 *
 * THE MANIFEST, as `manifest.json` at the root of each part carries it (canonical JSON, `record-grammar` R12):
 *   {format: "bio-case-file/3", group, case, edition, case_document_sha,       (or "/4", "/2" or "/1", each read as written)
 *    keys:  [{key, fingerprint}],                        the signing keys, each an SSH public key and its fingerprint
 *    parts: [{index, sha256, bytes}],                    one per part, indexed from 1, in order
 *    files: [{path, sha256, bytes, part, kind}]}         every file, in path order, each in exactly one part
 *
 * A PART'S FINGERPRINT is taken over its files, never over its own bytes: the manifest is inside each part, so a hash of
 * the part's bytes could not be written in it. `sha256` is the SHA-256 of one line per file of the part, in path order,
 * `<path> <sha256> <bytes>\n`, and `bytes` the sum of those files' bytes (`casePartDigest`, K1318), so a part's
 * fingerprint fixes every byte it carries and is checked from the manifest alone.
 *
 * THE PATHS. Each kind is spelled at one path (`caseFilePath`), and `caseFileEntryOf` reads a path back, so a reader
 * knows which finding or material a file belongs to without a second index:
 *   case.md, case.md.sig, complete-edition.html                          the case document, its signature, the edition
 *   findings/<finding>/finding.md, …/finding.md.sig                       a finding's published bytes and signature
 *   findings/<finding>/grading-facts.json, …/passages.json               its grading facts (strength R35), its passages
 *   materials/<ref>/document, …/extracted.txt, …/observation.md          a material, whole (R12's `ref`)
 *   attestations/<ref>/<name>                                            a signed account, a timestamp token, a co-archive
 *   calculations/<calc>/calculation.json                                 a calculation a member's chain reaches (R18's row)
 *   calculations/<calc>/inputs/<sha256>                                  each input it names, named by its hash (C:A-12)
 *   calculations/prov.jsonld                                             the calculations' PROV-O rendering (R19), once
 *   materials/<ref>/archives/<sha256>                                    `/2`: an archive a carried member was unpacked from
 *   materials/<ref>/containers/<sha256>.json                             `/2`: the container record of the member so named
 *   criteria.json                                                        `/2`: the edition's criteria rows, at most once
 *   materials/<ref>/obscured                                             `/3`: a material's copy, carried in its original's place
 *   materials/<ref>/<sha256>/document, …/extracted.txt, …/observation.md, …/obscured
 *                                                                        `/4`: the same four, under their row's capture
 * The three calculation paths are one kind, `calculation` (R13); `caseFileEntryOf` tells them apart. An archive is
 * named by its own SHA-256 and a container record by its member's (`case-carriage` R8), so the pair for a member, then
 * for its archive (itself a member of an outer archive), outward to the outermost, sit side by side under the ref of the
 * material whose chain they belong to. A `/1` manifest names none of the `/2` kinds, and a `/2` manifest no `obscured`.
 *
 * THE CAPTURE IN THE PATH (G50). A `ref` that two or more rows of the case document's `materials:` block state is two
 * captures of one source, and the four per-ref kinds (`document`, `extracted_text`, `observation`, `obscured`) of those
 * rows would meet at one path. Each is then spelled under its row's capture, `materials/<ref>/<sha256>/<leaf>`, the
 * row's `sha` lower-cased (the original's, for a copied row). A `ref` on one row keeps its plain path. A case file with at
 * least one such path declares `bio-case-file/4` (`caseFileFormatFor`), every other keeps `/3`, and the discriminated
 * spelling is `/4`'s alone: a reader decides the spelling from the manifest's format, never from the rows alone. The
 * rule's three copy departures are judged by the row (`ref`, capture) where a path states a capture. An archive and a
 * container are keyed by digest, not by capture, and are unchanged.
 *
 * THE COPY (T37; N757; DEC-180 (4); T38: N779, K2248; T39: N806, K2333). Every photo a published case carries travels
 * as its copy, with nothing of the original but its pixels and its marked areas, if any, covered, and so does every
 * member document it carries as its cleaned copy (`case-carriage` R15), at `materials/<ref>/obscured`, under the ref
 * of the `materials:` row (R12) that states `obscured`, at the
 * SHA-256 that row names as `obscured.copy`; the original never travels: no `document`, `extracted_text`, `archive` or
 * `container` file under that ref. Those three rules are relative to the case document's rows, which the manifest does
 * not carry, so `caseFileManifestCheck` judges them when its caller hands it the rows (`{materials}`, as `materialsOf`
 * reads them), and judges the manifest alone otherwise.
 *
 * THE ACCOUNT AND WHAT TRAVELS WITH IT (T41; N820; D56–D61; K2418). R23–R26's blocks (the account, the bias
 * applications, the review comments included and the approvals) travel inside the case document, `case.md`: no file
 * kind is added, and a manifest naming one for them departs as any unknown kind does. */

import { sha256HexSync } from "../record-grammar/index.mjs";
import { localize } from "../setup-words/index.mjs";
import { isList, isObject, isRow, objectsOrLists } from "./kinds.mjs";
/** @import { Row } from "./kinds.mjs" */

/**
 * R13: what a path spells (`caseFileEntryOf`): its kind, and the finding, ref, capture, attestation name, calculation,
 * input, archive or member it names.
 * @typedef {Object} CaseFileEntry
 * @property {string} kind
 * @property {string} [finding]
 * @property {string} [ref]
 * @property {string} [capture]
 * @property {string} [name]
 * @property {string} [calc]
 * @property {string} [input]
 * @property {true} [prov]
 * @property {string} [archive]
 * @property {string} [member]
 */
/** R13 (K1318): a part's fingerprint and size. @typedef {{sha256: string, bytes: number}} CasePartDigest */
/** R13 (G50): the key of a material row's files, `[ref, sha256]` under its capture, or the plain ref.
 *  @typedef {string | [string, string | null]} MaterialFileKey */
/** R13: one way a manifest departs from its format. @typedef {{at: string, rule: string, detail: string}} ManifestDeparture */

/** R13: the format token written, and the formats read as written (newest first). */
export const CASE_FILE_FORMAT = "bio-case-file/3";
export const CASE_FILE_FORMAT_V4 = "bio-case-file/4";
export const CASE_FILE_FORMAT_V2 = "bio-case-file/2";
export const CASE_FILE_FORMAT_V1 = "bio-case-file/1";
export const CASE_FILE_FORMATS_ACCEPTED = Object.freeze([CASE_FILE_FORMAT_V4, CASE_FILE_FORMAT, CASE_FILE_FORMAT_V2, CASE_FILE_FORMAT_V1]);
/** R13: the manifest's name at each part's root. No file of the case file may take it. */
export const CASE_FILE_MANIFEST_PATH = "manifest.json";
/** R13: every kind of file a case file carries. */
export const CASE_FILE_KINDS = Object.freeze(["case_document", "case_signature", "complete_edition", "finding",
  "finding_signature", "grading_facts", "passages", "document", "extracted_text", "observation", "attestation",
  "calculation", "archive", "container", "criteria", "obscured"]);
/** R13: the kinds `/2` adds, which a `/1` manifest never names, and the kind `/3` adds, which neither earlier names. */
export const CASE_FILE_V2_KINDS = Object.freeze(["archive", "container", "criteria"]);
export const CASE_FILE_V3_KINDS = Object.freeze(["obscured"]);
/* The format each later kind first belongs to, and the kinds a manifest of each format may not name. */
/** @type {(kind: string, format: string) => [string, string]} */
const kindFormat = (kind, format) => [kind, format];
/** @type {Readonly<{[kind: string]: string}>} */
const KIND_FORMAT = Object.freeze(Object.fromEntries([...CASE_FILE_V2_KINDS.map((k) => kindFormat(k, CASE_FILE_FORMAT_V2)),
  ...CASE_FILE_V3_KINDS.map((k) => kindFormat(k, CASE_FILE_FORMAT))]));
/** @type {Readonly<{[format: string]: readonly string[]}>} */
const KINDS_LACKED = Object.freeze({ [CASE_FILE_FORMAT_V1]: [...CASE_FILE_V2_KINDS, ...CASE_FILE_V3_KINDS],
                                     [CASE_FILE_FORMAT_V2]: [...CASE_FILE_V3_KINDS], [CASE_FILE_FORMAT]: [], [CASE_FILE_FORMAT_V4]: [] });
/** R13 (T37): the kinds of the original that never travel under the ref of a row carried as its copy. */
export const CASE_FILE_ORIGINAL_KINDS = Object.freeze(["document", "extracted_text", "archive", "container"]);
/** R13: the kinds a case file carries exactly once, and the kinds it carries at most once. */
export const CASE_FILE_SINGLE_KINDS = Object.freeze(["case_document", "case_signature", "complete_edition"]);
export const CASE_FILE_OPTIONAL_SINGLE_KINDS = Object.freeze(["criteria"]);
/** R13: the fields of the manifest, of a key, of a part and of a file, in order. */
export const CASE_FILE_MANIFEST_FIELDS = Object.freeze(["format", "group", "case", "edition", "case_document_sha", "keys",
  "parts", "files"]);
export const CASE_FILE_KEY_FIELDS = Object.freeze(["key", "fingerprint"]);
export const CASE_FILE_PART_FIELDS = Object.freeze(["index", "sha256", "bytes"]);
export const CASE_FILE_FILE_FIELDS = Object.freeze(["path", "sha256", "bytes", "part", "kind"]);

const HEX64 = /^[0-9a-f]{64}$/;
/* A finding id or a material ref as one path segment: what record ids and opaque ids are spelled with. */
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;
const FINGERPRINT = /^SHA256:[A-Za-z0-9+/]{43}$/;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

/** @type {Readonly<{[kind: string]: string}>} */
const SINGLE_PATHS = Object.freeze({ case_document: "case.md", case_signature: "case.md.sig",
                                     complete_edition: "complete-edition.html", criteria: "criteria.json" });
/** @type {Readonly<{[kind: string]: string}>} */
const FINDING_FILES = Object.freeze({ finding: "finding.md", finding_signature: "finding.md.sig",
                                      grading_facts: "grading-facts.json", passages: "passages.json" });
/** @type {Readonly<{[kind: string]: string}>} */
const MATERIAL_FILES = Object.freeze({ document: "document", extracted_text: "extracted.txt",
                                       observation: "observation.md", obscured: "obscured" });
/** R13, R19: where the calculations' PROV-O rendering travels, once per case file. */
export const CASE_FILE_PROV_PATH = "calculations/prov.jsonld";
const CALCULATION_FILE = "calculation.json";
/* `/2` (K2004): under a material's ref, an archive named by its SHA-256, a container record by its member's. */
/** @type {Readonly<{[kind: string]: string}>} */
const CHAIN_DIRS = Object.freeze({ archive: "archives", container: "containers" });
/** @param {unknown} kind @param {unknown} sha a SHA-256 already tested @returns {string} */
const chainLeaf = (kind, sha) => (kind === "container" ? `${sha}.json` : String(sha));
/** Whether `table` has its own member named `v`, `v` read as a property key (as `Object.hasOwn` reads it).
 *  @param {Readonly<{[name: string]: string}>} table
 *  @param {unknown} v
 *  @returns {boolean} */
const owns = (table, v) => Object.hasOwn(table, String(v));
/** The member of `table` named `v`, when it is its own; else undefined.
 *  @param {Readonly<{[name: string]: string}>} table
 *  @param {unknown} v
 *  @returns {string | undefined} */
const ownOf = (table, v) => (owns(table, v) ? table[String(v)] : undefined);
/** Whether `v` is one of `list`'s texts (`Array.prototype.includes`: only a string can be).
 *  @param {readonly string[]} list
 *  @param {unknown} v
 *  @returns {boolean} */
const listed = (list, v) => typeof v === "string" && list.includes(v);

/** R13: the path a file of `kind` is carried at. `key` is the finding id (the finding kinds), the material's ref (the
 *  material kinds), `[ref, name]` (an attestation), `[ref, sha256]` (an `archive`, by the archive's SHA-256; a
 *  `container`, by its member's), or for a `calculation` its id (the row), `[calc, sha256]` (one of its inputs) or
 *  `"prov"` (R19's rendering, `CASE_FILE_PROV_PATH`); the single kinds (and `criteria`) take none. For the four material
 *  kinds `key` may instead be `[ref, sha256]`, the file under its row's capture (`/4`, G50), the SHA-256 spelled
 *  lower-cased. Null for anything this format does not spell.
 *  @param {unknown} kind one of `CASE_FILE_KINDS`; anything else spells no path
 *  @param {unknown} [key] as above; absent is none
 *  @returns {string | null} */
export function caseFilePath(kind, key = null) {
  const single = ownOf(SINGLE_PATHS, kind);
  if (single !== undefined) return single;
  const dir = ownOf(CHAIN_DIRS, kind);
  if (dir !== undefined) return isList(key) && key.length === 2 && SEGMENT.test(String(key[0] ?? ""))
    && HEX64.test(String(key[1] ?? "")) ? `materials/${key[0]}/${dir}/${chainLeaf(kind, key[1])}` : null;
  const findingLeaf = ownOf(FINDING_FILES, kind);
  if (findingLeaf !== undefined) return SEGMENT.test(String(key ?? "")) ? `findings/${key}/${findingLeaf}` : null;
  const materialLeaf = ownOf(MATERIAL_FILES, kind);
  if (materialLeaf !== undefined) {
    if (!isList(key)) return SEGMENT.test(String(key ?? "")) ? `materials/${key}/${materialLeaf}` : null;
    const second = key[1];
    const capture = typeof second === "string" ? second.toLowerCase() : "";
    return key.length === 2 && SEGMENT.test(String(key[0] ?? "")) && HEX64.test(capture) ? `materials/${key[0]}/${capture}/${materialLeaf}` : null;
  }
  if (kind === "attestation" && isList(key) && key.length === 2 && key.every((k) => SEGMENT.test(String(k ?? ""))))
    return `attestations/${key[0]}/${key[1]}`;
  if (kind === "calculation") {
    if (key === "prov") return CASE_FILE_PROV_PATH;
    if (isList(key)) return key.length === 2 && SEGMENT.test(String(key[0] ?? "")) && HEX64.test(String(key[1] ?? ""))
      ? `calculations/${key[0]}/inputs/${key[1]}` : null;
    return SEGMENT.test(String(key ?? "")) && key !== "prov" ? `calculations/${key}/${CALCULATION_FILE}` : null;
  }
  return null;
}

/** R13: what a path spells: `{kind, finding?, ref?, capture?, name?, calc?, input?, prov?, archive?, member?}` (`archive` the
 *  archive's SHA-256, `member` the SHA-256 of the member a container record names, `capture` the SHA-256 a `/4` material
 *  file is under), or null for a path this format does not spell.
 *  @param {unknown} path
 *  @returns {CaseFileEntry | null} */
export function caseFileEntryOf(path) {
  if (typeof path !== "string") return null;
  /** @type {(entry: CaseFileEntry) => CaseFileEntry} the entry, written at its kind */
  const as = (entry) => entry;
  for (const [kind, p] of Object.entries(SINGLE_PATHS)) if (path === p) return as({ kind });
  if (path === CASE_FILE_PROV_PATH) return as({ kind: "calculation", prov: true });
  const parts = path.split("/");
  /* each segment is read only where `parts.length` holds it, so the empty default is never taken */
  const [p0 = "", p1 = "", p2 = "", p3 = ""] = parts;
  if (parts.length === 4 && p0 === "calculations" && SEGMENT.test(p1) && p1 !== "prov.jsonld"
      && p2 === "inputs" && HEX64.test(p3))
    return as({ kind: "calculation", calc: p1, input: p3 });
  if (parts.length === 4 && p0 === "materials" && SEGMENT.test(p1)) {
    const kind = Object.keys(CHAIN_DIRS).find((k) => CHAIN_DIRS[k] === p2);
    if (!kind) {
      const material = HEX64.test(p2) ? Object.keys(MATERIAL_FILES).find((k) => MATERIAL_FILES[k] === p3) : undefined;
      return material ? as({ kind: material, ref: p1, capture: p2 }) : null;
    }
    const sha = kind === "container" ? (p3.endsWith(".json") ? p3.slice(0, -5) : "") : p3;
    if (!HEX64.test(sha)) return null;
    return kind === "archive" ? as({ kind, ref: p1, archive: sha }) : as({ kind, ref: p1, member: sha });
  }
  if (parts.length !== 3 || !SEGMENT.test(p1)) return null;
  const [top, key, leaf] = [p0, p1, p2];
  if (top === "findings") {
    const kind = Object.keys(FINDING_FILES).find((k) => FINDING_FILES[k] === leaf);
    return kind ? as({ kind, finding: key }) : null;
  }
  if (top === "materials") {
    const kind = Object.keys(MATERIAL_FILES).find((k) => MATERIAL_FILES[k] === leaf);
    return kind ? as({ kind, ref: key }) : null;
  }
  if (top === "attestations" && SEGMENT.test(leaf)) return as({ kind: "attestation", ref: key, name: leaf });
  if (top === "calculations" && leaf === CALCULATION_FILE) return as({ kind: "calculation", calc: key });
  return null;
}

/** R13 (K1318): a part's fingerprint and size from the manifest's files: `{sha256, bytes}` over the files whose `part`
 *  is `index`, in path order, `sha256` the SHA-256 of their lines `<path> <sha256> <bytes>\n`. The one spelling.
 *  @param {unknown} files the manifest's `files`; anything but a list is none
 *  @param {unknown} index
 *  @returns {CasePartDigest} */
export function casePartDigest(files, index) {
  const mine = objectsOrLists(files)
    .flatMap((f) => { const path = f.path; return f.part === index && typeof path === "string" ? [{ path, f }] : []; })
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return { sha256: sha256HexSync(mine.map(({ path, f }) => `${path} ${f.sha256} ${f.bytes}\n`).join("")),
           bytes: mine.reduce((n, { f }) => { const b = f.bytes; return n + (typeof b === "number" && Number.isSafeInteger(b) ? b : 0); }, 0) };
}

/** R13 (G50): the paths `caseFileFormatFor` reads, each as `caseFileEntryOf` reads it.
 *  @typedef {Iterable<unknown, unknown, unknown>} CaseFilePaths */
/** Whether `for…of` can iterate `v`: a string, or an object whose `Symbol.iterator` is a function.
 *  @param {unknown} v
 *  @returns {v is CaseFilePaths} */
const iterable = (v) => typeof v === "string"
  || ((typeof v === "object" || typeof v === "function") && v !== null && Symbol.iterator in v && typeof v[Symbol.iterator] === "function");

/** R13 (G50): the format a case file whose files are at `paths` declares: `bio-case-file/4` when any path states a capture
 *  (`materials/<ref>/<sha256>/<leaf>`), else `bio-case-file/3`. Pure; never throws.
 *  @param {unknown} paths an iterable of paths; anything else declares no capture
 *  @returns {string} */
export function caseFileFormatFor(paths) {
  try {
    const given = paths ?? [];
    /* what `for…of` cannot iterate threw here before, and declares no capture */
    if (!iterable(given)) throw new TypeError("paths are not iterable");
    for (const path of given) if (caseFileEntryOf(path)?.capture) return CASE_FILE_FORMAT_V4;
  } catch { /* unreadable paths declare no capture */ }
  return CASE_FILE_FORMAT;
}

/** R13 (G50): the refs that two or more of the case document's `materials:` rows state, counted over every row, carried as
 *  its copy or not. A `Set`. Pure; never throws.
 *  @param {unknown} rows the `materials:` rows; anything but a list is none
 *  @returns {Set<string>} */
export function refsOnSeveralRows(rows) {
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {Set<string>} */
  const several = new Set();
  try {
    for (const r of isList(rows) ? rows : []) {
      const ref = isObject(r) ? r.ref : null;
      if (typeof ref !== "string") continue;
      if (seen.has(ref)) several.add(ref);
      else seen.add(ref);
    }
  } catch { /* the rows read so far stand */ }
  return several;
}

/** R13 (G50): the refs on several rows, as `refsOnSeveralRows` answers them, read only by `has`.
 *  @typedef {ReadonlySet<unknown>} SeveralRefs */
/** A `Set` (`instanceof Set`).
 *  @param {unknown} v
 *  @returns {v is SeveralRefs} */
const isSet = (v) => v instanceof Set;

/** R13 (G50): the key `caseFilePath` takes for a material row's files in a case file of `format`: `[ref, sha256]`, the sha
 *  lower-cased, under `bio-case-file/4` when the row's ref is one of `several` (`refsOnSeveralRows`, or `true`), else the
 *  `ref`. The one place a writer and a reader decide the spelling. Pure; never throws (null for a row with no ref).
 *  @param {unknown} row a `materials:` row
 *  @param {unknown} several a `Set` of refs, or `true`; anything else is no ref on several rows
 *  @param {unknown} format
 *  @returns {MaterialFileKey | null} */
export function materialFileKey(row, several, format) {
  try {
    if (!isObject(row)) return null;
    const ref = row.ref;
    if (typeof ref !== "string") return null;
    const many = isSet(several) ? several.has(ref) : several === true;
    if (!(format === CASE_FILE_FORMAT_V4 && many)) return ref;
    const sha = row.sha;
    return [ref, typeof sha === "string" ? sha.toLowerCase() : null];
  } catch {
    return null;
  }
}

const plain = isRow;
/** A value as a departure's sentence shows it: its JSON, at most 120 characters, or its text.
 *  @param {unknown} v
 *  @returns {string} */
const shown = (v) => { try { const s = JSON.stringify(v); return s === undefined ? String(v) : s.slice(0, 120); } catch { return localize("case-grammar.casefile.unreadable-value", "an unreadable value"); } };

/** R13: every way `manifest` departs from the format it states (`bio-case-file/4` or `/3`, or `/2` or `/1` read as written:
 *  a kind a later format adds is a departure in an earlier one), each `{at, rule, detail}` (`at` the field's place,
 *  `rule` a short name, `detail` one sentence), in the manifest's order; `[]` when it departs in none. A path that states
 *  a capture belongs to `/4` alone: under another format it is `path_format`, and a `/4` manifest with none is
 *  `format_unused`. Handed the case
 *  document's `materials:` rows (`{materials}`, as `materialsOf(fm).materials` reads them; T37), it also answers the
 *  three departures of a material carried as its copy (a photo, or a member document's cleaned copy, T39):
 *  `obscured_unnamed` (an `obscured` file no row names at that SHA-256 under its ref), `obscured_copy_missing` (a row
 *  stating `obscured` whose copy no `obscured` file under its ref carries at that SHA-256) and `original_carried` (a `document`, `extracted_text`, `archive` or `container` file
 *  under the ref of a row stating `obscured`: the original never travels). Without rows, those three are not judged.
 *  Under `/4` the three are judged by the row (ref, capture) where a path states a capture, and three more are answered
 *  from the rows: `capture_missing` (a plain per-ref path of a ref on several rows), `capture_needless` (a path stating a
 *  capture under a ref on one row) and `capture_unnamed` (a capture no row of that ref names, shas compared lower-cased).
 *  Pure; never throws.
 *  @param {unknown} manifest the decoded `manifest.json`
 *  @param {unknown} [given] `{materials}`, the case document's rows; absent, or without a list of rows, is none
 *  @returns {ManifestDeparture[]} */
export function caseFileManifestCheck(manifest, given = {}) {
  /** @type {ManifestDeparture[]} */
  const out = [];
  /** @type {(at: string, rule: string, detail: string) => number} */
  const no = (at, rule, detail) => out.push({ at, rule, detail });
  try {
    if (!plain(manifest)) {
      no("manifest", "not_a_manifest", localize("case-grammar.casefile.not-a-manifest", "a case file's manifest is an object, and this is {value}", { value: shown(manifest) }));
      return out;
    }
    const stated = manifest.format;
    const format = typeof stated === "string" && CASE_FILE_FORMATS_ACCEPTED.includes(stated) ? stated : CASE_FILE_FORMAT;
    /* every accepted format has its row, so the empty default is never taken */
    const lacked = KINDS_LACKED[format] ?? [];
    for (const k of Object.keys(manifest))
      if (!CASE_FILE_MANIFEST_FIELDS.includes(k)) no(k, "unknown_field", localize("case-grammar.casefile.unknown-field", "the manifest has no field {field} in {format}", { field: shown(k), format }));
    if (!listed(CASE_FILE_FORMATS_ACCEPTED, manifest.format))
      no("format", "format", localize("case-grammar.casefile.format-accepted", "the format is one of {accepted}, each read as written, and this manifest states {value}", { accepted: CASE_FILE_FORMATS_ACCEPTED.join(", "), value: shown(manifest.format) }));
    if (typeof manifest.group !== "string" || !SLUG.test(manifest.group))
      no("group", "group", localize("case-grammar.casefile.group", "the source group is named by its slug, and this manifest states {value}", { value: shown(manifest.group) }));
    if (typeof manifest.case !== "string" || !SEGMENT.test(manifest.case))
      no("case", "case", localize("case-grammar.casefile.case", "the case is named by its id, and this manifest states {value}", { value: shown(manifest.case) }));
    if (typeof manifest.edition !== "number" || !Number.isSafeInteger(manifest.edition) || manifest.edition < 1)
      no("edition", "edition", localize("case-grammar.casefile.edition", "the edition is a whole number from 1, and this manifest states {value}", { value: shown(manifest.edition) }));
    if (typeof manifest.case_document_sha !== "string" || !HEX64.test(manifest.case_document_sha))
      no("case_document_sha", "sha256", localize("case-grammar.casefile.sha256", "the case document's SHA-256 is 64 lower-case hex digits, and this manifest states {value}", { value: shown(manifest.case_document_sha) }));

    /* the signing keys */
    if (!isList(manifest.keys) || !manifest.keys.length)
      no("keys", "keys", localize("case-grammar.casefile.keys", "the manifest names at least one signing key, with its fingerprint"));
    /** @type {Set<string>} */
    const prints = new Set();
    (isList(manifest.keys) ? manifest.keys : []).forEach((k, i) => {
      const at = `keys[${i}]`;
      if (!plain(k)) return no(at, "key", localize("case-grammar.casefile.key-shape", "a signing key is {key, fingerprint}, and this is {value}", { value: shown(k) }));
      for (const f of Object.keys(k)) if (!CASE_FILE_KEY_FIELDS.includes(f)) no(`${at}.${f}`, "unknown_field", localize("case-grammar.casefile.key-unknown-field", "a signing key has no field {field}", { field: shown(f) }));
      if (typeof k.key !== "string" || !k.key.trim() || /[\r\n]/.test(k.key))
        no(`${at}.key`, "key", localize("case-grammar.casefile.key-line", "a signing key is its public key on one line"));
      if (typeof k.fingerprint !== "string" || !FINGERPRINT.test(k.fingerprint))
        no(`${at}.fingerprint`, "fingerprint", localize("case-grammar.casefile.fingerprint", "a key's fingerprint is SHA256: and 43 base64 characters, and this is {value}", { value: shown(k.fingerprint) }));
      else if (prints.has(k.fingerprint)) no(`${at}.fingerprint`, "key_twice", localize("case-grammar.casefile.key-twice", "the key {fingerprint} is listed twice", { fingerprint: k.fingerprint }));
      else prints.add(k.fingerprint);
    });

    /* the parts */
    const parts = isList(manifest.parts) ? manifest.parts : null;
    if (!parts || !parts.length) no("parts", "parts", localize("case-grammar.casefile.parts", "the manifest lists at least one part"));
    (parts || []).forEach((p, i) => {
      const at = `parts[${i}]`;
      if (!plain(p)) return no(at, "part", localize("case-grammar.casefile.part-shape", "a part is {index, sha256, bytes}, and this is {value}", { value: shown(p) }));
      for (const f of Object.keys(p)) if (!CASE_FILE_PART_FIELDS.includes(f)) no(`${at}.${f}`, "unknown_field", localize("case-grammar.casefile.part-unknown-field", "a part has no field {field}", { field: shown(f) }));
      if (p.index !== i + 1) no(`${at}.index`, "part_index", localize("case-grammar.casefile.part-index", "the parts are numbered from 1 in order, so this one is {expected}, and it states {value}", { expected: i + 1, value: shown(p.index) }));
      if (typeof p.sha256 !== "string" || !HEX64.test(p.sha256)) no(`${at}.sha256`, "sha256", localize("case-grammar.casefile.part-sha256", "a part's SHA-256 is 64 lower-case hex digits, and this is {value}", { value: shown(p.sha256) }));
      if (typeof p.bytes !== "number" || !Number.isSafeInteger(p.bytes) || p.bytes < 0) no(`${at}.bytes`, "bytes", localize("case-grammar.casefile.part-bytes", "a part's size is a whole number of bytes, and this is {value}", { value: shown(p.bytes) }));
    });

    /* the files */
    const files = isList(manifest.files) ? manifest.files : null;
    if (!files) no("files", "files", localize("case-grammar.casefile.files", "the manifest lists every file of the case file"));
    /** @type {Set<string>} */
    const paths = new Set();
    /** @type {[string, Row[]][]} */
    const noKinds = [];
    const kinds = new Map(noKinds);
    const indices = new Set((parts || []).map((p) => (plain(p) ? p.index : null)));
    (files || []).forEach((f, i) => {
      const at = `files[${i}]`;
      if (!plain(f)) return no(at, "file", localize("case-grammar.casefile.file-shape", "a file is {path, sha256, bytes, part, kind}, and this is {value}", { value: shown(f) }));
      for (const k of Object.keys(f)) if (!CASE_FILE_FILE_FIELDS.includes(k)) no(`${at}.${k}`, "unknown_field", localize("case-grammar.casefile.file-unknown-field", "a file has no field {field}", { field: shown(k) }));
      const entry = caseFileEntryOf(f.path);
      if (!listed(CASE_FILE_KINDS, f.kind)) no(`${at}.kind`, "kind", localize("case-grammar.casefile.file-kind", "a file's kind is one of {kinds}, and this is {value}", { kinds: CASE_FILE_KINDS.join(", "), value: shown(f.kind) }));
      if (listed(lacked, f.kind))
        no(`${at}.kind`, "kind_format", localize("case-grammar.casefile.kind-format", "a {format} case file carries no {kind}: that kind is {kindFormat}'s", { format, kind: f.kind, kindFormat: ownOf(KIND_FORMAT, f.kind) }));
      if (!entry) no(`${at}.path`, "path", localize("case-grammar.casefile.path", "{path} is not a path {format} spells for any file", { path: shown(f.path), format }));
      else if (listed(CASE_FILE_KINDS, f.kind) && entry.kind !== f.kind)
        no(`${at}.path`, "path_kind", localize("case-grammar.casefile.path-kind", "{path} is where a {carried} is carried, and this file says it is a {kind}", { path: shown(f.path), carried: entry.kind, kind: f.kind }));
      if (entry && entry.capture && format !== CASE_FILE_FORMAT_V4)
        no(`${at}.path`, "path_format", localize("case-grammar.casefile.path-format", "{path} states a capture in its path, which only {v4} spells, and this manifest is {format}", { path: shown(f.path), v4: CASE_FILE_FORMAT_V4, format }));
      if (typeof f.path === "string") {
        if (paths.has(f.path)) no(`${at}.path`, "path_twice", localize("case-grammar.casefile.path-twice", "{path} is listed twice", { path: shown(f.path) }));
        paths.add(f.path);
      }
      if (typeof f.sha256 !== "string" || !HEX64.test(f.sha256)) no(`${at}.sha256`, "sha256", localize("case-grammar.casefile.file-sha256", "a file's SHA-256 is 64 lower-case hex digits, and this is {value}", { value: shown(f.sha256) }));
      else if (entry && entry.input && f.sha256 !== entry.input)
        no(`${at}.sha256`, "input_sha", localize("case-grammar.casefile.input-sha", "a calculation's input is named by its SHA-256, and {path} is listed with another", { path: shown(f.path) }));
      else if (entry && entry.archive && f.sha256 !== entry.archive)
        no(`${at}.sha256`, "archive_sha", localize("case-grammar.casefile.archive-sha", "an archive is named by its SHA-256, and {path} is listed with another", { path: shown(f.path) }));
      if (typeof f.bytes !== "number" || !Number.isSafeInteger(f.bytes) || f.bytes < 0) no(`${at}.bytes`, "bytes", localize("case-grammar.casefile.file-bytes", "a file's size is a whole number of bytes, and this is {value}", { value: shown(f.bytes) }));
      if (!indices.has(f.part) || f.part == null) no(`${at}.part`, "part", localize("case-grammar.casefile.file-part", "a file is in one of the parts listed, and this one names {value}", { value: shown(f.part) }));
      const kind = f.kind;
      if (typeof kind === "string" && CASE_FILE_KINDS.includes(kind)) kinds.set(kind, [...(kinds.get(kind) || []), f]);
    });
    if (files && manifest.format === CASE_FILE_FORMAT_V4 && !files.some((f) => plain(f) && caseFileEntryOf(f.path)?.capture))
      no("format", "format_unused", localize("case-grammar.casefile.format-unused", "a {format} case file carries at least one file under its row's capture, and this one lists none", { format: CASE_FILE_FORMAT_V4 }));
    if (files) for (let i = 1; i < files.length; i++) {
      const before = files[i - 1];
      const here = files[i];
      if (plain(before) && plain(here) && typeof before.path === "string" && typeof here.path === "string"
          && before.path > here.path) {
        no(`files[${i}]`, "file_order", localize("case-grammar.casefile.file-order", "the files are listed in path order"));
        break;
      }
    }
    if (files) for (const kind of CASE_FILE_SINGLE_KINDS) {
      const n = (kinds.get(kind) || []).length;
      if (n !== 1) no("files", kind, localize("case-grammar.casefile.single-kind", "a case file carries exactly one {kind}, and this one lists {count}", { kind, count: n }));
    }
    if (files) for (const kind of CASE_FILE_OPTIONAL_SINGLE_KINDS) {
      const n = (kinds.get(kind) || []).length;
      if (n > 1) no("files", kind, localize("case-grammar.casefile.optional-single-kind", "a case file carries at most one {kind}, and this one lists {count}", { kind, count: n }));
    }
    /* K2004: an archive or a container record belongs to a carried member document's chain, so its ref carries one */
    if (files) {
      const documents = new Set((kinds.get("document") || []).map((f) => caseFileEntryOf(f.path)?.ref).filter(Boolean));
      (files || []).forEach((f, i) => {
        if (!plain(f) || !owns(CHAIN_DIRS, f.kind)) return;
        const entry = caseFileEntryOf(f.path);
        if (entry && entry.kind === f.kind && !documents.has(entry.ref))
          no(`files[${i}].path`, "chain_without_document", localize("case-grammar.casefile.chain-without-document", "{path} is a {kind} under {ref}, and the case file carries no document under that ref", { path: shown(f.path), kind: f.kind, ref: shown(entry.ref) }));
      });
    }
    /* T37 (N757), T39 (N806): a material carried as its copy, judged against the case document's rows when they are handed.
       G50: under `/4` by the row (ref, capture) where a path states a capture; every other format as it always was */
    const rows = isObject(given) && isList(given.materials) ? given.materials : null;
    if (files && rows) {
      const v4 = format === CASE_FILE_FORMAT_V4;
      /** @type {(v: unknown) => string | null} */
      const lower = (v) => (typeof v === "string" ? v.toLowerCase() : null);
      /** @type {[string, Row[]][]} */
      const noRows = [];
      const ofRef = new Map(noRows);
      /** @type {[string, {copy: unknown, sha: string | null}[]][]} */
      const noCopies = [];
      const copies = new Map(noCopies);
      for (const r of rows) if (plain(r) && typeof r.ref === "string") {
        ofRef.set(r.ref, [...(ofRef.get(r.ref) || []), r]);
        if (plain(r.obscured)) copies.set(r.ref, [...(copies.get(r.ref) || []), { copy: r.obscured.copy, sha: lower(r.sha) }]);
      }
      /** @type {Set<string>} */
      const carried = new Set();
      files.forEach((f, i) => {
        if (!plain(f)) return;
        const entry = caseFileEntryOf(f.path);
        if (!entry || entry.kind !== f.kind || !entry.ref) return;
        const capture = v4 ? entry.capture : undefined;
        const mine = ofRef.get(entry.ref) || [];
        if (v4 && owns(MATERIAL_FILES, f.kind)) {
          if (capture) {
            if (!mine.some((r) => lower(r.sha) === capture))
              no(`files[${i}].path`, "capture_unnamed", localize("case-grammar.casefile.capture-unnamed", "{path} is under the capture {capture}, and no row of the case document's materials states that capture under {ref}", { path: shown(f.path), capture: shown(capture), ref: shown(entry.ref) }));
            if (mine.length === 1)
              no(`files[${i}].path`, "capture_needless", localize("case-grammar.casefile.capture-needless", "{path} is under a capture, and the case document's materials state {ref} on one row only", { path: shown(f.path), ref: shown(entry.ref) }));
          } else if (mine.length > 1)
            no(`files[${i}].path`, "capture_missing", localize("case-grammar.casefile.capture-missing", "{path} is the one path of {ref}, which {count} rows of the case document's materials state, so each of their files is under its row's capture", { path: shown(f.path), ref: shown(entry.ref), count: mine.length }));
        }
        if (f.kind === "obscured") {
          const named = capture ? mine.some((r) => lower(r.sha) === capture && plain(r.obscured) && r.obscured.copy === f.sha256)
            : (copies.get(entry.ref) || []).some((c) => c.copy === f.sha256);
          if (named) carried.add(capture ? `${entry.ref} ${capture} ${f.sha256}` : `${entry.ref} ${f.sha256}`);
          else no(`files[${i}]`, "obscured_unnamed", localize("case-grammar.casefile.obscured-unnamed", "{path} is a copy carried in its original's place, and no row of the case document's materials names a copy at {sha} under {ref}", { path: shown(f.path), sha: shown(f.sha256), ref: shown(entry.ref) }));
          if (capture && named) carried.add(`${entry.ref} ${f.sha256}`);
        } else if (listed(CASE_FILE_ORIGINAL_KINDS, f.kind)
            && (!v4 ? copies.has(entry.ref)
              : capture ? mine.some((r) => lower(r.sha) === capture && plain(r.obscured))
              : mine.length > 0 && mine.every((r) => plain(r.obscured))))
          no(`files[${i}]`, "original_carried", localize("case-grammar.casefile.original-carried", "{path} is a {kind} under {ref}, whose material the case carries as its copy: the original never travels", { path: shown(f.path), kind: f.kind, ref: shown(entry.ref) }));
      });
      for (const [ref, list] of copies) for (const { copy, sha } of list)
        if (!carried.has(v4 && (ofRef.get(ref) || []).length > 1 ? `${ref} ${sha} ${copy}` : `${ref} ${copy}`))
          no("files", "obscured_copy_missing", localize("case-grammar.casefile.obscured-copy-missing", "the case document carries {ref} as its copy at {sha}, and the case file lists no obscured file under that ref at that SHA-256", { ref: shown(ref), sha: shown(copy) }));
    }
    const doc = (kinds.get("case_document") || [])[0];
    if (doc && typeof manifest.case_document_sha === "string" && doc.sha256 !== manifest.case_document_sha)
      no("case_document_sha", "case_document_sha", localize("case-grammar.casefile.case-document-sha", "the case document's SHA-256 is the one its file is listed with"));

    /* each part's fingerprint and size, from its files */
    if (files) (parts || []).forEach((p, i) => {
      if (!plain(p) || p.index !== i + 1) return;
      const mine = files.filter((f) => plain(f) && f.part === p.index);
      if (!mine.length) return no(`parts[${i}]`, "part_empty", localize("case-grammar.casefile.part-empty", "part {index} carries no file", { index: p.index }));
      const d = casePartDigest(files, p.index);
      if (p.sha256 !== d.sha256) no(`parts[${i}].sha256`, "part_sha256", localize("case-grammar.casefile.part-sha256-differs", "part {index}'s SHA-256 is not the one its files give", { index: p.index }));
      if (p.bytes !== d.bytes) no(`parts[${i}].bytes`, "part_bytes", localize("case-grammar.casefile.part-bytes-differs", "part {index}'s size is not the sum of its files' sizes", { index: p.index }));
    });
  } catch {
    no("manifest", "unreadable", localize("case-grammar.casefile.unreadable", "the manifest could not be read whole"));
  }
  return out;
}
