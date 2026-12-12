/* connections — WHAT A PORTION MAY EARN FROM A CONNECTION'S PAIR (R8, R9; C-49.1, C-49.2, C-49.4). The two pair
 * predicates, moved from the check catalogue (`bio-checks.mjs`, FW-17 and REC-120) at this module's extraction: no
 * catalogue code calls them. Their rows (`CONNECTION_PAIR_CHECKS`, C-49) are this module's own copy (`./checks.mjs`,
 * T19); this file mints each refusal from them. Pure; never throws. */

import { CONNECTION_PAIR_CHECKS } from "./checks.mjs";
import { describeExtent } from "../content/index.mjs";
import { localize } from '../setup-words/index.mjs';

/**
 * @typedef {Object} Position a text-chain reading source (`readingPositionInExtent`'s first argument)
 * @property {unknown} [ref]
 */
/**
 * @typedef {Object} DeterminingPair a connection row's `{a_ref, a_position, b_ref, b_position}`
 * @property {string | null} [a_ref]
 * @property {Position | null} [a_position]
 * @property {string | null} [b_ref]
 * @property {Position | null} [b_position]
 */
/**
 * @typedef {Object} Mention a resolution of one capture to the subject entity
 * @property {string} ref
 * @property {string} [occurrence]
 * @property {string | null} [grade]
 * @property {Position | null} [position]
 * @property {boolean | null} [inside]
 */
/**
 * @typedef {Object} OtherMention a mention projected for the refusal's `mentions`
 * @property {string} ref
 * @property {string} [occurrence]
 * @property {string | null} grade
 * @property {Position | null} position
 * @property {boolean | null} inside
 */
/** @typedef {(position: unknown, extentKind: unknown, extent: unknown) => boolean} Covers the one containment predicate */
/** @typedef {{ok: false, code: string, check: string, translation: string, detail: string} & Record<string, unknown>} PairRefusal */
/** C-49.4: the refusal naming the mentions that bear on the verdict. @typedef {PairRefusal & { mentions: OtherMention[] }} UnchosenRefusal */

/** DEC-49's refusal helper for this family: every code a double-quoted literal at its call site, inside a region.
 *  Each refusal carries its row's check and translation (R35; `test/m/connections/converts-position.test.mjs`).
 *  @param {keyof typeof CONNECTION_PAIR_CHECKS} key
 *  @param {string} detail
 *  @param {Record<string, unknown> | null} [extra]
 *  @returns {PairRefusal} */
function refusal(key, detail, extra = null) {
  const row = CONNECTION_PAIR_CHECKS[key];
  return { ok: false, code: key, check: row.check, translation: row.translation, detail,
           ...(extra && typeof extra === "object" ? extra : {}) };
}

/** May this connection's determining pair grade THIS content row's extent?
 *
 *  `pair` is the row's own `{a_ref, a_position, b_ref, b_position}` (the
 *  `determining_pair` a connection view carries). `side` is which end of the
 *  pair is the content row's own capture — 'a' or 'b'. `extentKind`/`extent`
 *  are the content row's columns, and `covers` is the ONE predicate that
 *  decides containment (`readingPositionInExtent`, passed in rather than
 *  imported so this file keeps holding no opinion about the extent vocabulary —
 *  the same discipline `checkAnchor` records about not defining a rival shape).
 *
 *  Returns null when the pair MAY grade the extent, a refusal otherwise. Null
 *  is the permissive answer and it is reached only by a position that was
 *  recorded and was inside — never by an absence.
 *
 *  A CONNECTION WITH NO PAIR AT ALL IS NOT THIS FUNCTION'S CASE and the caller
 *  handles it before calling: that row predates the pair writer, and "this row
 *  does not record its reference" is a third state that must not be collapsed
 *  into "its reference is unplaced". */
/**
 * @param {DeterminingPair | null | undefined} pair
 * @param {string} side 'a' or 'b'; any other value reads as 'a'
 * @param {unknown} extentKind
 * @param {Record<string, unknown> | null | undefined} extent
 * @param {Covers} covers
 * @returns {PairRefusal | null} */
export function checkConnectionPairCovers(pair, side, extentKind, extent, covers) {
  /* DEC-49 REGION is-connection-pair-covering */
  const p = pair && typeof pair === 'object' ? pair : null;
  const position = p ? (side === 'b' ? p.b_position : p.a_position) : null;
  const ref = p ? (side === 'b' ? p.b_ref : p.a_ref) : null;
  if (!position)
    return refusal("CONNECTION_PAIR_UNPLACED",
      localize("connections.pair.end_carries_no_position", "the determining reference on end {side}{ref} carries no position, so whether it was read inside {part} is undetermined", { side: side === 'b' ? 'B' : 'A', ref: ref ? ` (${ref})` : '', part: describeExtent({ kind: extentKind, ...(extent || {}) }) }));
  if (typeof covers !== 'function' || !covers(position, extentKind, extent))
    return refusal("CONNECTION_PAIR_OUTSIDE_EXTENT",
      localize("connections.pair.end_read_outside", "the determining reference on end {side}{ref} was read at {position}, which is outside {part}", { side: side === 'b' ? 'B' : 'A', ref: ref ? ` (${ref})` : '', position: String(position.ref), part: describeExtent({ kind: extentKind, ...(extent || {}) }) }));
  /* END DEC-49 REGION is-connection-pair-covering */
  return null;
}

/** REC-120 / D-161 act (1): may this connection's answer at THIS extent be a
 *  definite one, given EVERY mention of the subject in the cited document?
 *
 *  `pairReached` is `checkConnectionPairCovers`' verdict on the stored pair
 *  (true = the pair was read inside the extent). `mentions` is every
 *  resolution of the same capture to the same entity — `{ref, grade, position}`,
 *  position null where the reading could not say; the pair's own reference is
 *  dropped here. `cut` is true when the caller's bounded read of them was
 *  truncated, and an unread mention counts as unplaced, never as absent.
 *  `pairGrade` is the grade the pair's end carries, `rank` the store's grade
 *  ranking, `covers` the ONE containment predicate (passed in, as above).
 *
 *  Returns null when the definite answer stands, else a C-49.4 refusal carrying
 *  `mentions`: each one that bears on the verdict, with `inside` true/false, or
 *  null where it cannot be placed.
 *
 *  THE TWO DIRECTIONS ARE NOT SYMMETRIC, AND ON PURPOSE. "Outside" is a claim
 *  about the SUBJECT — nothing that ties this document to it is in the part — so
 *  ANY other mention inside (of any grade), or any that cannot be placed,
 *  unsettles it. "Reaches" is a claim about the PAIR, and grade is the stated
 *  basis the pair was selected on (FW-17), so only a mention the pair did not
 *  beat on grade — a TIE, or a stronger one from a resolution raised after the
 *  derivation — unsettles it, and only when it is not itself inside the part. */
/**
 * @param {Object} [opts]
 * @param {string | null} [opts.pairRef]
 * @param {string | null} [opts.pairOccurrence]
 * @param {string | null} [opts.pairGrade]
 * @param {boolean} [opts.pairReached]
 * @param {Mention[]} [opts.mentions]
 * @param {boolean} [opts.cut]
 * @param {unknown} [opts.extentKind]
 * @param {Record<string, unknown> | null | undefined} [opts.extent]
 * @param {Covers} [opts.covers]
 * @param {(grade: unknown) => number} [opts.rank]
 * @returns {UnchosenRefusal | null} */
export function checkConnectionMentionUnchosen({ pairRef = null, pairOccurrence = null, pairGrade = null,
                                                 pairReached = false,
                                                 mentions = [], cut = false, extentKind, extent,
                                                 covers, rank } = {}) {
  /* DEC-49 REGION is-mention-unchosen */
  const r = typeof rank === 'function' ? rank : () => 0;
  /** @param {Mention} m @returns {boolean | null} */
  const place = (m) => (m && m.position && typeof covers === 'function')
    ? !!covers(m.position, extentKind, extent) : null;
  /* D-454: the pair is ONE OCCURRENCE of its reference, not the reference. Excluding every mention
     with the pair's ref — the rule until this — made a second read of the SAME string (page 9 of a
     file number whose pair was read on page 3) invisible to the one check whose job is to notice
     another mention bears on the part. With `pairOccurrence` named, only the pair's own place is
     excluded and every other place its string was read at is another mention. A caller naming no
     occurrence gets the old exclusion, which is what it could say. `occurrence` rides each mention
     the check names so a member can choose it (C-74.4). */
  /** @param {Mention} m */
  const isPair = (m) => m.ref === pairRef
    && (pairOccurrence == null || (m.occurrence ?? '') === pairOccurrence);
  const others = (Array.isArray(mentions) ? mentions : [])
    .filter((m) => m && !isPair(m))
    .map((m) => ({ ref: m.ref, ...(m.occurrence !== undefined ? { occurrence: m.occurrence } : {}),
                   grade: m.grade ?? null, position: m.position ?? null, inside: place(m) }));
  const part = describeExtent({ kind: extentKind, ...(extent || {}) });
  /** @param {OtherMention[]} list */
  const name = (list) => list.map((m) => `${m.ref} (${m.position
    ? localize("connections.pair.read_at_place", "read at {ref}", { ref: String(m.position.ref) })
    : localize("connections.pair.where_not_recorded", "where it was read is not recorded")})`).join(', ');
  if (!pairReached) {
    const bearing = others.filter((m) => m.inside !== false);
    if (!bearing.length && !cut) return null;
    const inside = bearing.filter((m) => m.inside === true);
    return { ...refusal("CONNECTION_PAIR_MENTION_UNCHOSEN",
      localize('connections.pair.the_connections_pair_v1_is', 'the connection\'s pair ({v1}) is this document\'s strongest-graded mention of the subject and was read outside {part}, but {v2}. Nobody chose which mention is on point, so whether this connection reaches the citation is undetermined', { v1: String(pairRef ?? 'unnamed'), part: String(part), v2: String(inside.length
          ? localize("connections.pair.another_mention_inside", "another mention of the same subject, {mentions}, was read inside it", { mentions: name(inside) })
          : bearing.length
            ? localize("connections.pair.another_mention_unplaced", "another mention of the same subject, {mentions}, cannot be placed and may be inside it", { mentions: name(bearing) })
            : localize("connections.pair.not_every_mention_read", "not every mention of the subject in this document was read, and one may be inside it")) }), null), mentions: bearing };
  }
  const tied = others.filter((m) => r(m.grade) >= r(pairGrade) && m.inside !== true);
  if (!tied.length && !cut) return null;
  return { ...refusal("CONNECTION_PAIR_MENTION_UNCHOSEN",
    localize('connections.pair.the_connections_pair_v1_was', 'the connection\'s pair ({v1}) was read inside {part}, but it was kept over {v2} by a tie-break — sort order, which says nothing about which mention is on point — so whether this connection reaches the citation is undetermined', { v1: String(pairRef ?? 'unnamed'), part: String(part), v2: String(tied.length
        ? localize("connections.pair.equal_grade_mention", "an equal-grade mention of the same subject, {mentions}, that is not inside it,", { mentions: name(tied) })
        : localize("connections.pair.mentions_not_all_read", "mentions of the subject that were not all read,")) }), null), mentions: tied };
  /* END DEC-49 REGION is-mention-unchosen */
}
