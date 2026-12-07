/* case-checker tests: a whole `/6` case and its case file, as `case-authoring` writes the document and `public-read`
   packs it (`case-grammar` R11–R17 line builders and paths; stored ZIP parts by `public-read`'s serialiser), signed with
   real keys. Each grade the document records is what `strength` computed at the act, here `recomputePair` over the same
   facts, so a clean case file recreates every finding; a test then changes one thing and sees the checker notice. */
import { createHash } from "node:crypto";
import * as CG from "../../../src/case-grammar/index.mjs";
import { canonicalJson } from "../../../src/record-grammar/json.mjs";
import { contentIdFor } from "../../../src/content/extent.mjs";
import { recomputePair, GRADING_METHOD_VERSION } from "../../../src/strength/method.mjs";
import { evaluate, resultKey, METHOD as CALC_METHOD } from "../../../src/calc-grammar/index.mjs";
import { CATALOG_VERSION } from "../../../src/gate.mjs";
import { serialiseContainer } from "../../../src/container.mjs";
import { ratifyStatement, caseRatifyStatement, captureAccountStatement, NS_RATIFY } from "../../../src/sshsig.mjs";
import { signSshsig, signerPublicLine } from "../../../scripts/sign-sshsig.mjs";
import { readFileSync, readdirSync } from "node:fs";
import { WORD_ROWS } from "../../../src/setup-words/rows.mjs";
import { callsOf } from "../../../src/setup-words/build.mjs";
/** @import { RecomputeAnswer } from "../../../src/strength/method.mjs" */

/* ============================================================ the kinds the fixture builds and takes */

/** The fills of a sentence's `{name}`s, by name. @typedef {{readonly [name: string]: unknown}} Vars */
/** An entry a test looks for by its sentence: the check it belongs to and its sentence (R11's `missing[]` and
 *  `differs[]` entries carry more). @typedef {{check: string, detail: string}} Said */
/** A signing key: its envelope, its public key line and its bare base64. @typedef {{env: string, line: string, b64: string}} SigningKey */
/** One axis of a pair, as `strength` answers it: its state and its grade (null when not graded).
 *  @typedef {{state: string, grade: unknown}} PairAxis */
/** A finding's pair, as the act computed it. @typedef {{capture: PairAxis, connection: PairAxis, testimony: PairAxis}} FixturePair */
/** Each finding's pair, by finding. @typedef {{[finding: string]: FixturePair}} Pairs */
/** The answer a leg inherits: the pair of the finding or of the other group's finding it reaches.
 *  @typedef {{capture: PairAxis, connection: PairAxis, testimony?: PairAxis}} LegAnswer */
/**
 * One leg's grading facts, as the act stated them (`case-grammar` R17's `grading_facts:` row, less its finding and
 * place); a test may leave out `ground`.
 * @typedef {Object} FactLeg
 * @property {string} target
 * @property {string} kind
 * @property {string} role
 * @property {string | null} grade
 * @property {string | null} grade_axis
 * @property {string} grade_source
 * @property {null} [ground]
 * @property {string[]} [captures]
 * @property {LegAnswer | undefined} [answer]
 */
/** A finding's grading facts. @typedef {{legs: FactLeg[]}} FindingFacts */
/** Each finding's grading facts, by finding. @typedef {{[finding: string]: FindingFacts}} GradingFacts */
/** What `gradingFacts` adds: a leg to another group's finding, a leg to the calculation.
 *  @typedef {{withImported?: boolean | undefined, withCalculation?: boolean | undefined}} GradingChoices */
/** A row of another group's work a case accepts, as far as the pairs read it: the leg it is and the pair it carries.
 *  @typedef {{ref: string, pair: LegAnswer}} AcceptedPair */
/** One row of a front-matter list block, each field written as it is (`rows`). @typedef {{readonly [field: string]: unknown}} FlatRow */
/** A calculation's step (`calc-grammar`'s recipe step, as the fixture writes it).
 *  @typedef {{op: string, as: string, from?: string, where?: Array<{field: string, test: string, value: number}>}} CalcStep */
/** A calculation's recipe, as the fixture writes it. @typedef {{method: string, inputs: Array<{name: string, kind: string}>,
 *  steps: CalcStep[], output: string}} CalcRecipe */
/**
 * A calculation's row as `case-grammar` R18 states it: its recipe (the fixture's, another a test writes, or none), its
 * inputs by name, its method's version, its stored results by key (each as `calc-grammar` answers it, absent where it
 * refused), its key, how it recomputed and what was disclosed.
 * @typedef {Object} CalcRow
 * @property {string} calc
 * @property {CalcRecipe | object | null} recipe
 * @property {{[name: string]: string} | null} inputs
 * @property {string} method_version
 * @property {{[key: string]: object | undefined}} results
 * @property {string} result_key
 * @property {string} recompute
 * @property {string | null} disclosed
 */
/**
 * The fields of a calculation's row a test changes (`calcRow`'s `over`).
 * @typedef {Object} CalcRowOver
 * @property {string} [calc]
 * @property {CalcRecipe | object | null} [recipe]
 * @property {{[name: string]: string} | null} [inputs]
 * @property {string} [method_version]
 * @property {{[key: string]: object | undefined}} [results]
 * @property {string} [result_key]
 * @property {string} [recompute]
 * @property {string | null} [disclosed]
 */
/** A unit of a document's extraction: where it is, its reference and its text.
 *  @typedef {{extent: {kind: string, page: number}, ref: string, text: string}} TextUnit */
/** A passage a finding quotes, as the act stated it (`case-grammar` R17's `passages:` row, less its finding and place).
 *  @typedef {{content_id: string, capture_sha: string, extent: {kind: string, page: number}, chain: null, quoted: string}} Passage */
/** The required strength the case states. @typedef {{declared: boolean, capture: string | null, connection: string | null}} Bar */
/** A material's row (`case-grammar` R12), as the fixture writes it; the memo carried as its copy names it.
 *  @typedef {{ref: string, kind: string, sha: string, text_sha: string | null, origin: string, archived_copy: string | null,
 *  included: boolean, rests_under: string, obscured?: {copy: string, label: string}}} MaterialRow */
/** An attestation's row (`case-grammar` R12), as the fixture writes it.
 *  @typedef {{ref: string, by_kind: string, by: string | null, level?: string, at?: string, signature?: string | null,
 *  recorded_in?: string}} AttestationRow */
/** A member's signed account of a capture (`capture_accounts:`), as the fixture writes it.
 *  @typedef {{readonly [field: string]: string, capture: string, by: string, at: string, text_b64: string, signature_b64: string}} AccountRow */
/**
 * The case document's parts (`caseDocument`): its format, the pairs and the pairs recorded, the bar, the findings and
 * their roles, their pins, the materials, attestations and accounts, the accepted work, the edition, the signed grading
 * facts and passages, the calculations, lines added, the lens and the blocks left out.
 * @typedef {Object} CaseDocumentParts
 * @property {string | undefined} [format]
 * @property {Pairs} pairs
 * @property {Bar | undefined} [bar]
 * @property {{[finding: string]: string} | undefined} [findings]
 * @property {{[finding: string]: string}} pins
 * @property {readonly object[]} materials
 * @property {readonly object[]} attestations
 * @property {readonly FlatRow[]} accounts
 * @property {readonly object[] | undefined} [accepted]
 * @property {number | undefined} [edition]
 * @property {Pairs | null | undefined} [recorded]
 * @property {GradingFacts | undefined} [facts]
 * @property {{readonly [finding: string]: readonly object[]} | undefined} [passages]
 * @property {readonly object[] | undefined} [calculations]
 * @property {readonly string[] | undefined} [extra]
 * @property {readonly object[] | undefined} [lens]
 * @property {readonly string[] | undefined} [omit]
 */
/** The case's files as text, by the path `case-grammar` spells (null where it spells none); a calculation's file is null
 *  where `case-grammar` cannot spell its row. @typedef {Map<string | null, string | null>} CaseTexts */
/** The case's files as bytes, by path. @typedef {Map<string | null, Buffer>} CaseBytes */
/**
 * One thing a negative control changes (`caseFiles`, `caseFile`): the grading facts and what they carry, the findings
 * and their signer, a passage's words, the memo carried as its copy, the calculation, the rows of materials, accounts
 * and attestations, the memo account's signer, message, words and namespace, the case document's format, bar, recorded
 * pairs, signed facts and passages, lines, lens and blocks left out, the criteria, the case signer, the texts before
 * packing (`mutate`); and, for `caseFile`, the parts, the keys and fields of the manifest, the complete edition, the
 * manifest after it is written, the carried bytes (`edit`) and entries no manifest lists (`unlisted`).
 * @typedef {Object} FixtureOptions
 * @property {GradingFacts | undefined} [facts]
 * @property {boolean | undefined} [withImported]
 * @property {boolean | undefined} [withCalculation]
 * @property {{[finding: string]: string} | undefined} [findings]
 * @property {string | undefined} [findingSigner]
 * @property {string | undefined} [quoted]
 * @property {boolean | undefined} [obscureMemo]
 * @property {string | undefined} [copyBytes]
 * @property {boolean | undefined} [memoIncluded]
 * @property {readonly CalcRow[] | undefined} [calculations]
 * @property {CalcRowOver | undefined} [calcRow]
 * @property {boolean | undefined} [dropCalcInput]
 * @property {string | undefined} [calcInputSha]
 * @property {string | undefined} [calcInput]
 * @property {((rows: MaterialRow[]) => readonly object[]) | undefined} [materialRows]
 * @property {((rows: AccountRow[]) => readonly FlatRow[]) | undefined} [accountRows]
 * @property {((rows: AttestationRow[]) => readonly object[]) | undefined} [attestationRows]
 * @property {string | undefined} [memoAccountSigner]
 * @property {Uint8Array | undefined} [memoAccountMessage]
 * @property {string | undefined} [memoAccountSigned]
 * @property {string | undefined} [memoAccountNamespace]
 * @property {string | undefined} [format]
 * @property {Bar | undefined} [bar]
 * @property {((pairs: Pairs) => Pairs) | undefined} [recorded]
 * @property {GradingFacts | undefined} [signedFacts]
 * @property {{readonly [finding: string]: readonly object[]} | undefined} [signedPassages]
 * @property {readonly string[] | undefined} [docLines]
 * @property {readonly object[] | undefined} [lens]
 * @property {readonly string[] | undefined} [omit]
 * @property {string | readonly object[] | null | undefined} [criteria]
 * @property {string | undefined} [caseSigner]
 * @property {((texts: CaseTexts) => void) | undefined} [mutate]
 * @property {number | undefined} [parts]
 * @property {readonly string[] | undefined} [keys]
 * @property {{readonly [field: string]: unknown} | undefined} [over]
 * @property {string | undefined} [completeEdition]
 * @property {((manifest: FixtureManifest) => void) | undefined} [manifest]
 * @property {((carried: CaseBytes) => void) | undefined} [edit]
 * @property {Map<string, Buffer> | undefined} [unlisted]
 */
/** The case before packing: its texts by path, each finding's pair and the grading facts.
 *  @typedef {{texts: CaseTexts, pairs: Pairs, facts: GradingFacts}} CaseTextsMade */
/** A file the manifest lists: its path, fingerprint, size, part and kind. @typedef {{path: string, sha256: string, bytes: number,
 *  part: number, kind: string}} ListedFile */
/** A key the manifest lists. @typedef {{key: string, fingerprint: string}} ManifestKey */
/** A part the manifest fingerprints. @typedef {{index: number, sha256: string, bytes: number}} ManifestPart */
/**
 * A case file's manifest, as the fixture writes it; `over` may add fields or change these.
 * @typedef {Object} FixtureManifest
 * @property {string} format
 * @property {string} group
 * @property {string} case
 * @property {number} edition
 * @property {string | null} case_document_sha
 * @property {ManifestKey[]} keys
 * @property {ManifestPart[]} parts
 * @property {ListedFile[]} files
 */
/** What `manifestFor` takes besides the files: the keys it lists, by label, and fields it adds or changes.
 *  @typedef {{keys?: readonly string[] | undefined, over?: {readonly [field: string]: unknown} | undefined}} ManifestChoices */
/** A case file made: its parts' bytes, its manifest, each finding's pair, the grading facts and every file's bytes by path.
 *  @typedef {{parts: Uint8Array[], manifest: FixtureManifest, pairs: Pairs, facts: GradingFacts, bytesOf: CaseBytes}} CaseFileMade */

/* R27: the checker's words, read as `setup-words` reads them. No test holds a sentence's text (K3810): it compares an answer with
   `W(key, vars)`, or matches it with `like(key, vars)`, a pattern read from the key's sentence with a hole for each `{name}` not
   given. A key is the word table's row (the list always wins) or, while `rows.mjs` is stale, the sentence of the `localize` call
   in the module's source, which is read from there and never copied. */
const SOURCE = new URL("../../../src/case-checker/", import.meta.url);
/** @type {Map<string, string>} */
const OWN = new Map([]);
for (const f of readdirSync(SOURCE).filter(/** @param {string} x */ (x) => x.endsWith(".mjs") && x !== "program.mjs" && x !== "spec.mjs"))
  for (const c of callsOf(readFileSync(new URL(f, SOURCE), "utf8"), f)) OWN.set(c.id, c.en);
/** @type {Map<string, string>} */
const TABLE = new Map(WORD_ROWS.map((r) => [r[0], r[1]]));
/** The sentence of `key`: the word table's, else the module's source's; a key with neither is refused.
 *  @param {string} key @returns {string} */
export const sentenceOf = (key) => {
  const t = TABLE.get(key) ?? OWN.get(key);
  if (t === undefined) throw new Error(`no sentence for ${key}`);
  return t;
};
/** The sentence of `key` with each `{name}` filled from `vars`, as `word` and `localize` fill it (a missing fill is refused).
 *  @param {string} key @param {Vars} [vars] @returns {string} */
export const W = (key, vars = {}) => sentenceOf(key).replace(/\{([A-Za-z0-9_]+)\}/g, /** @param {string} _ @param {string} n */ (_, n) => {
  if (!Object.hasOwn(vars, n) || vars[n] === undefined || vars[n] === null) throw new Error(`W: ${key} needs {${n}}`);
  return String(vars[n]);
});
/** @param {string} t @returns {string} */
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A pattern for the sentence of `key`, each `{name}` of `vars` filled and the others open.
 *  @param {string} key @param {Vars} [vars] @returns {RegExp} */
export function like(key, vars = {}) {
  const parts = sentenceOf(key).split(/\{([A-Za-z0-9_]+)\}/);
  return new RegExp(`^${parts.map((t, i) => (i % 2 === 0 ? escapeRe(t) : Object.hasOwn(vars, t) ? escapeRe(String(vars[t])) : "[^]*")).join("")}$`);
}
/** True when an entry of `list` for `check` has the sentence of `key`, each `{name}` of `vars` filled and the others open.
 *  @param {readonly Said[]} list @param {string} check @param {string} key @param {Vars} [vars] @returns {boolean} */
export const hasLike = (list, check, key, vars = {}) => list.some((e) => e.check === check && like(key, vars).test(e.detail));

/** The SHA-256 of a text (its UTF-8 bytes) or of bytes, in hex. @param {string | Uint8Array} s @returns {string} */
export const sha = (s) => createHash("sha256").update(typeof s === "string" ? Buffer.from(s, "utf8") : s).digest("hex");
/** @type {TextEncoder} */
export const te = new TextEncoder();
/** @type {string} */
export const NOW = "2026-10-02T12:00:00Z";

/** A signing key from a label: its envelope, its public key line and its bare base64.
 *  @param {string} label @returns {SigningKey} */
export function keyFor(label) {
  const seed = createHash("sha256").update(`case-checker:${label}`).digest();
  const env = `BIOKEY-RAW1.bio-ratify.${seed.toString("base64")}`;
  const line = signerPublicLine(env, label);
  const b64 = line.split(" ")[1];
  /* a public key line is always `<type> <base64> <comment>`: never met, as the line above always has its key */
  if (b64 === undefined) throw new TypeError(`fixture: no key in ${line}`);
  return { env, line, b64 };
}
/** A key's fingerprint, from its bare base64. @param {string} b64 @returns {string} */
export const fingerprintOf = (b64) => "SHA256:" + createHash("sha256").update(Buffer.from(b64, "base64")).digest("base64").replace(/=+$/, "");
/** `message` signed by `who`'s key in `ns` (ratification by default), armored.
 *  @param {string} who @param {Uint8Array} message @param {string} [ns] @returns {string} */
export const sign = (who, message, ns = NS_RATIFY) => signSshsig(keyFor(who).env, Buffer.from(message), ns);
/* R3: a member signs their account over `signatures.captureAccountStatement` (its R41). */
/** @param {string} capSha @param {string} text @returns {Uint8Array} */
export const accountMessage = (capSha, text) => captureAccountStatement(capSha, text);

/** @type {string} */
export const GROUP = "lakeshore-tenants";
/** @type {string} */
export const CASE = "CASE-2026-0001";
/** @type {string} */
export const A = "INQ-2026-0001-lease";        // load-bearing member
/** @type {string} */
export const C = "INQ-2026-0003-context";      // supporting member
/** @type {string} */
export const B = "INQ-2026-0002-board";        // reached from A's chain
/** @type {string} */
export const MINUTES = "INFO-2026-0001-minutes";
/** @type {string} */
export const MEMO = "INFO-2026-0002-memo";     // from a source whose identity is withheld
/** @type {string} */
export const OBS = "INFO-2026-0009-observation";
/** @type {string} */
export const MINUTES_BYTES = "%PDF-1.7 the minutes of the board, as captured";
/** @type {string} */
export const MEMO_BYTES = "%PDF-1.7 the memo a clerk handed over";
/** @type {string} */
export const OBS_TEXT = "I watched the board vote by a show of hands.";
/** @type {string} */
export const MINUTES_SHA = sha(MINUTES_BYTES);
/** @type {string} */
export const MEMO_SHA = sha(MEMO_BYTES);
/** @type {string} */
export const OBS_SHA = sha(OBS_TEXT);
/** @type {string} */
export const REF = `imported:${sha("an import")}/INQ-2026-0042-lease`;
/* R20: one calculation A's chain rests on (a count of late payments), with its one input carried as a table. */
/** @type {string} */
export const CALC = "CALC-2026-0001-late";
/** @type {CalcRecipe} */
export const CALC_RECIPE = { method: "bio-calc/1", inputs: [{ name: "pay", kind: "table" }],
  steps: [{ op: "select", as: "late", from: "pay", where: [{ field: "days", test: "gt", value: 30 }] }, { op: "count", as: "n", from: "late" }],
  output: "n" };
const CALC_INPUT_TEXT = canonicalJson({ fields: [{ name: "days", type: "integer" }], rows: [{ days: "10" }, { days: "45" }, { days: "60" }] });
/* canonical JSON spells every object: never met, the value above being one */
if (CALC_INPUT_TEXT === undefined) throw new TypeError("fixture: the calculation's input has no canonical JSON");
/** @type {string} */
export const CALC_INPUT = CALC_INPUT_TEXT;
/** @type {string} */
export const CALC_INPUT_SHA = sha(CALC_INPUT);
/** R20: the path a calculation's input travels at (`case-grammar` R13's `calculation` kind).
 *  @param {string} calc @param {string} inputSha @returns {string | null} */
export const calcInputPath = (calc, inputSha) => CG.caseFilePath("calculation", [calc, inputSha]);
/** R20: a calculation's row as `case-grammar` R18 states it, as the act computed it. `over` changes one field.
 *  @param {CalcRowOver} [over] @returns {CalcRow} */
export function calcRow(over = {}) {
  /** @type {{[name: string]: string}} */
  const inputs = { pay: CALC_INPUT_SHA };
  const key = resultKey(CALC_RECIPE, inputs, { methodVersion: CALC_METHOD });
  const evaluation = evaluate(CALC_RECIPE, { pay: JSON.parse(CALC_INPUT) });
  const result = "result" in evaluation ? evaluation.result : undefined;
  return { calc: CALC, recipe: CALC_RECIPE, inputs, method_version: CALC_METHOD, results: { [key]: result }, result_key: key,
           recompute: "agrees", disclosed: null, ...over };
}
/* R8 (DEC-180 (4)): the memo as a photo carried as its copy, its marked areas covered (`case-carriage` R11's copy and
   label; `case-grammar` R12's `obscured`). */
/** @type {string} */
export const COPY_BYTES = "%PDF-1.7 the memo, faces and plates covered";
/** @type {string} */
export const COPY_SHA = sha(COPY_BYTES);
/** @type {string} */
export const OBSCURED_LABEL = "Faces and plates obscured for publication; the team holds the original";
/** @type {string} */
export const ACCOUNT = "I pulled it from the records office's box on the 3rd.";
/** @type {string} */
export const MEMO_ACCOUNT = "A clerk handed me this memo in person.";

/** @type {TextUnit[]} */
const MINUTES_UNITS = [{ extent: { kind: "pdf-page", page: 0 }, ref: "page 1", text: "Item 7. The lease was approved without a vote." },
                       { extent: { kind: "pdf-page", page: 1 }, ref: "page 2", text: "Adjourned at nine." }];
/** @type {TextUnit[]} */
const MEMO_UNITS = [{ extent: { kind: "pdf-page", page: 0 }, ref: "page 1", text: "Please sign the lease before the meeting." }];
/** A document's extracted text, `case-grammar`'s one spelling (null for units it cannot spell).
 *  @param {readonly TextUnit[]} units @returns {string | null} */
export const extracted = (units) => CG.extractedTextOf(units);

/** @param {{state: string, grade: unknown}} axis @returns {PairAxis} */
const axisOf = (axis) => ({ state: axis.state, grade: axis.grade ?? null });
/* each axis of the pair recomputed, in the order capture, connection, testimony; a recomputation that failed has no axis
   to read, so the fixture stops with a TypeError, as reading a missing axis did */
/** @param {RecomputeAnswer} r @returns {FixturePair} */
const pairOf = (r) => {
  if (!r.ok) throw new TypeError(`fixture: the pair was not recomputed (${r.reason})`);
  return { capture: axisOf(r.capture), connection: axisOf(r.connection), testimony: axisOf(r.testimony) };
};

/** @param {FactLeg} leg @returns {FactLeg[]} */
const oneLeg = (leg) => [leg];

/** The grading facts of each finding, and each pair as the act computed it.
 *  @param {GradingChoices} [choices] @returns {GradingFacts} */
export function gradingFacts({ withImported = false, withCalculation = false } = {}) {
  /** @type {FactLeg[]} */
  const B_legs = [
    { target: MINUTES, kind: "document", role: "supports", grade: "B", grade_axis: "capture", grade_source: "capture", ground: null, captures: [MINUTES_SHA] },
    { target: MEMO, kind: "document", role: "supports", grade: "B", grade_axis: "connection", grade_source: "resolution", ground: null, captures: [MEMO_SHA] }];
  const Bpair = pairOf(recomputePair({ legs: B_legs, version: GRADING_METHOD_VERSION }));
  /** @type {FactLeg[]} */
  const A_legs = [
    { target: MINUTES, kind: "document", role: "supports", grade: "B", grade_axis: "capture", grade_source: "capture", ground: null, captures: [MINUTES_SHA] },
    { target: B, kind: "inquiry", role: "supports", grade: null, grade_axis: null, grade_source: "inherited", ground: null, answer: Bpair },
    ...(withCalculation ? oneLeg({ target: CALC, kind: "calculation", role: "supports", grade: "B", grade_axis: "capture", grade_source: "derived", ground: null }) : []),
    ...(withImported ? oneLeg({ target: REF, kind: "imported", role: "supports", grade: null, grade_axis: null, grade_source: "inherited", ground: null }) : [])];
  /** @type {FactLeg[]} */
  const C_legs = [{ target: OBS, kind: "observation", role: "supports", grade: "D", grade_axis: "testimony", grade_source: "testimony", ground: null }];
  return { [A]: { legs: A_legs }, [B]: { legs: B_legs }, [C]: { legs: C_legs } };
}
/** The pair another group's finding carries, as the case accepts it. @type {LegAnswer} */
export const IMPORTED_PAIR = { capture: { state: "graded", grade: "B" }, connection: { state: "graded", grade: "C" } };
/** Each finding's pair, recomputed from its grading facts; a leg to another group's finding inherits the pair the
 *  accepted row carries for it.
 *  @param {GradingFacts} facts @param {readonly AcceptedPair[]} [accepted] @returns {Pairs} */
export function pairsOf(facts, accepted = []) {
  /** @type {Pairs} */
  const out = {};
  for (const [id, f] of Object.entries(facts)) {
    const legs = f.legs.map((l) => (l.kind === "imported" ? { ...l, answer: accepted.find((r) => r.ref === l.target)?.pair } : l));
    out[id] = pairOf(recomputePair({ legs, version: GRADING_METHOD_VERSION }));
  }
  return out;
}

/** @param {unknown} v @returns {string} */
const q = (v) => (v === null ? "null" : typeof v === "string" ? `"${v}"` : String(v));
/** A front-matter list block's lines: `key:` and each row's fields, or `key: []` when there are none.
 *  @param {string} key @param {readonly FlatRow[]} list @returns {string[]} */
export const rows = (key, list) => (list.length ? [`${key}:`, ...list.flatMap((r) => Object.entries(r)
  .map(([k, v], i) => `${i ? "   " : "  -"} ${k}: ${q(v)}`))] : [`${key}: []`]);

/** @type {readonly ["capture", "connection", "testimony"]} */
const PAIR_AXES = ["capture", "connection", "testimony"];
/* a finding of the roster has its pair; one without stops the fixture with a TypeError, as reading its axis did */
/** @param {Pairs} pairs @param {string} finding @returns {FixturePair} */
const pairIn = (pairs, finding) => {
  const pair = pairs[finding];
  if (pair === undefined) throw new TypeError(`fixture: no pair for ${finding}`);
  return pair;
};

/** The case document's text, `/6` unless `format` names another (`/7`, T31).
 *  @param {CaseDocumentParts} parts @returns {string} */
export function caseDocument({ format = "bio-case-document/6", pairs, bar = { declared: true, capture: "B", connection: "C" }, findings = { [A]: "load_bearing", [C]: "supporting" },
                              pins, materials, attestations, accounts, accepted = [], edition = 2, recorded = null,
                              facts = {}, passages = {}, calculations = [], extra = [], lens = [], omit = [] }) {
  const roster = Object.keys(findings);
  const rec = recorded || pairs;
  const fm = [
    "---", `format: ${format}`, `case_id: ${CASE}`, `case_edition: ${edition}`, "case_project: PROJ-2026-0001-parks",
    'case_scope: "Who approved the lease, and on what record."',
    'bias_acknowledgement: "We expected the board to defer to the vendor."',
    "bias_manifest:", "  in_force: false", '  stated: "no manifest was in force"', "  pins_proposed: 0",
    '  pins_proposed_stated: "no adoption pinned a proposed revision"',
    "bias_manifest_bundles: []", "bias_manifest_pins_proposed: []",
    ...CG.lensBlockLines(lens),
    ...CG.whatChangedBlockLines({ statement: "Added the 2019 minutes.", began_as: "member" }),
    ...rows("case_citations", [{ target: MINUTES, version: "pinned", capture: MINUTES_SHA }]),
    `case_findings: [${roster.join(", ")}]`,
    ...rows("case_roles", Object.entries(findings).map(/** @returns {FlatRow} */ ([m, role]) => ({ target: m, role, version_sha: pins[m], edition: 1 }))),
    "case_tensions: []", "case_tension_sentences: []", "case_tensions_unread: []",
    ...rows("capture_accounts", accounts),
    ...CG.methodBlockLines({ grading: GRADING_METHOD_VERSION, checks: CATALOG_VERSION }),
    ...CG.materialBlockLines({ materials, attestations }),
    ...CG.acceptedWorkBlockLines({ rows: accepted, flags: [] }),
    ...(omit.includes("grading_facts") ? [] : CG.gradingFactsLines(Object.entries(facts).flatMap(([finding, f]) => f.legs.map((l, ord) => ({ finding, ord, ...l }))))),
    ...CG.calculationsLines(calculations),
    ...(omit.includes("passages") ? [] : CG.passagesLines(Object.entries(passages).flatMap(([finding, list]) => list.map((p, ord) => ({ finding, ord, ...p }))))),
    "completeness:", '  statement: "the 2019 permits are not covered"', "  author: alice", "  statement_by: bob",
    '  at: "2026-09-28T00:00:00Z"', "  subject_position: not_sought", '  subject_justification: "the office is closed until October"',
    "  acknowledged: 1",
    ...rows(["completeness", "acknowledgements"].join("_"), [{ kind: "participant", by: "carol", at: "2026-09-27T00:00:00Z" }]),   /* a front-matter key, joined so no sentence of the product is copied (K3962) */
    ...rows("completeness_excluded", [{ target: null, description: "the 2019 permits", reason: "not yet requested" }]),
    "searched:", "  subject_source: case_basis", "  subjects: 2", "searched_levels: []",
    ...(omit.includes("case_strength") ? [] : rows("case_strength", roster.flatMap((m) => PAIR_AXES.map(/** @returns {FlatRow} */ (axis) => ({ target: m, axis, state: pairIn(rec, m)[axis].state, grade: pairIn(rec, m)[axis].grade }))))),
    "case_strength_grounds: []",
    "required_strength:", `  declared: ${bar.declared}`, "  source: project", `  capture: ${bar.capture ?? "null"}`,
    `  connection: ${bar.connection ?? "null"}`, '  detail: ""',
    ...extra,
    "---"];
  const body = ["", `# Case ${CASE} — edition ${edition}`, "", ...CG.whatChangedSectionLines("Added the 2019 minutes."),
                "## Scope", "", "Who approved the lease.", "", "## What This Excludes", "", "the 2019 permits", ""];
  return [...fm, ...body].join("\n");
}

/** A finding's published bytes. @param {string} id @returns {string} */
export const findingText = (id) => `---\nid: ${id}\nobject_type: inquiry\ntitle: "${id}"\nbasis: []\n---\n\nWhat ${id} found.\n`;

/* canonical JSON spells every value but `undefined`, a function and a symbol: never met for the fixture's own manifest
   and for criteria as `FixtureOptions` states them (a list, or null) */
/** @param {readonly object[] | FixtureManifest | null} v @returns {string} */
const canonicalText = (v) => {
  const t = canonicalJson(v);
  if (t === undefined) throw new TypeError("fixture: a value with no canonical JSON");
  return t;
};
/* the fixture's own units always have an extracted text (`extractedTextOf` answers null only for what is no list of
   units): never met */
/** @param {readonly TextUnit[]} units @returns {string} */
const extractedOf = (units) => {
  const t = extracted(units);
  if (t === null) throw new TypeError("fixture: units with no extracted text");
  return t;
};

/** The whole case, as text by path, before packing. `opts` change one thing for a negative control.
 *  @param {FixtureOptions} [opts] @returns {CaseTextsMade} */
export function caseFiles(opts = {}) {
  const facts = opts.facts || gradingFacts(opts);
  /** @type {Array<AcceptedPair & {[field: string]: unknown}>} */
  const accepted = opts.withImported ? [{ member: A, leg_of: A, ref: REF, group: "riverside-watch", case: "CASE-2026-0007", edition: 2,
    finding: "INQ-2026-0042-lease", manifest_sha: sha("their manifest"), pair: IMPORTED_PAIR, result: "recreated", gaps: null,
    accepted_by: "olive", accepted_at: NOW, reason: "We recreated it and read it twice." }] : [];
  const pairs = pairsOf(facts, accepted);
  const findings = opts.findings || { [A]: "load_bearing", [C]: "supporting" };
  /** @type {CaseTexts} */
  const texts = new Map([]);
  /** @param {string} kind @param {string | readonly string[] | null} key @param {string | null} text */
  const put = (kind, key, text) => texts.set(CG.caseFilePath(kind, key), text);
  /** @type {{[finding: string]: string}} */
  const pins = {};
  for (const id of [A, B, C]) {
    put("finding", id, findingText(id));
    if (findings[id]) { const pin = sha(findingText(id)); pins[id] = pin; put("finding_signature", id, sign(opts.findingSigner || "alice", ratifyStatement(id, pin))); }
    put("grading_facts", id, JSON.stringify(facts[id]));
  }
  const passageExtent = { kind: "pdf-page", page: 0 };
  /** @type {Passage} */
  const passage = { content_id: contentIdFor(MINUTES_SHA, passageExtent, null), capture_sha: MINUTES_SHA, extent: passageExtent, chain: null,
                    quoted: opts.quoted || "The lease was approved without a vote." };
  /** @type {{[finding: string]: Passage[]}} */
  const passages = { [A]: [passage], [B]: [], [C]: [] };
  for (const [id, list] of Object.entries(passages)) put("passages", id, JSON.stringify(list));
  put("document", MINUTES, MINUTES_BYTES);
  put("extracted_text", MINUTES, extractedOf(MINUTES_UNITS));
  /* the original never travels when the memo is carried as its copy (`case-grammar` R13) */
  if (opts.obscureMemo) put("obscured", MEMO, opts.copyBytes ?? COPY_BYTES);
  else { put("document", MEMO, MEMO_BYTES); put("extracted_text", MEMO, extractedOf(MEMO_UNITS)); }
  put("observation", OBS, OBS_TEXT);
  const calculations = opts.calculations || (opts.withCalculation ? [calcRow(opts.calcRow)] : []);
  /* each row's file, its inputs by their hashes and the PROV-O rendering, as `public-read` R23 packs them */
  for (const row of calculations) put("calculation", row.calc, CG.calculationFileText(row));
  if (calculations.length) put("calculation", "prov", CG.provOf(calculations));
  if (calculations.length && !opts.dropCalcInput) texts.set(calcInputPath(CALC, opts.calcInputSha ?? CALC_INPUT_SHA), opts.calcInput ?? CALC_INPUT);
  /** @type {MaterialRow} */
  const memoRow = { ref: MEMO, kind: "document", sha: MEMO_SHA, text_sha: sha(extractedOf(MEMO_UNITS)), origin: "Withheld: the source did not consent to be named",
    archived_copy: null, included: opts.obscureMemo ? false : opts.memoIncluded ?? true, rests_under: "load_bearing" };
  if (opts.obscureMemo) memoRow.obscured = { copy: COPY_SHA, label: OBSCURED_LABEL };
  /** @type {MaterialRow[]} */
  const materials0 = [
    { ref: MINUTES, kind: "document", sha: MINUTES_SHA, text_sha: sha(extractedOf(MINUTES_UNITS)), origin: "https://records.example/minutes.pdf",
      archived_copy: "https://archive.example/minutes", included: true, rests_under: "load_bearing" },
    memoRow,
    { ref: OBS, kind: "observation", sha: OBS_SHA, text_sha: null, origin: "a member's observation", archived_copy: null, included: true,
      rests_under: "supporting" }];
  const materials = opts.materialRows ? opts.materialRows(materials0) : materials0;
  /** @type {AccountRow} */
  const minutesAccount = { capture: MINUTES_SHA, by: "alice", at: NOW, text_b64: Buffer.from(ACCOUNT).toString("base64"),
    signature_b64: Buffer.from(sign("alice", accountMessage(MINUTES_SHA, ACCOUNT))).toString("base64") };
  /** @type {AccountRow} */
  const memoAccount = { capture: MEMO_SHA, by: "bob", at: NOW, text_b64: Buffer.from(MEMO_ACCOUNT).toString("base64"),
    signature_b64: Buffer.from(sign(opts.memoAccountSigner || "bob", opts.memoAccountMessage || accountMessage(MEMO_SHA, opts.memoAccountSigned || MEMO_ACCOUNT), opts.memoAccountNamespace)).toString("base64") };
  /** @type {AccountRow[]} */
  const accounts0 = [minutesAccount, memoAccount];
  const accounts = opts.accountRows ? opts.accountRows(accounts0) : accounts0;
  /** @type {AttestationRow[]} */
  const attestations0 = [
    { ref: MINUTES, by_kind: "member", by: "alice", level: "name", at: NOW, signature: minutesAccount.signature_b64 },
    { ref: MINUTES, by_kind: "project", by: "PROJ-2026-0001-parks", at: NOW, recorded_in: MINUTES },
    { ref: MINUTES, by_kind: "group", by: GROUP },
    { ref: MEMO, by_kind: "member", by: "bob", level: "cover", at: NOW, signature: memoAccount.signature_b64 },
    { ref: MEMO, by_kind: "group", by: GROUP },
    { ref: OBS, by_kind: "member", by: null, level: "group", at: NOW }];
  const attestations = opts.attestationRows ? opts.attestationRows(attestations0) : attestations0;
  const doc = caseDocument({ format: opts.format, pairs, findings, pins, materials, attestations, accounts, accepted, bar: opts.bar,
    recorded: opts.recorded ? opts.recorded(pairs) : null, facts: opts.signedFacts || facts, passages: opts.signedPassages || passages,
    calculations, extra: opts.docLines || [], lens: opts.lens || [], omit: opts.omit || [] });
  put("case_document", null, doc);
  /* R22: the edition's criteria rows, as `public-read` R33 carries them (a list in canonical JSON; text as given) */
  if (opts.criteria !== undefined) put("criteria", null, typeof opts.criteria === "string" ? opts.criteria : canonicalText(opts.criteria));
  put("case_signature", null, sign(opts.caseSigner || "group", caseRatifyStatement(CASE, 2, sha(doc))));
  if (opts.mutate) opts.mutate(texts);
  return { texts, pairs, facts };
}

/** The manifest over the files (path order), with each part's fingerprint by `case-grammar`'s one spelling.
 *  @param {readonly ListedFile[]} listed @param {ManifestChoices} [choices] @returns {FixtureManifest} */
export function manifestFor(listed, { keys = ["group", "alice", "bob"], over = {} } = {}) {
  const files = [...listed].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const parts = [...new Set(files.map((f) => f.part))].sort((a, b) => a - b).map(/** @returns {ManifestPart} */ (index) => {
    const mine = files.filter((f) => f.part === index);
    return { index, ...CG.casePartDigest(files, index) };
  });
  const doc = files.find((f) => f.kind === "case_document");
  /* a case file with a discriminated path is `/4`, one carrying the kind `/3` adds is `/3`, one carrying a kind `/2` adds `/2` (`case-grammar` R13); else `/1`,
     as every case file before T36 */
  const v3 = files.some((f) => f.kind === "obscured");
  const v2 = files.some((f) => ["archive", "container", "criteria"].includes(f.kind));
  /* G50: a case file with a discriminated path (a `ref` on several rows, a capture a segment of the path) is `/4` */
  const v4 = files.some((f) => { const e = CG.caseFileEntryOf(f.path); return !!(e && e.capture); });
  return { format: v4 ? "bio-case-file/4" : v3 ? "bio-case-file/3" : v2 ? "bio-case-file/2" : "bio-case-file/1", group: GROUP, case: CASE, edition: 2, case_document_sha: doc ? doc.sha256 : null,
           keys: keys.map((k) => ({ key: keyFor(k).line, fingerprint: fingerprintOf(keyFor(k).b64) })), parts, files, ...over };
}

/* a text the grammar could not spell (null) stops the fixture with a TypeError, as making bytes of it did */
/** @param {string | null} text @returns {string} */
const textOf = (text) => {
  if (text === null) throw new TypeError("fixture: a file with no text");
  return text;
};
/* a path the grammar did not spell (null) stops the fixture with a TypeError, as reading its kind did */
/** @param {string | null} path @returns {string} */
const spelled = (path) => {
  if (path === null) throw new TypeError("fixture: a file with no path");
  return path;
};
/* the kind of a path the fixture spelled: never null for one the grammar spells */
/** @param {string} path @returns {string} */
const kindOfPath = (path) => {
  const entry = CG.caseFileEntryOf(path);
  if (entry === null) throw new TypeError(`fixture: no kind for ${path}`);
  return entry.kind;
};
/* every listed path has its bytes, the list being read from them */
/** @param {CaseBytes} bytesOf @param {string | null} path @returns {Buffer} */
const bytesAt = (bytesOf, path) => {
  const b = bytesOf.get(path);
  if (b === undefined) throw new TypeError(`fixture: no bytes for ${path}`);
  return b;
};

/** A case file's parts as bytes: the files split into `parts` parts (round robin by path), the complete edition rendered
 *  from the rest, every part carrying the same manifest. `edit(bytesByPath)` changes carried bytes after the manifest is
 *  written (a tampered file); `unlisted` (a Map of path → bytes) adds entries to the first part that the manifest does not
 *  list.
 *  @param {FixtureOptions} [opts] @returns {CaseFileMade} */
export function caseFile(opts = {}) {
  const { texts, pairs, facts } = caseFiles(opts);
  const n = opts.parts || 1;
  /** @type {CaseBytes} */
  const bytesOf = new Map([...texts].map(([p, t]) => [p, Buffer.from(textOf(t), "utf8")]));
  /** @returns {ListedFile[]} */
  const listedOf = () => [...bytesOf.keys()].sort().map((p, i) => { const path = spelled(p);
    return { path, sha256: sha(bytesAt(bytesOf, path)), bytes: bytesAt(bytesOf, path).length, part: (i % n) + 1, kind: kindOfPath(path) }; });
  const pre = manifestFor(listedOf(), opts);
  const ce = CG.completeEditionOf({ format: pre.format, group: pre.group, case: pre.case, edition: pre.edition,
    case_document_sha: pre.case_document_sha, keys: pre.keys,
    files: listedOf().map((f) => ({ path: f.path, kind: f.kind, sha256: f.sha256, bytes: f.bytes, content: new Uint8Array(bytesAt(bytesOf, f.path)) })) });
  bytesOf.set(CG.caseFilePath("complete_edition"), Buffer.from(opts.completeEdition ?? ce, "utf8"));
  const listed = listedOf();
  const manifest = manifestFor(listed, opts);
  if (opts.manifest) opts.manifest(manifest);
  const carried = new Map(bytesOf);
  if (opts.edit) opts.edit(carried);
  const manifestBytes = Buffer.from(canonicalText(manifest), "utf8");
  /** @type {Uint8Array[]} */
  const parts = [];
  for (let i = 1; i <= n; i++) {
    const entries = [{ name: CG.CASE_FILE_MANIFEST_PATH, bytes: new Uint8Array(manifestBytes) },
      ...listed.filter((f) => f.part === i && carried.has(f.path)).map((f) => ({ name: f.path, bytes: new Uint8Array(bytesAt(carried, f.path)) })),
      ...(i === 1 && opts.unlisted ? [...opts.unlisted].map(([name, b]) => ({ name, bytes: new Uint8Array(b) })) : [])];
    const z = serialiseContainer(entries);
    if (!z.ok) throw new Error(`fixture: ${z.reason}`);
    /* a container serialised is always its bytes: never met */
    if (!(z.bytes instanceof Uint8Array)) throw new TypeError("fixture: a container with no bytes");
    parts.push(z.bytes);
  }
  return { parts, manifest, pairs, facts, bytesOf };
}

/** An answer's findings, by finding. @template {{finding: string}} F @param {{findings: readonly F[]}} answer @returns {{[finding: string]: F}} */
export const byId = (answer) => Object.fromEntries(answer.findings.map((f) => [f.finding, f]));
