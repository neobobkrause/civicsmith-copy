/* case-carriage's own words (requirements: `build/requirements/case-carriage.md` R9–R11, R14, R15). DEC-49: every refusal this module
 * answers carries its code, its row and the member's translation; each row's `where` names its one site in this module.
 * Its family is C-141 (T37; N757, DEC-180), new at T37-34 and stamped at 1.65.0 (T38-6). (T38; N790, K2238) Its machine
 * refusal is its own code, `MACHINE_CANNOT_MARK_PHOTO`, never sources' `MACHINE_CANNOT_MARK` (C-121.7), which the composed
 * catalogue keeps for the earlier family. (T38; N788, R14) C-141.7–C-141.10 are the withdrawal's, numbered here and
 * awaiting promotion's stamp. (T40; DEC-187 (3), N811) Their words are `words.json`'s `photo.withdraw.refused.*`, read by
 * key, replacing BOB's drafts.
 *
 * (T39; N806, R15) C-141.11 DOCUMENT_COPY_NO_STORE is copyBatch's, numbered here and awaiting promotion's stamp; its
 * words are BOB's draft.
 *
 * Beside the rows: `COPY_CLEANED_LABEL` (R15), and (T40; DEC-185 (1), DEC-187 (2), N798) `OBSCURED_LABEL` and
 * `PUBLISHED_LABEL`, the sentences a published case shows beside a photo it carries as its copy, with an area covered or
 * none, each held once here for translation (DEC-179: protected, it says who can see something) and read by key.
 *
 * Every sentence of this module's own names no place (R7) and carries no figure; those of C-141.1–.6 and .11 speak in
 * DEC-149's voice ("your group's Civicsmith"), and the words read by key are the design stream's. */

import { word, WORD_ROWS, localize } from "../setup-words/index.mjs";

/** A row of this module's catalogue (DEC-49): its check number, its one site in this module, the member's translation.
 *  @typedef {Readonly<{check: string, where: string, translation: string}>} CaseCarriageCheck */
/** The codes this module refuses with, each its row's key in `CASE_CARRIAGE_CHECKS`.
 *  @typedef {"MACHINE_CANNOT_MARK_PHOTO" | "NO_SUCH_PHOTO" | "NOT_A_PHOTO" | "MARK_MALFORMED" | "STAFF_MARK_NO_REASON"
 *    | "AREA_OUTSIDE" | "MACHINE_CANNOT_WITHDRAW_MARK" | "NO_SUCH_MARK" | "MARK_ALREADY_WITHDRAWN" | "WITHDRAW_NO_REASON"
 *    | "DOCUMENT_COPY_NO_STORE"} CaseCarriageCode */
/** C-141, by code.
 *  @typedef {Readonly<{MACHINE_CANNOT_MARK_PHOTO: CaseCarriageCheck, NO_SUCH_PHOTO: CaseCarriageCheck,
 *    NOT_A_PHOTO: CaseCarriageCheck, MARK_MALFORMED: CaseCarriageCheck, STAFF_MARK_NO_REASON: CaseCarriageCheck,
 *    AREA_OUTSIDE: CaseCarriageCheck, MACHINE_CANNOT_WITHDRAW_MARK: CaseCarriageCheck, NO_SUCH_MARK: CaseCarriageCheck,
 *    MARK_ALREADY_WITHDRAWN: CaseCarriageCheck, WITHDRAW_NO_REASON: CaseCarriageCheck,
 *    DOCUMENT_COPY_NO_STORE: CaseCarriageCheck}>} CaseCarriageChecks */
/** The words this module reads by key, each its English with its placeholders left as written.
 *  @typedef {Readonly<{"photo.obscured.label": string, "photo.published.label": string,
 *    "photo.withdraw.refused.machine": string, "photo.withdraw.refused.nomark": string,
 *    "photo.withdraw.refused.already": string, "photo.withdraw.refused.noreason": string,
 *    "document.cleaned.label": string}>} CaseCarriageWords */

/** @param {string} fn @param {string} region @returns {string} */
const at =(fn, region) => `src/case-carriage/index.mjs ${fn} > ${region}`;
/** @param {string} check @param {string} where @param {string} translation @returns {CaseCarriageCheck} */
const row = (check, where, translation) => Object.freeze({ check, where, translation });

/* R11, R14, R15 (T40; DEC-185 (1), DEC-187 (2), (3); DEC-188 (7); N798, N811; K3366 (3)): the words this module reads,
   each by its key from `setup-words`' list (`words.json`), never copied here. The design stream re-words them under
   their keys. Placeholders (`{photo}`, `{member}`, `{date}`) are left for the screen: the refusal answering one carries
   the fill beside it (`photo`, `member`, `date`). A key the list lacks fails at load. */
/* A key's English with its placeholders left as written: `word` fills each `{name}` with `{name}` itself. */
/** @param {string} key @returns {string} */
const keptWord = (key) => {
  const en = WORD_ROWS.find((r) => r[0] === key)?.[1] ?? "";
  return word(key, Object.fromEntries([...en.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(/** @returns {[string, string]} */ ([, name]) => [String(name), `{${name}}`])));
};

/** Each key's words, read in this order at load. @type {CaseCarriageWords} */
export const CASE_CARRIAGE_WORDS = Object.freeze({
  'photo.obscured.label': keptWord('photo.obscured.label'),
  'photo.published.label': keptWord('photo.published.label'),
  'photo.withdraw.refused.machine': keptWord('photo.withdraw.refused.machine'),
  'photo.withdraw.refused.nomark': keptWord('photo.withdraw.refused.nomark'),
  'photo.withdraw.refused.already': keptWord('photo.withdraw.refused.already'),
  'photo.withdraw.refused.noreason': keptWord('photo.withdraw.refused.noreason'),
  'document.cleaned.label': keptWord('document.cleaned.label'),
});

/** R11 (DEC-180 (4); T40: DEC-185 (1), DEC-187 (2)): the label a published case shows beside a photo's copy with a
 *  covered area, `photo.obscured.label`, read by key. Protected words. */
/** @type {string} */
export const OBSCURED_LABEL = CASE_CARRIAGE_WORDS['photo.obscured.label'];

/** R11 (T40; K2248): the label beside a photo's copy with nothing covered, `photo.published.label`, read by key.
 *  Protected words. */
/** @type {string} */
export const PUBLISHED_LABEL = CASE_CARRIAGE_WORDS['photo.published.label'];

/** R15 (T39; N806, K2333): the label a published case shows beside a member document it carries as its cleaned copy,
 *  mirroring OBSCURED_LABEL; the design stream holds it under `document.cleaned.label` (DEC-188), read by key. Protected
 *  words. */
/** @type {string} */
export const COPY_CLEANED_LABEL = CASE_CARRIAGE_WORDS['document.cleaned.label'];

/* ===========================================================================
   C-141 — MARKING A PHOTO FOR PUBLICATION (N757; DEC-180 (2)–(5), K2108, K2206). Inside the group every photo stays as
   taken; a refusal says the mark was not recorded and what a member can do instead.
   =========================================================================== */
/** @type {CaseCarriageChecks} */
export const CASE_CARRIAGE_CHECKS = Object.freeze({
  /* R9 (DEC-180, its design detail; N790): only a member marks; an assistant's proposal of areas is Bob's. */
  MACHINE_CANNOT_MARK_PHOTO: row("C-141.1", at("obscureMark", "is-member-marking"),
    word("refusal.MACHINE_CANNOT_MARK_PHOTO")),
  /* R9, R10, R14: the capture is not held, or the asker may not see it: one answer. */
  NO_SUCH_PHOTO: row("C-141.2", at("#photo", "is-photo-seen"),
    word("refusal.NO_SUCH_PHOTO")),
  /* R9: the capture is not an image. */
  NOT_A_PHOTO: row("C-141.3", at("#photo", "is-photo"),
    word("refusal.NOT_A_PHOTO")),
  /* R9: an area is not a rectangle with a kind, or there are too many. */
  MARK_MALFORMED: row("C-141.4", at("obscureMark", "is-mark-well-formed"),
    word("refusal.MARK_MALFORMED")),
  /* R9 (DEC-180 (5)): city staff at work are part of what a case is about. */
  STAFF_MARK_NO_REASON: row("C-141.5", at("obscureMark", "is-staff-mark-reasoned"),
    word("refusal.STAFF_MARK_NO_REASON")),
  /* R9: image-cover's AREA_OUTSIDE, relayed with its detail. */
  AREA_OUTSIDE: row("C-141.6", at("obscureMark", "is-area-inside"),
    localize("case-carriage.checks.an_area_of_this_mark", "An area of this mark lies wholly outside the photo. Mark it again on the photo. Nothing was recorded.")),
  /* R14 (DEC-183 (2); T40: DEC-187 (3)): only a member withdraws a mark. `photo.withdraw.refused.machine`, by key. */
  MACHINE_CANNOT_WITHDRAW_MARK: row("C-141.7", at("obscureMarkWithdraw", "is-member-withdrawing"),
    CASE_CARRIAGE_WORDS['photo.withdraw.refused.machine']),
  /* R14: the mark named is not a mark on that photo. `photo.withdraw.refused.nomark`, by key; `{photo}` the photo named. */
  NO_SUCH_MARK: row("C-141.8", at("obscureMarkWithdraw", "is-mark-on-photo"),
    CASE_CARRIAGE_WORDS['photo.withdraw.refused.nomark']),
  /* R14: a mark is withdrawn once; the answer names when and by whom. `photo.withdraw.refused.already`, by key;
     `{member}` and `{date}` who withdrew it and when. */
  MARK_ALREADY_WITHDRAWN: row("C-141.9", at("obscureMarkWithdraw", "is-mark-standing"),
    CASE_CARRIAGE_WORDS['photo.withdraw.refused.already']),
  /* R14: a withdrawal says why. `photo.withdraw.refused.noreason`, by key. */
  WITHDRAW_NO_REASON: row("C-141.10", at("obscureMarkWithdraw", "is-withdrawal-reasoned"),
    CASE_CARRIAGE_WORDS['photo.withdraw.refused.noreason']),
  /* R15 (T39; N806, K2333): copyBatch with no evidence store to read a member's document from or hold its copy in. */
  DOCUMENT_COPY_NO_STORE: row("C-141.11", at("copyBatch", "is-store-bound"),
    word("refusal.DOCUMENT_COPY_NO_STORE")),
});
