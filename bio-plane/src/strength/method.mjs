/* strength's grading method, pure (requirements: `build/requirements/strength.md`, R1–R5, R29–R34; DEC-112 (2)(3)(6)):
 * one level of the walk composed from legs whose grades and inherited answers are already resolved, the judgement of
 * which legs credited anonymously something independent bears out, the method's version and its plain words, and the
 * recomputation of a pair from the facts a case file states. The live walk (`index.mjs`) resolves each leg against the
 * record and then composes here, and `recomputePair` resolves each leg from the case file's facts and composes here, so
 * a grade recomputes the same by construction (Publication §5C). Nothing here reads a store, writes, or throws on a
 * leg it cannot read: `case-checker` imports this file alone.
 *
 * EVERY `why` BELOW IS MEMBER-FACING (R28, D-269): no word of DEC-32 clause 1's family. */

import { TESTIMONY_GRADE } from "../record-grammar/grades.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { STRENGTH_AXES, DOCUMENT_AXES, DEPTH_BOUND, axisResult } from "./arithmetic.mjs";
import { DERIVED_KINDS, CAPTURE_ONLY_KINDS } from "./legs.mjs";

/** @import { Axis, Grade, Member, AxisAnswer, AnotherGroups } from "./arithmetic.mjs" */
/** @import { LegKind } from "./legs.mjs" */

/**
 * A leg of one basis as the walk composes it (R1–R5): its place, its target, its role, the grade it states, the axis
 * that grade is on, where the grade came from and the ground it belongs to (null for the unlabelled necessary part).
 * @typedef {Object} Leg
 * @property {unknown} [ord] the leg's place in its basis
 * @property {unknown} [target_id] the leg's target
 * @property {unknown} [role] the leg's role (`supports`, `cuts_against`, …)
 * @property {string | null} [grade] the grade it states, or null
 * @property {unknown} [grade_axis] the axis that grade is on, or null
 * @property {unknown} [grade_source] where the grade came from (`hunch` is inert, R5), or null
 * @property {unknown} [ground] its ground label (R4), or null
 */
/**
 * A per-axis record: one entry for each axis of `STRENGTH_AXES`.
 * @template T
 * @typedef {Record<Axis, T>} PerAxis
 */
/**
 * One level's pair (R1–R5): each axis of `STRENGTH_AXES` answered by `axisResult`, never combined.
 * @typedef {Readonly<Record<Axis, AxisAnswer>>} LevelPair
 */
/**
 * A target's answer as a leg inherits it (R2, R33): per axis, an axis answer, a letter, or `{state, grade}`; anything
 * else on an axis is unrated (`axisAnswerOf`).
 * @typedef {{ readonly capture?: unknown, readonly connection?: unknown, readonly testimony?: unknown }} InheritedPair
 */
/**
 * A stated letter bounded by what the record earns (R1), or a testimony letter read at what testimony is worth.
 * @typedef {Object} Capped
 * @property {Grade | null} grade the letter it counts at; null is unknown (R37)
 * @property {string} why the sentence naming why
 */
/**
 * An inheriting leg's target answer (R2, R33).
 * @typedef {Object} Inherited
 * @property {InheritedPair | null | undefined} pair the target's answer, per axis
 * @property {unknown} [from] the inquiry or finding it carries; absent is the leg's target
 * @property {AnotherGroups} [another_groups] R33: another group's finding, named with its group, case and edition
 * @property {undefined} [stopped] never set: the target's answer was read
 * @property {undefined} [unknown] never set
 */
/**
 * A leg the walk could not finish (R2, R33, R36–R38), and why.
 * @typedef {Object} Stopped
 * @property {string} stopped the sentence naming why
 * @property {boolean} [unknown] stopped by something other than the depth bound
 * @property {undefined} [pair] never set
 * @property {undefined} [from] never set
 * @property {undefined} [another_groups] never set
 * @property {undefined} [grade] never set
 * @property {undefined} [why] never set
 */
/**
 * A derived leg's capture grade (R36, R38).
 * @typedef {Object} Derived
 * @property {Grade | null} [grade] the grade it derives; absent or null is inert
 * @property {unknown} [why] the sentence naming how, or null
 * @property {undefined} [stopped] never set: the derivation finished
 */
/**
 * R29: an observation credited anonymously, and whether something independent in the same basis bears it out.
 * @typedef {Object} AnonymousTestimony
 * @property {"testimony"} kind an anonymous observation
 * @property {string} level the credit level stated for it (`group` or `project`)
 * @property {boolean} corroborated whether something independent bears it out
 * @property {Corroboration[]} by the legs that bear it out
 */
/**
 * R34: a document one of whose captures is credited anonymously, and whether something independent bears it out.
 * @typedef {Object} AnonymousEvidence
 * @property {"evidence"} kind an attested capture
 * @property {string} level the credit level stated for the capture (`group` or `project`)
 * @property {string} capture the capture SHA-256 credited anonymously
 * @property {boolean} corroborated whether something independent bears it out
 * @property {Corroboration[]} by the legs that bear it out
 */
/** A leg that bears an anonymous one out (R29, R34). @typedef {{ord: unknown, target_id: unknown}} Corroboration */
/** R29, R34: one leg credited anonymously. @typedef {AnonymousTestimony | AnonymousEvidence} Anonymous */
/**
 * What `levelPair` resolves a level's legs by (R1–R5, R29, R33, R34, R36–R38, R42).
 * @template {Leg} L
 * @typedef {Object} LevelOptions
 * @property {(leg: L) => LegKind} kindOf the leg's kind, one of `LEG_KINDS`
 * @property {(leg: L, stated: unknown) => Capped | null} [capCapture] a stated capture letter bounded by what the record
 *   earns (R1), or null when it stands; absent is none
 * @property {(leg: L) => Inherited | Stopped | null | undefined} inherit an inheriting leg's target answer, or why the walk
 *   could not finish it; nothing is unknown
 * @property {(leg: L) => Derived | Stopped | null | undefined} [derive] a calculation's or occurrence's capture grade, or
 *   why it is undetermined; absent or nothing is unknown
 * @property {Map<number, Anonymous>} [anonymous] each leg credited anonymously, by its index (R29, R34); absent is none
 * @property {number} [bound] the depth bound stated in the answer; absent is `DEPTH_BOUND`
 * @property {boolean} [cuttingFolds] R42: true counts a leg that cuts against the finding, as the versions before
 *   `bio-grading/4` did; absent is false
 */
/**
 * What `anonymityOf` reads of each leg (R29, R30, R34).
 * @template {Leg} L
 * @typedef {Object} AnonymityFacts
 * @property {(leg: L) => LegKind} kindOf the leg's kind, one of `LEG_KINDS`
 * @property {(leg: L) => unknown} ownGrade the grade the walk would count on its own axis, or null
 * @property {(leg: L) => Origins | null | undefined} originsOf its target's origins, or nothing when not known
 * @property {(leg: L) => unknown} authorOf its author's key, or null when not known (never answered)
 * @property {(leg: L) => readonly string[] | null | undefined} capturesOf the capture SHA-256s its target holds
 * @property {(leg: L) => boolean} seen whether it may bear anything out (R30)
 */
/**
 * A target's origins (R12, R30): the keys it shares with another, and whether the list is complete.
 * @typedef {Object} Origins
 * @property {ReadonlySet<string>} set the origin keys
 * @property {boolean} complete false when the list was cut at R12's limit
 */
/**
 * R29, R34: the levels a caller gave, observation id or capture SHA-256 to a level of `CREDIT_LEVELS`.
 * @typedef {Readonly<Record<string, string>>} Levels
 */
/**
 * An inherited axis as the arithmetic reads it (`axisAnswerOf`): every member of the answer it was given (its `detail`,
 * `undetermined_at` and `weakest` read here), with its `state` (`graded`, `unrated` or `undetermined`) and its `grade`
 * (null when not graded) settled.
 * @typedef {{readonly [member: string]: unknown, state: string, grade: Grade | null}} AxisRead
 */
/** A value a caller hands in as an object, read by its members. @typedef {{readonly [member: string]: unknown}} Given */
/** A value a caller hands in as a list. @typedef {readonly unknown[]} GivenList */
/** One entry of a caller's levels that names a level of `CREDIT_LEVELS`. @typedef {[string, string]} LevelEntry */
/**
 * R32: the arguments of `recomputePair`, as a case file states them; any of them may be absent or of any shape.
 * @typedef {Object} RecomputeArgs
 * @property {unknown} [legs] each leg's facts
 * @property {unknown} [levels] R29's map of observation id or capture SHA-256 to level
 * @property {unknown} [version] the grading method version to recompute at
 */
/**
 * R32: the pair recomputed from a case file's facts.
 * @typedef {Object} RecomputedPair
 * @property {true} ok
 * @property {string} version the version it was recomputed at
 * @property {number} depth_bound the depth bound of the walk (R2)
 * @property {AxisAnswer} capture the capture axis
 * @property {AxisAnswer} connection the connection axis
 * @property {AxisAnswer} testimony the testimony axis
 * @property {number} hunches_left_out how many hunch legs it left out (R5)
 * @property {Levels} [levels] the levels it applied (R29), when any were given
 */
/**
 * R32: a version this module never published.
 * @typedef {Object} UnknownMethodVersion
 * @property {false} ok
 * @property {"UNKNOWN_METHOD_VERSION"} reason
 * @property {string | null} version the version asked, cut to 80 characters, or null when not a string
 * @property {string[]} versions every version this module has published
 * @property {string} detail the sentence naming why
 */
/**
 * R32: a recomputation that failed, with its error's words.
 * @typedef {Object} RecomputeFailed
 * @property {false} ok
 * @property {"RECOMPUTE_FAILED"} reason
 * @property {string} version the version it was recomputing at
 * @property {string} detail the error's words, cut to 200 characters
 */
/** @typedef {RecomputedPair | UnknownMethodVersion | RecomputeFailed} RecomputeAnswer */
/**
 * One leg's facts as `recomputePair` reads them from a case file (R32): a `Leg`, and what the case file states of it.
 * @typedef {Object} FactLeg
 * @property {number} ord the leg's place, or its position when the file states none
 * @property {string} target_id its target
 * @property {LegKind} kind its kind
 * @property {string} role its role
 * @property {Grade | null} grade its target's recorded grade, or null
 * @property {string | null} grade_axis the axis of that grade, or null
 * @property {string | null} grade_source where the grade came from, or null
 * @property {string | null} ground its ground label, or null
 * @property {InheritedPair | null} answer the answer it inherits (R2, R33), or null
 * @property {AnotherGroups | null} another_groups R33: another group's finding, or null
 * @property {string[] | null} origins its origin keys (R29, R34), or null when not stated
 * @property {boolean} origins_complete whether those keys are complete
 * @property {string[]} captures the capture SHA-256s its target holds
 * @property {string | null} author_key its author's opaque key, or null
 * @property {string | null} undetermined why its derivation or text is unknown (R36–R38), or null
 */

/* What a caller hands in as an object (`unknown` until here), read by its members (ARCH, R2 case (4)): any object,
   arrays included, as `v && typeof v === "object"` reads it. */
/** @param {unknown} v @returns {v is Given} */
const isObject = (v) => !!v && typeof v === "object";
/** @param {unknown} v @returns {v is GivenList} */
const isList = (v) => Array.isArray(v);
/* Whether a value is one of this module's own lists' entries. */
/** @template T @param {readonly T[]} list @param {unknown} v @returns {v is T} */
const isIn = (list, v) => /** @type {readonly unknown[]} */ (list).includes(v);
/* An axis's entry of a per-axis record. Every axis of `STRENGTH_AXES` has one, so a missing one is a fault, thrown
   as reading one would. */
/** @template T @param {Readonly<PerAxis<T>>} rec @param {Axis} axis @returns {T} */
function onAxis(rec, axis) {
  const got = rec[axis];
  if (got === undefined) throw new TypeError(`no entry for the axis ${axis}`);
  return got;
}
/** @returns {PerAxis<Member[]>} */
const perAxis = () => ({ capture: [], connection: [], testimony: [] });

/** R31: the version of the grading arithmetic of R1–R5, R29, R30 (with R33's and R34's arms, as built in T28, and since
 *  T33 the calculation, standard and occurrence legs of R36–R38). It changes whenever any of them changes, and whenever
 *  the words of the method do (T51-54: "team" for the group that holds the case); a case states it (`case-grammar` R11)
 *  and a checker recomputes at it. */
/** @type {string} */
export const GRADING_METHOD_VERSION = "bio-grading/4";
/* The version T28 published: R1–R5, R29–R34, with no calculation, standard or occurrence leg. */
const V1 = "bio-grading/1";
/* The version T33 published: V1 with the calculation, standard and occurrence legs; its words say "group". */
const V2 = "bio-grading/2";
/* The version T51-54 published: V2 with the team named "team". */
const V3 = "bio-grading/3";
/** R32: every version this module has published, oldest first; `recomputePair` answers for each. */
/** @type {readonly string[]} */
export const GRADING_METHOD_VERSIONS = Object.freeze([V1, V2, V3, GRADING_METHOD_VERSION]);
/* R42 (K4213): the versions published before a cutting leg was kept out of the parts. Their arithmetic still counts it,
   so `recomputePair` at these versions counts it, as the version was published to. */
/** @type {readonly string[]} */
const BEFORE_CUTTING_LEGS = Object.freeze([V1, V2, V3]);

/** R29 (DEC-102): the credit levels a caller may state; the first two credit anonymously. */
/** @type {readonly string[]} */
export const CREDIT_LEVELS = Object.freeze(["group", "project", "cover", "name"]);
/** @type {readonly string[]} */
export const ANONYMOUS_LEVELS = Object.freeze(["group", "project"]);
/** @type {readonly string[]} */
export const NAMED_LEVELS = Object.freeze(["cover", "name"]);

/* R5: the sentence a hunch leg is named with, on every path. */
/** @type {string} */
export const HUNCH_WHY = word("strength.hunch_why");
/* R29: the sentence an anonymous observation nothing independent stands beside is named with. It names no author. */
/** @type {string} */
export const UNCORROBORATED_WHY = word("strength.uncorroborated_why");
/* R34: the same for a document whose off-the-record capture a member attests anonymously. It names no member. */
/** @type {string} */
export const UNCORROBORATED_EVIDENCE_WHY = word("strength.uncorroborated_evidence_why");

/** R29, R34: the levels a caller gave, as a frozen map of observation id or capture SHA-256 → level, keeping only the
 *  entries naming a level of `CREDIT_LEVELS`; null when none was given (not an object), which is today's answer.
 * @param {unknown} levels the levels as the caller gave them
 * @returns {Levels | null} */
export function levelsGiven(levels) {
  if (!isObject(levels) || Array.isArray(levels)) return null;
  return Object.freeze(Object.fromEntries(Object.entries(levels).filter(isLevelEntry)));
}
/** @param {[string, unknown]} entry @returns {entry is LevelEntry} */
function isLevelEntry(entry) {
  const [id, lv] = entry;
  return !!id && isIn(CREDIT_LEVELS, lv);
}

/** @type {readonly LegKind[]} */
const LEG_KINDS_V1 = Object.freeze(["document", "observation", "inquiry", "imported"]);
/** @type {readonly LegKind[]} */
const LEG_KINDS = Object.freeze([...LEG_KINDS_V1, ...CAPTURE_ONLY_KINDS]);
/* A leg that inherits an answer (R2, R33): the target is a question or another group's finding, not a document. */
/** @param {string} kind a leg's kind @returns {boolean} */
export const inheritsAnswer = (kind) => kind === "inquiry" || kind === "imported";

/* An inherited axis as the arithmetic reads it: an axis answer, or (R33) the per-axis pair an accepted edition
   publishes, a letter or `{state, grade}`. Absent or unreadable is unrated: an edition that publishes nothing on an
   axis is never stronger there than nothing (DEC-96 item 1). Each setting below writes a member the answer already
   holds, or appends it, as the spread before it did. */
/** @param {unknown} a an inherited axis, as it was given @returns {AxisRead} */
export function axisAnswerOf(a) {
  if (typeof a === "string") return GRADE_LETTERS.has(a) ? { state: "graded", grade: a } : { state: "unrated", grade: null };
  if (!isObject(a)) return { state: "unrated", grade: null };
  if (a.state === "undetermined") return { ...a, state: a.state, grade: null };
  const grade = a.grade;
  if (typeof grade === "string" && GRADE_LETTERS.has(grade)) return { ...a, state: "graded", grade };
  return { ...a, state: "unrated", grade: null };
}
/** @type {ReadonlySet<string>} */
const GRADE_LETTERS = new Set(["A", "B", "C", "D"]);
/* An unfinished member's `unknown` flag, read as `e.unknown` reads it: a TypeError on null or undefined, as that is. */
/** @param {unknown} e @returns {unknown} */
const unknownFlag = (e) => {
  if (e === null || e === undefined) throw new TypeError(`Cannot read properties of ${e} (reading 'unknown')`);
  return typeof e === "object" && "unknown" in e ? e.unknown : undefined;
};
/* The actual leg an inherited weakest names, read as `w ? (w.through || w.target_id) : null` reads it. */
/** @param {unknown} w @returns {unknown} */
const throughOf = (w) => {
  if (!w) return null;
  if (typeof w !== "object") return undefined;
  return ("through" in w ? w.through : undefined) || ("target_id" in w ? w.target_id : undefined);
};

/** ONE LEVEL OF THE WALK (R1–R5, R29, R33, R34): each leg a member of the axis its grade names, each inheriting leg
 *  contributing its target's answer per axis, never crossed. `legs` are `{ord, target_id, role, grade, grade_axis,
 *  grade_source, ground}`; `opts`:
 *    kindOf(leg)            one of `LEG_KINDS`
 *    capCapture(leg, stated) `{grade, why}` bounding a stated capture letter by what the record earns (R1), or null
 *    inherit(leg)           for an inheriting leg: `{pair, from, another_groups?, through?}` (the target's answer) or
 *                           `{stopped: why, unknown?}` (the walk could not finish it, R2, R33)
 *    derive(leg)            for a calculation or occurrence leg (R36, R38): `{grade, why}` on the capture axis, or
 *                           `{stopped: why}` when its derivation is undetermined
 *    anonymous              Map of leg index → `{corroborated, kind}` (R29, R34)
 *    bound                  the depth bound stated in the answer
 *    cuttingFolds           R42: true to count a leg that cuts against the finding as the versions before
 *                           `bio-grading/4` did; false (the default) to keep it out of the parts and report it beside them
 *  Answers `{capture, connection, testimony}`, each `axisResult`.
 * @template {Leg} L
 * @param {string} bundleId the inquiry whose basis holds the legs
 * @param {readonly L[]} legs the level's legs
 * @param {LevelOptions<L>} opts how each leg is resolved
 * @returns {LevelPair} */
export function levelPair(bundleId, legs, { kindOf, capCapture = () => null, inherit, derive = () => null,
                                             anonymous = new Map(/** @type {Array<[number, Anonymous]>} */ ([])), bound = DEPTH_BOUND, cuttingFolds = false }) {
  const members = perAxis();
  const exhausted = perAxis();
  /* R42 (K4213): a leg that cuts against the finding is in no part; its members and undetermined entries are kept here,
     and reported beside the axis, unless `cuttingFolds` (the versions before `bio-grading/4`) counts it as it did. */
  const cut = { members: perAxis(), exhausted: perAxis() };
  for (const [i, leg] of legs.entries()) {
    const kind = kindOf(leg);
    const inherits = inheritsAnswer(kind);
    const pool = !cuttingFolds && leg.role === "cuts_against" ? cut : { members, exhausted };
    /* REC-42: the leg's ground travels on every member it produces, its own and the pair it inherits. */
    /** @type {Member} */
    const site = { bundle_id: bundleId, ord: leg.ord, target_id: leg.target_id,
                   role: leg.role, grade_source: leg.grade_source ?? null, ground: leg.ground ?? null };
    /* R5: a hunch contributes nothing on any axis, whatever it states, and inherits nothing either. */
    const hunch = leg.grade_source === "hunch";
    const anon = anonymous.get(i);
    /* R36–R38: a calculation, a held standard or a duty occurrence counts on the capture axis only. */
    if (CAPTURE_ONLY_KINDS.includes(kind)) {
      captureOnly(leg, kind, site, hunch, { capCapture, derive }, pool.members, pool.exhausted);
      continue;
    }
    for (const axis of STRENGTH_AXES) {
      const isOnAxis = leg.grade_axis === axis;
      /* DEC-21: capture and testimony range over documents, so a grade on either authored on a leg to a question (or to
         another group's finding) has no referent; history is append-only, so it is named rather than thrown. */
      const noReferent = DOCUMENT_AXES.includes(axis) && inherits;
      if (noReferent && !isOnAxis) continue;
      if (hunch) { onAxis(pool.members, axis).push({ ...site, via: "leg", grade: null, why: HUNCH_WHY }); continue; }
      /* R29, R34: an anonymous leg nothing independent bears out is inert on its own axis, as R3's ungraded member. */
      if (isOnAxis && anon && !anon.corroborated) {
        onAxis(pool.members, axis).push({ ...site, via: "leg", grade: null,
                             why: anon.kind === "evidence" ? UNCORROBORATED_EVIDENCE_WHY : UNCORROBORATED_WHY });
        continue;
      }
      const stated = isOnAxis && !noReferent ? (leg.grade ?? null) : null;
      /* R1: a capture letter is capped by what its target earns, never raised. MK-2: a testimony leg is read at the
         one letter testimony is worth, which can only lower it. */
      const resolved = axis === "capture" && stated != null ? capCapture(leg, stated)
        : axis === "testimony" && stated != null && stated !== TESTIMONY_GRADE
        ? { grade: TESTIMONY_GRADE,
            why: word("strength.why.leg_carries_testimony", { stated, testimony_grade: TESTIMONY_GRADE }) }
        : null;
      onAxis(pool.members, axis).push({ ...site, via: "leg",
        grade: resolved ? resolved.grade : stated,
        why: noReferent
          ? word(kind === "imported" ? "strength.why.target_group_finding" : "strength.why.target_inquiry_document", { axis })
          : leg.grade == null ? word("strength.why.leg_carries_grade")
          : resolved && resolved.why ? resolved.why
          : isOnAxis ? null
          : axis === "capture" && leg.grade_axis === "testimony" ? word("strength.why.leg_rests_member")
          : gradeAxisWhy(leg) });
    }
    if (!inherits || hunch) continue;
    /* R2, R33: the target's own answer, per axis, never crossed. The weakest leg it names travels up with it. */
    const got = inherit(leg) || { stopped: word("strength.stopped.establishes_leg_rests"), unknown: true };
    if (got.stopped) {
      for (const axis of STRENGTH_AXES) {
        /** @type {Member} */
        const m = { ...site, via: "inherited", grade: null, why: got.stopped };
        if (got.unknown) m.unknown = true;
        onAxis(pool.exhausted, axis).push(m);
      }
      continue;
    }
    const via = kind === "imported" ? "imported" : "inherited";
    for (const axis of STRENGTH_AXES) {
      const s = axisAnswerOf(got.pair ? got.pair[axis] : null);
      const from = got.from ?? leg.target_id;
      if (s.state === "undetermined") {
        const at = s.undetermined_at;
        const allUnknown = isList(at) && at.length && at.every(unknownFlag);
        /** @type {Member} */
        const m = { ...site, via, grade: null };
        if (got.another_groups) m.another_groups = got.another_groups;
        m.why = got.another_groups
            ? word("strength.why.edition_publishes_undetermined", { another_groups: anotherGroupsWords(got.another_groups), axis })
            : word("strength.why.undetermined", { from, axis, unknown: s.detail ?? word("strength.why.lies_unknown") });
        if (got.another_groups || allUnknown) m.unknown = true;
        onAxis(pool.exhausted, axis).push(m);
        continue;
      }
      /** @type {Member} */
      const m = { ...site, via, grade: s.grade,
        inherited_from: from };
      if (got.another_groups) m.another_groups = got.another_groups;
      /* The actual leg, however deep: a weakest that was itself inherited already names it. R33: nothing past
         another group's finding is walked, so it names no leg below. */
      m.through = got.another_groups ? null : throughOf(s.weakest);
      m.why = got.another_groups
          ? (s.grade == null
              ? word("strength.why.edition_publishes_grade", { another_groups: anotherGroupsWords(got.another_groups), axis })
              : word("strength.why.counted_grade_accepted", { another_groups: anotherGroupsWords(got.another_groups) }))
          : s.grade == null ? word("strength.why.unrated_load_bearing", { from, axis }) : null;
      onAxis(pool.members, axis).push(m);
    }
  }
  /** @param {Axis} axis @returns {AxisAnswer} */
  const result = (axis) => axisResult(axis, onAxis(members, axis), onAxis(exhausted, axis), bound,
    [...onAxis(cut.members, axis), ...onAxis(cut.exhausted, axis)]);
  /* Each axis of `STRENGTH_AXES`, in its order. */
  return { capture: result("capture"), connection: result("connection"), testimony: result("testimony") };
}

/* The sentence for a graded leg that counts on another axis than the one asked about; a leg that states no axis at all
   (a grade with no axis) is named for that, which R9 says is inert, rather than for an axis called "null". */
/** @param {Leg} leg @returns {string} */
const gradeAxisWhy = (leg) => leg.grade_axis
  ? word("strength.why.leg_grade_axis", { grade_axis: leg.grade_axis })
  : word("strength.inert.leg_states_axis");

/* R36–R38: one capture-only leg's members. A calculation or an occurrence carries no grade of its own: the walk
   derives it (`derive`), or names why it cannot (undetermined, unknown rather than low). A held standard's stated capture
   grade is bounded by what its captured text earns, and a text the record does not hold leaves it undetermined (R37). On
   connection and testimony it is named and not counted. */
/**
 * @template {Leg} L
 * @param {L} leg @param {LegKind} kind @param {Member} site @param {boolean} hunch
 * @param {{capCapture: (leg: L, stated: unknown) => Capped | null,
 *          derive: (leg: L) => Derived | Stopped | null | undefined}} resolve
 * @param {PerAxis<Member[]>} members @param {PerAxis<Member[]>} exhausted
 * @returns {void} */
function captureOnly(leg, kind, site, hunch, { capCapture, derive }, members, exhausted) {
  const derived = DERIVED_KINDS.includes(kind);
  for (const axis of STRENGTH_AXES) {
    if (hunch) { onAxis(members, axis).push({ ...site, via: "leg", grade: null, why: HUNCH_WHY }); continue; }
    if (axis !== "capture") {
      onAxis(members, axis).push({ ...site, via: derived ? "derived" : "leg", grade: null,
        why: !derived && leg.grade_axis === axis && leg.grade != null
          ? word("strength.why.target_held_standard", { axis })
          : word("strength.why.leg_counts_capture") });
      continue;
    }
    if (derived) {
      const d = derive(leg) || { stopped: word("strength.stopped.establishes_leg_rests") };
      if (d.stopped) onAxis(exhausted, "capture").push({ ...site, via: "derived", grade: null, why: d.stopped, unknown: true });
      else onAxis(members, "capture").push({ ...site, via: "derived", grade: d.grade ?? null, why: d.why ?? null });
      continue;
    }
    const stated = leg.grade_axis === "capture" ? (leg.grade ?? null) : null;
    if (stated == null) {
      onAxis(members, "capture").push({ ...site, via: "leg", grade: null,
        why: leg.grade == null ? word("strength.why.leg_carries_grade") : gradeAxisWhy(leg) });
      continue;
    }
    const capped = capCapture(leg, stated);
    if (capped && capped.grade == null)
      onAxis(exhausted, "capture").push({ ...site, via: "leg", grade: null, why: capped.why, unknown: true });
    else onAxis(members, "capture").push({ ...site, via: "leg", grade: capped ? capped.grade : stated, why: capped ? capped.why : null });
  }
}

/* R33 (DEC-92): another group's finding named with its group, case and edition. The words are the UX stream's; until it
   gives them, this plain sentence. The finding's own id, which is that group's and looks like one of this record's, is
   carried in `another_groups.finding` and never in the sentence, so R6's sweep of record ids cannot mistake it. */
/** @param {AnotherGroups} g another group's finding @returns {string} the sentence naming it */
export function anotherGroupsWords(g) {
  return word("strength.text.leg_rests_group", {
    stated: g.case ?? localize("strength.method.not_stated", "(not stated)"),
    stated2: g.edition ?? localize("strength.method.not_stated", "(not stated)"),
    group: g.group ?? localize("strength.method.that_team", "that team") });
}

/** R29, R30, R34 (DEC-102 items 1, 2; DEC-119 (3)): for each leg of ONE basis credited anonymously, keyed by its
 *  position in `legs`, whether something independent in the same basis bears it out, and what. A leg is credited
 *  anonymously when it is a testimony leg on an observation `levels` states at `group` or `project` (R29), or a capture
 *  or connection leg on a document one of whose captures `levels` states at those levels (R34). What bears it out is a
 *  counted leg on a document (not an observation, not a question, not another group's finding) that is not itself
 *  credited anonymously, or, for an anonymous observation only, a counted testimony leg on an observation stated at
 *  `cover` or `name` that another member authored; in either case sharing no origin with it (R12). An origin list cut
 *  at R12's limit, or an author not known, bears nothing out. `f`:
 *    kindOf(leg)  one of `LEG_KINDS`;  ownGrade(leg)  the grade the walk would count on its own axis, or null;
 *    originsOf(leg) `{set, complete}`;  authorOf(leg)  an author's key or null (never answered);
 *    capturesOf(leg) the capture SHA-256s its target holds;  seen(leg)  whether it may bear anything out (R30).
 *  Answers Map index → `{kind: "testimony"|"evidence", level, capture?, corroborated, by: [{ord, target_id}]}`.
 * @template {Leg} L
 * @param {readonly L[]} legs the legs of one basis
 * @param {Levels | null} levels R29's map, or null when none was given
 * @param {AnonymityFacts<L>} f what is read of each leg
 * @returns {Map<number, Anonymous>} */
export function anonymityOf(legs, levels, f) {
  const out = new Map(/** @type {Array<[number, Anonymous]>} */ ([]));
  if (!levels) return out;
  /** @param {unknown} k */
  const levelOf = (k) => (typeof k === "string" && Object.hasOwn(levels, k) ? levels[k] : null);
  /** @param {L} l */
  const onDocument = (l) => typeof l.target_id === "string" && l.target_id
    && ["document", "observation"].includes(f.kindOf(l));
  /** @type {Array<{kind: "testimony", level: string} | {kind: "evidence", level: string, capture: string} | null>} */
  const judged = legs.map((l) => {
    if (!onDocument(l)) return null;
    if (l.grade_axis === "testimony") {
      const level = levelOf(l.target_id);
      return isIn(ANONYMOUS_LEVELS, level) ? { kind: "testimony", level } : null;
    }
    if (l.grade_axis !== "capture" && l.grade_axis !== "connection") return null;
    if (f.kindOf(l) === "observation") return null;
    const sha = (f.capturesOf(l) || []).find((c) => isIn(ANONYMOUS_LEVELS, levelOf(c)));
    /* The capture found is one whose level is anonymous, so its level is that level. */
    const level = sha ? levelOf(sha) : null;
    return sha && isIn(ANONYMOUS_LEVELS, level) ? { kind: "evidence", level, capture: sha } : null;
  });
  /** @param {L} a @param {L} b */
  const independent = (a, b) => {
    const x = f.originsOf(a), y = f.originsOf(b);
    return !!(x && y && x.complete && y.complete) && ![...x.set].some((o) => y.set.has(o));
  };
  legs.forEach((leg, i) => {
    const j0 = judged[i];
    if (!j0) return;
    /** @type {Corroboration[]} */
    const by = [];
    legs.forEach((other, j) => {
      if (j === i || judged[j] || !onDocument(other) || !f.seen(other)) return;
      if (f.ownGrade(other) == null) return;
      /** @type {boolean} */
      let bears;
      if (other.grade_axis === "testimony") {
        const a = f.authorOf(leg), b = f.authorOf(other);
        bears = j0.kind === "testimony" && isIn(NAMED_LEVELS, levelOf(other.target_id)) && a != null && b != null && a !== b;
      } else {
        bears = f.kindOf(other) !== "observation";
      }
      if (bears && independent(leg, other)) by.push({ ord: other.ord, target_id: other.target_id });
    });
    out.set(i, { ...j0, corroborated: by.length > 0, by });
  });
  return out;
}

/* ============================================================ the method in words (R31) */

/** R31 (DEC-124; K1365 (1)): the product's name when a caller gives none. The name is not part of the method: the
 *  same version under either name is the same method, and only the first line names it. */
/** @type {string} */
export const PRODUCT_NAME = "Civicsmith";

/* Each version's words, as a function of the product's name. With "CivicOS" a version answers, byte for byte, the
   words it answered before T31 (a `bio-case-document/6` edition re-renders identically, `case-grammar` R14). */
/** @param {string} product @param {string} version @param {string} [team] @returns {string[]} */
const V1_LINES = (product, version, team = "group") => [
    `How ${product} grades a finding (method ${version}).`,
    "",
    "1. Two strengths, never one. A finding has a capture strength (how faithfully the documents it rests on were "
      + "taken in) and a connection strength (how firmly they are tied to what the finding is about), with testimony "
      + "(a member's own firsthand account) graded beside them. Each is worked out on its own, from the legs graded "
      + "for it, and they are never combined into one figure. Grades run from A, the strongest, to D.",
    "2. Which legs count. A leg counts only for the strength its grade names. A capture grade is never above what the "
      + "record holds for that document; a testimony grade is always D. A leg with no grade, or one marked as a hunch, "
      + "is listed and counts for nothing: it never lowers or raises a strength. A capture or testimony grade written "
      + `on a leg to another question, or to another ${team}'s finding, has nothing to grade and is listed, not counted.`,
    "3. Questions resting on questions. A leg to another question contributes that question's own strengths, worked "
      + "out the same way, up to six steps down. Past six steps, or where that question's strength is not known, the "
      + "strength is stated as undetermined: unknown, not low.",
    `4. Another ${team}'s work. A leg to a finding of another ${team}'s case that this ${team} has accepted contributes the `
      + "strengths that accepted edition published for that finding, never more, and nothing below it is followed. If "
      + "that finding cannot be read, the strength is undetermined. Withdrawing the acceptance later changes no grade.",
    "5. Sets of reasons. Legs the author did not sort into sets of reasons are all needed together, so they are only "
      + "as strong as the weakest of them. A set of reasons is only as strong as the weakest leg in it. Where the "
      + "author named several sets that each carry the finding on their own, the strongest set is what counts. The "
      + "strength is then the weaker of the legs needed by every set and that strongest set.",
    "6. When a strength is undetermined. A strength is undetermined only when something it needs is unknown: one of "
      + "the legs every set needs, or every set at once. A set that is unknown beside a known one could only be "
      + "stronger, and is named. A strength with no counted leg is unrated, and says it rests on nothing established.",
    `7. Anonymous testimony and evidence. Testimony from a member credited only to the ${team} or the project, and `
      + "material from an unnamed source that such a member attests, counts only when something independent beside it "
      + "bears it out; otherwise it is listed and counts for nothing. What bears it out is a counted leg on a document "
      + "that shares no origin with it (not the same document, not the same capture, not the same web address) and is "
      + "not itself credited anonymously; for anonymous testimony, also a member's testimony credited by cover name or "
      + "real name, by another member, sharing no origin with it. Testimony or material credited by cover name or real "
      + "name is graded as usual.",
    "8. What is named. Each strength names the leg that sets it, and every leg that does not count, with the reason. "
      + "It also states how many hunches it left out.",
  ];
/* Version 2 (T33): version 1's rules, unchanged, and the three legs whose capture strength is worked out from what they
   rest on. Inserted before "What is named", which stays last. */
/** @type {string[]} */
const V2_LEGS = [
  "8. Calculations, held standards and obligations. A leg to a calculation counts for the capture strength only, at the "
    + "weakest of its inputs' capture strengths, each no stronger than where it came from: a figure quoted from a "
    + "document by that passage, a money figure by its own grade, a table by its source, another calculation by its own "
    + "capture strength. The arithmetic of the recipe never weakens it. A value typed in with no captured source is "
    + "testimony, D. A value another program computed is unknown until that program's agreement has been measured. The "
    + "method is stated beside the grade and is not graded. A calculation whose result is not accepted, or an input "
    + "that cannot be read, makes the strength undetermined.",
  "9. A leg to a held standard counts for the capture strength only, no stronger than the record holds for the text of "
    + "that standard at the version cited; if the record holds no text at that version, the strength is undetermined.",
  "10. A leg to one occurrence of an obligation counts for the capture strength only, at the weaker of the text of the "
    + "rule in force and the record of the date that started it. Whether it was met, late or overdue is stated beside "
    + "the grade and never changes it. Where any part of how it was worked out is unknown, the strength is undetermined.",
];
/* Version 3 (T51-54): version 2's words with the team named "team" wherever the words name the group that holds a case
   (the credit level's code is still "group"; the words are the member's). Version 2 and version 1 keep their words. */
/** @param {string[]} lines @param {string[]} [more] @returns {string} */
const withLegs = (lines, more = []) => {
  const last = lines.pop();
  /* Every version's words have lines; none is empty. */
  if (last === undefined) throw new TypeError("a version's words have no lines");
  const named = last.replace(/^8\. /, `${11 + more.length}. `);
  return [...lines, ...V2_LEGS, ...more, named].join("\n");
};
/* Version 4 (K4213, R42): version 3's words, and the rule that a leg which cuts against the finding is no part of any
   set of reasons and is listed with its own strength. Inserted after the three legs, before "What is named". */
/** @type {string} */
const V4_CUTTING = "11. Legs that cut against the finding. A leg that cuts against the finding is not one of the sets of "
  + "reasons that carry it, and is never counted toward its strength. It is listed beside the strength, with the strength "
  + "it has on its own, worked out the same way as any other leg's.";
/** @type {Readonly<Record<string, (product: string) => string>>} */
const METHOD_TEXT = Object.freeze({
  [V1]: (product) => V1_LINES(product, V1).join("\n"),
  [V2]: (product) => withLegs(V1_LINES(product, V2)),
  [V3]: (product) => withLegs(V1_LINES(product, V3, "team")),
  [GRADING_METHOD_VERSION]: (product) => withLegs(V1_LINES(product, GRADING_METHOD_VERSION, "team"), [V4_CUTTING]),
});

/** R31: the method of `version` in plain words, complete enough to recompute a grade by hand, naming the product by
 *  `product` (a non-blank string, used as given), else `PRODUCT_NAME`; null for a version this module never published.
 *  Pure; never throws.
 * @param {unknown} version the grading method version
 * @param {unknown} [product] the product's name; absent, blank or not a string is `PRODUCT_NAME`
 * @returns {string | null} */
export function gradingMethodText(version, product = PRODUCT_NAME) {
  const text = typeof version === "string" && Object.hasOwn(METHOD_TEXT, version) ? METHOD_TEXT[version] : undefined;
  if (!text) return null;
  return text(typeof product === "string" && product.trim() ? product : PRODUCT_NAME);
}

/* ============================================================ recomputation from a case file's facts (R32) */

/* One leg's facts as the walk's leg: `{target, kind, role, grade, grade_axis, grade_source, ground, answer?, origins?,
   origins_complete?, captures?, author_key?}`. Anything else is dropped; nothing is read from elsewhere. */
/** @param {unknown} l one leg's facts @param {number} k its position @param {readonly LegKind[]} [kinds] @returns {FactLeg} */
function factLeg(l, k, kinds = LEG_KINDS) {
  /** @type {Given} */
  const o = isObject(l) ? l : {};
  const target = typeof o.target === "string" ? o.target.trim() : "";
  /** @param {unknown} v */
  const s = (v) => (typeof v === "string" && v ? v : null);
  const kind = o.kind, ord = o.ord;
  return { ord: typeof ord === "number" && Number.isInteger(ord) ? ord : k, target_id: target,
           kind: isIn(kinds, kind) ? kind : "document",
           role: typeof o.role === "string" ? o.role : "",
           grade: s(o.grade), grade_axis: s(o.grade_axis), grade_source: s(o.grade_source),
           ground: typeof o.ground === "string" && o.ground.trim() ? o.ground.trim() : null,
           answer: isObject(o.answer) ? o.answer : null,
           another_groups: isObject(o.another_groups) ? o.another_groups : null,
           origins: isList(o.origins) ? o.origins.map((x) => String(x)) : null,
           origins_complete: o.origins_complete === true,
           captures: isList(o.captures) ? o.captures.map((x) => String(x)) : [],
           author_key: s(o.author_key),
           undetermined: s(o.undetermined) };
}

/** R32: the pair (R1–R5, R29, R30, R33, R34) from the facts a case file states for one finding, reading nothing else.
 *  Each leg gives its target's recorded grade, its axis, its grade source and its ground; a leg to a question gives that
 *  question's recorded `answer` (per axis), and a leg to another group's finding the `answer` its accepted edition
 *  publishes (`case-grammar` R16's `accepted_work:` row), with `another_groups` naming it. For R29 and R34, a leg
 *  gives `origins` (with `origins_complete`), `captures` and an opaque `author_key`; a fact not stated bears nothing
 *  out. `levels` is R29's map. Any version this module never published is `UNKNOWN_METHOD_VERSION`. Pure; writes
 *  nothing; never throws.
 * @param {RecomputeArgs} [args] the facts a case file states for one finding, and the version to recompute at
 * @returns {RecomputeAnswer} */
export function recomputePair({ legs = [], levels = null, version = null } = {}) {
  if (!isIn(GRADING_METHOD_VERSIONS, version))
    return { ok: false, reason: "UNKNOWN_METHOD_VERSION", version: typeof version === "string" ? version.slice(0, 80) : null,
             versions: [...GRADING_METHOD_VERSIONS],
             detail: localize("strength.method.this_grading_method_version_is_not",
                              "this grading method version is not one that has been published, so the grade cannot be recomputed by it") };
  try {
    const kinds = version === V1 ? LEG_KINDS_V1 : LEG_KINDS;
    const walkLegs = (isList(legs) ? legs : []).map((l, k) => factLeg(l, k, kinds));
    const lv = levelsGiven(levels);
    /** @param {FactLeg} l @returns {Grade | null} */
    const own = (l) => {
      if (l.grade_source === "hunch" || l.grade == null || !isIn(STRENGTH_AXES, l.grade_axis)) return null;
      if (l.kind !== "document" && l.kind !== "observation") return null;
      return l.grade_axis === "testimony" ? TESTIMONY_GRADE : l.grade;
    };
    const anonymous = anonymityOf(walkLegs, lv, {
      kindOf: (l) => l.kind, ownGrade: own,
      originsOf: (l) => (l.origins ? { set: new Set(l.origins), complete: l.origins_complete } : null),
      authorOf: (l) => l.author_key, capturesOf: (l) => l.captures, seen: () => true });
    const pair = levelPair("", walkLegs, {
      kindOf: (l) => l.kind,
      inherit: (l) => {
        if (!l.answer) return { stopped: word("strength.stopped.case_file_states"), unknown: true };
        /** @type {Inherited} */
        const got = { pair: l.answer, from: l.target_id };
        if (l.kind === "imported") got.another_groups = l.another_groups || {};
        return got;
      },
      /* R36–R38: a calculation's or an occurrence's capture grade as the case file states it, or why it is unknown;
         a standard's stated grade is already its ceiling's, and a stated reason is its unknown text (R37). */
      derive: (l) => {
        if (l.undetermined) return { stopped: l.undetermined };
        if (l.grade) return { grade: l.grade, why: word("strength.why.capture_strength_case") };
        return { stopped: word("strength.stopped.case_file_states_capture") };
      },
      capCapture: (l) => (l.kind === "standard" && l.undetermined ? { grade: null, why: l.undetermined } : null),
      anonymous, cuttingFolds: BEFORE_CUTTING_LEGS.includes(version) });
    /** @type {RecomputedPair} */
    const answer = { ok: true, version, depth_bound: DEPTH_BOUND,
             capture: onAxis(pair, "capture"), connection: onAxis(pair, "connection"), testimony: onAxis(pair, "testimony"),
             hunches_left_out: walkLegs.filter((l) => l.grade_source === "hunch").length };
    if (lv) answer.levels = lv;
    return answer;
  } catch (e) {
    /* Read only for its message (its own catch: ARCH's unknown-values decision, case 2). */
    const caught = /** @type {{ message?: unknown } | null | undefined} */ (e);
    return { ok: false, reason: "RECOMPUTE_FAILED", version,
             detail: String(caught && caught.message ? caught.message : e).slice(0, 200) };
  }
}
