/* case-grammar — the case's account, the bias applications it carries, the review comments its publisher included and
 * the approvals it was signed under (requirements: `build/requirements/case-grammar.md` R23–R26, with R13, R14 and R6;
 * T41: N820, `draft-T41-investigation.md` §3.6; D56, D58–D61, D63; K2405, K2417, K2418). `case-authoring` writes the
 * blocks (its R63, R66, R68) with the line builders here, so the bytes are written one way, and the readers are the one
 * reading of them, for `case-disclosures`, `case-checker`, `case-import` and the complete edition (R14) alike.
 *
 * THE BLOCKS, as a `/7` document's front matter carries them (flat rows, K549; optional, with no new format, as R10's
 * `working_on` and R22's `subject_entity` are: a document without one reads null, so every earlier edition reads and
 * renders byte for byte):
 *   account:                   one row per sentence: `ord`, `text`, `cites` (what it rests on), `kind` (`account` or one
 *                              of the four statements, D63), `bias_statement` (set only for framing marked as following a
 *                              printed bias statement, D58), `began_as` (`member` or `machine_draft`) and `draft` (the
 *                              machine draft it began as, null for `member`).
 *   bias_applications:         one row per application recorded at a leg or conclusion of a finding a member's chain
 *                              reaches (`inquiry-grammar` R18, `basis-versions` R48): `finding`, `ord` (the leg's, null at
 *                              a conclusion), `target` (`leg` or `conclusion`), `statement`, `effect`, `from`, `to`.
 *   review_comments:           one row per reviewer's comment the publisher chose to include: `reviewer`, `text`, `at`;
 *   review_comments_left_out:  and the count left out, always stated (D61).
 *   approval_rule:             the group's approval rule in force at signing, `{approvers, set_by, set_at}`, or null when
 *                              none is (the default, so a group of one is never blocked; D60);
 *   approvals:                 one row per approval given, `by`, `at`.
 *
 * ONE VALUE, EXACTLY. A sentence is re-checked offline against what it cites (`case-checker` R24), so its words must read
 * back byte for byte: every value is written as R17's are (`./facts.mjs`' `exact`), canonical JSON in one quoted value.
 * A value outside its words is written null, undetermined, never a guess. Pure; nothing here throws. */

import { caseDocumentRequiresMaterials } from "./formats.mjs";
import { exact, unexact, exactRowsBlock } from "./facts.mjs";
import { sha256HexSync } from "../record-grammar/index.mjs";
import { SENTENCES } from "./sentences.mjs";
import { isList, isObject, isRow, objects, textOrNull } from "./kinds.mjs";
/** @import { JsonMap, Row } from "./kinds.mjs" */

/**
 * R23: what a sentence cites, as read and written: `kind` one of `ACCOUNT_CITE_KINDS`, `ord` a leg's only.
 * @typedef {Object} Cite
 * @property {string | null} kind
 * @property {string | null} ref
 * @property {number | null} ord
 * @bound ord: whole number, zero or more
 */
/**
 * R23: an `account:` row as written and read back; a value outside its words is null.
 * @typedef {Object} AccountRow
 * @property {number | null} ord
 * @property {string | null} text
 * @property {Cite[]} cites
 * @property {string | null} kind one of `ACCOUNT_KINDS`
 * @property {string | null} bias_statement
 * @property {string | null} began_as one of `ACCOUNT_ORIGINS`
 * @property {string | null} draft null for a sentence that began with the member
 * @bound ord: whole number, zero or more
 */
/**
 * R24: a `bias_applications:` row as written and read back.
 * @typedef {Object} BiasApplicationRow
 * @property {string | null} finding
 * @property {number | null} ord a leg's only
 * @property {string | null} target one of `BIAS_APPLICATION_TARGETS`
 * @property {string | null} statement
 * @property {string | null} effect one of `BIAS_APPLICATION_EFFECTS`
 * @property {string | null} from a grade letter, for `grade_lowered` only
 * @property {string | null} to a grade letter, for `grade_lowered` only
 * @bound ord: whole number, zero or more
 */
/**
 * R25: a `review_comments:` row as written and read back.
 * @typedef {Object} ReviewCommentRow
 * @property {string | null} reviewer
 * @property {string | null} text
 * @property {string | null} at
 */
/**
 * R25: the comments and the count left out, read back.
 * @typedef {Object} ReviewComments
 * @property {ReviewCommentRow[]} comments
 * @property {number | null} left_out null when it is not a count
 * @bound left_out: whole number, zero or more
 */
/**
 * R26: the approval rule in force at signing.
 * @typedef {Object} ApprovalRule
 * @property {string[]} approvers each a non-empty sentence
 * @property {string | null} set_by
 * @property {string | null} set_at
 */
/**
 * R26: an `approvals:` row as written and read back.
 * @typedef {Object} ApprovalRow
 * @property {string | null} by
 * @property {string | null} at
 */
/**
 * R26: the rule and the approvals, read back.
 * @typedef {Object} Approvals
 * @property {ApprovalRule | null} rule null when none was in force
 * @property {ApprovalRow[]} approvals
 */

/** R23: the fields of an `account:` row, in the order they are written. */
export const ACCOUNT_FIELDS = Object.freeze(["ord", "text", "cites", "kind", "bias_statement", "began_as", "draft"]);
/** R23 (D63): what a row is: a sentence of the account, or one of the four authored statements (what it says, why this
 *  subject, what was left out and why, what changed; `case-authoring` R65's fields), each under the same check. */
export const ACCOUNT_KINDS = Object.freeze(["account", "statement", "subject_justification", "excluded", "what_changed",
  /* T45 (N855 (6c); Actions D6c): the text of an outcome carried into this edition (R29; `case-inputs` R9 and `case-authoring` R74, was `case-authoring` R71; N908), with its
     cites, judged as the four statements are (`case-account` R6); printed by the outcomes section, never as the account */
  "outcome"]);
/** R23: how a sentence began (R8's two origins). */
export const ACCOUNT_ORIGINS = Object.freeze(["member", "machine_draft"]);
/** R23: what a sentence may cite: a finding, a leg of one (with its `ord`), a passage (by its `content_id`) or a material
 *  (by its `materials:` ref). Each cite is `{kind, ref, ord}`. */
export const ACCOUNT_CITE_KINDS = Object.freeze(["finding", "leg", "passage", "material"]);
/** R23: the body section's head, and the mark a bias-framed sentence carries in the text (the UX stream's words, until
 *  it gives them). */
export const ACCOUNT_HEAD = "## The Account";
/** @param {unknown} statement @returns {string} */
export const accountBiasMark = (statement) => `[framing that follows the declared bias statement ${statement ?? "not named"}]`;

/** R24: the fields of a `bias_applications:` row, what an application is recorded at, and its effects (`inquiry-grammar`
 *  R18's three at a leg, `basis-versions` R48's `scrutiny_raised` at a conclusion). */
export const BIAS_APPLICATION_FIELDS = Object.freeze(["finding", "ord", "target", "statement", "effect", "from", "to"]);
export const BIAS_APPLICATION_TARGETS = Object.freeze(["leg", "conclusion"]);
export const BIAS_APPLICATION_EFFECTS = Object.freeze(["grade_lowered", "leg_excluded", "inference_refused", "scrutiny_raised"]);
const GRADES = ["A", "B", "C", "D"];

/** R25: the fields of a `review_comments:` row, and the key the count left out is stated under. */
export const REVIEW_COMMENT_FIELDS = Object.freeze(["reviewer", "text", "at"]);
export const REVIEW_COMMENTS_LEFT_OUT_KEY = "review_comments_left_out";
/** R26: the fields of the rule and of an `approvals:` row, and the rule's key. */
export const APPROVAL_RULE_KEY = "approval_rule";
export const APPROVAL_RULE_FIELDS = Object.freeze(["approvers", "set_by", "set_at"]);
export const APPROVAL_FIELDS = Object.freeze(["by", "at"]);

const str = textOrNull;
/** @param {unknown} v @param {readonly string[]} allowed @returns {string | null} */
const oneOf = (v, allowed) => (typeof v === "string" && allowed.includes(v) ? v : null);
/** @param {unknown} v @returns {number | null} */
const ordOf = (v) => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null);
const countOf = ordOf;
/** @param {unknown} fm @returns {Row | null} */
const frontOf = (fm) => (isObject(fm) && caseDocumentRequiresMaterials(fm) ? fm : null);
/* Each row is spelled in its own try, so a row that cannot be read is left out and the rest still are. */
/** @template T @param {unknown} rows @param {(r: Row) => T} spell @returns {T[]} */
const each = (rows, spell) => objects(rows).flatMap((r) => { try { return [spell(r)]; } catch { return []; } });
/** @template T @param {Row} d @param {string} key @param {(r: Row) => T} spell @returns {T[] | null} */
const readRows = (d, key, spell) => (isList(d[key]) ? each(d[key], (r) => spell(readBack(r))) : null);
/* A row's own members in order, each read back as written (`unexact`), each an own data member as
   `Object.fromEntries` writes it, so a member named `__proto__` is a member like any other. Shared with R29's outcomes
   (`./outcomes.mjs`); `./index.mjs` does not re-export it. */
/** @param {Row} r @returns {JsonMap} */
export const readBack = (r) => {
  /** @type {JsonMap} */
  const out = {};
  for (const k of Object.keys(r))
    Object.defineProperty(out, k, { value: unexact(r[k]), writable: true, enumerable: true, configurable: true });
  return out;
};

/* ===== R23 — THE ACCOUNT (D56, D58, D63) ===== */

/** @param {unknown} c @returns {Cite} */
const citeOf = (c) => {
  if (!isRow(c)) return { kind: null, ref: null, ord: null };
  const kind = oneOf(c.kind, ACCOUNT_CITE_KINDS);
  return { kind, ref: str(c.ref), ord: kind === "leg" ? ordOf(c.ord) : null };
};
/* Shared with R29's outcomes (`./outcomes.mjs`), whose cites are this shape; `./index.mjs` does not re-export it. */
/** @param {unknown} v @returns {Cite[]} */
export const citesOf = (v) => (isList(v) ? v.map(citeOf) : []);
/** @param {Row} r @returns {AccountRow} */
const accountRow = (r) => {
  const began = oneOf(r.began_as, ACCOUNT_ORIGINS);
  return { ord: ordOf(r.ord), text: typeof r.text === "string" ? r.text : null, cites: citesOf(r.cites),
           kind: oneOf(r.kind, ACCOUNT_KINDS), bias_statement: str(r.bias_statement), began_as: began,
           draft: began === "machine_draft" ? str(r.draft) : null };
};
/** @param {AccountRow[]} rows @returns {AccountRow[]} */
const byOrd = (rows) => rows.map(/** @returns {[AccountRow, number]} */ (r, i) => [r, i])
  .sort((a, b) => (a[0].ord ?? Infinity) - (b[0].ord ?? Infinity) || a[1] - b[1]).map(([r]) => r);

/** R23: the `account:` block's lines, from rows `{ord, text, cites: [{kind, ref, ord?}], kind, bias_statement?,
 *  began_as, draft?}`, in the order given; `draft` written null for a sentence that began with the member. `account: []`
 *  when there are none.
 *  @param {unknown} rows
 *  @returns {string[]} */
export function accountLines(rows) {
  return exactRowsBlock("account", each(rows, accountRow), ACCOUNT_FIELDS);
}

/** R23: the `account:` block read back, in `ord` order (rows with the same `ord` as written), each row as `accountLines`
 *  writes it; null for a document without the block, and for a format before `/6`. Pure; never throws.
 *  @param {unknown} fm a case document's front matter
 *  @returns {AccountRow[] | null} */
export function accountOf(fm) {
  try {
    const d = frontOf(fm);
    if (!d) return null;
    const rows = readRows(d, "account", accountRow);
    return rows && byOrd(rows);
  } catch {
    return null;
  }
}

/** R23: the account as the body prints it, under `ACCOUNT_HEAD`: each `account` sentence in `ord` order, a bias-framed
 *  one followed by its mark naming its statement (`accountBiasMark`); the four statements' rows are printed where their
 *  own sections print them, not here. Its words are the member's, so a sentence is printed as written.
 *  @param {unknown} rows
 *  @returns {string[]} */
export function accountSectionLines(rows) {
  const sentences = byOrd(each(rows, accountRow)).filter((r) => r.kind === "account");
  return [ACCOUNT_HEAD, "",
    ...(sentences.length ? sentences.map((r) => `${String(r.text ?? "").replace(/[\r\n]+/g, " ")}`
      + `${r.bias_statement ? ` ${accountBiasMark(r.bias_statement)}` : ""}`) : [SENTENCES.noAccount]),
    ""];
}

/* ===== R24 — THE BIAS APPLICATIONS (D59) ===== */

/** @param {Row} r @returns {BiasApplicationRow} */
const biasApplicationRow = (r) => {
  const target = oneOf(r.target, BIAS_APPLICATION_TARGETS);
  const effect = oneOf(r.effect, BIAS_APPLICATION_EFFECTS);
  const lowered = effect === "grade_lowered";
  return { finding: str(r.finding), ord: target === "leg" ? ordOf(r.ord) : null, target, statement: str(r.statement), effect,
           from: lowered ? oneOf(r.from, GRADES) : null, to: lowered ? oneOf(r.to, GRADES) : null };
};

/** R24: the `bias_applications:` block's lines, from rows `{finding, ord?, target, statement, effect, from?, to?}`, in
 *  the order given; `bias_applications: []` when none.
 *  @param {unknown} rows
 *  @returns {string[]} */
export function biasApplicationsLines(rows) {
  return exactRowsBlock("bias_applications", each(rows, biasApplicationRow), BIAS_APPLICATION_FIELDS);
}

/** R24: the `bias_applications:` block read back, in the document's order; null for a document without it, and for a
 *  format before `/6`. Pure; never throws.
 *  @param {unknown} fm a case document's front matter
 *  @returns {BiasApplicationRow[] | null} */
export function biasApplicationsOf(fm) {
  try {
    const d = frontOf(fm);
    return d ? readRows(d, "bias_applications", biasApplicationRow) : null;
  } catch {
    return null;
  }
}

/* ===== R25 — THE REVIEW COMMENTS THE PUBLISHER INCLUDED (D61) ===== */

/** @param {Row} r @returns {ReviewCommentRow} */
const reviewCommentRow = (r) => ({ reviewer: str(r.reviewer), text: typeof r.text === "string" ? r.text : null, at: str(r.at) });

/** R25: the `review_comments:` block and the count left out, from `{comments: [{reviewer, text, at}], left_out}`. The
 *  count is always stated: null when it could not be determined (K2533), as is a count that is not a whole number.
 *  @param {unknown} given
 *  @returns {string[]} */
export function reviewCommentsLines(given) {
  /** @type {Row} */
  const g = isObject(given) ? given : {};
  const { comments = [], left_out: leftOut = null } = g;
  return [...exactRowsBlock("review_comments", each(comments, reviewCommentRow), REVIEW_COMMENT_FIELDS),
          `${REVIEW_COMMENTS_LEFT_OUT_KEY}: ${exact(countOf(leftOut))}`];
}

/** R25: `{comments, left_out}` read back, the comments in the document's order and `left_out` a count (null when it is
 *  not one); null for a document carrying neither key, and for a format before `/6`. Pure; never throws.
 *  @param {unknown} fm a case document's front matter
 *  @returns {ReviewComments | null} */
export function reviewCommentsOf(fm) {
  try {
    const d = frontOf(fm);
    if (!d || (!isList(d.review_comments) && !Object.hasOwn(d, REVIEW_COMMENTS_LEFT_OUT_KEY))) return null;
    return { comments: readRows(d, "review_comments", reviewCommentRow) ?? [],
             left_out: countOf(unexact(d[REVIEW_COMMENTS_LEFT_OUT_KEY])) };
  } catch {
    return null;
  }
}

/* ===== R26 — THE APPROVALS (D60) ===== */

/** @param {unknown} v @returns {ApprovalRule | null} */
const ruleOf = (v) => (isRow(v)
  ? { approvers: isList(v.approvers) ? v.approvers.flatMap((a) => (typeof a === "string" && a ? [a] : [])) : [],
      set_by: str(v.set_by), set_at: str(v.set_at) } : null);
/** @param {Row} r @returns {ApprovalRow} */
const approvalRow = (r) => ({ by: str(r.by), at: str(r.at) });

/** R26: the `approval_rule` line and the `approvals:` block, from `{rule: {approvers, set_by, set_at} | null, approvals:
 *  [{by, at}]}`. A rule that is not an object is written null: no rule was in force.
 *  @param {unknown} given
 *  @returns {string[]} */
export function approvalsLines(given) {
  /** @type {Row} */
  const g = isObject(given) ? given : {};
  const { rule = null, approvals = [] } = g;
  return [`${APPROVAL_RULE_KEY}: ${exact(ruleOf(rule))}`, ...exactRowsBlock("approvals", each(approvals, approvalRow), APPROVAL_FIELDS)];
}

/** R26: `{rule, approvals}` read back, `rule` null when none was in force; null for a document carrying neither key,
 *  and for a format before `/6`. Pure; never throws.
 *  @param {unknown} fm a case document's front matter
 *  @returns {Approvals | null} */
export function approvalsOf(fm) {
  try {
    const d = frontOf(fm);
    if (!d || (!isList(d.approvals) && !Object.hasOwn(d, APPROVAL_RULE_KEY))) return null;
    return { rule: ruleOf(unexact(d[APPROVAL_RULE_KEY])), approvals: readRows(d, "approvals", approvalRow) ?? [] };
  } catch {
    return null;
  }
}

/** R26 (K2528): the SHA-256 an approval names, `approvalSubjectSha(text)`: the case document's text with its R26 block
 *  (the `approval_rule` line and the `approvals:` block, each top-level key of its front matter with the lines
 *  indented under it) removed, every other byte as it is. So an approver approves the document as they saw it, and the
 *  same digest is computed before the block is written and after. Any other change to the document changes it. Null for
 *  a text that is not a string. Pure; never throws.
 *  @param {unknown} text
 *  @returns {string | null} */
export function approvalSubjectSha(text) {
  try {
    if (typeof text !== "string") return null;
    const lines = text.split("\n");
    const close = String(lines[0]).replace(/\r$/, "") === "---" ? lines.findIndex((l, i) => i > 0 && l.replace(/\r$/, "") === "---") : -1;
    /** @type {string[]} */
    const kept = [];
    let dropping = false;
    lines.forEach((l, i) => {
      const inFront = i > 0 && i < close;
      if (inFront && /^(approval_rule|approvals):/.test(l)) { dropping = true; return; }
      if (dropping && inFront && /^\s/.test(l)) return;
      dropping = false;
      kept.push(l);
    });
    return sha256HexSync(kept.join("\n"));
  } catch {
    return null;
  }
}
