/* SK-8 — THE EXTRACT ROLE'S PRODUCTIONS, AND THE FIRST EMISSION OF THE `ai` STEP.
 *
 * `BIO_Assistant_and_AI_Roles_v0_1.md` §7.3 is this module's authority and it
 * decided three things that are the shape of this file rather than background:
 *
 *   1. THE PILOT'S EXCLUSION IS CORRECTED, NOT LIFTED. The assistant pilot is
 *      READ-ONLY and its credential mints nothing. Nothing here widens it, and
 *      `ASSISTANT-PILOT.md` §5 exclusion 1 now says WHY.
 *   2. EXTRACT RUNS IN DEC-62's RUN — the object that already bounds, logs,
 *      resumes and checks a machine credential's work. **No new runtime, no new
 *      credential class, no new fence**, which is the test a correct answer had
 *      to pass, because a second place where a machine writes is a second place
 *      every fence must be re-proved. So this module holds no credential logic,
 *      no viewer gate, no attestation rule and no refusal family of its own: it
 *      is a VOCABULARY and four pure predicates, and every fence it relies on is
 *      already somewhere else and is cited at the site.
 *   3. THE SUBJECT AND THE OBJECTIVE STAY THE MEMBER'S (DEC-24 rule 2). A run
 *      begins on a member's act. This module cannot start one and does not know
 *      how.
 *
 * WHAT IT PRODUCES is `EXTRACTION-BREADTH-DESIGN.md` §4's table, unchanged, and
 * this item builds exactly its THIRD row: *a proposed reading — entities and
 * facts the registered readers did not find — carrying an `ai(function, version)`
 * step, its grade earned by what it names (an identifier in the text earns B as
 * today; a name C), never A, labelled.*
 *
 * ===================================================================== *
 * THE STEP, AND WHY IT IS `engine` AND NOT `function`
 * ===================================================================== *
 *
 * The design writes the step as `ai(function, version)`. The STEP AS LANDED —
 * I2's chain grammar, `textchain.mjs` `STEP_KINDS.ai`, designed at CPDF-10 and
 * emitted by nothing until this file — carries the performer in `engine`,
 * shared with the `ocr` step, and `checkChain` REFUSES an `ai` step that names
 * none (`TEXT_CHAIN_STEP_UNNAMED`). So `engine` IS the function: one field, one
 * refusal, one renderer (`describeChain` prints `engine (version)` for both
 * kinds). **A second field spelled `function` would be a shape change to I2 for
 * a producer's convenience** — the interface's first producer confirms the
 * designed shape rather than reshaping it on arrival, which is what IC-2's
 * CONFIRMED entries have meant since COFF-3.
 *
 * ONE INEXACTNESS IS STATED RATHER THAN SMOOTHED, and it is reported as a design
 * gap rather than fixed here: `STEP_KINDS.ai.label` reads *"a model rewrote the
 * text"*, and a proposed reading rewrites NOTHING — it reads text the record
 * already holds and proposes what that text names. The label therefore claims
 * MORE machine handling than happened, which is the conservative direction (it
 * can only weaken what a reader believes about the text, never strengthen it),
 * and it is I2's word, not this area's, so it is raised and not edited.
 *
 * ===================================================================== *
 * WHY A PROPOSED READING IS NOT WRITTEN INTO `readings`
 * ===================================================================== *
 *
 * §7.3 (6): an uncited machine-minted row is a PROPOSAL, *"never counted as
 * extraction coverage"*. `readings` / `reading_refs` / `reading_ref_terms` ARE
 * the extraction coverage — they are what `op=readingref`, `op=readingname`, the
 * recogniser and every earned-connection tier read. Writing a machine's proposal
 * into them would make the proposal count as coverage BY CONSTRUCTION, and no
 * label on top could undo it: the counts would already be wrong. So a proposed
 * reading lives in its own table and the separation is structural rather than
 * enforced by a predicate somebody has to remember to apply.
 *
 * AND THE SAME REASONING, INVERTED, IS WHY THE `ai` STEP IS NOT ON THE CONTENT
 * ROW'S CHAIN. A content row's id is `hash(capture, extent, chain)` (REC-82,
 * SK-7) and that is exactly what lets a member's later citation of the same
 * passage FIND the machine's row instead of minting a second one — which is
 * 5.7's third clause and the whole mechanism by which a proposal becomes part of
 * a finding. Appending an `ai` step to the chain a minted row carries would
 * change the id, the member's citation would mint a DIFFERENT row, and the
 * machine's proposal could never be cited by anybody. The machine did not
 * transcribe the passage; the capture's chain is the passage's chain, untouched.
 * The `ai` step belongs to the READING, which is what the machine actually
 * derived.
 */

import { BASIS_GRADES } from "./record-grammar/grades.mjs";
import { appendStep, checkChain, derivationCap, readingSource } from "./textchain.mjs";
import { word, localize } from "./setup-words/index.mjs";
/** @import { Chain, Refusal as ChainRefusal } from "./textchain.mjs" */

/**
 * A proposed reference as a machine hands it to the door; every member is read and checked here.
 * @typedef {Object} ProposedRef
 * @property {unknown} [ref] the reference as it appears
 * @property {unknown} [refKind]
 * @property {unknown} [refKey]
 * @property {unknown} [label]
 * @property {unknown} [quote]
 * @property {unknown} [source] where it was read, in IC-1's element-reference vocabulary
 * @property {unknown} [grade] refused when present
 * @property {unknown} [earned] refused when present
 */
/**
 * The capture a quote is checked against, read by the caller from the record: the text at the entry's extent and
 * the capture's own grade.
 * @typedef {Object} CaptureText
 * @property {unknown} [text]
 * @property {unknown} [ceiling] a grade, or null (undetermined)
 */
/**
 * One number or date in a quote.
 * @typedef {Object} QuoteFigure
 * @property {"date" | "number"} kind
 * @property {string} text
 * @property {number} at its offset in the quote
 */
/**
 * What a reference alone names, and what it earned.
 * @typedef {Object} NamedGrade
 * @property {string | null} grade B, C or null
 * @property {string} why
 */
/**
 * A proposed reading's grade: earned by what it names, or the capture's own ceiling for a verified quote.
 * @typedef {Object} ProposedGrade
 * @property {string | null} grade
 * @property {string} why
 * @property {boolean} verified_quote
 * @property {QuoteFigure[]} check every number and date in a verified quote; empty when not verified
 */
/**
 * A `reason` refusal in `contentRead`'s shape.
 * @typedef {Object} ExtractRefusal
 * @property {false} ok
 * @property {string} reason
 * @property {string} detail
 * @property {string[]} [functions] `UNKNOWN_FUNCTION`: the functions this repository emits
 * @property {ChainRefusal} [chain_refusal] `NO_CAPTURE_CHAIN`: `checkChain`'s refusal
 */
/**
 * The `ai` step a proposed reading's chain appends.
 * @typedef {Object} ChainArgs
 * @property {unknown} [fn] the function, one of `EXTRACT_FUNCTIONS`
 * @property {unknown} [version]
 * @property {unknown} [cap] a grade; absent or null is undetermined
 */
/**
 * The chain a proposed reading rests on, and its derivation cap.
 * @typedef {Object} ProposalChain
 * @property {true} ok
 * @property {Chain} chain
 * @property {string | null} cap
 */
/**
 * The minted-to-cited ratio.
 * @typedef {Object} MintRatio
 * @property {number} minted
 * @property {number} cited
 * @property {number} uncited
 * @property {number | null} ratio null when nothing was minted
 * @property {string} says
 */

/* ------------------------------------------------------------------ *
 * The vocabulary
 * ------------------------------------------------------------------ */

/** The `ai_runs.mode` an EXTRACT run carries.
 *
 *  IT IS THE PLANE'S WORD, and the fleet member's `MODES` table is a different
 *  roster answering a different question. `agent-worker/src/harness.mjs`
 *  `MODES` is the DEPLOYMENT gate — which mode the fleet member may DRIVE — and
 *  `gate-mode` is the first step every run's control flow takes. That table
 *  holds `extract` NOT deployed; deploying it is a deployment act in the fleet
 *  member's lane, proved by `agent-worker`'s R14 tests, never reached into from
 *  here. The plane stores `ai_runs.mode` verbatim and judges nothing about it. */
/** @type {string} */
export const EXTRACT_RUN_MODE = "extract";

/** The functions an `ai` step may name, with what each one DID.
 *
 *  ONE ENTRY, AND THAT IS THE ROSTER'S RULE RATHER THAN ITS CURRENT SIZE: a
 *  function is in this object when something in this repository EMITS it. The
 *  other machine production `EXTRACTION-BREADTH-DESIGN.md` §4 names — cleaned or
 *  normalised text as a derivation over the machine's output — has no producer
 *  and is therefore absent, not listed-as-future. A roster carrying names
 *  nothing writes is how `runtime-ceiling-reached` came to be a word with no
 *  producer for weeks (§14b.6), and the correction that item recorded is the
 *  rule applied here. */
/** @type {{ "propose-reading": string }} */
export const EXTRACT_FUNCTIONS = {
  "propose-reading":
    "read the text this record already holds and propose what it names — entities and facts the "
  + "registered readers did not find. It rewrites no text and produces no new transcription",
};

/** The strongest grade a proposed reading's reference may earn, and it is a
 *  CEILING on a computation rather than a value anybody assigns.
 *
 *  §4's table: *"its grade earned by what it names (an identifier in the text
 *  earns B as today; a name C); never A"*. A is the framework §8.1 tier for a
 *  reference the SOURCE ITSELF assigned and the container itself carried — an id
 *  in a URL, a key in the document's own structure. A machine reading prose has
 *  no access to that fact: it read a string that LOOKS like an identifier. That
 *  is worth exactly what a registered reader's ref_key is worth, which is B. */
/** @type {string} */
export const PROPOSED_READING_CEILING = "B";

/** @param {unknown} letter @returns {number | null} */
const rank = (letter) => {
  const i = typeof letter === "string" ? BASIS_GRADES.indexOf(letter) : -1;
  return i < 0 ? null : i;
};
/** @param {unknown} s @returns {boolean} */
const isNonEmptyString = (s) => typeof s === "string" && s.trim().length > 0;

/* ------------------------------------------------------------------ *
 * The verified quote (R42 as amended at T41, D4)
 * ------------------------------------------------------------------ */

/** IS THIS PROPOSAL'S QUOTE THE RECORD'S OWN TEXT? The one exception to the B cap.
 *
 *  D4: a proposal whose quote is a BYTE-EXACT substring of the capture's extracted text at its extent
 *  is not a machine's reading of what a string looks like; it is the capture's own words, and it keeps
 *  the capture's own ceiling. Byte-exact means nothing is folded: case, whitespace and Unicode form all
 *  count, so a quote that a machine "tidied" is not verified. A well-formed string is a substring of
 *  another exactly when its UTF-8 bytes are a substring of the other's (UTF-8 synchronises on every
 *  code point), so the JS comparison is the byte comparison; a quote holding a lone surrogate has no
 *  UTF-8 form and is never verified.
 *
 *  `capture` is `{text, ceiling}` and comes from the RECORD, read by the caller over the stored capture
 *  (the text at the entry's extent, the capture's own grade), never from the proposal: a proposal that
 *  could hand in the text it is checked against would verify itself. The extent is the entry's
 *  `source`: a quote with no readable position names no extent and is not verified. A `ceiling` that is
 *  neither a grade nor null (undetermined) cannot be kept, so the quote is not verified either.
 *  @param {ProposedRef} e @param {CaptureText | null | undefined} capture
 *  @returns {{ ceiling: string | null } | null} */
function verifiedQuote(e, capture) {
  const c = capture && typeof capture === "object" && !Array.isArray(capture) ? capture : null;
  if (!c || typeof c.text !== "string") return null;
  const ceiling = c.ceiling;
  if (!(ceiling === null || ceiling === undefined || rank(ceiling) != null)) return null;
  if (typeof e.quote !== "string" || e.quote.length === 0 || !e.quote.isWellFormed()) return null;
  if (e.source == null || readingSource(e.source) == null) return null;
  if (!c.text.includes(e.quote)) return null;
  /* a ceiling that passed above is null, absent, or a grade, which is a string */
  return { ceiling: typeof ceiling === "string" ? ceiling : null };
}

/** @type {string} */
const MONTH = "(?:jan(?:uary|\\.)?|feb(?:ruary|\\.)?|mar(?:ch|\\.)?|apr(?:il|\\.)?|may|june?|july?|aug(?:ust|\\.)?"
            + "|sep(?:t(?:ember)?)?\\.?|oct(?:ober|\\.)?|nov(?:ember|\\.)?|dec(?:ember|\\.)?)";
/** @type {string} */
const ORD = "(?:st|nd|rd|th)?";
/** @type {string} */
const EDGE_L = "(?<![\\p{L}\\p{N}])", EDGE_R = "(?![\\p{L}\\p{N}])";
/** @type {RegExp[]} */
const DATE_FORMS = [
  `\\d{4}-\\d{1,2}-\\d{1,2}(?:[T ]\\d{1,2}:\\d{2}(?::\\d{2})?)?`,
  `\\d{1,2}[/.\\-]\\d{1,2}[/.\\-]\\d{2,4}`,
  `${MONTH}\\s+\\d{1,2}${ORD}(?:,?\\s+\\d{4})?`,
  `\\d{1,2}${ORD}\\s+(?:of\\s+)?${MONTH}(?:,?\\s+\\d{4})?`,
  `${MONTH},?\\s+\\d{4}`,
].map((f) => new RegExp(`${EDGE_L}${f}${EDGE_R}`, "giu"));
/** @type {RegExp} */
const NUMBER_DIGITS = new RegExp(`(?:[$€£¥]\\s?)?[-−]?(?<![\\p{L}\\p{N}][.,:/\\-]?)\\d+(?:[.,:/\\-]\\d+)*(?:%|${ORD}|bn|[kKmMbB])${EDGE_R}`, "gu");
/* the last pass: any digit run still unnamed (glued to letters, "v5", "item7"), so no digit escapes */
/** @type {RegExp} */
const DIGIT_RUN = /\d+(?:[.,]\d+)*/gu;
/** @type {string} */
const WORD = "(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen"
           + "|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety"
           + "|hundred|thousand|million|billion|trillion|dozen)";
/** @type {RegExp} */
const NUMBER_WORDS = new RegExp(`${EDGE_L}${WORD}(?:(?:[\\s-]+(?:and[\\s-]+)?)${WORD})*${EDGE_R}`, "giu");

/** EVERY NUMBER AND DATE IN A QUOTE, READ BY CODE, for the member to check at acceptance (R42, D4).
 *
 *  A verified quote keeps the capture's ceiling because its WORDS are the capture's; a figure is where
 *  an exact quote can still mislead (a superseded amount, a date read in the wrong order), so the member
 *  accepting it is shown each one rather than trusting the machine to have picked the right sentence.
 *  Over-naming is the safe direction: a date is any ISO, slashed or month-name date; a number is every
 *  remaining run of digits (with its currency sign, separators, percent, ordinal or magnitude), every
 *  run of spelled-out cardinals, and last any digit run still unnamed (one glued to letters, "v5"), so
 *  no digit in the quote is left unnamed. Each is `{kind, text, at}`, `at` the
 *  offset in the quote, in quote order; the dates are taken first and a number inside one is not named
 *  twice. Pure; never throws.
 *  @param {unknown} quote anything but a non-empty string names nothing
 *  @returns {QuoteFigure[]} */
export function quoteFigures(quote) {
  if (typeof quote !== "string" || quote.length === 0) return [];
  /** @type {Array<[number, number]>} */
  const taken = [];
  /** @param {number} a @param {number} b @returns {boolean} */
  const free = (a, b) => taken.every(([x, y]) => b <= x || a >= y);
  /** @param {RegExp} re @param {"date" | "number"} kind @returns {QuoteFigure[]} */
  const take = (re, kind) => {
    /** @type {QuoteFigure[]} */
    const found = [];
    for (const m of quote.matchAll(re)) found.push({ kind, text: m[0], at: m.index });
    /* the longest first, so "May 5, 2024" is one date and not "May 5" and a year */
    found.sort((p, q) => q.text.length - p.text.length || p.at - q.at);
    /** @type {QuoteFigure[]} */
    const kept = [];
    for (const f of found)
      if (free(f.at, f.at + f.text.length)) { taken.push([f.at, f.at + f.text.length]); kept.push(f); }
    return kept;
  };
  const dates = DATE_FORMS.flatMap((re) => take(re, "date"));
  const numbers = [...take(NUMBER_DIGITS, "number"), ...take(NUMBER_WORDS, "number"), ...take(DIGIT_RUN, "number")];
  return [...dates, ...numbers].sort((p, q) => p.at - q.at);
}

/* ------------------------------------------------------------------ *
 * The predicates
 * ------------------------------------------------------------------ */

/** `{ ok: false, reason, detail }` in `contentRead`'s shape, or null.
 *
 *  THESE ARE `reason` REFUSALS AND NOT DEC-49 CATALOGUE ROWS, on SK-7's
 *  precedent one construct over and for its measured reason: the DEC-49 guard
 *  harvests every `/_CHECKS$/` export as a refusal family, and a DOOR'S OWN
 *  SHAPE refusal has never been one. What a caller can earn from the RECORD —
 *  a chain that strengthens, an extent that does not cover — is a C-number and
 *  is returned VERBATIM from the module that owns it, never re-composed here. */
/** @param {string} reason @param {string} detail
 *  @param {{ functions?: string[], chain_refusal?: ChainRefusal }} [extra]
 *  @returns {ExtractRefusal} */
const no = (reason, detail, extra = {}) => ({ ok: false, reason, detail, ...extra });

/** Is this a function this repository emits?
 *  @param {unknown} fn
 *  @returns {ExtractRefusal | null} */
export function checkExtractFunction(fn) {
  if (!isNonEmptyString(fn))
    return no("NO_FUNCTION",
      localize("extraction.extractrun.an_ai_step_names_what", "an ai() step names WHAT performed the derivation, and this proposal names nothing. The chain exists to carry that fact: a calibration is OF a function and a version, and neither can be recovered from the word 'ai'"));
  /* `fn` is a non-empty string here (above); the `typeof` only says so to the checker */
  if (typeof fn !== "string" || !Object.prototype.hasOwnProperty.call(EXTRACT_FUNCTIONS, fn))
    return no("UNKNOWN_FUNCTION",
      localize("extraction.extractrun.string_is_not_one_of", "'{String}' is not one of the EXTRACT functions this repository emits ({keys}). A function is in that roster when something produces it, so a name that is not there names no producer", { String: String(String(fn).slice(0, 60)), keys: String(Object.keys(EXTRACT_FUNCTIONS).join(", ")) }),
      { functions: Object.keys(EXTRACT_FUNCTIONS) });
  return null;
}

/** The version half of `ai(function, version)`.
 *
 *  REQUIRED, where `checkChain` leaves it optional, and the narrowing is
 *  deliberate at THIS door rather than in the grammar: I2's grammar has to admit
 *  every chain written before a version was carried, and a fence tighter than
 *  its rule applied there would be an undeclared interface change. Here there is
 *  no history — this is the first producer — so an unversioned proposal is
 *  refused at the only place that can refuse it without breaking anything.
 *  @param {unknown} version
 *  @returns {ExtractRefusal | null} */
export function checkExtractVersion(version) {
  if (!isNonEmptyString(version))
    return no("NO_FUNCTION_VERSION",
      `an ai() step names a function AND a version. A proposal nobody can re-run against the same `
    + `version is a proposal nobody can check, and the version is what a later calibration would `
    + `be OF`);
  return null;
}

/** WHAT DID THIS REFERENCE NAME, and therefore what has it earned?
 *
 *  COMPUTED, NEVER DECLARED. SK-2's rule for the whole AI track is that *grades
 *  are COMPOSED, never MINTED*, so this takes the reference and returns the
 *  letter; there is no parameter by which a caller could offer one, which is
 *  why the refusal for a caller that tries lives at the door and not here.
 *
 *  `ref_kind` + `ref_key` is the source-assigned identifier shape the registered
 *  readers already write (`reading_refs`, FW-5) — `meeting:2101`, a key the
 *  document itself carries. A machine that read that string out of the text has
 *  named an identifier and earns B. A machine that has only a NAME has named the
 *  weakest thing framework §8.1 grades and earns C. Without a verified quote there
 *  is no third answer and no route to A: see `PROPOSED_READING_CEILING`.
 *
 *  THE ONE EXCEPTION (R42 as amended at T41, D4): with `capture` (`{text, ceiling}`,
 *  read by the caller from the record) and a quote that is that text byte for byte at
 *  the entry's place (`verifiedQuote`), the proposal keeps the capture's own ceiling,
 *  whatever letter that is, and every number and date in the quote is named in `check`
 *  (`quoteFigures`) for the member to check at acceptance. The answer always carries
 *  `verified_quote` and `check` (empty when not verified), so the two cases are told
 *  apart by a field and never by guessing from the letter.
 *  @param {ProposedRef | null | undefined} entry
 *  @param {CaptureText | null} [capture]
 *  @returns {ProposedGrade} */
export function proposedReadingGrade(entry, capture = null) {
  /** @type {ProposedRef} */
  const e = entry && typeof entry === "object" ? entry : {};
  const base = namedGrade(e);
  /* THE VERIFIED QUOTE (R42 as amended, D4). It replaces the letter, never the requirement that the
     proposal name something: a proposal naming nothing earns nothing whatever it quotes. Its letter is
     the CAPTURE's ceiling, which may be weaker than the B the reference alone would earn, and that is
     the point: the quote stands on the capture's words, so it is worth what the capture is worth. */
  const v = base.grade == null ? null : verifiedQuote(e, capture);
  if (!v) {
    /** @type {QuoteFigure[]} */
    const check = [];
    return { ...base, verified_quote: false, check };
  }
  const check = quoteFigures(e.quote);
  const named = check.length === 0 ? word("extractrun.holds_number_date")
    : word("extractrun.number_date_named", { check: String(check.length) });
  if (v.ceiling == null)
    return { grade: null, verified_quote: true, check,
             why: word("extractrun.why.earned_undetermined_proposal", { named: String(named) }) };
  return { grade: v.ceiling, verified_quote: true, check,
           why: word("extractrun.why.earned_proposal_quote", { ceiling: String(v.ceiling), ceiling_2: String(v.ceiling), proposed_reading_ceiling: String(PROPOSED_READING_CEILING), named: String(named) }) };
}

/* What the reference alone NAMES: B for a kind and a key, C for a label, nothing for neither. */
/** @param {ProposedRef} e @returns {NamedGrade} */
function namedGrade(e) {
  /* THE LETTER IS DECIDED ONCE AND THE SENTENCE IS COMPOSED FROM IT, and that
     shape was earned by a control arm rather than chosen (found by `nc-sk8.mjs`'s
     `overstrict` arm, since deleted). The first cut wrote each branch's letter
     and its sentence as two independent literals, and promoting a name-only
     proposal from C to B left the sentence saying *names only a NAME*: a B
     explained by a C's reason, which nothing would have noticed. The letter is
     now interpolated INTO the sentence, so the two cannot disagree; R42's test
     (`test/m/extraction/rules.test.mjs`) checks each sentence opens with its letter. */
  if (isNonEmptyString(e.refKind) && isNonEmptyString(e.refKey)) {
    const grade = "B";
    return { grade,
             why: word("extractrun.why.earned_proposal_names", { grade: String(grade), ref_kind: String(String(e.refKind).slice(0, 40)), ref_key: String(String(e.refKey).slice(0, 60)) }) };
  }
  if (isNonEmptyString(e.label)) {
    const grade = "C";
    return { grade,
             why: word("extractrun.why.earned_proposal_names_name", { grade: String(grade) }) };
  }
  return { grade: null,
           why: word("extractrun.why.earned_nothing_proposal") };
}

/** One proposed reference, checked. Returns a refusal or null.
 *
 *  THE GRADE IS REFUSED FROM A CALLER BY NAME, and that is the sharpest rule at
 *  this door. A machine handing the record a letter is the machine grading its
 *  own work, which DEC-24 rule 3 rules out and which SK-2 states as the track's
 *  first constraint. It is refused rather than ignored: silently dropping it
 *  would let a caller believe it had been honoured.
 *  @param {ProposedRef | null | undefined} entry
 *  @param {CaptureText | null} [capture]
 *  @returns {ExtractRefusal | null} */
export function checkProposedRef(entry, capture = null) {
  const e = entry && typeof entry === "object" && !Array.isArray(entry) ? entry : null;
  if (!e) return no("PROPOSAL_SHAPE", `a proposed reference is an object`);
  if (e.grade !== undefined || e.earned !== undefined)
    return no("GRADE_OFFERED",
      `this proposal offers its own grade. Grades here are COMPOSED from what a reference NAMES and `
    + `never minted by the thing that produced it (DEC-24 rule 3): a machine grading its own reading `
    + `is the one act this role may not perform. Send what you found and the record will say what it `
    + `is worth`);
  if (!isNonEmptyString(e.ref))
    return no("PROPOSAL_NO_REF",
      `a proposed reference carries the reference AS IT APPEARS — the raw string the reading names — `
    + `which is what makes it joinable to everything the registered readers wrote`);
  if (namedGrade(e).grade == null)
    return no("PROPOSAL_NAMES_NOTHING",
      `this proposal carries a reference string but names neither an identifier (a kind and a key) `
    + `nor a name (a label). There is nothing for the record to grade, and a row that cannot be `
    + `graded cannot become part of a finding`);
  /* THE CEILING, STATED AS A REFUSAL. A verified quote's ceiling is the capture's
     own (R42 as amended, D4); every other proposal's is the B a machine reading text
     may reach. UNREACHABLE TODAY AND KEPT ON PURPOSE: `proposedReadingGrade` returns
     B, C or null unverified and exactly the capture's ceiling verified, so nothing
     reaches this branch from the function above it. It is the ceiling stated as a
     refusal rather than as a comment, so that the day somebody widens the grade rule
     the ceiling is a thing that fires instead of a sentence somebody has to re-read. */
  const graded = proposedReadingGrade(e, capture);
  const ceiling = graded.verified_quote ? (capture?.ceiling ?? null) : PROPOSED_READING_CEILING;
  const earned = rank(graded.grade), most = rank(ceiling);
  if (earned != null && (ceiling == null || (most != null && earned < most)))
    return no("PROPOSAL_ABOVE_CEILING",
      localize("extraction.extractrun.a_proposed_reading_earned_grade", "a proposed reading earned {grade}, which is stronger than the {v1} it may reach. A machine reading text reaches B at most; only a quote that is the capture's own text keeps the capture's own ceiling, and never more", { grade: String(graded.grade), v1: String(ceiling == null ? localize("extraction.extractrun.undetermined_ceiling", "undetermined ceiling of the capture its quote is read from") : ceiling) }));
  /* The position is OPTIONAL and its absence is honest: a reading that cannot
     say WHERE is most readings today (FW-17 / IC-86), and `readingSource`'s own
     contract is that every malformed or incomplete input answers null rather
     than refusing — a gate that pressured a caller into inventing an address
     would be the bug this project names at gates. What is refused is a position
     PRESENT AND UNREADABLE, on `TEXT_CHAIN_CAL_REF`'s reasoning: an address
     nothing can resolve looks like a binding and joins to nothing. */
  if (e.source !== undefined && e.source !== null && readingSource(e.source) == null)
    return no("PROPOSAL_POSITION",
      localize("extraction.extractrun.position_unreadable", "this proposal states WHERE it read the reference and the address cannot be read in IC-1's element-reference vocabulary. An address nothing resolves is worse than the honest absence, because it looks like a binding and joins to nothing"));
  return null;
}

/** THE CHAIN A PROPOSED READING RESTS ON: the capture's own chain with one
 *  `ai(function, version)` step appended.
 *
 *  RULE 2 IS ENFORCED BY `appendStep` AND NOT RE-IMPLEMENTED HERE. That is the
 *  point of routing through it: the refusal a caller earns for a step claiming a
 *  cap stronger than its input is `TEXT_CHAIN_STRENGTHENS`, returned verbatim
 *  from the module that owns rule 2, so there is exactly one place in this
 *  repository where a derivation is told it may only weaken.
 *
 *  `cap` ABSENT MEANS UNDETERMINED AND SAYS SO. No calibration of any
 *  propose-reading function exists — `calibration.mjs` is what would supply one
 *  — so the honest step carries no letter, `derivationCap` skips it, and the
 *  chain keeps the cap the capture's own transcription earned. That is NOT the
 *  step claiming the capture's letter for itself: the step claims nothing, which
 *  is a different fact and is the one the record can support.
 *
 *  Returns `{ ok: true, chain, cap }` or a refusal (a `reason` refusal from this
 *  door, or a DEC-49 refusal from `textchain` passed through untouched).
 *  @param {unknown} captureChain the capture's own chain
 *  @param {ChainArgs} [args]
 *  @returns {ProposalChain | ExtractRefusal | ChainRefusal} */
export function proposalChain(captureChain, { fn, version, cap = null } = {}) {
  const badFn = checkExtractFunction(fn); if (badFn) return badFn;
  const badVer = checkExtractVersion(version); if (badVer) return badVer;
  /* A capture with NO chain is not a capture a machine may propose a reading
     over, and the refusal says which absence it is (CLAUDE.md's sparse rule:
     four absences, four different facts). A chain is what the ai step EXTENDS —
     there is nothing to weaken and nothing to append to. */
  const badChain = checkChain(captureChain);
  if (badChain)
    return no("NO_CAPTURE_CHAIN",
      `this capture's text carries no provenance chain, so there is nothing for an ai() step to `
    + `extend. A proposed reading is a derivation OF the text this record holds, and a derivation `
    + `of text with no stated provenance would be a claim resting on nothing`,
      { chain_refusal: badChain });
  if (cap != null && rank(cap) == null)
    return no("CAP_NOT_A_GRADE",
      localize("extraction.extractrun.string_is_not_one_of_2", "'{String}' is not one of {BASIS_GRADES}. A step's cap is the strongest transcription fidelity it can support and it is a MEASUREMENT — absent means undetermined and stated, never a letter chosen to get past this line", { String: String(String(cap).slice(0, 20)), BASIS_GRADES: String(BASIS_GRADES.join(", ")) }));
  const out = appendStep(captureChain, { step: "ai", engine: fn, version: String(version).trim(),
                                         cap: cap == null ? null : cap });
  /* `appendStep` returns the new chain OR a refusal object. A refusal is not an
     array, which is how the two are told apart — and it is told apart by SHAPE
     rather than by looking for a `code` key, because a chain is the only array
     this function can receive back. */
  if (!Array.isArray(out)) { const { ok: _ok, ...rest } = out; return { ok: false, ...rest }; }
  return { ok: true, chain: out, cap: derivationCap(out) };
}

/** THE MINTED-TO-CITED RATIO, §7.3 (6)'s instrument, computed from two counts.
 *
 *  *"If it never falls, the assistant is manufacturing citable-looking passages
 *  and the ratio is how anyone finds out."* The counts are the store's; the
 *  arithmetic is here so that there is ONE of it and a surface derives nothing
 *  (UI-38's rule, the same one `ai_run_bounds` stores `allowed` and `consumed`
 *  separately for).
 *
 *  ZERO MINTED IS NOT A RATIO OF ZERO AND MUST NOT READ AS ONE. A project where
 *  the assistant has minted nothing is a project with no evidence either way,
 *  and answering 0 would make the healthiest-looking number in this instrument
 *  mean two opposite things. It answers null and says which case it is.
 *  @param {{ minted?: unknown, cited?: unknown }} [counts] each read as a number; absent or not finite is 0
 *  @returns {MintRatio} */
export function mintRatio({ minted = 0, cited = 0 } = {}) {
  const m = Number.isFinite(Number(minted)) ? Math.max(0, Math.trunc(Number(minted))) : 0;
  const c = Number.isFinite(Number(cited)) ? Math.max(0, Math.trunc(Number(cited))) : 0;
  if (m === 0)
    return { minted: 0, cited: c, uncited: 0, ratio: null,
             says: word("extractrun.says.machine_credential_marked") };
  const uncited = Math.max(0, m - c);
  return { minted: m, cited: c, uncited, ratio: c / m,
           says: word("extractrun.says.passage_machine_marked", { count: String(c), m: String(m), uncited: String(uncited) }) };
}
