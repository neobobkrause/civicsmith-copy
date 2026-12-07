/* The disclosures' lines in the case document (requirements: `build/requirements/case-disclosures.md`, R1, R3, R5, R7,
 * R10, R13, R14; K1333). Pure: nothing here touches a table. Moved from `case-authoring/document.mjs` unchanged, one
 * spelling (P15): `case-authoring`'s `caseDocumentText` imports these and keeps no copy, so a case document is byte
 * for byte what it was before the split (N529). The comments moved with them, their requirement ids re-pointed to
 * this module's.
 *
 * THE GRAMMAR IS THE RESTRICTED FRONTMATTER GRAMMAR: scalars, a map of scalars, or an array of flat objects, never a
 * map holding an array; a quote, a backslash or a line break in a derived string is sanitised by `case-grammar`'s
 * `fmSafe`. */

import { EARNED_CAPTURE_CEILING } from "../record-grammar/index.mjs";
import { fmSafe, pairLine, ANONYMOUS_ATTESTATION_LEVELS } from "../case-grammar/index.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** @import { JsonValue, SqlValue } from "../record-core/index.mjs" */
/** @import { State } from "../contradiction/index.mjs" */
/** @import { AcceptedWorkRow } from "./accepted.mjs" */

/* ---- the rows the case document writes, as this module's services answer them ---- */

/** A column's value as a row read answers it: undefined for a column the row does not hold. @typedef {SqlValue | undefined} Cell */
/** A value as the record or a provider states it. @typedef {JsonValue | SqlValue} Stated */
/** R2: a capturing member's signed account, as `captureFacts` reads it from `capture` (which states no kind of its own
 *  yet). @typedef {{by: JsonValue, at: JsonValue, text: string, signature: string | null}} AccountRow */
/** R2, R3: one capture's grade and co-attestation (`captureFacts`).
 *  @typedef {{capture: string, grade: string | null, grade_basis: string | null, grade_why: string | null, co_attested: boolean,
 *    missing: string[], timestamp_at: JsonValue, co_archive: JsonValue, late: boolean, timestamp_late: boolean,
 *    late_words: string | null}} CaptureGradeFacts */
/** R2, R3: `captureFacts`' answer: the grade facts and the capture's signed accounts. @typedef {CaptureGradeFacts & {accounts_read: AccountRow[]}} CaptureFacts */
/** R3: the owner's acknowledgement of a capture published as self-attested only, by the act's `author` stamp at `at`.
 *  @typedef {{reason: string, acknowledged_by: string | null, at: string | null, sentence: string}} Acknowledgement */
/** R2, R3, R10: one (member, capture) row of the case document (`disclosureBlocks`).
 *  @typedef {CaptureGradeFacts & {member: string, self_attested_only?: boolean, acknowledgement?: Acknowledgement,
 *    accounts: AccountRow[]}} CaptureRow */
/** R4: one statement of a capture's source (`sourcesStated`). @typedef {{capture: string, stated: string | null, basis: string | null}} SourceRow */
/** R5: the versions the owner signs under (`methodOf`). @typedef {{grading: string, checks: string}} MethodVersions */
/** R7, R32: the copy a material travels as, case-carriage's `obscured` object as R6 handed it.
 *  @typedef {Readonly<{copy: string, label: string, marked?: boolean, kind: string | null}>} ObscuredRow */
/** R7: one `materials:` row (`materialRows`).
 *  @typedef {Readonly<{ref: Cell, kind: string, sha: Cell, text_sha: string | null, origin: SqlValue, archived_copy: JsonValue,
 *    included: boolean, rests_under: string, title: string | null, obscured: ObscuredRow | null}>} MaterialRow */
/** R7, R10: one `material_attestations:` row (`materialRows`): who attests a material, at what level and when.
 *  @typedef {Readonly<{ref: Cell, by_kind: string, by: Stated, level: Stated, at: Stated, signature: Stated, recorded_in: Cell,
 *    sha?: Cell}>} AttestationRow */
/** R7: the `materials:` and `material_attestations:` rows. @typedef {{rows: MaterialRow[], attestations: AttestationRow[]}} MaterialBlocks */
/** R14: one open flag disclosed, as the case document writes it (`disclosureBlocks`).
 *  @typedef {{ref: string | null, edition: number, flag: string, issue: JsonValue, flagged_at: JsonValue, words: string | null,
 *    acknowledged_by: string | null, acknowledged_at: string | null}} FlagRow */
/** R13, R14: what `acceptedBodyLines` writes: the `accepted_work:` rows and the open flags disclosed.
 *  @typedef {{rows?: readonly AcceptedWorkRow[], flags?: readonly FlagRow[]}} AcceptedBlocks */
/** R1: where a shown side is from, as `contradiction` answers it. @typedef {{readonly inquiry?: Cell | null, readonly bundle?: Cell | null}} SideSourceIn */
/** R1: the members of a side `tensionSide` reads, as `contradiction` R29 answers them (its `Shown`).
 *  @typedef {{readonly kind?: Cell | null, readonly text?: Cell | null, readonly claim?: Cell | null, readonly note?: Cell | null,
 *    readonly ref?: Cell | null, readonly content_id?: Cell | null, readonly source?: SideSourceIn | null,
 *    readonly inquiry?: Cell | null, readonly target?: Cell | null, readonly date?: Cell | null, readonly doctype?: Cell | null,
 *    readonly capture_sha?: Cell | null}} SideIn */
/** R1: a side as the document states it. @typedef {{kind: SqlValue, text: string | null, source: SqlValue, date: SqlValue,
 *  doctype: SqlValue, capture: SqlValue}} TensionSide */
/** R1, R17: a conflict whose other side the publisher may not see: its seen side only.
 *  @typedef {{candidate: string, finding: string, state: State, kind: null, unseen_other_side: true, side: TensionSide,
 *    depth: number}} TensionUnseen */
/** R1: a conflict the publisher sees whole. @typedef {{candidate: string, finding: string, state: State, kind: string | null,
 *  unseen_other_side: false, a: TensionSide, b: TensionSide, explanation: string | null, depth: number}} TensionSeen */
/** R1: one entry of the conflicts a case must disclose (`tensionsRead`). @typedef {TensionUnseen | TensionSeen} TensionEntry */
/** R1: an entry as disclosed, with who acknowledged it, when, and the owner's words (`case-authoring` R13's stamp).
 *  @typedef {TensionEntry & {acknowledged_by: unknown, acknowledged_at: unknown, words?: unknown}} TensionDisclosed */
/** R18: a member's legs a conflict could not be looked for on. @typedef {{finding: string, legs: number}} UnreadLegs */

/* ===========================================================================
 * EACH DOCUMENT'S GRADE AND CO-ATTESTATION, AND ITS SOURCE (R2–R4; N364: DEC-81 items 1 and 3, DEC-78 item 5). The
 * `/5` blocks `captures:`, `capture_accounts:` and `sources:` are publication's spelling (its R20; K549, K552, K553),
 * written only through its line builders, so the bytes are written one way and read one way. The body, which a person
 * reads, is this module's: each capture's grade and co-attestation in words, and each signed account's text and
 * armored signature verbatim.
 * =========================================================================== */

/** R3: DEC-81 item 3's reader sentence, verbatim, carried by every self-attested document's block. */
export const SELF_ATTESTED_SENTENCE = word("case-disclosures.without_attestation_outsider");
/* A source's basis' words, read by the basis' name (a name it does not hold reads undefined). */
const BASIS_WORDS = Object.freeze({ consent: word("case-disclosures.stated_source_consent"),
  public_elsewhere: word("case-disclosures.stated_already_public") });

/** A list as it is handed in, its entries read one by one. @typedef {readonly unknown[]} GivenList */
/** A list, as a caller hands one in. @param {unknown} v @returns {v is GivenList} */
const isList = (v) => Array.isArray(v);
const BASIS_NOT_STATED = localize("case-disclosures.document.basis_not_stated", "basis not stated");
const NO_SIGNATURE = localize("case-disclosures.document.no_signature_held", "(none held)");

/** R2: a capture's grade and its basis, or that it earned no letter. @param {CaptureGradeFacts} c @returns {string} */
const gradeWords = (c) => (c.grade
  ? localize("case-disclosures.document.grade_basis", "grade {grade} ({grade_basis})", { grade: String(c.grade), grade_basis: String(c.grade_basis ?? BASIS_NOT_STATED) })
  : word("case-disclosures.capture_letter", { grade_basis: String(c.grade_basis ?? BASIS_NOT_STATED) }));

/** R2: whether a capture is co-attested, as the body states it: a timestamp and a co-archive both held (obtained late, said
 *  so), else NOT CO-ATTESTED and what it does hold. @param {CaptureGradeFacts} c @returns {string} */
function attestationWords(c) {
  if (c.co_attested) {
    const held = c.timestamp_at
      ? localize("case-disclosures.document.co_attested_timestamp", "; co-attested: a timestamp at {timestamp_at} and a co-archive at {co_archive}", { timestamp_at: String(c.timestamp_at), co_archive: String(c.co_archive) })
      : localize("case-disclosures.document.co_attested_untimed", "; co-attested: a timestamp and a co-archive at {co_archive}", { co_archive: String(c.co_archive) });
    return c.late ? `${held}, ${word("case-disclosures.obtained_late_proves")}` : held;
  }
  return [localize("case-disclosures.document.not_co_attested", "; NOT CO-ATTESTED"),
    c.timestamp_at ? word("case-disclosures.timestamp_archive", { timestamp_at: String(c.timestamp_at) }) : "",
    c.co_archive ? word("case-disclosures.archive_timestamp", { co_archive: String(c.co_archive) }) : ""].filter(Boolean).join(" ");
}

/** R2–R4, R10: the body's section on each document's grade and co-attestation and on its source.
 *  @param {readonly CaptureRow[]} captures @param {readonly SourceRow[]} sources
 *  @returns {string[]} */
export function captureBodyLines(captures, sources) {
  /** @type {Map<string, CaptureRow & {members: string[]}>} */
  const byCapture = new Map(/** @type {[string, CaptureRow & {members: string[]}][]} none yet */ ([]));
  for (const c of captures) if (!byCapture.has(c.capture)) byCapture.set(c.capture, { ...c, members: [], accounts: [] });
  for (const c of captures) {
    const held = /** @type {CaptureRow & {members: string[]}} set above for every capture */ (byCapture.get(c.capture));
    held.members.push(c.member);
    if (isList(c.accounts)) held.accounts.push(...c.accounts);
  }
  return [word("case-disclosures.document_grade_attestation"), "",
    ...(byCapture.size
      ? [localize("case-disclosures.document.each_document_this_cases_findings", "Each document this case's findings rest on, one level deep, with the grade its capture earns and whether a trusted timestamp and a third party's co-archive attest it. A co-attested Grade {EARNED_CAPTURE_CEILING} document is enough to publish on; one that is not is published only as self-attested, by the owner's stated acknowledgement.", { EARNED_CAPTURE_CEILING: String(EARNED_CAPTURE_CEILING) }), "",
         ...[...byCapture.values()].flatMap((c) => [
           localize("case-disclosures.document.capture_under_members_v1_v2", "- {capture} (under {members}): {v1}{v2}.", { capture: String(c.capture), members: String(c.members.join(", ")), v1: gradeWords(c), v2: attestationWords(c) }),
           ...(c.grade_why ? [`  - ${c.grade_why}`] : []),
           ...(c.self_attested_only
             ? [`  ${word("case-disclosures.self_attested_acknowledged", { acknowledged_by: String(acknowledgementOf(c).acknowledged_by), at: String(acknowledgementOf(c).at), reason: String(acknowledgementOf(c).reason) })}`, `  - ${SELF_ATTESTED_SENTENCE}`]
             : []),
           ...c.accounts.flatMap((a, k) => (a.by === null && a.signature === null
             /* R10: an off-the-record capture's attesting member not named: the account's words, nothing of who. */
             ? [`  ${word("case-disclosures.attesting_member_account", { key: String(k + 1), at: String(a.at) })}`, "", "```", a.text, "```", ""]
             : [`  ${word("case-disclosures.capturing_member_signed", { key: String(k + 1), by: String(a.by), at: String(a.at) })}`, "",
                "```", a.text, "```", "", `    ${word("case-disclosures.signature")}`, "", "```", a.signature ?? NO_SIGNATURE, "```", ""]))])]
      : [word("case-disclosures.case_findings_rest")]),
    "",
    word("case-disclosures.sources_material_given"),
    "",
    ...(sources.length
      ? [word("case-disclosures.said_whoever_gave"), "",
         ...sources.map((x) => `- ${x.capture}: ${x.stated}` + (x.basis ? `, ${(/** @type {{readonly [basis: string]: unknown}} the words by basis */ (BASIS_WORDS))[x.basis] ?? x.basis}.` : "."))]
      : [word("case-disclosures.document_case_rests")]),
    ""];
}

/* R3: a self-attested row's acknowledgement, which `disclosureBlocks` writes on every row it marks self-attested only. */
/** @param {CaptureRow} c @returns {Acknowledgement} */
const acknowledgementOf = (c) => /** @type {Acknowledgement} a self-attested row carries its acknowledgement */ (c.acknowledgement);

/* ===========================================================================
 * WHAT THE CASE CARRIES (R5, R7, R10; DEC-112 (3)(4)(5), DEC-119) AND ANOTHER GROUP'S WORK IT RESTS ON (R13, R14;
 * DEC-96 item 4). The blocks are case-grammar's spelling (its R11, R12, R16), written only through its line builders;
 * the body, which a person reads, is this module's, in plain sentences until the UX design stream gives the words.
 * =========================================================================== */

/* A material kind's words, read by the kind's name (a name it does not hold reads undefined). */
const MATERIAL_KIND_WORDS = Object.freeze({ document: localize("case-disclosures.document.a_document", "a document"),
  observation: word("case-disclosures.member_firsthand_observation") });
const TIME_NOT_STATED = localize("case-disclosures.document.a_time_not_stated", "a time not stated");
const NOT_STATED = localize("case-disclosures.document.not_stated", "not stated");
const NOT_STATED_BRACKETED = localize("case-disclosures.document.not_stated_bracketed", "(not stated)");

/* R10: who attests a material, as the row states them, never more. */
/** @param {AttestationRow} a @param {unknown} group @returns {string} */
function attesterWords(a, group) {
  if (a.by_kind === "group") return word("case-disclosures.vouches_signing_case", { group: String(group ?? localize("case-disclosures.document.the_team", "the team")) });
  if (a.by_kind === "project") return word("case-disclosures.record_holds_registered", { by: String(a.by), at: String(a.at ?? word("case-disclosures.time_stated")), recorded_in: String(a.recorded_in) });
  if (a.by_kind === "co_attestation")
    return a.by === "timestamp" ? word("case-disclosures.trusted_timestamp", { at: String(a.at ?? TIME_NOT_STATED) }) : word("case-disclosures.third_party_archive", { by: String(a.by) });
  if (typeof a.level === "string" && ANONYMOUS_ATTESTATION_LEVELS.includes(a.level))
    return word("case-disclosures.member_named_chose", { level: String(a.level) });
  if (!a.level && !a.by) return word("case-disclosures.member_chosen_credited");
  return [String(a.by), a.level ? word("case-disclosures.credited_level_chose", { level: String(a.level) }) : "",
    a.at ? localize("case-disclosures.document.attested_on", "on {at}", { at: String(a.at) }) : "",
    a.signature ? word("case-disclosures.with_their_signature") : ""].filter(Boolean).join(", ");
}

/* R7 (T41; K2541; DEC-185 (1)): a material R6 carries as its copy (`obscured`, a photo's or a member document's) travels
   with the case as that copy, printed with the copy's fingerprint and, word for word, the label shown beside it; never
   as "NOT INCLUDED". Only a row stating `obscured` prints so, so every row without it renders byte for byte as before. */
/** @param {ObscuredRow | null | undefined} o @returns {o is ObscuredRow} */
const copyCarried = (o) => !!o && typeof o === "object" && typeof o.copy === "string" && o.copy !== "";
/** @param {ObscuredRow} o @returns {string} */
const copyWords = (o) => word("case-disclosures.travels_case_copy", { copy: String(o.copy), label: String(typeof o.label === "string" && o.label ? `, ${word("case-disclosures.shown_label", { label: String(o.label) })}` : "") });

/** R7: what a material row says of what travels. @param {MaterialRow} m @returns {string} */
const travelsAs = (m) => (m.included ? word("case-disclosures.travels_whole_case")
  : copyCarried(m.obscured) ? copyWords(m.obscured)
  : word("case-disclosures.included_fingerprint_origin"));

/* R7 (G47): an attestation that states a `sha` belongs to that capture's row alone (captures of one source share a `ref`);
   one that states none belongs to every row of its `ref`, as before. */
/** R5, R7, R10: the body's section on the method the case is signed under and what it carries.
 *  @param {Readonly<{grading?: unknown, checks?: unknown}> | null | undefined} method
 *  @param {Readonly<{rows?: readonly MaterialRow[], attestations?: readonly AttestationRow[]}> | null | undefined} materials
 *  @param {unknown} group
 *  @returns {string[]} */
export function carriesBodyLines(method, materials, group) {
  const rows = materials && isList(materials.rows) ? materials.rows : [];
  const att = materials && isList(materials.attestations) ? materials.attestations : [];
  return [word("case-disclosures.case_graded_checked"), "",
    word("case-disclosures.grade_case_reached", { method: String(method ? method.grading ?? NOT_STATED_BRACKETED : NOT_STATED_BRACKETED), method_2: String(method ? method.checks ?? NOT_STATED_BRACKETED : NOT_STATED_BRACKETED) }), "",
    word("case-disclosures.case_carries"), "",
    ...(rows.length
      ? [word("case-disclosures.document_observation_case"), "",
         ...rows.flatMap((m) => [
           word("case-disclosures.fingerprint_relied_finding", { ref: String(m.ref), material_kind_words: String((/** @type {{readonly [kind: string]: unknown}} the words by kind */ (MATERIAL_KIND_WORDS))[m.kind] ?? m.kind), sha: String(m.sha), rests_under: travelsAs(m), origin: String(m.rests_under === "load_bearing" ? localize("case-disclosures.document.a_load_bearing", "a load-bearing") : localize("case-disclosures.document.only_a_supporting", "only a supporting")), archived_copy: String(m.origin ?? NOT_STATED), text_sha: String(m.archived_copy ?? localize("case-disclosures.document.none_held", "none held")), first: String(m.text_sha ? localize("case-disclosures.document.extracted_text_sha", "; extracted text {text_sha}", { text_sha: String(m.text_sha) }) : "") }),
           ...att.filter((a) => (a.sha ? a.sha === m.sha : a.ref === m.ref)).map((a) => localize("case-disclosures.document.attested_by", "  - Attested: {attester}.", { attester: attesterWords(a, group) }))])]
      : [word("case-disclosures.case_findings_reach")]),
    ""];
}

/* N535: a member's words (an acceptance's reason and gaps, a flag's issue, the owner's words on it) closed as a
   sentence, its full stop added only when the words do not already end one (a reason "We recreated it whole."
   printed "whole.." before). The words are otherwise printed as given. An edition written before N535 keeps its
   bytes as signed: nothing re-renders a published edition. */
/** @param {unknown} words @returns {string} */
const sentence = (words) => {
  const s = String(words);
  return /[.!?…]$/.test(s) ? s : `${s}.`;
};

/** R13, R14: the body's section on another group's work the case rests on and its open flags.
 *  @param {AcceptedBlocks | null | undefined} accepted
 *  @returns {string[]} */
export function acceptedBodyLines(accepted) {
  const rows = accepted && isList(accepted.rows) ? accepted.rows : [];
  const flags = accepted && isList(accepted.flags) ? accepted.flags : [];
  if (!rows.length) return [];
  return [word("case-disclosures.group_work_case"), "",
    word("case-disclosures.finding_case_rests"), "",
    ...rows.map((r) => word("case-disclosures.rests_through_case", { member: String(r.member), leg_of: String(r.leg_of), finding: String(r.finding), group: String(r.group ?? localize("case-disclosures.document.another_team", "another team")), case: String(r.case ?? NOT_STATED_BRACKETED), edition: String(r.edition), accepted_by: String(r.accepted_by), accepted_at: String(r.accepted_at), reason: String(sentence(r.reason)), result: String(String(r.result ?? localize("case-disclosures.document.not_recorded", "not recorded")).replace(/_/g, " ")), gaps: String(r.gaps ? `, ${word("case-disclosures.gaps_stated", { gaps: String(sentence(r.gaps)) })}` : "."), pair: String(pairLine(r.pair)), manifest_sha: String(r.manifest_sha ?? NOT_STATED) })),
    ...(flags.length
      ? ["", localize("case-disclosures.document.each_open_flag_on_that", "Each open flag on that work is disclosed here, and never blocks the case (DEC-96 item 4):"), "",
         ...flags.map((f) => word("case-disclosures.flag_edition_raised", { flag: String(f.flag), ref: String(f.ref), edition: String(f.edition), flagged_at: String(f.flagged_at ?? word("case-disclosures.time_stated")), words: String(sentence(f.issue)), acknowledged_by: String(f.words ? ` ${word("case-disclosures.owner_words", { words: String(sentence(f.words)) })}` : ""), acknowledged_at: String(f.acknowledged_by), value: String(f.acknowledged_at) }))]
      : ["", word("case-disclosures.flag_open_work")]),
    ""];
}

/* ===========================================================================
 * THE TENSIONS DISCLOSED (R1, R17; N345: DEC-76 item 4, DEC-84 items 11–13, DEC-85). Fixed words: the templates a
 * member's block carries per tension, the highlight's sentence in the document, and the words a refusal names a
 * half-seen conflict with (the ceremony's sentence before the act stays `case-authoring`'s, its R32). A side the
 * publisher could not see has no field here to be written into: every entry that is highlighted carries its seen side
 * only.
 * =========================================================================== */

/** R1: which template a disclosed entry carries. @typedef {"in_tension" | "explained" | "irreconcilable" | "unseen"} TensionTemplate */
/** R1: the member block's sentence per tension, by the candidate's standing (`template`). */
export const TENSION_TEMPLATES = Object.freeze({
  in_tension: `${word("case-disclosures.tension_resolved")} `,
  explained: `${word("case-disclosures.explained_shown")} `,
  irreconcilable: `${word("case-disclosures.held_irreconcilable_group")} `,
  unseen: `${word("case-disclosures.rests_side_conflict")} `,
});
/** R1 (DEC-85): the highlighted entry's fixed sentence. */
export const HIGHLIGHT_SENTENCE = word("case-disclosures.finding_rests_side");
/** R1 (C-120.1): how a refusal names a candidate whose other side the owner may not see. */
export const NOT_SHOWN_WORDS = word("case-disclosures.conflict_record_shown");
/** R1, from `contradiction` R29: the disclosure reaches one level (DEC-84 item 12). */
export const TENSIONS_DEPTH_STATED = word("case-disclosures.conflict_disclosed_something");

/** A side as the document states it: its text verbatim (a claim's or stance's claim, a leg's note or reference, an
 *  extent's reference), its source, stated date, doctype and capture, each null where the record states none.
 *  @param {SideIn | null | undefined} side
 *  @returns {TensionSide} */
export function tensionSide(side) {
  /** @type {SideIn} */
  const s = side && typeof side === "object" ? side : {};
  /** @type {SideSourceIn} */
  const src = s.source && typeof s.source === "object" ? s.source : {};
  const text = s.text ?? s.claim ?? s.note ?? s.ref ?? s.content_id ?? null;
  return { kind: s.kind ?? null, text: text == null ? null : String(text),
           source: src.inquiry ?? src.bundle ?? s.inquiry ?? s.target ?? null,
           date: s.date ?? null, doctype: s.doctype ?? null, capture: s.capture_sha ?? null };
}

/** R1: which template a disclosed entry's member block carries. A highlighted entry carries the last one, and not its
 *  state's own sentence.
 *  @param {Readonly<{unseen_other_side?: unknown, state?: unknown, kind?: unknown}>} t
 *  @returns {TensionTemplate} */
export function tensionTemplate(t) {
  if (t.unseen_other_side) return "unseen";
  if (t.state === "resolved" && t.kind === "irreconcilable") return "irreconcilable";
  if (t.state === "explained_not_shown") return "explained";
  return "in_tension";
}

/** @param {TensionSide} x @returns {string} */
const quoted = (x) => (x.text == null ? word("case-disclosures.text_stated") : `'${x.text}'`) + (x.source ? ` (${x.source})` : "");

/** R1: the member block's sentence for one disclosed entry, from its template, attributed to who disclosed it. It names
 *  nothing of a side not seen (R17).
 *  @param {TensionDisclosed} t
 *  @returns {string} */
export function tensionSentence(t) {
  const k = tensionTemplate(t);
  /* `k` is "unseen" exactly for a highlighted entry (`tensionTemplate`), so each branch reads its own entry's sides */
  const unseen = /** @type {TensionUnseen} k is "unseen" */ (t), seen = /** @type {TensionSeen} k is not "unseen" */ (t);
  const what = k === "unseen" ? quoted(unseen.side)
    : k === "explained"
      ? localize("case-disclosures.document.explanation_against", "{explanation} — {a} against {b}", { explanation: String(seen.explanation ?? word("case-disclosures.explanation_stated")), a: quoted(seen.a), b: quoted(seen.b) })
    : localize("case-disclosures.document.a_against_b", "{a} against {b}", { a: quoted(seen.a), b: quoted(seen.b) });
  return word("case-disclosures.conflict_disclosed", { tension_templates: String(TENSION_TEMPLATES[k]), what: String(what), candidate: String(t.candidate), acknowledged_by: String(t.acknowledged_by), acknowledged_at: String(t.acknowledged_at) });
}

/* A state's words, by the state's name (`dismissed` has none, and reads undefined). */
/** @type {Readonly<{open: string, explained_not_shown: string, taken_up: string, resolved: string, dismissed?: string}>} */
const STATE_WORDS = Object.freeze({ open: localize("case-disclosures.document.state_open", "open"), explained_not_shown: word("case-grammar.explained_not_shown"),
  taken_up: word("case-disclosures.taken_question"), resolved: word("case-disclosures.held_irreconcilable_reopened") });

/** R18: a leg a conflict could not be looked for on (it names no content row), stated per member, never filled.
 *  @param {readonly UnreadLegs[]} unread
 *  @returns {string} */
export function tensionsUnreadStated(unread) {
  return unread.map((u) => word("case-disclosures.leg_name_passage", { legs: String(u.legs), finding: String(u.finding) })).join(" ");
}

/** R1, R18: the frontmatter lines of the tensions disclosed (`case_tensions:` and its kin).
 *  @param {readonly TensionDisclosed[]} tensions @param {readonly UnreadLegs[]} [unread]
 *  @returns {string[]} */
export function tensionFrontmatterLines(tensions, unread = []) {
  /** @param {unknown} v @returns {string} */
  const q = (v) => (v == null ? "null" : `"${fmSafe(v)}"`);
  /** @param {string} prefix @param {TensionSide} x @returns {string[]} */
  const sideLines = (prefix, x) => [
    `    ${prefix}_kind: ${x.kind ?? "null"}`, `    ${prefix}_text: ${q(x.text)}`, `    ${prefix}_source: ${q(x.source)}`,
    `    ${prefix}_date: ${q(x.date)}`, `    ${prefix}_doctype: ${q(x.doctype)}`, `    ${prefix}_capture: ${x.capture ?? "null"}`];
  return [
    `tensions_disclosed: ${tensions.length}`,
    `tensions_highlighted: ${tensions.filter((t) => t.unseen_other_side).length}`,
    `tensions_depth_stated: "${fmSafe(TENSIONS_DEPTH_STATED)}"`,
    "case_tensions_unread:",
    ...unread.flatMap((u) => [`  - target: ${u.finding}`, `    legs: ${u.legs}`]),
    "case_tensions:",
    ...tensions.flatMap((t) => [
      `  - candidate: ${t.candidate}`,
      `    finding: ${t.finding}`,
      `    state: ${t.state}`,
      `    kind: ${t.kind ?? "null"}`,
      `    unseen_other_side: ${!!t.unseen_other_side}`,
      "    depth: 1",
      `    acknowledged_by: ${t.acknowledged_by}`,
      `    acknowledged_at: "${t.acknowledged_at}"`,
      `    words: ${q(t.words)}`,
      ...(t.unseen_other_side
        ? [...sideLines("side", t.side), `    highlight: "${fmSafe(HIGHLIGHT_SENTENCE)}"`]
        : [`    explanation: ${q(t.explanation)}`, ...sideLines("a", t.a), ...sideLines("b", t.b)])]),
    "case_tension_sentences:",
    ...tensions.flatMap((t) => [
      `  - target: ${t.finding}`,
      `    candidate: ${t.candidate}`,
      `    template: ${tensionTemplate(t)}`,
      `    sentence: "${fmSafe(tensionSentence(t))}"`])];
}

/** R1, R18: the body's section on the tensions disclosed.
 *  @param {readonly TensionDisclosed[]} tensions @param {readonly UnreadLegs[]} [unread]
 *  @returns {string[]} */
export function tensionBodyLines(tensions, unread = []) {
  const notStated = localize("case-disclosures.document.not_stated", "not stated");
  /** @param {string} label @param {TensionSide} x @returns {string} */
  const side = (label, x) => localize("case-disclosures.document.label_v1_source_v2_dated", "  - {label}: {v1} — source {v2}, dated {v3}, {v4}{v5}", { label: String(label), v1: String(x.text == null ? word("case-disclosures.text_stated") : x.text), v2: String(x.source ?? notStated), v3: String(x.date ?? notStated), v4: String(x.doctype ?? localize("case-disclosures.document.doctype_not_stated", "doctype not stated")), v5: String(x.capture ? localize("case-disclosures.document.capture_stated", ", capture {capture}", { capture: String(x.capture) }) : "") });
  return [localize("case-disclosures.document.tensions_disclosed_heading", "## Tensions Disclosed"), "",
    ...(tensions.length
      ? [localize("case-disclosures.document.each_unresolved_conflict_the_record", "Each unresolved conflict the record holds on what this case's findings rest on, disclosed by the publisher. A case is published with its conflicts disclosed, and never refused because one exists (DEC-76 item 4)."), "",
         ...tensions.flatMap((t) => [
           localize("case-disclosures.document.tension_entry", "- **{finding}**, conflict {candidate}: {state}{highlighted}.", { finding: String(t.finding), candidate: String(t.candidate), state: String(STATE_WORDS[t.state] ?? t.state), highlighted: String(t.unseen_other_side ? localize("case-disclosures.document.highlighted", " — HIGHLIGHTED") : "") }),
           ...(t.unseen_other_side
             ? [side(word("case-disclosures.side_case_rests"), t.side), `  - ${HIGHLIGHT_SENTENCE}`]
             : [side(localize("case-disclosures.document.one_side", "one side"), t.a), side(word("case-disclosures.side"), t.b),
                ...(t.explanation != null ? [`  ${word("case-disclosures.explanation_recorded", { explanation: String(t.explanation) })}`] : [])]),
           ...(t.words != null ? [`  - ${word("case-disclosures.owner_words", { words: String(t.words) })}`] : []),
           `  ${word("case-disclosures.acknowledged", { acknowledged_by: String(t.acknowledged_by), acknowledged_at: String(t.acknowledged_at) })}`]),
         "", TENSIONS_DEPTH_STATED]
      : [word("case-disclosures.record_held_unresolved", { value: String(TENSIONS_DEPTH_STATED) })]),
    ...(unread.length ? ["", tensionsUnreadStated(unread)] : []),
    ""];
}
