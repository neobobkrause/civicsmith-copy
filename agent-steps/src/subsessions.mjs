/* agent-steps — the level sub-sessions (R22–R26, R40; moved from `agent-worker`). */
/* Requirement ids in the comments below are `agent-worker`'s, as they stood when this code moved (T51, K3850); `build/requirements/agent-steps.md` maps them to this module's. */
import { checkReport, LOOKED_STATES } from "../../agent-harness/src/subsession.mjs";
import { converse, subsessionSystem, subsessionOpening, subsessionTools } from "../../agent-model/src/model.mjs";
import { checkCondition } from "../../bio-plane/src/run-rules/index.mjs";
import { toolContent } from "./reads.mjs";
import { loggable, conditionFault } from "./entries.mjs";
import { planeAnswer, meaningRead } from "./plane.mjs";
import { localize } from "../../bio-plane/src/setup-words/index.mjs";
import { field } from "./kinds.mjs";
/** @import { Json, JsonList, JsonObject, RunState } from '../../agent-harness/src/harness.mjs' */
/** @import { SpawnContract } from '../../agent-harness/src/subsession.mjs' */
/** @import { LogSeq, ModelEnd, PlaneCall } from './kinds.mjs' */
/** @import { Asked, Dropped, ModelHalf, PlaneHalt, PlaneRefusal } from './index.mjs' */
/** @import { JsonObject as ModelJsonObject, ToolAnswer } from '../../agent-model/src/outcome.mjs' */

/* Left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"): a value handed to or taken from
   `agent-model` where its stated kinds cannot yet take what its own code takes, or where this module's guarantee is
   held outside this function, passed on as it is. Where: the run's mode, which agent-model states as a string
   (`ConverseArgs.mode`) though its code reads any value (`isMode`); a final call's input and a report, which agent-model
   states with its own `Json`, a kind that admits any object, so they cannot be held as plain JSON (agent-harness'
   `Json`); and the pack, which agent-model's `subsessionSystem` takes as a `Pack` and the model half holds as
   `JsonObject | null`, set by `driveHarness` before any step runs a sub-session, which this function cannot show
   without a run-time check of its own. Each stays unstated until agent-model states its own code. */
const unstated = (v) => v;

/** agent-harness R7 — THE SUB-SESSIONS. Each gets a fresh transcript (nothing shared with the parent or another level), its
 *  frozen contract, the contract's `scope` as its only plane tool, and `report` as its answer. Its look is logged
 *  at its level, and that entry's address is the report's `observed_at`. A sub-session that returns no report is
 *  named, never read as an absence. */
/**
 * @typedef {{[key: string]: Json | undefined, level: string, code: string, detail: string}} NoReport a sub-session that
 *   ended without calling `report`; plain JSON
 */
/**
 * @typedef {Object} SubsessionsRun what the sub-sessions did: `silent`, `model` or `stopped` when the segment cannot go
 *   on, else the reports, the sub-sessions that made none, the drops of bytes and what each level read
 * @property {Asked} [silent]
 * @property {ModelEnd} [model]
 * @property {Json} [stopped]
 * @property {JsonList} [reports]
 * @property {NoReport[]} [refused]
 * @property {Dropped[]} [dropped]
 * @property {JsonObject} [scope]
 */
/**
 * @param {PlaneCall} call @param {RunState} state @param {string} runId @param {ModelHalf} model
 * @param {LogSeq | null} logSeq @param {SpawnContract[]} contracts
 * @returns {Promise<SubsessionsRun>}
 */
export async function runSubsessions(call, state, runId, model, logSeq, contracts) {
  /** @type {JsonList} */
  const reports = [];
  /** @type {NoReport[]} */
  const refused = [];
  /** @type {Dropped[]} */
  const dropped = [];
  /* agent-harness R18 (T50; N1169): WHAT EACH LEVEL'S SUB-SESSION READ, set here and nowhere else, from the plane's own
     four-level statement of each read it made (`retrieval` R13: `scope.documents`), never from a report's words and never
     by a judgement. `reads` counts the reads that answered; `documents` is the greatest the statements gave (R118), and is left out
     when none stated one, so the table (which fails closed) writes no absence for that level. */
  /** @type {{[level: string]: {reads: number, documents: number | null}}} */
  const scope = {};
  for (const contract of contracts) {
    /* R94 (agent-model R18): the report is checked as `checkReport` will check it, less its location (the log gives
       that after, so its absence is never handed back), and a refusal goes back once with its detail to be rewritten.
       Its input is left unstated (above). */
    const checkFinal = (input) => {
      const notObject = input == null || typeof input !== "object" || Array.isArray(input);
      const { observed_at: _located, ...said } = notObject ? {} : input;
      /** @type {JsonObject} */
      const shown = { ...said };
      shown.level = contract.level;
      shown.observed_at = "log:0";
      const bad = checkReport(notObject ? input : shown);
      /* R117: and a `condition` the record has no word for is handed back once, after the report's shape. */
      return bad ? { code: bad.code, detail: bad.detail } : conditionFault(notObject ? {} : input);
    };
    /** @param {string} name @param {ModelJsonObject} input @returns {Promise<ToolAnswer<PlaneHalt>>} */
    const onTool = async (name, input) => {
      if (!contract.scope.includes(name))
        return { content: localize("agent-steps.subsessions.string_is_not_in_this", "'{String}' is not in this sub-session's scope ({scope})", { String: String(String(name)), scope: String(contract.scope.join(", ")) }), error: true };
      const lim = Math.min(50, Math.max(1, Math.floor(Number(input.limit)) || 20));
      /* R96: `ids` limits a read to named records: at most 20, each a non-empty string, others dropped. */
      /** @type {JsonList} */
      const named = [];
      for (const x of Array.isArray(input.ids) ? input.ids : []) if (typeof x === "string" && x.length > 0) named.push(x);
      const ids = named.slice(0, 20);
      const r = await meaningRead(call, { q: String(input.q ?? ""), rows: String(input.rows ?? ""), limit: lim,
                                          ids: ids.length ? ids : null });
      if (r.silent) return { halt: { planeSilent: r.silent } };
      if (!r.refused) {
        const seen = (scope[contract.level] ??= { reads: 0, documents: null });
        const documents = field(r.result?.scope, "documents");
        seen.reads += 1;
        /* R118: the greatest `documents` any read stated; a read that stated none adds nothing. */
        if (typeof documents === "number" && Number.isInteger(documents) && documents >= 0) seen.documents = seen.documents === null ? documents : Math.max(seen.documents, documents);
      }
      /* R61, R63: what the plane answers reaches the sub-session only as this tool's result, text only. */
      const told = toolContent(r.refused ? (r.refused.plane ?? { code: r.refused.code }) : r.result);
      dropped.push(...told.dropped.map((d) => ({ ...d, path: `${contract.level}: ${d.path}` })));
      if (r.refused) return { content: told.content, error: true };
      return { content: told.content };
    };
    const got = await converse({
      reference: model.reference, runner: model.runner, mode: unstated(state.mode), meter: model.meter, ...model.traced,
      /* R61: the contract's fields from the record (the run, its context, mode, skill) reach the sub-session only as
         `read_facts`' result (`subsessionOpening`); its system carries the pack and the table's own fields. */
      system: subsessionSystem(unstated(model.pack), contract),
      messages: subsessionOpening(contract),
      tools: subsessionTools(contract),
      finalTool: "report",
      /* R95 (agent-model R19): a check's sub-sessions, and no other conversation, run as sub-sessions. */
      role: "subsession",
      checkFinal,
      onTool,
    });
    model.spent(got, state.mode);
    if ("planeSilent" in got && got.planeSilent) return { silent: got.planeSilent };
    if (("silent" in got && got.silent) || ("refused" in got && got.refused)) {
      /** @type {ModelEnd} */
      const ended = got;
      return { model: ended };
    }
    if ("stopped" in got && got.stopped) return { stopped: got.stopped };
    if (!("answer" in got && got.answer)) {
      refused.push({ level: contract.level, code: "SUBSESSION_NO_REPORT",
                     detail: "the sub-session ended without calling report; its level is UNDETERMINED, not empty" });
      continue;
    }
    const { observed_at: _ignored, ...said } = unstated(got.answer);
    /** @type {JsonObject} */
    const report = { ...said, level: contract.level };
    /* R117: a second `condition` outside the vocabulary is taken as none; `loggable` below says what was stated. */
    const statedCondition = typeof report.condition === "string" ? report.condition : null;
    if (statedCondition && checkCondition(statedCondition) !== null) report.condition = null;
    if (LOOKED_STATES.has(String(report.state))) {
      const seq = logSeq ? logSeq.next() : null;
      /* R92: in the record's own words (`loggable`); a governed definitive look is LOOKED_INDETERMINATE, and the report
         located at it says the same, so no absence is written off a look our own pacing held. */
      const { entry, governedDowngrade } = loggable({
        level: contract.level, subject: `sub-session ${contract.level} -> report`,
        state: report.state === "PRESENT" ? "LOOKED_INDETERMINATE" : report.state,
        governed: report.governed === true, condition: statedCondition,
        terminal: false, bound: null,
        detail: String(typeof report.summary === "string" ? report.summary : "").slice(0, 500),
      });
      if (governedDowngrade && report.state === governedDowngrade) report.state = "LOOKED_INDETERMINATE";
      /** @type {JsonObject} */
      const sent = { run: runId, log: [entry] };
      if (logSeq?.wall) sent.consume = { wallclock: logSeq.wall.spend() };
      const tick = planeAnswer(await call("airuntick", null, sent), "airuntick");
      if (tick.silent) return { silent: tick.silent };
      const t = tick.result ?? {};
      const bad = Array.isArray(t.refused) ? t.refused : [];
      /* R26: a tick answered `found: false` (no such run) appended nothing, so it is refused, never landed; (R92) so is
         a tick refused whole (`ticked: false` with its code). */
      const whole = t.found === false || (t.ticked === false && t.code != null);
      if (tick.refused || bad.length || whole) {
        /** @type {Array<PlaneRefusal | Json>} */
        const faults = tick.refused ? [tick.refused] : whole ? [t] : bad;
        for (const r of faults)
          logSeq?.refused({ at: "airuntick.log", step: "fanout", to: "collect", level: contract.level,
                            code: field(r, "code") ?? field(r, "reason") ?? null, check: field(r, "check") ?? null,
                            plane: field(r, "plane") ?? r ?? null });
      } else {
        logSeq?.landed();
        if (seq != null) report.observed_at = `log:${seq}`;
      }
    }
    reports.push(report);
  }
  /* Each level once, as `spawnContract` names it. */
  /** @type {JsonObject} */
  const read = {};
  for (const [level, v] of Object.entries(scope)) {
    /** @type {JsonObject} */
    const seen = { reads: v.reads };
    if (v.documents !== null) seen.documents = v.documents;
    read[level] = seen;
  }
  return { reports, refused, dropped, scope: read };
}
