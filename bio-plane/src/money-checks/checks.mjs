/* money-checks' refusals (requirements: `build/requirements/money-checks.md`). Each code is minted here, once, with
 * one sentence a member reads (DEC-49's pattern: a missing sentence throws, loudly); the requirement each answers to is
 * named beside it. R15 (N608, K1679; DEC-49 arm A): a code is held once, so a missing citation is this module's own
 * `MONEY_CHECK_NO_CITATION` (`NO_CITATION` is record-grammar's), and `check` is the catalogue id promotion stamps, null
 * until then (as `events`' rows), never a requirement's name. R14: no sentence says "violation", "breach", "conflict"
 * or "suspicious", ranks a person or names a place. */

import { word } from "../setup-words/index.mjs";

/** The codes this module mints, each with its row below.
 *  @typedef {"NO_CONTRACT" | "NO_CHECK" | "UNKNOWN_CHECK" | "UNKNOWN_PARAMETER" | "NO_VALUE" | "BAD_VALUE"
 *    | "MONEY_CHECK_NO_CITATION" | "MEMBER_ACT_ONLY" | "NO_LABEL" | "NO_POPULATION" | "BAD_POPULATION" | "BAD_RECIPE"
 *    | "NO_DENOMINATOR" | "NO_DERIVATION" | "SUBJECT_IS_PERSON" | "HYPOTHESIS_NOT_INPUT" | "NO_SUCH_DETECTOR" | "NO_PROJECT"
 *    | "NO_SWITCH" | "NO_BUDGET" | "NO_GOLD_SET" | "BAD_RATE" | "BAD_LIMIT"} CheckCode */
/** A code's row: `check` null until promotion stamps it (R15), and the one sentence a member reads.
 *  @typedef {Readonly<{ check: null, translation: string }>} CheckRow */
/** The row of each code.
 *  @typedef {Readonly<{ NO_CONTRACT: CheckRow, NO_CHECK: CheckRow, UNKNOWN_CHECK: CheckRow, UNKNOWN_PARAMETER: CheckRow,
 *    NO_VALUE: CheckRow, BAD_VALUE: CheckRow, MONEY_CHECK_NO_CITATION: CheckRow, MEMBER_ACT_ONLY: CheckRow,
 *    NO_LABEL: CheckRow, NO_POPULATION: CheckRow, BAD_POPULATION: CheckRow, BAD_RECIPE: CheckRow, NO_DENOMINATOR: CheckRow,
 *    NO_DERIVATION: CheckRow, SUBJECT_IS_PERSON: CheckRow, HYPOTHESIS_NOT_INPUT: CheckRow, NO_SUCH_DETECTOR: CheckRow,
 *    NO_PROJECT: CheckRow, NO_SWITCH: CheckRow, NO_BUDGET: CheckRow, NO_GOLD_SET: CheckRow, BAD_RATE: CheckRow,
 *    BAD_LIMIT: CheckRow }>} CheckRows */
/** The caller's fields a refusal carries beside its own: the values the act was given, as given, and what it takes.
 *  `errors` are `calc-grammar.checkRecipe`'s, handed on unread.
 *  @typedef {{ by?: unknown, check_key?: string, checks?: string[], name?: string | null,
 *    parameters?: { readonly [name: string]: string }, takes?: string | undefined, why?: string | undefined, errors?: readonly object[],
 *    entity?: string, detector_id?: string | null, version?: unknown, rate?: unknown, limit?: unknown,
 *    budget_ms?: unknown }} RefusalFields */
/** A refusal this module answers: the caller's fields, then `ok` false, the code as `reason` and `code`, and its row's
 *  `check` and `translation`, which are never the caller's.
 *  @typedef {RefusalFields & { ok: false, reason: CheckCode, code: CheckCode, check: null, translation: string }} MoneyChecksRefusal */

/** @param {string} _req the requirement the code answers to @param {string} translation @returns {CheckRow} */
const row = (_req, translation) => Object.freeze({ check: null, translation });

/** @type {CheckRows} */
export const MONEY_CHECKS_CHECKS = Object.freeze({
  NO_CONTRACT: row("R2", word("refusal.NO_CONTRACT")),
  NO_CHECK: row("R3", word("refusal.NO_CHECK")),
  UNKNOWN_CHECK: row("R3", word("refusal.UNKNOWN_CHECK")),
  UNKNOWN_PARAMETER: row("R3", word("refusal.UNKNOWN_PARAMETER")),
  NO_VALUE: row("R3", word("refusal.NO_VALUE")),
  BAD_VALUE: row("R3", word("refusal.BAD_VALUE")),
  MONEY_CHECK_NO_CITATION: row("R3", word("refusal.MONEY_CHECK_NO_CITATION")),
  MEMBER_ACT_ONLY: row("R5", word("refusal.MEMBER_ACT_ONLY")),
  NO_LABEL: row("R4", word("refusal.NO_LABEL")),
  NO_POPULATION: row("R4", word("refusal.NO_POPULATION")),
  BAD_POPULATION: row("R4", word("refusal.BAD_POPULATION")),
  BAD_RECIPE: row("R4", word("refusal.BAD_RECIPE")),
  NO_DENOMINATOR: row("R4", word("refusal.NO_DENOMINATOR")),
  NO_DERIVATION: row("R4", word("refusal.NO_DERIVATION")),
  SUBJECT_IS_PERSON: row("R4", word("refusal.SUBJECT_IS_PERSON")),
  HYPOTHESIS_NOT_INPUT: row("R12", word("refusal.HYPOTHESIS_NOT_INPUT")),
  NO_SUCH_DETECTOR: row("R5", word("refusal.NO_SUCH_DETECTOR")),
  NO_PROJECT: row("R5", word("refusal.NO_PROJECT")),
  NO_SWITCH: row("R5", word("refusal.NO_SWITCH")),
  NO_BUDGET: row("R6", word("refusal.NO_BUDGET")),
  NO_GOLD_SET: row("R8", word("refusal.NO_GOLD_SET")),
  BAD_RATE: row("R8", word("refusal.BAD_RATE")),
  BAD_LIMIT: row("R9", word("refusal.BAD_LIMIT")),
});

/** The refusal for `code`, with the caller's fields beside it; the row's own fields (`check` among them, R15) are never
 *  the caller's. A code with no sentence is a defect and throws. */
/** @param {CheckCode} code @param {RefusalFields} [fields] @returns {MoneyChecksRefusal}
 *  @throws {Error} when `code` has no row with a sentence (DEC-49) */
export function refusal(code, fields = {}) {
  const r = MONEY_CHECKS_CHECKS[code];
  if (!r) throw new Error(`money-checks: ${code} has no row with a sentence (DEC-49)`);
  return { ...fields, ok: false, reason: code, code, check: r.check, translation: r.translation };
}
