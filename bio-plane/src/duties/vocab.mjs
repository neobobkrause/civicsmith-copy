/* duties' closed vocabularies (requirements: `build/requirements/duties.md`, Provides "Terms"). Frozen, so a caller
 * (`affordances`) publishes them with the members' words and never edits them. No place is named here (R23): the
 * response-status vocabulary and every rule are the active jurisdiction profiles' data. */

/** Terms: a duty is a duty, a prohibition or a power. Members see "obligation" and "power" (DEC-107). */
export const MODALITIES = Object.freeze(["duty", "prohibition", "power"]);
/** Terms: the closed union of a duty's source kinds. */
export const SOURCE_KINDS = Object.freeze(["standard", "court", "practice", "dependency"]);
/** Terms: the closed union of a duty's trigger kinds. */
export const TRIGGER_KINDS = Object.freeze(["event", "recurrence", "source", "date"]);
/** Terms: the due date's basis kinds (K1431); only `rule` is a deadline the law sets. */
export const BASIS_KINDS = Object.freeze(["rule", "commitment", "dependency", "window"]);
/** R23 (T45; Actions D15; v0.2 rule 6): the fifth basis kind K1431 gains, the other side's stated deadline, in
 *  `action-clocks`' spelling (its R7). A deadline on the group, never a duty's basis here: refused. */
export const STATED_BASIS = "stated";
/** Terms: an occurrence's states (K1466). */
export const OCCURRENCE_STATES = Object.freeze(["met", "met_late", "overdue", "pending", "discharged", "undetermined"]);
/** R33 (T48; N1044, K3150): the codes of an undetermined occurrence's member-facing reason, one per path of R10 that
 *  leaves it undetermined; each read in words by key, `duty.reason.<code>` (`DUTIES_REASON_WORDS`). */
export const OCCURRENCE_REASONS = Object.freeze(["trigger_undated", "deadline_not_held", "due_not_computed", "due_between_days",
                                                 "match_undated", "order_unsettled"]);
/** The entity kinds an obligation's obligor may be without a further line (Terms: an office or a body). */
export const PUBLIC_KINDS = Object.freeze(["office", "body"]);
/** `entities`' organisation kinds (its Terms, K1453), which carry a sector. */
export const ORGANISATION_KINDS = Object.freeze(["institution", "body", "movement"]);
/** The line kinds that tie an acting organisation to a public body (K1440, K1505 (12)). */
export const ACTING_LINES = Object.freeze(["acts_for", "contracts_with"]);
/** R11: the level an occurrence's match is searched at, in `observation-log`'s level vocabulary. */
export const LEVEL_SEARCHED = "meaning";
/** The words an answer about an occurrence never uses (R11, R15, R17; D275). */
export const NEVER_SAID = Object.freeze(["violation", "violated", "breach", "unauthorised", "unauthorized", "within powers", "outside powers", "ultra vires"]);
/** The members' words of the connection kinds this module owns (R18; K1486). */
export const CONNECTION_KINDS = Object.freeze([
  Object.freeze({ kind: "owes", word: "owes", class: "evidentiary" }),
  Object.freeze({ kind: "owed_to", wordKey: "duties.word.owed", class: "evidentiary" }),
  Object.freeze({ kind: "holds_power", wordKey: "duties.word.holds_power", class: "evidentiary" }),
  Object.freeze({ kind: "met_by", word: "met by", class: "derived" }),
  Object.freeze({ kind: "used_in", word: "used in", class: "derived" }),
]);

/** R24 (N583; T35: N675, K1799): the form of R9's occurrence key, `OCC-` and 32 lowercase hexadecimal digits, anchored
 *  at both ends. Stated here, in a file that imports nothing of the record, so a later module that checks a key's form
 *  (`inquiry-grammar` R15) imports it from this file and loads no record code; `index.mjs` re-exports this same value.
 *  Frozen; a caller tests a key with it.
 *  @type {RegExp} */
export const OCCURRENCE_KEY_RE = Object.freeze(/^OCC-[0-9a-f]{32}$/);
/** R27: the `events` kinds that use a power (`events` R43, R44). */
export const USE_KINDS = Object.freeze(["discretion", "waiver", "assessment"]);
/** R28: the label an overdue review of a policy is answered with: the body's own commitment, never a deadline the law
 *  sets (K1431, D241). */
export const NOTICED = "Noticed";
