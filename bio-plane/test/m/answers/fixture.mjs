/* answers over the modules it uses: calculations' test world (the real record-core, membership, promotion, content,
   retrieval, entities, events, standards, money, duties, lines, people and calculations on a real SQLite database at the
   plane's storage shape), with the real credentials and ai-accounts beside them (credentials' factory creates
   ai-accounts' one instance with the seal secret, as the composition root does), and answers built over them as the
   composition root would: its `accounts` dep ai-accounts (T48-36), its `credentials` dep only for the standing grant. The paying account's limits are the real `ai-use.useCheck` (its R3; R30), watched so a test sees what was
   asked of it; `reach(owner, use)` brings an account to a one-call monthly limit as a use would, and `unreach` removes it.
   The standing answerer is a provider the test controls, at the interface its requirements state (J1 (5)).
   Every test drives `answers` at its interface. */
import { seeded, V, NOW, PROFILE, saved, R } from "../calculations/fixture.mjs";
import { linesOf } from "../../../src/lines/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { aiAccountsOf } from "../../../src/ai-accounts/index.mjs";
import { answersOf } from "../../../src/answers/index.mjs";
import { aiUseOf } from "../../../src/ai-use/index.mjs";

export { V, NOW, PROFILE, saved, R };
export const SEAL = "answers-test-seal-secret-0123456789abcdef";

/** @import { World, WorldOpts } from "../calculations/fixture.mjs" */
/** @import { Answers, AnswersDeps } from "../../../src/answers/index.mjs" */
/** @import { UseCheck } from "../../../src/answers/standing.mjs" */
/** @import { Lines } from "../../../src/lines/index.mjs" */
/** @import { Credentials } from "../../../src/credentials/index.mjs" */
/** @import { AiAccounts } from "../../../src/ai-accounts/index.mjs" */
/** @import { AiUse } from "../../../src/ai-use/index.mjs" */

/** What the paying account's limits were asked (R30). @typedef {{owner: string, member: unknown, use: string, at: string}} LimitAsked */
/**
 * answers' test world: calculations' world, with lines, credentials, ai-accounts and ai-use beside it, the limits asked,
 * and answers built over them.
 * @typedef {Object} AnswersParts
 * @property {Lines} lines
 * @property {Credentials} credentials
 * @property {AiAccounts} accounts
 * @property {AiUse} aiUse
 * @property {{asked: LimitAsked[]}} limit
 * @property {UseCheck} useCheck the limits answers is handed; a test may put its own in its place
 * @property {(owner: string, use: string) => unknown} reach an account brought to a one-call monthly limit for `use`
 * @property {(owner: string, use: string) => unknown} unreach that limit removed
 * @property {AnswersDeps} deps
 * @property {Answers} a
 * @property {(iso: string) => void} at the world's clock set to `iso`
 */
/** @typedef {World & AnswersParts} AnswersWorld */
/** @typedef {WorldOpts & {rules?: boolean, deps?: AnswersDeps}} AnswersWorldOpts */

/** bob and carol members, alice an administrator; answers built with every owner; the rule services on unless `off`.
 *  @param {AnswersWorldOpts} [options] @returns {AnswersWorld} */
export function answersWorld({ rules = true, deps: more = {}, ...opts } = {}) {
  const base = seeded(opts);
  const lines = linesOf(base.host, { record: base.record });
  const credentials = credentialsOf(base.host, { record: base.record, membership: base.membership, sealSecret: SEAL });
  credentials.migrate();
  const accounts = aiAccountsOf(base.host);
  if (accounts !== credentials.accounts) throw new Error("fixture: ai-accounts is not the one instance on this host");
  const useDeps = { record: base.record, membership: base.membership, credentials };
  const aiUse = aiUseOf(base.host, useDeps);
  /** @type {{asked: LimitAsked[]}} */
  const limit = { asked: [] };
  /** @type {UseCheck} */
  const useCheck = (a) => { limit.asked.push(a); return aiUse.useCheck(a); };
  const who = (/** @type {string} */ owner) => (owner === "group" ? V("alice") : owner.startsWith("member:") ? V(owner.slice(7)) : V("carol"));
  const reach = (/** @type {string} */ owner, /** @type {string} */ use) => {
    const set = aiUse.aiLimitSet({ owner, scope: use, unit: "calls", period: "month", amount: 1, by: who(owner) });
    if (!set.ok) throw new Error(`fixture limit refused: ${JSON.stringify(set)}`);
    aiUse.countUsage({ owner, member: "bob", use, mode: use, calls: 1, at: base.clock.now,
      usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, total_cost_usd: null } });
    const r = aiUse.useCheck({ owner, member: "bob", use, at: base.clock.now });
    if (!r || r.code !== "AI_LIMIT_REACHED") throw new Error(`fixture limit not reached: ${JSON.stringify(r)}`);
    return r;
  };
  const unreach = (/** @type {string} */ owner, /** @type {string} */ use) => aiUse.aiLimitSet({ owner, scope: use, unit: "calls", period: "month", amount: null, by: who(owner) });
  const w = Object.assign(base, { lines, credentials, accounts, aiUse, limit, useCheck, reach, unreach });
  /** @type {AnswersDeps} */
  const deps = { record: w.record, membership: w.membership, standards: w.standards, content: w.content, events: w.events,
    entities: w.entities, lines: w.lines, people: w.people, duties: w.duties, calculations: w.c, retrieval: w.retrieval,
    accounts: w.accounts, credentials: w.credentials, now: () => w.clock.now,
    useCheck: (a) => w.useCheck(a), ...more };
  const made = Object.assign(w, { deps, a: answersOf(w.host, deps),
    at: (/** @type {string} */ iso) => { w.clock.now = iso; w.clock.ms = Date.parse(iso); } });
  /* the plane makes every module's tables at boot; here retrieval's zone (its R69) meets local-facts on its first read,
     so it is read once now, before any test takes its snapshot */
  made.retrieval.zone();
  if (rules) made.record.setSetting("answers_rule_services", true, "admin");
  return made;
}

/** A well-formed answer, its fields overridden. @param {{[field: string]: unknown}} [over] @returns {{[field: string]: unknown}} */
export function answer(over = {}) {
  return { question_as_read: "what did the record say?", clarifying: null, summary: null, sentences: [], holdings: [],
           rules: [], looks: [], bound: null, truncated: false, out_of_view: false, lens: null, not_established: [],
           query: null, next_acts: [], label: "machine work", ...over };
}
