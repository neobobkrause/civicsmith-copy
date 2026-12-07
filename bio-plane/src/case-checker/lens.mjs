/* case-checker — a case re-checked under another lens (requirements: `build/requirements/case-checker.md` R23; D59).
 *
 * The grading facts a case file carries are the case as published, under its lens: a leg a bias statement lowered
 * carries the lowered grade, and each application is a `bias_applications:` row (`case-grammar` R24). `checkCaseFile`
 * takes `lens`:
 *
 *   as_published   (the default) the pairs as published, recomputed as R5 recomputes them;
 *   removed        every published application reversed: a lowered grade restored to `from`; a leg excluded or an
 *                  inference refused restored, counting as the facts carry it;
 *   {statements, applications}   a reader's own lens: a published application whose statement is among `statements`
 *                  stands, every other one is reversed as under `removed`, and the reader's own `applications` whose
 *                  statement is among `statements` are applied (a lowered grade set to `to`; an excluded leg or a
 *                  refused inference left out).
 *
 * Each finding's pair is recomputed by `strength.recomputePair` over the facts so changed, a finding resting on another
 * taking that one's pair under the same lens, and answered with `bar_met` and the applications that changed it. A lens
 * re-weighs; it never changes what was checked, so it adds no `differs` entry. Pure; never throws. */

import { word } from "../setup-words/index.mjs";

/** A value handed in as an object, read member by member, each member unknown until it is checked.
 *  @typedef {{[key: string]: unknown}} Row */
/**
 * R23: an application of a bias statement, as `case-grammar` R24 states it: `target` `leg` (with the leg's `ord`) or
 * `conclusion`; `effect` one of `LENS_EFFECTS`.
 * @typedef {{finding: string | null, ord: number | null, target: "leg" | "conclusion", statement: string, effect: string,
 *   from: string | null, to: string | null}} Application
 */
/**
 * R23: the lens asked for, read: as published, removed, or a reader's own (its statements and applications); a lens
 * that cannot be read is answered as published, with the departure named.
 * @typedef {{name: "as_published" | "removed", statements: null, applications: Application[], departure: string | null}
 *   | {name: "reader", statements: string[], applications: Application[], departure: null}} LensRead
 */
/**
 * R23: an application that changed a finding's pair: `how` it was `reversed` or `applied`, and `through`, when it
 * changed a finding this one rests on, that finding.
 * @typedef {Application & {how: "reversed" | "applied", through?: string}} LensChange
 */
/** R23: an application the lens could not apply, and why. @typedef {Application & {why: string}} NotApplied */
/**
 * R23: one axis of a pair as R5 recomputes it: its state, and its grade (null when not graded), as `strength` answers
 * them.
 * @typedef {{state: string, grade: unknown}} PairAxis
 */
/** R5, R23: a pair, by axis. @typedef {{[axis: string]: PairAxis}} Pair */
/**
 * R5's recomputation as the lens reads it: the pair, or a recomputation that failed.
 * @typedef {{ok: true, pair: Pair} | {ok: false}} Recomputed
 */
/**
 * R23: what `pairsUnderLens` takes: the lens, each finding's legs, the case's applications and R5's recomputation.
 * @typedef {{lens: LensRead, facts: Map<string, {legs: readonly unknown[]}>, published: Application[],
 *   recompute: (legs: unknown[]) => Recomputed}} LensArgs
 */
/**
 * R23: each finding's pair under the lens, the applications that changed it, and those not applied.
 * @typedef {{pairs: Map<string, Pair | null>, changes: Map<string, LensChange[]>, not_applied: NotApplied[]}} UnderLens
 */

/** R23: the sentence every answer states. */
export const LENS_LIMIT_STATEMENT = word("case-checker.lens_limit_statement");
/** R23: the lenses by name. */
export const LENS_NAMES = Object.freeze(["as_published", "removed", "reader"]);
/** `inquiry-grammar` R18, `basis-versions` R48: what an application does. */
export const LENS_EFFECTS = Object.freeze(["grade_lowered", "leg_excluded", "inference_refused", "scrutiny_raised"]);

/** @type {(v: unknown) => v is Row} */
const plain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** A list handed in, its members not yet read. @typedef {readonly unknown[]} List */
/** @type {(v: unknown) => v is List} */
const isList = (v) => Array.isArray(v);
/** @type {(v: unknown) => v is string} */
const filled = (v) => typeof v === "string" && v.trim() !== "";
/** `Number.isInteger` is true of a number alone, so asking `typeof` first changes no answer.
 *  @type {(v: unknown) => number | null} */
const ordOf = (v) => (typeof v === "number" && Number.isInteger(v) ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null);
/** Every effect is a string, so a value that is not one is in no list of them.
 *  @type {(v: unknown) => v is string} */
const isEffect = (v) => typeof v === "string" && LENS_EFFECTS.includes(v);

/** An application as `case-grammar` R24 states it (`biasApplicationsOf`), `{finding, ord, target, statement, effect, from,
 *  to}`: `target` `leg` (with the leg's `ord`) or `conclusion`; or null when it is not one.
 *  @param {unknown} r
 *  @returns {Application | null} */
export function applicationOf(r) {
  if (!plain(r) || !filled(r.statement) || !isEffect(r.effect) || !(r.target === "leg" || r.target === "conclusion")) return null;
  return { finding: filled(r.finding) ? r.finding : null, ord: r.target === "leg" ? ordOf(r.ord) : null, target: r.target,
           statement: r.statement, effect: r.effect, from: filled(r.from) ? r.from : null, to: filled(r.to) ? r.to : null };
}

/** R23: the lens asked for, read: `{name, statements, applications, departure}`; anything else is answered as published,
 *  with the departure named.
 *  @param {unknown} lens
 *  @returns {LensRead} */
export function lensOfArg(lens) {
  if (lens === undefined || lens === null || lens === "as_published") return { name: "as_published", statements: null, applications: [], departure: null };
  if (lens === "removed") return { name: "removed", statements: null, applications: [], departure: null };
  if (plain(lens) && isList(lens.statements) && lens.statements.every(filled)
      && (lens.applications === undefined || isList(lens.applications))) {
    const apps = (lens.applications || []).map(applicationOf);
    /* an application is an object or null, so `Boolean` and `!== null` answer the same of each */
    if (apps.every((x) => x !== null)) return { name: "reader", statements: [...new Set(lens.statements)], applications: apps, departure: null };
  }
  return { name: "as_published", statements: null, applications: [], departure: word("case-checker.departure.lens_given_published") };
}

/** An application names a leg when it is recorded at a leg of that finding, at that leg's place.
 *  @type {(a: Application, finding: string, ord: number) => boolean} */
const names = (a, finding, ord) => a.target === "leg" && a.finding === finding && a.ord === ord;

/** R23: each finding's pair under the lens. `facts` maps a finding to its legs (`{legs}`), each leg as R5 reads it;
 *  `published` the case's applications; `recompute(legs)` R5's recomputation (`{ok, pair}`). Answers `{pairs: Map(finding →
 *  pair | null), changes: Map(finding → [application]), not_applied: [application with why]}`.
 *  @param {LensArgs} args
 *  @returns {UnderLens} */
export function pairsUnderLens({ lens, facts, published, recompute }) {
  /** @type {(a: Application) => boolean} */
  const keep = (a) => lens.name === "reader" && lens.statements.includes(a.statement);
  const own = lens.name === "reader" ? lens.applications.filter((a) => lens.statements.includes(a.statement)) : [];
  /** @type {NotApplied[]} */
  const not_applied = lens.name === "reader"
    ? lens.applications.filter((a) => !lens.statements.includes(a.statement)).map((a) => ({ ...a, why: word("case-checker.why.statement_among_lens") }))
    : [];
  /** @type {Set<Application>} */
  const used = new Set();
  /** @type {Map<string, Pair | null>} */
  const pairs = new Map([]);
  /** @type {Map<string, LensChange[]>} */
  const changes = new Map([]);
  /** @type {Set<string>} */
  const busy = new Set();
  /** @param {string} id @returns {Pair | null} */
  function pairOf(id) {
    /* `pairs` holds no undefined, so `?? null` is never taken */
    if (pairs.has(id)) return pairs.get(id) ?? null;
    const fx = facts.get(id);
    if (!fx || busy.has(id)) return null;
    busy.add(id);
    /** @type {LensChange[]} */
    const changed = [];
    /** @type {unknown[]} */
    const legs = [];
    fx.legs.forEach((leg0, k) => {
      if (!plain(leg0)) { legs.push(leg0); return; }
      /** @type {Row} */
      let leg = { ...leg0 };
      const ord = ordOf(leg0.ord) ?? k;
      let out = false;
      for (const a of published) if (names(a, id, ord) && !keep(a)) {
        used.add(a);
        if (a.effect === "grade_lowered" && a.from !== null) { leg.grade = a.from; changed.push({ ...a, how: "reversed" }); }
        else if (a.effect === "leg_excluded" || a.effect === "inference_refused") changed.push({ ...a, how: "reversed" });
      }
      for (const a of own) if (names(a, id, ord)) {
        used.add(a);
        if (a.effect === "grade_lowered" && a.to !== null) { leg.grade = a.to; changed.push({ ...a, how: "applied" }); }
        else if (a.effect === "leg_excluded" || a.effect === "inference_refused") { out = true; changed.push({ ...a, how: "applied" }); }
      }
      if (out) return;
      if (leg.kind === "inquiry" && filled(leg.target)) {
        /* R19: the narrowed target held in a const; `leg` is replaced below by a copy carrying the same target */
        const target = leg.target;
        const p = pairOf(target);
        if (p) leg = { ...leg, answer: p };
        for (const ch of changes.get(target) || []) changed.push({ ...ch, through: target });
      }
      legs.push(leg);
    });
    busy.delete(id);
    const r = recompute(legs);
    const pair = r && r.ok ? r.pair : null;
    pairs.set(id, pair);
    changes.set(id, changed);
    return pair;
  }
  for (const id of facts.keys()) pairOf(id);
  for (const a of [...published.filter((x) => !keep(x)), ...own]) if (!used.has(a))
    not_applied.push({ ...a, why: a.target === "conclusion" || a.effect === "scrutiny_raised"
      ? word("case-checker.why.recorded_conclusion_claim")
      : word("case-checker.why.names_leg_case") });
  return { pairs, changes, not_applied };
}
