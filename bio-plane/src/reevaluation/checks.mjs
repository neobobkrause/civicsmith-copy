/* reevaluation's invariants and refusal rows (requirements: `build/requirements/reevaluation.md`, R10, R15, R16, R22,
 * R23). DEC-49: every refusal this module answers carries its code, its catalogue row and the member's translation.
 *
 * Moved here from the check catalogue with their ids and translations unchanged (K6, R23): C-10.1 (`reeval_pending`'s
 * shape, `checkReevalPending`, which ran inside the catalogue's core frontmatter check) and C-80.1, C-80.2 (the notice's
 * subject). C-80.3 is `content`'s (its `passageNotice`), in content's own `VERSION_NOTICE_CHECKS` since T18. The
 * member acts R15 and R16 add are this module's own family, C-110 (C-110.29, R15's required why on an adoption, DEC-88). */

import { ISO_TS_RE } from "../record-grammar/ids.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** R22: a cascade event a document's own `reeval_pending.source` may name (§5.4).
 *  @typedef {"deletion" | "source_status" | "wp_retraction" | "annotation"} ReevalSource */
/** R22: how much a C-10.1 finding weighs. @typedef {"error" | "warn" | "info"} ReevalSeverity */
/** R22 (C-10.1): one finding on a document's front matter: its check, weight and words, and, where it can be repaired,
 *  the repairs. @typedef {{check: string, severity: ReevalSeverity, message: string, repairable?: true, repairs?: string[]}} ReevalFinding */
/** R22: how `checkReevalPending` reads staleness: `nowMs` the instant it is read at (absent or null is the clock's
 *  now), `maxReevalAgeDays` the policy age in days (absent or null is `REEVAL_POLICY_AGE_DAYS`).
 *  @typedef {{nowMs?: number | null | undefined, maxReevalAgeDays?: number | null | undefined}} ReevalPendingOptions */
/** DEC-49: one refusal's catalogue row: its check number, the region that answers it, and the member's translation.
 *  @typedef {{readonly check: string, readonly where: string, readonly translation: string}} CheckRow */
/** R10 (C-80): the codes of the notice's subject refusals. @typedef {"VERSION_NOTICE_NO_SUBJECT" | "VERSION_NOTICE_NO_INQUIRY"} SubjectCode */
/** R10 (C-80): the notice's subject refusals, by code (each `SubjectCode`).
 *  @typedef {{[code: string]: CheckRow, VERSION_NOTICE_NO_SUBJECT: CheckRow, VERSION_NOTICE_NO_INQUIRY: CheckRow}} SubjectChecks */
/** R15, R16 (C-110): the codes of the member's acts' refusals.
 *  @typedef {"MACHINE_CANNOT_ADOPT_VERSION" | "MACHINE_CANNOT_KEEP_VERSION" | "VERSION_NOTICE_NOT_FOUND" | "VERSION_NOTICE_CLOSED"
 *    | "VERSION_CHOICE_WHY_MALFORMED" | "MACHINE_CANNOT_RECORD_REEVALUATION" | "REEVALUATION_NO_SUCH_CAUSE"
 *    | "REEVALUATION_NOTE_MALFORMED" | "VERSION_ADOPT_UNWRITABLE" | "VERSION_ADOPT_NO_REASON"} ActCode */
/** R15, R16 (C-110): the member's acts' refusals, by code (each `ActCode`).
 *  @typedef {{[code: string]: CheckRow, MACHINE_CANNOT_ADOPT_VERSION: CheckRow, MACHINE_CANNOT_KEEP_VERSION: CheckRow,
 *    VERSION_NOTICE_NOT_FOUND: CheckRow, VERSION_NOTICE_CLOSED: CheckRow,
 *    VERSION_CHOICE_WHY_MALFORMED: CheckRow, MACHINE_CANNOT_RECORD_REEVALUATION: CheckRow,
 *    REEVALUATION_NO_SUCH_CAUSE: CheckRow, REEVALUATION_NOTE_MALFORMED: CheckRow,
 *    VERSION_ADOPT_UNWRITABLE: CheckRow, VERSION_ADOPT_NO_REASON: CheckRow}} ActChecks */

/** @param {string} fn @param {string} region @returns {string} */
const at = (fn, region) => `src/reevaluation/index.mjs ${fn} > ${region}`;

/** @param {string} check @param {ReevalSeverity} severity @param {string} message @param {string[]} [repairs] @returns {ReevalFinding} */
const finding = (check, severity, message, repairs) => {
  /** @type {ReevalFinding} */
  const f = { check, severity, message };
  if (repairs) { f.repairable = true; f.repairs = repairs; }
  return f;
};

/* ===========================================================================
 * C-10 — CASCADE HYGIENE (State Rules v1.5 §3, §5.4; spec v1.2). R22.
 *
 * `reeval_pending` is a `{flag, since, source}` record. A legacy bare boolean is accepted (old bundles validate
 * against the contract they declared) but a true flag with no `since` cannot be staleness-checked, so it is surfaced.
 * When `since` is present and the flag is true, a `since` older than the policy age is a surfaced finding (info, not
 * load-bearing). The obligation this module derives on read (R1–R6) is a different statement and never writes this
 * field; the field is what a document ASSERTS about itself.
 * ========================================================================= */

/** R22: the four cascade events a document's own `reeval_pending.source` may name (§5.4). @type {readonly ReevalSource[]} */
export const REEVAL_SOURCES = Object.freeze(["deletion", "source_status", "wp_retraction", "annotation"]);
/** R22: the age past which a raised flag with no recorded re-evaluation is reported, unless set. @type {number} */
export const REEVAL_POLICY_AGE_DAYS = 30;

/** R22 (C-10.1): the findings for one document's front matter. `nowMs` the instant staleness is read at,
 *  `maxReevalAgeDays` the policy age (R22). Pure; never throws.
 *  @param {unknown} fm the document's front matter, as parsed; anything but an object holds no `reeval_pending`
 *  @param {ReevalPendingOptions} [options]
 *  @returns {ReevalFinding[]} */
export function checkReevalPending(fm, { nowMs = Date.now(), maxReevalAgeDays = REEVAL_POLICY_AGE_DAYS } = {}) {
  /** @type {ReevalFinding[]} */
  const out = [];
  const rp = fm && typeof fm === "object" && "reeval_pending" in fm ? fm.reeval_pending : undefined;
  if (rp === undefined) return out; // C-2's core-field presence handles absence
  const ageDays = maxReevalAgeDays ?? REEVAL_POLICY_AGE_DAYS;
  if (typeof rp === "boolean") {
    if (rp === true)
      out.push(finding("C-10.1", "warn", "reeval_pending is a legacy boolean true with no since/source; staleness cannot be checked",
        ["migrate reeval_pending to {flag, since, source}"]));
    return out;
  }
  if (rp === null || typeof rp !== "object" || Array.isArray(rp)) {
    out.push(finding("C-10.1", "error",
      `reeval_pending must be a {flag, since, source} record or boolean, got ${rp === null ? "null" : Array.isArray(rp) ? "array" : typeof rp}`));
    return out;
  }
  /* Its members, each read once (absent reads undefined). */
  const flag = "flag" in rp ? rp.flag : undefined;
  const since = "since" in rp ? rp.since : undefined;
  const source = "source" in rp ? rp.source : undefined;
  if (typeof flag !== "boolean") {
    out.push(finding("C-10.1", "error", "reeval_pending.flag must be boolean"));
    return out;
  }
  if (flag === false) {
    if (since != null || source != null)
      out.push(finding("C-10.1", "warn", "reeval_pending.flag is false but since/source are not null",
        ["reset since and source to null when clearing the flag"]));
    return out;
  }
  /* The flag is true: since and source are required and meaningful. */
  const sinceText = typeof since === "string" ? since : "";
  if (!ISO_TS_RE.test(sinceText)) {
    out.push(finding("C-10.1", "error", "reeval_pending.flag is true but since is not an ISO-8601 UTC instant",
      ["stamp since with the cascade event time"]));
  } else {
    const ageMs = (nowMs ?? Date.now()) - Date.parse(sinceText);
    if (ageMs > ageDays * 86400000)
      out.push(finding("C-10.1", "info",
        `reeval_pending set ${Math.floor(ageMs / 86400000)}d ago (policy age ${ageDays}d) with no recorded re-evaluation`,
        ["perform and record the re-evaluation", "record an explicit accept-risk note (policy permitting)"]));
  }
  if (!REEVAL_SOURCES.some((s) => s === source))
    out.push(finding("C-10.1", "error", `reeval_pending.source '${source}' is not one of: ${REEVAL_SOURCES.join(", ")}`));
  return out;
}

/* ===========================================================================
 * C-80 — THE CROSS-VERSION NOTICE'S REFUSALS (D-394; `BIO_Content_Framework_v0_10.md` §18.1). R10.
 *
 * THE READ TAKES EXACTLY ONE SUBJECT, and every refusal here is about the subject rather than about the answer. The
 * answer itself is never refused: a citation whose document's version chain cannot be read is ANSWERED, with
 * `newer: null` and the reason, because a refusal there would read as "nothing to report" to a surface that renders
 * refusals quietly — the record knowing less than it says it does.
 *
 * ABSENT AND INVISIBLE ARE ONE ANSWER on both lookups, as on every gated read in this plane: a question or a passage in
 * a project the caller was never invited to refuses byte-identically to one that does not exist. The third row,
 * C-80.3 (`VERSION_NOTICE_NO_CONTENT`), is `content`'s `passageNotice`, which this module's passage arm returns as it
 * comes.
 * ========================================================================= */
/** @type {Readonly<SubjectChecks>} */
export const VERSION_NOTICE_SUBJECT_CHECKS = Object.freeze({
  /* Neither subject, or both. There is no default: the notice is about a CITATION, and a notice answered for no
     citation, or for two at once, is a list the caller did not ask for wearing the word "notice". */
  VERSION_NOTICE_NO_SUBJECT: {
    check: "C-80.1",
    where: at("versionNotice", "is-version-notice-subject"),
    translation: word("refusal.VERSION_NOTICE_NO_SUBJECT"),
  },
  /* The question named is not one this caller may read, or is not a question. */
  VERSION_NOTICE_NO_INQUIRY: {
    check: "C-80.2",
    where: at("versionNotice", "is-version-notice-subject"),
    translation: word("refusal.VERSION_NOTICE_NO_INQUIRY"),
  },
});

/* ===========================================================================
 * C-110 — THE MEMBER'S CHOICE ON A NEWER VERSION, AND A RECORDED RE-EVALUATION (R15, R16).
 *
 * Bob's 2026-09-25 00:40Z version doctrine, rule 3: ADOPT writes a new version of the reference pinned to the newer
 * capture and the old one stays readable; KEEP records "stays on the earlier version" with who, when and an optional
 * why. Either act closes the notice, and a machine may take neither. State Rules §5.4: a re-evaluation obligation is
 * cleared only by a recorded re-evaluation, which is a named member's act. Each refusal writes nothing.
 * ========================================================================= */
/** @type {Readonly<ActChecks>} */
export const REEVALUATION_ACT_CHECKS = Object.freeze({
  MACHINE_CANNOT_ADOPT_VERSION: {
    check: "C-110.1",
    where: at("#choiceSubject", "is-version-choice"),
    translation: word("refusal.MACHINE_CANNOT_ADOPT_VERSION"),
  },
  MACHINE_CANNOT_KEEP_VERSION: {
    check: "C-110.2",
    where: at("#choiceSubject", "is-version-choice"),
    translation: localize("reevaluation.checks.only_a_named_member_can", "Only a named member can record that a reference stays on the earlier version. That is a judgement about the evidence, and a machine credential holds no judgement the record would stand behind."),
  },
  VERSION_NOTICE_NOT_FOUND: {
    check: "C-110.3",
    where: at("#choiceSubject", "is-version-choice"),
    translation: word("refusal.VERSION_NOTICE_NOT_FOUND"),
  },
  VERSION_NOTICE_CLOSED: {
    check: "C-110.4",
    where: at("#choiceSubject", "is-version-choice"),
    translation: word("refusal.VERSION_NOTICE_CLOSED"),
  },
  VERSION_CHOICE_WHY_MALFORMED: {
    check: "C-110.5",
    where: at("#choiceSubject", "is-version-choice"),
    translation: word("refusal.VERSION_CHOICE_WHY_MALFORMED"),
  },
  MACHINE_CANNOT_RECORD_REEVALUATION: {
    check: "C-110.6",
    where: at("recordReevaluation", "is-reevaluation-record"),
    translation: localize("reevaluation.checks.only_a_named_member_can_2", "Only a named member can record that a finding was looked at again. A re-evaluation is a judgement about whether the finding still stands, and a machine credential holds no judgement the record would stand behind."),
  },
  REEVALUATION_NO_SUCH_CAUSE: {
    check: "C-110.7",
    where: at("recordReevaluation", "is-reevaluation-record"),
    translation: word("refusal.REEVALUATION_NO_SUCH_CAUSE"),
  },
  REEVALUATION_NOTE_MALFORMED: {
    check: "C-110.8",
    where: at("recordReevaluation", "is-reevaluation-record"),
    translation: word("refusal.REEVALUATION_NOTE_MALFORMED"),
  },
  VERSION_ADOPT_UNWRITABLE: {
    check: "C-110.9",
    where: at("adoptVersion", "is-version-adoptable"),
    translation: word("refusal.VERSION_ADOPT_UNWRITABLE"),
  },
  /* DEC-88 (K1025): adopting is the act that moves what a finding rests on, so it carries the member's own words on
     why. C-110.10–.28 were intent's before K238 and are not reused. */
  VERSION_ADOPT_NO_REASON: {
    check: "C-110.29",
    where: at("#choiceSubject", "is-version-choice"),
    translation: word("refusal.VERSION_ADOPT_NO_REASON"),
  },
});

/** The row a code names, from either of this module's families.
 *  @param {string} code
 *  @returns {CheckRow | null} null when neither family names it */
export function rowOf(code) {
  return VERSION_NOTICE_SUBJECT_CHECKS[code] || REEVALUATION_ACT_CHECKS[code] || null;
}
