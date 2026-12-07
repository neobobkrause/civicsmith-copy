/* case-disclosures' refusal rows (requirements: `build/requirements/case-disclosures.md`, R22). DEC-49: every refusal this
 * module answers from a row carries its code, its catalogue row and the member's translation.
 *
 * C-120 — A CASE'S DISCLOSURES AND ITS PRE-FLIGHT (N345; DEC-76 item 4, DEC-84 items 11–13, DEC-85; N364: DEC-80 item 3,
 * DEC-81 item 3; DEC-112 (4), DEC-96 item 4, N522). Moved whole from `case-authoring` (its R29's share; N529, K1333) with
 * the rows' ids, codes and translations unchanged; only each `where` changes, to the method of this module that raises
 * it. A family held in this module's own table (K343's pattern): a case discloses each unresolved conflict on what it
 * rests on, one level deep, and is never refused because a conflict exists; it discloses each document's grade and
 * co-attestation, and is never refused because a document is not co-attested. What refuses is an undisclosed conflict,
 * a disclosure of something that is not one, a read that could not be made whole, a load-bearing Grade B document
 * published as self-attested without its owner saying so and why, an acknowledgement that stands on nothing, and an
 * uncleared hunch; and material a load-bearing finding relies on that the group's Civicsmith does not hold whole,
 * another group's work with no acceptance in force, and an open flag on it left undisclosed, a disclosure standing on
 * nothing, or a flags read not made whole. Promotion stamps these rows (N318); C-120.4–C-120.7 were stamped in `CATALOG_VERSION`
 * 1.47.0 (T17); C-120.8 and C-120.10–C-120.13, and C-120.1–C-120.7's new `where`s, await T29's stamp.
 * C-120.9 was withdrawn unstamped (K1275), and its number is never reused. T33 adds a person named without a recorded
 * basis, a basis that stands on nothing, and a signer who has not attested to their ties (R25, R27). T37 adds a marked
 * photo a load-bearing finding relies on whose format cannot be covered, and a photo whose marks could not be read (R6;
 * N757, K2206). T38 adds a photo a case relies on that no standing mark has checked (R6; DEC-183 (1), K2303). T39 adds
 * a member document whose publication copy cannot be made, is still being made, or whose state cannot be read (R6;
 * N806; K2315, K2333). T41 adds an account sentence that rests on nothing, states a fact not in what it cites, contradicts
 * the record, frames by a statement the case's lens does not print, or calls a fact bias; a machine flag left unanswered;
 * and an account that could not be checked (R30; D56–D58, D63; K2471). A change to any row moves `CATALOG_VERSION`
 * (rule 17). */

/** R22 (T38; DEC-183; K2220; T40: DEC-187 (1), K2348 (1)): the protected words of `words.json`
 *  (`docs/development/ux-substrate/screens/words.json`) this module answers, by their keys, each `en` verbatim; `{photo}`
 *  is the photo named. The rows' translations and R29's `words` are read from here by key, so each is held once. */
import { word, localize } from '../setup-words/index.mjs';

export const PHOTO_WORDS = Object.freeze({
  'photo.refused.format': word('photo.refused.format', { photo: '{photo}' }),
  'photo.refused.unchecked': word('photo.refused.unchecked', { photo: '{photo}' }),
});

/** R22 (T39; N806; K2333; T41: DEC-188 (7)): the words `DOCUMENT_NOT_CLEANABLE` and `DOCUMENT_COPY_PENDING` answer,
 *  `words.json`'s `document.refused.clean` and `document.refused.pending` (C-120.22, C-120.21), read by key, each `en`
 *  verbatim, `{document}` the document named; the UX stream re-words them there. */
export const DOCUMENT_WORDS = Object.freeze({
  'document.refused.clean': word('document.refused.clean', { document: '{document}' }),
  'document.refused.pending': word('document.refused.pending', { document: '{document}' }),
});

/** @param {string} fn @param {string} region @returns {string} */
const at = (fn, region) => `src/case-disclosures/index.mjs ${fn} > ${region}`;

/** One catalogue row of the C-120 family: its check id, the method and region that raise it, and the member's
 *  translation. @typedef {{check: string, where: string, translation: string}} DisclosureCheck */
/** The codes of the C-120 family's rows. @typedef {"TENSION_NOT_DISCLOSED" | "DISCLOSURE_NOT_STANDING" | "TENSIONS_UNDETERMINED"
 *  | "CO_ATTESTATION_UNACKNOWLEDGED" | "SELF_ATTESTED_NO_REASON" | "SELF_ATTESTATION_NOT_STANDING" | "UNCLEARED_HUNCH"
 *  | "RELIED_ON_NOT_PRESENTABLE" | "ACCEPTED_WORK_NOT_IN_FORCE" | "FLAG_NOT_DISCLOSED" | "FLAGS_UNDETERMINED"
 *  | "FLAG_DISCLOSURE_NOT_STANDING" | "PERSON_BASIS_UNRECORDED" | "PERSON_BASIS_NOT_STANDING" | "TIE_ATTESTATION_MISSING"
 *  | "PHOTO_NOT_COVERABLE" | "PHOTO_MARKS_UNDETERMINED" | "PHOTO_UNCHECKED" | "DOCUMENT_COPY_UNDETERMINED"
 *  | "DOCUMENT_COPY_PENDING" | "DOCUMENT_NOT_CLEANABLE" | "ACCOUNT_SENTENCE_UNSUPPORTED" | "ACCOUNT_FACT_NOT_IN_CITED"
 *  | "ACCOUNT_CONTRADICTED_BY_RECORD" | "ACCOUNT_BIAS_NOT_PRINTED" | "ACCOUNT_CLAIM_NOT_BIAS" | "ACCOUNT_FLAG_UNANSWERED"
 *  | "ACCOUNT_CHECK_UNDETERMINED"} DisclosureCode */

/* Each row a `DisclosureCheck`, by its `DisclosureCode`. */
export const CASE_DISCLOSURE_CHECKS = Object.freeze({
  TENSION_NOT_DISCLOSED: {
    check: 'C-120.1',
    where: at('tensionsJudged', 'is-tension-disclosed'),
    translation: word('refusal.TENSION_NOT_DISCLOSED'),
  },
  DISCLOSURE_NOT_STANDING: {
    check: 'C-120.2',
    where: at('tensionsJudged', 'is-disclosure-standing'),
    translation: word('refusal.DISCLOSURE_NOT_STANDING'),
  },
  TENSIONS_UNDETERMINED: {
    check: 'C-120.3',
    where: at('tensionsUndetermined', 'is-tensions-determined'),
    translation: word('refusal.TENSIONS_UNDETERMINED'),
  },
  /* R2 (DEC-81 item 3 (b)): the owner's attributed acknowledgement, in the pattern of NO_FALSIFIER's override. */
  CO_ATTESTATION_UNACKNOWLEDGED: {
    check: 'C-120.4',
    where: at('selfAttestedJudged', 'is-co-attestation-acknowledged'),
    translation: word('refusal.CO_ATTESTATION_UNACKNOWLEDGED'),
  },
  SELF_ATTESTED_NO_REASON: {
    check: 'C-120.5',
    where: at('selfAttestedJudged', 'is-self-attested-reasoned'),
    translation: word('refusal.SELF_ATTESTED_NO_REASON'),
  },
  SELF_ATTESTATION_NOT_STANDING: {
    check: 'C-120.6',
    where: at('selfAttestedJudged', 'is-self-attestation-standing'),
    translation: localize('case-disclosures.checks.a_document_acknowledged_as_self', 'A document acknowledged as self-attested only is either co-attested already or not one this case rests on, so it needs no acknowledgement. Remove it from the list. Nothing was written.'),
  },
  /* R16 (Publication §3 rule 4; DEC-20): the one bias that must be cleared before publication. */
  UNCLEARED_HUNCH: {
    check: 'C-120.7',
    where: at('hunchDebt', 'is-hunch-cleared'),
    translation: word('refusal.UNCLEARED_HUNCH'),
  },
  /* R6 (DEC-112 (4); K1134 reading 1): everything a load-bearing finding relies on travels whole. C-120.9 (K1254) was
     withdrawn unstamped (K1275), and its number is not used. New in T28: awaiting stamp (T29's promotion). */
  RELIED_ON_NOT_PRESENTABLE: {
    check: 'C-120.8',
    where: at('materialsJudged', 'is-relied-on-presentable'),
    translation: word('refusal.RELIED_ON_NOT_PRESENTABLE'),
  },
  /* R13, R14 (DEC-96 item 4; N522): another group's work a case rests on, its acceptance stated and its open flags
     disclosed, never blocked (R1's pattern). New in T28: awaiting stamp. */
  ACCEPTED_WORK_NOT_IN_FORCE: {
    check: 'C-120.10',
    where: at('acceptedWorkJudged', 'is-accepted-work-in-force'),
    translation: word('refusal.ACCEPTED_WORK_NOT_IN_FORCE'),
  },
  FLAG_NOT_DISCLOSED: {
    check: 'C-120.11',
    where: at('flagsJudged', 'is-flag-disclosed'),
    translation: word('refusal.FLAG_NOT_DISCLOSED'),
  },
  FLAGS_UNDETERMINED: {
    check: 'C-120.12',
    where: at('flagsJudged', 'is-flags-determined'),
    translation: word('refusal.FLAGS_UNDETERMINED'),
  },
  FLAG_DISCLOSURE_NOT_STANDING: {
    check: 'C-120.13',
    where: at('flagsJudged', 'is-flag-disclosure-standing'),
    translation: word('refusal.FLAG_DISCLOSURE_NOT_STANDING'),
  },
  /* R25, R27 (Design Requirement 6 as amended, K1483; K1490; T33-68): every person a case names has a recorded basis,
     checked before anything is signed, and each signer attests that they hold no undeclared tie. New in T33, numbered
     provisionally C-120.14–C-120.16 until promotion's stamp (T34); the translations are drafts the UX stream may
     re-word. A refusal of these names a person or a signer to the publisher's own act only, never to the document. */
  PERSON_BASIS_UNRECORDED: {
    check: 'C-120.14',
    where: at('peopleJudged', 'is-person-basis-recorded'),
    translation: word('refusal.PERSON_BASIS_UNRECORDED'),
  },
  PERSON_BASIS_NOT_STANDING: {
    check: 'C-120.15',
    where: at('peopleJudged', 'is-person-basis-standing'),
    translation: word('refusal.PERSON_BASIS_NOT_STANDING'),
  },
  TIE_ATTESTATION_MISSING: {
    check: 'C-120.16',
    where: at('tieAttestationJudged', 'is-tie-attested'),
    translation: word('refusal.TIE_ATTESTATION_MISSING'),
  },
  /* R6 (T37; N757; DEC-180 (3), (4); K2206; T38: DEC-183 (1), K2220, K2303): a photo whose cover `image-cover` refused,
     marked or not, is neither carried whole nor left out, so a load-bearing chain reaching it is refused; a photo whose
     marks cannot be read fails closed. New in T37, stamped C-120.17 and C-120.18 in 1.65.0 (T38-6). T38 re-words
     C-120.17 to `words.json`'s `photo.refused.format` (read by key, protected, `{photo}` the photo named): a changed
     row, awaiting its stamp. */
  PHOTO_NOT_COVERABLE: {
    check: 'C-120.17',
    where: at('materialsJudged', 'is-photo-coverable'),
    translation: PHOTO_WORDS['photo.refused.format'],
  },
  PHOTO_MARKS_UNDETERMINED: {
    check: 'C-120.18',
    where: at('materialsJudged', 'is-photo-marks-determined'),
    translation: word('refusal.PHOTO_MARKS_UNDETERMINED'),
  },
  /* R6 (T38; N788 (1); DEC-183 (1), superseding K2206's "never blocks"; K2220, K2291, K2303): the Photos step is a gate.
     A photo with no standing mark that any member's chain reaches blocks signing. New in T38, stamped C-120.19 in
     1.66.0 (T39-3); its translation is `words.json`'s `photo.refused.unchecked`, read by key,
     protected, `{photo}` the photo named. */
  PHOTO_UNCHECKED: {
    check: 'C-120.19',
    where: at('materialsJudged', 'is-photo-checked'),
    translation: PHOTO_WORDS['photo.refused.unchecked'],
  },
  /* R6 (T39; N806; K2315, K2333): a member document (provenance R62 `fetched: false`) travels only as its cleaned copy
     (`case-carriage` R15, R16). A state that cannot be read fails closed whichever chain reaches it; a copy still being
     made, or one `doc-clean` refused, is refused when a load-bearing chain reaches it. New in T39, numbered
     provisionally C-120.20–C-120.22 in R6's order until promotion's stamp; the translations are BOB's drafts, re-wordable
     by the UX stream (`DOCUMENT_WORDS`, `{document}` the document named). */
  DOCUMENT_COPY_UNDETERMINED: {
    check: 'C-120.20',
    where: at('materialsJudged', 'is-document-copy-determined'),
    translation: word('refusal.DOCUMENT_COPY_UNDETERMINED'),
  },
  DOCUMENT_COPY_PENDING: {
    check: 'C-120.21',
    where: at('materialsJudged', 'is-document-copy-made'),
    translation: DOCUMENT_WORDS['document.refused.pending'],
  },
  DOCUMENT_NOT_CLEANABLE: {
    check: 'C-120.22',
    where: at('materialsJudged', 'is-document-cleanable'),
    translation: DOCUMENT_WORDS['document.refused.clean'],
  },
  /* R30 (T41; N820; D56–D58, D63; K2405, K2418, K2471): the account and the four statements say only what the record
     holds. The five arms are judged by `case-checker.checkAccount` (its R24), one body of check code online and offline;
     their rows, and the unanswered machine flag's, are this module's. An account the check could not be run over fails
     closed (R23). New in T41, numbered provisionally C-120.23–C-120.29 in R30's order until promotion's stamp (T42); the
     translations are drafts, re-wordable by the UX stream. */
  ACCOUNT_SENTENCE_UNSUPPORTED: {
    check: 'C-120.23',
    where: at('accountJudged', 'is-account-sentence-supported'),
    translation: word('refusal.ACCOUNT_SENTENCE_UNSUPPORTED'),
  },
  ACCOUNT_FACT_NOT_IN_CITED: {
    check: 'C-120.24',
    where: at('accountJudged', 'is-account-fact-cited'),
    translation: word('refusal.ACCOUNT_FACT_NOT_IN_CITED'),
  },
  ACCOUNT_CONTRADICTED_BY_RECORD: {
    check: 'C-120.25',
    where: at('accountJudged', 'is-account-consistent-with-record'),
    translation: word('refusal.ACCOUNT_CONTRADICTED_BY_RECORD'),
  },
  ACCOUNT_BIAS_NOT_PRINTED: {
    check: 'C-120.26',
    where: at('accountJudged', 'is-account-bias-printed'),
    translation: word('refusal.ACCOUNT_BIAS_NOT_PRINTED'),
  },
  ACCOUNT_CLAIM_NOT_BIAS: {
    check: 'C-120.27',
    where: at('accountJudged', 'is-account-bias-not-a-claim'),
    translation: word('refusal.ACCOUNT_CLAIM_NOT_BIAS'),
  },
  ACCOUNT_FLAG_UNANSWERED: {
    check: 'C-120.28',
    where: at('accountJudged', 'is-account-flag-answered'),
    translation: word('refusal.ACCOUNT_FLAG_UNANSWERED'),
  },
  ACCOUNT_CHECK_UNDETERMINED: {
    check: 'C-120.29',
    where: at('accountJudged', 'is-account-checked'),
    translation: word('refusal.ACCOUNT_CHECK_UNDETERMINED'),
  },
});

/** R30: the account's arms, in R30's order: the five `case-checker.checkAccount` judges (its R24), then the unanswered
 *  machine flag this module judges itself. */
export const ACCOUNT_ARMS = Object.freeze(['ACCOUNT_SENTENCE_UNSUPPORTED', 'ACCOUNT_FACT_NOT_IN_CITED',
  'ACCOUNT_CONTRADICTED_BY_RECORD', 'ACCOUNT_BIAS_NOT_PRINTED', 'ACCOUNT_CLAIM_NOT_BIAS']);
