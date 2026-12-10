/* case-authoring's invariants and refusal rows (requirements: `build/requirements/case-authoring.md`, R1, R3, R7, R9, R29,
 * R56, R58, R61).
 * DEC-49: every refusal this module answers from a row carries its code, its catalogue row and the member's translation.
 *
 * Moved here from the check catalogue with their ids, codes and translations unchanged (K6, R29): C-44.1 and C-44.3–C-44.5
 * (the case-identity family, `CASE_DERIVATION_CHECKS`; C-44.2 is held by `public-read`, so the family is one across
 * the two, as `BIAS_CHECKS` is); C-44.6 is new in T35 (R58, N681). Each `where` names the region of this module that
 * enforces it. C-32.6 (`MACHINE_CANNOT_PUBLISH`) and C-33.14 (`NO_STATEMENT`) were copied
 * into `PUBLISH_ACT_CHECKS` (T18; R1, R3, R29; K695), ids, codes, `where`s and translations unchanged, and stamped by
 * promotion in T19; the catalogue and its copies are deleted (K529). R56's `CALCULATION_NOT_DISCLOSED` joins
 * `PUBLISH_ACT_CHECKS` in T33 (R29), R61's `STANDARDS_USE_REFUSED` (C-136.2) in T36. (T47; N908; K2982) C-82.2–C-82.8
 * (`STATEMENT_ACK_CHECKS`) and C-136.3–C-136.8 moved with their ids, codes and translations to `case-inputs` (its R12),
 * with the words they read by key; C-136.1 and C-136.2 stay here, the family spanning both modules as C-44 does. The
 * family C-120, "a case's disclosures and its pre-flight", moved whole to `case-disclosures`' own `checks.mjs` with its
 * ids, codes and translations (its R22; N529); no copy is held here (K529), and `index.mjs` re-exports it for this
 * module's importers. */

import { word, localize } from '../setup-words/index.mjs';

/** @param {string} fn @param {string} region @returns {string} */
const at = (fn, region) => `src/case-authoring/index.mjs ${fn} > ${region}`;

/** One catalogue row of this module's families: its check id, the method and region that raise it, and the member's
 *  translation. @typedef {{readonly check: string, readonly where: string, readonly translation: string}} CheckRow */
/** The codes of `PUBLISH_ACT_CHECKS`' rows. @typedef {"MACHINE_CANNOT_PUBLISH" | "NO_STATEMENT" | "CALCULATION_NOT_DISCLOSED"
 *  | "STANDARDS_USE_REFUSED" | "CASE_DOCUMENT_TOO_LARGE"} ActCode */
/** The codes of `CASE_DERIVATION_CHECKS`' rows. @typedef {"CASE_IDENTITY_AMBIGUOUS" | "PUBLISH_DRAFT_NOT_FOUND"
 *  | "PUBLISH_DRAFT_NOT_THIS_CASE" | "PUBLISH_DRAFT_ALREADY_BOUND" | "CASE_EDITION_WAITING"} DerivationCode */

/* C-32.6, C-33.14 — op=publish's own two rows from the catalogue's machine-fence and act-shape families (R1, R3; K6,
   K529), copied with their ids, codes, `where`s and translations unchanged; stamped by promotion (T19 layer 2). */
export const PUBLISH_ACT_CHECKS = Object.freeze({
  /* R1: the fence alone, before anything else is read. */
  MACHINE_CANNOT_PUBLISH: {
    check: 'C-32.6',
    where: at('#publishCase', 'is-machine-publish'),
    translation: localize('case-authoring.checks.publishing_puts_the_teams_name', 'Publishing puts the team\'s name on a case, together with an assertion that it is complete and a stated position on putting it to the people it concerns. Both of those are declared judgements, and the credential that asked here is an automated one. It can assemble the case; sign in to publish it.'),
  },
  /* R3: a case silent about what it leaves out (REC-64). */
  NO_STATEMENT: {
    check: 'C-33.14',
    where: at('#publishCase', 'is-publish-statement'),
    translation: localize('case-authoring.checks.a_published_case_has_to_say', 'A published case has to say what it does NOT cover. A case that is silent about its own limits is claiming to cover everything, and that is the overclaim this record exists to refuse.'),
  },
  /* R56 (C:A-15; DEC-76.4; T33-69): a load-bearing finding's calculation that differs on recompute or rests on an
     unbound input, not disclosed. A new row of this module's table (R29); its id and words are BOB's (J1 (2), as
     proposed until answered); promotion stamps it with T33's other new rows (T34, K1504). Its translation names the
     group's Civicsmith as DEC-149 asks (T34-48), so the row waits for promotion's next stamp. */
  CALCULATION_NOT_DISCLOSED: {
    check: 'C-136.1',
    where: at('#calculationsJudged', 'is-calculation-disclosed'),
    translation: word('refusal.CALCULATION_NOT_DISCLOSED'),
  },
  /* R61 (T36; N717, N648; K1723, K1739, K2002, K2129): the case uses a standard as a published case may not
     (`case-checker` R21: a copyrighted standard's whole text, a passage of one no finding relies on, or a benchmark
     called "violated"). The next free number of C-136; its translation is BOB's draft (K2129), its member words the UX
     stream's to revise, awaiting promotion's stamp (rule 17). */
  STANDARDS_USE_REFUSED: {
    check: 'C-136.2',
    where: at('#publishCase', 'is-standards-use'),
    translation: word('refusal.STANDARDS_USE_REFUSED'),
  },
  /* R14 (fix round 6, G47; K4666, K4672): the case document, built, is over `publication`'s `CASE_DOCUMENT_BYTES_MAX`
     (a protective bound, K1881). The act's first refusal after the text is built, before any side effect, so nothing is
     prepared and the record is unchanged. The next free number of C-136; its words are a stand-in (K3930), the row owed
     to the UX design stream (B491). */
  CASE_DOCUMENT_TOO_LARGE: {
    check: 'C-136.9',
    where: at('#publishCase', 'is-case-document-too-large'),
    translation: localize('case-authoring.checks.case_document_too_large', 'This case document is {size} MB, over the {bound} MB a case document may be, and it names {materials} materials and {members} findings. The record is unchanged and nothing was prepared. Leave out some of the materials or findings and prepare the case again.', { size: '{size}', bound: '{bound}', materials: '{materials}', members: '{members}' }),
  },
});

/* C-44 — THE CASE IDENTITY op=publish AUTHORS (D-309, DEC-72 clause 6; REC-217, BIO_Publication_v0_1.md §3 rule 13).
   An allocation carrying its enforcement site: `checkBundle` does not call these, because each condition is about an
   ACT's arguments against the published record, and a bundle document holds no such thing. */
export const CASE_DERIVATION_CHECKS = Object.freeze({
  /* R7. The members already serve more than one published case and the act named none (or named one AND asked for a
     new one): a further edition of one of them and a new case over the same findings are opposite acts. */
  CASE_IDENTITY_AMBIGUOUS: {
    check: 'C-44.1',
    where: at('#publishCase', 'case-identity-derivation'),
    translation: word('refusal.CASE_IDENTITY_AMBIGUOUS'),
  },
  /* R9: the three conditions under which naming a draft would bind its readings falsely, each asked before a case id is
     minted, so a refusal spends none; none of them can refuse a publication that names no draft. */
  PUBLISH_DRAFT_NOT_FOUND: {
    check: 'C-44.3',
    where: at('#publishCase', 'is-publish-draft-found'),
    translation: word('refusal.PUBLISH_DRAFT_NOT_FOUND'),
  },
  PUBLISH_DRAFT_NOT_THIS_CASE: {
    check: 'C-44.4',
    where: at('#publishCase', 'is-publish-draft-this-case'),
    translation: word('refusal.PUBLISH_DRAFT_NOT_THIS_CASE'),
  },
  PUBLISH_DRAFT_ALREADY_BOUND: {
    check: 'C-44.5',
    where: at('#publishCase', 'is-publish-draft-bound'),
    translation: word('refusal.PUBLISH_DRAFT_ALREADY_BOUND'),
  },
  /* R58 (N681; K1833; DEC-147): an edition of the case is signed and waiting to be published at its set time
     (publish-schedule R1, read through its R7; publication R66, R74 before N823), asked after R7 and before R8, before
     anything is written or an id drawn.
     New in T35; its translation is BOB's draft (the UX stream's to revise), awaiting promotion's stamp (rule 17). */
  CASE_EDITION_WAITING: {
    check: 'C-44.6',
    where: at('#publishCase', 'is-case-edition-waiting'),
    translation: word('refusal.CASE_EDITION_WAITING'),
  },
});
