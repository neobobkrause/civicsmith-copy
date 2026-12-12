/* public-read — THE CASE FILE (requirements: `build/requirements/public-read.md` R5, R6, R23, R24; `case-grammar` R13, R14,
 * R17; DEC-112 (2), (3); Publication §5C; K1315, K1316). What a published case edition carries so that anybody can check
 * it, and recreate its findings, without this instance: the signed case document and its signature, the complete
 * edition, each finding's published bytes, signature, grading facts and passages, every included material whole with its
 * extracted text, each material carried only as its copy (a photo's, or a member document's cleaned copy) as that
 * copy (never its original), the attestations, each calculation with every input it names, and the signing keys. Built once, by the Worker's assembly (`assembleCaseContainer`,
 * `../publication/worker.mjs`), from what the published projection holds (`PublicRead.caseFileFacts`) and the published
 * bucket; served part by part (`op=publishedbytes&sha256=<manifest>&format=zip&part=<n>`).
 *
 * THE FORMAT IS `case-grammar`'s (its R13, `CASE_FILE_FORMAT`; a stored `bio-case-file/1`, `/2` or `/3` is served as written): every path is `caseFilePath`'s, the manifest is
 * `CASE_FILE_MANIFEST_PATH` at each part's root, the files are listed in path order and each part's digest is
 * `casePartDigest`'s; this file writes the format and decides nothing it states. A `ref` on two or more rows of the case document
 * names each of its files by the row's capture (`materials/<ref>/<sha>/<leaf>`), and a case file with such a path states
 * `bio-case-file/4` (G50; `caseFileFormatFor`); every other keeps `/3`. What is this module's (K1315, reported):
 * each file sits at its path directly under the part's root; an attestation is named `<n>-<by_kind>.json` under its
 * material's ref, `n` its place among that material's rows; a key is written on one line as `<type> <base64>`.
 *
 * PARTS (R5, R23). Each part is a stored ZIP (`../container.mjs`, the plane's one serialiser) carrying the same
 * manifest at its root; files go into parts in manifest order and a new part opens before a file that would take the
 * part past the bound (64 MiB, R5). A file larger than the bound sits alone in its part, which then answers
 * `CONTAINER_TOO_LARGE` (C-98.7) at the zip while the file is still served by its own hash: a case file is never refused
 * for its size and nothing is left out. */

import { word, localize } from "../setup-words/index.mjs";
import { canonicalJson } from "../record-grammar/index.mjs";
import { CASE_FILE_FORMAT, CASE_FILE_FORMATS_ACCEPTED, CASE_FILE_MANIFEST_PATH, caseFilePath, caseFileEntryOf, casePartDigest, completeEditionOf,
         calculationFileText, provOf } from "../case-grammar/index.mjs";
import * as grammar from "../case-grammar/index.mjs";
import { CONTAINER_MAX_BYTES } from "../container.mjs";
/** @import { SqlValue } from "../record-core/index.mjs" */

/**
 * One call's outcome in a window (`inWindow`): its answer, or what it threw.
 * @template R
 * @typedef {{status: "fulfilled", value: R} | {status: "rejected", reason: unknown}} Settled
 */
/**
 * One file of a case file as it is gathered: its path (null where the format cannot spell one), its kind, its hash and
 * size, and its bytes.
 * @typedef {Object} CaseFileFile
 * @property {string | null} path
 * @property {string} kind
 * @property {string} sha256
 * @property {number} bytes
 * @property {Uint8Array} content
 */
/**
 * One included material, obscured copy, attestation or calculation input the case file names unheld: the ref it is
 * listed under, the digest it was asked at, what it is, and, where it is by design, why.
 * @typedef {Object} CaseFileUnheld
 * @property {unknown} ref
 * @property {unknown} sha
 * @property {unknown} what
 * @property {string} [why]
 * @property {true} [unspellable]
 * @property {true} [unregistered]
 */
/**
 * `buildCaseFile`'s statement that it built nothing (`CASE_FILE_NOT_ASSEMBLED`), naming what it could not read: the
 * signed document's digest (`sha256`), a finding's part (`finding`, `sha256`), or the kinds of the files whose paths the
 * format cannot spell (`kinds`).
 * @typedef {Object} CaseFileNotAssembled
 * @property {false} ok
 * @property {"CASE_FILE_NOT_ASSEMBLED"} reason
 * @property {string} cause
 * @property {string} detail
 * @property {unknown} [sha256]
 * @property {unknown} [finding]
 * @property {string[]} [kinds]
 */
/**
 * One part of a case file as `containerEntries` reads it (`../container.mjs`): the part's files, each at its path under
 * the part's own root, with the manifest at that root.
 * @typedef {Object} CaseFilePart
 * @property {unknown} case the manifest's `case`, as it stands there
 * @property {{root: string, manifest_at: string, parts_at: string}} layout
 * @property {{path: string, sha256: string}[]} parts
 */
/**
 * The case file's state as the public read states it (G54).
 * @typedef {Object} CaseFileState
 * @property {string} state one of `CASEFILE_PUBLIC_STATES`
 * @property {string | null} code one of `CASEFILE_CODES`, or null
 * @property {SqlValue} attempted_at as the ledger holds it
 * @property {number} attempts
 */
/**
 * One case edition's case-file ledger, as `publication` stores it, with whether the edition is complete.
 * @typedef {Object} CaseFileLedger
 * @property {unknown} complete truthy when every member finding is ratified
 * @property {unknown} [manifest_sha] the manifest's hash it records, if any
 * @property {unknown} [state] `casefile_state`
 * @property {unknown} [attempts] `casefile_attempts`; anything that is no number is none
 * @property {SqlValue} [attempted_at] `casefile_attempted_at`, as its row holds it
 * @property {unknown} [why] `casefile_why`, as JSON text or as read
 */
/**
 * One finding's published row as `PublicRead.caseFileFacts` reads it: the edition, the hash of its `bundle.md`, its
 * signature and its signer's key as the projection holds them, and its parts (each `{path, sha256}`) as their JSON
 * column parses, which this module never wrote.
 * @typedef {Object} CaseFileFactsPublished
 * @property {number} edition
 * @property {unknown} bundle_sha
 * @property {unknown} sig_armored
 * @property {unknown} key_b64
 * @property {unknown} parts
 */
/**
 * One finding a case file carries (`PublicRead.caseFileFacts`): a member, or one a member's chain reaches, with its
 * published row, or null for a reached finding nothing published answers.
 * @typedef {Object} CaseFileFactsFinding
 * @property {string} bundle_id
 * @property {boolean} member
 * @property {string | null} role
 * @property {CaseFileFactsPublished | null} published
 */
/**
 * A `container` record or an archive a member document carried whole brings with it, outward (R32), as
 * `PublicRead.caseFileFacts` reads it: its kind, its hash, its text where held inline, the member it names, and whether
 * the commit left it unregistered (`registered: false`) or it holds a material carried as its copy.
 * @typedef {Object} CaseFileFactsArchive
 * @property {"container" | "archive"} kind
 * @property {unknown} sha
 * @property {string | null} [text]
 * @property {string} member
 * @property {false} [registered]
 * @property {true} [holds_original]
 */
/**
 * One included material as `PublicRead.caseFileFacts` reads it: its row's ref, kind and digests as the signed document
 * states them; for a row at the digest of an original carried as its copy, `original_of_copy` and nothing of its bytes;
 * else its text and extracted text where held inline, and a document's archives. `capture` (or `capture: null` with
 * `capture_invalid`) only for a `ref` on two or more rows (G50).
 * @typedef {Object} CaseFileFactsMaterial
 * @property {unknown} ref
 * @property {unknown} kind
 * @property {unknown} sha
 * @property {unknown} text_sha
 * @property {boolean} [original_of_copy] true where present
 * @property {string | null} [bytes_text]
 * @property {string | null} [extracted_text]
 * @property {CaseFileFactsArchive[]} archives
 * @property {string | null} [capture]
 * @property {boolean} [capture_invalid] true where present
 */
/**
 * One material carried as its copy (T37), as `PublicRead.caseFileFacts` reads it: its ref, the copy's SHA-256 (null when
 * the row's is not 64 hex) and label, whether the commit registered the copy under the ref, and `capture` as a material's.
 * @typedef {Object} CaseFileFactsObscured
 * @property {unknown} ref
 * @property {string | null} copy
 * @property {string | null} label
 * @property {boolean} registered
 * @property {string | null} [capture]
 * @property {boolean} [capture_invalid] true where present
 */
/**
 * One `material_attestations:` row of included material, as `PublicRead.caseFileFacts` reads it: the row as the signed
 * document states it, a member's signed account where the row may name one, and each token held for it.
 * @typedef {Object} CaseFileFactsAttestation
 * @property {{readonly ref: unknown, readonly by_kind: unknown, readonly [field: string]: unknown}} row
 * @property {{by: unknown, at: unknown, text: string | null, signature: string | null} | null} account
 * @property {{sha: unknown, text: string | null}[]} held
 */
/**
 * One `calculations:` row (`case-grammar` R18) and each input it names, by SHA-256, with its text where held inline.
 * @typedef {Object} CaseFileFactsCalculation
 * @property {{readonly calc: string | null, readonly [field: string]: unknown}} row
 * @property {{sha: string, text: string | null}[]} inputs
 */
/**
 * What a case edition's case file carries, as `PublicRead.caseFileFacts` answers it for a complete edition with a signed
 * `/6` document: the facts `buildCaseFile` builds the case file from (R23).
 * @typedef {Object} CaseFileFacts
 * @property {true} ok
 * @property {string} case
 * @property {number} edition
 * @property {unknown} format the document's `format`, as its front matter states it
 * @property {string | null} ratified_at
 * @property {unknown} bar
 * @property {{doc_sha: string, text: string, sig_armored: string | null, key_b64: string | null,
 *   attestor: {member: string | null, key_b64: string} | null}} document
 * @property {CaseFileFactsFinding[]} findings
 * @property {{readonly [bundle_id: string]: readonly unknown[]}} grading each finding's `grading_facts:` rows
 * @property {{readonly [bundle_id: string]: readonly unknown[]}} passages each finding's `passages:` rows
 * @property {CaseFileFactsMaterial[]} materials
 * @property {CaseFileFactsObscured[]} obscured
 * @property {CaseFileFactsAttestation[]} attestations
 * @property {CaseFileFactsCalculation[]} calculations
 * @property {readonly unknown[] | null} criteria the edition's frozen criteria rows, or null when not recorded (R33)
 */
/**
 * One file of a built case file: as gathered, with the part it is carried in.
 * @typedef {CaseFileFile & {part: number}} CaseFilePlaced
 */
/**
 * A built case file's manifest (R5, `case-grammar` R13).
 * @typedef {Object} CaseFileManifest
 * @property {string} format
 * @property {string | null} group
 * @property {string} case
 * @property {number} edition
 * @property {string} case_document_sha
 * @property {{key: string, fingerprint: string | null}[]} keys
 * @property {{index: number, sha256: string, bytes: number}[]} parts
 * @property {{path: string | null, sha256: string, bytes: number, part: number, kind: string}[]} files
 */
/**
 * `buildCaseFile`'s case file: its manifest, what it names unheld, and its files.
 * @typedef {Object} CaseFileAssembled
 * @property {true} ok
 * @property {CaseFileManifest} manifest
 * @property {CaseFileUnheld[]} unheld
 * @property {CaseFilePlaced[]} files
 */

/** An object or a function: a value whose members are its own to read. @param {unknown} v @returns {v is object} */
function isObj(v) { return v !== null && (typeof v === "object" || typeof v === "function"); }
/** @param {unknown} v @returns {v is unknown[]} */
function isList(v) { return Array.isArray(v); }
/** The value whose members `v.<name>` reads: `v` itself when it is an object or a function, null for any other value
 *  (none of whose members, the built-in prototypes', this module reads); for null or undefined a TypeError, as reading
 *  a member of either is. @param {unknown} v @returns {object | null} */
function membersOf(v) {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v}`);
  return isObj(v) ? v : null;
}

/** R44 (G121): the most R2 calls of one kind in flight at once: the case file's reads of materials, and the writes of its files.
 *  @type {number} */
export const CASEFILE_GROUP = 8;

/** R44 (G121b): a window of `CASEFILE_GROUP` calls that slides, so the next call starts the moment one ends and no call waits for a
 *  group's slowest. Runs `fn(item)` over `items`, at most `width` at a time, in order of start; answers the settled results in the
 *  items' order (`{status, value | reason}`), never throws, and starts no further call once one has failed (those in flight finish).
 *  @template T, R
 *  @param {readonly T[]} items
 *  @param {(item: T, i: number) => Promise<R>} fn
 *  @param {number} [width] absent is `CASEFILE_GROUP`
 *  @returns {Promise<Settled<R>[]>} */
export async function inWindow(items, fn, width = CASEFILE_GROUP) {
  /** @type {Settled<R>[]} */
  const out = [];
  out.length = items.length;
  /* the items in order, each taken once by whichever lane is free */
  const order = items.entries();
  let failed = false;
  const lane = async () => {
    while (!failed) {
      const step = order.next();
      if (step.done) break;
      const [i, item] = step.value;
      try { out[i] = { status: "fulfilled", value: await fn(item, i) }; } catch (reason) { failed = true; out[i] = { status: "rejected", reason }; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, lane));
  return out;
}

/** R44 (G121b): an object this small is written without asking after it first (its key is its hash, so the same bytes again change
 *  nothing); a larger one is asked after, so a big file already held is not sent again. Proposed; BOB records.
 *  @type {number} */
export const CASEFILE_BLIND_PUT_MAX = 256 * 1024;

const enc = new TextEncoder();
/** @param {unknown} s @returns {Uint8Array} */
const utf8 = (s) => enc.encode(String(s));

/** The lowercase hex SHA-256 of some bytes. @param {Uint8Array} bytes @returns {Promise<string>} */
export async function sha256Hex(bytes) {
  const d = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
/** @param {Uint8Array} bytes @returns {string} */
const b64 = (bytes) => { let s = ""; for (const x of bytes) s += String.fromCharCode(x); return btoa(s); };
/** @param {unknown} s @returns {Uint8Array | null} */
const unb64 = (s) => { try { return Uint8Array.from(atob(String(s)), (ch) => ch.charCodeAt(0)); } catch { return null; } };

/** A signing key's fingerprint as `ssh-keygen -l` prints it: `SHA256:` and the unpadded base64 of the SHA-256 of the key's
 *  wire bytes; null for a key that is not base64.
 *  @param {unknown} keyB64 the key's base64; anything else is read as its text
 *  @returns {Promise<string | null>} */
export async function keyFingerprint(keyB64) {
  const raw = unb64(keyB64);
  if (!raw || !raw.length) return null;
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", raw));
  return `SHA256:${b64(d).replace(/=+$/, "")}`;
}

/* R23 (T37; T39, N806): why a material is named unheld: its bytes are those of a material this edition carries as its
   copy (a photo, or a member document). */
/** @type {string} */
export const ORIGINAL_NOT_CARRIED = word("public-read.bytes_material_case");
/** @type {string} */
export const ARCHIVE_HOLDS_ORIGINAL = word("public-read.archive_holds_material");

/* R6: the assembly's one statement that it built nothing, naming what it could not read. */
/** @template {object} W @param {string} cause @param {W} what
 *  @returns {{ok: false, reason: "CASE_FILE_NOT_ASSEMBLED", cause: string, detail: string} & W} */
const notAssembled = (cause, what) => ({ ok: false, reason: "CASE_FILE_NOT_ASSEMBLED", cause, ...what,
  detail: localize("public-read.casefile.the_case_edition_is_published", "the case edition is published and its findings answer by hash; its case file was not built, because it would have left out something it must carry. Nothing was recorded for it.") });

/** A signing key on one line, as an SSH public key is written: its type (the wire blob's first string) and its base64.
 *  @param {unknown} keyB64 the key's base64; anything else is read as its text
 *  @returns {string} */
export function keyLine(keyB64) {
  const raw = unb64(keyB64);
  if (!raw || raw.length < 4) return String(keyB64 ?? "");
  /* the wire blob's first four bytes, big-endian, as an unsigned 32-bit length */
  const n = new DataView(raw.buffer, raw.byteOffset, raw.byteLength).getUint32(0);
  const type = n > 0 && n < 64 && raw.length >= 4 + n ? new TextDecoder().decode(raw.slice(4, 4 + n)) : "";
  return /^[a-z0-9@.-]+$/.test(type) ? `${type} ${keyB64}` : String(keyB64);
}

/* What `serialiseContainer` counts for one entry: its payload and both headers' copies of its name. */
/** @param {unknown} name @param {number} bytes @returns {number} */
const entryCost = (name, bytes) => bytes + utf8(name).length * 2 + 76;

/** The hash a finding's `bundle.md` is read at (the part its signature covers): the `sha256` of the member of its published
 *  `parts` whose `sha256` is `bundleSha`, else `bundleSha`, read as `((parts || []).find((x) => x && x.sha256 === bundleSha)
 *  ?? {sha256: bundleSha}).sha256` reads it: parts that are no list are asked their own `find`, and where they have none
 *  that is a function, a TypeError is thrown, as calling it throws.
 *  @param {unknown} parts @param {unknown} bundleSha @returns {unknown} */
function bundlePartSha(parts, bundleSha) {
  /** @param {unknown} x */
  const named = (x) => { const xm = x ? membersOf(x) : null; return !!x && (xm && "sha256" in xm ? xm.sha256 : undefined) === bundleSha; };
  const list = parts || [];
  /** @type {unknown} */
  let found;
  if (isList(list)) found = list.find(named);
  else {
    const o = membersOf(list);
    const find = o && "find" in o ? o.find : undefined;
    if (typeof find !== "function") throw new TypeError("a finding's published parts: find is not a function");
    found = Reflect.apply(find, o, [named]);
  }
  if (found == null) return bundleSha;
  const fm = membersOf(found);
  return fm && "sha256" in fm ? fm.sha256 : undefined;
}

/** R23, R24, R6: the case file for one case edition, from `facts` (`PublicRead.caseFileFacts`, the published projection)
 *  and `read(sha)` (the published bucket's bytes by hash, or null). `group` is the publishing group's slug. Answers
 *  `{ok: true, manifest, files: [{path, kind, sha256, bytes, part, content}], unheld}`, `unheld` naming each included
 *  material the projection holds no bytes for at its stated digest (the checker then shows it missing, K1316), and each
 *  obscured copy not held at its digest (T37); or
 *  `CASE_FILE_NOT_ASSEMBLED` naming what it could not read, where a part a finding published cannot be read at its hash
 *  or the signed document's bytes do not hash to its digest: a case file that would leave out what it must carry is
 *  never built. It is a statement inside an act that has committed, never a refusal (R6). `maxBytes` is the part bound
 *  (R5).
 *  @param {Object} given
 *  @param {CaseFileFacts} given.facts `PublicRead.caseFileFacts`'s answer
 *  @param {string | null} [given.group] the publishing group's slug, carried as the manifest's `group`; absent is null
 *  @param given.read the published bucket's bytes by hash, or null (unstated: it is handed each sha as the facts hold it,
 *    text or not, and a finding's `bundle_sha` unfiltered, while every caller's read is stated over text)
 *  @param {number} [given.maxBytes] the part bound; absent is `CONTAINER_MAX_BYTES`
 *  @returns {Promise<CaseFileAssembled | CaseFileNotAssembled>} */
export async function buildCaseFile({ facts, group = null, read: readStore, maxBytes = CONTAINER_MAX_BYTES }) {
  /** @type {CaseFileFile[]} */
  const files = [];
  /* G50 (B): one file at one path is listed once (a shared archive two captures reach, the same copy two rows name); a
     second file at the same path with other bytes is kept, and the case file's own check then states the repeated path. */
  /** @param {string | null} path @param {string} kind @param {Uint8Array} content */
  const add = async (path, kind, content) => {
    const sha256 = await sha256Hex(content);
    if (typeof path === "string" && files.some((f) => f.path === path && f.sha256 === sha256)) return;
    files.push({ path, kind, sha256, bytes: content.length, content });
  };
  const docBytes = utf8(facts.document.text);
  if ((await sha256Hex(docBytes)) !== facts.document.doc_sha)
    return notAssembled(localize("public-read.casefile.signed_document_text_does_not", "the signed case document's text does not hash to its digest"), { sha256: facts.document.doc_sha });
  await add(caseFilePath("case_document"), "case_document", docBytes);
  await add(caseFilePath("case_signature"), "case_signature", utf8(facts.document.sig_armored ?? ""));

  /* R44 (G121): every object the assembly will read is read first, in groups of 8, each answer (or throw) kept by its hash and
     handed back at the place that asks for it, so the files, the `unheld` list and every statement are what the one-at-a-time
     read gave, in the same order, and a read that threw throws where it was asked. */
  /** @type {unknown[]} */
  const wanted = [];
  /** @param {unknown} sha @param {unknown} [text] absent is none, so the sha is read */
  const inline = (sha, text) => { if (text == null) wanted.push(sha); };
  for (const f of facts.findings) if (f.published) inline(bundlePartSha(f.published.parts, f.published.bundle_sha));
  for (const m of facts.materials) {
    if (m.original_of_copy || m.capture_invalid) continue;
    inline(m.sha, m.bytes_text);
    if (m.kind !== "observation") inline(m.text_sha, m.extracted_text);
    if (m.kind !== "observation") for (const a of m.archives || []) if (a.registered !== false) inline(a.sha, a.text);
  }
  for (const o of facts.obscured || []) if (o.registered && !o.capture_invalid) wanted.push(o.copy);
  for (const a of facts.attestations) for (const t of a.held || []) inline(t.sha, t.text);
  for (const c of facts.calculations || []) for (const i of c.inputs || []) inline(i.sha, i.text);
  /** @type {Map<unknown, {bytes?: Uint8Array | null, error?: unknown}>} */
  const fetched = new Map([]);
  const todo = [...new Set(wanted)].filter((sha) => /^[0-9a-f]{64}$/.test(String(sha ?? "")));
  await inWindow(todo, async (sha) => {
    try { fetched.set(sha, { bytes: await readStore(sha) }); } catch (error) { fetched.set(sha, { error }); }
  });
  /** @param {unknown} sha */
  const read = async (sha) => {
    const got = fetched.get(sha);
    if (!got) return readStore(sha);
    if (got.error) throw got.error;
    return got.bytes;
  };

  for (const f of facts.findings) {
    /** @param {string} kind */
    const at = (kind) => caseFilePath(kind, f.bundle_id);
    if (f.published) {
      /* A finding's published bytes are its `bundle.md` (the part its signature covers, at `bundle_sha`). */
      const sha = bundlePartSha(f.published.parts, f.published.bundle_sha);
      const bytes = await read(sha);
      if (!bytes || (await sha256Hex(bytes)) !== sha)
        return notAssembled(localize("public-read.casefile.a_finding_s_published_bytes", "a finding's published bytes are not in the published object store at their hash"),
                            { finding: f.bundle_id, sha256: sha });
      await add(at("finding"), "finding", bytes);
      if (f.published.sig_armored) await add(at("finding_signature"), "finding_signature", utf8(f.published.sig_armored));
    }
    await add(at("grading_facts"), "grading_facts", utf8(canonicalJson(facts.grading[f.bundle_id] || [])));
    await add(at("passages"), "passages", utf8(canonicalJson(facts.passages[f.bundle_id] || [])));
  }

  /* Included material, whole, each at the digest the signed document states: bytes that do not hash to it are not
     carried (never the wrong bytes under a right name), and the material is named in `unheld`. */
  /** @type {CaseFileUnheld[]} */
  const unheld = [];
  /** @param {unknown} sha @param {unknown} [inline] */
  const held = async (sha, inline) => {
    if (!/^[0-9a-f]{64}$/.test(String(sha ?? ""))) return null;
    const bytes = inline != null ? utf8(inline) : await read(sha);
    return bytes && (await sha256Hex(bytes)) === sha ? bytes : null;
  };
  /* G50 (B): the key a material's files are spelled by: the `ref`, or `[ref, capture]` for a `ref` on several rows (`facts`
     states the row's `capture`); a row whose capture is not a sha (`capture_invalid`) has none to spell, so none of its files
     is carried at a plain path: each is named in `unheld`. */
  /** @param {{readonly ref: unknown, readonly capture?: string | null}} m @returns {unknown} */
  const keyOf = (m) => (m.capture ? [m.ref, m.capture] : m.ref);
  for (const m of facts.materials) {
    const kind = m.kind === "observation" ? "observation" : "document";
    /* R23 (T37): bytes a material carried as its copy shares are its original's, which never travel. */
    if (m.original_of_copy) { unheld.push({ ref: m.ref, sha: m.sha ?? null, what: kind === "observation" ? "text" : "bytes",
                                            why: ORIGINAL_NOT_CARRIED }); continue; }
    const bytes = m.capture_invalid ? null : await held(m.sha, m.bytes_text);
    if (!bytes) unheld.push({ ref: m.ref, sha: m.sha ?? null, what: kind === "observation" ? "text" : "bytes", ...(m.capture_invalid ? { unspellable: true } : {}) });
    else await add(caseFilePath(kind, keyOf(m)), kind, bytes);
    if (kind === "document") {
      const tb = m.capture_invalid ? null : await held(m.text_sha, m.extracted_text);
      if (!tb) unheld.push({ ref: m.ref, sha: m.text_sha ?? null, what: "extracted_text", ...(m.capture_invalid ? { unspellable: true } : {}) });
      else await add(caseFilePath("extracted_text", keyOf(m)), "extracted_text", tb);
    }
    /* R32 (N717; K2004): a member document carried whole brings its `container` record and its archive, outward to the
       outermost, each under the material's ref (an archive named by its own SHA-256, a record by its member's, `case-grammar`
       R13) at the digest the commit registered (`PublicRead.caseFileFacts`); bytes
       that do not hash to it are not carried and are named in `unheld`, and an archive the commit did not register is
       named there too. The archive's tokens travel as today, in the material's attestation rows. */
    if (kind === "document" && bytes) for (const a of m.archives || []) {
      const ab = a.registered === false ? null : await held(a.sha, a.text);
      /* an archive the commit did not register (`case-carriage` R8 holds none that holds an image) is named but is not a material
         that went missing: `unregistered`, which no retry heals */
      if (!ab) unheld.push({ ref: m.ref, sha: a.sha ?? null, what: a.kind, ...(a.holds_original ? { why: ARCHIVE_HOLDS_ORIGINAL } : {}),
                            ...(a.registered === false && !a.holds_original ? { unregistered: true } : {}) });
      else await add(caseFilePath(a.kind, [m.ref, a.kind === "container" ? a.member : a.sha]), a.kind, ab);
    }
  }
  /* R23 (T37; N757; DEC-180 (4); T39, N806): each material carried as its copy (a photo's, or a member document's
     cleaned copy), one file of kind `obscured` under its row's ref, at the
     SHA-256 `obscured.copy` names, read by that hash from the published bucket and only where the commit registered it
     under that ref; never the original's bytes, its extracted text, or an archive or container record of it. A copy
     not registered, or whose bytes do not hash to that digest, is not carried and is named in `unheld`. */
  for (const o of facts.obscured || []) {
    const bytes = o.registered && !o.capture_invalid ? await held(o.copy) : null;
    if (!bytes) unheld.push({ ref: o.ref, sha: o.copy ?? null, what: "obscured", ...(o.capture_invalid ? { unspellable: true } : {}) });
    else await add(caseFilePath("obscured", keyOf(o)), "obscured", bytes);
  }
  /* R33 (K2129): the edition's criteria rows exactly as R31 answers them, once, in canonical JSON; none for an edition
     whose criteria were not recorded (committed before T35). */
  if (Array.isArray(facts.criteria)) await add(caseFilePath("criteria"), "criteria", utf8(canonicalJson(facts.criteria)));
  /** @type {Map<unknown, number>} */
  const nth = new Map([]);
  for (const a of facts.attestations) {
    const n = (nth.get(a.row.ref) || 0) + 1;
    nth.set(a.row.ref, n);
    /** @type {{sha256: unknown, bytes_b64: string}[]} */
    const carried = [];
    for (const t of a.held || []) {
      const bytes = await held(t.sha, t.text);
      if (bytes) carried.push({ sha256: t.sha, bytes_b64: b64(bytes) });
      else unheld.push({ ref: a.row.ref, sha: t.sha, what: "attestation" });
    }
    await add(caseFilePath("attestation", [a.row.ref, `${n}-${a.row.by_kind}.json`]), "attestation",
              utf8(canonicalJson({ row: a.row, account: a.account ?? null, held: carried })));
  }
  /* R23 (C:A-12, C:A-13; K1632): each calculation the `calculations:` block lists (`case-grammar` R18), as its row
     (`calculationFileText`, the one spelling), and each input it names under it, by the hash the row states and only at
     it (`case-grammar` R13's `calculation` kind: `calculations/<calc>/inputs/<sha256>`), so the checker recomputes it
     (`case-checker` R20); and, once, the calculations' PROV-O rendering (`provOf`, its R19). An input the published
     projection does not hold at that hash (`publication` R22 commits them at publish) is named in `unheld`, never
     carried under a wrong name. */
  const calcs = facts.calculations || [];
  for (const c of calcs) {
    const calc = c.row && c.row.calc;
    await add(caseFilePath("calculation", calc), "calculation", utf8(calculationFileText(c.row) ?? ""));
    for (const i of c.inputs || []) {
      const bytes = await held(i.sha, i.text);
      if (!bytes) { unheld.push({ ref: calc ?? null, sha: i.sha ?? null, what: "calculation_input" }); continue; }
      await add(caseFilePath("calculation", [calc, i.sha]), "calculation", bytes);
    }
  }
  if (calcs.length) await add(caseFilePath("calculation", "prov"), "calculation", utf8(provOf(calcs.map((c) => c.row))));
  const unspelled = files.filter((f) => typeof f.path !== "string");
  if (unspelled.length)
    return notAssembled(localize("public-read.casefile.a_finding_id_a_material", "a finding id, a material's ref or a calculation's id is not one the case file's format can spell as a path"),
                        { kinds: unspelled.map((f) => f.kind) });

  /* The signing keys: the case document's signer's and each finding's, once each, in the order they are met. */
  /** @type {{b64: string, key: string, fingerprint: string | null}[]} */
  const keys = [];
  for (const k of [facts.document.key_b64, ...facts.findings.map((f) => f.published && f.published.key_b64)]) {
    if (typeof k !== "string" || !k || keys.some((x) => x.b64 === k)) continue;
    keys.push({ b64: k, key: keyLine(k), fingerprint: await keyFingerprint(k) });
  }
  /* G50 (B): `bio-case-file/4` is declared only by a case file with a path that states a capture; every other keeps `/3`. */
  const discriminated = files.some((f) => typeof f.path === "string" && caseFileEntryOf(f.path)?.capture);
  const head = { format: discriminated ? grammar.caseFileFormatFor(files.map((f) => f.path)) : CASE_FILE_FORMAT, group, case: facts.case, edition: facts.edition,
                 case_document_sha: facts.document.doc_sha,
                 keys: keys.map((k) => ({ key: k.key, fingerprint: k.fingerprint })) };

  /* R24: the complete edition, rendered by `case-grammar` from every other file (its R14). */
  /** @type {unknown} what case-grammar hands back, read here as text, bytes, or neither */
  const html = completeEditionOf({ ...head,
    files: files.map((f) => ({ path: f.path, kind: f.kind, sha256: f.sha256, bytes: f.bytes, content: f.content })) });
  const ce = typeof html === "string" ? utf8(html) : html instanceof Uint8Array ? html : utf8("");
  await add(caseFilePath("complete_edition"), "complete_edition", ce);
  /* every path is text here (an unspelled one is refused above, and the complete edition's kind spells one); a null path
     compares equal to any, as `<` and `>` over null and a path's text both answer false */
  files.sort((a, b) => (typeof a.path !== "string" || typeof b.path !== "string" ? 0
    : a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  /** @param {number[]} assign @param {number} count */
  const manifestOf = (assign, count) => {
    const rows = files.map((f, j) => ({ path: f.path, sha256: f.sha256, bytes: f.bytes, part: assign[j], kind: f.kind }));
    return { ...head,
             parts: Array.from({ length: count }, /** @param {unknown} _ @param {number} i */ (_, i) => ({ index: i + 1, ...casePartDigest(rows, i + 1) })),
             files: rows };
  };
  /* Packing, in path order: a part's cost is its files' and the manifest's (every part carries it). The manifest's size
     depends on the packing, so the reserve grows until the packing it gives fits under it. */
  /** @type {number[]} */
  let assign = [];
  let reserve = 4096, count = 1;
  for (let round = 0; round < 8; round++) {
    assign = []; count = 1;
    let used = 0;
    for (const f of files) {
      const c = entryCost(f.path, f.bytes);
      if (used > 0 && used + c > maxBytes - reserve) { count += 1; used = 0; }
      assign.push(count);
      used += c;
    }
    const size = entryCost(CASE_FILE_MANIFEST_PATH, utf8(JSON.stringify(manifestOf(assign, count), null, 1)).length);
    if (size <= reserve) break;
    reserve = size + 1024;
  }
  return { ok: true, manifest: manifestOf(assign, count), unheld, files: files.map((f, j) => ({ ...f, part: assign[j] })) };
}

/** Whether a manifest states one of the case-file formats `case-grammar` accepts (R5).
 *  @param {unknown} manifest a manifest as its caller holds it
 *  @returns {boolean} */
export const isCaseFileManifest = (manifest) => {
  const m = manifest ? membersOf(manifest) : null;
  const format = m && "format" in m ? m.format : undefined;
  return !!(manifest && CASE_FILE_FORMATS_ACCEPTED.some((f) => f === format));
};

/** R5, R6: one part of a case file in the shape `../container.mjs`' `containerEntries` reads (its `parts[]` and
 *  `layout`), so the part is assembled, and a missing file refused `PART_MISSING` (C-98.5), at that one governed site:
 *  the part's files in manifest order, each at its path under the part's root, the manifest at that root. `index` is the part asked for, a
 *  whole number the manifest lists; any other answers null.
 *  @param {unknown} manifest a case file's manifest as its caller holds it; null or undefined is a TypeError
 *  @param {number} index
 *  @returns {CaseFilePart | null} */
export function caseFilePartLayout(manifest, index) {
  const m = membersOf(manifest);
  const parts = caseFileParts(manifest);
  if (!parts.includes(index)) return null;
  const named = m && "case" in m ? m.case : undefined;
  const listed = m && "files" in m ? m.files : undefined;
  /** @type {{path: string, sha256: string}[]} */
  const at = [];
  for (const f of isList(listed) ? listed : []) {
    if (!f) continue;
    const fm = membersOf(f);
    if (!fm || !("part" in fm) || Number(fm.part) !== index) continue;
    if (!("path" in fm) || typeof fm.path !== "string" || !("sha256" in fm) || typeof fm.sha256 !== "string") continue;
    at.push({ path: fm.path, sha256: fm.sha256 });
  }
  return { case: named,
           layout: { root: "", manifest_at: CASE_FILE_MANIFEST_PATH, parts_at: "path" },
           parts: at };
}

/** R5: the parts a case file's manifest lists, by index.
 *  @param {unknown} manifest a case file's manifest as its caller holds it; null or undefined is a TypeError
 *  @returns {number[]} */
export const caseFileParts = (manifest) => {
  const m = membersOf(manifest);
  const parts = m && "parts" in m ? m.parts : undefined;
  return isList(parts) ? parts.map((p) => { const pm = membersOf(p); return Number(pm && "index" in pm ? pm.index : undefined); }) : [];
};

/* G54 (K4426, K4565, K4566, K4571): THE CASE FILE'S STATE AS THE PUBLIC READ STATES IT. The closed set of codes a failed attempt
   is stated by, the one mapping from what `publication` stored to the state and code `publishedcase` answers, and nothing
   else of the attempt: no sentence, no `step`, no `error`, no `detail` (the op is public; those stay in the row and the log).
   The reader's sentences, by state and code, are `screens-publish`'s. */
/** @type {readonly string[]} */
export const CASEFILE_CODES = Object.freeze(["NO_BUCKET", "STORE_SILENT", "MATERIAL_MISSING", "FINDING_MISSING", "BUCKET_FAILED",
  "NOT_RECORDED", "INTERRUPTED", "TOO_LARGE", "UNKNOWN"]);
/** @type {readonly string[]} */
export const CASEFILE_PUBLIC_STATES = Object.freeze(["built", "being_prepared", "retrying", "stopped", "waiting_on_members"]);
/** A `building` older than this is an attempt that was interrupted (`publication`'s `CASEFILE_BUILDING_WAIT_MS`).
 *  @type {number} */
export const CASEFILE_BUILDING_STALE_MS = 120000;
/** The code of a failed attempt's `why`: its `code` where that is one of the closed set, else `UNKNOWN`.
 *  @param {unknown} why @returns {string} */
const codeOf = (why) => {
  if (!why) return "UNKNOWN";
  const w = membersOf(why);
  const code = w && "code" in w ? w.code : undefined;
  return CASEFILE_CODES.find((c) => c === code) ?? "UNKNOWN";
};
/** `{state, code, attempted_at, attempts}` for one case edition: `complete`, the `manifest_sha` it records, and the ledger as
 *  `publication` stores it (`casefile_state`, `casefile_attempts`, `casefile_attempted_at`, `casefile_why` as JSON text or
 *  null); `now` in milliseconds. An edition with a manifest and no ledger state (every edition before G54) is `built`.
 *  @param {CaseFileLedger} ledger
 *  @param {number} [now] absent is the clock's
 *  @returns {CaseFileState} */
export function caseFileStateOf({ complete, manifest_sha = null, state = null, attempts = null, attempted_at = null, why = null }, now = Date.now()) {
  /** @type {unknown} */
  let parsed = null;
  try { parsed = typeof why === "string" && why ? JSON.parse(why) : why && typeof why === "object" ? why : null; } catch { parsed = null; }
  const n = Number(attempts) || 0;
  /** @param {string} st @param {string | null} code @returns {CaseFileState} */
  const out = (st, code) => ({ state: st, code, attempted_at: attempted_at ?? null, attempts: n });
  if (!complete) return out("waiting_on_members", null);
  if (state === "stopped") return out("stopped", codeOf(parsed));
  if (state === "failed") return out("retrying", codeOf(parsed));
  if (state === "building") {
    const t = Date.parse(`${attempted_at ?? ""}`);
    return out("being_prepared", Number.isFinite(t) && now - t > CASEFILE_BUILDING_STALE_MS ? "INTERRUPTED" : null);
  }
  if (state === "built" || (state == null && manifest_sha)) return out("built", null);
  return out("being_prepared", null);
}
