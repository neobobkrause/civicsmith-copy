/* signin-door's published fixtures (K4990, K4993): each answer is made by the door's real code when the test runs, never stored.
   A user takes `signinRefusal(code, extra)` for what a member's sign-in is answered when the runner refuses a step. */
import { subscriptionSignin } from "../../../src/signin-door/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { AgentWorkerBinding, DoorAnswer, DoorEnv, JsonRecord, RunnerResponse, StoreAnswer } from '../../../src/signin-door/index.mjs' */

/** A refusal `agent-runner` gives a `code` step and `agent-worker` relays (its R84).
 *  @typedef {"NO_SIGNIN_WAITING" | "SIGNIN_UNAVAILABLE" | "SIGNIN_ADDRESS_UNEXPECTED" | "SIGNIN_REFUSED"} RunnerRefusal */
/** A sign-in refusal: the runner's, or the door's own AGENT_WORKER_UNBOUND (R1).
 *  @typedef {RunnerRefusal | "AGENT_WORKER_UNBOUND"} SigninRefusalCode */

/* the refusals `agent-runner` gives a `code` step and `agent-worker` relays (its R84), with the status the runner gives each */
const RUNNER_REFUSALS = Object.freeze({ NO_SIGNIN_WAITING: 409, SIGNIN_UNAVAILABLE: 502, SIGNIN_ADDRESS_UNEXPECTED: 502, SIGNIN_REFUSED: 409 });
/* the same refusals by name, in the same order */
/** @type {readonly RunnerRefusal[]} */
const RUNNER_CODES = Object.freeze(["NO_SIGNIN_WAITING", "SIGNIN_UNAVAILABLE", "SIGNIN_ADDRESS_UNEXPECTED", "SIGNIN_REFUSED"]);
/* the door's own refusal for a Worker with no assistant bound (R1) */
/** @type {"AGENT_WORKER_UNBOUND"} */
const DOOR_REFUSAL = "AGENT_WORKER_UNBOUND";
/** Every sign-in refusal `signinRefusal` answers: the runner's, then the door's own.
 *  @type {readonly SigninRefusalCode[]} */
export const SIGNIN_REFUSAL_CODES = Object.freeze([...RUNNER_CODES, DOOR_REFUSAL]);

/** The member the fixtures sign in. @type {"member:ann"} */
export const FIXTURE_MEMBER = "member:ann";

/** What the runner answers, as `agent-worker` hands it on: its status, and its body as JSON reads it back.
 *  @type {(status: number, body: JsonRecord) => RunnerResponse} */
const json = (status, body) => {
  const text = JSON.stringify(body);
  return { status, json: async () => JSON.parse(text) };
};
/* the store the door asks before a `code` step: the group does not keep its material away */
/** @returns {Promise<StoreAnswer>} */
const openStore = async () => ({ answered: true, result: { ok: true } });

/** The answer a member's `subscriptionsignin` step `code` gets, `{status, body}` as the door sends it, when the runner
 *  refuses it with `code` (or, for AGENT_WORKER_UNBOUND, when no assistant is bound): the real `subscriptionSignin`, over a
 *  binding that answers the runner's refusal. `extra` is merged into the runner's body (a `detail` of the runner's own).
 *  @param {string} code one of `SIGNIN_REFUSAL_CODES`; any other is refused
 *  @param {JsonRecord} [extra]
 *  @returns {Promise<DoorAnswer>} */
export async function signinRefusal(code, extra = {}) {
  const refusal = SIGNIN_REFUSAL_CODES.find((c) => c === code);
  if (refusal === undefined) throw new Error(`signinRefusal: no sign-in refusal ${code}`);
  /** @type {DoorEnv} */
  const env = {};
  if (refusal !== DOOR_REFUSAL) {
    const detail = refusal === "SIGNIN_REFUSED" ? "invalid_grant" : word(`refusal.${refusal}`);
    const status = RUNNER_REFUSALS[refusal];
    /** @type {JsonRecord} */
    const refused = { ok: false, reason: refusal, code: refusal, detail };
    /** @type {JsonRecord} */
    const body = { ...refused, ...extra };
    /** @type {AgentWorkerBinding} */
    const runner = { fetch: async () => json(status, body) };
    env.AGENT_WORKER = runner;
  }
  return subscriptionSignin({ env, member: FIXTURE_MEMBER, asked: { step: "code", code: "typed-code-never-answered" },
    store: openStore, log: () => {} });
}
