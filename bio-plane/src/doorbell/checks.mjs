/* doorbell's refusal rows (R21; requirements: `build/requirements/doorbell.md`). DEC-49: every refusal this module
 * answers carries its code, its row and the member's translation, so a surface shows the same sentence wherever the act
 * is reached.
 *
 * C-85.1–C-85.5 (`KNOCK_CHECKS`, R4–R9) and C-118.2, C-118.3, C-118.4 and C-118.7 (`DOORBELL_CHECKS`; R3, R13, R14)
 * moved here with their raisers, numbers and translations kept as `capture` held them (K93 (3); the map's doubt 3). They
 * are defined in this file alone (T43; N851; K2609): no other module's table is read for them. C-118's other rows, and
 * its next free number, stay `capture`'s. Each row's `where` names the code in this module that raises it: the
 * functions and DEC-49 regions `build/extraction/capture-split.md` §2 names, `#noSuchKnock`, `pullKnock`,
 * `inboxResolve` and `#knockRateRefusal` in `index.mjs`, the three pre-store helpers and `knockerSecretWeak` in
 * `door.mjs`. A change to a row moves `CATALOG_VERSION` (rule 17). */

import { word, localize } from '../setup-words/index.mjs';

/**
 * One of this module's catalogue rows: its number, the code in this module that raises it, and the member's translation.
 * @typedef {Readonly<{check: string, where: string, translation: string}>} CheckRow
 */
/**
 * C-118.2, C-118.3, C-118.4 and C-118.7 (R21), frozen.
 * @typedef {Readonly<{NO_SUCH_KNOCK: CheckRow, KNOCKER_SECRET_WEAK: CheckRow, KNOCK_DISCARDED: CheckRow,
 *   RESOLVE_NO_REASON: CheckRow}>} DoorbellChecks
 */
/**
 * C-85.1–C-85.5 (R4–R9), not frozen: a row may be missing (R9), and is read at the moment of the refusal.
 * @typedef {Object} KnockChecks
 * @property {CheckRow} [RATE_IP]
 * @property {CheckRow} [RATE_GLOBAL]
 * @property {CheckRow} [KNOCK_ENVELOPE_TOO_LARGE]
 * @property {CheckRow} [KNOCK_PAYLOAD_TOO_LARGE]
 * @property {CheckRow} [KNOCK_EMPTY]
 */

/** @type {(fn: string, region: string) => string} */
const inIndex = (fn, region) => `src/doorbell/index.mjs ${fn} > ${region}`;
/** @type {(fn: string, region: string) => string} */
const atDoor = (fn, region) => `src/doorbell/door.mjs ${fn} > ${region}`;

/* C-118.2 `NO_SUCH_KNOCK` (R3, R13; K383, K275: its own condition, not capture R63's `EVIDENCE_NOT_HELD`), C-118.3
   `KNOCKER_SECRET_WEAK` (R14; N364), C-118.4 `KNOCK_DISCARDED` (R13; N364) and C-118.7 `RESOLVE_NO_REASON` (R3; DEC-88).
   C-118.3's last sentence is DEC-108's (R9; K1019). */
/** @type {DoorbellChecks} */
export const DOORBELL_CHECKS = Object.freeze({
  NO_SUCH_KNOCK: Object.freeze({
    check: 'C-118.2', where: inIndex("#noSuchKnock", "is-knock-held"),
    translation: word('refusal.NO_SUCH_KNOCK'),
  }),
  KNOCKER_SECRET_WEAK: Object.freeze({
    check: 'C-118.3', where: atDoor("knockerSecretWeak", "is-knocker-secret-strong"),
    translation: word('refusal.KNOCKER_SECRET_WEAK'),
  }),
  KNOCK_DISCARDED: Object.freeze({
    check: 'C-118.4', where: inIndex("pullKnock", "is-knock-pullable"),
    translation: word('refusal.KNOCK_DISCARDED'),
  }),
  RESOLVE_NO_REASON: Object.freeze({
    check: 'C-118.7', where: inIndex("inboxResolve", "is-resolve-reasoned"),
    translation: localize('doorbell.checks.changing_a_knocks_status_records', 'Changing a knock\'s status records why, in your own words, and no reason was given, or it is longer than 2,000 characters. Write one. Nothing was written.'),
  }),
});

/* C-85 — THE DOORBELL'S REFUSALS (D-508, D-513; R4–R9), moved from the check catalogue to `capture` in T18 (K585 (3),
   K649) and from `capture` to this module in T42–T43 (K2609; N851), with their reasoning:

   `op=knock` is the one door open to the public, the one refusal surface whose reader is guaranteed NOT to be a
   member, so every refusal it makes carries a code, its row and a canned translation (DEC-49), never a bare store
   reason. `stated` IS NOT A TRANSLATION and the two are kept apart: `stated` publishes the instance's own bound,
   composed in `door.mjs` from the limits it runs (R2, R4, R5), and must move when they move; the translation is the
   knocker's answer (what happened, what it means for what they sent, what to do) and names no figure at all (R9),
   because a figure here would be a second authority for the bound and the two could disagree.

   One family for the door rather than the limiter: no other family's subject is the public door (C-28 is a member's
   capture request, C-69 the router's "no op by that name", C-61 a shape rule at any door). THREE size-and-content
   rows, not one widened sentence: a request body this door will not READ (the envelope, before anything is decoded)
   and decoded material THIS INSTANCE cannot HOLD (a far smaller cap without evidence storage, with another remedy)
   are two conditions, and empty content a third. Their keys are the door's own (`KNOCK_ENVELOPE_TOO_LARGE`,
   `KNOCK_PAYLOAD_TOO_LARGE`, `KNOCK_EMPTY`), because the older tokens are minted elsewhere in the plane and a row under
   either would have claimed those sites for this door's sentence.

   Each `where` names the smallest span in which the refusal is enforced: the three helpers in `door.mjs`, which answer
   before the store is called, and the one region `is-knock-rate` in `#knockRateRefusal`, whose two adjacent lines are
   both rate refusals. The code is a string literal at its site (DEC-49's rule). The codes are READ as well as minted,
   deliberately: `knockOp` compares the store's `reason` against the two rate codes to attach the bound (a surface
   keying on a code the plane sent, not a second mint).

   NOT FROZEN, unlike `DOORBELL_CHECKS`: R9 holds that a code whose row is missing or has no translation fails as an
   internal error rather than reach a knocker bare, and its test removes a row to prove it. The helpers read the row
   at the moment of the refusal, never a copy. */
/** @type {KnockChecks} */
export const KNOCK_CHECKS = {
  RATE_IP: {
    check: 'C-85.1',
    where: inIndex("#knockRateRefusal", "is-knock-rate"),
    translation: localize('doorbell.checks.your_material_was_not_received', 'Your material was not received. This team\'s inbox is not taking any more material from where you are sending it just now. It is a limit on how fast one sender may knock, not a judgement about you or about what you sent, and it lifts on its own shortly — the bound is published beside this message. Nothing was stored and nothing was read, so send the same material again a little later and it will arrive. The team can see how often its doorbell turns people away.'),
  },
  RATE_GLOBAL: {
    check: 'C-85.2',
    where: inIndex("#knockRateRefusal", "is-knock-rate"),
    translation: word('refusal.RATE_GLOBAL'),
  },
  /* D-513 — THE THREE REFUSALS THIS DOOR MAKES BEFORE THE STORE IS CALLED. Each `where` names a module-scope helper in
     `door.mjs` and the region inside it, because that is where each refusal is enforced; the two oversize rows are two
     conditions and deliberately not one row with a widened sentence. */
  KNOCK_ENVELOPE_TOO_LARGE: {
    check: 'C-85.3',
    where: atDoor("knockEnvelopeTooLarge", "is-knock-envelope-too-large"),
    translation: word('refusal.KNOCK_ENVELOPE_TOO_LARGE'),
  },
  KNOCK_PAYLOAD_TOO_LARGE: {
    check: 'C-85.4',
    where: atDoor("knockPayloadTooLarge", "is-knock-payload-too-large"),
    translation: localize('doorbell.checks.this_teams_inbox_read_your', 'This team\'s inbox read your material and cannot keep it, because it is larger than this inbox stores. That is a fact about how this team has set its Civicsmith up rather than a judgement about what you sent — a team that has configured evidence storage can keep far more — and the size this one can keep is published beside this message. Nothing was stored. Send something smaller, or ask the team\'s members how to get the whole of it to them. The team can see how often its doorbell turns people away.'),
  },
  KNOCK_EMPTY: {
    check: 'C-85.5',
    where: atDoor("knockEmpty", "is-knock-empty"),
    translation: word('refusal.KNOCK_EMPTY'),
  },
};
