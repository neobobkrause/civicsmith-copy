/* ai-use — what each AI account has spent and may spend (requirements: `build/requirements/ai-use.md`, R1–R15). A new
 * module of layer 6, directly before `ai-runs` (K657, K1043; N812, K2373). Built by copy (K624): the counter, the use
 * figures' checks and the reads come from `ai-runs/index.mjs`:2588–2932 (its R48–R51), re-keyed by the paying account
 * (`owner`) and the kind of use (B8); `ai-runs`' own job deletes its copy and re-points after this module merges. The
 * member ceilings of that block are replaced by the account limits (R2, B4), judged per account (R3, D38, D39, B5); the
 * reads, the told-once reach (R5), the exploring gate and its daily ask (R6, R9; A5, K2350), the cost before and after
 * (R10, R11; D12), each account's limits panel (R12; DEC-188) and its use over thirty days (R14; DEC-215 (1)) are new.
 *
 * It holds no credential and never chooses which account pays (`ai-accounts`' R11): a caller names the `owner` its
 * `accountFor` answered. Every use is still the act of the member who made it (K1755): it is counted to that account and
 * to that member. Nobody reads another member's spending; a cost is answered only to the paying account's owners
 * (K1450 as D12 retires it for them).
 *
 * SHAPE (K61). `aiUseOf(ctx, deps)` answers the one instance for a Durable Object's storage, over `ctx.storage.sql`,
 * reaching record-core, membership, ai-accounts and connections by their factories on the same `ctx`; a test may pass
 * its own as `deps` (`record`, `membership`, `accounts`, `connections`, and `zone`, the group's zone or a function
 * answering it) on the first call. Its first construction migrates and declares its tables (R7). No service throws.
 */
import { isMachineIdentity, normalizeType } from "../record-grammar/index.mjs";
import { localDay } from "../civil-time/index.mjs";
import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf, notAnAdmin, notTheOwner } from "../membership/index.mjs";
import { aiAccountsOf, KEPT_AWAY_UNREADABLE, USE_KINDS } from "../ai-accounts/index.mjs";
import { connectionsOf } from "../connections/index.mjs";
import { retrievalOf } from "../retrieval/index.mjs";
import { AI_RUNS_CHECKS } from "../run-rules/index.mjs";
import { AI_USE_SCHEMA } from "./schema.mjs";
import { AI_USE_CHECKS, AI_USE_WORDS, LIMIT_WORD_BY_SCOPE, UNJUDGED_WORD, WHOSE_WORD, PERIOD_WORD, WHEN_WORD, MONTH_WORD,
  LIMIT_FIELD_WORD, useInlineWord, useNameWord, fillWords } from "./checks.mjs";
import { localize } from "../setup-words/index.mjs";
export { AI_USE_SCHEMA } from "./schema.mjs";
export { AI_USE_CHECKS, AI_USE_WORDS, LIMIT_WORD_BY_SCOPE, UNJUDGED_WORD, WHOSE_WORD, PERIOD_WORD, WHEN_WORD, MONTH_WORD,
  LIMIT_FIELD_WORD, useInlineWord, useNameWord, fillWords } from "./checks.mjs";

/** @import { RecordCore, TableEntry } from "../record-core/index.mjs" */
/** @import { Membership, SqlHandle, NotTheOwnerRefusal } from "../membership/index.mjs" */
/** @import { NotAnAdmin } from "../member-roster/index.mjs" */
/** @import { AiAccounts, Refusal as AccountsRefusal, UsesAnswer } from "../ai-accounts/index.mjs" */
/** @import { WhoseKind } from "./checks.mjs" */

/**
 * R7: one table's declaration to record-core (its R21): its name, the columns keying a row to a project, and its classes.
 * @typedef {Object} TableDecl
 * @property {string} name
 * @property {readonly string[]} keys
 * @property {string} purge
 * @property {string} expunge
 * @property {string} export
 * @property {string} sight
 * @property {string} derive
 * @property {boolean} version_chain
 */
const CLASSES = { purge: "clear", expunge: "none", export: "admin-only", sight: "group", derive: "stored",
  version_chain: false };

/* R7: each table's declaration. `keys: []` is cleared by the whole-store purge only; `keys: ["project_id"]` also by the
   purge of the project the row names. */
/** @type {readonly TableDecl[]} */
export const AI_USE_TABLES = Object.freeze([
  { name: "ai_usage", keys: [] },
  { name: "ai_use_acts", keys: [] },
  { name: "ai_use_act_models", keys: [] },
  { name: "ai_use_migrations", keys: [] },
  { name: "ai_limits", keys: ["project_id"] },
  { name: "ai_limit_history", keys: ["project_id"] },
  { name: "ai_limit_reached", keys: ["project_id"] },
  { name: "ai_explore_asks", keys: ["project_id"] },
].map((t) => {
  /** @type {TableDecl} */
  const d = { ...t, keys: Object.freeze([...t.keys]), ...CLASSES };
  return Object.freeze(d);
}));

/**
 * The storage a Durable Object hands its modules (`ctx.storage`), the part this module and the providers it builds on
 * the same storage read: its SQL handle, as membership states it (`sql`); the storage's own transaction, where it has
 * one (`transactionSync`); and no storage of its own (`storage`). The code only reads these members, never writes them.
 * @typedef {{readonly sql: SqlHandle, readonly transactionSync?: <T>(fn: () => T) => T, readonly storage?: undefined}} AiUseStorage
 */
/**
 * What `aiUseOf` and `AiUse` are handed: a Durable Object's context, its storage under `storage` (the host record-core,
 * membership, ai-accounts and retrieval are made on; ARCH's decision "A user states the host its providers accept").
 * The code only reads `storage`, never writes it.
 * @typedef {{readonly storage: AiUseStorage}} AiUseContext
 */
/**
 * What connections answers `citesInto` (its R22), the one read this module makes of it.
 * @typedef {Object} CitesReader
 * @property {(id: string) => {confirmed: string[], severed: string[]}} citesInto
 */
/**
 * The store's environment, as `aiUseOps` hands it in: the instance clock's pin (R17; K5132).
 * @typedef {Object} AiUseEnv
 * @property {unknown} [BIO_NOW_MS] the pinned instant in milliseconds, when the world is pinned
 */
/**
 * A test's own modules, the group's zone, or the instance clock and environment, read on the first call only (K61).
 * @typedef {Object} AiUseDeps
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {AiAccounts} [accounts]
 * @property {CitesReader} [connections]
 * @property {string | (() => unknown)} [zone] the group's zone, or a function answering it; anything but a non-empty
 *   string reads as UTC
 * @property {(() => unknown) | null} [now] the instance clock, a function of milliseconds (R17)
 * @property {AiUseEnv | null} [env] the store's environment (R17)
 */
/**
 * An owner's spelling, parsed (R1, R2): `group`, `project:<id>` or `member:<id>`; `none` only for the rows kept as
 * "not recorded" (R1).
 * @typedef {Object} Owner
 * @property {"group" | "project" | "member" | "none"} kind
 * @property {string} owner
 * @property {string} [id]
 */
/**
 * A limit as `ai_limits` holds it (R2): `amount` in cents for `usd`, whole otherwise; `inclusive` 1, 0 or null.
 * @typedef {Object} LimitRow
 * @property {string} owner
 * @property {string} scope
 * @property {string} unit
 * @property {string} period
 * @property {number} amount
 * @property {number | null} inclusive
 * @property {string | null} project_id
 * @property {string | null} set_by
 * @property {string | null} set_at
 * @storedrows ai_limits
 */
/**
 * One change to a limit as `ai_limit_history` holds it (R2, R12).
 * @typedef {Object} HistoryRow
 * @property {number} seq
 * @property {string} change
 * @property {string} scope
 * @property {string} unit
 * @property {string} period
 * @property {number | null} amount
 * @property {number | null} inclusive
 * @property {string | null} by
 * @property {string} at
 * @storedrows ai_limit_history
 */
/**
 * A limit first reached in a period, as `ai_limit_reached` holds it (R5).
 * @typedef {Object} ReachedRow
 * @property {string} owner
 * @property {string} scope
 * @property {string} unit
 * @property {string} period
 * @property {string} period_start
 * @property {string} reached_at
 * @storedrows ai_limit_reached
 */
/**
 * One row of the counter `ai_usage` (R1): one owner's, member's, local day's, use's and mode's figures.
 * @typedef {Object} UsageRow
 * @property {string} owner
 * @property {string} member
 * @property {string} day
 * @property {string} use
 * @property {string} mode
 * @property {number} calls
 * @property {number} input_tokens
 * @property {number} output_tokens
 * @property {number} cache_read_input_tokens
 * @property {number} cache_creation_input_tokens
 * @property {number} cost_micro_usd
 * @property {number} tokens_unstated
 * @property {number} cost_unstated
 * @storedrows ai_usage
 */
/**
 * One migration this module has carried out (R1, R2).
 * @typedef {{name: string, at: string}} MigrationRow
 * @storedrows ai_use_migrations
 */
/**
 * One use's summed figures, as the counter `ai_usage` answers them (R1, R4).
 * @typedef {Object} SumsRow
 * @property {string} owner
 * @property {string} use
 * @property {number} calls
 * @property {number} input_tokens
 * @property {number} output_tokens
 * @property {number} cache_read_input_tokens
 * @property {number} cache_creation_input_tokens
 * @property {number} cost_micro_usd
 * @property {number} tokens_unstated
 * @property {number} cost_unstated
 */
/**
 * One act's measure, as `ai_use_acts` holds it (R10, R11).
 * @typedef {Object} ActRow
 * @property {string} owner
 * @property {string} act
 * @property {string} use
 * @property {string} mode
 * @property {number} calls
 * @property {number} tokens
 * @property {number} cost_micro_usd
 * @property {number} tokens_unstated
 * @property {number} cost_unstated
 * @property {string} first_at
 * @property {string} last_at
 * @storedrows ai_use_acts
 */
/** R10: the measure of one act an estimate reads. @typedef {{calls: number, tokens: number, cost_micro_usd: number, cost_unstated: number}} ActMeasure */
/**
 * One model and effort an act's conversations ran at, as `ai_use_act_models` holds it (R15): '' where none was stated.
 * @typedef {Object} ActModelRow
 * @property {string} model
 * @property {string} effort
 * @property {number} calls
 * @storedrows ai_use_act_models
 */
/**
 * One exploring ask and its approval, as `ai_explore_asks` holds it (R9).
 * @typedef {Object} AskRow
 * @property {string} owner
 * @property {string} day
 * @property {string | null} what
 * @property {string | null} asked_at
 * @property {string | null} approved_by
 * @property {string | null} approved_at
 * @storedrows ai_explore_asks
 */
/**
 * A refusal this module answers (R8, R13): its code and row (`run-rules`' for `AI_RUN_CONSUME_INVALID` and
 * `NOT_YOUR_CEILING`), the detail, and what each code names beside them.
 * @typedef {Object} UseRefusal
 * @property {false} ok
 * @property {RefusalCode} reason
 * @property {RefusalCode} code
 * @property {string | null} check
 * @property {string | null} translation
 * @property {string} detail
 * @property {string} [word] the `words.json` key its sentence was read by
 * @property {string} [field] the field refused (`AI_LIMIT_INVALID`, `EXPLORE_ASK_INVALID`)
 * @property {true} [unjudged] R3's limit that could not be judged
 * @property {WhoseKind | null} [whose]
 * @property {string | null} [use]
 * @property {string} [scope]
 * @property {string} [unit]
 * @property {string} [period]
 * @property {string | null} [period_start]
 * @property {string} [owner]
 */
/**
 * What a refusal names beside its row (`UseRefusal`'s optional members), and the sentence it answers.
 * @typedef {Object} RefusalExtra
 * @property {string} [word]
 * @property {string} [field]
 * @property {true} [unjudged]
 * @property {WhoseKind | null} [whose]
 * @property {string | null} [use]
 * @property {string} [scope]
 * @property {string} [unit]
 * @property {string} [period]
 * @property {string | null} [period_start]
 * @property {string} [owner]
 * @property {string} [translation]
 */
/**
 * Who may not act, as the refusing module answers it: this module's (`NOT_YOUR_CEILING`), membership's
 * (`NOT_AN_ADMIN`, `NOT_THE_OWNER`) or ai-accounts' own (its R10, R15).
 * @typedef {UseRefusal | NotAnAdmin | NotTheOwnerRefusal | AccountsRefusal} Barred
 */
/**
 * R2: a limit set, changed or removed (`change` `none` when there was none to remove).
 * @typedef {Object} LimitSet
 * @property {true} ok
 * @property {string} owner
 * @property {string} scope
 * @property {string} unit
 * @property {string} period
 * @property {number | null} amount `usd` in dollars
 * @property {boolean | null} inclusive
 * @property {string | null} change
 * @property {string | null} set_at
 */
/**
 * R4: one use's sums; the cost only to the paying account's owners (D12).
 * @typedef {Object} UseSums
 * @property {string} use
 * @property {number} calls
 * @property {number} input_tokens
 * @property {number} output_tokens
 * @property {number} cache_read_input_tokens
 * @property {number} cache_creation_input_tokens
 * @property {number} tokens
 * @property {number} tokens_unstated
 * @property {number} [total_cost_usd]
 * @property {number} [cost_unstated]
 */
/**
 * R4 `aiUsage`'s answer: one account's month of use per kind of use, naming no member.
 * @typedef {{ok: true, owner: string, month: string, zone: string, uses: UseSums[]}} AccountUsage
 */
/**
 * R4: one limit that bound a member's use, with whether it is reached.
 * @typedef {{scope: string, unit: string, period: string, amount: number, inclusive: boolean | null, reached: boolean}} BindingLimit
 */
/**
 * R4: a member's own use of one paying account, against each limit of it that bound them.
 * @typedef {{owner: string, whose: WhoseKind | null, uses: UseSums[], limits: BindingLimit[]}} PayerUsage
 */
/**
 * R4 `aiUsageMine`'s answer: a member's own use per paying account and kind of use, for a local day or for a month.
 * @typedef {{ok: true, member: string, day: string | null, zone: string, payers: PayerUsage[]}
 *   | {ok: true, member: string, month: string, zone: string, payers: PayerUsage[]}} MemberUsage
 */
/**
 * R5: one limit first reached in its current period.
 * @typedef {{key: string, owner: string, scope: string, unit: string, period: string, period_start: string, reached_at: string}} Reached
 */
/** R5 `limitsReached`'s answer. @typedef {{ok: true, reached: Reached[], unreadable?: true}} ReachedAnswer */
/**
 * R6: the label an exploring run is enabled under, which the explorer attaches to what it offers (B9): a machine's,
 * enabled by the owner whose account pays.
 * @typedef {{kind: "machine", enabled_by: string}} ExploreLabel
 */
/**
 * R6 `exploreAllowed`'s answer when exploring may run, or must be asked for first.
 * @typedef {{ok: true, ask: boolean, owner: string, label?: ExploreLabel}} ExploreGate
 */
/** R9 `exploreAsk`'s answer. @typedef {{ok: true, key: string, owner: string, day: string, minted: boolean}} AskMade */
/**
 * R10: a range of acts' cost: money, or tokens with calls; or "not known yet" (as words) until enough are measured.
 * @typedef {{low: number, high: number, unit: string, measured: number}
 *   | {low: number, high: number, unit: string, calls: {low: number, high: number, unit: string}, measured: number}} Range
 */
/**
 * R9: one pending ask, with its queue sentence and R10's rough cost.
 * @typedef {{key: string, owner: string, day: string, what: string | null | unknown[], asked_at: string | null, word: string,
 *   text: string, estimate: Range | string}} PendingAsk
 */
/** R9 `exploreAsksPending`'s answer. @typedef {{ok: true, asks: PendingAsk[], unreadable?: true}} PendingAsks */
/** R9 `exploreApprove`'s answer. @typedef {{ok: true, owner: string, day: string, approved_by: string | null, approved_at: string | null}} Approved */
/** R10 `estimate`'s answer. @typedef {{ok: true, owner: string, use: string, mode: string, count: number, estimate: Range | string}} EstimateAnswer */
/**
 * R11, R15 `actualOf`'s answer: an act's actual cost, or `found: false`.
 * @typedef {Object} Actual
 * @property {true} ok
 * @property {boolean} found
 * @property {string} [act]
 * @property {string} [owner]
 * @property {string} [use]
 * @property {string} [mode]
 * @property {number} [calls]
 * @property {number} [tokens]
 * @property {boolean} [tokens_unstated]
 * @property {{usd: number} | null} [cost]
 * @property {string} [unit]
 * @property {string} [first_at]
 * @property {string} [last_at]
 * @property {{model: string | null, effort: string | null, calls: number}[]} [by_model]
 */
/**
 * R12: one limit held on an account, with its use in the current period.
 * @typedef {{scope: string, use: string | null, unit: string, period: string, amount: number | null, inclusive: boolean | null,
 *   on_top: boolean | null, period_start: string, used: number | null, reached: boolean, set_by: string | null,
 *   set_at: string | null}} HeldLimit
 */
/** R12: one change to an account's limits. @typedef {{change: string, scope: string, unit: string, period: string, amount: number | null, inclusive: boolean | null, by: string | null, at: string}} LimitChange */
/**
 * R12 `aiLimits`'s answer; `unreadable` with `limits` and `history` null when the store cannot be read.
 * @typedef {{ok: true, owner: string, zone?: string, limits: HeldLimit[] | null, history: LimitChange[] | null, unreadable?: true}} LimitsAnswer
 */
/**
 * R14: one limit's use in its current period, or the month's spending when none is held.
 * @typedef {{scope: string, unit: string, period: string, period_start: string, used: number, limit: number | null}} PeriodUse
 */
/**
 * R14 `accountUseOverTime`'s answer; `unreadable` with `days` and `periods` null when the use cannot be read.
 * @typedef {{ok: true, owner: string, zone?: string, days: {day: string, calls: number, dollars: number}[] | null,
 *   periods: PeriodUse[] | null, unreadable?: true}} UseOverTime
 */

/** R1 (was ai-runs R48): the figures of one conversation's `usage`, as `agent-model` returns them (its R5, R6: the sum
 *  over its model calls), plus `estimated_cost_usd` (its R13): token figures whole numbers, the costs dollar amounts,
 *  any of them `null` where not stated. */
/** @type {readonly string[]} */
export const USAGE_TOKEN_FIGURES = Object.freeze(["input_tokens", "output_tokens", "cache_read_input_tokens",
  "cache_creation_input_tokens"]);
/** @type {readonly string[]} */
export const USAGE_COST_FIGURES = Object.freeze(["total_cost_usd", "estimated_cost_usd"]);
/** R1: the token figures again, each by its own name, as `UsageFigures` names its members. */
const TOKEN_FIGURES = /** @type {const} */ (["input_tokens", "output_tokens", "cache_read_input_tokens",
  "cache_creation_input_tokens"]);
/** R1: every figure a use's `usage` names, the token figures first. */
const ALL_FIGURES = /** @type {const} */ ([...TOKEN_FIGURES, "total_cost_usd", "estimated_cost_usd"]);
/**
 * R1: the figures one conversation's `usage` states, each a number or `null` where not stated (checked by
 * `#entryRefusal` before any is read).
 * @typedef {Object} UsageFigures
 * @property {unknown} [input_tokens]
 * @property {unknown} [output_tokens]
 * @property {unknown} [cache_read_input_tokens]
 * @property {unknown} [cache_creation_input_tokens]
 * @property {unknown} [total_cost_usd]
 * @property {unknown} [estimated_cost_usd]
 */
/** @typedef {"input_tokens" | "output_tokens" | "cache_read_input_tokens" | "cache_creation_input_tokens"} TokenFigure */
/**
 * R1: one entry as `countUsage` checks it.
 * @typedef {{mode: unknown, model: unknown, effort: unknown, usage: unknown, calls: unknown}} UseEntry
 */
/**
 * What `#used` sums over: one use's (else every use but `excluded`), one member's, and the period's days up to `through`.
 * @typedef {{use?: string | null, member?: string | null, excluded?: Set<string> | null, through?: string | null}} UsedOptions
 */
/**
 * R1: a use counted.
 * @typedef {Object} Counted
 * @property {true} ok
 * @property {1} counted
 * @property {string} owner
 * @property {string} member
 * @property {string} use
 * @property {string} day
 * @property {number} calls
 * @property {string | null} act
 */
/** R1: the modes an ask's use is counted under (`countAskUsage`): an ask, or a draft (run-rules R21); neither is a run.
 *  @type {readonly string[]} */
export const ASK_USAGE_MODES = Object.freeze(["ask", "draft"]);
/** R2 (B4): a limit's scopes besides the kinds of use, its units and its periods. @type {readonly string[]} */
export const LIMIT_UNITS = Object.freeze(["usd", "tokens", "calls"]);
/** @type {readonly string[]} */
export const LIMIT_PERIODS = Object.freeze(["day", "month"]);
/** R1, R4 (B8): the owner a row counted before T40 is kept under; it counts toward no limit. */
export const NOT_RECORDED = "not recorded";
/** R10 (D12): an estimate needs at least `min` measured acts of that account, use and mode, and reads the latest `of`. */
export const ESTIMATE_SAMPLE = Object.freeze({ min: 5, of: 20 });
/** R9: the longest statement of what is worth exploring kept with an ask. */
export const EXPLORE_WHAT_MAX = 2000;
/** R15 (T50; N1168): an effort a conversation ran at, a lowercase word of at most 16 letters. */
const EFFORT_WORD = /^[a-z]{1,16}$/;

/** A caught error's words, read only for its message (ARCH's decision "Unknown values a module reads from its own
 *  channel", case 2): its message where it has one, else the value itself. @param {unknown} err @returns {string} */
const errorWords = (err) => String(err && typeof err === "object" && "message" in err && err.message || err);

/** A member's id from any of the forms a stamp takes (`member:<id>`, `member:<id>/<tokenId>`, `<id>`); null for a
 *  machine identity, an absent value, or a deploy class. (Copied from ai-runs, K624.)
 *  @param {unknown} x @returns {string | null} */
function memberIdOf(x) {
  if (typeof x !== "string") return null;
  const t = x.trim();
  if (!t || isMachineIdentity(t) || t.startsWith("class:") || t.startsWith("token:")) return null;
  const bare = t.startsWith("member:") ? t.slice(7) : t;
  const id = bare.split("/")[0] ?? "";
  return /^[A-Za-z0-9._-]{1,128}$/.test(id) ? id : null;
}

/** R1, R2 (`ai-accounts` R10, R11, R14): an owner's spelling, `group`, `project:<id>` or `member:<id>`, parsed; null for any
 *  other.
 *  @param {unknown} owner @returns {Owner | null} */
export function parseOwner(owner) {
  if (owner === "group") return { kind: "group", owner: "group" };
  if (typeof owner !== "string") return null;
  const m = /^(project|member):([A-Za-z0-9._-]{1,128})$/.exec(owner.trim());
  if (!m) return null;
  /* the pattern holds both parts: the kind is one of its two words */
  const kind = m[1] === "project" ? "project" : "member", id = String(m[2]);
  return { kind, id, owner: `${kind}:${id}` };
}
/** @param {Owner} p @returns {WhoseKind} */
const whoseOf = (p) => (p.kind === "group" ? "group" : p.kind === "project" ? "project" : "own");
/** @param {SumsRow} r @returns {number} */
const tokensOf = (r) => Number(r.input_tokens) + Number(r.output_tokens) + Number(r.cache_read_input_tokens)
  + Number(r.cache_creation_input_tokens);

/**
 * Rows of this module's own tables (R7), read by SQL: `tables` names each table the statement reads (its keys), and
 * the store runs the statement with its bindings.
 * @carriestable keys
 * @param {{[table: string]: true}} tables
 * @param {SqlHandle} store
 * @param {string} query
 * @param {...unknown} bindings
 * @returns {unknown[]}
 */
function rowsOf(tables, store, query, ...bindings) { return [...store.exec(query, ...bindings)]; }

/** R13: every sentence and fill this module reads, by its `words.json` key (`AI_USE_WORDS`). */
const WORDS_BY_KEY = new Map(Object.entries(AI_USE_WORDS));
/** R13: the words `words.json` holds for `key`. Every key this module reads is one `AI_USE_WORDS` holds, its tests
 *  failing on any it lacks. @param {string} key @returns {string} */
function say(key) {
  const v = WORDS_BY_KEY.get(key);
  if (v === undefined) throw new TypeError(`ai-use reads no word '${key}'`);
  return v;
}

/** The refusal codes this module answers: its own (R8) and run-rules' two it reads by key (its R11, R20).
 *  @typedef {"AI_LIMIT_REACHED" | "AI_LIMIT_INVALID" | "LIMIT_UNIT_UNAVAILABLE" | "EXPLORE_NOT_ENABLED"
 *    | "EXPLORE_OUT_OF_SCOPE" | "EXPLORE_ASK_INVALID" | "AI_RUN_CONSUME_INVALID" | "NOT_YOUR_CEILING"} RefusalCode */

export class AiUse {
  /** @param {AiUseContext} ctx @param {AiUseDeps} [deps] */
  constructor(ctx, deps = {}) {
    /** @type {AiUseContext} */
    this.ctx = ctx;
    const storage = ctx && ctx.storage ? ctx.storage : ctx;
    /** @type {SqlHandle} */
    this.sql = "sql" in storage ? storage.sql : storage.storage.sql;
    this.#deps = deps || {};
    /* R17 (K5132, K5148): the clock this instance was handed (`now`, a function of milliseconds), and the store's
       environment (`env.BIO_NOW_MS`), set here or by `aiUseOps`; both are read by `#nowMs` */
    /** @type {(() => unknown) | null} */
    this.clock = typeof this.#deps.now === "function" ? this.#deps.now : null;
    /** @type {AiUseEnv | null} */
    this.env = this.#deps.env && typeof this.#deps.env === "object" ? this.#deps.env : null;
    /** @type {RecordCore} */
    this.record = this.#deps.record || recordOf(ctx);
    /** @type {Membership} */
    this.membership = this.#deps.membership || membershipOf(ctx, { record: this.record });
  }
  /** @type {AiUseDeps} */
  #deps;

  /** @returns {AiAccounts} */
  #accounts() { return this.#deps.accounts || aiAccountsOf(this.ctx, { record: this.record, membership: this.membership }); }
  /** @returns {CitesReader} */
  #connections() { return this.#deps.connections || connectionsOf(this.ctx); }
  /** Every write this module makes outside a caller's transaction goes through record-core's `transact` (its R32).
   *  @template T @param {() => T} fn @returns {T} */
  #transact(fn) { return typeof this.record.transact === "function" ? this.record.transact(fn) : fn(); }

  /* ===== START: the tables (R7) ===== */

  /** R1, R2, R7: this module's tables, created if absent, the pre-T40 counter and ceilings carried over once and their
   *  old tables dropped (T42; N848), then declared to record-core. Idempotent; run at the first construction
   *  (`aiUseOf`). */
  migrate() {
    /** @param {string} t the table whose columns the store describes */
    const cols = (t) => [...this.sql.exec(`PRAGMA table_info(${t})`)].map((r) => r.name);
    const before = cols("ai_usage");
    const carried = before.length && !before.includes("owner");
    if (carried) this.sql.exec(`ALTER TABLE ai_usage RENAME TO ai_usage_before_t40`);
    const bare = AI_USE_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    for (const st of bare.split(";")) { const t = st.trim(); if (t) this.sql.exec(t); }
    if (carried) this.#carryCounter();
    this.#carryCeilings();
    this.declareTables();
  }

  /** R1 (B8): rows counted before T40 named no payer: each is kept, owner "not recorded", its kind of use read from its
   *  mode (an ask's or a draft's own, else a run's), so it counts toward no limit. */
  #carryCounter() {
    this.sql.exec(
      `INSERT INTO ai_usage (owner, member, day, use, mode, calls, input_tokens, output_tokens, cache_read_input_tokens,
         cache_creation_input_tokens, cost_micro_usd, tokens_unstated, cost_unstated)
       SELECT ?, member, day, CASE WHEN mode IN ('ask', 'draft') THEN mode ELSE 'run' END, mode, calls, input_tokens,
         output_tokens, cache_read_input_tokens, cache_creation_input_tokens, cost_micro_usd, tokens_unstated, cost_unstated
       FROM ai_usage_before_t40`, NOT_RECORDED);
    this.sql.exec(`DROP TABLE ai_usage_before_t40`);
  }

  /** R2 (B4): today's ceilings, once: a member's own daily ceiling becomes that member's account's `overall` day limits
   *  in tokens and calls; the copy-wide ceiling the group account's `per_member` day limits. Each is recorded in the
   *  history as set by the migration. (T42; N848) Once carried, `ai_ceilings` is dropped, as the pre-T40 counter is, so
   *  a migrated store holds no table a fresh one lacks; a store whose carry already ran but which still holds the table
   *  drops it here, at its next migration. */
  #carryCeilings() {
    if (!rowsOf({ ai_use_migrations: true }, this.sql, `SELECT name FROM ai_use_migrations WHERE name='ceilings'`).length) this.#carryCeilingsOnce();
    this.sql.exec(`DROP TABLE IF EXISTS ai_ceilings`);
  }

  #carryCeilingsOnce() {
    const now = stampInstant("second", this.#nowMs());
    /* the pre-T40 ceilings, each column as the store hands it back */
    const held = [...this.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' AND name='ai_ceilings'`)].length
      ? [...this.sql.exec(`SELECT holder, tokens, calls FROM ai_ceilings ORDER BY holder`)] : [];
    for (const c of held) {
      const own = typeof c.holder === "string" && c.holder.startsWith("member:") ? parseOwner(c.holder) : null;
      const target = c.holder === "copy" ? { owner: "group", scope: "per_member" } : own ? { owner: own.owner, scope: "overall" } : null;
      if (!target) continue;
      for (const unit of /** @type {const} */ (["tokens", "calls"])) {
        const v = Number(c[unit]);
        if (c[unit] == null || !Number.isSafeInteger(v) || v < 1) continue;
        if (this.#limit(target.owner, target.scope, unit, "day")) continue;
        this.#write(target.owner, target.scope, unit, "day", v, null, "migration:ceilings", now);
      }
    }
    this.sql.exec(`INSERT INTO ai_use_migrations (name, at) VALUES ('ceilings', ?)`, now);
  }

  /** R7: the tables declared once through record-core (its R21): `admin-only`, `sight: "group"`, purged only with the
   *  whole store, a project's limits, their history, its reached rows and its asks also with the project.
   *  @returns {boolean} whether this call declared them
   *  @throws {Error} when record-core refuses the declaration */
  declareTables() {
    if (this.#declared) return false;
    /** @param {TableDecl} t @returns {string | TableEntry} */
    const entry = (t) => ({ name: t.name, keys: [...t.keys], purge: t.purge, expunge: t.expunge, export: t.export,
      sight: t.sight, derive: t.derive, version_chain: t.version_chain });
    const answer = this.record.declareTable("ai-use", AI_USE_TABLES.map(entry));
    if (answer && answer.ok === false)
      throw new Error(`ai-use: record-core refused its table declaration: ${answer.reason} (${"table" in answer ? answer.table : undefined})`);
    this.#declared = true;
    return true;
  }
  #declared = false;

  /* ===== The refusals (R8, R13) ===== */

  /** One refusal with its row: this module's (R8), or `run-rules`' by key (`AI_RUN_CONSUME_INVALID`,
   *  `NOT_YOUR_CEILING`; its R11, R20).
   *  @param {RefusalCode} code @param {string} detail @param {RefusalExtra} [extra] @returns {UseRefusal} */
  #refuse(code, detail, extra = {}) {
    const row = code === "AI_RUN_CONSUME_INVALID" || code === "NOT_YOUR_CEILING" ? AI_RUNS_CHECKS[code] : AI_USE_CHECKS[code];
    return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail, ...extra };
  }

  /** R13 (K2514; T43, DEC-189 (1); T44, DEC-191 (2), DEC-192 (4)): `AI_LIMIT_REACHED`'s sentence for `lim` reached in
   *  the period starting `start`, answered whole so every caller relays a filled sentence, every fill read by key and
   *  none written here: `{whose}` from `ai.whose.*`, `{use}` from `ai.use.<use>.inline` (`{Use}` from `.name`),
   *  `{period}` from `ai.period.*`, `{when}` from `ai.when.day`, or `ai.when.month` with `{month}`, the next period's
   *  month, from `date.month.*`; never a cost.
   *  @param {string} key @param {WhoseKind} whose @param {LimitRow} lim @param {string} start @returns {string} */
  static #limitSentence(key, whose, lim, start) {
    const w = say;
    const when = lim.period === "month"
      ? fillWords(w(WHEN_WORD.month), { month: w(String(MONTH_WORD[Number(start.slice(5, 7)) % 12])) }) : w(WHEN_WORD.day);
    /** @type {{[name: string]: string}} */
    const fills = { whose: w(WHOSE_WORD[whose]), period: w(lim.period === "month" ? PERIOD_WORD.month : PERIOD_WORD.day), when };
    if (USE_KINDS.includes(lim.scope)) Object.assign(fills, { use: w(useInlineWord(lim.scope)), Use: w(useNameWord(lim.scope)) });
    return fillWords(w(key), fills);
  }

  /** R3, R13: `AI_LIMIT_REACHED`, the one site that mints it (K231), naming no cost. For a limit reached, its sentence
   *  read by its scope (a use's own, any of the nine: `ai.refused.limit`; T44, DEC-191 (2)) and filled whole
   *  (`#limitSentence`). With no `lim` the limit cannot be judged (T43; N856; DEC-189 (5): no paying account named, the
   *  use not a `USE_KINDS` entry, or the counter unreadable): still the refusal, failing closed, but `unjudged: true` and
   *  no `scope`, `unit` or `period`, since nothing was reached; its sentence `ai.refused.limit.unjudged` with `{whose}`
   *  only (the group's words when no account is named, `whose` then null; K2720).
   *  @param {Owner | null} p @param {LimitRow | null} lim @param {string | null} use @param {string | null} start
   *  @param {string | null} [why] @returns {UseRefusal} */
  #limitReached(p, lim, use, start, why = null) {
    const whose = p ? whoseOf(p) : null;
    if (!lim || !p || start === null) {
      const translation = fillWords(say(UNJUDGED_WORD), { whose: say(WHOSE_WORD[whose || "group"]) });
      /* DEC-49 REGION is-ai-limit-reached */
      return { ...this.#refuse("AI_LIMIT_REACHED", localize("ai-use.index.why_nothing_was_started", "{why} Nothing was started.", { why: String(why) })), translation, word: UNJUDGED_WORD,
        unjudged: true, whose, use: use ?? null };
    }
    const scope = lim.scope;
    const word = scope === "overall" || scope === "per_member" ? LIMIT_WORD_BY_SCOPE[scope] : "ai.refused.limit";
    return { ...this.#refuse("AI_LIMIT_REACHED", localize("ai-use.index.owner_s_period_limit_scope", "{owner}'s {period} limit ({scope}, in {unit}) is reached for the period from {start}. Nothing was started.", { owner: String(p.owner), period: String(lim.period), scope: String(scope), unit: String(lim.unit), start: String(start) })), translation: AiUse.#limitSentence(word, whoseOf(p), lim, start),
      word, whose, scope, unit: lim.unit, period: lim.period, period_start: start, use: use ?? null };
    /* END DEC-49 REGION is-ai-limit-reached */
  }

  /** R2: an invalid limit, naming the field, its sentence's `{field}` filled from `ai.limitfield.<field>` (R13).
   *  @param {string} field @param {string} detail @returns {UseRefusal} */
  #invalid(field, detail) {
    const translation = fillWords(AI_USE_WORDS["ai.refused.limitinvalid"], { field: say(String(LIMIT_FIELD_WORD[field])) });
    /* DEC-49 REGION is-ai-limit-invalid */
    return this.#refuse("AI_LIMIT_INVALID", localize("ai-use.index.detail_nothing_was_changed", "{detail} Nothing was changed.", { detail: String(detail) }), { field, word: "ai.refused.limitinvalid", translation });
    /* END DEC-49 REGION is-ai-limit-invalid */
  }

  /** R3, R6, R9: exploring is `no` on the account. @param {Owner} p @returns {UseRefusal} */
  #exploreOff(p) {
    const whose = whoseOf(p);
    /* DEC-49 REGION is-explore-not-enabled */
    return { ...this.#refuse("EXPLORE_NOT_ENABLED", localize("ai-use.index.exploring_is_set_to_no", "exploring is set to no on {owner}'s account, so it pays for no exploring. Nothing was started.", { owner: String(p.owner) })), translation: fillWords(AI_USE_WORDS["ai.refused.explorenotenabled"],
      { whose: say(WHOSE_WORD[whose]) }), word: "ai.refused.explorenotenabled", whose, owner: p.owner };
    /* END DEC-49 REGION is-explore-not-enabled */
  }

  /** R6, R8, R13 (T44; N859, N869; DEC-191 (1)): the question lies outside what `p`'s account explores. Carries `whose`
   *  as `AI_LIMIT_REACHED` does; its sentence `ai.refused.exploreoutofscope`, `{whose}` filled from `ai.whose.*`.
   *  @param {Owner} p @returns {UseRefusal} */
  #outOfScope(p) {
    const whose = whoseOf(p);
    /* DEC-49 REGION is-explore-out-of-scope */
    return this.#refuse("EXPLORE_OUT_OF_SCOPE", localize("ai-use.index.the_question_is_not_one", "the question is not one {owner}'s account explores. Nothing was started.", { owner: String(p.owner) }),
      { owner: p.owner, whose, word: "ai.refused.exploreoutofscope",
        translation: fillWords(AI_USE_WORDS["ai.refused.exploreoutofscope"], { whose: say(WHOSE_WORD[whose]) }) });
    /* END DEC-49 REGION is-explore-out-of-scope */
  }

  /** R9: an ask or approval naming no day or no thing worth exploring; its sentence `ai.refused.exploreaskinvalid`
   *  (R13; T44, DEC-191 (1)). @param {string} field @param {string} detail @returns {UseRefusal} */
  #askFault(field, detail) {
    /* DEC-49 REGION is-explore-ask-invalid */
    return this.#refuse("EXPLORE_ASK_INVALID", localize("ai-use.index.detail_nothing_was_recorded", "{detail} Nothing was recorded.", { detail: String(detail) }),
      { field, word: "ai.refused.exploreaskinvalid", translation: AI_USE_WORDS["ai.refused.exploreaskinvalid"] });
    /* END DEC-49 REGION is-explore-ask-invalid */
  }

  /* ===== Time (R1–R5, R9) ===== */

  /** The group's zone (`retrieval` R69, as ai-runs reads it; K2480), or the one a test hands in; UTC when it cannot be
   *  read. @returns {string} */
  #zone() {
    const z0 = this.#deps.zone;
    try {
      const z = typeof z0 === "function" ? z0() : z0 !== undefined ? z0 : retrievalOf(this.ctx).zone();
      return typeof z === "string" && z ? z : "UTC";
    } catch { return "UTC"; }
  }

  /** R17 (T51 fix round 10; K5132, K5148; R-CLOCK): the instance clock. A handed `now` answers first; else the store's
   *  `env.BIO_NOW_MS`; else the wall clock (credentials' `#nowMs`). Every instant this module records, and every judgement
   *  of one, reads it. @returns {number} */
  #nowMs() {
    if (this.clock) {
      const handed = Number(this.clock());
      if (Number.isFinite(handed) && handed >= 0) return handed;
    }
    const raw = this.env ? this.env.BIO_NOW_MS : undefined;
    if (raw !== undefined && raw !== null && raw !== "") {
      const v = Number(raw);
      if (Number.isFinite(v) && v >= 0) return v;
    }
    return Date.now();
  }

  /** An instant (ms, or an ISO string) as the record's spelling; now (on the instance clock, R17) when absent or unreadable. */
  /** @param {unknown} at @returns {number} */
  #ms(at) { const ms = typeof at === "string" ? Date.parse(at) : typeof at === "number" ? at : NaN; return Number.isFinite(ms) ? ms : this.#nowMs(); }
  /** @param {number} ms @returns {string} */
  static #iso(ms) { return stampInstant("second", ms); }

  /** R1: the local day, in the group's zone, on which an instant falls (`civil-time.localDay`); UTC's when the zone
   *  cannot be read. @param {unknown} at @returns {{day: string, zone: string}} */
  #dayOf(at) {
    const iso = AiUse.#iso(this.#ms(at));
    const zone = this.#zone();
    const d = localDay(iso, zone);
    if (typeof d === "string") return { day: d, zone };
    return { day: String(localDay(iso, "UTC")), zone: "UTC" };
  }

  /** R2: a period's start for the day `day` (`YYYY-MM-DD`): the day itself, or the 1st of its month. */
  /** @param {string} period @param {string} day @returns {string} */
  static #start(period, day) { return period === "month" ? `${day.slice(0, 7)}-01` : day; }
  /** The SQL that keeps a counter row inside the period starting `start`. */
  /** @param {string} period @returns {string} */
  static #inPeriod(period) { return period === "month" ? "substr(day, 1, 7) = substr(?, 1, 7)" : "day = ?"; }

  /* ===== COUNTING (R1) ===== */

  /** R1 (was ai-runs R48): one entry `{mode, usage, calls}`: null when well formed, else run-rules R3's refusal of a
   *  malformed consumption (C-22.13), naming what. `calls` absent is malformed; `estimated_cost_usd` absent reads as
   *  not stated (agent-model R13 not yet met; K2480).
   *  @param {UseEntry} e @returns {UseRefusal | null} */
  #entryRefusal(e) {
    /** @param {string} detail */
    const bad = (detail) => this.#refuse("AI_RUN_CONSUME_INVALID", localize("ai-use.index.detail_nothing_was_counted", "{detail} Nothing was counted.", { detail: String(detail) }));
    if (!e || typeof e !== "object" || Array.isArray(e)) return bad("the use is not an object {mode, usage, calls}.");
    if (typeof e.mode !== "string" || !e.mode.trim() || e.mode.length > 40) return bad("the use names no mode.");
    if (e.model != null && (typeof e.model !== "string" || e.model.length > 120)) return bad("its model is not a model's name.");
    if (e.effort != null && !(typeof e.effort === "string" && EFFORT_WORD.test(e.effort)))
      return bad(localize("ai-use.index.its_effort_is_not_a", "its effort is not a lowercase word of at most 16 letters, or null where none was stated."));
    const u = e.usage;
    if (!u || typeof u !== "object" || Array.isArray(u)) return bad("its usage is not an object of the call's figures.");
    /** @type {UsageFigures} */
    const fig = u;
    for (const f of ALL_FIGURES) {
      const absent = !Object.prototype.hasOwnProperty.call(u, f);
      if (absent && f === "estimated_cost_usd") continue;
      if (absent) return bad(`its usage names no '${f}' (null when the provider did not state it).`);
      const v = fig[f];
      if (v === null) continue;
      const cost = USAGE_COST_FIGURES.includes(f);
      const ok = cost ? typeof v === "number" && Number.isFinite(v) && v >= 0 : typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
      if (!ok) return bad(`its '${f}' is not ${cost ? "an amount" : "a whole number"} of zero or more.`);
    }
    if (!Object.prototype.hasOwnProperty.call(e, "calls"))
      return bad("it names no 'calls', the model calls its usage covers (null when the runner stated none).");
    const c = e.calls;
    if (!(c === null || (typeof c === "number" && Number.isSafeInteger(c) && c >= 1)))
      return bad("its 'calls' is not a whole number of one or more, or null.");
    return null;
  }

  /** R1: the calls an entry adds: its `calls`, a `null` counting as one, never none. */
  /** @param {UseEntry} e @returns {number} */
  static #callsOf(e) { return e.calls === null || e.calls === undefined ? 1 : Number(e.calls); }
  /** R1: an entry's cost, the figure `usage` carries: `estimated_cost_usd` when stated, else `total_cost_usd`, else
   *  null (not stated). Never a price table (K2376). @param {UsageFigures} u @returns {number | null} */
  static #costOf(u) {
    if (typeof u.estimated_cost_usd === "number") return u.estimated_cost_usd;
    if (typeof u.total_cost_usd === "number") return u.total_cost_usd;
    return null;
  }

  /** R1 `countUsage({owner, member, use, mode, model, effort?, usage, calls, at, act?})`, in the caller's transaction:
   *  adds to the counter for that owner, member, local day, use and mode; with `act` (a run's id, or an act's own) also
   *  to that act's measure (R10, R11; K2480) and to the model and effort its conversation ran at (R15); then notes any
   *  limit of the owner this reached (R5). A malformed entry is refused `AI_RUN_CONSUME_INVALID`, counting nothing.
   *  Never throws.
   *  @param {{owner?: unknown, member?: unknown, use?: unknown, mode?: unknown, model?: unknown, effort?: unknown,
   *    usage?: unknown, calls?: unknown, at?: unknown, act?: unknown}} [entry]
   *  @returns {Counted | UseRefusal} */
  countUsage({ owner = null, member = null, use = null, mode = null, model = null, effort = null, usage = null,
               calls = undefined, at = null, act = null } = {}) {
    try {
      /** @type {Owner | null} */
      const p = owner === NOT_RECORDED ? { kind: "none", owner: NOT_RECORDED } : parseOwner(owner);
      /** @param {string} detail */
      const bad = (detail) => this.#refuse("AI_RUN_CONSUME_INVALID", localize("ai-use.index.detail_nothing_was_counted_2", "{detail} Nothing was counted.", { detail: String(detail) }));
      if (!p) return bad(localize("ai-use.index.the_use_names_no_paying", "the use names no paying account: 'group', 'project:<id>' or 'member:<id>'."));
      const id = memberIdOf(member);
      if (!id) return bad("the use names no member whose act it was.");
      if (!(typeof use === "string" && USE_KINDS.includes(use))) return bad(`the use '${String(use).slice(0, 40)}' is not a kind of use (${USE_KINDS.join(", ")}).`);
      if (act !== null && act !== undefined && (typeof act !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/.test(act)))
        return bad("its act is not a run's or an act's id.");
      /* an act is now absent or an id of one character or more */
      const actId = typeof act === "string" ? act : null;
      const e = { mode, model, effort, usage, calls };
      const fault = this.#entryRefusal(e);
      if (fault) return fault;
      const ms = this.#ms(at);
      const { day } = this.#dayOf(ms);
      /** @type {UsageFigures} the usage `#entryRefusal` found an object of figures */
      const u = usage && typeof usage === "object" ? usage : {};
      /** @param {TokenFigure} f @returns {number} */
      const n = (f) => (u[f] === null ? 0 : Number(u[f]));
      const cost = AiUse.#costOf(u);
      const micro = cost === null ? 0 : Math.round(cost * 1e6);
      const tokensUnstated = TOKEN_FIGURES.some((f) => u[f] === null) ? 1 : 0;
      const costUnstated = cost === null ? 1 : 0;
      const callCount = AiUse.#callsOf(e);
      this.sql.exec(
        `INSERT INTO ai_usage (owner, member, day, use, mode, calls, input_tokens, output_tokens, cache_read_input_tokens,
           cache_creation_input_tokens, cost_micro_usd, tokens_unstated, cost_unstated)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(owner, member, day, use, mode) DO UPDATE SET calls = calls + excluded.calls,
           input_tokens = input_tokens + excluded.input_tokens, output_tokens = output_tokens + excluded.output_tokens,
           cache_read_input_tokens = cache_read_input_tokens + excluded.cache_read_input_tokens,
           cache_creation_input_tokens = cache_creation_input_tokens + excluded.cache_creation_input_tokens,
           cost_micro_usd = cost_micro_usd + excluded.cost_micro_usd,
           tokens_unstated = tokens_unstated + excluded.tokens_unstated, cost_unstated = cost_unstated + excluded.cost_unstated`,
        p.owner, id, day, use, String(mode).trim(), callCount, n("input_tokens"), n("output_tokens"),
        n("cache_read_input_tokens"), n("cache_creation_input_tokens"), micro, tokensUnstated, costUnstated);
      const now = AiUse.#iso(ms);
      if (actId) {
        const tokens = TOKEN_FIGURES.reduce((s, f) => s + n(f), 0);
        this.sql.exec(
          `INSERT INTO ai_use_acts (owner, act, use, mode, calls, tokens, cost_micro_usd, tokens_unstated, cost_unstated,
             first_at, last_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(owner, act) DO UPDATE SET calls = calls + excluded.calls, tokens = tokens + excluded.tokens,
             cost_micro_usd = cost_micro_usd + excluded.cost_micro_usd,
             tokens_unstated = tokens_unstated + excluded.tokens_unstated, cost_unstated = cost_unstated + excluded.cost_unstated,
             last_at = excluded.last_at`,
          p.owner, actId, use, String(mode).trim(), callCount, tokens, micro, tokensUnstated, costUnstated, now, now);
        /* R15: the model and effort this conversation ran at, '' where none was stated (read back as null) */
        this.sql.exec(
          `INSERT INTO ai_use_act_models (owner, act, model, effort, calls) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(owner, act, model, effort) DO UPDATE SET calls = calls + excluded.calls`,
          p.owner, actId, model == null ? "" : String(model), effort == null ? "" : effort, callCount);
      }
      if (p.kind !== "none") this.#noteReached(p, ms);
      return { ok: true, counted: 1, owner: p.owner, member: id, use, day, calls: callCount, act: actId || null };
    } catch (err) {
      return this.#refuse("AI_RUN_CONSUME_INVALID", localize("ai-use.index.the_use_could_not_be", "the use could not be counted ({String}). Nothing was counted.", { String: String(errorWords(err).slice(0, 200)) }));
    }
  }

  /** R1 `countAskUsage({member, mode, usage, calls, at, owner?, act?})` (was ai-runs R48's; K2400): an ask or a draft
   *  (no run), counted as `countUsage` counts, its use its mode, in its own transaction. `owner` is the account the
   *  caller's `accountFor` answered; without one the use is kept as "not recorded" and counts toward no limit (K2480).
   *  Any mode but `ask` or `draft` is refused `AI_RUN_CONSUME_INVALID`.
   *  @param {{member?: unknown, mode?: unknown, model?: unknown, effort?: unknown, usage?: unknown, calls?: unknown,
   *    at?: unknown, owner?: unknown, act?: unknown}} [entry]
   *  @returns {Counted | UseRefusal} */
  countAskUsage({ member = null, mode = null, model = null, effort = null, usage = null, calls = null, at = null, owner = null,
                  act = null } = {}) {
    if (!(typeof mode === "string" && ASK_USAGE_MODES.includes(mode.trim())))
      return this.#refuse("AI_RUN_CONSUME_INVALID", localize("ai-use.index.the_mode_string_is_not", "the mode '{String}' is not one an ask's use is counted under: an ask counts as 'ask' and a draft as 'draft'; a run's use arrives on its own ticks. Nothing was counted.", { String: String(String(mode).slice(0, 40)) }));
    const m = mode.trim();
    /** @type {Counted | UseRefusal | null} */
    let out = null;
    try {
      this.#transact(() => { out = this.countUsage({ owner: owner ?? NOT_RECORDED, member, use: m, mode: m, model, effort, usage,
        calls, at, act }); return out; });
    } catch { /* a refusal rolled back; `out` carries it */ }
    return out ?? this.#refuse("AI_RUN_CONSUME_INVALID", localize("ai-use.index.the_use_could_not_be_2", "the use could not be counted. Nothing was counted."));
  }

  /* ===== The sums ===== */

  /** The uses of `owner` whose limit is exclusive (B5): a use with any limit held `inclusive` false.
   *  @param {string} owner @returns {Set<string>} */
  #exclusive(owner) {
    /** @type {{scope: string}[]} */
    const rows = /** @type {{scope: string}[]} its own table */ (rowsOf({ ai_limits: true }, this.sql, `SELECT DISTINCT scope FROM ai_limits WHERE owner=? AND inclusive=0`, owner));
    return new Set(rows.map((r) => r.scope));
  }

  /** The figure of `unit` used by `owner` in the period of `period` holding `day`: over `uses` (null: every use but
   *  `excluded`), for `member` alone when named, and with `through` only the period's days up to it (R14). `usd` in
   *  whole cents, rounded up so a limit is never reached late.
   *  @param {string} owner @param {string} unit @param {string} period @param {string} day
   *  @param {UsedOptions} [opts]
   *  @returns {number} */
  #used(owner, unit, period, day, { use = null, member = null, excluded = null, through = null } = {}) {
    const where = [`owner = ?`, AiUse.#inPeriod(period)], args = [owner, day];
    if (through) { where.push("day <= ?"); args.push(through); }
    if (use) { where.push("use = ?"); args.push(use); }
    if (member) { where.push("member = ?"); args.push(member); }
    if (!use && excluded && excluded.size) { where.push(localize("ai-use.index.use_not_in_map", "use NOT IN ({map})", { map: String([...excluded].map(() => "?").join(",")) })); args.push(...excluded); }
    /** @type {{t: number, c: number, m: number}} an aggregate answers one row */
    const r = (/** @type {{t: number, c: number, m: number}[]} its own table */ (rowsOf({ ai_usage: true }, this.sql, `SELECT COALESCE(SUM(input_tokens + output_tokens + cache_read_input_tokens + cache_creation_input_tokens), 0) t,
                                COALESCE(SUM(calls), 0) c, COALESCE(SUM(cost_micro_usd), 0) m FROM ai_usage WHERE ${where.join(" AND ")}`, ...args)))[0] ?? { t: 0, c: 0, m: 0 };
    if (unit === "tokens") return Number(r.t);
    if (unit === "calls") return Number(r.c);
    return Math.ceil(Number(r.m) / 1e4);
  }

  /** The greatest figure any one member used of a per-member limit, naming none (R12, R14).
   *  @param {string} owner @param {string} unit @param {string} period @param {string} day
   *  @param {string | null} [through] @returns {number} */
  #mostByAMember(owner, unit, period, day, through = null) {
    /** @type {{member: string}[]} */
    const ids = /** @type {{member: string}[]} its own table */ (rowsOf({ ai_usage: true }, this.sql, `SELECT DISTINCT member FROM ai_usage WHERE owner = ? AND ${AiUse.#inPeriod(period)}`, owner, day));
    return ids.reduce((m, r) => Math.max(m, this.#used(owner, unit, period, day, { member: r.member, through })), 0);
  }

  /** The limits held for `owner`, every one or one scope's.
   *  @param {string} owner @param {string | null} [scope] @returns {LimitRow[]} */
  #limits(owner, scope = null) {
    return scope ? /** @type {LimitRow[]} its own table */ (rowsOf({ ai_limits: true }, this.sql, `SELECT * FROM ai_limits WHERE owner=? AND scope=? ORDER BY scope, unit, period`, owner, scope))
      : /** @type {LimitRow[]} its own table */ (rowsOf({ ai_limits: true }, this.sql, `SELECT * FROM ai_limits WHERE owner=? ORDER BY scope, unit, period`, owner));
  }
  /** @param {string} owner @param {string} scope @param {string} unit @param {string} period @returns {LimitRow | null} */
  #limit(owner, scope, unit, period) {
    return (/** @type {LimitRow[]} its own table */ (rowsOf({ ai_limits: true }, this.sql, `SELECT * FROM ai_limits WHERE owner=? AND scope=? AND unit=? AND period=?`, owner, scope, unit, period)))[0] ?? null;
  }

  /** R3: the first limit of `p` reached for `use` (and `member`) at `ms`, as `{lim, start}`, else null: the use's own,
   *  then the overall one (unless the use is exclusive), then the per-member one.
   *  @param {Owner} p @param {string | null} use @param {string | null} member @param {number} ms
   *  @returns {{lim: LimitRow, start: string} | null} */
  #reachedFor(p, use, member, ms) {
    const { day } = this.#dayOf(ms);
    const excluded = this.#exclusive(p.owner);
    /** @param {LimitRow} lim @param {UsedOptions} opts */
    const over = (lim, opts) => this.#used(p.owner, lim.unit, lim.period, day, opts) >= Number(lim.amount);
    for (const lim of use ? this.#limits(p.owner, use) : [])
      if (over(lim, { use })) return { lim, start: AiUse.#start(lim.period, day) };
    if (!use || !excluded.has(use))
      for (const lim of this.#limits(p.owner, "overall"))
        if (over(lim, { excluded })) return { lim, start: AiUse.#start(lim.period, day) };
    if (member)
      for (const lim of this.#limits(p.owner, "per_member"))
        if (over(lim, { member })) return { lim, start: AiUse.#start(lim.period, day) };
    return null;
  }

  /** R5 (B7): every limit of `p` reached at `ms` and not yet noted for its period is noted, once, with the instant.
   *  @param {Owner} p @param {number} ms */
  #noteReached(p, ms) {
    const { day } = this.#dayOf(ms);
    const at = AiUse.#iso(ms);
    const excluded = this.#exclusive(p.owner);
    for (const lim of this.#limits(p.owner)) {
      const start = AiUse.#start(lim.period, day);
      if (rowsOf({ ai_limit_reached: true }, this.sql, `SELECT owner FROM ai_limit_reached WHERE owner=? AND scope=? AND unit=? AND period=? AND period_start=?`,
                    p.owner, lim.scope, lim.unit, lim.period, start).length) continue;
      const used = lim.scope === "overall" ? this.#used(p.owner, lim.unit, lim.period, day, { excluded })
        : lim.scope === "per_member" ? this.#mostByAMember(p.owner, lim.unit, lim.period, day)
        : this.#used(p.owner, lim.unit, lim.period, day, { use: lim.scope });
      if (used >= Number(lim.amount))
        this.sql.exec(`INSERT INTO ai_limit_reached (owner, scope, unit, period, period_start, reached_at, project_id)
                       VALUES (?, ?, ?, ?, ?, ?, ?)`, p.owner, lim.scope, lim.unit, lim.period, start, at,
                       p.kind === "project" ? p.id : null);
    }
  }

  /* ===== Who acts (R2, R4, R9, R12) ===== */

  /** R2: the owner's own act: the member (`NOT_YOUR_CEILING`); a project's owner (`ai-accounts`' R10 refusals); an
   *  active administrator (`NOT_AN_ADMIN`). A project's refusals are `ai-accounts`' own, relayed from its R15 read; when
   *  that cannot be read, membership's own refusals (fail closed). Null when `by` may act. */
  /** @param {Owner} p @param {unknown} by @param {string} act @returns {Barred | null} */
  #ownerBar(p, by, act) {
    if (p.kind === "member") {
      const id = memberIdOf(by);
      /* the member's account is theirs alone: anyone else, an administrator or a machine included */
      return id !== null && id === p.id ? null
        : this.#refuse("NOT_YOUR_CEILING", localize("ai-use.index.a_members_limits_and_use", "a member's limits and use of the assistant are that member's alone to {act}. Nothing was changed.", { act: String(act) }));
    }
    if (p.kind === "group")
      return this.#owns(p, by) && !isMachineIdentity(String(by)) ? null : notAnAdmin(by ?? null, localize("ai-use.index.act_the_team_accounts_limits", "{act} the team account's limits and use", { act: String(act) }));
    return this.#accountsBar(p, by, act);
  }

  /** R12, R14 (`ai-accounts` R15): the account's owners and refusals as `ai-accounts.accountUses` states them. */
  /** @param {Owner} p @param {unknown} by @param {string} act @returns {Barred | null} */
  #accountsBar(p, by, act) {
    /** @type {AccountsRefusal | UsesAnswer | null} */
    let a = null;
    try { a = this.#accounts().accountUses({ owner: p.owner, viewer: by ?? null }); } catch { a = null; }
    if (a && a.ok === false) return a;
    if (a && a.ok === true && !a.unreadable) return null;
    return this.#owns(p, by) ? null
      : p.kind === "group" ? notAnAdmin(by ?? null, act) : p.kind === "project" ? notTheOwner(by ?? null, p.id) : this.#refuse("NOT_YOUR_CEILING", "Nothing was read.");
  }

  /** Whether `viewer` is one of `p`'s owners: the member; an active administrator for the group; an owner of the
   *  project. False for a machine or an absent viewer. */
  /** @param {Owner} p @param {unknown} viewer @returns {boolean} */
  #owns(p, viewer) {
    const id = memberIdOf(viewer);
    if (!id) return false;
    try {
      if (p.kind === "member") return id === p.id;
      if (p.kind === "group") return this.membership.isAdministrator(id);
      if (p.kind === "project") return this.membership.isProjectOwner(p.id, id);
    } catch { return false; }
    return false;
  }

  /** R3, R6, R9: the owner's `explore` value (`ai-accounts` R14): `no`, `ask` or `yes`, read through
   *  `ai-accounts.accountUsesOf` (its R17; T42, N831), with no viewer, never through `accountUses` asked as one of the
   *  account's owners. `held` is read, never `uses` alone: the group's answer carries its defaults with `held: false`
   *  (K2620). `no` when the account is not held, cannot be read, or holds any other value (fail closed). */
  /** @param {Owner} p @returns {string} */
  #exploreOf(p) {
    try {
      const a = this.#accounts().accountUsesOf({ owner: p.owner });
      const v = a && a.ok === true && a.held === true && !a.unreadable && a.uses ? a.uses.explore : "no";
      return ["no", "ask", "yes"].includes(v) ? v : "no";
    } catch { return "no"; }
  }

  /* ===== LIMITS (R2) ===== */

  /** R2: append one change to the history and hold the limit (or remove it, `amount` null). */
  /** @param {string} owner @param {string} scope @param {string} unit @param {string} period @param {number | null} amount
   *  @param {boolean | null} inclusive @param {string} by @param {string} at @returns {string} */
  #write(owner, scope, unit, period, amount, inclusive, by, at) {
    const p = parseOwner(owner);
    const project = p && p.kind === "project" ? p.id : null;
    const held = this.#limit(owner, scope, unit, period);
    const change = amount === null ? "removed" : held ? "changed" : "set";
    if (amount === null) this.sql.exec(`DELETE FROM ai_limits WHERE owner=? AND scope=? AND unit=? AND period=?`, owner, scope, unit, period);
    else this.sql.exec(`INSERT INTO ai_limits (owner, scope, unit, period, amount, inclusive, project_id, set_by, set_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        ON CONFLICT(owner, scope, unit, period) DO UPDATE SET amount=excluded.amount,
                          inclusive=excluded.inclusive, set_by=excluded.set_by, set_at=excluded.set_at`,
                        owner, scope, unit, period, amount, inclusive === null ? null : inclusive ? 1 : 0, project, by, at);
    this.sql.exec(`INSERT INTO ai_limit_history (owner, scope, unit, period, change, amount, inclusive, project_id, by, at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, owner, scope, unit, period, change, amount,
                   inclusive === null ? null : inclusive ? 1 : 0, project, by, at);
    return change;
  }

  /** R2: whether `p`'s account is served by a sign-in, which reports no cost (`usd` unavailable). Read as `by`, one of
   *  its owners. */
  /** @param {Owner} p @param {unknown} by @returns {boolean} */
  #isSignin(p, by) {
    if (p.kind === "group") return false;
    /** @type {AccountsRefusal | UsesAnswer | null} */
    let a = null;
    try { a = this.#accounts().accountUses({ owner: p.owner, viewer: by }); } catch { a = null; }
    if (!a || a.ok !== true) return false;
    if (p.kind === "project") return a.kind === "signin";
    return !!(a.accounts && a.accounts.signin && a.accounts.signin.held && !(a.accounts.reference && a.accounts.reference.held));
  }

  /** R2 `aiLimitSet({owner, scope, unit, period, amount, inclusive?, by, at?})` (`op=ailimitset`): sets, changes or
   *  (`amount` null) removes one limit of one account, by that account's owner, appended to its history with who and
   *  when. Answers `{ok, owner, scope, unit, period, amount, inclusive, change, set_at}`. Never throws. */
/** @param {{owner?: unknown, scope?: unknown, unit?: unknown, period?: unknown, amount?: unknown, inclusive?: unknown,
   *    by?: unknown, at?: unknown}} [args] @returns {LimitSet | Barred | UseRefusal} */
  aiLimitSet({ owner = null, scope = null, unit = null, period = null, amount = undefined, inclusive = undefined,
               by = null, at = null } = {}) {
    try {
      const p = parseOwner(owner);
      if (!p) return this.#invalid("owner", localize("ai-use.index.a_limit_s_owner_is", "a limit's owner is 'group', 'project:<id>' or 'member:<id>'."));
      const bar = this.#ownerBar(p, by, "set");
      if (bar) return bar;
      const scopes = ["overall", ...USE_KINDS, ...(p.kind === "member" ? [] : ["per_member"])];
      if (!(typeof scope === "string" && scopes.includes(scope)))
        return this.#invalid("scope", localize("ai-use.index.a_limits_scope_is_one", "a limit's scope is one of {scopes}{v1}.", { scopes: String(scopes.join(", ")), v1: String(p.kind === "member" ? " (per_member only for a team's or a project's account)" : "") }));
      if (!(typeof unit === "string" && LIMIT_UNITS.includes(unit))) return this.#invalid("unit", localize("ai-use.index.a_limits_unit_is_usd", "a limit's unit is usd, tokens or calls."));
      if (!(typeof period === "string" && LIMIT_PERIODS.includes(period))) return this.#invalid("period", localize("ai-use.index.a_limits_period_is_day", "a limit's period is day or month."));
      /** @type {number | null} */
      let stored = null;
      if (amount === undefined) return this.#invalid("amount", localize("ai-use.index.a_limits_amount_is_a", "a limit's amount is a positive number, or null to remove it."));
      if (amount !== null) {
        const okNum = typeof amount === "number" && Number.isFinite(amount) && amount > 0;
        if (unit === "usd") {
          const cents = okNum ? Math.round(amount * 100) : NaN;
          if (!okNum || cents < 1 || Math.abs(cents - amount * 100) > 1e-6)
            return this.#invalid("amount", localize("ai-use.index.a_limit_in_usd_is", "a limit in usd is a positive amount to the cent, or null to remove it."));
          stored = cents;
        } else {
          if (!okNum || !Number.isSafeInteger(amount))
            return this.#invalid("amount", localize("ai-use.index.a_limit_in_unit_is", "a limit in {unit} is a whole number of one or more, or null to remove it.", { unit: String(unit) }));
          stored = amount;
        }
      }
      const useScope = typeof scope === "string" && USE_KINDS.includes(scope);
      if (inclusive !== undefined && inclusive !== null && (!useScope || typeof inclusive !== "boolean"))
        return this.#invalid("inclusive", useScope ? localize("ai-use.index.inclusive_is_true_or_false", "inclusive is true or false.") : localize("ai-use.index.inclusive_is_set_only_for", "inclusive is set only for a limit on one kind of use."));
      /* DEC-49 REGION is-limit-unit-unavailable */
      if (unit === "usd" && stored !== null && this.#isSignin(p, by))
        return { ...this.#refuse("LIMIT_UNIT_UNAVAILABLE", localize("ai-use.index.this_account_is_a_sign", "this account is a sign-in, which reports no cost; set the limit in tokens or calls. Nothing was changed.")), word: "ai.refused.unitunavailable" };
      /* END DEC-49 REGION is-limit-unit-unavailable */
      const ms = this.#ms(at);
      const now = AiUse.#iso(ms);
      const incl = useScope ? (typeof inclusive === "boolean" ? inclusive : true) : null;
      if (stored === null && !this.#limit(p.owner, scope, unit, period))
        return { ok: true, owner: p.owner, scope, unit, period, amount: null, inclusive: null, change: "none", set_at: null };
      const by0 = memberIdOf(by) === "admin" ? "admin" : `member:${memberIdOf(by)}`;
      /** @type {string | null} */
      let change = null;
      this.#transact(() => { change = this.#write(p.owner, scope, unit, period, stored, incl, by0, now); this.#noteReached(p, ms); return { ok: true }; });
      return { ok: true, owner: p.owner, scope, unit, period, amount: stored === null ? null : unit === "usd" ? stored / 100 : stored,
               inclusive: stored === null ? null : incl, change, set_at: now };
    } catch (err) {
      return this.#invalid("owner", localize("ai-use.index.the_limit_could_not_be", "the limit could not be set ({String}).", { String: String(errorWords(err).slice(0, 200)) }));
    }
  }

  /* ===== JUDGING (R3) ===== */

  /** R3 `useCheck({owner, member, use, at})`: null while every limit of the paying account that bears on this use is
   *  under its amount for its current period; else `AI_LIMIT_REACHED` (R13's sentence, naming no cost). For `explore`,
   *  `EXPLORE_NOT_ENABLED` when the owner's `explore` is `no`; with `yes` and no `explore` limit held, the overall limit
   *  alone judges it. Judges only the paying account's limits (D38). Writes nothing; never throws; a limit that cannot
   *  be judged answers the refusal, unjudged (fail closed; T43, DEC-189 (5)). */
/** @param {{owner?: unknown, member?: unknown, use?: string | null, at?: unknown}} [args] @returns {UseRefusal | null} */
  useCheck({ owner = null, member = null, use = null, at = null } = {}) {
    const p = parseOwner(owner);
    /** @param {string} why */
    const failClosed = (why) => this.#limitReached(p, null, use, null, why);
    if (!p) return failClosed(localize("ai-use.fail_closed.use_names_paying", "the use names no paying account, so its limits cannot be judged."));
    if (!(typeof use === "string" && USE_KINDS.includes(use))) return failClosed(localize("ai-use.fail_closed.kind_use_limits", "'{use}' is not a kind of use, so its limits cannot be judged.", { use: String(String(use).slice(0, 40)) }));
    try {
      if (use === "explore" && this.#exploreOf(p) === "no") return this.#exploreOff(p);
      const hit = this.#reachedFor(p, use, memberIdOf(member), this.#ms(at));
      return hit ? this.#limitReached(p, hit.lim, use, hit.start) : null;
    } catch { return failClosed(localize("ai-use.fail_closed.use_counted_far", "the use counted so far could not be read.")); }
  }

  /* ===== READS (R4, R5) ===== */

  /** One use's sums, as a read answers them; `cost` only to the paying account's owners (D12). */
/** @param {SumsRow} r @param {boolean} cost */
  static #sums(r, cost) {
    return { calls: Number(r.calls), input_tokens: Number(r.input_tokens), output_tokens: Number(r.output_tokens),
             cache_read_input_tokens: Number(r.cache_read_input_tokens),
             cache_creation_input_tokens: Number(r.cache_creation_input_tokens), tokens: tokensOf(r),
             tokens_unstated: Number(r.tokens_unstated),
             ...(cost ? { total_cost_usd: Number(r.cost_micro_usd) / 1e6, cost_unstated: Number(r.cost_unstated) } : {}) };
  }
  static #SUMS = `SUM(calls) calls, SUM(input_tokens) input_tokens, SUM(output_tokens) output_tokens,
    SUM(cache_read_input_tokens) cache_read_input_tokens, SUM(cache_creation_input_tokens) cache_creation_input_tokens,
    SUM(cost_micro_usd) cost_micro_usd, SUM(tokens_unstated) tokens_unstated, SUM(cost_unstated) cost_unstated`;

  /** R4 `aiUsage({owner, viewer, month})` (`op=aiusage` with `owner`): the account's month of use per kind of use,
   *  summed over members and naming none, to that account's owners (R2's refusals otherwise). `month` is `YYYY-MM`, this
   *  month in the group's zone by default. Writes nothing. */
/** @param {{owner?: unknown, viewer?: unknown, month?: unknown, at?: unknown}} [args] @returns {AccountUsage | Barred | UseRefusal} */
  aiUsage({ owner = null, viewer = null, month = null, at = null } = {}) {
    const p = parseOwner(owner);
    if (!p) return this.#invalid("owner", localize("ai-use.index.use_is_read_for", "use is read for 'group', 'project:<id>' or 'member:<id>'."));
    const bar = this.#ownerBar(p, viewer, "read");
    if (bar) return bar;
    const { day, zone } = this.#dayOf(at);
    const m = typeof month === "string" && /^\d{4}-\d{2}$/.test(month.trim()) ? month.trim() : day.slice(0, 7);
    /** @type {SumsRow[]} */
    const rows = /** @type {SumsRow[]} its own table */ (rowsOf({ ai_usage: true }, this.sql, `SELECT use, ${AiUse.#SUMS} FROM ai_usage WHERE owner = ? AND substr(day, 1, 7) = ?
                             GROUP BY use ORDER BY use`, p.owner, m));
    return { ok: true, owner: p.owner, month: m, zone, uses: rows.map((r) => ({ use: r.use, ...AiUse.#sums(r, true) })) };
  }

  /** R4 `aiUsageMine({viewer, day?, month?})` (`op=aiusage` without `owner`): a member's own use, per paying account and
   *  per kind of use, for a local day (today by default) or, with `month`, a month; against each limit of those
   *  accounts that bound them, each with whether it is reached; a cost only for the accounts the member owns (D12).
   *  Nobody sees another member's spending. Writes nothing. */
/** @param {{viewer?: unknown, day?: unknown, month?: unknown, at?: unknown}} [args] @returns {MemberUsage | UseRefusal} */
  aiUsageMine({ viewer = null, day = null, month = null, at = null } = {}) {
    const id = memberIdOf(viewer);
    if (!id) return this.#refuse("NOT_YOUR_CEILING", localize("ai-use.index.a_members_use_of_the", "a member's use of the assistant is read only by that member. Nothing was read."));
    const today = this.#dayOf(at);
    const m = typeof month === "string" && /^\d{4}-\d{2}$/.test(month.trim()) ? month.trim() : null;
    const d = m ? null : typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day.trim()) ? day.trim() : today.day;
    /** @type {SumsRow[]} */
    const rows = /** @type {SumsRow[]} its own table */ (rowsOf({ ai_usage: true }, this.sql, `SELECT owner, use, ${AiUse.#SUMS} FROM ai_usage WHERE member = ? AND
                             ${m ? "substr(day, 1, 7) = ?" : "day = ?"} GROUP BY owner, use ORDER BY owner, use`, id, m ?? d));
    const owners = [...new Set(rows.map((r) => r.owner))];
    const payers = owners.map((o) => {
      const p = parseOwner(o);
      const mine = p ? this.#owns(p, `member:${id}`) : false;
      const limits = p ? this.#limits(o).filter((l) => l.scope === "overall" || l.scope === "per_member"
        || rows.some((r) => r.owner === o && r.use === l.scope)).map((l) => {
        const hit = this.#reachedFor(p, l.scope === "overall" || l.scope === "per_member" ? null : l.scope, id, this.#ms(at));
        return { scope: l.scope, unit: l.unit, period: l.period, amount: l.unit === "usd" ? Number(l.amount) / 100 : Number(l.amount),
                 inclusive: l.inclusive === null ? null : !!l.inclusive,
                 reached: !!(hit && hit.lim.scope === l.scope && hit.lim.unit === l.unit && hit.lim.period === l.period) };
      }) : [];
      return { owner: o, whose: p ? whoseOf(p) : null, uses: rows.filter((r) => r.owner === o).map((r) => ({ use: r.use, ...AiUse.#sums(r, mine) })),
               limits };
    });
    return { ok: true, member: id, ...(m ? { month: m } : { day: d }), zone: today.zone, payers };
  }

  /** R5 `limitsReached({viewer, at})`: for each account the viewer owns, each limit first reached in its current period,
   *  `{key, owner, scope, unit, period, period_start, reached_at}`, the key stable per owner, limit and period. For
   *  `notice-producers` R16. Writes nothing; never throws. */
/** @param {{viewer?: unknown, at?: unknown}} [args] @returns {ReachedAnswer} */
  limitsReached({ viewer = null, at = null } = {}) {
    try {
      if (!memberIdOf(viewer)) return { ok: true, reached: [] };
      const { day } = this.#dayOf(at);
      /** @type {Reached[]} */
      const out = [];
      /** @type {ReachedRow[]} */
      const held = /** @type {ReachedRow[]} its own table */ (rowsOf({ ai_limit_reached: true }, this.sql, `SELECT * FROM ai_limit_reached ORDER BY reached_at, owner, scope, unit, period`));
      for (const r of held) {
        const p = parseOwner(r.owner);
        if (!p || r.period_start !== AiUse.#start(r.period, day) || !this.#owns(p, viewer)) continue;
        if (!this.#limit(r.owner, r.scope, r.unit, r.period)) continue;
        out.push({ key: `ai-limit:${r.owner}:${r.scope}:${r.unit}:${r.period}:${r.period_start}`, owner: r.owner,
                   scope: r.scope, unit: r.unit, period: r.period, period_start: r.period_start, reached_at: r.reached_at });
      }
      return { ok: true, reached: out };
    } catch { return { ok: true, reached: [], unreadable: true }; }
  }

  /* ===== EXPLORING (R6, R9) ===== */

  /** R6: whether `question` lies in `p`'s scope (B6): the group's, a question the record holds; a project's, a
   *  question it draws on (its citers through `connections.citesInto`); a member's, none yet (D36). */
  /** @param {Owner} p @param {unknown} question @returns {boolean} */
  #inScope(p, question) {
    if (typeof question !== "string" || !question.trim() || p.kind === "member") return false;
    const info = this.record.bundleInfo(question);
    if (!info || normalizeType(info.type) !== "inquiry") return false;
    if (p.kind === "group") return true;
    return this.#connections().citesInto(question).confirmed.includes(String(p.id));
  }

  /** R6 `exploreAllowed({owner, question, at})`, for the explorer (B9): `{ok: true, ask: false, label}` when exploring
   *  `question` on `owner`'s account may run now (`label` `{kind: "machine", enabled_by: owner}`, which the explorer
   *  attaches to what it offers); `{ok: true, ask: true}` when the owner's `explore` is `ask` and that local day is not
   *  approved (R9); else a refusal: `EXPLORE_NOT_ENABLED`, `ai-accounts.aiKeptAway`'s, `EXPLORE_OUT_OF_SCOPE`, R3's
   *  `AI_LIMIT_REACHED`. A keep-away read that throws answers `ai-accounts`' `KEPT_AWAY_UNREADABLE` as given (its R34:
   *  fail closed, never a copy of the refusal). Writes nothing; never throws. */
/** @param {{owner?: unknown, question?: unknown, at?: unknown}} [args]
   *  @returns {ExploreGate | UseRefusal | AccountsRefusal | typeof KEPT_AWAY_UNREADABLE | null} null only where
   *  `ai-accounts.aiKeptAway` answers none for a group's question every project it is drawn on keeps from exploring */
  exploreAllowed({ owner = null, question = null, at = null } = {}) {
    const p = parseOwner(owner);
    try {
      if (!p) return this.#exploreOff({ kind: "group", owner: String(owner) });
      const value = this.#exploreOf(p);
      if (value === "no") return this.#exploreOff(p);
      const c = this.#accounts();
      /** @param {{project?: unknown, use?: unknown}} args */
      const keptAway = (args) => { try { return c.aiKeptAway(args); } catch { return KEPT_AWAY_UNREADABLE; } };
      const away = p.kind === "project" ? keptAway({ use: "explore", project: p.id }) : keptAway({ use: "explore" });
      if (away) return away;
      if (!this.#inScope(p, question)) return this.#outOfScope(p);
      if (p.kind === "group") {
        const drawn = this.#connections().citesInto(String(question)).confirmed
          .filter((b) => { const i = this.record.bundleInfo(b); return i && normalizeType(i.type) === "project"; });
        /** @type {Set<string>} */
        let kept;
        try { kept = new Set(c.projectsKeptAway({ use: "explore" }) || []); } catch { return KEPT_AWAY_UNREADABLE; }
        if (drawn.length && drawn.every((b) => kept.has(b))) return keptAway({ project: drawn[0], use: "explore" });
      }
      const limit = this.useCheck({ owner: p.owner, member: null, use: "explore", at });
      if (limit) return limit;
      if (value === "ask" && !this.#approved(p, this.#dayOf(at).day)) return { ok: true, ask: true, owner: p.owner };
      return { ok: true, ask: false, owner: p.owner, label: { kind: "machine", enabled_by: p.owner } };
    } catch {
      return this.#exploreOff(p || { kind: "group", owner: String(owner) });
    }
  }

/** @param {Owner} p @param {string} day @returns {boolean} */
  #approved(p, day) { return !!rowsOf({ ai_explore_asks: true }, this.sql, `SELECT approved_at FROM ai_explore_asks WHERE owner=? AND day=? AND approved_at IS NOT NULL`, p.owner, day).length; }

  /** R9 `exploreAsk({owner, at, what})`: for an owner whose `explore` is `ask`, records at most one pending ask a local
   *  day stating what is worth exploring (`what`, a statement or a list of the questions); a second ask that day answers
   *  the first's key and mints nothing. Answers `{ok, key, owner, day, minted}`. */
/** @param {{owner?: unknown, at?: unknown, what?: unknown}} [args] @returns {AskMade | UseRefusal} */
  exploreAsk({ owner = null, at = null, what = null } = {}) {
    const p = parseOwner(owner);
    if (!p) return this.#exploreOff({ kind: "group", owner: String(owner) });
    if (this.#exploreOf(p) !== "ask") return this.#exploreOff(p);
    /** @type {unknown[] | null} */
    const items = Array.isArray(what) ? what : null;
    const list = items ? items.filter((x) => typeof x === "string" && x.trim()).map((x) => String(x).trim()) : null;
    const text = items && list ? (list.length === items.length && list.length ? JSON.stringify(list) : null)
      : typeof what === "string" && what.trim() ? what.trim() : null;
    if (!text || text.length > EXPLORE_WHAT_MAX)
      return this.#askFault("what", `an ask states what is worth exploring, a statement or a list of questions, at most ${EXPLORE_WHAT_MAX} characters.`);
    const ms = this.#ms(at);
    const { day } = this.#dayOf(ms);
    const key = `explore-ask:${p.owner}:${day}`;
    /** @type {{asked_at: string | null} | null} */
    const held = (/** @type {{asked_at: string | null}[]} its own table */ (rowsOf({ ai_explore_asks: true }, this.sql, `SELECT asked_at FROM ai_explore_asks WHERE owner=? AND day=?`, p.owner, day)))[0] ?? null;
    if (held && held.asked_at) return { ok: true, key, owner: p.owner, day, minted: false };
    this.#transact(() => {
      if (held) this.sql.exec(`UPDATE ai_explore_asks SET what=?, asked_at=? WHERE owner=? AND day=?`, text, AiUse.#iso(ms), p.owner, day);
      else this.sql.exec(`INSERT INTO ai_explore_asks (owner, day, what, asked_at, project_id) VALUES (?, ?, ?, ?, ?)`,
        p.owner, day, text, AiUse.#iso(ms), p.kind === "project" ? p.id : null);
      return { ok: true };
    });
    return { ok: true, key, owner: p.owner, day, minted: true };
  }

  /** R9 `exploreAsksPending({viewer, at})`: today's asks not yet approved, of the accounts the viewer owns, each
   *  `{key, owner, day, what, asked_at, word, text, estimate}`: `text` `words.json`'s `ai.queue.exploreask` with `{what}`
   *  filled and `{scope}`, `{account}` left for the screen; `estimate` R10's rough cost of one exploring run. For
   *  `notice-producers` R16. Writes nothing; never throws. */
/** @param {{viewer?: unknown, at?: unknown}} [args] @returns {PendingAsks} */
  exploreAsksPending({ viewer = null, at = null } = {}) {
    try {
      if (!memberIdOf(viewer)) return { ok: true, asks: [] };
      const { day } = this.#dayOf(at);
      /** @type {PendingAsk[]} */
      const asks = [];
      /** @type {AskRow[]} */
      const pending = /** @type {AskRow[]} its own table */ (rowsOf({ ai_explore_asks: true }, this.sql, `SELECT * FROM ai_explore_asks WHERE day=? AND asked_at IS NOT NULL AND approved_at IS NULL
                                  ORDER BY asked_at, owner`, day));
      for (const r of pending) {
        const p = parseOwner(r.owner);
        if (!p || !this.#owns(p, viewer)) continue;
        /** @type {string | null | unknown[]} */
        let what = r.what;
        try { const j = JSON.parse(String(r.what)); if (Array.isArray(j)) what = j; } catch { /* a statement */ }
        const shown = Array.isArray(what) ? what.join("; ") : what;
        asks.push({ key: `explore-ask:${r.owner}:${r.day}`, owner: r.owner, day: r.day, what, asked_at: r.asked_at,
                    word: "ai.queue.exploreask", text: fillWords(AI_USE_WORDS["ai.queue.exploreask"], { what: shown }),
                    estimate: this.#estimate(p, "explore", "explore", 1) });
      }
      return { ok: true, asks };
    } catch { return { ok: true, asks: [], unreadable: true }; }
  }

  /** R9 `exploreApprove({owner, day, by})` (`op=exploreapprove`): one of the account's owners approves exploring on it
   *  for that local day (R2's refusals for anyone else). */
/** @param {{owner?: unknown, day?: unknown, by?: unknown, at?: unknown}} [args] @returns {Approved | Barred | UseRefusal} */
  exploreApprove({ owner = null, day = null, by = null, at = null } = {}) {
    const p = parseOwner(owner);
    if (!p) return this.#invalid("owner", localize("ai-use.index.exploring_is_approved_for", "exploring is approved for 'group', 'project:<id>' or 'member:<id>'."));
    const bar = this.#ownerBar(p, by, "approve exploring on");
    if (bar) return bar;
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day.trim()))
      return this.#askFault("day", "an approval names its local day, YYYY-MM-DD.");
    const d = day.trim();
    const now = AiUse.#iso(this.#ms(at));
    const who = memberIdOf(by) === "admin" ? "admin" : `member:${memberIdOf(by)}`;
    this.#transact(() => {
      if (rowsOf({ ai_explore_asks: true }, this.sql, `SELECT day FROM ai_explore_asks WHERE owner=? AND day=?`, p.owner, d).length)
        this.sql.exec(`UPDATE ai_explore_asks SET approved_by=COALESCE(approved_by, ?), approved_at=COALESCE(approved_at, ?)
                       WHERE owner=? AND day=?`, who, now, p.owner, d);
      else this.sql.exec(`INSERT INTO ai_explore_asks (owner, day, approved_by, approved_at, project_id) VALUES (?, ?, ?, ?, ?)`,
        p.owner, d, who, now, p.kind === "project" ? p.id : null);
      return { ok: true };
    });
    /** @type {{approved_by: string | null, approved_at: string | null} | null} the row this act just wrote */
    const r = (/** @type {{approved_by: string | null, approved_at: string | null}[]} its own table */ (rowsOf({ ai_explore_asks: true }, this.sql, `SELECT approved_by, approved_at FROM ai_explore_asks WHERE owner=? AND day=?`, p.owner, d)))[0] ?? null;
    return { ok: true, owner: p.owner, day: d, approved_by: r ? r.approved_by : null, approved_at: r ? r.approved_at : null };
  }

  /* ===== COST BEFORE AND AFTER (R10, R11; D12) ===== */

  /** R10: the range for `count` acts of `use` and `mode` on `p`'s account, from its latest measured acts: `"not known
   *  yet"` under `ESTIMATE_SAMPLE.min`; money when every act in the sample stated a cost, else tokens with calls. */
/** @param {Owner} p @param {string} use @param {string} mode @param {number} count @returns {Range | string} */
  #estimate(p, use, mode, count) {
    const acts = /** @type {ActMeasure[]} its own table */ (rowsOf({ ai_use_acts: true }, this.sql, `SELECT calls, tokens, cost_micro_usd, cost_unstated FROM ai_use_acts WHERE owner=? AND use=? AND mode=?
                             ORDER BY last_at DESC, act DESC LIMIT ?`, p.owner, use, mode, ESTIMATE_SAMPLE.of));
    if (acts.length < ESTIMATE_SAMPLE.min) return localize("question-explorer.known", "not known yet");
    /** @param {(a: ActMeasure) => number} f */
    const range = (f) => { const v = acts.map(f); return { low: Math.min(...v) * count, high: Math.max(...v) * count }; };
    if (acts.every((a) => Number(a.cost_unstated) === 0)) {
      const r = range((a) => Number(a.cost_micro_usd));
      return { low: r.low / 1e6, high: r.high / 1e6, unit: "usd", measured: acts.length };
    }
    return { ...range((a) => Number(a.tokens)), unit: "tokens", calls: { ...range((a) => Number(a.calls)), unit: "calls" },
             measured: acts.length };
  }

  /** R10 `estimate({owner, use, mode, count?, viewer, at?})`: before an AI act or exploring run (or a batch of `count`),
   *  a range `{low, high, unit}` from that account's measured acts of that use and mode, or `"not known yet"`; answered
   *  only to the account's owners (R2's refusals otherwise). Writes nothing. */
/** @param {{owner?: unknown, use?: unknown, mode?: unknown, count?: unknown, viewer?: unknown}} [args] @returns {EstimateAnswer | Barred | UseRefusal} */
  estimate({ owner = null, use = null, mode = null, count = 1, viewer = null } = {}) {
    const p = parseOwner(owner);
    if (!p) return this.#invalid("owner", localize("ai-use.index.an_estimate_is_for", "an estimate is for 'group', 'project:<id>' or 'member:<id>'."));
    const bar = this.#ownerBar(p, viewer, "read");
    if (bar) return bar;
    if (!(typeof use === "string" && USE_KINDS.includes(use))) return this.#invalid("use", localize("ai-use.index.an_estimate_names_a_kind", "an estimate names a kind of use ({USE_KINDS}).", { USE_KINDS: String(USE_KINDS.join(", ")) }));
    const m = typeof mode === "string" && mode.trim() ? mode.trim() : use;
    const n = count === undefined || count === null ? 1 : count;
    if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 1) return this.#invalid("count", localize("ai-use.index.an_estimates_count_is_a", "an estimate's count is a whole number of one or more."));
    return { ok: true, owner: p.owner, use, mode: m, count: n, estimate: this.#estimate(p, use, m, n) };
  }

  /** R11 `actualOf({run | act, viewer})`: the actual cost of one run or act after, in R10's units, only to the paying
   *  account's owners, with its `by_model` (R15). An act not measured, or not on an account the viewer owns, answers
   *  `found: false`. Writes nothing. */
/** @param {{run?: unknown, act?: unknown, viewer?: unknown}} [args] @returns {Actual} */
  actualOf({ run = null, act = null, viewer = null } = {}) {
    const id = typeof run === "string" && run ? run : typeof act === "string" && act ? act : null;
    if (!id || !memberIdOf(viewer)) return { ok: true, found: false };
    /** @type {ActRow[]} */
    const acts = /** @type {ActRow[]} its own table */ (rowsOf({ ai_use_acts: true }, this.sql, `SELECT * FROM ai_use_acts WHERE act=? ORDER BY owner`, id));
    const rows = acts.filter((r) => { const p = parseOwner(r.owner); return p && this.#owns(p, viewer); });
    const r = rows[0];
    if (!r) return { ok: true, found: false };
    /* R15: the models and efforts its conversations ran at, first seen first, '' read back as null */
    /** @type {ActModelRow[]} */
    const models = /** @type {ActModelRow[]} its own table */ (rowsOf({ ai_use_act_models: true }, this.sql, `SELECT model, effort, calls FROM ai_use_act_models WHERE owner = ? AND act = ? ORDER BY seq`,
      r.owner, id));
    const by_model = models.map((m) => ({ model: m.model === "" ? null : m.model, effort: m.effort === "" ? null : m.effort, calls: Number(m.calls) }));
    return { ok: true, found: true, act: id, owner: r.owner, use: r.use, mode: r.mode, calls: Number(r.calls), tokens: Number(r.tokens),
             tokens_unstated: Number(r.tokens_unstated) > 0,
             cost: Number(r.cost_unstated) === 0 ? { usd: Number(r.cost_micro_usd) / 1e6 } : null,
             unit: Number(r.cost_unstated) === 0 ? "usd" : "tokens", first_at: r.first_at, last_at: r.last_at, by_model };
  }

  /* ===== THE PANEL'S READ (R12; DEC-188) ===== */

  /** R12 `aiLimits({owner, viewer})` (`op=ailimits`): each limit held on one account, with its use in the current period
   *  (R5's sums, naming no member: a per-member limit answers the most any one member used) and the account's history
   *  of limits (set, changed, removed; who and when), to that account's owners only, as `ai-accounts` R15 states them;
   *  anyone else is refused as R15 refuses them. Writes nothing. */
/** @param {{owner?: unknown, viewer?: unknown, at?: unknown}} [args] @returns {LimitsAnswer | Barred | UseRefusal} */
  aiLimits({ owner = null, viewer = null, at = null } = {}) {
    const p = parseOwner(owner);
    if (!p) return this.#invalid("owner", localize("ai-use.index.limits_are_read_for", "limits are read for 'group', 'project:<id>' or 'member:<id>'."));
    const bar = this.#accountsBar(p, viewer, "reading an account's limits");
    if (bar) return bar;
    try {
      const { day, zone } = this.#dayOf(at);
      const excluded = this.#exclusive(p.owner);
      /** @param {string} unit @param {number | null} v */
      const money = (unit, v) => (v === null ? null : unit === "usd" ? Number(v) / 100 : Number(v));
      const limits = this.#limits(p.owner).map((l) => {
        const used = l.scope === "overall" ? this.#used(p.owner, l.unit, l.period, day, { excluded })
          : l.scope === "per_member" ? this.#mostByAMember(p.owner, l.unit, l.period, day)
          : this.#used(p.owner, l.unit, l.period, day, { use: l.scope });
        return { scope: l.scope, use: USE_KINDS.includes(l.scope) ? l.scope : null, unit: l.unit, period: l.period,
                 amount: money(l.unit, l.amount), inclusive: l.inclusive === null ? null : !!l.inclusive,
                 on_top: l.inclusive === null ? null : !l.inclusive, period_start: AiUse.#start(l.period, day),
                 used: money(l.unit, used), reached: used >= Number(l.amount), set_by: l.set_by, set_at: l.set_at };
      });
      /** @type {HistoryRow[]} */
      const changes = /** @type {HistoryRow[]} its own table */ (rowsOf({ ai_limit_history: true }, this.sql, `SELECT * FROM ai_limit_history WHERE owner=? ORDER BY seq`, p.owner));
      const history = changes.map((h) => ({ change: h.change, scope: h.scope, unit: h.unit, period: h.period, amount: money(h.unit, h.amount),
                       inclusive: h.inclusive === null ? null : !!h.inclusive, by: h.by, at: h.at }));
      return { ok: true, owner: p.owner, zone, limits, history };
    } catch {
      return { ok: true, owner: p.owner, limits: null, history: null, unreadable: true };
    }
  }

  /* ===== USE OVER TIME (R14; DEC-215 (1)) ===== */

  /** R14: the `n` local days ending with `day` (`YYYY-MM-DD`), oldest first: calendar days, so a zone's clock change
   *  neither skips nor repeats one. */
/** @param {string} day @param {number} n @returns {string[]} */
  static #daysEnding(day, n) {
    const end = Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
    return Array.from({ length: n }, (_, i) => new Date(end - (n - 1 - i) * 864e5).toISOString().slice(0, 10));
  }

  /** R14 `accountUseOverTime({owner, viewer, at})` (`op=aiuseovertime`): one account's use over time, to its owners
   *  only (R12's owners and refusals). `days`: the thirty local days ending with the day of `at`, oldest first, each
   *  `{day, calls, dollars}` from the counter (`dollars` the summed estimated cost), zeros on a day with none.
   *  `periods`: each limit held on the account, `{scope, unit, period, period_start, used, limit}`, `used` counted as R3
   *  counts it in the limit's current period up to the day of `at` (an overall limit over the uses that are not
   *  exclusive; a per-member limit the most any one member used, as R12 answers it), `limit` in its unit (`usd` in
   *  dollars); with none held, one month entry `{scope: "overall", unit: "usd", …, limit: null}`. Every figure is summed
   *  over everyone the account serves and names no member (K1450). When the use cannot be read it answers
   *  `unreadable: true`, never zeros. Writes nothing; never throws. */
/** @param {{owner?: unknown, viewer?: unknown, at?: unknown}} [args] @returns {UseOverTime | Barred | UseRefusal} */
  accountUseOverTime({ owner = null, viewer = null, at = null } = {}) {
    const p = parseOwner(owner);
    if (!p) return this.#invalid("owner", localize("ai-use.index.use_over_time_is_read_for", "use over time is read for 'group', 'project:<id>' or 'member:<id>'."));
    const bar = this.#accountsBar(p, viewer, "reading an account's use");
    if (bar) return bar;
    try {
      const { day, zone } = this.#dayOf(at);
      const span = AiUse.#daysEnding(day, 30);
      /** @type {{day: string, calls: number, micro: number}[]} */
      const perDay = /** @type {{day: string, calls: number, micro: number}[]} its own table */ (rowsOf({ ai_usage: true }, this.sql, `SELECT day, SUM(calls) calls, SUM(cost_micro_usd) micro FROM ai_usage
                                        WHERE owner = ? AND day >= ? AND day <= ? GROUP BY day`, p.owner, span[0], day));
      /** @param {{day: string, calls: number, micro: number}} r @returns {[string, {day: string, calls: number, micro: number}]} */
      const entry = (r) => [r.day, r];
      const byDay = new Map(perDay.map(entry));
      const days = span.map((d) => {
        const r = byDay.get(d);
        return { day: d, calls: r ? Number(r.calls) : 0, dollars: r ? Number(r.micro) / 1e6 : 0 };
      });
      const excluded = this.#exclusive(p.owner);
      /** @param {string} unit @param {number} v */
      const money = (unit, v) => (unit === "usd" ? Number(v) / 100 : Number(v));
      const held = this.#limits(p.owner);
      const periods = held.length ? held.map((l) => {
        const used = l.scope === "overall" ? this.#used(p.owner, l.unit, l.period, day, { excluded, through: day })
          : l.scope === "per_member" ? this.#mostByAMember(p.owner, l.unit, l.period, day, day)
          : this.#used(p.owner, l.unit, l.period, day, { use: l.scope, through: day });
        return { scope: l.scope, unit: l.unit, period: l.period, period_start: AiUse.#start(l.period, day),
                 used: money(l.unit, used), limit: money(l.unit, l.amount) };
      }) : [{ scope: "overall", unit: "usd", period: "month", period_start: AiUse.#start("month", day),
              used: Number(((/** @type {{m: number}[]} its own table */ (rowsOf({ ai_usage: true }, this.sql, `SELECT COALESCE(SUM(cost_micro_usd), 0) m FROM ai_usage WHERE owner = ? AND
                                      ${AiUse.#inPeriod("month")} AND day <= ?`, p.owner, day, day)))[0] ?? { m: 0 }).m) / 1e6, limit: null }];
      return { ok: true, owner: p.owner, zone, days, periods };
    } catch {
      return { ok: true, owner: p.owner, days: null, periods: null, unreadable: true };
    }
  }
}

/* K61: the one AiUse of a Durable Object's storage, made, migrated and declared on first use. `deps` (a test's own
   modules, or the group's `zone`) are read on the first call only. */
/** @type {WeakMap<object, AiUse>} */
const OF = new WeakMap();
/** @param {AiUseContext} ctx @param {AiUseDeps} [deps] @returns {AiUse} */
export function aiUseOf(ctx, deps = {}) {
  const storage = ctx && ctx.storage ? ctx.storage : ctx;
  let u = OF.get(storage);
  if (!u) {
    u = new AiUse(ctx, deps);
    OF.set(storage, u);
    u.migrate();
  }
  return u;
}

/**
 * The ops this module answers, each a call of its act.
 * @typedef {Object} AiUseOpsMap
 * @property {() => LimitSet | Barred | UseRefusal} ailimitset
 * @property {() => LimitsAnswer | Barred | UseRefusal} ailimits
 * @property {() => AccountUsage | MemberUsage | Barred | UseRefusal} aiusage
 * @property {() => Approved | Barred | UseRefusal} exploreapprove
 * @property {() => UseOverTime | Barred | UseRefusal} aiuseovertime
 */
/** The ops this module answers (`op-declarations` R41): `ailimitset`, `ailimits`, `aiusage` (with `owner` an account's
 *  month, R4; without, the viewer's own), `exploreapprove` and `aiuseovertime` (R14). Every identity (`by`, `viewer`) is the control plane's
 *  stamp, read from the QUERY after the body is spread, so a caller's own copy never wins (D-136). */
/**
 * @param {AiUse} use
 * @param {URL} url the store request's address, carrying the control plane's stamps in its query
 * @param {unknown} body the parsed body
 * @param {AiUseEnv | null} [env]
 * @returns {AiUseOpsMap}
 */
export function aiUseOps(use, url, body, env = null) {
  /* R17 (K5132): the store's environment is the instance clock's source (`BIO_NOW_MS`), as credentialsOps hands it */
  if (env && typeof env === "object") use.env = env;
  /** @param {string} k */
  const q = (k) => url.searchParams.get(k);
  /** @type {{owner?: unknown, scope?: unknown, unit?: unknown, period?: unknown, amount?: unknown, inclusive?: unknown,
   *    day?: unknown, at?: unknown, by?: unknown}} the body's fields, each checked by the act it reaches */
  const b = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  return {
    ailimitset: () => use.aiLimitSet({ ...b, by: q("by") }),
    ailimits: () => use.aiLimits({ owner: q("owner") ?? b.owner ?? null, viewer: q("viewer") }),
    aiusage: () => (q("owner") != null
      ? use.aiUsage({ owner: q("owner"), viewer: q("viewer"), month: q("month") })
      : use.aiUsageMine({ viewer: q("viewer"), day: q("day"), month: q("month") })),
    exploreapprove: () => use.exploreApprove({ ...b, by: q("by") }),
    aiuseovertime: () => use.accountUseOverTime({ owner: q("owner") ?? b.owner ?? null, viewer: q("viewer") }),
  };
}

/* R16 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  ailimitset: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "substrate", description: localize("ai-use.declared.ailimitset", "the account's configuration: a limit on one account's assistant use, set by its owner; moves no document, claim or grade"),
    fields: { accepts: ["owner","scope","unit","period","amount","inclusive"], requires: ["owner","scope","unit","period","amount"] } },
  exploreapprove: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "substrate", description: localize("ai-use.declared.exploreapprove", "the account's configuration: an owner's approval of one day's exploring on that account; moves no document, claim or grade"),
    fields: { accepts: ["owner","day"], requires: ["owner","day"] } },
});
