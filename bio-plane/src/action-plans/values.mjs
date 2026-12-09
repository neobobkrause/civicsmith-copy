/* action-plans' pure rules: the vocabularies, the shapes of a subject, an option's text and a scenario's phases, and the
 * derivation of when each phase starts. Pure: no storage, no clock, no viewer; never throw. The refusals are minted at
 * their sites in index.mjs (DEC-49's one code, one site); these answer what is wrong, and the site refuses it. */

/* ---- the module's own kinds ---- */

/** A value handed in, read member by member (`isObj`). @typedef {{ readonly [member: string]: unknown }} ObjRead */
/** Terms: an option's category. @typedef {"mitigation" | "legal" | "awareness" | "journalistic" | "grassroots" | "other"} Category */
/** R13: an option's disposition. @typedef {"open" | "chosen" | "declined" | "done" | "blocked"} Disposition */
/** R21: a project's kind of work. @typedef {"reporting" | "fixing" | "legal" | "oversight" | "other"} WorkKind */
/** R9: a legal option's tier. @typedef {1 | 2 | 3 | "undetermined"} Tier */
/** R16: a checkpoint's judgement. @typedef {"met" | "not_met"} Judgement */
/** R40: a plan's state. @typedef {"open" | "paused" | "closed"} PlanState */
/** R41: a standing offer's kind. @typedef {"document_infraction" | "chance_to_fix"} OfferKind */
/** R43: a machine mark's kind. @typedef {"option_changed" | "phase_start_holds" | "next_routes"} MarkKind */
/** R38: the state of a duty occurrence a phase may start on. @typedef {"met" | "met_late" | "overdue" | "undetermined"} DutyState */
/**
 * Terms, R1: a suspected matter: an inquiry still open, with the act and the standards it names when given.
 * @typedef {{ kind: "inquiry", inquiry: string, act?: string, standards?: string[] }} InquirySubject
 */
/**
 * Terms, R1: a determined matter: one standard's outcome of a determination.
 * @typedef {{ kind: "outcome", determination: string, standard: string }} OutcomeSubject
 */
/** Terms, R1, R3: a subject, as `normSubject` answers it. @typedef {InquirySubject | OutcomeSubject} Subject */
/** R10: an addressee's arm. @typedef {"office" | "press" | "organisation" | "group" | "audience"} AddresseeArm */
/**
 * R10: an addressee as the action's `counterparty` carries it (actions R9): an office by role and body (and its level
 * when given), a press, organisation or group by role and organisation, or a described audience.
 * @typedef {{ state: "named", kind: "office", role: string, body: string, level?: string }
 *         | { state: "named", kind: "press" | "organisation" | "group", role: string, organisation: string }
 *         | { state: "audience", description: string }} Addressee
 */
/** R38: the duty occurrence a phase starts on: the obligation, and the occurrence when one is meant. @typedef {{ duty: string, occurrence?: string }} DutyRef */
/**
 * R14, R15, R38: when a phase starts, other than at the plan's start: after a phase (`after`), on a judgement of a
 * phase's checkpoint (`branch_of`, `when`), when another subject's track reaches a point (`when_subject`, `reaches`,
 * `stage`), or when a duty occurrence reaches a state (`when_duty`, `state`). One of these is held; a read that withholds
 * the subject or the duty (R35) leaves the start without it.
 * @typedef {{ after?: string, branch_of?: string, when?: Judgement, when_subject?: Subject, reaches?: "resolved" | "stage",
 *             stage?: number, when_duty?: DutyRef, state?: DutyState }} PhaseStarts
 */
/** R14: when a phase starts: at the plan's start, or as `PhaseStarts` says. @typedef {"plan_start" | PhaseStarts} PhaseStart */
/** R16, R19: a phase's checkpoint, due its days after the phase starts. @typedef {{ after_days: number }} Checkpoint */
/** R19: the phase each judgement of a checkpoint leads to. @typedef {{ met?: string, not_met?: string }} Branches */
/**
 * R14: a scenario's phase, normalised by `checkPhases`: its id, name, the chosen options it holds, when it starts, its
 * checkpoint, its condition and the phases its checkpoint's judgements lead to.
 * @typedef {{ id: string, name: string, options: string[], starts: PhaseStart, checkpoint: Checkpoint | null,
 *             condition: string | null, branches: Branches | null }} Phase
 */
/** R14: the phases of a scenario, every one well formed. @typedef {{ phases: Phase[], fault?: undefined }} PhasesHeld */
/**
 * R14: what is wrong with a scenario's phases: the fault, the phase's index (null when the list itself is wrong), the
 * phase, option or subject it names, and a sentence.
 * @typedef {{ fault: "malformed" | "not_chosen" | "branch" | "cycle", index: number | null, phase?: string, option?: string,
 *             subject?: Subject, detail: string, phases?: undefined }} PhaseFault
 */
/** R14: `checkPhases`' answer. @typedef {PhasesHeld | PhaseFault} PhasesChecked */
/** R14: what `checkPhases` checks the phases against: the chosen option ids, and the plan's subjects by key. @typedef {{ chosen: Set<string>, subjects: Map<string, Subject> }} PhasesContext */
/** R16: a phase's judgement, as `phaseTimes` reads it. @typedef {{ judged: Judgement, at: string }} JudgedAt */
/**
 * R14–R16, R38: when a phase starts: whether it has, when, the soonest it can, and when its checkpoint is due.
 * @typedef {{ started: boolean, at: string | null, earliest: string | null, due: string | null }} PhaseTime
 */
/**
 * R14–R16, R38: what `phaseTimes` is told: when the version was set, each phase's judgement by phase id, the reader of
 * the instant a track met its point, and the reader of the instant a duty occurrence's state met a phase's start.
 * @typedef {Object} PhaseTimesArgs
 * @property {string} setAt
 * @property {Map<string, JudgedAt>} judged
 * @property {(starts: PhaseStarts) => unknown} track the instant, read as an instant only when it is a string
 * @property {(phase: Phase, anchor: string) => string | null} [duty]
 */

/** Terms: an option's category. @type {readonly Category[]} */
export const CATEGORIES = Object.freeze(["mitigation", "legal", "awareness", "journalistic", "grassroots", "other"]);
/** R13: an option's dispositions; `open` is the default. @type {readonly Disposition[]} */
export const DISPOSITIONS = Object.freeze(["open", "chosen", "declined", "done", "blocked"]);
/** R13: the dispositions that need a reason. @type {readonly Disposition[]} */
export const NEEDS_REASON = Object.freeze(["declined", "blocked"]);
/** R21: a project's kinds of work. @type {readonly WorkKind[]} */
export const WORK_KINDS = Object.freeze(["reporting", "fixing", "legal", "oversight", "other"]);
/** R26: the keys no input or answer carries. @type {readonly string[]} */
export const REFUSED_KEYS = Object.freeze(["budget", "cost", "assignee", "hours", "significance", "priority", "score"]);
/** R9: a legal option's tiers; absent reads `undetermined`. @type {readonly Tier[]} */
export const TIERS = Object.freeze([1, 2, 3, "undetermined"]);
/** R16: a checkpoint's judgements. @type {readonly Judgement[]} */
export const JUDGEMENTS = Object.freeze(["met", "not_met"]);
/** R40: a plan's states (State Rules §4.4): open, paused, closed. @type {readonly PlanState[]} */
export const PLAN_STATES = Object.freeze(["open", "paused", "closed"]);
/** R41: the two standing offers for a matter that may be an infraction, in the matter's order. @type {readonly OfferKind[]} */
export const OFFER_KINDS = Object.freeze(["document_infraction", "chance_to_fix"]);
/** R41: a determined outcome that may be an infraction. @type {readonly string[]} */
export const INFRACTION_OUTCOMES = Object.freeze(["noncompliant", "unclear"]);
/** R43: the machine marks of v0.2 rule 1. @type {readonly MarkKind[]} */
export const MARK_KINDS = Object.freeze(["option_changed", "phase_start_holds", "next_routes"]);
/** R38: the states of a duty occurrence a phase may start on (K1466). @type {readonly DutyState[]} */
export const DUTY_STATES = Object.freeze(["met", "met_late", "overdue", "undetermined"]);

export const TITLE_MAX = 200;
export const REASON_MAX = 500;
export const SUMMARY_MAX = 200;
export const DETAIL_MAX = 5000;
export const WHY_MAX = 500;
export const NOTE_MAX = 500;
export const SUBJECTS_MAX = 50;
export const PHASES_MAX = 50;
export const DATES_MAX = 20;
export const CHECKPOINT_DAYS_MAX = 3650;
export const CLOSE_NOTE_MAX = 4000;
export const CLOSING_NOTES_MAX = 50;
export const MARKS_MAX = 50;
export const PLANS_PAGE_MAX = 200;
export const DUE_MAX = 500;
export const SOURCES_MAX = 50;
export const STAGE_MAX = 7;

const DAY_MS = 86400000;
/** An object that is not a list, read member by member. @param {unknown} v @returns {v is ObjRead} */
export const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** A list, read entry by entry (`Array.isArray`). @param {unknown} v @returns {v is readonly unknown[]} */
export const isList = (v) => Array.isArray(v);
/** Whether `v` is one of `list`'s values (`list.includes(v)`).
 *  @template {string | number} T @param {readonly T[]} list @param {unknown} v @returns {v is T} */
export const isIn = (list, v) => /** @type {readonly unknown[]} read only for `includes` */ (list).includes(v);
/** What a lookup found, used as the code uses it: where it found nothing, the `TypeError` that using `undefined` so
 *  throws, with the language's own message, is thrown (`null` likewise). Every caller looks up what its own data holds.
 *  @template T @param {T | undefined | null} v @param {string} message @returns {T} */
export const found = (v, message) => { if (v === undefined || v === null) throw new TypeError(message); return v; };
/** A string trimmed, or "" for anything else. @param {unknown} v @returns {string} */
export const str = (v) => (typeof v === "string" ? v.trim() : "");
/** A real calendar day written YYYY-MM-DD. @param {unknown} v @returns {v is string} */
export const isDay = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)
  && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
/** A line of words with no quotation mark, backslash or line break, of 1 to `max` characters (R1's and R4's text rule).
 *  @param {unknown} v @param {number} max @returns {v is string} */
export const isLine = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max && !/["\\\r\n]/.test(v);
const TOKEN = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/;
/** A token: an id or key of 1 to 80 characters. @param {unknown} v @returns {v is string} */
export const isToken = (v) => typeof v === "string" && TOKEN.test(v);

/* ---- subjects (Terms, R1, R3) ---- */

/** A subject as given, normalised: `{kind: "inquiry", inquiry, act?, standards?}` or `{kind: "outcome", determination,
 *  standard}`; null when it is neither.
 *  @param {unknown} s @returns {Subject | null} */
export function normSubject(s) {
  if (!isObj(s)) return null;
  if (s.kind === "inquiry") {
    if (!isToken(s.inquiry)) return null;
    /** @type {InquirySubject} */
    const out = { kind: "inquiry", inquiry: s.inquiry };
    if (s.act !== undefined && s.act !== null) { if (!isToken(s.act)) return null; out.act = s.act; }
    if (s.standards !== undefined && s.standards !== null) {
      if (!isList(s.standards) || s.standards.length > SUBJECTS_MAX || !s.standards.every(isToken)) return null;
      out.standards = [...new Set(s.standards)];
    }
    return out;
  }
  if (s.kind === "outcome") {
    if (!isToken(s.determination) || !isToken(s.standard)) return null;
    return { kind: "outcome", determination: s.determination, standard: s.standard };
  }
  return null;
}

/** R3: two subjects are the same when they name the same inquiry, or the same determination and standard.
 *  @param {Subject} s @returns {string} */
export const subjectKey = (s) => (s.kind === "inquiry" ? `inquiry:${s.inquiry}` : `outcome:${s.determination}#${s.standard}`);

/* ---- an option's addressee (R10: `actions` R9's shape) ---- */

/** R10: the arm of an addressee, or null when it is not one (never a private individual).
 *  @param {unknown} a @returns {AddresseeArm | null} */
export function addresseeArm(a) {
  if (!isObj(a)) return null;
  /** @param {string} k @param {number} [max] @returns {boolean} */
  const ok = (k, max = 500) => isLine(a[k], max);
  if (a.state === "named") {
    const kind = a.kind === undefined || a.kind === null ? "office" : a.kind;
    if (kind === "office") return ok("role") && ok("body") ? "office" : null;
    if (kind === "press" || kind === "organisation" || kind === "group") return ok("role") && ok("organisation") ? kind : null;
    return null;
  }
  if (a.state === "audience") return ok("description") ? "audience" : null;
  return null;
}

/** R54: the fields of a named addressee of a known kind that are stated empty: `role` (any kind), `organisation` (a
 *  press, organisation or group). A field that is absent, a kind that is not one, or any other shape lists none: that
 *  is not an incomplete addressee but not an addressee (R10's refusal).
 *  @param {unknown} a @returns {string[]} */
export function addresseeEmptyFields(a) {
  if (!isObj(a) || a.state !== "named") return [];
  const kind = a.kind === undefined || a.kind === null ? "office" : a.kind;
  if (!isIn(["office", "press", "organisation", "group"], kind)) return [];
  /** @param {string} k @returns {boolean} */
  const empty = (k) => { const v = a[k]; return typeof v === "string" && v.trim() === ""; };
  return ["role", ...(kind === "office" ? [] : ["organisation"])].filter(empty);
}

/** The addressee as the action's `counterparty` carries it (actions R9): its own keys only. Each field the arm names
 *  is one `addresseeArm` judged a line, so the fields read here are those lines.
 *  @param {unknown} a @returns {Addressee | null} */
export function addresseeOf(a) {
  const arm = addresseeArm(a);
  if (!isObj(a)) return null;
  const { role, body, organisation, description, level } = a;
  if (arm === "office" && isLine(role, 500) && isLine(body, 500))
    return { state: "named", kind: "office", role, body, ...(isLine(level, 80) ? { level } : {}) };
  if (arm === "audience" && isLine(description, 500)) return { state: "audience", description };
  if (arm && arm !== "office" && arm !== "audience" && isLine(role, 500) && isLine(organisation, 500))
    return { state: "named", kind: arm, role, organisation };
  return null;
}

/* ---- scenarios (R14, R15) ---- */

/** A phase's start as an object, read member by member: `plan_start` names none of `PhaseStarts`' members.
 *  @type {Readonly<PhaseStarts>} */
const NO_STARTS = Object.freeze({});
/** @param {PhaseStart} s @returns {Readonly<PhaseStarts>} */
const startsOf = (s) => (typeof s === "string" ? NO_STARTS : s);
/** A phase with no branches, read for its values. @type {Readonly<Branches>} */
const NO_BRANCHES = Object.freeze({});

/** R14: what is wrong with a scenario's phases, or the phases normalised. `chosen` is the set of chosen option ids;
 *  `subjects` maps a subject key to the subject. Answers `{phases}` or `{fault, index?, phase?, detail}` with `fault`
 *  one of `malformed`, `not_chosen`, `branch`, `cycle`, in that order of asking.
 *  @param {unknown} phases @param {PhasesContext} context @returns {PhasesChecked} */
export function checkPhases(phases, { chosen, subjects }) {
  if (!isList(phases) || !phases.length || phases.length > PHASES_MAX)
    return { fault: "malformed", index: null, detail: `phases is a list of 1 to ${PHASES_MAX} phases` };
  /** @type {Phase[]} */
  const out = [];
  /** @type {Set<string>} */
  const ids = new Set();
  for (let i = 0; i < phases.length; i++) {
    const p = phases[i];
    /** @param {string} detail @returns {PhaseFault} */
    const bad = (detail) => ({ fault: "malformed", index: i, detail });
    if (!isObj(p)) return bad("a phase is an object");
    if (!isToken(p.id) || ids.has(p.id)) return bad("a phase has an id of its own, a token used once in the scenario");
    ids.add(p.id);
    if (!isLine(p.name, TITLE_MAX)) return bad(`a phase has a name of 1 to ${TITLE_MAX} characters, with no quotation mark, backslash or line break`);
    if (!isList(p.options) || !p.options.every(isToken)) return bad("options is a list of the plan's option ids");
    const s = p.starts;
    /** @type {PhaseStart} */
    let starts;
    if (s === "plan_start") starts = "plan_start";
    else if (isObj(s) && Object.keys(s).length === 1 && isToken(s.after)) starts = { after: s.after };
    else if (isObj(s) && isToken(s.branch_of) && isIn(JUDGEMENTS, s.when) && Object.keys(s).length === 2)
      starts = { branch_of: s.branch_of, when: s.when };
    else if (isObj(s) && s.when_subject !== undefined && (s.reaches === "resolved" || s.reaches === "stage")) {
      const subj = normSubject(s.when_subject);
      if (!subj) return bad("when_subject names a matter of the plan");
      const stage = s.stage;
      if (s.reaches === "stage" && !(typeof stage === "number" && Number.isInteger(stage) && stage >= 1 && stage <= STAGE_MAX))
        return bad(`a track reaching a stage names the stage, 1 to ${STAGE_MAX}`);
      if (s.reaches === "resolved" && s.stage !== undefined && s.stage !== null) return bad("a track reaching resolved names no stage");
      starts = { when_subject: subj, reaches: s.reaches, ...(s.reaches === "stage" && typeof stage === "number" ? { stage } : {}) };
    } else if (isObj(s) && s.when_duty !== undefined) {
      const d = s.when_duty;
      if (Object.keys(s).some((k) => k !== "when_duty" && k !== "state") || !isObj(d)
          || Object.keys(d).some((k) => k !== "duty" && k !== "occurrence")
          || !isToken(d.duty) || !d.duty.startsWith("DUT-")
          || (d.occurrence !== undefined && d.occurrence !== null && !isToken(d.occurrence)))
        return bad("when_duty is {duty, occurrence?}: an obligation's id (DUT-...) and, if one is meant, one of its occurrence keys");
      if (!isIn(DUTY_STATES, s.state)) return bad(`a phase started by an obligation names its state, one of ${DUTY_STATES.join(", ")}`);
      starts = { when_duty: { duty: d.duty, ...(d.occurrence !== undefined && d.occurrence !== null ? { occurrence: d.occurrence } : {}) },
                 state: s.state };
    } else return bad("starts is plan_start, {after}, {branch_of, when}, {when_subject, reaches, stage?} or {when_duty: {duty, occurrence?}, state}");
    /** @type {Checkpoint | null} */
    let checkpoint = null;
    if (p.checkpoint !== undefined && p.checkpoint !== null) {
      const d = isObj(p.checkpoint) ? p.checkpoint.after_days : undefined;
      if (typeof d !== "number" || !Number.isInteger(d) || d < 1 || d > CHECKPOINT_DAYS_MAX || Object.keys(p.checkpoint).length !== 1)
        return bad(`a checkpoint is {after_days}, 1 to ${CHECKPOINT_DAYS_MAX}`);
      checkpoint = { after_days: d };
    }
    /** @type {string | null} */
    let condition = null;
    if (p.condition !== undefined && p.condition !== null) {
      if (typeof p.condition !== "string" || !p.condition.trim() || p.condition.length > NOTE_MAX)
        return bad(`a condition is words of 1 to ${NOTE_MAX} characters`);
      condition = p.condition;
    }
    /** @type {Branches | null} */
    let branches = null;
    if (p.branches !== undefined && p.branches !== null) {
      if (!isObj(p.branches) || !Object.keys(p.branches).length
          || !Object.entries(p.branches).every(([k, v]) => isIn(JUDGEMENTS, k) && isToken(v)))
        return bad("branches maps met and not_met to the phase each leads to");
      if (!checkpoint) return bad("a phase with branches has a checkpoint whose judgement they follow");
      /** @type {Branches} its entries, each checked above */
      const held = {};
      for (const [k, v] of Object.entries(p.branches)) if (isIn(JUDGEMENTS, k) && isToken(v)) held[k] = v;
      branches = held;
    }
    out.push({ id: p.id, name: p.name, options: [...new Set(p.options)], starts, checkpoint, condition, branches });
  }
  for (const [i, p] of out.entries()) {
    const miss = p.options.find((o) => !chosen.has(o));
    if (miss) return { fault: "not_chosen", index: i, option: miss, detail: `option ${miss} is not a chosen option of the plan` };
  }
  for (const [i, p] of out.entries()) {
    const s = startsOf(p.starts);
    const target = s.after ?? s.branch_of ?? null;
    if (target !== null && !ids.has(target))
      return { fault: "branch", index: i, phase: target, detail: `phase ${target} is not a phase of this scenario` };
    if (s.when_subject && !subjects.has(subjectKey(s.when_subject)))
      return { fault: "branch", index: i, subject: s.when_subject, detail: "that matter is not one the plan is about" };
    if (s.branch_of && !found(out.find((x) => x.id === s.branch_of), "Cannot read properties of undefined (reading 'checkpoint')").checkpoint)
      return { fault: "branch", index: i, phase: s.branch_of, detail: `phase ${s.branch_of} has no checkpoint to branch on` };
    for (const v of Object.values(p.branches || NO_BRANCHES))
      if (!ids.has(v)) return { fault: "branch", index: i, phase: v, detail: `phase ${v} is not a phase of this scenario` };
  }
  /* A phase depends on the phase it starts after or branches from; a branch makes its target depend on its phase. */
  /** @type {Map<string, Set<string>>} */
  const deps = new Map(/** @type {[string, Set<string>][]} none yet */ ([]));
  for (const p of out) deps.set(p.id, new Set());
  for (const p of out) {
    const s = startsOf(p.starts);
    const t = s.after ?? s.branch_of;
    if (t) found(deps.get(p.id), "Cannot read properties of undefined (reading 'add')").add(t);
    for (const v of Object.values(p.branches || NO_BRANCHES)) found(deps.get(v), "Cannot read properties of undefined (reading 'add')").add(p.id);
  }
  /** @type {Map<string, number>} */
  const state = new Map(/** @type {[string, number][]} none yet */ ([]));
  /** @param {string} id @returns {string | null} */
  const walk = (id) => {
    if (state.get(id) === 1) return id;
    if (state.get(id) === 2) return null;
    state.set(id, 1);
    for (const d of found(deps.get(id), "deps.get(...) is not iterable")) { const c = walk(d); if (c) return c; }
    state.set(id, 2);
    return null;
  };
  for (const p of out) {
    const c = walk(p.id);
    if (c) return { fault: "cycle", index: out.findIndex((x) => x.id === c), phase: c, detail: `phase ${c} is reachable from itself` };
  }
  return { phases: out };
}

/** @param {unknown} iso @returns {number} */
const ms = (iso) => (typeof iso === "string" ? Date.parse(iso) : NaN);
/** The UTC day of an instant in milliseconds. @param {number} msv @returns {string} */
export const dayOf = (msv) => new Date(msv).toISOString().slice(0, 10);
/** @param {number} msv @returns {string} */
const iso = (msv) => new Date(msv).toISOString().replace(/\.\d{3}Z$/, "Z");

/** R14–R16, R38: when each phase of a scenario version starts, derived, never stored. `setAt` is when the version was
 *  set (a `plan_start` phase starts then); `judged` maps a phase id to its judgement `{judged, at}`; `track(starts)`
 *  answers the instant another subject's track met R15's point, or null; `duty(phase, anchor)` answers the instant a
 *  duty occurrence's state met R38's start, or null, where `anchor` is when the phase's predecessor started it waiting:
 *  the judgement of a phase whose branch leads to it, else the version's setting (null: not yet led to). Each phase answers `{started, at, earliest, due}`:
 *  `at` its start when started; `earliest` the soonest it can start (its start when started, else from the phases it
 *  waits on and their checkpoints' days, null when it waits on a track); `due` the instant its checkpoint is due, when
 *  it has one and has started.
 *  @param {Phase[]} phases @param {PhaseTimesArgs} args @returns {Map<string, PhaseTime>} */
export function phaseTimes(phases, { setAt, judged, track, duty = () => null }) {
  /** @type {Map<string, Phase>} */
  const byId = new Map(phases.map((p) => [p.id, p]));
  /** @type {Map<string, PhaseTime>} */
  const memo = new Map(/** @type {[string, PhaseTime][]} none yet */ ([]));
  /** @param {string} id @returns {PhaseTime} */
  const ofPhase = (id) => {
    const had = memo.get(id);
    if (had !== undefined) return had;
    memo.set(id, { started: false, at: null, earliest: null, due: null });
    const p = found(byId.get(id), "Cannot read properties of undefined (reading 'starts')");
    /** @type {number | null} */
    let at = null;
    /** @type {number | null} */
    let earliest = null;
    const s = p.starts;
    /** @param {string} t @returns {{ q: PhaseTime, days: number }} */
    const after = (t) => {
      const q = ofPhase(t);
      const bt = found(byId.get(t), "Cannot read properties of undefined (reading 'checkpoint')");
      const days = bt.checkpoint ? bt.checkpoint.after_days * DAY_MS : 0;
      return { q, days };
    };
    if (s === "plan_start") { at = ms(setAt); earliest = at; }
    else if (s.after) {
      const { q: prior, days } = after(s.after);
      const j = judged.get(s.after);
      if (found(byId.get(s.after), "Cannot read properties of undefined (reading 'checkpoint')").checkpoint) { if (j) at = ms(j.at); }
      else if (prior.started) at = ms(prior.at);
      earliest = at ?? (prior.earliest === null ? null : ms(prior.earliest) + days);
    } else if (s.branch_of) {
      const { q: prior, days } = after(s.branch_of);
      const j = judged.get(s.branch_of);
      if (j && j.judged === s.when) at = ms(j.at);
      earliest = at ?? (j ? null : prior.earliest === null ? null : ms(prior.earliest) + days);
    } else if (s.when_subject) {
      const t = track(s);
      if (t) at = ms(t);
      earliest = at;
    } else if (s.when_duty) {
      /* R38: a branch leading here is its predecessor: it sets when the phase begins to wait, never starts it. */
      const led = phases.filter((o) => o.branches && Object.values(o.branches).includes(id));
      /** @type {number | null} */
      let anchor = led.length ? null : ms(setAt);
      for (const o of led) {
        const j = judged.get(o.id);
        if (j && found(o.branches, `Cannot read properties of null (reading '${j.judged}')`)[j.judged] === id
            && (anchor === null || ms(j.at) < anchor)) anchor = ms(j.at);
      }
      const t = anchor === null ? null : duty(p, iso(anchor));
      if (t) at = ms(t);
      earliest = at;
    }
    /* A phase named by another's branch starts at that judgement too (an obligation's phase waits on its state). */
    for (const o of phases) {
      if (!o.branches || (typeof s !== "string" && s.when_duty)) continue;
      for (const [k, v] of Object.entries(o.branches)) {
        if (v !== id) continue;
        const j = judged.get(o.id);
        if (j && j.judged === k && (at === null || ms(j.at) < at)) at = ms(j.at);
      }
    }
    const atv = at, ev = earliest;
    const started = atv !== null && Number.isFinite(atv);
    /** @type {PhaseTime} */
    const r = { started, at: started ? iso(atv) : null,
                earliest: started ? iso(atv) : ev !== null && Number.isFinite(ev) ? iso(ev) : null,
                due: started && p.checkpoint ? iso(atv + p.checkpoint.after_days * DAY_MS) : null };
    memo.set(id, r);
    return r;
  };
  return new Map(phases.map((p) => [p.id, ofPhase(p.id)]));
}

/** R19's branch check: the outcomes of a phase's checkpoint that lead nowhere.
 *  @param {Phase} p @param {Phase[]} phases @returns {Judgement[]} */
export function unbranched(p, phases) {
  if (!p.checkpoint) return [];
  return JUDGEMENTS.filter((k) => !(p.branches && p.branches[k])
    && !phases.some((o) => o.starts && typeof o.starts !== "string" && o.starts.branch_of === p.id && o.starts.when === k));
}
