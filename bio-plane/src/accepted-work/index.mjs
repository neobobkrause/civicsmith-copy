/* accepted-work — the seam through which earlier modules read another group's accepted work (requirements:
 * `build/requirements/accepted-work.md` R1–R9; N522, N534, N947; DEC-96 items 1, 4; DEC-101 (3); DEC-112 (6); DEC-116 item 8).
 *
 * A group's own finding may rest on a finding of another group's case that the group has accepted. That work is held by
 * `case-import`, late in the order, which fills this module's one registration at start (R1). `strength`,
 * `reevaluation`, `basis-versions` and `publication` read it through R2's reads (with R8's publisher moves, a cited
 * case's new editions and withdrawals as this copy recorded them, and R9's flag history, each flag's opening and clearing
 * instants), and this module refuses, at the
 * promotion of an inquiry, a leg on such a finding unless an acceptance of the named edition is in force (R3, R4).
 *
 * It holds nothing (R5): no table, no grade, no score. What the source published is answered as the source published
 * it, and whether this group accepted it is the registered module's answer, never this one's.
 *
 * SHAPE (K61). `acceptedWorkOf(host, deps)` answers the one instance per host; it registers its check with `promotion`
 * (its R39) when made. `deps.record` and `deps.promotion` may be given (a test's, or the plane's); else each is the
 * host's own. */
import { parseFrontmatter } from "../record-grammar/index.mjs";
import { recordOf } from "../record-core/index.mjs";
import { listenerRefusal } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { parseImportedFindingRef } from "../inquiry-grammar/index.mjs";
import { ACCEPTED_WORK_CHECKS } from "./checks.mjs";
import { localize } from "../setup-words/index.mjs";
/** @import { RecordCore, RecordContext, JsonValue } from "../record-core/index.mjs" */
/** @import { StepContext, StepCheck, StepProjection, PromotedFile } from "../promotion/index.mjs" */
/** @import { ListenerRefused } from "../member-roster/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { FrontMap } from "../record-grammar/frontmatter.mjs" */
/** @import { AcceptedWorkCheckRow } from "./checks.mjs" */

export { ACCEPTED_WORK_CHECKS };

/* ---- the kinds this module accepts and hands back (S4) ----
   The registration (R1) is this module's own interface: `case-import` fills it, and what its functions are handed and
   answer is stated here. A kind of another module is that module's to state, and named from it. */

/** @typedef {Readonly<Record<string, unknown>>} Obj an object, read member by member */
/**
 * R1: what `finding` and `openFlags` are handed: the read's own fields, as the reader gave them.
 * @typedef {{ref: unknown, edition: unknown, viewer: unknown}} FindingArgs
 */
/**
 * R1, R8: what `withdrawals` and `moves` are handed.
 * @typedef {{after: unknown, limit: unknown}} PageArgs
 */
/**
 * R9: what `flagHistory` is handed; `since` as given.
 * @typedef {{ref: unknown, edition: unknown, since: unknown, viewer: unknown}} FlagHistoryArgs
 */
/**
 * R1: an acceptance in force (`case-import` R6).
 * @typedef {Object} Acceptance
 * @property {string} by
 * @property {string} at
 * @property {string} reason
 * @property {JsonValue} checked
 * @property {JsonValue} gaps
 */
/**
 * R1: an imported finding at one edition, as the edition publishes it, with the acceptance in force or null.
 * @typedef {Object} AcceptedFinding
 * @property {string} ref
 * @property {string} import
 * @property {string} group
 * @property {string} case
 * @property {number} edition
 * @property {string} finding
 * @property {string} manifest_sha
 * @property {string} result
 * @property {JsonValue} pair the finding's per-axis pair as the edition publishes it
 * @property {Acceptance | null} acceptance
 */
/**
 * R1: one open flag on an edition or its named finding.
 * @typedef {{flag: string, finding: string, issue: string, at: string}} OpenFlag
 */
/** R1: `openFlags`' answer. @typedef {{flags: OpenFlag[], complete: boolean}} OpenFlags */
/**
 * R1: one withdrawal of an acceptance.
 * @typedef {{withdrawal: string, import: string, edition: number | string, refs: string[], at: string}} Withdrawal
 */
/** R1: `withdrawals`' answer, in withdrawal order. @typedef {{withdrawals: Withdrawal[], cursor: string | null}} WithdrawalsPage */
/**
 * R8: one publisher move, as this copy recorded it (`case-import` R18).
 * @typedef {Object} PublisherMove
 * @property {string} move
 * @property {string} import
 * @property {string} group
 * @property {string} case
 * @property {"edition" | "withdrawal"} kind
 * @property {number | "all"} edition
 * @property {number} seq
 * @property {string} date
 * @property {string} at
 * @property {string | null} what_changed
 * @property {string | null} reason
 * @property {boolean} key_listed
 * @property {{seq: number, date: string} | null} taken_back
 */
/** R8: `moves`' answer. @typedef {{moves: PublisherMove[], cursor: string | null}} MovesPage */
/**
 * R9: one flag, open at some instant of the interval, with its opening and clearing instants.
 * @typedef {{flag: string, finding: string, issue: string, opened_at: string, cleared_at: string | null}} FlagSpan
 */
/** R9: `flagHistory`'s answer, in opening order. @typedef {{flags: FlagSpan[], complete: boolean}} FlagHistory */
/**
 * R1, R8, R9: the registration `case-import` fills: three functions, and two optional ones.
 * @typedef {Object} AcceptedWorkSource
 * @property {(args: FindingArgs) => AcceptedFinding | null} finding
 * @property {(args: FindingArgs) => OpenFlags} openFlags
 * @property {(args: PageArgs) => WithdrawalsPage} withdrawals
 * @property {((args: PageArgs) => MovesPage) | undefined} [moves]
 * @property {((args: FlagHistoryArgs) => FlagHistory) | undefined} [flagHistory]
 */
/**
 * R1: the one registration as held.
 * @typedef {Object} HeldSource
 * @property {unknown} module
 * @property {(args: FindingArgs) => AcceptedFinding | null} finding
 * @property {(args: FindingArgs) => OpenFlags} openFlags
 * @property {(args: PageArgs) => WithdrawalsPage} withdrawals
 * @property {((args: PageArgs) => MovesPage) | null} moves
 * @property {((args: FlagHistoryArgs) => FlagHistory) | null} flagHistory
 */
/** R1: a registration recorded. @typedef {{ok: true, module: unknown}} AcceptedWorkRegistered */
/**
 * R2: what a read answers with none registered (or, for R8 and R9, none given).
 * @typedef {{absent: true, reason: string, detail: string}} AcceptedWorkAbsent
 */
/**
 * R2: what a read answers when the registered function throws or answers later.
 * @typedef {{unreadable: true, reason: string, detail: string}} AcceptedWorkUnreadable
 */
/** R3: a refusal code. @typedef {"IMPORTED_NOT_ACCEPTED" | "ACCEPTED_WORK_UNREADABLE"} LegRefusalCode */
/**
 * R3: one refusal, as `inquiry` R11 carries them inside BASIS_REFUSED; `edition` is the leg's own, as given.
 * @typedef {Object} LegFinding
 * @property {string} check
 * @property {LegRefusalCode} code
 * @property {"error"} severity
 * @property {string} translation
 * @property {string} detail
 * @property {number} ord
 * @property {string} ref
 * @property {unknown} edition
 */
/**
 * R4: the promotion's refusal of a leg on a finding not accepted.
 * @typedef {{ok: false, reason: "BASIS_REFUSED", findings: LegFinding[], detail: string}} BasisRefused
 */
/**
 * The promotion service this module registers its check with (promotion R39).
 * @typedef {{
 *   registerStep: (module: unknown, step?: {check?: StepCheck | null, project?: StepProjection | null}) => unknown
 * }} AcceptedWorkPromotion
 */
/**
 * What the first `acceptedWorkOf` call reads (K61): each provider's instance, the host's own unless a test passes its own.
 * `membership` may be handed with the others (a caller's one set of instances) and is not read: the registration's
 * refusals are `membership`'s plain `listenerRefusal` (R1), which needs no instance.
 * @typedef {{record?: RecordCore | undefined, promotion?: AcceptedWorkPromotion | undefined,
 *   membership?: Membership | undefined}} AcceptedWorkDeps
 */

/** R2: what a read answers when no module has registered (`case-import` is not composed). */
export const ACCEPTED_WORK_ABSENT = "accepted_work_absent";
/** R2: what a read answers when the registered function failed. */
export const ACCEPTED_WORK_UNREADABLE_WHY = "accepted_work_unreadable";

const ABSENT_DETAIL = localize("accepted-work.index.no_module_registered", "no module holding another team's work is registered here, so none can be read");
/* R8, R9: a registration that holds the three functions but not the optional one read */
const OPTIONAL_ABSENT_DETAIL = {
  moves: localize("accepted-work.index.no_publisher_moves", "the module holding another team's work keeps no publisher moves here, so none can be read"),
  flagHistory: localize("accepted-work.index.no_flag_history", "the module holding another team's work keeps no flag history here, so none can be read"),
};
const UNREADABLE_DETAIL = localize("accepted-work.index.could_not_answer", "the module holding another team's work could not answer");
const DETAIL_MAX = 200;

/** R2: whether a read's answer is the absent one (none registered, or for R8 and R9 none given), so a reader can
 *  tell it from the registered function's own answer.
 *  @param {unknown} v any read's answer
 *  @returns {v is AcceptedWorkAbsent} */
export function isAcceptedWorkAbsent(v) {
  return isObj(v) && v.absent === true && v.reason === ACCEPTED_WORK_ABSENT && typeof v.detail === "string";
}

/** R2: whether a read's answer is the unreadable one (the registered function threw, or answered later), so a reader
 *  can tell it from the registered function's own answer.
 *  @param {unknown} v any read's answer
 *  @returns {v is AcceptedWorkUnreadable} */
export function isAcceptedWorkUnreadable(v) {
  return isObj(v) && v.unreadable === true && v.reason === ACCEPTED_WORK_UNREADABLE_WHY && typeof v.detail === "string";
}

/** @param {unknown} v @returns {v is Obj} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {boolean} */
const optionalFn = (v) => v === undefined || typeof v === "function";
/** @param {unknown} v @returns {v is PromiseLike<unknown>} */
const isThenable = (v) => v !== null && (typeof v === "object" || typeof v === "function") && "then" in v
  && typeof v.then === "function";
/** @param {string} s @param {number} n @returns {string} */
const cut = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** R1: a registration holding the three functions, and the optional two as functions where given.
 *  @param {unknown} fns @returns {fns is AcceptedWorkSource} */
function isSource(fns) {
  return isObj(fns) && typeof fns.finding === "function" && typeof fns.openFlags === "function"
    && typeof fns.withdrawals === "function" && optionalFn(fns.moves) && optionalFn(fns.flagHistory);
}

/** The one instance per host `acceptedWorkOf` answers (K61): R1's registration, R2's, R8's and R9's reads, R3's leg
 *  refusals and R4's promotion check. Users name it as `AcceptedWorkService`; only `acceptedWorkOf` makes one. */
export class AcceptedWork {
  /** @type {RecordCore} */
  #record;
  /** @type {HeldSource | null} {module, finding, openFlags, withdrawals, moves, flagHistory}: R1's one registration */
  #source = null;

  /** @param {{record: RecordCore}} deps */
  constructor({ record }) { this.#record = record; }

  /* ---------------------------------------------------------------- R1: the registration */

  /** R1 (K31): the one registration `case-import` fills at start. Both refusals are `membership`'s (its R81): a
   *  registration missing any of the three functions is malformed; a second, by any module, is declared, naming the
   *  holder. The fourth and fifth functions, `moves` (R8) and `flagHistory` (R9), are optional: a registration
   *  without either is whole, one whose `moves` or `flagHistory` is given but is not a function is malformed.
   *  @param {unknown} module the registering module's name
   *  @param {unknown} fns the registration: an `AcceptedWorkSource`, else refused
   *  @returns {AcceptedWorkRegistered | ListenerRefused} */
  registerAcceptedWork(module, fns) {
    const whole = isSource(fns);
    const refused = listenerRefusal(this.#source, module, whole ? fns.finding : null);
    if (refused) return refused;
    /* unreached: membership refuses a registration with no function as malformed (its R81) */
    if (!whole) throw new TypeError("accepted-work: a malformed registration was not refused");
    this.#source = { module, finding: fns.finding, openFlags: fns.openFlags, withdrawals: fns.withdrawals,
                     moves: fns.moves ?? null, flagHistory: fns.flagHistory ?? null };
    return { ok: true, module };
  }

  /* ---------------------------------------------------------------- R2: the reads */

  /** R2: the registered `finding`'s answer for one imported finding at one edition, as this viewer may see it.
   *  @param {unknown} [args] `{ref, edition, viewer}`; anything else is read as no fields
   *  @returns {AcceptedFinding | null | AcceptedWorkAbsent | AcceptedWorkUnreadable} */
  acceptedFinding(args) { return this.#read((s) => s.finding, "", args, ({ ref, edition, viewer }) => ({ ref, edition, viewer })); }

  /** R2: the registered `openFlags`' answer, the open flags on that edition and on the named finding.
   *  @param {unknown} [args] `{ref, edition, viewer}`
   *  @returns {OpenFlags | AcceptedWorkAbsent | AcceptedWorkUnreadable} */
  openFlagsOn(args) { return this.#read((s) => s.openFlags, "", args, ({ ref, edition, viewer }) => ({ ref, edition, viewer })); }

  /** R2: the registered `withdrawals`' answer, a page of acceptance withdrawals in withdrawal order.
   *  @param {unknown} [args] `{after, limit}`
   *  @returns {WithdrawalsPage | AcceptedWorkAbsent | AcceptedWorkUnreadable} */
  acceptanceWithdrawals(args) { return this.#read((s) => s.withdrawals, "", args, ({ after, limit }) => ({ after, limit })); }

  /** R8: the registered `moves`' answer, a page of the cited cases' publisher moves (new editions and withdrawals) in
   *  the order this copy recorded them. Absent when no registration, or one without `moves`, is held.
   *  @param {unknown} [args] `{after, limit}`
   *  @returns {MovesPage | AcceptedWorkAbsent | AcceptedWorkUnreadable} */
  publisherMoves(args) {
    return this.#read((s) => s.moves, OPTIONAL_ABSENT_DETAIL.moves, args, ({ after, limit }) => ({ after, limit }));
  }

  /** R9: the registered `flagHistory`'s answer, every flag on that edition and on the named finding that was open at
   *  any instant from `since` through the read, with its opening and clearing instants, in opening order. `since` is
   *  handed on as given: whether it is an instant is the registered module's to judge. Absent when no registration,
   *  or one without `flagHistory`, is held.
   *  @param {unknown} [args] `{ref, edition, since, viewer}`
   *  @returns {FlagHistory | AcceptedWorkAbsent | AcceptedWorkUnreadable} */
  flagHistoryOn(args) {
    return this.#read((s) => s.flagHistory, OPTIONAL_ABSENT_DETAIL.flagHistory, args,
      ({ ref, edition, since, viewer }) => ({ ref, edition, since, viewer }));
  }

  /** The one read: the registered answer as given; `absent` with none registered (or, for `moves` and `flagHistory`,
     none given); `unreadable` when the function throws, or answers a promise (every reader here runs inside a
     synchronous transaction, so a later answer could never be read). The function is handed the read's own fields alone, copied. Writes nothing and never throws.
     `which` names the registered function read; `missing` is the detail when the registration holds none (R8, R9).
     @template A, T
     @param {(src: HeldSource) => ((args: A) => T) | null} which
     @param {string} missing
     @param {unknown} given
     @param {(fields: Obj) => A} pick
     @returns {T | AcceptedWorkAbsent | AcceptedWorkUnreadable} */
  #read(which, missing, given, pick) {
    const src = this.#source;
    if (!src) return { absent: true, reason: ACCEPTED_WORK_ABSENT, detail: ABSENT_DETAIL };
    const fn = which(src);
    if (!fn) return { absent: true, reason: ACCEPTED_WORK_ABSENT, detail: missing };
    try {
      const answer = fn(pick(argsOf(given)));
      if (isThenable(answer)) {
        Promise.resolve(answer).catch(() => {});
        return unreadable(`${String(src.module)} answered later than the read can wait`);
      }
      return answer;
    } catch (e) {
      return unreadable(messageOf(e));
    }
  }

  /* ---------------------------------------------------------------- R3: the legs */

  /** R3: for each leg whose target is an imported finding reference, a refusal when the acceptance at the leg's
   *  `target_edition` is not known to be in force. Other legs are not asked. Writes nothing and never throws.
   *  @param {unknown} [args] `{legs, viewer}`; anything else is read as no legs
   *  @returns {LegFinding[]} */
  acceptedLegRefusals(args) {
    /** @type {LegFinding[]} */
    const out = [];
    try {
      const { legs, viewer } = argsOf(args);
      const list = isList(legs) ? legs : [];
      /** @type {Map<string, LegRefusalCode | null>} */
      const asked = new Map(/** @type {[string, LegRefusalCode | null][]} */ ([]));   // one read per (ref, edition) in one call
      list.forEach((leg, i) => {
        if (!isObj(leg)) return;
        const ref = refOf(leg.target);
        if (!ref) return;
        const ord = typeof leg.ord === "number" && Number.isInteger(leg.ord) ? leg.ord : i;
        const edition = leg.target_edition;
        const key = `${ref}\u0000${typeof edition}\u0000${String(edition)}`;
        if (!asked.has(key)) asked.set(key, this.#judge(ref, edition, viewer));
        const verdict = asked.get(key) ?? null;
        if (verdict) out.push(legFinding(verdict, ord, ref, edition));
      });
    } catch {
      /* a leg list that cannot be walked is answered with what was judged; the act's own grammar refuses its shape */
    }
    return out;
  }

  /** The refusal code for one (ref, edition), or null when an acceptance of that edition is in force.
     @param {string} ref @param {unknown} edition @param {unknown} viewer @returns {LegRefusalCode | null} */
  #judge(ref, edition, viewer) {
    /** @type {unknown} the read's answer, judged member by member */
    const a = this.acceptedFinding({ ref, edition, viewer });
    /* DEC-49 REGION is-accepted-work-readable */
    if (isObj(a) && (a.absent === true || a.unreadable === true)) return "ACCEPTED_WORK_UNREADABLE";
    if (a !== null && !isObj(a)) return "ACCEPTED_WORK_UNREADABLE";
    /* END DEC-49 REGION is-accepted-work-readable */
    /* DEC-49 REGION is-imported-accepted */
    if (a === null || !isObj(a.acceptance)) return "IMPORTED_NOT_ACCEPTED";
    if (a.edition !== undefined && a.edition !== edition) return "IMPORTED_NOT_ACCEPTED";
    /* END DEC-49 REGION is-imported-accepted */
    return null;
  }

  /* ---------------------------------------------------------------- R4: the promotion check (promotion R39) */

  /** R4: inside the promotion's transaction, before the write. For an inquiry that is not a replay, R3 over each leg
   *  on a ref that is new against the held version, or whose target or `target_edition` changed (keyed by the pair,
   *  never by position: a reordered basis re-points nothing). An unchanged leg is not asked again, so a withdrawal
   *  never refuses an unrelated revision.
   *  @param {StepContext} c the promotion's context (promotion R39)
   *  @returns {BasisRefused | null} */
  check(c) {
    if (!isObj(c) || c.replay || c.promotedType !== "inquiry") return null;
    /* `ord` as `inquiry` numbers its legs (its R12): the position among the basis entries that are objects */
    const legs = basisOf(isObj(c.docFm) ? c.docFm : fmOfFiles(c.files)).filter(isObj);
    const held = c.head ? this.#heldPairs(c.bundleId) : new Set(/** @type {string[]} */ ([]));
    /** @type {Obj[]} */
    const asked = [];
    legs.forEach((leg, ord) => {
      if (!refOf(leg.target)) return;
      if (held.has(pairKey(leg))) return;
      asked.push({ ...leg, ord });
    });
    if (!asked.length) return null;
    const viewer = typeof c.author === "string" && c.author ? c.author : (c.writer ?? null);
    const findings = this.acceptedLegRefusals({ legs: asked, viewer });
    if (!findings.length) return null;
    return { ok: false, reason: "BASIS_REFUSED", findings,
             detail: localize("accepted-work.index.a_leg_rests_on_another", "a leg rests on another team's finding without an acceptance of that edition known to be in force. Nothing was written.") };
  }

  /** The (ref, edition) pairs the held version's legs name. A held version that cannot be read holds none, so every
     leg on a ref is asked: the safe side of an unknown.
     @param {string} bundleId @returns {Set<string>} */
  #heldPairs(bundleId) {
    /** @type {Set<string>} */
    const out = new Set(/** @type {string[]} */ ([]));
    try {
      const f = this.#record.readFile(bundleId, "bundle.md");
      const text = f && "text" in f && typeof f.text === "string" ? f.text : null;
      const fm = text ? parseFrontmatter(text).data : null;
      for (const leg of basisOf(fm))
        if (isObj(leg) && refOf(leg.target)) out.add(pairKey(leg));
    } catch {
      out.clear();
    }
    return out;
  }
}

/** The detail of a function that threw: its message where it has one, else the thrown value as text (own catch, R2).
 *  @param {unknown} e @returns {string} */
function messageOf(e) {
  const m = e !== null && (typeof e === "object" || typeof e === "function") && "message" in e ? e.message : undefined;
  return String(m ? m : e);
}

/** @param {string} why @returns {AcceptedWorkUnreadable} */
function unreadable(why) {
  return { unreadable: true, reason: ACCEPTED_WORK_UNREADABLE_WHY, detail: `${UNREADABLE_DETAIL}: ${cut(why, DETAIL_MAX)}` };
}

/** R3: one finding, as `inquiry` R11 carries them inside BASIS_REFUSED, naming the leg's `ord` and ref.
   @param {LegRefusalCode} code @param {number} ord @param {string} ref @param {unknown} edition @returns {LegFinding} */
function legFinding(code, ord, ref, edition) {
  /** @type {AcceptedWorkCheckRow} */
  const row = ACCEPTED_WORK_CHECKS[code];
  const at = Number.isInteger(edition) ? ` at edition ${edition}` : "";
  const detail = code === "IMPORTED_NOT_ACCEPTED"
    ? localize("accepted-work.index.basis_ord_rests_on_ref", "basis[{ord}] rests on {ref}{at}, and no acceptance of that edition is in force for this team", { ord: String(ord), ref: String(ref), at: String(at) })
    : `basis[${ord}] rests on ${ref}${at}, and whether it is accepted could not be read`;
  return { check: row.check, code, severity: "error", translation: row.translation, detail, ord, ref,
           edition: edition === undefined ? null : edition };
}

/** A read's arguments: an object's own fields, else none (a read never throws on what it is handed).
   @param {unknown} args @returns {Obj} */
function argsOf(args) {
  return isObj(args) ? args : {};
}

/** @param {unknown} fm @returns {readonly unknown[]} */
function basisOf(fm) {
  return isObj(fm) && isList(fm.basis) ? fm.basis : [];
}

/** @param {readonly PromotedFile[]} files the promotion's files (promotion R39) @returns {FrontMap | null} */
function fmOfFiles(files) {
  const md = isList(files) ? files.find((f) => isObj(f) && f.path === "bundle.md") : null;
  return isObj(md) && typeof md.text === "string" ? parseFrontmatter(md.text).data : null;
}

/** The ref a leg's target names, as `inquiry-grammar` R11's leg arm reads it (trimmed), else null.
   @param {unknown} target @returns {string | null} */
function refOf(target) {
  if (typeof target !== "string") return null;
  const t = target.trim();
  return parseImportedFindingRef(t) ? t : null;
}

/** @param {Obj} leg @returns {string} */
const pairKey = (leg) => `${refOf(leg.target)}\u0000${typeof leg.target_edition}\u0000${String(leg.target_edition)}`;

/** @type {WeakMap<object, AcceptedWork>} */
const instances = new WeakMap();

/**
 * The accepted-work instance `acceptedWorkOf` answers.
 * @typedef {AcceptedWork} AcceptedWorkService
 */

/** K61: the one instance per host, created on the first call. It registers its check with `promotion` (R4; its R39).
 *  @param {RecordContext} host a Durable Object's state (`{storage}`)
 *  @param {AcceptedWorkDeps | null} [deps] read on the first call for that host only
 *  @returns {AcceptedWorkService} the same instance for every caller over one host */
export function acceptedWorkOf(host, deps) {
  let w = instances.get(host);
  if (!w) {
    /** @type {AcceptedWorkDeps} */
    const d = deps || {};
    const record = d.record || recordOf(host);
    const promotion = d.promotion || promotionOf(host, { record });
    const made = new AcceptedWork({ record });
    w = made;
    instances.set(host, made);
    promotion.registerStep("accepted-work", { check: (c) => made.check(c) });
  }
  return w;
}
