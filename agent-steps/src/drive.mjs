/* agent-steps — the segment driver (R1–R5, R14–R16, R34, R41–R43; moved from `agent-worker`). `host` is the shell's six functions (R43). */
/* Requirement ids in the comments below are `agent-worker`'s, as they stood when this code moved (T51, K3850); `build/requirements/agent-steps.md` maps them to this module's. */
import { FIRST_STEP, LEVELS, BUDGET_BOUNDS, passLimit, nextStep, stepLog, applyJudgement, runContextTarget, advance, publishableState, resumeFrom, PLAN_FLOW, PLAN_MAX_PASSES, OPTION_KEYS, flowFor, nextPlanStep, planAdvance, applyPlanJudgement, resumeTargets } from "../../agent-harness/src/harness.mjs";
import { SUBSESSION_OPS } from "../../agent-harness/src/subsession.mjs";
import { converse, judgeTools, planJudgeTools, LOAD_LAYER, parentSystem, openRow, rowFacts } from "../../agent-model/src/model.mjs";
import { AI_RUN_STATE_MAX_BYTES } from "../../bio-plane/src/run-rules/index.mjs";
import { toolContent, droppedNote } from "./reads.mjs";
import { SEGMENT_END_BY } from "./names.mjs";
import { loggable, conditionFault, CONDITIONS, JUDGED_WITH_CONDITION, LOG_DETAIL_MAX } from "./entries.mjs";
import { planeAnswer, publishedPack, loadableLayers, loadLayer } from "./plane.mjs";
import { performStep, performPlanStep } from "./work.mjs";
import { localize } from "../../bio-plane/src/setup-words/index.mjs";
import { field, list, member, record as objectOf, spreadOf, stateWith } from "./kinds.mjs";
/** @import { Json, JsonList, JsonObject, RunState } from '../../agent-harness/src/harness.mjs' */
/** @import { LogSeq, PlaneCall, Ticked, Wall } from './kinds.mjs' */
/** @import { Clocked, Dropped, Drive, DriveOptions, Ended, Host, PlaneRefusal, Refused, SegmentEnd, TraceStep } from './index.mjs' */
/** @import { RunContext, RunSession } from '../../agent-harness/src/harness.mjs' */
/** @import { JsonObject as ModelJsonObject, ToolAnswer } from '../../agent-model/src/outcome.mjs' */

/** The run as `runContextTarget` reads it: its context's kind, id and questions. A session or a context that is not a
 *  plain object holds none, as reading `context`, `type` or `id` off it found none.
 *  @param {Json} session @returns {RunSession} */
const contextOf = (session) => {
  const ctx = objectOf(field(session, "context"));
  /** @type {RunSession} */
  const run = { context: null };
  if (ctx) {
    /** @type {RunContext} */
    const read = {};
    read.type = ctx.type ?? null;
    read.id = ctx.id ?? null;
    read.questions = ctx.questions ?? null;
    run.context = read;
  }
  return run;
};

/* THE ONLY BOUND ON THE DRIVER ITSELF, and it is not the run's budget.
 *
 * The run's budget (fetches, sub-sessions, wall time) is the RECORD's and is
 * spent through the plane. This is a different and smaller thing: a ceiling on
 * how many TABLE ROWS one invocation walks, so a table defect cannot spin an
 * isolate. It is deliberately not called a budget and it never appears as the
 * bound a run stopped on — a driver ceiling reported as a run's bound would be
 * this member's own fault read as a fact about the record, which is REC-52's
 * rule and the one this Worker already applies to a silent plane. */
export const MAX_STEPS = 400;

/* Left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"): a value handed to or taken from
   `agent-model` where its stated kinds cannot yet take what its own code takes, passed on as it is. Where: the run's mode
   and step, which agent-model states as strings (`ConverseArgs.mode`, `RowState`'s `mode` and `step`, `openRow`'s `step`)
   though its code reads any value (`isMode`, `String(step)`); the row's facts, a final call's input and an answer, which
   agent-model states with its own `Json`, a kind that admits any object, so they cannot be held as plain JSON
   (agent-harness' `Json`); and a tool's answer, whose `content` agent-model states never absent though its
   `toolResultContent` answers an absent one as null. Each stays unstated until agent-model states its own code. */
const unstated = (v) => v;

/* R99 — the clock `wallclock` is measured on: `env.CLOCK` when a function (a test injects one), else `Date.now`. */
/** @param {Clocked | null | undefined} env @returns {number} */
export const wallNow = (env) => (typeof env?.CLOCK === "function" ? Number(env.CLOCK()) : Date.now());

/** FL-3's DRIVER. It turns each row of `agent-harness`' table into plane calls
 *  and appends an observation entry for EVERY step — including the last one, and
 *  including the steps of a run that ends badly (§14b.6: log-always).
 *
 *  IT DECIDES NOTHING. `nextStep` picks the step, `stopBecause` names the bound,
 *  `applyJudgement` polices what a judgement may touch, and `adjustedFrom`
 *  answers F10's precondition. Every one of those is in `agent-harness`, is pure,
 *  and is driven directly by the suite as well as through this function — so a
 *  decision made here instead would be a decision nothing exhaustive covers. */
/**
 * @template {Clocked} E
 * @param {Readonly<Host<E>>} host the shell's six functions (R43)
 * @param {E} env the shell's `env`, handed to `host.askPlane` as given; only `CLOCK` is read here
 * @param {DriveOptions} opts
 * @returns {Promise<Drive>}
 */
export async function driveHarness(host, env, { runId, store, credential, judgements, maxSteps, account = null, model = null,
                                    deadline = null, progress = null, preflight = false }) {
  /* EVERY PLANE CALL IS COUNTED, AND THE COUNT IS WHAT SPENDS `runtime`.
     §14b.6 named `runtime-ceiling-reached` as a word the record had with no
     writer, and IS-9(d) as the item that builds the producer. This counter IS
     that producer: `runtime` is the platform's CPU/subrequest ceiling (D-54,
     D-56), a subrequest is what this member spends against it, and FL-1 measured
     the floor at 160 external subrequests per invocation. The harness spends;
     the PLANE decides the bound is exhausted and writes the condition at its own
     one exit. Nothing here emits the word. */
  let calls = 0;
  const { askPlane, refusal, planeSilent, planeRefused, modelSilent, modelRefused } = host;
  /** @type {PlaneCall} */
  const call = (op, query, body) => { calls += 1; return askPlane(env, op, credential, store, query, body); };
  /* R114: the plane calls a tick has already spent. A step's own tick spends the rest; a tick sent inside a step (a
     re-read's, R114) spends the calls since the last and moves this on. */
  const accounted = { at: 0 };
  /** @type {TraceStep[]} */
  const trace = [];
  /** @type {Refused[]} */
  const refusals = [];
  let logged = 0, submitted = 0, adjusted = 0, verbatimResubmits = 0;
  /* REC-100 / IC-130: every log entry the plane REFUSED, named with its step,
     and every step whose model-judged PRESENT was recorded as indeterminate
     because it could name nothing (`stepLog`'s note). Both are published. */
  /** @type {Refused[]} */
  const logRefused = [];
  let presentUnbacked = 0;

  /* THE RUN'S OWN FACTS COME FROM THE RECORD, NEVER FROM THE CALLER.
     The MODE above all: SK-4's gate is only a gate while the mode is the
     record's. A `mode` in the request body would be a gate the caller holds,
     which is the defect §14b.4 names one layer up. */
  const runRead = planeAnswer(await call("airun", { run: runId }), "airun");
  if (runRead.silent)
    return { refusal: planeSilent(runRead.silent) };
  /* D-276: this site DID check the answer, at the ENVELOPE. It is routed through
     `planeAnswer` so it also sees a refusal the control plane wrapped inside
     `result` — the shape the meaning read was actually refused in. A store-level
     refusal used to fall through here as a session-less body and be re-worded as
     this member's own NO_SUCH_RUN, which is a different sentence from the plane's
     and is the one thing a member may never do to a refusal (A6). */
  if (runRead.refused)
    return { refusal: planeRefused(runId, store,
      { status: 403, body: runRead.refused.plane ?? null }) };
  const session = runRead.result?.session ?? null;
  if (!session)
    return { refusal: refusal("NO_SUCH_RUN",
      localize("agent-steps.drive.the_plane_holds_no_run", "the plane holds no run under that id in this namespace, so there is nothing to continue. This member opens no run: a run's identity and its conditions are the plane's, and a member that could open one would be a machine deciding what it was formed under."), 404, { run_id: runId }) };

  /* R10, R57 (K1502, K1503, K1755) — THE MEMBER WHOSE ACT THE RUN RECORDS AND THE MEMBER WHOSE ACT THE ARRIVED ACCOUNT
     SERVES MUST BE THE SAME MEMBER. (T41; ai-runs R52, K2489) The run records the member whose act started it (a
     standing question's author) as `session.principal.ref` (`principal_claude_ref`, `member:<id>`) and the owner who
     pays as `session.principal.claude` (`member:<id>`, `project:<id>` or `group`), which is read here never: a run the
     group's or a project's key pays is still that member's act. This segment was handed the account that serves one
     member's act:
     that member's own reference, or the group's or a project's API key (`level: "group"`, `"project"`, R71), which
     serves that member's act and never the group's or the project's own, so the run stays that member's act. When the two members differ, driving on would spend one
     member's act on another's run, which K1502 forbids and nobody could audit. Refused before any step, naming both
     members (ids, never a secret); this member re-words neither. Every segment carries an account (R6), the stubbed
     `judgements` path included, so the check is made on every segment. */
  const recordedPayer = field(field(session, "principal"), "ref") ?? null;
  if (account && recordedPayer !== account.member)
    return { refusal: refusal("RUN_NAMES_A_DIFFERENT_PAYER",
      localize("agent-steps.drive.the_runs_own_record_says", "the run's own record says it is the act of {stringify}, but the Claude account handed to this segment serves {stringify_2}'s act ({v1}). A run is continued only under the account that serves the member whose act started it, never another member's (K1502, K1755, D-260), so no step was taken and the run stays as it was. The caller handed the account for the wrong member, or the run recorded the wrong member.", { stringify: String(JSON.stringify(recordedPayer)), stringify_2: String(JSON.stringify(account.member)), v1: String(account.level === "group"
        ? localize("agent-steps.drive.the_team_s_api_key_serving", "the team's API key, serving that member") : account.level === "project"
        ? localize("agent-steps.drive.the_project_s_account_serving", "the project's account, serving that member") : localize("agent-steps.drive.that_member_s_own_reference", "that member's own reference")) }),
      409, { run_id: runId, recorded: recordedPayer, supplied: account.member }) };

  /* R48 — THE PACK, AS THE PLANE PUBLISHED IT, HELD TO THE RUN'S RECORD, BEFORE ANY TURN. Only when model turns run:
     until then the pack instructs nothing and this changes nothing. */
  if (model) {
    const pub = planeAnswer(await call("agentpack"), "agentpack");
    if (pub.silent) return { refusal: planeSilent(pub.silent) };
    if (pub.refused) {
      const refused = planeRefused(runId, store, { status: 403, body: pub.refused.plane ?? null });
      await settleAtDispatch({ call, runId, session, code: pub.refused.code ?? "PLANE_REFUSED",
                               why: localize("agent-steps.drive.the_plane_refused_the_read_of", "the plane refused the read of the skill pack") });
      return { refusal: refused };
    }
    const pack = publishedPack(pub.result);
    const recordedSkill = field(field(session, "principal"), "skill") ?? null;
    if (!pack.ok || recordedSkill !== pack.pack.version) {
      /* R107: the run cannot continue under another pack, and the plane's lease would lapse with its composed work unwritten. */
      const lapse = await settleAtDispatch({ call, runId, session, code: "SKILL_VERSION_MISMATCH",
        why: pack.ok ? localize("agent-steps.drive.the_run_recorded_recordedskill_and", "the run recorded {recordedSkill} and the plane publishes {version}", { recordedSkill: String(recordedSkill), version: String(pack.pack.version) })
          : localize("agent-steps.drive.the_plane_published_no_skill", "the plane published no skill pack this member can use ({why})", { why: String(pack.why) }) });
      /** @type {JsonObject} */
      const named = { run_id: runId, recorded: recordedSkill, rendered: pack.ok ? pack.pack.version : null };
      if (!pack.ok) { named.rendered_basis = "UNDETERMINED"; named.pack_absent = pack.why; }
      if (lapse) named.lapse = lapse;
      return { refusal: refusal("SKILL_VERSION_MISMATCH",
        localize("agent-steps.drive.v1_no_turn_was_taken", "{v1} No turn was taken.{v2}", { v1: String(pack.ok
          ? localize("agent-steps.drive.the_run_s_record_says_it", "the run's record says it runs under one skill pack and the pack the plane publishes is another, so its model would be instructed by words the record does not name.")
          : localize("agent-steps.drive.the_plane_published_no_skill_instruct", "the plane published no skill pack this member can instruct a model with, so the pack's version is UNDETERMINED and cannot be held to the one the run recorded ({why}).", { why: String(pack.why) })), v2: String(lapse
          ? localize("agent-steps.drive.the_run_cannot_be_continued", " The run cannot be continued under another pack, so what it composed was written where the plane accepted it and the run was closed (R107).")
          : localize("agent-steps.drive.the_run_is_resumable", " The run is resumable once the two agree.")) }), 409,
        named) };
    }
    const { pack: held } = pack;
    model.pack = held;
    model.messages = [];
    model.system = parentSystem(held);
    /* R52: a plan-mode run judges with `optionPropose`'s fields only; every other mode with the search table's. */
    /* R56 (K1479, K1502, K1755): the `suggestions` layer is loadable only when the switch that governs the act is on. */
    model.layers = loadableLayers(held, model.suggestions);
    model.tools = [LOAD_LAYER(model.layers),
                   /* R117 (agent-model R23): the record's conditions, so the judging tools offer them and a model names one. */
                   ...(field(session, "mode") === "plan" ? planJudgeTools(OPTION_KEYS) : judgeTools(LEVELS, CONDITIONS))];
  }

  /* §14b.7 — A RESUMED RUN READS ITS OWN LOG AND CONTINUES.
     The count is what the table needs; the entries are what a later reader
     needs. Both come from PL-5's `op=airunlog`, in `seq` order, which is why
     that read keeps ASCENDING order and cuts at the END. */
  const logRead = planeAnswer(await call("airunlog", { run: runId }), "airunlog");
  if (logRead.silent) return { refusal: planeSilent(logRead.silent) };
  /* D-276's CLASS. This read was TRANSPORT-checked only, so a refused
     `op=airunlog` left `entries` unreadable and `resumedFrom` at 0 — this member
     stating "there is no prior log" about a run whose log the record had just
     declined to show it, and then publishing that as `resumed_from`. It is
     treated exactly as a refused `op=airun` above is: a run's own facts are the
     record's, and a segment that cannot read them does not proceed on a guess. */
  if (logRead.refused)
    return { refusal: planeRefused(runId, store,
      { status: 403, body: logRead.refused.plane ?? null }) };
  const priorLog = logRead.result ?? {};
  const entries = priorLog.entries;
  const resumedFrom = Array.isArray(entries) ? entries.length : 0;
  /* R99 (R085-18; K3501 (e)): the wall time the `wallclock` bound measures. Each tick carries the milliseconds since the
     segment's previous tick (its start for the first), never negative; `env.CLOCK`, when a function, is the clock (a
     test's), else `Date.now`. */
  /** @type {Wall} */
  const wall = { last: wallNow(env), extra: 0,
                 /* a tick other than a step's spends wall time the table's copy of the budget has not seen: kept for the next
                    step's update of it */
                 spend() { const ms = this.take(); this.extra += ms; return ms; },
                 take() { const now = wallNow(env), ms = Math.max(0, Math.round(now - this.last)); this.last = now; return ms; } };
  /* THE ADDRESS OF A LOOK THIS SEGMENT WRITES: `log:<seq>`, the ordinal `op=airunlog` answers (agent-harness R7's reports
     cite it as `observed_at`). Knowable only from a whole log: a truncated read leaves it UNDETERMINED. */
  /** @type {LogSeq} */
  const logSeq = { wall, next: () => (priorLog.truncated === true ? null : resumedFrom + logged + 1),
                   landed: () => { logged += 1; },
                   refused: (named) => { logRefused.push(named); refusals.push(named); },
                   runtimeExtra: 0,
                   /* R114: one log entry in its own tick, sent the moment it is made, spending the plane calls made since the
                      last tick (itself included) and the wall time since. `{silent}` when the plane did not answer;
                      `{landed}` whether the entry was appended; `{ended}` when the plane ended the run by it. */
                   tickEntry: async (entry, at) => {
                     const spend = calls - accounted.at + 1;
                     const sent = await call("airuntick", null,
                       { run: runId, log: [loggable(entry).entry], consume: { runtime: spend, wallclock: wall.spend() } });
                     accounted.at = calls;
                     logSeq.runtimeExtra += spend;
                     if (!sent.reached) return { silent: sent };
                     const answer = planeAnswer(sent, "airuntick");
                     const t = answer.result ?? {};
                     const bad = Array.isArray(t.refused) ? t.refused : [];
                     /* R26, R92: a tick answered `found: false`, or refused whole, appended nothing. */
                     const whole = t.found === false || (t.ticked === false && t.code != null);
                     if (answer.refused || bad.length || whole) {
                       /** @type {Array<PlaneRefusal | Json>} */
                       const faults = answer.refused ? [answer.refused] : whole ? [t] : bad;
                       for (const r of faults)
                         logSeq.refused({ at: "airuntick.log", step: at.step, to: at.to,
                                          code: field(r, "code") ?? field(r, "reason") ?? null,
                                          check: field(r, "check") ?? null, plane: field(r, "plane") ?? r ?? null });
                       return { landed: false };
                     }
                     logSeq.landed();
                     const end = t.ended;
                     /** @type {Ticked} */
                     const ticked = { landed: true };
                     if (end) ticked.ended = { bound: field(end, "bound") ?? null, condition: field(end, "condition") ?? null,
                                               by: SEGMENT_END_BY.plane };
                     return ticked;
                   } };

  /** @type {JsonObject} */
  const budget = {};
  for (const b of list(field(session, "budget")))
    budget[String(member(b, "bound"))] = { allowed: Number(member(b, "allowed")) || 0, consumed: Number(member(b, "consumed")) || 0 };

  /* FL-11 (§11 item 5, RULE 1'S TARGET, BOB #28) — THE RUN'S TARGET IS SEEDED HERE, FROM THE RUN'S OWN
     CONTEXT AS THE RECORD HOLDS IT, and never from the request body or a judgement (`target` is
     NOT_JUDGEABLE). Before FL-11 nothing set it, so the empty-level candidates and dedup's read went out
     naming no question and the plane refused every table-made suggestion. `runContextTarget` says why it
     holds what it holds; a project run's target is UNDETERMINED there and stated, never the project id. */
  const seeded = runContextTarget(contextOf(session));
  const mode = field(session, "mode"), plan = field(session, "plan"), origin = field(session, "origin"),
        response = field(session, "response");

  /** @type {RunState} */
  let state = {
    step: FIRST_STEP,
    mode,
    target: seeded.target, targetBasis: seeded.basis,
    pass: 0,
    /* R50: mode `plan` walks one pass; R15's limit otherwise. */
    maxPasses: mode === "plan" ? PLAN_MAX_PASSES
      : passLimit(field(session, "max_passes")),
    /* R51: the plan a plan-mode run proposes to is the run's own (ai-runs R46, R19), never the caller's. */
    planId: typeof plan === "string" && plan ? plan : null,
    /* R78: a re-examination run's origin and the response it re-examines, the record's (ai-runs R77, R19), never the
       caller's. */
    origin: typeof origin === "string" ? origin : null,
    response: typeof response === "string" && response ? response : null,
    resumedFrom,
    budget,
    targets: [], reports: [], candidates: [], queue: [],
    refusal: null, adjusted: false, submission: null,
    level: null, observed: null, governed: false, condition: null,
  };
  /* R11, N153 — A RESUMED RUN CONTINUES AT THE STATE ITS LAST TICK PUBLISHED (ai-runs R19's `state`), and starts from
     the `resume` row when there is none. The gate still comes first: the published state names where the table goes
     AFTER `resume`, and carries only the table's own fields (`resumeFrom`), never the mode, target, limit or budget. */
  const FLOW = flowFor(mode);
  const planMode = FLOW === PLAN_FLOW;
  const resumed = resumeFrom(field(session, "state") ?? null, FLOW);
  const resumedAt = resumed.at;
  state = stateWith(state, (s) => {
    if (resumedAt) {
      for (const [k, v] of Object.entries(resumed.state ?? {})) s[k] = v;
      s.resumeAt = resumedAt; s.resumeBasis = null;
    } else { s.resumeAt = null; s.resumeBasis = resumed.basis; }
  });

  /* Judgements are consumed IN ORDER and matched to the step that asks for one.
     A judgement offered for a step the table does not judge is refused by
     `applyJudgement` reaching nothing, and a step that judges with none supplied
     simply carries the state forward — an absent judgement is not an error, it
     is a run whose model had nothing to add. */
  let jx = 0;
  /** @type {Ended | null} */
  let ended = null;
  let steps = 0, closeRefused = false;
  /** @type {Json} */
  let segmentStopped = null;
  /* R91: the run's facts are read and held to the account and the pack: everything a refusal "before the segment
     starts" answers. `preflight` stops here, for `/run` to answer those refusals before it hands the segment over. */
  if (preflight) return { ready: true };
  if (progress) progress.started = true;
  wall.last = wallNow(env);

  while (steps < maxSteps) {
    /* R91: the segment's wall bound, met between steps (a durable segment runs inside an alarm, which has a wall limit
       of its own); the segment stops and the run does not, as at its turn or byte bound. */
    if (deadline != null && Date.now() >= deadline) { segmentStopped = "wall"; break; }
    steps += 1;
    accounted.at = calls;
    const row = FLOW[String(state.step)];

    /* THE JUDGEMENT, AND THE ONE DOOR IT COMES THROUGH. Supplied by the caller in order, or (R58; agent-model R1) made by
       a model turn at every judged row but `collect`, whose judgements are the sub-sessions' REPORTS (agent-harness R7). */
    /** @type {Json | undefined} */
    let judgement;
    /** @type {Dropped[]} */
    let factsDropped = [];
    if (row && row.judged && model && state.step !== "collect") {
      /* R61 (F5; agent-model R12): THE ROW'S FACTS ARE RECORD TEXT, AND REACH THE MODEL ONLY AS A TOOL'S RESULT.
         `openRow` appends the row's own prompt (the step and the row) and then the facts it judges over as the result of
         `read_facts` (which `converse` answers again from the transcript if the model calls it), text only (R63). */
      const { content: facts, dropped } = toolContent(unstated(rowFacts(unstated(state), LEVELS)));
      factsDropped = dropped;
      openRow(model.messages, unstated(state.step), row, facts);
      const half = model;
      /** @param {string} name @param {ModelJsonObject} input @returns {Promise<ToolAnswer>} */
      const onTool = async (name, input) => {
        if (name === "load_layer") return unstated(loadLayer(half, unstated(input)));
        return { content: localize("agent-steps.drive.this_step_is_judged_by", "this step is judged by judge_{step}", { step: String(state.step) }), error: true };
      };
      const got = await converse({
        reference: model.reference, runner: model.runner, mode: unstated(state.mode), meter: model.meter, system: model.system,
        messages: model.messages, tools: model.tools, finalTool: `judge_${state.step}`, ...model.traced,
        /* R117: a `condition` outside the record's vocabulary is handed back once, on the two rows that carry one. */
        checkFinal: JUDGED_WITH_CONDITION.has(String(state.step)) ? unstated(conditionFault) : undefined,
        onTool,
      });
      model.spent(got, state.mode);
      if ("silent" in got && got.silent) return { refusal: modelSilent(got.silent, runId) };
      if ("refused" in got && got.refused) return { refusal: modelRefused(got.refused, runId) };
      if ("stopped" in got && got.stopped) { segmentStopped = got.stopped; break; }
      if ("answer" in got && got.answer) judgement = unstated(got.answer);
    } else if (row && row.judged && !model && jx < judgements.length) {
      judgement = judgements[jx];
      jx += 1;
    }
    if (judgement !== undefined) {
      /* A judgement that is not a plain object judges nothing, as `applyJudgement` reads it. */
      const applied = planMode ? applyPlanJudgement(state, judgement) : applyJudgement(state, objectOf(judgement));
      /** @type {JsonList} */
      const overreach = [];
      if (!applied.ok) for (const f of applied.overreach) overreach.push(f);
      if (!applied.ok)
        return { refusal: refusal("JUDGEMENT_OVERREACH", applied.detail, 400,
          { step: state.step, fields: overreach }) };
      state = applied.state;
    }

    /* WHAT THE ROW DOES, IN PLANE CALLS. */
    const work = planMode ? await performPlanStep(call, state, runId)
      : await performStep(call, state, runId, model, logSeq);
    if (work.silent) return { refusal: planeSilent(work.silent) };
    const modelEnded = work.model;
    if (modelEnded && "silent" in modelEnded && modelEnded.silent) return { refusal: modelSilent(modelEnded.silent, runId) };
    if (modelEnded && "refused" in modelEnded && modelEnded.refused) return { refusal: modelRefused(modelEnded.refused, runId) };
    /* D-611: the segment's turns or bytes ran out inside the step. The SEGMENT stops; the run does not, and what
       the step already logged stays logged. */
    if (work.stopped) { segmentStopped = work.stopped; break; }
    /* R114: a tick sent inside the step (a re-read's) was answered by the plane ending the run: the segment is over. */
    if (work.planeEnded) { ended = work.planeEnded; state = work.state ?? state; break; }
    /* THE SPAWN CONTRACT COULD NOT BE COMPOSED, AND THE RUN STOPS RATHER THAN
       FANNING OUT ANYWAY. This is the §14 fence firing: the plane's search-half
       payload arrived carrying the lens, or carrying nothing at all. Continuing
       would mean a run that searched under a bias nobody can afterwards prove it
       did not use — so it refuses, names the level it was composing for, and
       passes the plane's payload nowhere. 502, because the fault is upstream of
       this member and reporting it as this member's would be REC-52's rule read
       backwards. */
    if (work.contract)
      return { refusal: refusal(work.contract.code, work.contract.detail, 502,
        { level: work.level ?? null, run_id: runId }) };
    /* D-276: THE PLANE REFUSED A CALL THIS STEP CANNOT CONTINUE WITHOUT, and its
       refusal is passed through in the plane's own words rather than re-worded
       into a statement about this member's inputs. */
    if (work.planeRefusal)
      return { refusal: planeRefused(runId, store,
        { status: 403, body: work.planeRefusal.plane ?? null }) };
    /* A STEP MAY REFUSE MORE THAN ONCE — see the acquisition loop and the
       citation re-reads. Publishing the last one only would make the run's own
       refusal list shorter than the run's refusals. */
    if (work.refused) refusals.push(...(Array.isArray(work.refused) ? work.refused : [work.refused]));
    /* Every answer of a step that goes on carries its state. */
    state = work.state ?? state;
    if (work.submitted) submitted += 1;
    /* R52: the plane counts `proposals` (run-rules R13) and this member sends no figure for it; the copy here follows
       the plane's count so the table stops on the bound (R50), and the record's figure is read again next segment. */
    /* The budget is the one this segment built: a plain object of `{allowed, consumed}` lines, `consumed` a number. */
    const proposals = objectOf(field(state.budget, "proposals"));
    if (work.proposed && proposals) {
      /** @type {JsonObject} */
      const line = { ...proposals };
      line.consumed = Number(proposals.consumed) + 1;
      /** @type {JsonObject} */
      const counted = { ...spreadOf(state.budget) };
      counted.proposals = line;
      state = stateWith(state, (s) => { s.budget = counted; });
    }
    if (work.verbatim) verbatimResubmits += 1;
    if (state.step === "adjust" && state.adjusted) adjusted += 1;

    const decision = planMode ? nextPlanStep(state) : nextStep(state);
    /* R63: a drop of a file's bytes, from the row's facts or a sub-session's reads, is named in the step's trace. */
    const dropNote = droppedNote([...factsDropped, ...(work.dropped || [])]);
    const stepNote = [work.note, dropNote].filter(Boolean).join("; ");
    /** @type {TraceStep} */
    const traced = { step: state.step, to: decision.step, why: decision.why };
    if (stepNote) traced.note = stepNote;
    trace.push(traced);

    /* LOG-ALWAYS, AND IT IS A TICK RATHER THAN A SEPARATE WRITE. The tick is
       ONE call that appends what was observed, spends the budget and extends
       the lease — PL-5's own ordering, chosen so partial results survive a
       death that happens next. Consuming through it is also why nothing here
       writes `runtime-ceiling-reached`: a tick that spends the last of a budget
       ends the run through the plane's one exit and the plane writes the
       condition. */
    const spentThisStep = calls - accounted.at + 1; /* +1: the tick is a subrequest too */
    /** @type {{[bound: string]: number}} */
    const consume = { ...(work.consume || {}) };
    consume.runtime = spentThisStep;
    consume.wallclock = wall.take();
    /* R26, K148: the entry only when the step's judgement states a look; a step that looked at nothing still
       ticks, for its spend and its lease, and sends no entry. */
    /* R92: in the record's own words — a condition outside its vocabulary, or a governed definitive look, was refused
       per entry, so the log stayed empty (`loggable`). */
    /* The step's look, as `stepLog` makes it, field by field. */
    const look = stepLog(state, decision);
    /** @type {JsonObject | null} */
    let shown = null;
    if (look) shown = { level: look.level, subject: look.subject, state: look.state, governed: look.governed,
                        condition: look.condition, terminal: look.terminal, bound: look.bound, detail: look.detail };
    const entry = loggable(shown).entry;
    /* R101: entries the step itself states beside its look (`dedup`'s drops), in the record's own words like the rest. */
    const stated = (Array.isArray(work.logEntries) ? work.logEntries : []).map((e) => loggable(e).entry);
    /** @type {JsonList} */
    const sentEntries = [...(entry ? [entry] : []), ...stated];
    if (entry && state.observed === "PRESENT") presentUnbacked += 1;
    /* R11, N153: the tick also publishes where the table goes next, so a later segment continues there. The gate's
       tick publishes nothing: until `resume` has moved on, the resume point is the one the record already holds. */
    const after = planMode ? planAdvance(state, decision) : advance(state, decision);
    /* R49: the state stays within ai-runs' ceiling; one that would not is published as its pass restarted, and the
       step's trace says so (the answer's keys are R28's). */
    const published = typeof after.step === "string" && resumeTargets(FLOW).includes(after.step)
      ? publishableState(after, AI_RUN_STATE_MAX_BYTES, FLOW) : null;
    if (published) {
      if (published.restarted) {
        const last = trace[trace.length - 1];
        /* the step's own trace, pushed above */
        if (last) last.note = localize("agent-steps.drive.v1_the_tables_state_is", "{v1}the table's state is {bytes} bytes, over the {limit} a run's state may hold (ai-runs R45), so this tick publishes the pass restarted at '{at}' and a later segment re-does it rather than resume from a state the record refuses", { v1: String(last.note ? `${last.note}; ` : ""), bytes: String(published.restarted.bytes), limit: String(published.restarted.limit), at: String(published.restarted.at) });
      }
    }
    /* ai-runs R48: the usage of every model call since the last tick, counted for the member whose account carried it. */
    /** @type {JsonList} */
    const usage = [];
    if (model) usage.push(...model.drain());
    /** @type {JsonObject} */
    const sent = { run: runId, log: sentEntries, consume };
    if (published) sent.state = published.state;
    if (usage.length) sent.usage = usage;
    const tick = await call("airuntick", null, sent);
    if (!tick.reached) return { refusal: planeSilent(tick) };
    /* R26, R43 — D-276's class at the tick: a refusal of the whole tick nested in `result` is a refusal, never
       an entry that landed. */
    const tickAnswer = planeAnswer(tick, "airuntick");
    /* R26: a tick the plane answered `found: false` (no such run, `ai-runs`) appended nothing: it is a refusal of the
       tick in the plane's words, never an entry that landed (T41 B6: a run the plane never opened counted `logged`). */
    const noRun = !tickAnswer.refused && tickAnswer.result?.found === false;
    /* R92: a tick refused whole answers `ticked: false` with its code and no `ok` (ai-runs' gates, figures, state and
       usage), so it appended nothing: a refusal of the tick, never an entry that landed. */
    const tickRefused = !tickAnswer.refused && !noRun && tickAnswer.result?.ticked === false
      && tickAnswer.result?.code != null;
    if (noRun || tickRefused) {
      refusals.push({ at: "airuntick", code: tickAnswer.result?.code ?? null, check: tickAnswer.result?.check ?? null,
                      plane: tick.body ?? null });
    } else if (tickAnswer.refused) {
      /* R49: `AI_RUN_STATE_TOO_LARGE` (ai-runs R45) among them — a refusal of this tick, never the plane failing; the
         segment carries on. */
      refusals.push({ at: "airuntick", code: tickAnswer.refused.code, check: tickAnswer.refused.check,
                      plane: tickAnswer.refused.plane });
    } else {
      const t = field(tick.body, "result") ?? tick.body;
      /* REC-100 / IC-130 — A TICK THAT ANSWERED ok IS NOT AN ENTRY THAT LANDED.
         `op=airuntick` appends entry by entry and REFUSES per entry, returning
         `appended` and `refused[]` beside `ok: true` — §14b.7's partial results,
         so one bad entry cannot cost the budget spend or the lease. This site
         used to count `logged += 1` off the envelope alone, so a refused entry
         vanished: the run reported it logged and the record never held it. That
         is the D-276 class (a refusal inside a well-formed answer) at the one
         op whose refusals are PER ENTRY rather than per call.
         So: count what the plane says it APPENDED, and carry every refused entry
         into the run's own `refusals` (in the plane's words, never re-worded)
         and into `log_refused`, naming the step it came from. A plane that does
         not publish `appended` is read as having appended what it did not
         refuse, which is the plane's own contract (appended + refused = sent). */
      const refusedEntries = list(field(t, "refused"));
      const appended = field(t, "appended");
      const appendedNow = appended != null && Number.isFinite(Number(appended))
        ? Number(appended)
        : (field(t, "ticked") === false ? 0 : Math.max(0, sentEntries.length - refusedEntries.length));
      logged += appendedNow;
      for (const r of refusedEntries) {
        const code = field(r, "code") ?? field(r, "reason") ?? null, check = field(r, "check") ?? null;
        const fault = field(r, "referent_fault");
        /** @type {Refused} */
        const named = { at: "airuntick.log", step: state.step, to: decision.step, code, check };
        if (fault) named.referent_fault = fault;
        named.plane = r ?? null;
        logRefused.push(named);
        refusals.push(named);
      }
      /* THE BUDGET AS THE RECORD NOW HOLDS IT. Re-read rather than decremented
         locally: a run resumes across invocations and a second copy of the
         count is a second answer that ages. */
      /** @type {JsonObject} */
      const held = { ...spreadOf(state.budget) };
      state = stateWith(state, (s) => { s.budget = held; });
      /** @param {string} k @param {number} more */
      const spend = (k, more) => {
        const line = objectOf(held[k]);
        if (!line) return;
        /** @type {JsonObject} */
        const now = { ...line };
        now.consumed = Number(line.consumed) + more;
        held[k] = now;
      };
      for (const [k, v] of Object.entries(consume)) spend(k, Number(v));
      if (wall.extra) spend("wallclock", wall.extra);
      wall.extra = 0;
      if (logSeq.runtimeExtra) spend("runtime", logSeq.runtimeExtra);
      logSeq.runtimeExtra = 0;
      /* THE PLANE ENDED IT. This is the `runtime` path above all: the harness
         spends and the plane decides, so an ending that arrives HERE rather than
         from the table is the record telling this member something it could not
         have known. It is recorded with WHO decided it, because "the table
         stopped" and "the plane stopped it" are different facts. */
      const end = field(t, "ended");
      if (t && end) {
        ended = { bound: field(end, "bound") ?? null, condition: field(end, "condition") ?? null,
                  by: SEGMENT_END_BY.plane };
        break;
      }
    }
    /* A LOOK BELONGS TO THE STEP THAT MADE IT: it is not carried into the next step's entry. */
    /** @param {RunState} s */
    const unlook = (s) => { s.level = null; s.observed = null; s.governed = false; s.condition = null; };
    state = stateWith(state, unlook);

    if (decision.step === "close") {
      /* THE ORDINARY EXIT, NAMING THE BOUND (C-22.5). The plane refuses a close
         that names none rather than inferring "completed" from silence, so the
         bound the TABLE computed is handed over explicitly. */
      const closed = planeAnswer(
        await call("airunclose", null, { run: runId, bound: decision.bound || "completed" }),
        "airunclose");
      if (closed.silent) return { refusal: planeSilent(closed.silent) };
      /* D-276's CLASS, AND THIS ONE IS A CLAIM ABOUT THE RECORD ITSELF. `ended`
         says the run ENDED and names who ended it; it used to be written from a
         transport check, so a REFUSED close published `ended: { bound, by: "the
         table" }` for a run the record still holds open. A run reported as
         terminated when the plane declined to terminate it is the record
         claiming more than it can support. The refusal is named and `ended`
         stays null, which is the honest "this segment did not end it". */
      /* The pass a close completes is counted (R50's one pass; `advance` leaves R15's count as it was). */
      if (closed.refused) { refusals.push(closed.refused); closeRefused = true; state = stateWith(state, (s) => { s.step = "close"; s.pass = after.pass; }); break; }
      ended = { bound: decision.bound || "completed", by: SEGMENT_END_BY.table };
      state = stateWith(state, (s) => { s.step = "close"; s.pass = after.pass; });
      break;
    }
    /* THE ONE PLACE THE REFUSAL IS CARRIED FORWARD, AND IT IS CARRIED TO EXACTLY
       ONE ROW. `adjust` needs both the refusal and the bytes that earned it, or
       `adjustedFrom` has nothing to compare and F10's precondition becomes a
       promise. Every other transition CLEARS them, so a stale refusal cannot
       route a later step into an adjust it did not earn.
       THE PASS COUNTER MOVES WHEN A PASS IS **DONE**, NOT WHEN ONE STARTS, AND
       THE DIFFERENCE IS OFF-BY-ONE IN THE DIRECTION THAT MATTERS. Counting on
       entry to `plan` makes `maxPasses: 1` mean ZERO completed passes — the run
       fans out over nothing and closes reporting `completed`, which is an empty
       run wearing a finished run's answer, and this suite's own empty-run arm is
       what distinguishes those. `next-pass` is the row that means "a pass
       finished", so it is the row that counts. Both are `advance`, the move the
       tick above published. */
    const budgetNow = state.budget;
    state = stateWith(after, (s) => { s.budget = budgetNow; unlook(s); });
  }

  /** @type {SegmentEnd} */
  let segmentEnd = { by: null, done: false };
  if (ended) segmentEnd = { by: ended.by, done: true };
  else if (closeRefused) segmentEnd = { by: SEGMENT_END_BY.refusal, done: false };
  return {
    mode: state.mode, trace, passes: state.pass, ended, logged, submitted,
    /* FL-11: the question this run's readings default to, and WHY — published so a reader can check it
       against the run's context rather than take it on this member's word. */
    target: { id: state.target ?? null, basis: state.targetBasis ?? null },
    refusals, adjusted, verbatimResubmits, resumedFrom, logRefused, presentUnbacked,
    /* FL-5's FACTS, PUBLISHED RATHER THAN HELD. FL-3 computed the fence's answer
       into a local nobody could read and asserted it by grepping a note — which
       measured nothing (see the fan-out step). What a suite, and a later reader,
       actually need is the object a sub-session WAS HANDED. So the contracts
       themselves go on the wire: whatever is true of the spawn contract can then
       be read off the answer rather than taken on the member's word. They are the
       LAST pass's, and the field says so. */
    fanout: {
      of_pass: state.pass, levels: LEVELS, scope: SUBSESSION_OPS,
      contracts: state.contracts || [],
    },
    reportsTaken: (state.reports || []).length,
    /* NAMED, NEVER A COUNT ALONE. A refused return is a component of this system
       breaking its contract; a bare number would say it happened and not what. */
    reportsRefused: state.reportsRefused || [],
    citationsReread: state.rereads || 0,
    /* D-220: the LAST pass's holdings, like `fanout`. Null when no `collect` ran,
       which is "nothing was counted", not "nothing is held". */
    holdings: state.holdings ?? null,
    budget: BUDGET_BOUNDS.map((b) => {
      /** @type {JsonObject} */
      const line = { bound: b };
      for (const [k, v] of Object.entries(spreadOf(field(state.budget, b) || { allowed: 0, consumed: 0 }))) line[k] = v;
      return line;
    }),
    segmentStopped,
    /* R91: how this segment ended, for its `segment_end`: the run ended (by the table or the plane's exit), the plane
       refused its close, or (`by` null) the segment met one of its own bounds (turns, bytes, wall, or `max_steps`). */
    segmentEnd,
  };
}

/** R107 (R085; S4 N1, N4; K3557) — A RUN REFUSED AT DISPATCH DOES NOT LAPSE SILENTLY. The pack a run recorded at its open
 *  never comes back once the plane publishes another, so a segment refused for it (or for the read of it) can never be
 *  continued, and the plane's lease would end the run with what it composed unwritten and no word of why. After the payer
 *  check (a run that is not this account's is touched by nothing, R10), for a run that has done work: the candidates its
 *  published state holds and has not written are written through `op=suggest` where the plane accepts them (a refusal is
 *  named, not retried or adjusted), one tick logs the refusal by name, and the run is closed on `lease`, which stops it
 *  (status `stopped`, never `completed`). A run that has done nothing, a plan-mode run's proposals (not `suggest`'s) and a
 *  plane that does not answer are left as they were. Returns `{written, not_accepted, closed}` or null; it never throws. */
/**
 * @typedef {{[key: string]: Json | undefined, written: string[], not_accepted: JsonObject[], closed: boolean}} Lapse
 *   what a run refused at dispatch wrote and whether it was closed (R107); plain JSON
 */
/**
 * @param {{call: PlaneCall, runId: string, session: Json, code: Json, why: string}} args
 * @returns {Promise<Lapse | null>}
 */
export async function settleAtDispatch({ call, runId, session, code, why }) {
  try {
    const flow = flowFor(member(session, "mode"));
    const resumed = resumeFrom(member(session, "state") ?? null, flow);
    const st = resumed.at ? resumed.state : null;
    if (!st) return null;
    const seeded = runContextTarget(contextOf(session));
    /* what the state holds and has not written: before `dedup` has queued them, the composed list; after, the queue
       (a resumed state holds both as lists) */
    const unwritten = flow === PLAN_FLOW ? []
      : list(resumed.at === "dedup" ? st.candidates : st.queue).filter((c) => c && typeof c === "object");
    /** @type {string[]} */
    const written = [];
    /** @type {JsonObject[]} */
    const notAccepted = [];
    for (const c of unwritten) {
      /** @type {JsonObject} */
      const sent = { ...spreadOf(c) };
      sent.target = field(c, "target") ?? seeded.target ?? null;
      sent.run = runId;
      const res = await call("suggest", null, sent);
      if (!res.reached) break;
      const a = field(res.body, "result") ?? res.body ?? {};
      if (res.status === 200 && field(res.body, "ok") === true && field(a, "ok") !== false && field(a, "wrote") !== false) written.push(String(field(c, "name") ?? ""));
      else notAccepted.push({ name: String(field(c, "name") ?? ""), code: field(a, "code") ?? field(a, "reason") ?? null });
    }
    const said = localize("agent-steps.drive.dispatch_refused_code_why_the", "dispatch refused {code} ({why}); the run cannot be continued, so {length} composed candidate(s) were written{v1}{v2} and the run was closed", { code: String(code), why: String(why), length: String(written.length), v1: String(written.length ? ` (${written.map((n) => `'${n}'`).join(", ")})` : ""), v2: String(notAccepted.length ? localize("agent-steps.drive.not_accepted_by_the_plane", ", {length} not accepted by the plane ({codes})", { length: String(notAccepted.length), codes: String(notAccepted.map((n) => n.code ?? "?").join(", ")) }) : "") });
    const { entry } = loggable({ level: "meaning", subject: "dispatch -> refused", state: "LOOKED_INDETERMINATE", governed: false,
                                 condition: null, terminal: false, bound: null, detail: said.slice(0, LOG_DETAIL_MAX) });
    await call("airuntick", null, { run: runId, log: [entry], consume: { runtime: 1 } });
    const closed = planeAnswer(await call("airunclose", null, { run: runId, bound: "lease" }), "airunclose");
    return { written, not_accepted: notAccepted, closed: !closed.silent && !closed.refused };
  } catch {
    return null;
  }
}
