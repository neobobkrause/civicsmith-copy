/* The people a case names, and its signers' ties (requirements: `build/requirements/case-disclosures.md`, R24–R28;
 * Design Requirement 6 as amended, K1483; K1490, K1493, K1494). Pure: nothing here touches a table. The owner's list of
 * bases is read here; the case document's `people:` and `member_ties:` blocks are spelled and read back through
 * `case-grammar` R21, the one spelling (P15; K1816). The services that read the record (`peopleNamed`, `peopleJudged`, `tieAttestationJudged`) are this
 * module's `CaseDisclosures`.
 */

import { PEOPLE_KINDS } from "../lines/index.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** @import { BadCompleteness } from "./accepted.mjs" */

/* ---- the kinds this file reads and answers ---- */

/** R25: a basis a named person is named on (`PERSON_BASES`).
 *  @typedef {"act_or_position" | "tie" | "interest" | "consent" | "prior_publication" | "private_party"} PersonBasis */
/** R24: a place of a case document a caller's part may be (`PERSON_PLACES`).
 *  @typedef {"statement" | "claim" | "lens" | "docket" | "timeline" | "money"} PersonPlace */
/** R25: a basis' `ref` in its one shape: `{line, event}` for `act_or_position`, an id or a SHA-256 for the others, null
 *  for `private_party`. @typedef {{line: string, event: string} | string | null} BasisRef */
/** R25: one person the owner's list gives a basis, by its first entry.
 *  @typedef {{person: string, ord: number, basis: PersonBasis, ref: BasisRef, words: string | null}} BasisListed */
/** R25: `basesListed`' answer. @typedef {{ok: true, byPerson: Map<string, BasisListed>} | BadCompleteness} BasesListed */
/** R28: a place a person is named, as `placesStated` reads it. @typedef {{place?: string | null, where?: string | null}} PlaceStated */
/** An entry a caller hands in, read member by member (ARCH: unknown values a module reads from its own channel, case 4).
 *  @typedef {{readonly [member: string]: unknown}} Entry */

/** R25: the closed list of bases a named person is named on (K1483).
 *  @type {readonly PersonBasis[]} */
export const PERSON_BASES = Object.freeze(["act_or_position", "tie", "interest", "consent", "prior_publication",
                                           "private_party"]);
/** R24: the places of a case document a caller's part may be (each finding's subject is read from `prepared`).
 *  @type {readonly PersonPlace[]} */
export const PERSON_PLACES = Object.freeze(["statement", "claim", "lens", "docket", "timeline", "money"]);
/** R25: the `lines` kinds a `tie` basis may cite: `lines`' people family, its one spelling (`lines` R15). */
export const TIE_LINE_KINDS = PEOPLE_KINDS;
/** R27: the attribution levels at which a tie row carries no handle, key or signature (R10's levels).
 *  @type {readonly string[]} */
export const TIE_ANONYMOUS_LEVELS = Object.freeze(["group", "project"]);

const WORDS_MAX = 2000;
const SHA_RE = /^[0-9a-f]{64}$/;
/** @param {unknown} v @returns {v is string} */
const filled = (v) => typeof v === "string" && v.trim() !== "";
/** @param {unknown} v @returns {v is Entry} */
const isObj = (v) => v !== null && typeof v === "object" && !isList(v);
/** A list as it is handed in, its entries read one by one. @typedef {readonly unknown[]} GivenList */
/** @param {unknown} v @returns {v is GivenList} */
const isList = (v) => Array.isArray(v);
/** One of `PERSON_BASES`. @param {unknown} v @returns {v is PersonBasis} */
const isBasis = (v) => PERSON_BASES.some((b) => b === v);

/** R25's input: `peopleBases`, `[{person, basis, ref, words?}]`, as a map by person (a person listed twice is listed once,
 *  its first entry kept, the module's convention). Absent or null is none. Any malformed shape is `BAD_COMPLETENESS`
 *  (`case-authoring` R3's code) naming the field: a list that is not one; an entry that is not an object naming a
 *  `person`; a `basis` outside `PERSON_BASES`; a `ref` not of its basis' shape (`act_or_position` `{line, event}`;
 *  `tie` a line id; `interest` a line or money-fact id; `consent` and `prior_publication` a capture's SHA-256;
 *  `private_party` none); words that are not a string, are over 2,000 characters, or hold a double quote, a backslash
 *  or a line break.
 *  @param {unknown} list the owner's list, as the caller hands it
 *  @returns {BasesListed} */
export function basesListed(list) {
  /** @type {Map<string, BasisListed>} */
  const byPerson = new Map(/** @type {[string, BasisListed][]} none yet */ ([]));
  /** @param {string} field @param {string} detail @returns {BadCompleteness} */
  const bad = (field, detail) => ({ ok: false, reason: "BAD_COMPLETENESS", field, detail });
  if (list == null) return { ok: true, byPerson };
  if (!isList(list))
    return bad("peopleBases", "peopleBases is a list of {person, basis, ref, words?}, one per person the case names");
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    const at = `peopleBases[${i}]`;
    if (!isObj(d) || !filled(d.person)) return bad(at, `${at} is not {person, basis, ref, words?} naming a person`);
    if (!isBasis(d.basis))
      return bad(`${at}.basis`, `${at}.basis is one of ${PERSON_BASES.join(", ")}`);
    const ref = refShape(d.basis, d.ref);
    if (ref === undefined)
      return bad(`${at}.ref`, `${at}.ref ${REF_WORDS[d.basis]}`);
    if (d.words != null && typeof d.words !== "string") return bad(`${at}.words`, `${at}.words is the owner's words, a string`);
    const words = typeof d.words === "string" ? d.words.trim() || null : null;
    if (words !== null && (words.length > WORDS_MAX || /["\\\r\n]/.test(words)))
      return bad(`${at}.words`, `${at}.words is at most ${WORDS_MAX} characters and cannot contain a quote, a backslash, or a `
        + `newline: the restricted frontmatter grammar has no escapes`);
    const person = d.person.trim();
    if (!byPerson.has(person)) byPerson.set(person, { person, ord: i, basis: d.basis, ref, words });
  }
  return { ok: true, byPerson };
}

const REF_WORDS = Object.freeze({
  act_or_position: "is {line, event}: the holds line valid at the act's date and the event of the act",
  tie: "is the id of a held line of a people kind (LIN-…)",
  interest: "is the id of a held interest: a line (LIN-…) or a money fact (MNY-…)",
  consent: "is the SHA-256 of the capture recording the person's consent, or of the member's cited testimony",
  prior_publication: "is the SHA-256 of a capture of the earlier publication naming them",
  private_party: "is absent: the words say why the person is named",
});

/* A basis' `ref` in its one shape, or undefined when it has another. */
/** @param {PersonBasis} basis @param {unknown} ref @returns {BasisRef | undefined} */
function refShape(basis, ref) {
  switch (basis) {
    case "act_or_position":
      return isObj(ref) && filled(ref.line) && filled(ref.event) ? { line: ref.line.trim(), event: ref.event.trim() } : undefined;
    case "tie":
      return filled(ref) && /^LIN-/.test(ref.trim()) ? ref.trim() : undefined;
    case "interest":
      return filled(ref) && /^(LIN|MNY)-/.test(ref.trim()) ? ref.trim() : undefined;
    case "consent": case "prior_publication":
      return filled(ref) && SHA_RE.test(ref.trim().toLowerCase()) ? ref.trim().toLowerCase() : undefined;
    case "private_party":
      return ref == null ? null : undefined;
    default:
      return undefined;
  }
}

/** R25, R28: a basis' citation, as the people block states it: the kind's own reference, never a judgment of the person.
 *  `ref` is in its basis' one shape, as `basesListed` answers it.
 *  @param {string} basis @param {BasisRef} ref
 *  @returns {string | null} */
export function basisCitation(basis, ref) {
  switch (basis) {
    case "act_or_position": {
      const pair = /** @type {{line: string, event: string}} an act_or_position ref is {line, event} (refShape) */ (ref);
      return word("case-disclosures.line_held_event", { line: String(pair.line), event: String(pair.event) });
    }
    case "tie": return localize("case-disclosures.people.line_cited", "line {ref}", { ref: String(ref) });
    case "interest": return /^MNY-/.test(/** @type {string} an interest ref is an id (refShape) */ (ref)) ? localize("case-disclosures.people.money_fact_cited", "money fact {ref}", { ref: String(ref) })
      : localize("case-disclosures.people.line_cited", "line {ref}", { ref: String(ref) });
    case "consent": case "prior_publication": return localize("case-disclosures.people.capture_cited", "capture {ref}", { ref: String(ref) });
    default: return null;
  }
}

/** R28: the places a person is named, as one value of the people block: each `<place> <where>`, in the order R24
 *  answered them, joined by "; ".
 *  @param {readonly PlaceStated[] | null | undefined} places
 *  @returns {string} */
export function placesStated(places) {
  return (isList(places) ? places : []).map((p) => [p.place, p.where].filter((x) => x != null && x !== "").join(" "))
    .filter(Boolean).join("; ");
}

/* ===========================================================================
 * THE BLOCKS (R28; K1816). `people:` one row per person R25 passed `{person, places, basis, citation, words}`;
 * `member_ties:` R27's rows `{row, signer, at, entity, kind, level, shown}`, `row` `attestation` or `tie`. Their spelling
 * and readers are `case-grammar` R21's, the one spelling (P15): this module answers its four names through it and keeps
 * no copy, so its importers keep working through these names.
 * =========================================================================== */

export { peopleLines, memberTieLines, peopleOf, memberTiesOf } from "../case-grammar/index.mjs";
