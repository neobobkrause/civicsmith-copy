/* agent-steps — the exports. Performs the steps of an AI run for the Worker shell (`agent-worker`); see
 * `build/requirements/agent-steps.md`. The shell reaches the plane, words its refusals and holds its model half through
 * `host` alone (R43). */
export { driveHarness, MAX_STEPS } from "./drive.mjs";
export { planeAnswer, publishedPack, loadableLayers, loadLayer, modelHalf } from "./plane.mjs";
export { MEANING_ARM, RESPONSE_ID, SEGMENT_END_BY } from "./names.mjs";
export { toolContent, textOnly, droppedNote } from "./reads.mjs";
export { withRecordIds } from "./holdings.mjs";

/* The kinds a caller names: the host it hands in, what `driveHarness` takes and answers, a plane answer as
   `planeAnswer` reads it, the model half, and a read's drops (`kinds.mjs`). */
/** @template E @typedef {import("./kinds.mjs").Host<E>} Host */
/** @typedef {import("./kinds.mjs").Clocked} Clocked */
/** @typedef {import("./kinds.mjs").Asked} Asked */
/** @typedef {import("./kinds.mjs").PlaneBody} PlaneBody */
/** @typedef {import("./kinds.mjs").PlaneAnswer} PlaneAnswer */
/** @typedef {import("./kinds.mjs").PlaneRefusal} PlaneRefusal */
/** @typedef {import("./kinds.mjs").DriveOptions} DriveOptions */
/** @typedef {import("./kinds.mjs").Drive} Drive */
/** @typedef {import("./kinds.mjs").Refused} Refused */
/** @typedef {import("./kinds.mjs").ModelHalf} ModelHalf */
/** @typedef {import("./kinds.mjs").ModelHalfArgs} ModelHalfArgs */
/** @typedef {import("./kinds.mjs").Dropped} Dropped */
