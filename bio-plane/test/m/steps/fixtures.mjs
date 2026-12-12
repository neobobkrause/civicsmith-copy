/* steps' published fixtures (fix round 10; K4990, K4993, K4995): each is made by steps' real code over the real modules
   it uses (./fixture.mjs) when a test calls it, never stored. A user takes `steps` (the real module on a real database)
   and the ids and viewers that answer to its reads. */
import { world, ANN, CAT, OUT, AI, Q, QH } from "./fixture.mjs";
/** @import { RunHolderFn, Steps, StepArgs, StepAnswer, StepCreateAnswer, StepEndArgs, StepEndAnswer, RecordProductArgs, RecordProductAnswer, StepCreateArgs, ListenerRefusal } from "../../../src/steps/index.mjs" */
/** @import { World } from "./fixture.mjs" */

/**
 * What `stepRead` answers: the real `steps` and its world, the viewer and an outsider, the three steps and an unknown id,
 * and the four reads.
 * @typedef {Object} StepReadFixture
 * @property {Steps} steps
 * @property {World} world
 * @property {string} viewer
 * @property {string} outsider
 * @property {string} step a step the viewer sees
 * @property {string} hiddenStep a step on a question in a hidden project
 * @property {string} lookedStep a step a look found data for later
 * @property {string} unknown an id no step holds
 * @property {StepAnswer} read
 * @property {StepAnswer} lookedRead
 * @property {StepAnswer} unknownAnswer
 * @property {StepAnswer} unseenAnswer
 */
/**
 * The part of `steps` `stepsWorld` hands its user: its run-holder registration, a step's read, and the three acts it records.
 * @typedef {Object} RecordedSteps
 * @property {(module: string, fn: RunHolderFn) => ListenerRefusal | {ok: true, module: string}} registerRunHolder
 * @property {(a: StepArgs) => StepAnswer} step
 * @property {(a: StepCreateArgs) => StepCreateAnswer} stepCreate
 * @property {(a: StepEndArgs) => StepEndAnswer} stepEnd
 * @property {(a: RecordProductArgs) => RecordProductAnswer} recordProduct
 */
/** One recorded act: its name and its arguments. @typedef {["stepCreate", StepCreateArgs] | ["stepEnd", StepEndArgs] | ["recordProduct", RecordProductArgs]} RecordedAct */
/**
 * What `stepsWorld` answers (R1, R2, R4, R5, R9, B2).
 * @typedef {Object} StepsWorldFixture
 * @property {RecordedSteps} steps the real `steps`, every act recorded in `acts`
 * @property {World} world its world
 * @property {RecordedAct[]} acts each act made through `steps`, in order
 * @property {{questions: string[]}} place
 * @property {string} work
 * @property {string} run the run Ann's assistant holds in the second world
 * @property {string} machine
 * @property {string} principal
 * @property {string} unknown an id no step holds
 * @property {StepCreateAnswer} made
 * @property {StepEndAnswer} ended
 * @property {RecordProductAnswer} product
 * @property {string} hiddenStep
 * @property {StepCreateAnswer} notYourRun
 * @property {StepCreateAnswer} noWork
 * @property {StepAnswer} seen
 * @property {StepAnswer} unseen
 * @property {StepAnswer} unknownStep
 */

const UNKNOWN = "STP-2026-9999";
const URL = "https://example.org/contract.pdf", SHA = "c".repeat(64), DOC = "INFO-2026-0001-doc";

/** R4, R23: `step({step, viewer})` as it answers a step the viewer sees, an unknown id and a step the viewer may not
 *  see (one on a question in a hidden project) (R4's one `NO_SUCH_STEP`), and a step a look found data for later, whose `later_found` entry holds `looked_at`
 *  (the look's own instant) beside `at` (what arrived).
 *  @returns {StepReadFixture} */
export function stepRead() {
  const w = world();
  const plain = w.step();
  const hidden = w.step({ by: CAT, place: { questions: [QH] } });
  const looked = w.step({ work: "Ask the clerk whether the contract was posted" });
  const look = { actor_class: "member", actor: ANN, authority_kind: "step", authority: looked, level: "document",
                 subject_kind: "address", subject: URL, detail: "not posted" };
  w.observationLog.observe({ ...look, state: "LOOKED_ABSENT" });
  w.bundle(DOC, { type: "information" });
  w.capture(SHA, DOC);
  w.observationLog.observe({ actor_class: "plane", authority_kind: "acquire", authority: DOC, level: "document",
    subject_kind: "address", subject: URL, state: "PRESENT", result_kind: "capture", result_ref: SHA, detail: "new" });
  const viewer = ANN, outsider = OUT;
  return { steps: w.s, world: w, viewer, outsider, step: plain, hiddenStep: hidden, lookedStep: looked, unknown: UNKNOWN,
           read: w.s.step({ step: plain, viewer }),
           lookedRead: w.s.step({ step: looked, viewer }),
           unknownAnswer: w.s.step({ step: UNKNOWN, viewer }),
           unseenAnswer: w.s.step({ step: hidden, viewer: outsider }) };
}

/** R1, R2, R4, R5, R9, B2: steps at its interface over the real record, the way a machine's module drives it. The
 *  returned `steps` is the real module on a world of its own with every act recorded in `acts` (`stepCreate`,
 *  `stepEnd`, `recordProduct`, each with its arguments) and no run holder yet: the user registers its own
 *  (`registerRunHolder`, once). The answers beside it (`made`, `ended`, `product`, `notYourRun`, `noWork`, `seen`,
 *  `unseen`, `unknownStep`) are the real ones from a second world where Ann's assistant holds run RUN-1: an unseen step is
 *  R4's `NO_SUCH_STEP`, a machine without a run `STEP_NOT_YOUR_RUN`, blank work `STEP_NO_WORK`. */
/** @returns {StepsWorldFixture} */
export function stepsWorld() {
  /** @type {RecordedAct[]} */
  const acts = [];
  /** @param {World} w @returns {RecordedSteps} */
  const record = (w) => ({
    registerRunHolder: (module, fn) => w.s.registerRunHolder(module, fn),
    step: (a) => w.s.step(a),
    stepCreate: (a) => { acts.push(["stepCreate", a]); return w.s.stepCreate(a); },
    stepEnd: (a) => { acts.push(["stepEnd", a]); return w.s.stepEnd(a); },
    recordProduct: (a) => { acts.push(["recordProduct", a]); return w.s.recordProduct(a); },
  });
  const w = world(), sw = world();
  sw.runs();
  const sample = record(sw);
  const place = { questions: [Q] }, work = "Ask the clerk for the 2025 contract file";
  const made = sample.stepCreate({ by: AI, run: "RUN-1", place, work });
  /** @param {StepCreateAnswer} r the step an answer names, made or refused over @returns {string | null | undefined} */
  const stepOf = (r) => ("step" in r ? r.step : undefined);
  const ended = sample.stepEnd({ step: stepOf(made), end: "ended", by: AI });
  const made2 = sample.stepCreate({ by: AI, run: "RUN-1", place, work });
  const hidden = sw.step({ by: CAT, place: { questions: [QH] } });
  const product = sample.recordProduct({ step: stepOf(made2), record: DOC, by: "plane" });
  const out = { steps: record(w), world: w, acts, place, work, run: "RUN-1", machine: AI, principal: ANN, unknown: UNKNOWN,
    made, ended, product, hiddenStep: hidden,
    notYourRun: sample.stepCreate({ by: AI, run: "RUN-404", place, work }),
    noWork: sample.stepCreate({ by: AI, run: "RUN-1", place, work: "  " }),
    seen: sample.step({ step: stepOf(made), viewer: ANN }),
    unseen: sample.step({ step: hidden, viewer: OUT }),
    unknownStep: sample.step({ step: UNKNOWN, viewer: ANN }) };
  acts.length = 0;
  return out;
}
