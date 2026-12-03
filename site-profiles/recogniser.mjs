/* One extension shape for every axis: the RECOGNISER and its REGISTRY.
 *
 * This is §4 of BIO_Content_Framework_v0_10 made real, and it is the reconciliation
 * D-68 / CONSTRUCTS Step 0 exists to perform. The inventory's worst finding was that
 * two axes (host stack, content type) each grew their OWN copy of the same
 * apparatus in a day: two confidence ladders, two ordered registries, two
 * `identify`-shaped loops. They were never two ideas. They are one, written twice.
 *
 * A RECOGNISER answers one question about a capture and declares how sure it is:
 *
 *     detect(ctx) -> { match, confidence, signals[] }
 *     key, label, version          // machine name, words for a member, and the
 *                                  //   version so a judgment can be found and
 *                                  //   revised when the rule later improves
 *
 * A REGISTRY holds the recognisers for ONE axis, ordered most specific first. The
 * first CERTAIN detection wins; short of that the highest confidence wins; and a
 * fallback that never matches is reached only by falling through and is always the
 * conservative one. That is the WHOLE extension mechanism: adding a host stack, a
 * content type, or an axis nobody has thought of yet is the same act — write a
 * recogniser, register it. The test of whether this consolidation worked is that the
 * ENTITY axis (CONSTRUCTS Step 4) costs one `makeRegistry()` and nothing else.
 */

/* The one confidence ladder, used by every axis. `certain` is a signal only this
   thing produces; `likely` is consistent but not conclusive; `possible` is a weak
   hint; `none` is the fallback's floor. Confidence below `certain` changes the
   answer (framework invariant 5): a merely-likely recogniser declines to narrow and
   the conservative default applies. Content-type recognisers simply never use
   `possible`; the ladder is still one ladder. */

/** One value of the one ladder (R3, R4).
 *  @typedef {"certain" | "likely" | "possible" | "none"} Confidence */

/** The ladder's four values, by name (R4).
 *  @type {{ CERTAIN: "certain", LIKELY: "likely", POSSIBLE: "possible", NONE: "none" }} */
export const CONFIDENCE = { CERTAIN: "certain", LIKELY: "likely", POSSIBLE: "possible", NONE: "none" };

const RANK = new Map([["none", 0], ["possible", 1], ["likely", 2], ["certain", 3]]);
/** Where a confidence sits on the single ladder, for comparing two detections (R4).
 *  @param {unknown} c any value; one not on the ladder ranks with `none`
 *  @returns {number} */
export function confidenceRank(c) { return typeof c === "string" && RANK.has(c) ? RANK.get(c) ?? 0 : 0; }

/** What a recogniser's `detect` answers: a match carries its confidence (R5).
 *  @typedef {{ match: true, confidence: Confidence, signals?: string[] | undefined } | { match: false, confidence?: Confidence | undefined, signals?: string[] | undefined }} Detection */

/** One member that matched, as `recognise` lists it (R5).
 *  @typedef {Object} Considered
 *  @property {string} key
 *  @property {Confidence} confidence
 *  @property {string[]} signals */

/**
 * A recogniser of one axis, its context of kind `C` (R5). An answer of `detect` that is
 * no object reads as no match.
 * @template C
 * @typedef {Object} Recogniser
 * @property {string} key machine name
 * @property {string} [label] words for a member
 * @property {number} [version] so a judgment can be found and revised
 * @property {boolean} [fallback] the member answered when none matches
 * @property {(ctx: C) => Detection | null | undefined} detect
 */

/**
 * What `recognise` answers (R5). `member` is missing only from a registry with no members.
 * @template M
 * @typedef {Object} Recognition
 * @property {M | undefined} member
 * @property {Confidence} confidence
 * @property {string[]} signals
 * @property {Considered[]} considered
 * @property {boolean} matched
 */

/**
 * One axis's registry (R5).
 * @template C
 * @template {Recogniser<C>} M
 * @typedef {Object} Registry
 * @property {(m: M) => M} register appends `m` and answers it
 * @property {() => M[]} all the members in order, as a copy
 * @property {() => M | undefined} fallbackMember
 * @property {(ctx: C) => Recognition<M>} recognise
 */

/** Build a recogniser registry for one axis.
 *
 *  `isFallback` names the member that is returned when nothing detects — the
 *  conservative handler on the stack axis, the generic type on the content axis.
 *  Both carry `fallback: true`, so the default suffices and no axis needs its own
 *  registry code. That is the point.
 *
 *  `recognise(ctx)` always returns a member: an unrecognised capture gets the
 *  fallback rather than an error, because refusing to profile would just move the
 *  special case back out into every caller.
 *  @template C
 *  @template {Recogniser<C>} M
 *  @param {{ isFallback?: ((m: M) => boolean) | undefined }} [opts]
 *  @returns {Registry<C, M>}
 *  @throws {Error} from `recognise`, whatever a member's `detect` throws */
export function makeRegistry(opts = {}) {
  const isFallback = opts.isFallback || ((m) => m.fallback === true);
  /** @type {M[]} */
  const members = [];
  /** @type {Registry<C, M>} */
  const registry = {
    register(m) { members.push(m); return m; },
    all() { return members.slice(); },
    fallbackMember() { return members.find(isFallback) || members[members.length - 1]; },
    recognise(ctx) {
      /** @type {Considered[]} */
      const considered = [];
      /** @type {{ member: M, confidence: Confidence, signals?: string[] | undefined } | null} */
      let best = null;
      for (const m of members) {
        /** @type {Detection} */
        const d = m.detect(ctx) || { match: false };
        if (!d.match) continue;
        considered.push({ key: m.key, confidence: d.confidence, signals: d.signals || [] });
        if (!best || confidenceRank(d.confidence) > confidenceRank(best.confidence)) best = { member: m, ...d };
        if (d.confidence === CONFIDENCE.CERTAIN) break;
      }
      if (!best)
        return { member: registry.fallbackMember(), confidence: CONFIDENCE.NONE, signals: [], considered, matched: false };
      return { member: best.member, confidence: best.confidence, signals: best.signals || [], considered, matched: true };
    },
  };
  return registry;
}
