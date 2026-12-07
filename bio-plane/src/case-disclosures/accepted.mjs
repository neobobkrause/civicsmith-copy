/* Another group's work a case rests on (requirements: `build/requirements/case-disclosures.md`, R12–R14; DEC-96 item 4,
 * DEC-112 (6); N522). Pure: what `case-import` answered is handed in, so the rules here read no store. Moved whole from
 * `case-authoring` with its seam (N529, K1333).
 *
 * THE STATEMENT (R13): for each leg a member's chain reaches on an imported finding reference, who accepted which edition,
 * when and why, the recreation result and the gaps stated; `checked` stays inside the group. THE FLAGS (R14): disclosed,
 * never blocked, R1's pattern (DEC-96 item 4: "as it must disclose an open contradiction"); the flagging member is not
 * named (K1273 reading 1). */

import { word, localize } from "../setup-words/index.mjs";

/** @import { JsonValue } from "../record-core/index.mjs" */
/** @import { ImportedFindingRef } from "../inquiry-grammar/grammar.mjs" */

/* ---- the kinds this file reads and answers ---- */

/** A malformed list's refusal (`case-authoring` R3's code), naming the field.
 *  @typedef {{ok: false, reason: "BAD_COMPLETENESS", field: string, detail: string}} BadCompleteness */
/** R14: one open flag the owner disclosed, by its first entry. @typedef {{flag: string, ord: number, words: string | null}} FlagListed */
/** R14: `flagsListed`' answer. @typedef {{ok: true, byFlag: Map<string, FlagListed>} | BadCompleteness} FlagsListed */
/** R13: what this module reads of `case-import`'s acceptance in force (its R9), each member as that module answers it (it
 *  states no kind of its own yet). @typedef {{ok?: JsonValue, by?: JsonValue, at?: JsonValue, reason?: JsonValue, gaps?: JsonValue}} AcceptanceRead */
/** R13: what this module reads of an imported edition (`case-import.importedCase`, its R4), as `acceptedWorkJudged`
 *  gathers it. @typedef {{group: JsonValue, case: JsonValue, manifest_sha: JsonValue, findings: readonly FoundRead[] | undefined}} EditionRead */
/** R13: an imported edition's entry for one finding. @typedef {{finding?: JsonValue, pair?: JsonValue, result?: JsonValue}} FoundRead */
/** R13: a leg a member's chain reaches on another group's finding, with the edition its basis names.
 *  @typedef {{member: string, leg_of: string, ref: string, target_edition: number | null}} EditionLeg */
/** R13: one `accepted_work:` row (`case-grammar` R16).
 *  @typedef {{member: string, leg_of: string, ref: string, group: JsonValue, case: JsonValue, edition: number | null,
 *    finding: string, manifest_sha: JsonValue, pair: JsonValue, result: JsonValue, gaps: JsonValue, accepted_by: JsonValue,
 *    accepted_at: JsonValue, reason: JsonValue}} AcceptedWorkRow */
/** R14: one open flag on an imported edition, as `flagsJudged` answers it.
 *  @typedef {{flag: string, finding: JsonValue, issue: JsonValue, at: JsonValue, import: string, edition: number,
 *    ref: string | null}} OpenFlag */
/** R14: a reference R13 names on an edition. @typedef {{ref: string, finding: string | null, member: string}} EditionRef */
/** R14: one flags read: `case-import.openFlagsOn`'s answer as that module answers it (it states no kind of its own yet), or
 *  a read that threw as `{failed}`. @typedef {JsonValue | {failed: string} | undefined} FlagsRead */
/** R14: one (import, edition) and its flags read, with the refs it is named by where they are given.
 *  @typedef {{import: string, edition: number, refs?: readonly (EditionRef | null)[] | null, answer: FlagsRead}} FlagsReadOf */
/** R14: a read that failed or was incomplete, and why. @typedef {{import: string, edition: number, why: JsonValue}} FlagsFailed */
/** R14: `flagsJudged`' answer. @typedef {{failed: FlagsFailed[], open: OpenFlag[], undisclosed: OpenFlag[],
 *  notStanding: FlagListed[]}} FlagsJudgement */

const COMPLETENESS_MAX = 2000;
/** @param {unknown} v @returns {string} */
const str = (v) => String(v ?? "").trim();
const NO_ANSWER = localize("case-disclosures.why.no_answer", "no answer");
/** A list as it is handed in, its entries read one by one. @typedef {readonly unknown[]} GivenList */
/** A list as handed in (ARCH: unknown values a module reads from its own channel, case 4). @param {unknown} v @returns {v is GivenList} */
const isList = (v) => Array.isArray(v);
/** A member of an entry a caller hands in, undefined where the entry is no object (case 4).
 *  @param {unknown} v @param {string} k @returns {unknown} */
const memberOf = (v, k) => (v !== null && typeof v === "object"
  ? (/** @type {{readonly [k: string]: unknown}} an object's members, read by name */ (v))[k] : undefined);
/* R14: a member of `case-import`'s answer or of one of its flags, as that module answers it (it states no kind of its own
   yet); undefined where the value is no object or holds none. */
/** @param {unknown} v @param {string} k @returns {JsonValue | undefined} */
const answerMember = (v, k) => (v !== null && typeof v === "object"
  ? (/** @type {{readonly [k: string]: JsonValue | undefined}} case-import's answer, read by name */ (v))[k] : undefined);

/** R14: the plain sentence a member's block gains for each open flag disclosed on work it rests on, until the UX design
 *  stream gives the words. */
export const FLAG_SENTENCE = `${word("case-disclosures.rests_group_work")} `;
/** R14 (`case-authoring` R53): what the ceremony says of the flags beside its R32's tensions. */
export const FLAGS_SAY = localize("case-disclosures.accepted.flags_say", "publishing discloses each of these flags, and is never blocked by one (DEC-96 item 4): list each in flagsDisclosed at op=publish, with your own words if you choose.");

/** R14's input: `flagsDisclosed`, `[{flag, words?}]`, as a map by flag (a flag listed twice is disclosed once, its first
 *  words kept). Absent or null is none. A malformed shape is `BAD_COMPLETENESS` (`case-authoring` R3's code) naming the field, as
 *  `tensionsDisclosed`'s (K498).
 *  @param {unknown} list the owner's list, as the caller hands it
 *  @returns {FlagsListed} */
export function flagsListed(list) {
  /** @type {Map<string, FlagListed>} */
  const byFlag = new Map(/** @type {[string, FlagListed][]} none yet */ ([]));
  /** @param {string} field @param {string} detail @returns {BadCompleteness} */
  const bad = (field, detail) => ({ ok: false, reason: "BAD_COMPLETENESS", field, detail });
  if (list == null) return { ok: true, byFlag };
  if (!isList(list)) return bad("flagsDisclosed", "flagsDisclosed is a list of {flag, words?}, one per open flag disclosed");
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    const flag = d && typeof d === "object" && !isList(d)
      && (typeof memberOf(d, "flag") === "string" || Number.isInteger(memberOf(d, "flag")))
      ? str(memberOf(d, "flag")) : "";
    if (!flag) return bad(`flagsDisclosed[${i}]`, `flagsDisclosed[${i}] is not {flag, words?} naming a flag`);
    const given = memberOf(d, "words");
    if (given != null && typeof given !== "string")
      return bad(`flagsDisclosed[${i}].words`, `flagsDisclosed[${i}].words is the owner's words, a string`);
    const words = typeof given === "string" ? given.trim() || null : null;
    if (words !== null && (words.length > COMPLETENESS_MAX || /["\\\r\n]/.test(words)))
      return bad(`flagsDisclosed[${i}].words`, `flagsDisclosed[${i}].words is at most ${COMPLETENESS_MAX} characters and `
        + `cannot contain a quote, a backslash, or a newline: the restricted frontmatter grammar has no escapes`);
    if (!byFlag.has(flag)) byFlag.set(flag, { flag, ord: i, words });
  }
  return { ok: true, byFlag };
}

/** R13: one `accepted_work:` row (`case-grammar` R16) from a leg on a ref, the acceptance in force and the imported
 *  edition's facts for that finding. `edition` is the imported edition `importedCase` answered (or null), `found` its
 *  finding's entry (or null).
 *  @param {EditionLeg} leg @param {ImportedFindingRef} parsed @param {AcceptanceRead} acceptance
 *  @param {EditionRead | null} edition @param {FoundRead | null} found
 *  @returns {AcceptedWorkRow} */
export function acceptedWorkRow(leg, parsed, acceptance, edition, found) {
  return { member: leg.member, leg_of: leg.leg_of, ref: leg.ref,
           group: edition ? edition.group ?? null : null, case: edition ? edition.case ?? null : null,
           edition: leg.target_edition, finding: parsed.finding,
           manifest_sha: edition ? edition.manifest_sha ?? null : null,
           pair: found ? found.pair ?? null : null, result: found ? found.result ?? null : null,
           gaps: acceptance.gaps ?? null, accepted_by: acceptance.by ?? null, accepted_at: acceptance.at ?? null,
           reason: acceptance.reason ?? null };
}

/** R14: the flags a case over `editions` must disclose, judged against the owner's list. `reads` is one entry per
 *  (import, edition) the rows name, `{import, edition, refs, answer}` with `case-import.openFlagsOn`'s answer (or a
 *  thrown read, as `{failed: why}`). Answers `{failed, open, undisclosed, notStanding}`: `failed` each read that failed or
 *  was incomplete (C-120.12, alone), else `open` every open flag `{flag, finding, issue, at, import, edition, ref}`,
 *  `undisclosed` those the list does not name (C-120.11) and `notStanding` listed flags that are not open (C-120.13).
 *  @param {readonly FlagsReadOf[]} reads @param {{byFlag: Map<string, FlagListed>}} listed
 *  @returns {FlagsJudgement} */
export function flagsJudged(reads, listed) {
  /** @type {FlagsFailed[]} */
  const failed = [];
  /** @type {OpenFlag[]} */
  const open = [];
  for (const r of reads) {
    const a = r.answer;
    const held = answerMember(a, "flags");
    const flags = a && !answerMember(a, "failed") && isList(held) ? held : isList(a) ? a : null;
    if (!flags || (a && (answerMember(a, "failed") || answerMember(a, "ok") === false || answerMember(a, "complete") === false
                         || answerMember(a, "truncated")))) {
      failed.push({ import: r.import, edition: r.edition, why: a && answerMember(a, "failed") ? answerMember(a, "failed") ?? null
        : !a ? NO_ANSWER : answerMember(a, "complete") === false || answerMember(a, "truncated") ? word("case-disclosures.why.read_incomplete")
          : answerMember(a, "reason") || word("case-disclosures.why.read_failed") });
      continue;
    }
    /* R23: an edition named with no refs, or a flag that is no object, states less and never throws */
    const refs = isList(r.refs) ? /** @type {EditionRef[]} kept: the objects */ (r.refs.filter((x) => x && typeof x === "object")) : [];
    for (const f of flags) {
      if (!f || typeof f !== "object") continue;
      const finding = answerMember(f, "finding") ?? null;
      const ref = (finding && refs.find((x) => x.finding === finding)?.ref) || (refs[0] ? refs[0].ref ?? null : null);
      open.push({ flag: str(answerMember(f, "flag") ?? answerMember(f, "id")), finding, issue: answerMember(f, "issue") ?? null,
                  at: answerMember(f, "at") ?? null, import: r.import, edition: r.edition, ref });
    }
  }
  if (failed.length) return { failed, open: [], undisclosed: [], notStanding: [] };
  const standing = new Set(open.map((f) => f.flag));
  return { failed, open,
           undisclosed: open.filter((f) => !listed.byFlag.has(f.flag)),
           notStanding: [...listed.byFlag.values()].filter((d) => !standing.has(d.flag)) };
}
