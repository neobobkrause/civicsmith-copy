/* case-import over the modules it uses, the real ones where a test needs their behaviour (record-core, membership,
   strength, accepted-work), on a real SQLite database (node:sqlite) standing in for a Durable Object's
   storage, answering as workerd's does (a cursor). Members are rows of membership's own table, as its acts would leave
   them; this group's default bar is a row of strength's own table, as `strengthBarSet` leaves it.

   A case file is built here as `public-read` R6 makes one: each part a stored ZIP with the manifest at its root and each
   file at its path, the files a case document (front matter stating its lens and bar), each finding's published bytes
   (with `published_strength`) and any documents. Two neighbours are stand-ins the test controls:
   - `case-checker.checkCaseFile` (its R1): it answers, for each finding the test scripts, its role, result, what is
     missing and what differs, and its recomputed pair; a document supplied later whose SHA-256 a missing entry names
     fills that gap (its R9). It records each call.
   - `reevaluation.acceptanceWithdrawn` (its R31) and `citedCaseMoved` (its R33): recorders, which can be made to throw.
   - R23's importer's lens: `bias.statementInForce` (its R49) and `case-checker`'s synchronous re-weighing under a
     reader lens (its R23), each scripted through `w.lens`; the applications are case-grammar's own reading (its R24).
   Every test drives `case-import` at its interface. */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { strengthOf } from "../../../src/strength/index.mjs";
import { strengthOfNoId } from "../strength/fixtures.mjs";
import { acceptedWorkOf } from "../../../src/accepted-work/index.mjs";
import { caseImportOf, caseImportOps, CASE_IMPORT_CHECKS } from "../../../src/case-import/index.mjs";
import { readCaseFile } from "../../../src/case-checker/index.mjs";
import { canonicalJson } from "../../../src/record-grammar/json.mjs";
import { caseFilePath, casePartDigest, CASE_FILE_FORMAT, CASE_FILE_MANIFEST_PATH, CALCULATION_FIELDS, biasApplicationsLines,
         biasApplicationsOf, lensBlockLines } from "../../../src/case-grammar/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/frontmatter.mjs";
/** @import { CaseImport, CaseImportOpsTable, Refusal, ImportAnswer, CompleteAnswer, ImportedCases, ImportedCaseAnswer, Accepted, Withdrawn, Flagged,
 *            Cleared, Watched, Unwatched, RegradeAnswer, RerunStarted, RerunPaired, RerunReadAnswer } from "../../../src/case-import/index.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { BarOfAnswer, StrengthAnswer } from "../../../src/strength/index.mjs" */
/** @import { StatementInForce } from "../../../src/bias/index.mjs" */
/** @import { AcceptedWorkService } from "../../../src/accepted-work/index.mjs" */
/** @import { CaseImportHost } from "../../../src/case-import/index.mjs" */

/** A value as a test reads it, member by member. @typedef {Readonly<Record<string, unknown>>} Obj */
/** @param {unknown} v @returns {v is Obj} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** A row as the stand-in storage hands it back, as a test reads it. @typedef {Readonly<Record<string, unknown>>} StoredRow */
/** The stand-in storage's cursor, as workerd's. @typedef {{toArray(): StoredRow[], one(): StoredRow}} Cursor */
/** The stand-in storage, as a test reads it. @typedef {{db: DatabaseSync, sql: {exec(q: string, ...args: unknown[]): Cursor}}} Storage */

/* as workerd binds: an ArrayBuffer is a BLOB (node:sqlite takes it as a typed array), and a BLOB reads back as an
   ArrayBuffer */
/** @param {unknown} v @returns {null | number | bigint | string | Uint8Array} */
const bind = (v) => {
  const b = v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v instanceof ArrayBuffer ? new Uint8Array(v) : v;
  if (b === null || typeof b === "number" || typeof b === "bigint" || typeof b === "string" || b instanceof Uint8Array) return b;
  throw new TypeError("Provided value cannot be bound to SQLite parameter");
};
/* The stand-in storage's rows are left unstated (ARCH's decision "A conversion leaves unstated what a provider cannot yet
   take"): a BLOB reads back as an ArrayBuffer, as workerd's does, which the rows content and provenance state (their
   SqlValue) leave out, so stating them here would refuse the host every real module below is reached on. */
const unbind = (r) => { for (const k of Object.keys(r)) if (r[k] instanceof Uint8Array) r[k] = r[k].buffer.slice(r[k].byteOffset, r[k].byteOffset + r[k].byteLength); return r; };
function cursor(rows) {
  let i = 0;
  const c = {
    next() { return i < rows.length ? { done: false, value: rows[i++] } : { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() { const rest = c.toArray(); if (rest.length !== 1) throw new Error(`Expected exactly one result, got ${rest.length}`); return rest[0]; },
  };
  return c;
}
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = { exec(q, ...args) {
    const st = db.prepare(q);
    return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => unbind({ ...r })) : (st.run(...args.map(bind)), []));
  } };
  return { db, sql, transactionSync(fn) {
    const sp = `sp${n++}`;
    db.exec(`SAVEPOINT ${sp}`);
    try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
    catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
  } };
}

/** @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const MACHINE = "class:ai";
export const SLUG = "home-group";
export const SOURCE = "source-group";
export const CASE = "CASE-2026-0101";
export const NOW = Date.parse("2026-10-03T12:00:00Z");
export const LENS = "a1".repeat(32);
export const OTHER_LENS = "b2".repeat(32);
export const F1 = "INQ-2026-0001-transfers";
export const F2 = "INQ-2026-0002-contracts";
export const F3 = "INQ-2026-0003-payroll";
/** @param {string | Uint8Array} b @returns {string} */
export const sha = (b) => createHash("sha256").update(b).digest("hex");
const enc = new TextEncoder();
/** @param {string} s @returns {Uint8Array} */
export const bytes = (s) => enc.encode(s);

/* ---------------------------------------------------------------- a stored ZIP, as public-read R6 writes a part */

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
/** @param {Uint8Array} b */
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = Number(CRC[(c ^ x) & 0xff]) ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** A stored (uncompressed) ZIP of `entries` `[{name, bytes}]`, fixed timestamps.
 *  @param {{name: string, bytes: Uint8Array}[]} entries @returns {Uint8Array} */
export function zip(entries) {
  /** @type {Uint8Array[]} */
  const locals = [];
  /** @type {Uint8Array[]} */
  const centrals = [];
  let at = 0;
  for (const e of entries) {
    const name = enc.encode(e.name), data = e.bytes, crc = crc32(data);
    const l = new DataView(new ArrayBuffer(30));
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(8, 0, true); l.setUint16(10, 0, true);
    l.setUint16(12, 0x21, true); l.setUint32(14, crc, true); l.setUint32(18, data.length, true); l.setUint32(22, data.length, true);
    l.setUint16(26, name.length, true); l.setUint16(28, 0, true);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(10, 0, true);
    c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, at, true);
    locals.push(new Uint8Array(l.buffer), name, data);
    centrals.push(new Uint8Array(c.buffer), name);
    at += 30 + name.length + data.length;
  }
  const cdSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, at, true);
  const all = [...locals, ...centrals, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, b) => n + b.length, 0));
  let p = 0;
  for (const b of all) { out.set(b, p); p += b.length; }
  return out;
}

/* ---------------------------------------------------------------- a case file */

/** A finding's published bytes: its id and its frozen per-axis pair.
 *  @param {string} id @param {Record<string, string | null>} [pair] @param {string | null} [title] @returns {string} */
export function findingText(id, pair = { capture: "B", connection: "C" }, title = null) {
  return ["---", `id: ${id}`, "object_type: inquiry", ...(title ? [`title: ${JSON.stringify(title)}`] : []), "published_strength:",
          ...Object.entries(pair).flatMap(([axis, g]) => [`  - axis: ${axis}`, `    state: ${g ? "graded" : "unrated"}`, `    grade: ${g ?? "null"}`]),
          "---", "", `# ${id}`, ""].join("\n");
}
/** What a case document is written from. @typedef {{case?: string, edition?: number, lens?: string | null, bar?: {capture?: string | null, connection?: string | null} | null | undefined, note?: string, calcs?: Obj[] | null, apps?: unknown, printedLens?: unknown, scope?: string | null}} CaseDocArgs */
/** The case document: its lens (`bias_manifest.statements_sha`) and the source's bar (`required_strength`).
 *  @param {CaseDocArgs} [args] @returns {string} */
export function caseDocText({ case: caseId = CASE, edition = 1, lens = LENS, bar = { capture: "B", connection: "B" }, note = "",
                              calcs = null, apps = null, printedLens = null, scope = null } = {}) {
  return ["---", "format: bio-case-document/6", `case_id: ${caseId}`, `case_edition: ${edition}`,
          ...(scope === null ? [] : [`case_scope: ${JSON.stringify(scope)}`]), "bias_manifest:",
          `  in_force: ${lens ? "true" : "false"}`, `  statements_sha: ${lens ?? "null"}`, "required_strength:",
          `  declared: ${bar ? "true" : "false"}`, `  capture: ${bar?.capture ?? "null"}`, `  connection: ${bar?.connection ?? "null"}`,
          ...(calcs ? calculationsBlock(calcs) : []),
          ...(apps ? biasApplicationsLines(apps) : []),
          ...(printedLens ? lensBlockLines(printedLens) : []),
          "---", "", `# Case ${caseId}`, note, ""].join("\n");
}

/** `case-grammar` R18's `calculations:` block as a document carries it, each value its canonical JSON in one quoted value
 *  (`case-grammar`'s one spelling, written field by field here so a test can state a row the writer would not: a forged
 *  key or value).
 *  @param {Obj[]} rows @returns {string[]} */
export function calculationsBlock(rows) {
  /** @param {unknown} v */
  const exact = (v) => (v === null || v === undefined ? "null" : `'${String(canonicalJson(v)).replace(/'/g, "\\u0027")}'`);
  return ["calculations:", ...rows.flatMap((r) => CALCULATION_FIELDS.map((f, i) => `${i ? "   " : "  -"} ${f}: ${exact(r[f])}`))];
}

/** A file of a case file as built. @typedef {{path: string, kind: string, bytes: Uint8Array, listedAs?: Uint8Array | string}} BuiltFile */
/** What a case file is built from.
 *  @typedef {{group?: string, case?: string, edition?: number, lens?: string | null, bar?: {capture?: string | null, connection?: string | null} | null, note?: string, findings?: string[], pairs?: Record<string, Record<string, string | null>>, titles?: Record<string, string>, documents?: {name: string, bytes: Uint8Array}[], split?: boolean, manifestExtra?: Obj, calcs?: Obj[] | null, calcInputs?: {calc?: string, bytes: Uint8Array, listedAs?: Uint8Array | string}[], apps?: unknown, printedLens?: unknown, scope?: string | null}} CaseFileArgs */
/** A case file as built: its parts, its manifest, its files and its manifest's SHA-256.
 *  @typedef {{parts: Uint8Array[], manifest: Record<string, unknown> & {files: {path: string, sha256: string, bytes: number, part: number, kind: string}[]}, files: BuiltFile[], manifestSha: string}} CaseFileBuilt */
/** A carried calculation input's path (`case-grammar` R13's `calculation` kind: `calculations/<calc>/inputs/<sha256>`).
 *  @param {string} calc @param {string} hash @returns {{path: string, kind: "calculation"}} */
export function calcInputAt(calc, hash) {
  return { path: pathOf("calculation", [calc, hash]), kind: "calculation" };
}
/** A path `case-grammar` spells (its R13); a kind it spells none for is a fault of the test.
 *  @param {string} kind @param {unknown} [key] @returns {string} */
function pathOf(kind, key) {
  const p = caseFilePath(kind, key);
  if (p === null) throw new Error(`case-grammar spells no path for ${kind}`);
  return p;
}

/** A case file's parts, as `public-read` R23 writes one (`case-grammar` R13: `caseFilePath` paths, files in path order,
 *  `casePartDigest` per part, parts numbered from 1): `{parts, manifest, files, manifestSha}`. `split` puts the case
 *  document and its signature in part 1 and each other file in a part of its own. A document is a material, carried
 *  at `materials/<name>/document`.
 *  @param {CaseFileArgs} [args] @returns {CaseFileBuilt} */
export function caseFile({ group = SOURCE, case: caseId = CASE, edition = 1, lens = LENS, bar, note = "", findings = [F1, F2, F3],
                           pairs = {}, titles = {}, documents = [], split = false, manifestExtra = {}, calcs = null, calcInputs = [], apps = null, printedLens = null, scope = null } = {}) {
  /** @param {string} kind @param {unknown} [key] */
  const at = (kind, key) => pathOf(kind, key);
  /** @type {BuiltFile[]} */
  const files = [
    { path: at("case_document"), kind: "case_document", bytes: bytes(caseDocText({ case: caseId, edition, lens, bar, note, calcs, apps, printedLens, scope })) },
    { path: at("case_signature"), kind: "case_signature", bytes: bytes(`-----BEGIN SSH SIGNATURE-----\n${caseId}/${edition}\n`) },
    { path: at("complete_edition"), kind: "complete_edition", bytes: bytes(`<!doctype html><title>${caseId}</title>`) },
    ...findings.map((id) => ({ path: at("finding", id), kind: "finding", bytes: bytes(findingText(id, pairs[id], titles[id] ?? null)) })),
    ...documents.map((d) => ({ path: at("document", d.name), kind: "document", bytes: d.bytes })),
    ...calcInputs.map((d) => ({ ...calcInputAt(d.calc ?? "CALC-2026-0007", sha(d.listedAs ?? d.bytes)), bytes: d.bytes,
                                ...(d.listedAs ? { listedAs: d.listedAs } : {}) })),
  ].sort((a, b) => (a.path < b.path ? -1 : 1));
  const rest = files.filter((x) => x.kind !== "case_document" && x.kind !== "case_signature");
  /** @param {BuiltFile} f */
  const partOf = (f) => (!split || !rest.includes(f) ? 1 : 2 + rest.indexOf(f));
  /* `listedAs`: bytes the manifest states for a file, standing for a file carried with other bytes than its hash */
  const rows = files.map((f) => ({ path: f.path, sha256: f.listedAs ? sha(f.listedAs) : sha(f.bytes), bytes: f.bytes.length, part: partOf(f), kind: f.kind }));
  const count = Math.max(...rows.map((r) => r.part));
  const manifest = { format: CASE_FILE_FORMAT, group, case: caseId, edition,
                     case_document_sha: rows.find((r) => r.kind === "case_document")?.sha256 ?? "",
                     keys: [{ key: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOfixturekey", fingerprint: `SHA256:${"k".repeat(43)}` }],
                     parts: Array.from({ length: count }, (_, i) => ({ index: i + 1, ...casePartDigest(rows, i + 1) })),
                     files: rows, ...manifestExtra };
  const mBytes = bytes(String(canonicalJson(manifest)));
  const parts = Array.from({ length: count }, (_, i) => zip([{ name: CASE_FILE_MANIFEST_PATH, bytes: mBytes },
    ...files.filter((f) => partOf(f) === i + 1).map((f) => ({ name: f.path, bytes: f.bytes }))]));
  return { parts, manifest, files, manifestSha: sha(String(canonicalJson(manifest))) };
}

/* ---------------------------------------------------------------- the world */

/** A finding's scripted answer from the checker stand-in. @typedef {{role?: string | null, result: string, missing?: {sha: string, readonly [field: string]: unknown}[], differs?: unknown[], pair?: unknown}} Scripted */
/** The checker stand-in's controls and record. @typedef {{calls: {parts: number, documents: number}[], throws: boolean, statement: string, signature: boolean, versions: Obj, calculations: unknown[] | null}} Checker */
/** The lens stand-ins' controls and record.
 *  @typedef {{inForce: Map<string, boolean | null>, sha: string, asked: Obj[], reweighed: Obj[], throws: boolean, limit: string, project: Map<string, Obj[] | null | false>, manifestAsked: Obj[], async?: boolean}} LensScript */
/** The reevaluation stand-in's controls and record.
 *  @typedef {{told: Obj[], throws: boolean, moved: {move: Obj}[], movedThrows: boolean, acceptanceWithdrawn(q: {withdrawal: string}): Obj, citedCaseMoved(q: {move: {move: string}}): Obj}} Reeval */
/**
 * The world a test drives case-import in.
 * @typedef {Object} World
 * @property {Storage} st
 * @property {CaseImportHost} host the host every real module of the world is reached on
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {{strengthBarOf: (args?: {group?: unknown, target?: unknown, project?: unknown}) => BarOfAnswer, strengthOf: (bundleId: string | null | undefined) => StrengthAnswer}} strength
 * @property {AcceptedWorkService | {registerAcceptedWork: (module: unknown, fns: unknown) => unknown}} acceptedWork accepted-work itself, or with `minimal` a stand-in for its registration
 * @property {{now: number}} clock
 * @property {Map<string, Scripted>} script
 * @property {Checker} checker
 * @property {Reeval} reeval
 * @property {LensScript} lens
 * @property {Map<string, StrengthAnswer>} pairs
 * @property {Map<string, string[]>} projectFindings
 * @property {(q: string, ...a: unknown[]) => StoredRow[]} rows every row a query answers, as stored
 * @property {(t: string) => number} count
 * @property {(prefix?: string) => Record<string, string>} snapshot every table's rows, for "nothing written", "append-only" and "byte-identical"
 * @property {(id: string, opts?: {role?: string, status?: string}) => void} member
 * @property {(id: string, opts?: {owner?: string | null, joined?: string[], invited?: string[]}) => string} project
 * @property {(project: string, id: string, pair?: Obj | null) => string} ownFinding
 * @property {(id: string, pair: Obj) => void} setPair scripts the pair `strength.strengthOf` answers for a finding
 * @property {(bar?: {capture?: string | null, connection?: string | null}) => void} bar
 * @property {CaseImport} ci
 */

/** A world: the modules case-import uses, on one storage, with the stand-ins the test controls.
 *  @param {{minimal?: boolean, realChecker?: boolean}} [opts] @returns {World} */
export function world({ minimal = false, realChecker = false } = {}) {
  const st = storage();
  const host = { storage: st, env: {} };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now: NOW };
  const record = recordOf(host);
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  /* `minimal`: stand-ins for strength and accepted-work, so record-core's purge meets only tables this world holds */
  /* the producing group is `strength`'s dep (promotion's fact on the plane); accepted-work makes its own promotion */
  const real = minimal ? null : strengthOf(host, { record, membership, producingGroup: () => SLUG });
  /* R31: an own finding's pair (`strength.strengthOf`), as the test scripts it; and the project's findings
     (`basis-versions.projectQuestions`, its R41) */
  /** @type {Map<string, StrengthAnswer>} */
  const pairs = new Map();
  const strength = {
    /** @param {{group?: unknown, target?: unknown, project?: unknown}} [args] @returns {BarOfAnswer} */
    strengthBarOf: (args) => (real ? real.strengthBarOf(args)
      : { ok: true, group: SLUG, bar: null, seeds_new_projects: true, detail: null }),
    /** @param {string | null | undefined} id @returns {StrengthAnswer} */
    strengthOf: (id) => pairs.get(id ?? "") ?? (real ? real.strengthOf(id) : strengthOfNoId()),
  };
  /** @type {Map<string, string[]>} */
  const projectFindings = new Map();
  const basisVersions = { projectQuestions: (/** @type {{project?: unknown}} */ { project } = {}) => ({
    items: (projectFindings.get(String(project)) ?? []).map((inquiry) => ({ inquiry, legs: false, stance: "none" })), cursor: null }) };
  const acceptedWork = minimal ? { registerAcceptedWork: (/** @type {unknown} */ module) => ({ ok: true, module }) }
    : acceptedWorkOf(host, { record });
  /* case-checker's checkCaseFile, scripted per finding */
  /** @type {Map<string, Scripted>} */
  const script = new Map();
  /** @type {Checker} */
  const checker = { calls: [], throws: false, statement: "Recreating shows the case intact and consistent, not true.",
                    signature: true, versions: { grading_versions: ["g1"], checks_version: "1.55.0" },
                    /* its R20's per-calculation answers, when the test scripts them */
                    calculations: null };
  /* as case-checker answers: a promise (its signatures are verified by WebCrypto) */
  /** @param {{parts: (Uint8Array | null)[], documents: Uint8Array[]}} args */
  const checkCaseFile = async ({ parts, documents = [] }) => {
    checker.calls.push({ parts: parts.length, documents: documents.length });
    if (checker.throws) throw new Error("checker down");
    const read = readCaseFile(parts);
    const given = new Set(documents.map((d) => sha(d)));
    const m = isObj(read.manifest) ? read.manifest : {};
    const ids = (isList(m.files) ? m.files : []).filter((f) => isObj(f) && f.kind === "finding").map((f) => String(isObj(f) ? f.path : "").split("/")[1]);
    return {
      format: m.format ?? null, case: m.case ?? null, edition: m.edition ?? null, group: m.group ?? null,
      checker: checker.versions, integrity: { departures: [] }, signatures: { case: { verified: checker.signature } },
      publication_checks: { findings: [] }, complete_edition: { equal: true }, statement: checker.statement,
      ...(checker.calculations ? { calculations: checker.calculations } : {}),
      findings: ids.map((id) => {
        const s = script.get(String(id)) || { role: "load_bearing", result: "recreated", pair: { capture: { state: "graded", grade: "B" },
                                                                                                   connection: { state: "graded", grade: "C" } } };
        const missing = (s.missing || []).filter((x) => !given.has(x.sha));
        const result = s.result === "recreated_in_part" && !missing.length ? "recreated" : s.result;
        return { finding: id, role: s.role ?? "load_bearing", result, missing, differs: s.differs || [], pair: s.pair ?? null,
                 bar_met: "not_asked" };
      }),
    };
  };
  /* R23: the importer's lens. `bias.statementInForce` (its R49), answering each statement from `lens.inForce` (true,
     false or null; false when unnamed); and, for the scripted checker's world, a stand-in for `case-checker.reweigh`
     (its R23), answering as it answers (`findings[{finding, pair, bar_met, lens_changes}]`, `lens_statement`): each
     application the case document carries (read by `case-grammar`'s `biasApplicationsOf`, its R24) whose statement the
     reader lens does not name is reversed and named under `lens_changes` (the stand-in's convention: a reversed
     `grade_lowered` restores the capture axis to `from`; any other effect leaves the pair). With `realChecker`, the real
     `reweigh` re-weighs. Each records its calls. */
  /** @type {LensScript} */
  const lens = { inForce: new Map(), sha: "c3".repeat(32), asked: [], reweighed: [], throws: false, limit: "The checker's limit.",
                 /* R31: a project's effective lens (`bias.biasManifest` at project scope): its statements, false for no manifest
                    in force, null for undetermined */
                 project: new Map(), manifestAsked: [] };
  const bias = { statementInForce(/** @type {{statement?: unknown, scope?: unknown, viewer?: unknown}} */ { statement, scope, viewer } = {}) {
    lens.asked.push({ statement, scope, viewer });
    const id = typeof statement === "string" ? statement : null;
    const v = id !== null && lens.inForce.has(id) ? lens.inForce.get(id) ?? null : false;
    /** @type {StatementInForce} */
    const answer = { ok: true, statement: id, scope: { type: "instance", id: "" }, in_force: v, kind: v ? "scrutiny" : null,
             text: v ? `the text of ${statement}` : null, bundle_id: v ? "BIA-home" : null, level: v ? "group" : null, locked: v ? false : null,
             statements_sha: v === null ? null : lens.sha, stated: v === null ? "undetermined" : v ? "in force" : "not in force" };
    return answer;
  },
  biasManifest(/** @type {{scope?: unknown, scopeId?: unknown, viewer?: unknown}} */ { scope, scopeId, viewer } = {}) {
    lens.manifestAsked.push({ scope, scopeId, viewer });
    const id = String(scopeId);
    const m = lens.project.has(id) ? lens.project.get(id) : false;
    if (m === false || m === undefined) return { ok: true, scope, scope_id: scopeId, in_force: false, statements: [], count: 0, total: 0 };
    if (m === null) return { ok: true, scope, scope_id: scopeId, in_force: null, statements: [], count: 0, total: 0 };
    return { ok: true, scope, scope_id: scopeId, in_force: true, statements: m, count: m.length, total: m.length, offset: 0, truncated: false };
  } };
  /** @param {{parts: (Uint8Array | null)[], documents: Uint8Array[], answer: Obj, lens: unknown}} args @returns {unknown} */
  const reweigh = ({ parts, documents = [], answer, lens: reader }) => {
    lens.reweighed.push({ parts: parts.length, documents: documents.length, lens: reader });
    if (lens.throws) throw new Error("re-weighing down");
    if (lens.async) { lens.async = false; const r = reweigh({ parts, documents, answer, lens: reader }); lens.reweighed.pop(); return Promise.resolve(r); }
    const named = typeof reader === "string" ? reader : "reader";
    const statements = isObj(reader) && isList(reader.statements) ? reader.statements : [];
    const held = new Set(named === "reader" ? statements : []);
    const files = readCaseFile(parts).files;
    const doc = (isList(files) ? files : []).find((x) => isObj(x) && x.kind === "case_document");
    const content = isObj(doc) && doc.content instanceof Uint8Array ? doc.content : null;
    const carried = (content && biasApplicationsOf(parseFrontmatter(new TextDecoder().decode(content)).data)) || [];
    return { lens: { name: named, statements: named === "reader" ? statements : null, departure: null, not_applied: [] }, lens_statement: lens.limit,
             findings: (isList(answer.findings) ? answer.findings : []).filter(isObj).map((f) => {
      const pair = isObj(f.pair) ? { ...f.pair } : null;
      /** @type {Obj[]} */
      const changed = [];
      for (const a of named === "as_published" ? [] : carried.filter((x) => x.finding === f.finding && !held.has(x.statement))) {
        if (pair && a.effect === "grade_lowered") pair.capture = { state: "graded", grade: a.from };
        changed.push({ ...a, how: "reversed" });
      }
      return { finding: f.finding, pair: f.pair ? JSON.parse(JSON.stringify(pair)) : null, bar_met: "not_asked", as_published: { pair: f.pair ?? null, bar_met: f.bar_met ?? null },
               lens_changes: changed };
    }) };
  };
  /** @type {Reeval} */
  const reeval = { told: [], throws: false,
    acceptanceWithdrawn(q) { reeval.told.push(q); if (reeval.throws) throw new Error("listeners down");
                             return { ok: true, told: true, kind: "acceptance", withdrawal: q.withdrawal, dependents: 0 }; },
    /* `reevaluation.citedCaseMoved` (its R33): a recorder, which can be made to throw (R18) */
    moved: [], movedThrows: false,
    citedCaseMoved(q) { reeval.moved.push(q); if (reeval.movedThrows) throw new Error("moves listeners down");
                        return { ok: true, told: true, kind: "cited_case_moved", move: q.move.move, dependents: 0 }; } };
  const ci = caseImportOf(host, { record, membership, strength, acceptedWork, reevaluation: reeval,
                                  basisVersions, ...(realChecker ? { bias } : { checkCaseFile, bias, reweigh }),
                                  now: () => clock.now });
  return {
    st, host, record, membership, strength, acceptedWork, clock, script, checker, reeval, lens, pairs, projectFindings, ci,
    rows: (q, ...a) => st.sql.exec(q, ...a).toArray(),
    count: (t) => Number(st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n),
    snapshot(prefix = "") {
      /** @type {Record<string, string>} */
      const out = {};
      for (const r of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' AND name LIKE ? ORDER BY name`, `${prefix}%`).toArray()) {
        const name = String(r.name);
        out[name] = JSON.stringify(st.sql.exec(`SELECT * FROM ${name}`).toArray(), (k, v) => (v instanceof ArrayBuffer ? sha(new Uint8Array(v)) : v));
      }
      return out;
    },
    member(id, { role = "member", status = "active" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, ?, '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role, status);
    },
    /** A project of this group as membership holds it: its bundle and its participants (`owner` owns and has joined; `joined`
     *  have joined; `invited` have only been invited). */
    project(id, { owner = "alice", joined = [], invited = [] } = {}) {
      st.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha)
                   VALUES (?, 'project', ?, ?, 'forming', 't', 't', 'x')`, id, SLUG, `Project ${id}`);
      /** @param {string} m @param {string} state @param {boolean} own */
      const add = (m, state, own) => st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated)
                                                  VALUES (?,?,?,?,'t','t')`, id, m, state, own ? 1 : 0);
      if (owner) add(owner, "joined", true);
      for (const m of joined) add(m, "joined", false);
      for (const m of invited) add(m, "invited", false);
      projectFindings.set(id, []);
      return id;
    },
    /** A finding (an inquiry bundle) of a project, with the pair `strength.strengthOf` answers for it (null: none scripted). */
    ownFinding(project, id, pair = null) {
      st.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, project)
                   VALUES (?, 'inquiry', ?, ?, 'open', 't', 't', 'x', ?)`, id, SLUG, `Question ${id}`, project);
      projectFindings.get(project)?.push(id);
      if (pair) pairs.set(id, /** @type {StrengthAnswer} */ ({ ok: true, bundleId: id, ...pair }));
      return id;
    },
    setPair(id, pair) { pairs.set(id, /** @type {StrengthAnswer} */ ({ ...pair })); },
    /** This group's default bar, as `strengthBarSet` leaves it. */
    bar({ capture = null, connection = null } = {}) {
      st.sql.exec(`INSERT OR REPLACE INTO group_strength_bar (group_id, capture, connection, author, at, reason) VALUES (?,?,?,?,?,?)`,
                  SLUG, capture, connection, "member:alice", "2026-10-01T00:00:00Z", "the team's standard");
    },
  };
}

/** The world's accepted-work, its own (not `minimal`'s stand-in). @param {World} w @returns {AcceptedWorkService} */
export function acceptedWorkIn(w) {
  const aw = w.acceptedWork;
  assert.ok("acceptedFinding" in aw, "a world made with accepted-work, not minimal");
  return aw;
}

/** The common world: alice and bob active members, carol revoked, dave invited (not yet active).
 *  @param {{minimal?: boolean, realChecker?: boolean}} [opts] @returns {World} */
export function seeded(opts) {
  const w = world(opts);
  w.member("alice");
  w.member("bob");
  w.member("carol", { status: "revoked" });
  w.member("dave", { status: "invited" });
  return w;
}

/** Imports a case file as alice (or `who`).
 *  @param {World} w @param {CaseFileBuilt} [file] @param {string} [who] @returns {Promise<ImportAnswer>} */
export function imp(w, file = caseFile(), who = "alice") {
  return w.ci.importCaseFile({ parts: file.parts, by: V(who), viewer: V(who) });
}

/** A refusal of this module's own: its code, its row and its translation (R14).
 *  @param {unknown} r @param {keyof typeof CASE_IMPORT_CHECKS} code @returns {asserts r is Refusal} */
export function rowOk(r, code) {
  assert.ok(isObj(r), String(r));
  assert.equal(r.ok, false, JSON.stringify(r).slice(0, 300));
  assert.equal(r.reason, code);
  assert.equal(r.code, code);
  assert.equal(r.check, CASE_IMPORT_CHECKS[code].check);
  assert.equal(r.translation, CASE_IMPORT_CHECKS[code].translation);
}
/* Refused with nothing written anywhere; then the control, accepted. */
/** @param {World} w @param {() => unknown} bad @param {() => unknown} good @param {keyof typeof CASE_IMPORT_CHECKS} code @returns {Promise<Refusal>} */
export async function refusedThenAccepted(w, bad, good, code) {
  const before = w.snapshot();
  const r = await bad();
  rowOk(r, code);
  assert.deepEqual(w.snapshot(), before, `${code}: nothing written`);
  const ok = await good();
  assert.ok(isObj(ok));
  assert.equal(ok.ok, true, `${code}'s control: ${JSON.stringify(ok).slice(0, 300)}`);
  return r;
}

/** The op as the door runs it (`caseImportOps`): the stamps `viewer` and `by` in the query, every other field in the body. */
/** @param {World} w @param {keyof CaseImportOpsTable} op @param {{viewer?: string | null, by?: string | null, readonly [field: string]: unknown}} [given]
 *  @returns {Promise<ImportAnswer> | Promise<CompleteAnswer> | ImportedCases | ImportedCaseAnswer | Refusal | Accepted | Withdrawn | Flagged | Cleared | Watched
 *            | Unwatched | RegradeAnswer | RerunStarted | RerunPaired | RerunReadAnswer} */
export function door(w, op, { viewer = null, by = null, ...fields } = {}) {
  const q = new URLSearchParams();
  if (viewer !== null) q.set("viewer", viewer);
  if (by !== null) q.set("by", by);
  return caseImportOps(w.ci, new URL(`http://x/?${q}`), fields)[op]();
}
