/* action-holds over the modules it uses, on `actions`' own test world (the real record-core, membership, promotion,
   provenance and actions, on a real SQLite database standing in for a Durable Object's storage, answering as workerd's
   does), with this module started on the same host. The actions a test marks and holds are real actions written through
   `actions`' own promotion step; `docket` is the real module on the host unless a test passes its own; ratification's
   hold-reader registration (R10) is a stand-in the test reads; doorbell is the real module on the host. `actions`
   registers neither since its job (T45-27). Every test drives `action-holds` at its interface. */
import assert from "node:assert/strict";
import { world as actionsWorld, V, MACHINE, actionMd, CP, NOW_MS, sha } from "../actions/fixture.mjs";
import { actionHoldsOf } from "../../../src/action-holds/index.mjs";

export { V, MACHINE, actionMd, CP, NOW_MS, sha };
export const ALICE = V("alice");

/** A received entry list of `n` entries held as accounts, for an action's front matter. @param {number} n @returns {string[]} */
export const received = (n) => ["correspondence:", ...Array.from({ length: n }, (_, i) =>
  ["  - direction: received", "    at: 2026-09-03", `    account: "reply ${i}"`, "    author: member:alice"]).flat()];

/** @import { ActionHolds, ActionHoldsDeps, ProjectHeld } from "../../../src/action-holds/index.mjs" */
/** @import { WorldOpts } from "../actions/fixture.mjs" */

/** `actions`' test world, as its `world` hands it back. @typedef {ReturnType<typeof actionsWorld>} ActionsWorld */
/**
 * The reader of holds over a project this module registers with ratification (R10), as the stand-in keeps it.
 * @typedef {{holdsOn: (args?: {readonly project?: unknown} | null) => ProjectHeld | null}} HoldReader
 */
/**
 * What `world` takes: `actions`' world's options, and `holds`, further parts handed to `actionHoldsOf`.
 * @typedef {WorldOpts & {holds?: ActionHoldsDeps}} HoldsWorldOpts
 */
/**
 * action-holds' test world: `actions`' world, with this module started on its host (`h`), the hold readers it
 * registered with ratification's stand-in, and three helpers of its own: `project` (a project owned by a member, hidden
 * unless its visibility says otherwise; answers its id), `docIn` (an information bundle in a project) and `mark` (a
 * pressure mark through this module's act, asserted to land).
 * @typedef {ActionsWorld & {
 *   holdReaders: HoldReader[],
 *   h: ActionHolds,
 *   project: (owner: string, visibility?: string | null) => string,
 *   docIn: (id: string, project: string, author?: string) => void,
 *   mark: (target: string, ord: number, kind?: string, who?: string, note?: string) => void
 * }} HoldsWorld
 */

/** @param {HoldsWorldOpts} [opts] @returns {HoldsWorld} */
export function world({ holds = {}, ...opts } = {}) {
  const w = actionsWorld(opts);
  /** @type {HoldReader[]} */
  const holdReaders = [];
  const ratification = { registerHoldReader: (/** @type {HoldReader} */ r) => (holdReaders.push(r), { ok: true }) };
  const h = actionHoldsOf(w.host, { record: w.record, membership: w.membership, now: () => w.clock.ms,
                                    ratification, ...holds });
  let k = 0;
  /** @param {string} owner @param {string | null} [visibility] @returns {string} */
  const project = (owner, visibility = null) => {
    const r = w.promotion.promote({ base: null, snapKey: `p${++k}`, author: V(owner), ownerMemberId: owner,
      ...(visibility ? { visibility } : {}),
      files: [{ path: "bundle.md", text: ["---", "object_type: project", "schema: project@1", `title: "Project ${k}"`,
        "current_state: forming", "prior_state: null", 'created: "2026-09-27T00:00:00Z"', 'last_updated: "2026-09-27T00:00:00Z"',
        "references: []", "state_history: []", "---", "", "## Objective", "", "Find out.", ""].join("\n") }],
      meta: { object_type: "project" } });
    assert.equal(r.ok, true, JSON.stringify(r));
    return r.bundleId;
  };
  /** @param {string} id @param {string} project @param {string} [author] @returns {void} */
  const docIn = (id, project, author = ALICE) => {
    const r = w.promote(id, ["---", `id: ${id}`, "object_type: information", `title: ${id}`, "current_state: collected",
      `project: ${project}`, 'created: "2026-09-01T00:00:00Z"', 'last_updated: "2026-09-01T00:00:00Z"', "---", "", "d", ""].join("\n"),
      { author });
    assert.equal(r.ok, true, JSON.stringify(r));
  };
  /** @param {string} target @param {number} ord @param {string} [kind] @param {string} [who] @param {string} [note] @returns {void} */
  const mark = (target, ord, kind = "legal", who = ALICE, note = `${kind} ${ord}`) =>
    assert.equal(h.actionPressure({ target, ord, pressure: { kind, note }, viewer: who, author: who }).ok, true);
  return { ...w, holdReaders, h, project, docIn, mark };
}

/** An answer a test asserts was accepted, narrowed to its accepted arms; the answer is printed where it was not.
 *  @template {{readonly ok?: boolean}} T @param {T} r @param {string} [why] @returns {asserts r is T & {ok: true}} */
export function accepted(r, why) { assert.equal(r.ok, true, why ?? JSON.stringify(r)); }
/** An answer a test asserts was refused, narrowed to its refusal arms; the answer is printed where it was not.
 *  @template {{readonly ok?: boolean}} T @param {T} r @param {string} [why] @returns {asserts r is T & {ok: false}} */
export function refused(r, why) { assert.equal(r.ok, false, why ?? JSON.stringify(r)); }
/** A value a test asserts is present (neither null nor undefined), narrowed so; the read names it.
 *  @template T @param {T | null | undefined} v @param {string} [why] @returns {T} */
export function present(v, why) { assert.ok(v !== null && v !== undefined, why ?? "present"); return v; }
