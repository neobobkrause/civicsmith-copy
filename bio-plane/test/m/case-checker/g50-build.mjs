/* G50 test support: a case file made by `public-read`'s real writer (`buildCaseFile`) over facts in `caseFileFacts`' shape, from
   the fixture's whole case (`./fixture.mjs`: real keys and real signatures), with material rows added or changed. The facts a
   test hands in are the rows' own: a `ref` on several rows carries `capture` (the lower-cased `sha`) as `caseFileFacts` gives it. */
import * as CG from "../../../src/case-grammar/index.mjs";
import { buildCaseFile } from "../../../src/public-read/casefile.mjs";
import { serialiseContainer } from "../../../src/container.mjs";
import { canonicalJson } from "../../../src/record-grammar/json.mjs";
import { caseFiles, keyFor, sha, A, B, C, MEMO, MINUTES, MINUTES_SHA, OBS } from "./fixture.mjs";
/** @import { CaseTexts, FixtureOptions } from "./fixture.mjs" */

/**
 * A material's entry of the facts, as `buildCaseFile` reads it: its row, the bytes it carries as text (absent where the
 * case carries none) and its extracted text; `capture` where its `ref` is on several rows.
 * @typedef {{ref: string, kind: string, sha: string, text_sha: string | null, bytes_text: string | null | undefined,
 *   extracted_text?: string | null | undefined, capture?: string}} G50Material
 */
/** An obscured copy a test hands in: its row's `ref` and `sha`, the copy's bytes (put in the bucket) and, where the `ref`
 *  is on several rows, its `capture`. @typedef {{ref: string, sha: string, bytes: string, capture?: string}} G50Obscured */
/** A file of the case file `buildCaseFile` lists: its path, kind, fingerprint, size and part.
 *  @typedef {{path: string, kind: string, sha256: string, bytes: number, part: number}} G50ListedFile */
/** The manifest `buildCaseFile` writes, as the G50 tests read it: its format, parts and files.
 *  @typedef {{format: string, parts: readonly object[], files: G50ListedFile[]}} G50Manifest */
/**
 * `buildCaseFile`'s answer, as its comment states it and as the G50 tests read it: built (`ok`), its manifest, its files
 * with their content, and the material it holds no bytes for (`unheld`).
 * @typedef {{ok: boolean, manifest: G50Manifest, files: Array<G50ListedFile & {content: Uint8Array}>, unheld: readonly object[]}} G50Built
 */
/**
 * What `buildG50` takes: `caseFiles`' options, the facts' material entries from the fixture's texts, the facts' obscured
 * entries, and a change to the carried bytes after the manifest is written.
 * @typedef {Object} G50Options
 * @property {FixtureOptions} [fixture]
 * @property {(texts: CaseTexts) => readonly object[]} [materials]
 * @property {readonly G50Obscured[]} [obscured]
 * @property {((carried: Map<string, Uint8Array>, built: G50Built) => void) | null} [edit]
 */
/** The case file built: `buildCaseFile`'s answer, and the parts and manifest (null when it was not built).
 *  @typedef {{built: G50Built, parts: Uint8Array[] | null, manifest: G50Manifest | null}} G50Made */

/** A text's UTF-8 bytes. @param {string} s @returns {Uint8Array} */
export const u8 = (s) => new TextEncoder().encode(s);

/* a text the fixture writes and a test hashes: one absent (or a calculation's that could not be spelled) stops the build
   with a TypeError, as hashing it did */
/** @param {string | null | undefined} text @returns {string} */
const hashed = (text) => {
  if (typeof text !== "string") throw new TypeError("g50-build: no text to hash");
  return text;
};

/** The fixture's three rows of material as `buildCaseFile` reads them, from the texts the fixture writes.
 *  @param {CaseTexts} texts @returns {G50Material[]} */
export function baseMaterials(texts) {
  /** @param {string} kind @param {string} key */
  const at = (kind, key) => texts.get(CG.caseFilePath(kind, key));
  /** @param {string} ref @param {string} s @returns {G50Material} */
  const doc = (ref, s) => ({ ref, kind: "document", sha: s, text_sha: sha(hashed(at("extracted_text", ref))), bytes_text: at("document", ref), extracted_text: at("extracted_text", ref) });
  return [doc(MINUTES, MINUTES_SHA), doc(MEMO, sha(hashed(at("document", MEMO)))),
          { ref: OBS, kind: "observation", sha: sha(hashed(at("observation", OBS))), text_sha: null, bytes_text: at("observation", OBS) }];
}

/** Build the case file. `fixture` are `caseFiles`' options (`materialRows`, `facts`, …); `materials(texts)` the facts' material
 *  entries and `obscured` the facts' obscured entries (each `{ref, sha, copy, bytes, capture?}`; `bytes` are put in the bucket).
 *  `edit(carried: Map path → bytes, built)` changes carried bytes after the manifest is written. Answers
 *  `{built, parts, manifest, verdictInput}`; `built` is `buildCaseFile`'s own answer.
 *  @param {G50Options} [options] @returns {Promise<G50Made>} */
export async function buildG50({ fixture = {}, materials = baseMaterials, obscured = [], edit = null } = {}) {
  const { texts } = caseFiles(fixture);
  /** @param {string} kind @param {string | null} key */
  const at = (kind, key) => texts.get(CG.caseFilePath(kind, key));
  /** @type {Map<string, Uint8Array>} */
  const bucket = new Map([]);
  /** @param {string} s @returns {string} */
  const put = (s) => { const b = u8(s); bucket.set(sha(s), b); return sha(s); };
  const doc = hashed(at("case_document", null));
  const ids = [A, B, C];
  const facts = {
    case: "CASE-2026-0001", edition: 2,
    document: { text: doc, doc_sha: sha(doc), sig_armored: at("case_signature", null), key_b64: keyFor("group").b64 },
    findings: ids.map((id) => ({ bundle_id: id,
      published: { bundle_sha: put(hashed(at("finding", id))), parts: [], sig_armored: at("finding_signature", id) ?? null,
                   key_b64: keyFor(id === C ? "bob" : "alice").b64 } })),
    /* `JSON.parse` reads its argument as text, as `String` writes it */
    grading: Object.fromEntries(ids.map((id) => [id, JSON.parse(String(at("grading_facts", id)))])),
    passages: Object.fromEntries(ids.map((id) => [id, JSON.parse(String(at("passages", id)))])),
    materials: materials(texts),
    obscured: obscured.map((o) => {
      /** @type {{ref: string, sha: string, copy: string, registered: boolean, capture?: string}} */
      const entry = { ref: o.ref, sha: o.sha, copy: put(o.bytes), registered: true };
      if (o.capture !== undefined) entry.capture = o.capture;
      return entry;
    }),
    attestations: [],
  };
  /** @param {string} s */
  const read = async (s) => bucket.get(s) ?? null;
  /** @type {G50Built} `buildCaseFile` states no kind: its answer as its comment states it */
  const built = await buildCaseFile({ facts, group: "lakeshore-tenants", read });
  if (!built.ok) return { built, parts: null, manifest: null };
  const carried = new Map(built.files.map((f) => [f.path, new Uint8Array(f.content)]));
  if (edit) edit(carried, built);
  const mtext = canonicalJson(built.manifest);
  /* canonical JSON spells every object: never met, the manifest being one */
  if (mtext === undefined) throw new TypeError("g50-build: a manifest with no canonical JSON");
  const mbytes = u8(mtext);
  /** @type {Uint8Array[]} */
  const parts = [];
  for (let i = 1; i <= built.manifest.parts.length; i++) {
    const z = serialiseContainer([{ name: CG.CASE_FILE_MANIFEST_PATH, bytes: mbytes },
      ...built.files.filter((f) => f.part === i && carried.has(f.path)).map((f) => ({ name: f.path, bytes: carried.get(f.path) }))]);
    if (!z.ok) throw new Error(`g50-build: ${z.reason}`);
    /* a container serialised is always its bytes: never met */
    if (!(z.bytes instanceof Uint8Array)) throw new TypeError("g50-build: a container with no bytes");
    parts.push(z.bytes);
  }
  return { built, parts, manifest: built.manifest };
}
