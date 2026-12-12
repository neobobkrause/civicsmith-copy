/* agent-steps — the exports. Performs the steps of an AI run for the Worker shell (`agent-worker`); see
 * `build/requirements/agent-steps.md`. The shell reaches the plane, words its refusals and holds its model half through
 * `host` alone (R43). */
export { driveHarness, MAX_STEPS } from "./drive.mjs";
export { planeAnswer, publishedPack, loadableLayers, loadLayer, modelHalf } from "./plane.mjs";
export { MEANING_ARM, RESPONSE_ID, SEGMENT_END_BY } from "./names.mjs";
export { toolContent, textOnly, droppedNote } from "./reads.mjs";
export { withRecordIds } from "./holdings.mjs";

/* The kinds a caller names, stated here in the interface file: the host it hands in, what `driveHarness` takes and
   answers, a plane answer as `planeAnswer` reads it, the model half, and a read's drops, with the kinds they name.
   The module's own working kinds and its JSON readers are in `kinds.mjs`. */
/** @import { Json, JsonList, JsonObject } from '../../agent-harness/src/harness.mjs' */
/** @import { Meter } from '../../agent-model/src/model.mjs' */
/** @import { ConverseEnd, Message, Tool, Usage } from '../../agent-model/src/outcome.mjs' */

/**
 * @typedef {Object} Asked what `host.askPlane` answers (R43): `{reached: true, status, body}` when the plane answered,
 *   its status and its parsed body; `{reached: false, detail}` when it did not
 * @property {boolean} reached
 * @property {number} [status]
 * @property {Json} [body]
 * @property {string} [detail]
 */
/**
 * @typedef {Object} PlaneBody a body handed to `host.planeRefused`: the status and the plane's own body
 * @property {number} status
 * @property {Json} body
 */
/**
 * @typedef {{[key: string]: Json | undefined, at: string, code: Json, check: Json, plane: Json}} PlaneRefusal a plane
 *   refusal as `planeAnswer` reads it: its code, its C-number and the whole body; plain JSON
 */
/**
 * @typedef {Object} PlaneAnswer one of R44's three outcomes; exactly one of `silent`, `refused` and `result` is present
 * @property {string} at
 * @property {Asked} [silent]
 * @property {PlaneRefusal} [refused]
 * @property {JsonObject} [result]
 */
/**
 * @typedef {Object} Clocked the one key of `env` the module reads (R27, R43)
 * @property {(() => number) | null | undefined} [CLOCK]
 */
/**
 * @template E
 * @typedef {Object} Host the shell's six functions, exactly (R43)
 * @property {(env: E, op: string, credential: string | null | undefined, store: string | null | undefined, query?: JsonObject | null, body?: Json) => Promise<Asked>} askPlane
 * @property {(code: string, detail: string, status: number, extra?: JsonObject) => Response} refusal
 * @property {(asked: Asked) => Response} planeSilent
 * @property {(runId: string, store: string | null | undefined, asked: PlaneBody) => Response} planeRefused
 * @property {(silent: JsonObject, runId: string) => Response} modelSilent
 * @property {(refused: JsonObject, runId: string) => Response} modelRefused
 */
/**
 * @typedef {{[key: string]: Json | undefined, mode: Json | undefined, model: Json, effort: Json, usage: Usage | Json,
 *   calls: Json}} UsageEntry the usage of one conversation, kept until it is reported (R47); plain JSON, its `usage` as
 *   `agent-model` states it
 */
/**
 * @typedef {Object} ModelHalfArgs what `modelHalf` is handed
 * @property {JsonObject | null | undefined} [reference] the account reference the calls are served under
 * @property {object | null | undefined} [runner] the shell's runner binding, handed to `agent-model` unread
 * @property {Meter} meter the segment's meter (`agent-model`'s `segmentMeter`), handed to `agent-model`
 *   unread
 * @property {Json | undefined} [suggestions]
 * @property {JsonObject} [traced]
 */
/**
 * @typedef {Object} ModelHalf a segment's, an ask's or a draft's model state (R47)
 * @property {JsonObject | null | undefined} reference
 * @property {object | null | undefined} runner
 * @property {Meter} meter
 * @property {boolean} suggestions
 * @property {JsonObject} traced
 * @property {JsonObject | null} pack
 * @property {string[]} layers
 * @property {Message[]} messages
 * @property {string} [system]
 * @property {Readonly<Tool>[]} [tools] the tools `agent-model` offers the model, handed to it unread
 * @property {(got: Spent, mode: Json | undefined) => void} spent
 * @property {() => UsageEntry[]} drain the usage entries kept, emptied
 */
/** @typedef {{planeSilent: Asked}} PlaneHalt how a sub-session's tool call ends its conversation: the plane was silent */
/**
 * @typedef {Object} UsageStated a plain object that states a conversation's usage as an ending does
 * @property {Json | undefined} [usage]
 * @property {Json | undefined} [model]
 * @property {Json | undefined} [effort]
 * @property {Json | undefined} [calls]
 */
/**
 * @typedef {ConverseEnd<PlaneHalt> | UsageStated | null | undefined} Spent what `spent` reads the usage of: how a
 *   conversation ended (`agent-model`'s `converse`), or a plain object that states the same members
 */
/**
 * @typedef {Object} Dropped a field of an answer that held a file's bytes (R45)
 * @property {string} path
 * @property {string} held
 */
/**
 * @typedef {{[key: string]: Json | undefined, at: string, code: Json}} Refused a refusal a segment names: where it came
 *   from (`at`), the plane's code, and beside them its C-number (`check`), its step and the plane's body (`plane`);
 *   plain JSON
 */
/**
 * @typedef {{[key: string]: Json | undefined, bound: Json, condition?: Json, by: string}} Ended how a run ended: its
 *   bound, its condition, and who ended it (`SEGMENT_END_BY`); plain JSON
 */
/**
 * @typedef {{[key: string]: Json | undefined, step: string | null | undefined, to: string, why: string, note?: string}}
 *   TraceStep one step of a segment's trace; plain JSON
 */
/**
 * @typedef {Object} DriveOptions what `driveHarness` is handed beside the host and `env`
 * @property {string} runId
 * @property {string | null | undefined} [store]
 * @property {string | null | undefined} [credential] the run's credential, handed to `host.askPlane` exactly as given
 * @property {JsonList} judgements the stubbed path's judgements, in order
 * @property {Json | undefined} [mode] never read: the run's mode is the record's
 * @property {number} maxSteps
 * @property {JsonObject | null | undefined} [account] the account that serves the member's act
 * @property {ModelHalf | null | undefined} [model] the model half, when model turns run
 * @property {number | null | undefined} [deadline] the segment's wall bound, a `Date.now` time
 * @property {{started: boolean} | null | undefined} [progress]
 * @property {boolean | undefined} [preflight]
 */
/**
 * @typedef {{[key: string]: Json | undefined, by: string | null, done: boolean}} SegmentEnd how a segment ended (R48's
 *   `SEGMENT_END_BY`, or null for a bound of its own); plain JSON
 */
/**
 * @typedef {Object} Drive what `driveHarness` answers: a refusal, `ready` for a preflight, or the segment's facts
 * @property {Response} [refusal]
 * @property {true} [ready]
 * @property {Json | undefined} [mode]
 * @property {TraceStep[]} [trace]
 * @property {Json | undefined} [passes]
 * @property {Ended | null} [ended]
 * @property {number} [logged]
 * @property {number} [submitted]
 * @property {{id: Json, basis: Json}} [target]
 * @property {Refused[]} [refusals]
 * @property {number} [adjusted]
 * @property {number} [verbatimResubmits]
 * @property {number} [resumedFrom]
 * @property {Refused[]} [logRefused]
 * @property {number} [presentUnbacked]
 * @property {{of_pass: Json | undefined, levels: string[], scope: string[], contracts: Json}} [fanout]
 * @property {number} [reportsTaken]
 * @property {JsonList} [reportsRefused]
 * @property {Json} [citationsReread]
 * @property {JsonObject | null} [holdings]
 * @property {JsonObject[]} [budget]
 * @property {Json} [segmentStopped]
 * @property {SegmentEnd} [segmentEnd]
 */
