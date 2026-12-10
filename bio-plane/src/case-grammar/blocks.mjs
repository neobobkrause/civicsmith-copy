/* case-grammar — the `captures:` and `sources:` blocks of a `/5` or later case document (requirements:
 * `build/requirements/case-grammar.md` R1, R6, R27 (`caseDocumentBlocks`), R28 (`sourceRowsStanding`); N888, K2767;
 * copied from `publication/blocks.mjs` (K651), where they were publication R20, whose readers R51 and R52 the
 * comments below still cite as `publication`'s; N364: DEC-81 items 1 and 3, DEC-78 item 5; K497, K509).
 * `case-authoring` writes them (its R14, R35–R37) with the line builders here, so the bytes are written one way, and
 * this is the one reading of them, beside R1's predicates, so no module parses them a second way.
 *
 * THE BLOCKS, as a `/5` document's front matter carries them (arrays of flat rows, the only grammar `parseFrontmatter`
 * reads, so a nested list is a block of its own keyed by its capture):
 *   captures:          one row per capture a member rests on: `capture`, `member`, `grade`, `grade_basis`,
 *                      `co_attested`, `timestamp_at`, `co_archive`, `late`, `self_attested_only`; an acknowledged
 *                      capture adds `acknowledgement_reason`, `acknowledged_by`, `acknowledged_at` and `sentence`.
 *   capture_accounts:  one row per signed account of a capture (`capture.captureAccountsOf`): `capture`, `by`, `at`,
 *                      `text_b64`, `signature_b64`, base64 of the exact bytes, so the signature still verifies.
 *   sources:           one row per statement about the source behind a capture: `capture`, `stated`, `basis`.
 *
 * WHAT A `sources:` ROW MAY SAY (R51, R52; DEC-78 item 5). Only what `sources.publishableAt({audience: "public"})`
 * answered, spelled by `sourceStatement`, with its basis (`consent` or `public_elsewhere`); or, with nothing publishable,
 * `unnamedSourceStatement` with `basis: null`. It names no source id and no entry id: either would let a reader tie two
 * captures, or two cases, to one person, which `publishableAt` never answered. So the commit re-derives the sources
 * behind each capture and compares spellings (`sourceRowsStanding`). Pure; nothing here throws. */

import { parseFrontmatter } from "../record-grammar/index.mjs";
import { caseDocumentRequiresTensionSection } from "./formats.mjs";
import { WORDS, wordsOfFormat } from "./words.mjs";
import { isList, isObject, objectsOrLists } from "./kinds.mjs";
/** @import { FrontMap, FrontList, FrontValue } from "../record-grammar/frontmatter.mjs" */
/** @import { List, Row } from "./kinds.mjs" */

/**
 * R27: one signed account of a capture, read back: its bytes decoded exactly, null where undecodable.
 * @typedef {{by: FrontValue, at: FrontValue, text: string | null, signature: string | null}} CaptureAccount
 */
/**
 * R27: an acknowledged capture's acknowledgement, read back.
 * @typedef {{reason: FrontValue, acknowledged_by: FrontValue, at: FrontValue, sentence: FrontValue}} CaptureAcknowledgement
 */
/**
 * R27: one `captures:` row read back, every value as written (`"null"` and an absent field read null; the three flags
 * true, false or null).
 * @typedef {Object} CaptureRow
 * @property {FrontValue} capture
 * @property {FrontValue} member
 * @property {FrontValue} grade
 * @property {FrontValue} grade_basis
 * @property {boolean | null} co_attested
 * @property {FrontValue} timestamp_at
 * @property {FrontValue} co_archive
 * @property {boolean | null} late
 * @property {boolean | null} self_attested_only
 * @property {CaptureAccount[]} accounts
 * @property {CaptureAcknowledgement} [acknowledgement] only on an acknowledged capture
 */
/**
 * R27: one `sources:` row read back.
 * @typedef {{capture: FrontValue, stated: FrontValue, basis: FrontValue}} SourceRow
 */
/**
 * R27: the two blocks one case document states, and why one is null when one is.
 * @typedef {{captures: CaptureRow[] | null, sources: SourceRow[] | null, detail: string | null}} CaseDocumentBlocks
 */
/**
 * R28: a `sources:` row that no longer holds, as it was read.
 * @typedef {{capture: string | null, stated: string | null, basis: unknown}} FailedSourceRow
 */
/**
 * R28: what `publishable(capture)` answers: every entry `publishableAt` answers now over the sources behind the capture,
 * and the receipt's time; null when no source stands behind it.
 * @typedef {(capture: string) => unknown} Publishable
 */

/** R1: the fields of a `captures:` row, in the order they are written. */
export const CAPTURE_FIELDS = Object.freeze(["capture", "member", "grade", "grade_basis", "co_attested", "timestamp_at",
  "co_archive", "late", "self_attested_only"]);
/** R1: the fields an acknowledged (self-attested only) capture adds. */
export const ACKNOWLEDGEMENT_FIELDS = Object.freeze(["acknowledgement_reason", "acknowledged_by", "acknowledged_at",
  "sentence"]);
/** R1: the fields of a `sources:` row. */
export const SOURCE_FIELDS = Object.freeze(["capture", "stated", "basis"]);
/** R1, R28: the bases a stated source row may carry (sources R8), and null for the unnamed statement. */
export const SOURCE_BASES = Object.freeze(["consent", "public_elsewhere"]);

/** R27: why a document older than `/5` answers both blocks null. */
export const BLOCKS_PREDATE_SENTENCE = "this case document's format predates the statement of each capture's grade, "
  + "co-attestation and source, so it states none; that is not a statement that there were none";
/** R27: a `/5` or later document that carries no readable block: what it stated is undetermined, never filled. */
export const BLOCK_UNREADABLE_SENTENCE = "this case document declares a format that states each capture's grade, "
  + "co-attestation and source, but carries no readable block for it, so what it stated is undetermined";
/** `publication` R51 (sources R4): how an entry recorded without its value is stated, in the `/7`-and-earlier words
 *  (R33: a `/8` document says "team", `./words.mjs`; this is the frozen `"group"` sentence). */
export const NOT_RECORDED_STATED = WORDS.group.notRecorded;

/* A value on one front-matter line (R2): line breaks folded, quotes and backslashes made apostrophes, trimmed (as the
   deleted store's `#fmSafe` was); so the text written is the text read back, and a spelling compares equal to itself.
   One spelling for the blocks, the attribution run and R8's and R9's blocks (`./index.mjs` re-exports it). */
/** @param {unknown} s @returns {string} */
export const fmSafe = (s) => String(s ?? "").replace(/[\r\n]+/g, " ").replace(/["\\]/g, "'").trim();
const oneLine = fmSafe;
/** @param {unknown} s @returns {string} */
const quoted = (s) => `"${oneLine(s)}"`;
/** @param {unknown} v @returns {string} */
const scalar = (v) => (v === null || v === undefined ? "null" : typeof v === "boolean" ? String(v)
  : typeof v === "number" && Number.isFinite(v) ? String(v) : quoted(v));
/** @param {FrontValue | undefined} v @returns {FrontValue} */
const val = (v) => (v === undefined || v === null || v === "null" ? null : v);
/** @param {FrontValue | undefined} v @returns {boolean | null} */
const bool = (v) => (v === true || v === "true" ? true : v === false || v === "false" ? false : null);
/** @param {unknown} s @returns {string} */
const b64 = (s) => Buffer.from(String(s ?? ""), "utf8").toString("base64");
/* R27: an account's bytes read back, or null where undecodable: a value that is not strict base64 (Node's decoder would
   skip the bad characters and answer what was left), or whose bytes are not UTF-8, reads null, never a guess (R6). */
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const utf8 = new TextDecoder("utf-8", { fatal: true });
/** @param {FrontValue | undefined} s @returns {string | null} */
const unb64 = (s) => {
  try { return typeof s === "string" && s && BASE64.test(s) ? utf8.decode(Buffer.from(s, "base64")) : null; } catch { return null; }
};
/** @param {string} key @param {readonly Row[]} rows @param {readonly string[]} fields @returns {string[]} */
const rowsBlock = (key, rows, fields) => (rows.length
  ? [`${key}:`, ...rows.flatMap((r) => fields.filter((f) => f in r).map((f, i) => `${i ? "   " : "  -"} ${f}: ${scalar(r[f])}`))]
  : [`${key}: []`]);

/** R28 (`publication` R51, R52): the one spelling of what the public may be told of one entry `sources.publishableAt` answered: its kind
 *  (and attribute), then its value, or that it is known without its value; a pseudonym link names the other source as
 *  answered; a hostile entry adds the exposer's claim sentence. Null for anything that is not an entry. R33: the
 *  not-recorded sentence is spelled in the words of the document's format, `format` (the format in force when none is
 *  given), so a `/7` row keeps "the group" and a `/8` row says "the team".
 *  @param {unknown} entry
 *  @param {unknown} [format]
 *  @returns {string | null} */
export function sourceStatement(entry, format) {
  if (!isObject(entry) || typeof entry.kind !== "string" || !entry.kind) return null;
  const label = entry.attribute ? `${entry.kind} ${entry.attribute}` : entry.kind;
  const what = entry.kind === "pseudonym_link" ? `the same person as ${entry.to ?? "another source"}`
    : typeof entry.value === "string" && entry.value.trim() ? entry.value
    : wordsOfFormat(format).notRecorded;
  return oneLine(`${label}: ${what}${entry.how === "hostile" && entry.claim ? ` (${entry.claim})` : ""}`);
}

/** R1, R14 (DEC-112 (5), DEC-119 (1); `case-authoring` R37, K1134 reading 6): how a source whose identity a case
 *  withholds is labeled, and the reason it states. The reason names the source's lack of consent and of a public
 *  record (`sources` R8), never what was withheld. The words are the UX stream's; until it gives them, these. */
export const WITHHELD_SOURCE_LABEL = "Withheld";
export const WITHHELD_SOURCE_REASON = "the source has not consented to being named, and no public record names them";

/** R28 (`publication` R51; case-authoring R37; K1315 (8)): the statement for a capture whose source has nothing publishable, its identity
 *  withheld: the label, its reason, and the receipt's digest and time. The one spelling (it was "an unnamed source").
 *  @param {unknown} [given] `{capture, received}`
 *  @returns {string} */
export function unnamedSourceStatement(given) {
  /** @type {Row} */
  const g = isObject(given) ? given : {};
  const { capture = null, received = null } = g;
  return oneLine(`${WITHHELD_SOURCE_LABEL}: ${WITHHELD_SOURCE_REASON}; received as `
    + `${capture ?? "an undetermined digest"} at ${received ?? "an undetermined time"}`);
}
/** R1: the same statement by the name case-authoring R37 gives it.
 *  @type {(given?: unknown) => string} */
export const withheldSourceStatement = unnamedSourceStatement;

/** R1, R14: whether a `sources:` row states its source's identity withheld: a row with no basis, which is the withheld
 *  statement (or the unnamed one an older preparation wrote).
 *  @param {unknown} row
 *  @returns {boolean} */
export const sourceRowWithheld = (row) => isObject(row) && (row.basis ?? null) === null
  && typeof row.stated === "string" && row.stated.length > 0;

/** R1: the `sources:` block's lines, from `[{capture, stated, basis}]`.
 *  @param {unknown} rows
 *  @returns {string[]} */
export function sourceBlockLines(rows) {
  const list = objectsOrLists(rows)
    .map((r) => ({ capture: r.capture ?? null, stated: r.stated ?? null, basis: r.basis ?? null }));
  return rowsBlock("sources", list, SOURCE_FIELDS);
}

/** R1: the `captures:` and `capture_accounts:` blocks' lines, from `[{capture, member, grade, grade_basis,
 *  co_attested, timestamp_at, co_archive, late, self_attested_only, acknowledgement?: {reason, acknowledged_by, at,
 *  sentence}, accounts?: [{by, at, text, signature}]}]`.
 *  @param {unknown} rows
 *  @returns {string[]} */
export function captureBlockLines(rows) {
  const list = objectsOrLists(rows);
  const caps = list.map((r) => {
    /** @type {Row} */
    const row = {};
    for (const f of CAPTURE_FIELDS) row[f] = r[f] ?? null;
    const a = isObject(r.acknowledgement) ? r.acknowledgement : null;
    return a ? { ...row, acknowledgement_reason: a.reason ?? null, acknowledged_by: a.acknowledged_by ?? null,
                 acknowledged_at: a.at ?? null, sentence: a.sentence ?? null } : row;
  });
  const accounts = list.flatMap((r) => objectsOrLists(r.accounts)
    .map((x) => ({ capture: r.capture ?? null, by: x.by ?? null, at: x.at ?? null, text_b64: b64(x.text),
                   signature_b64: b64(x.signature) })));
  return [...rowsBlock("captures", caps, [...CAPTURE_FIELDS, ...ACKNOWLEDGEMENT_FIELDS]),
          ...rowsBlock("capture_accounts", accounts, ["capture", "by", "at", "text_b64", "signature_b64"])];
}

/* R27: the members of a block that are objects, in order, each read as a row: a map as it is, and a list, which has no
   named field, as a row with none (every field of it reads absent, as it always did); none when the block is not a
   list. */
/** @param {FrontValue | undefined} block @returns {FrontMap[]} */
const blockRows = (block) => (Array.isArray(block) ? block : [])
  .flatMap((r) => (r !== null && typeof r === "object" ? [Array.isArray(r) ? {} : r] : []));

/** R27: the two blocks one case document's bytes state: `{captures, sources, detail}`, the one reading of R1's
 *  `captures:`, `capture_accounts:` and `sources:` blocks. Both null (with `detail`) for a document before `/5`; a `/5`
 *  or later document missing a block answers that block null and says so. Each capture carries its `accounts` (decoded,
 *  exact; null where undecodable) and, when acknowledged, its `acknowledgement`. Pure; never throws.
 *  @param {unknown} text a case document's bytes, as text
 *  @returns {CaseDocumentBlocks} */
export function caseDocumentBlocks(text) {
  try {
    /** @type {FrontMap} */
    const fm = parseFrontmatter(String(text ?? "")).data || {};
    if (!caseDocumentRequiresTensionSection(fm)) return { captures: null, sources: null, detail: BLOCKS_PREDATE_SENTENCE };
    /** @type {Map<string, CaptureAccount[]>} */
    const accounts = new Map([]);
    for (const a of blockRows(fm.capture_accounts)) {
      if (typeof a.capture !== "string") continue;
      const account = { by: val(a.by), at: val(a.at), text: unb64(a.text_b64), signature: unb64(a.signature_b64) };
      const held = accounts.get(a.capture);
      if (held) held.push(account); else accounts.set(a.capture, [account]);
    }
    const captures = isList(fm.captures)
      ? blockRows(fm.captures).map((r) => {
          /** @type {CaptureRow} */
          const out = { capture: val(r.capture), member: val(r.member), grade: val(r.grade), grade_basis: val(r.grade_basis),
                        co_attested: bool(r.co_attested), timestamp_at: val(r.timestamp_at), co_archive: val(r.co_archive),
                        late: bool(r.late), self_attested_only: bool(r.self_attested_only),
                        accounts: (typeof r.capture === "string" ? accounts.get(r.capture) : undefined) || [] };
          if ("acknowledgement_reason" in r || "acknowledged_by" in r)
            out.acknowledgement = { reason: val(r.acknowledgement_reason), acknowledged_by: val(r.acknowledged_by),
                                    at: val(r.acknowledged_at), sentence: val(r.sentence) };
          return out;
        })
      : null;
    const sources = isList(fm.sources)
      ? blockRows(fm.sources).map((r) => ({ capture: val(r.capture), stated: val(r.stated), basis: val(r.basis) }))
      : null;
    return { captures, sources,
             detail: captures && sources ? null : BLOCK_UNREADABLE_SENTENCE };
  } catch {
    return { captures: null, sources: null, detail: BLOCK_UNREADABLE_SENTENCE };
  }
}

/* R28: a value whose named members are read as they are: any object, a list or a function (a value of any other kind
   has none of the members read here, so it reads them all absent). */
/** @param {unknown} v @returns {v is Row} */
const hasFields = (v) => (v !== null && typeof v === "object") || typeof v === "function";
/** R28: an answer of `publishable` that can hold a row: an object whose `entries` is a list.
 *  @typedef {{entries: List, [field: string]: unknown}} PublishableAnswer */
/** @param {unknown} f @returns {f is Publishable} */
const isPublishable = (f) => typeof f === "function";
/** @param {unknown} p @returns {p is PublishableAnswer} */
const isPublishableAnswer = (p) => isObject(p) && isList(p.entries);

/** R28 (`publication` R51, R52): which `sources:` rows no longer hold, `[{capture, stated, basis}]` in input order. R33: a
 *  stored row is compared with the sentence of the version its document states, `format` (the format in force when none
 *  is given), so a row signed in the `/7` words still holds and a `/8` row is compared with the "team" sentence.
 *  `publishable(capture)` answers, for the capture, `{entries, received}`: every entry `publishableAt({audience:
 *  "public", at})` answers now over the sources behind it, and the receipt's time, or null when no source stands behind
 *  the capture; it is asked once per distinct capture, never for a row whose `capture` is not a string, and one that
 *  throws counts as null. A row holds when its `stated` and `basis` are an answered entry's, or when it is the
 *  capture's withheld statement (`unnamedSourceStatement`) with `basis: null`; every other row is answered, so nothing
 *  is stated that `publishableAt` did not answer at the commit. FAIL CLOSED: an answer that is not an object, or whose
 *  `entries` is not a list, holds no row of that capture. Pure; never throws.
 *  @param {unknown} rows
 *  @param {unknown} publishable a `Publishable`; anything else answers as one that throws
 *  @param {unknown} [format]
 *  @returns {FailedSourceRow[]} */
export function sourceRowsStanding(rows, publishable, format) {
  /** @type {FailedSourceRow[]} */
  const failed = [];
  /** @type {Map<string, PublishableAnswer | null>} */
  const cache = new Map([]);
  for (const r of isList(rows) ? rows : []) {
    /** @type {string | null} */
    let capture = null;
    /** @type {string | null} */
    let stated = null;
    /** @type {unknown} */
    let basis = null;
    try {
      capture = hasFields(r) && typeof r.capture === "string" ? r.capture : null;
      stated = hasFields(r) && typeof r.stated === "string" ? oneLine(r.stated) : null;
      basis = hasFields(r) ? r.basis ?? null : null;
    } catch { /* a row that cannot be read holds nothing: answered below with what was read */ }
    if (capture !== null && !cache.has(capture)) {
      /** @type {unknown} */
      let p = null;
      try { p = isPublishable(publishable) ? publishable(capture) : null; } catch { p = null; }
      cache.set(capture, isPublishableAnswer(p) ? p : null);
    }
    const p = capture === null ? null : cache.get(capture);
    let holds = false;
    try {
      holds = !!p && stated !== null && (basis === null
        ? stated === unnamedSourceStatement({ capture, received: p.received })
        : typeof basis === "string" && SOURCE_BASES.includes(basis)
          && p.entries.some((e) => hasFields(e) && e.basis === basis && sourceStatement(e, format) === stated));
    } catch { holds = false; }
    if (!holds) failed.push({ capture, stated, basis });
  }
  return failed;
}
