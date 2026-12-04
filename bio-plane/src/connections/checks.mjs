/* connections' own refusal rows (requirements: `build/requirements/connections.md` R35). DEC-49: every refusal this
 * module answers carries its code, its row and the member's translation, so a surface shows the same sentence wherever
 * the act is reached. Each row's `where` names the site in this module that answers it.
 *
 * C-74, the member's choice of the on-point mention (R14), moved here from the catalogue in T18
 * (`CONNECTION_CHOICE_CHECKS`; K585 (3)), the catalogue's copy deleted in the same job (✱, K586): no product module but
 * this one reads it. Rows, codes, `where`s and translations unchanged.
 *
 * C-49 (`CONNECTION_PAIR_CHECKS`) and C-81 (`THEME_CHECKS`, with `THEME_ID_RE`, `THEME_REF_RE`, `THEME_LEG_KEYS` and
 * `themeLegFindings`, C-81.1's one site) are COPIED here in T19 (R35, R46; plan T19 layer 5, K585 (5)), below: codes,
 * numbers and translations unchanged, each `where` naming the site in this module that answers it (C-81.1's now this
 * file's `themeLegFindings`). The catalogue's copy was deleted with the catalogue at T19's close (K855), so these rows
 * are the only ones; the leg grammars read `themeLegFindings` from here. */

import { idPattern } from "../record-grammar/index.mjs";
import { word, localize } from '../setup-words/index.mjs';

/* The catalogue's finding shape (`f`, legacy-checks), copied for `themeLegFindings`: a finding is
   `{check, severity, message}`, with `repairable` and `repairs` when repairs are named and `code` when one is. */
/**
 * @typedef {Object} Finding
 * @property {string} check
 * @property {string} severity
 * @property {string} message
 * @property {boolean} [repairable]
 * @property {string[]} [repairs]
 * @property {string} [code]
 */
/**
 * @param {string} check
 * @param {string} severity
 * @param {string} message
 * @param {string[]} [repairs]
 * @param {string} [code]
 * @returns {Finding}
 */
function f(check, severity, message, repairs, code) {
  /** @type {Finding} */
  const out = { check, severity, message };
  if (repairs) { out.repairable = true; out.repairs = repairs; }
  if (code) out.code = code;
  return out;
}

/* REC-122 / D-161 act (3) / IC-232 — THE MEMBER'S CHOICE OF THE ON-POINT PAIR, C-74
 * (minted with the old process's `node tools/mintid.mjs C` (that tool was retired in T19); C-68
 * was minted first and found TAKEN on an in-flight landing branch, so it was abandoned — gaps
 * cost nothing).
 *
 * ITS OWN FAMILY AND NOT A SUB-NUMBER OF C-49, because C-49 is a READ's answer about
 * what a portion may earn and this is an ACT's refusal: the three ways a member's
 * choice could record something that was not established — a choice nobody made
 * (a machine credential, or no name at all), a choice about a connection the record
 * does not hold (or holds out of the chooser's sight, answered identically), and a
 * choice of a mention the document does not carry. REC-86's C-50.5 is the leg-side
 * twin of the first and its wording is mirrored on purpose.
 *
 * ONE REGION, `is-connection-choice`, written in `Store#chooseConnectionPair` and moved with its
 * markers to connections' `choose` (`src/connections/index.mjs`, T5; re-pointed T6); one helper
 * named `refusal`; every code a literal at its site. */
export const CONNECTION_CHOICE_CHECKS = {
  CONNECTION_CHOICE_NOT_A_MEMBER: {
    check: 'C-74.1',
    where: 'src/connections/index.mjs choose > is-connection-choice',
    translation: word('refusal.CONNECTION_CHOICE_NOT_A_MEMBER'),
  },
  CONNECTION_CHOICE_NO_CONNECTION: {
    check: 'C-74.2',
    where: 'src/connections/index.mjs choose > is-connection-choice',
    translation: word('refusal.CONNECTION_CHOICE_NO_CONNECTION'),
  },
  CONNECTION_CHOICE_NOT_A_MENTION: {
    check: 'C-74.3',
    where: 'src/connections/index.mjs choose > is-connection-choice',
    translation: word('refusal.CONNECTION_CHOICE_NOT_A_MENTION'),
  },
  /* D-454: the reference named was read at MORE THAN ONE place in this document, so naming the
     string is not yet a choice between its mentions. Refused rather than defaulted: a default
     (the first read, say) would be REC-122's own liar — the machine's selection wearing a
     member's name. The refusal lists the occurrences so the member can name one. */
  CONNECTION_CHOICE_OCCURRENCE_UNNAMED: {
    check: 'C-74.4',
    where: 'src/connections/index.mjs choose > is-connection-choice',
    translation: word('refusal.CONNECTION_CHOICE_OCCURRENCE_UNNAMED'),
  },
};

/* R72 (K5157; walk-T51-final 06 §12) — A DOCUMENT OR RECORD THE VIEWER CANNOT SEE, OR THE RECORD DOES NOT HOLD. The
 * reads and acts of this module that name a document (`backlinks`, the link projection, `assert`, `asserted`) once
 * answered hypotheses' `NO_SUCH_BUNDLE`, whose canned sentence speaks of an inquiry and was put on a read of a document
 * by the door's decoration by code. Its own code and row, as tasks' `TASK_NOT_YOURS` apart from intent's `NOT_YOURS`:
 * a document the viewer cannot see answers exactly as one that is absent (R20). */
export const NO_SUCH_DOCUMENT_CHECKS = {
  NO_SUCH_DOCUMENT: {
    check: 'C-155.1',
    where: 'src/connections/index.mjs noSuchDocument > is-no-such-document',
    translation: localize('connections.checks.no_such_document', 'There is no document or record here by that id that you can see.'),
  },
};

/* =========================================================================
 * FW-17 · THE DETERMINING REFERENCE PAIR, AND WHAT A PORTION MAY EARN FROM IT
 * (D-161; Bob's rulings of 2026-09-14, CONTENT-EXTENT-DESIGN-SPACE.md 5.1
 * and 5.4; framework Part I 8.1 for the grade itself)
 * =========================================================================
 *
 * Bob ruled that a citation pointing at a portion refers ONLY to that portion —
 * "just as an HTML highlight link refers to specific content in that document" —
 * so a content-grain leg earns, on every axis, only from what is IN its portion.
 * On the CONNECTION axis that makes one question decidable that was not: does a
 * connection between two documents belong to this PART of one of them?
 *
 * It belongs iff the reference that DETERMINED the connection was read inside
 * the part. That is what the pair on a `connections` row is for, and it is why
 * the two refusals below exist rather than a silent "no".
 *
 * WHY REFUSALS AND NOT AN EMPTY ANSWER, which is the judgement this family turns
 * on. An empty answer and a refusal say different things to a member, and the
 * difference is the whole product: "this connection does not reach your
 * citation" is a FINDING about their case that they can act on by narrowing or
 * widening the citation, while a silently dropped connection is a case that got
 * weaker for a reason nobody stated. Undetermined is first-class and must be
 * STATED — so it is stated, with a code and a sentence. */
export const CONNECTION_PAIR_CHECKS = {
  /* THE FORGED PAIR. A pair whose recorded position is NOT inside the extent
     being graded may not grade it — which sounds obvious and is exactly the
     shortcut this record would otherwise take, because the pair is right there
     on the row and its grade is already computed. Taking it would let a leg
     citing page 3 earn a connection established on page 300 of the same
     document, which is Bob's 5.1 ruling inverted. */
  CONNECTION_PAIR_OUTSIDE_EXTENT: {
    check: 'C-49.1',
    where: 'src/connections/pair.mjs checkConnectionPairCovers > is-connection-pair-covering',
    translation: word('refusal.CONNECTION_PAIR_OUTSIDE_EXTENT'),
  },
  /* THE UNPLACEABLE PAIR. The connection has its two references and neither
     reading recorded WHERE it read one, so whether the reference is inside the
     cited part is not a hard question — it is an unanswerable one. This is the
     state IC-86 exists to shrink and it will be the common state until every
     producer itemises its text; it is a STATEMENT, and the closing is per pair
     and never assumed for the connection as a whole. */
  CONNECTION_PAIR_UNPLACED: {
    check: 'C-49.2',
    where: 'src/connections/pair.mjs checkConnectionPairCovers > is-connection-pair-covering',
    translation: word('refusal.CONNECTION_PAIR_UNPLACED'),
  },
  /* THE ABSENT ROW. Asked to grade a portion the record does not hold. Refused
     rather than answered UNDETERMINED, because those are opposite findings: an
     undetermined grade says the portion exists and its connections cannot be
     placed, and answering that for an id nothing minted would confirm a passage
     that was never addressed. */
  CONNECTION_PAIR_NO_CONTENT: {
    check: 'C-49.3',
    /* A REGION and not the whole function, which is DEC-49's own rule (a row's
       `where` names the SMALLEST SPAN) and is also what the harness demanded:
       the function's other early return, `NO_CONTENT`, is a caller who named no
       key rather than a member who was refused, and a whole-function `where`
       made this row appear to govern it — so the guard asked for either a
       translation for "you passed no parameter" or a narrower span. The span is
       the honest answer. */
    where: 'src/connections/index.mjs portionGrade > pair-content-row-present',
    translation: word('refusal.CONNECTION_PAIR_NO_CONTENT'),
  },
  /* REC-120 / D-161 act (1) / M-51 — THE UNCHOSEN MENTION. The pair is the
     STRONGEST-GRADED mention of the subject in each document (FW-17's collapse),
     never a mention anybody chose as ON POINT (Bob's 5.4 second pass). So when
     the document holds MORE THAN ONE mention of the subject, the pair's place is
     a machine selection and two answers built on it would claim more than the
     record holds: a definite "outside" for a part where ANOTHER mention of the
     subject was read (FW-21 drove it: page 9 of a document mentioning the
     ordinance on 2 and 9 answered exactly as page 7, which never mentions it),
     and a "reaches" for a part the pair won only on a TIE-BREAK against an
     equal-grade mention read elsewhere (the tie-break is sort order, which says
     nothing about relevance — flip it and the answer flips). Both are
     UNDETERMINED, stated, with the mentions named. A mention the reading could
     not place counts as possibly-inside and possibly-outside, for the same
     reason C-49.2 exists. A WEAKER mention outside does not unsettle a reach:
     grade decided that pair, and grade is a stated basis. */
  CONNECTION_PAIR_MENTION_UNCHOSEN: {
    check: 'C-49.4',
    where: 'src/connections/pair.mjs checkConnectionMentionUnchosen > is-mention-unchosen',
    translation: word('refusal.CONNECTION_PAIR_MENTION_UNCHOSEN'),
  },
};


/* =====================================================================
 * D-162 / IC-241 — THE THEME (`BIO_Content_Framework_v0_10.md` §8.4, Bob's
 * ruling of 2026-09-21 and its four fences): a connection through an IDEA.
 * C-81, minted with the old process's `node tools/mintid.mjs C` (that tool was retired in T19).
 *
 * ITS OWN FAMILY because its subject is its own: the ways a member's declared
 * LENS could come to claim more than it is. Bob: *"these fuzzy ideas could
 * become a narrative without basis"*. The fences, and where each is held:
 *
 *   1. declared by a MEMBER, attributed on every reading   is-theme-declare
 *   2. it carries its TEST, or it is not declared           is-theme-declare
 *   3. membership is a member's act; a machine's proposal   is-theme-place,
 *      is a HUNCH (grade C) and never membership            is-theme-propose
 *   4. NEVER THE BASIS OF A CLAIM: no basis, version or     is-theme-not-evidence
 *      action-basis leg rests on a theme or on membership
 *      in one, refused BY NAME as a lead is (C-54.1)
 *   5. a placement is taken back, or a proposal turned      is-theme-withdraw,
 *      down, by a member, with a reason (C-81.11-C-81.14,   is-theme-withdraw-standing
 *      connections R43, T6)
 *
 * THE LIAR THIS FAMILY REFUSES is a theme as an ELEVENTH ENTITY KIND — a named,
 * citable thing — so that two documents "about deferred maintenance" would read
 * as connected through a subject the record holds rather than through one
 * member's declared lens. The first fence is STRUCTURAL: a theme lives in
 * `themes` under a `THEME-` id that no leg grammar accepts, and `ENTITY_KINDS`
 * does not contain it. The second is C-81.1, which names the theme instead of
 * answering "not a canonical bundle id" — a member told their theme is a
 * malformed id would go looking for a way to make it citable.
 * ===================================================================== */
/* R66 (T33-29; S0-7, B0.4): the id core is `record-grammar`'s `idPattern("THEME")` (`ID_TABLE`), so a counter of five
   or more digits is accepted wherever one of four is; the slug after the core, and the membership address below, are
   this module's own rules. No copy of the counter's width is held here. */
const THEME_PATTERN = idPattern("THEME");
if (THEME_PATTERN === null) throw new Error('record-grammar: ID_TABLE holds no row for THEME');
const THEME_CORE = THEME_PATTERN.source.slice(1, -1);
export const THEME_ID_RE = new RegExp(`^${THEME_CORE}-[a-z0-9]+$`);
/* A leg can name a theme BARE, or name a MEMBERSHIP in one by the theme's id with
   an address after it (`THEME-…#INFO-…`, `THEME-…/…`, `THEME-…:…`) — resting on
   membership is still resting on the theme, so both are the same refusal. */
export const THEME_REF_RE = new RegExp(`^${THEME_CORE}-[a-z0-9]+(?:[#/:?].*)?$`);
/* The leg keys that can only mean "this leg counts BECAUSE of a theme". No leg
   grammar reads either; a leg carrying one is claiming membership as a reason. */
export const THEME_LEG_KEYS = ["theme", "themes"];


export const THEME_CHECKS = {
  THEME_NOT_EVIDENCE: {
    check: 'C-81.1',
    where: 'src/connections/checks.mjs themeLegFindings > is-theme-not-evidence',
    translation: word('refusal.THEME_NOT_EVIDENCE'),
  },
  THEME_NOT_A_MEMBER: {
    check: 'C-81.2',
    where: 'src/connections/themes.mjs declare > is-theme-declare',
    translation: word('refusal.THEME_NOT_A_MEMBER'),
  },
  THEME_NO_TEST: {
    check: 'C-81.3',
    where: 'src/connections/themes.mjs declare > is-theme-declare',
    translation: word('refusal.THEME_NO_TEST'),
  },
  THEME_NO_NAME: {
    check: 'C-81.4',
    where: 'src/connections/themes.mjs declare > is-theme-declare',
    translation: word('refusal.THEME_NO_NAME'),
  },
  THEME_TOO_LONG: {
    check: 'C-81.5',
    where: 'src/connections/themes.mjs declare > is-theme-declare',
    translation: word('refusal.THEME_TOO_LONG'),
  },
  THEME_NOT_FOUND: {
    check: 'C-81.6',
    where: 'src/connections/themes.mjs #themeFor > is-theme-source',
    translation: word('refusal.THEME_NOT_FOUND'),
  },
  THEME_PLACEMENT_NOT_A_MEMBER: {
    check: 'C-81.7',
    where: 'src/connections/themes.mjs place > is-theme-place',
    translation: localize('connections.checks.placing_a_document_in_a', 'Placing a document in a theme is a member\'s judgement that it passes the theme\'s test, recorded in their name. An automated credential may only PROPOSE a placement, which stays a hunch until a member confirms it. Sign in to place it, or propose it instead.'),
  },
  THEME_TARGET_NOT_FOUND: {
    check: 'C-81.8',
    where: 'src/connections/themes.mjs #targetFor > is-theme-target',
    translation: word('refusal.THEME_TARGET_NOT_FOUND'),
  },
  THEME_REASON_TOO_LONG: {
    check: 'C-81.9',
    where: 'src/connections/themes.mjs #targetFor > is-theme-target',
    translation: word('refusal.THEME_REASON_TOO_LONG'),
  },
  THEME_NO_PROPOSER: {
    check: 'C-81.10',
    where: 'src/connections/themes.mjs propose > is-theme-propose',
    translation: word('refusal.THEME_NO_PROPOSER'),
  },  /* connections R43, R62 (K152; T6, legacy-checks): TAKING A PLACEMENT BACK, OR TURNING A PROPOSAL DOWN
     (`op=themewithdraw`). CONNECTIONS #1 (T5) minted these four in `src/connections/themes.mjs`, in this family's
     shape; they are here word for word, and `THEME_WITHDRAW_CHECKS` there is a view of these four rows. The order
     at the act: the actor (C-81.11), then C-81.6, C-81.8 and C-81.9, then no reason, nothing standing, not the
     placer. */
  THEME_WITHDRAW_NOT_A_MEMBER: {
    check: 'C-81.11',
    where: 'src/connections/themes.mjs withdraw > is-theme-withdraw',
    translation: localize('connections.checks.taking_a_document_or_a', 'Taking a document or a passage out of a theme, or turning down a proposal, is a member\'s own judgement, done in their name. A machine may propose a placement; it cannot take one back.'),
  },
  THEME_WITHDRAW_NO_REASON: {
    check: 'C-81.12',
    where: 'src/connections/themes.mjs withdraw > is-theme-withdraw-standing',
    translation: word('refusal.THEME_WITHDRAW_NO_REASON'),
  },
  THEME_WITHDRAW_NOTHING_STANDING: {
    check: 'C-81.13',
    where: 'src/connections/themes.mjs withdraw > is-theme-withdraw-standing',
    translation: word('refusal.THEME_WITHDRAW_NOTHING_STANDING'),
  },
  THEME_WITHDRAW_NOT_THE_PLACER: {
    check: 'C-81.14',
    where: 'src/connections/themes.mjs withdraw > is-theme-withdraw-standing',
    translation: localize('connections.checks.a_membership_is_taken_back', 'A membership is taken back by the member who placed it, or by an administrator. Any member may turn down a proposal, but another member\'s placement stands on their judgement until they withdraw it.'),
  },
};

/** C-81.1 — ONE LEG, ASKED WHETHER IT RESTS ON A THEME OR ON MEMBERSHIP IN ONE.
 *  C-54.1's shape exactly, consulted at the same three doors (`checkInquiryBasis`'
 *  basis[], the version legs, the action basis), so fence 4 has one spelling. It
 *  asks the two fields a leg names a referent through — the target and the REC-82
 *  content id — and the leg keys that could only mean "counts because it is in a
 *  theme". A leg citing a DOCUMENT that happens to be in a theme is NOT refused:
 *  what a finding rests on stays content (§8.4 fence 4), and the document is
 *  content. Returns true when it pushed a finding, so the caller skips its own
 *  target complaint about the same leg rather than answering with the wrong name.
 *  @param {unknown} label the caller's plain words
 *  @param {unknown} leg the leg object, read for `target`, `content_id`, `theme`, `themes`
 *  @param {Finding[]} findings the caller's findings list, pushed to in place
 *  @returns {boolean} true when it pushed a finding */
export function themeLegFindings(label, leg, findings) {
  /** @type {Record<string, unknown>} */
  const l = leg && typeof leg === 'object' ? /** @type {Record<string, unknown>} */ (leg) : {};
  /* The family helper, by name: DEC-49's form, `refusal("CODE"` at the site. */
  /**
   * @param {keyof typeof THEME_CHECKS} code
   * @param {string} message
   * @param {string[]} [repairs]
   * @returns {Finding}
   */
  const refusal = (code, message, repairs) => f(THEME_CHECKS[code].check, 'error', message, repairs, code);
  const REPAIRS = [localize('connections.checks.repair_cite_document', 'cite the document or the passage itself — the theme is how you found it, not what it shows'),
                   localize('connections.checks.repair_leave_theme_out', 'or leave the theme out of the leg: membership in a theme is never a reason a leg counts')];
  /* DEC-49 REGION is-theme-not-evidence */
  for (const field of ['target', 'content_id']) {
    const v = typeof l[field] === 'string' ? l[field].trim() : '';
    if (v && THEME_REF_RE.test(v)) {
      /* R73: the label is the caller's plain words; the message names no field, no stored value and no document file. */
      findings.push(refusal("THEME_NOT_EVIDENCE",
        localize('connections.checks.leg_names_theme', "{label} names {subject}, and a theme is never the basis of a claim: it is one member's declared lens for gathering material, not evidence, so no leg can rest on it or on membership in it", { label: String(label), subject: THEME_ID_RE.test(v) ? 'a THEME' : 'membership in a THEME' }), REPAIRS));
      return true;
    }
  }
  for (const key of THEME_LEG_KEYS) {
    const v = l[key];
    const named = typeof v === 'string' ? v.trim() !== '' : Array.isArray(v) ? v.length > 0 : v != null && v !== false;
    if (named) {
      findings.push(refusal("THEME_NOT_EVIDENCE",
        localize('connections.checks.leg_claims_through_theme', "{label} claims its support through a THEME, and membership in a theme is never a reason a leg counts: it rests on the document or passage it cites, or on nothing", { label: String(label) }),
        REPAIRS));
      return true;
    }
  }
  /* END DEC-49 REGION is-theme-not-evidence */
  return false;
}
