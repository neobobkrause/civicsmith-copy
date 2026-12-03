/* file-safety's published fixtures (fix round 10; K4990, K4993): the answers a later module's tests need from this one, made by this
   module's real code when the test runs, never stored and never hand-built. Each is an async function; a user awaits it. */
import { world } from "./fixture.mjs";
import { FILE_SAFETY_CHECKS } from "../../../src/file-safety/index.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { FileSafetyRefusal } from "../../../src/file-safety/index.mjs" */
/** @import { NotAnAdmin } from "../../../src/member-roster/index.mjs" */

/** An act's answer as the module gives it: a refusal of its own, an administrator's refusal, or an answer of the act's own
 *  (each `{ok: true, ...}` answer is one), or null. @typedef {FileSafetyRefusal | NotAnAdmin | {readonly ok?: unknown} | null} ActAnswer */

const ADMIN = "member:boss";

/** The scanii entry of the catalogue an administrator reads (R27); reading it from a refusal, or a catalogue without the
 *  entry, throws the TypeError reading `offered.find(...).handling_digest` of either gives.
 *  @param {World} w @returns {string} its handling digest */
const scaniiDigest = (w) => {
  const cat = w.fs.securityToolCatalogue({ viewer: ADMIN });
  if (!cat.ok) throw new TypeError("Cannot read properties of undefined (reading 'find')");
  const entry = cat.offered.find((d) => d.provider_id === "scanii");
  if (!entry) throw new TypeError("Cannot read properties of undefined (reading 'handling_digest')");
  return entry.handling_digest;
};

/** The answers of the five batches the scheduler ticks, on an empty store with a scanner bound:
 *  `{scan, render, deeper, forward, refresh}` from `scanBatch`, `renderBatch`, `deeperBatch`, `forwardSecurityCounts` and
 *  `refreshReputationLists`. */
export async function batchTickAnswers() {
  const w = world();
  return { scan: await w.fs.scanBatch({}), render: await w.fs.renderBatch({}), deeper: await w.fs.deeperBatch({}),
           forward: await w.fs.forwardSecurityCounts({}), refresh: await w.fs.refreshReputationLists({}) };
}

/** The real refusal of each declared `*_ABSENT`, `*_UNREADABLE` and `*_INVALID` code of `FILE_SAFETY_CHECKS` (SCANNER_ABSENT,
 *  RENDERER_ABSENT, DEEPER_CHECKS_UNREADABLE, RENDER_QUEUE_UNREADABLE, FORWARD_PERIOD_INVALID, LIMIT_INVALID), keyed by code, each
 *  the answer the code's own site gives. */
/** @returns {Promise<{readonly [code: string]: ActAnswer}>} */
export async function declaredRefusals() {
  const none = world({ bound: false });
  const unreadableDeeper = world();
  unreadableDeeper.exec("DROP TABLE fs_deeper");
  const unreadableQueue = world();
  unreadableQueue.exec("ALTER TABLE fs_files RENAME TO fs_files_away");
  const bad = world();
  /** @type {{readonly [code: string]: ActAnswer}} */
  const out = {
    SCANNER_ABSENT: await none.fs.scanBatch({}),
    RENDERER_ABSENT: await none.fs.renderBatch({}),
    DEEPER_CHECKS_UNREADABLE: await unreadableDeeper.fs.deeperBatch({}),
    RENDER_QUEUE_UNREADABLE: await unreadableQueue.fs.renderBatch({}),
    FORWARD_PERIOD_INVALID: await bad.fs.forwardSecurityCounts({ from: "x", to: "y" }),
    LIMIT_INVALID: await bad.fs.securityToolAdd({ providerId: "scanii", config: { region: "eu1" }, credentials: { api_key: "k", api_secret: "s" },
      handlingDigest: scaniiDigest(bad), monthlyLimit: 0, by: "boss" }),
  };
  return out;
}

/** `securityToolTest` with no scanner bound: `SCANNER_ABSENT` with its row. */
export async function scannerAbsent() {
  const w = world({ bound: false });
  const added = await w.fs.securityToolAdd({ providerId: "scanii", config: { region: "eu1" }, credentials: { api_key: "k", api_secret: "s" },
    handlingDigest: scaniiDigest(w), by: "boss" });
  if (!added) throw new TypeError("Cannot read properties of null (reading 'tool_id')");
  return w.fs.securityToolTest({ toolId: "tool_id" in added ? added.tool_id : undefined, by: "boss" });
}

/** `securityToolTest` of a tool whose key the provider refuses: `{ok, tool_id, state: "test_failed", passed: false, detail}`. */
export async function toolTestFailed() {
  const w = world({ scan: { test: { scanii: { passed: false, detail: "the key was refused" } } } });
  const id = await addScanii(w);
  return w.fs.securityToolTest({ toolId: id, by: "boss" });
}

/** `securityToolTest` ok: `{ok, tool_id, state: "on", passed: true, detail, tested_at}`. */
export async function toolTested() {
  const w = world();
  const id = await addScanii(w);
  return w.fs.securityToolTest({ toolId: id, by: "boss" });
}

/** @param {World} w @returns {Promise<string>} the tool's id */
async function addScanii(w) {
  const digest = scaniiDigest(w);
  const added = await w.fs.securityToolAdd({ providerId: "scanii", config: { region: "eu1" }, credentials: { api_key: "k", api_secret: "s" },
    handlingDigest: digest, by: "boss" });
  if (!added) throw new TypeError("Cannot read properties of null (reading 'ok')");
  if (!added.ok || !("tool_id" in added) || typeof added.tool_id !== "string") throw new Error(`tool not added: ${"code" in added ? added.code : undefined}`);
  return added.tool_id;
}

export { FILE_SAFETY_CHECKS };
