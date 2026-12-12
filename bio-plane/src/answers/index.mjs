/* answers — the plane's half of the assistant (requirements: `build/requirements/answers.md`; T33-53; K1450, K1474,
 * K1479, K1481, K1502, K1505 (14)). What an ask may read (R1, R2: `./scope.mjs`), what an answer must look like and the
 * checks every answer passes before a member sees it (R3–R6, R22: `./check.mjs`), the rule services every rule comes
 * from (R7–R12: `./rules.mjs`), the unattributed tallies (R13, R14), and a member's standing questions (R15–R21, R26–R28,
 * R34: `./standing.mjs`). The model only understands the member's words, writes queries, quotes and translates; it never
 * answers from its own knowledge.
 *
 * REACHED as `answersOf(host, deps)`: one instance per host, created on the first call with `deps`, its tables made
 * and declared (R23). `deps` (each an object, or a function answering one, reached lazily; an absent one answers
 * `not_held` or is skipped where a read needs it):
 *   record, membership   record-core and membership on the same host unless a test passes its own.
 *   standards, content, events, entities, lines, people, duties, calculations   the owners the rule services read.
 *   retrieval            the saved query's runner (its R70), the relations it compiles with (its R72) and the
 *                        governing zone (its R69), so a question is checked and run on one day boundary (N584).
 *   query                query-language's `savedForm` (its R30).
 *   relations, zone      each a function: the relations and the zone, used only where `retrieval` gives none.
 *   accounts             `ai-accounts` (T48-36; N996 §5): whether the group keeps its material away from AI (its R7,
 *                        `aiKeptAway`, the one site of `AI_KEPT_AWAY`, K231), the account that serves an act (its R7,
 *                        R11, `accountFor`), for R19, R26 and R30, and the projects kept away from a use (its R22,
 *                        `projectsKeptAway`), for R30's widening of R2; `aiAccountsOf` on the same host unless a test or
 *                        the composition root passes its own.
 *   credentials          the standing question's grant (its R32, `aiGrantMintStanding`), for R19; nothing else.
 *   useCheck             `({owner, member, use, at})` → null or `AI_LIMIT_REACHED`: the paying account's limits, in
 *                        place of the ceiling (R30), read for every account, a sign-in's included; `ai-use.useCheck`
 *                        (its R3) on the same host unless a test or the composition root passes its own.
 *   combine              `jurisdictions.combine` (default), over the active profiles (`record-core` R26).
 *   now                  the module's clock, an ISO instant (default: the wall clock).
 *
 * No place is named here (R25): zones and rules are profile data. */

import { sha256HexSync } from "../record-grammar/index.mjs";
import { localDay, dayRange } from "../civil-time/index.mjs";
import { recordOf } from "../record-core/index.mjs";
import { membershipOf, listenerRefusal, notAnAdmin } from "../membership/index.mjs";
import { AI_GRANT_TTL_SECONDS } from "../credentials/index.mjs";
import { aiAccountsOf, AI_ACCOUNT_CHECKS } from "../ai-accounts/index.mjs";
import { savedForm } from "../query.mjs";
import { combine as combineProfiles } from "../../../jurisdictions/index.mjs";
import { aiUseOf } from "../ai-use/index.mjs";
import { localize } from "../setup-words/index.mjs";
import { ANSWERS_TABLES, migrateAnswers } from "./schema.mjs";
import { refusal } from "./checks.mjs";
import { askAdmits, scrubRead } from "./scope.mjs";
import { ReadLog } from "./readlog.mjs";
import { checkAnswer } from "./check.mjs";
import { BUILT_IN_SERVICES, notHeld } from "./rules.mjs";
import * as S from "./standing.mjs";
import { thrownText } from "./sentences.mjs";

/** @import { RecordCore, SqlHandle } from "../record-core/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { View } from "../../../jurisdictions/types.mjs" */
/** @import { AnswersRefusal } from "./checks.mjs" */
/** @import { Checked } from "./check.mjs" */
/** @import { Malformed } from "./sentences.mjs" */
/** @import { RuleService, RuleArgs, RuleContext, RuleDeps, NotHeldWhy, StandardsPort, ContentPort, EventsPort, EntitiesPort, LinesPort, PeoplePort, DutiesPort, CalculationsPort } from "./rules.mjs" */
/** @import { HeldRule } from "./readlog.mjs" */
/** @import { RetrievalPort, QueryPort, AccountsPort, Plain, ShownAnswer } from "./standing.mjs" */
/** @import { ListenerRefused, NotAnAdmin } from "../member-roster/index.mjs" */
/** @import { AiUseContext, AiUseStorage } from "../ai-use/index.mjs" */
/** @import { AiAccounts } from "../ai-accounts/index.mjs" */
/** @import { NotFound } from "./scope.mjs" */

/** What an owner answers, read member by member and checked where it is used. @typedef {{readonly [member: string]: unknown}} OwnerAnswer */
/** R30: an owner's refusal of the account or of its limit, handed on unchanged, each member read loosely.
 *  @typedef {{readonly ok: false, readonly [member: string]: unknown}} AccountRefused */
/** R19, R30: a serving account as `ai-accounts.accountFor` answers it, each member read loosely; `ownerOf` reads its
 *  `level` and `project`. @typedef {{readonly ok?: unknown, readonly kind?: unknown, readonly level?: unknown,
 *    readonly project?: unknown, readonly member?: unknown, readonly key?: unknown}} AccountLevel */
/** The credentials service a standing question reads (R19): the grant minted for it (its R32).
 *  @typedef {{aiGrantMintStanding: (args: {member: string, question: string}) => Promise<OwnerAnswer | null> | OwnerAnswer | null}} CredentialsPort */
/** R20: one run that found something new, told once. @typedef {{question: {id: string, question: string | null}, run: number,
 *  at: string, finds: unknown, answer: unknown, withheld: unknown, held_back: unknown, label: string, origin?: string}} StandingEntry */
/** A module `deps` names: the object, or a function answering it on first use. @template S @typedef {S | (() => S) | null | undefined} Dep */
/** The storage a Durable Object hands its modules (`ctx.storage`), as ai-use states it. @typedef {AiUseStorage} AnswersStorage */
/** What `answersOf` is handed: a Durable Object's context, its storage under `storage` (the host record-core,
 *  membership, ai-accounts and ai-use are made on, as ai-use states it; ARCH's decision "A user states the host its
 *  providers accept"). @typedef {AiUseContext} AnswersContext */
/** The active profiles combined, as `jurisdictions.combine` answers it. @typedef {{ok: boolean, view?: View}} Combined */
/**
 * The modules and values `answersOf` takes beside its host (each module an object, or a function answering one,
 * reached lazily); a test passes its own.
 * @typedef {Object} AnswersDeps
 * @property {AnswersStorage} [storage]
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {Dep<StandardsPort>} [standards]
 * @property {Dep<ContentPort>} [content]
 * @property {Dep<EventsPort>} [events]
 * @property {Dep<EntitiesPort>} [entities]
 * @property {Dep<LinesPort>} [lines]
 * @property {Dep<PeoplePort>} [people]
 * @property {Dep<DutiesPort>} [duties]
 * @property {Dep<CalculationsPort>} [calculations]
 * @property {Dep<RetrievalPort>} [retrieval]
 * @property {QueryPort | null} [query] query-language's `savedForm`, the module's own import when absent
 * @property {Dep<AccountsPort | AiAccounts>} [accounts]
 * @property {Dep<CredentialsPort>} [credentials]
 * @property {UseCheck | null | undefined} [useCheck]
 * @property {((list: unknown) => Combined | null) | null} [combine]
 * @property {string | (() => unknown) | null} [now] the module's clock, an ISO instant, or a function answering one
 * @property {(() => unknown) | null} [zone]
 * @property {unknown} [relations] the relations a saved query compiles with, or a function answering them
 */
/** What the `Answers` constructor takes: the deps with the host's storage, record-core and membership in hand.
 *  @typedef {AnswersDeps & {storage: AnswersStorage, record: RecordCore, membership: Membership}} AnswersMade */
/**
 * R13: one count, per local day, mode, kind and code.
 * @typedef {{day: string, zone: string | null, mode: string, kind: string, code: string, n: number}} TallyRow
 * @storedrows answers_tallies
 */
/**
 * R15–R18, R28, R34: a standing question as this module reads `standing_questions`.
 * @typedef {{stq_id: string, author: string, question: string, form_json: string, cadence: string, ends: string,
 *   created_at: string, ended_at: string | null, ended_by: string | null, next_due: string | null, last_run_at: string | null,
 *   last_ids_json: string | null, last_occ_json: string | null, last_digest: string | null, find_json: string | null,
 *   ends_changes_json: string | null}} StandingRow
 * @storedrows standing_questions
 */
/**
 * R20: a run that found something new, as this module reads `standing_runs` with its question's words and find.
 * @typedef {{seq: number, stq_id: string, author: string, at: string, new_found: number, finds_json: string | null,
 *   answer_json: string | null, withheld_json: string | null, held_back_json: string | null, question: string,
 *   find_json: string | null}} RunRow
 * @storedrows standing_runs
 */
/** `ai-use.useCheck` (its R3): null, or the refusal of the paying account's limits.
 *  @typedef {(args: {owner: string, member: unknown, use: string, at: string}) => OwnerAnswer | null | Promise<OwnerAnswer | null>} UseCheck */
/** What a standing question's AI half is asked (R19). @typedef {{id: string, question: string, query: unknown, finds: unknown,
 *  author: string, grant: string | null, mode: "ask"}} StandingAsk */
/** R19: the module that answers a standing question's new finds. @typedef {(asked: StandingAsk) => unknown} Answerer */
/** R27: a listener told when a standing question is set or ended. @typedef {(told: {question: string, due: string | null}) => unknown} StandingListener */
/** A refusal of a read made under a grant (R1). @typedef {{ok: false, reason: "GRANT_OP_REFUSED", code: "GRANT_OP_REFUSED", op: unknown, detail: string}} GrantOpRefused */
/** R7: a rule service's answer as `ruleAnswer` gives it. @typedef {{ok: true, service: unknown, not_held: unknown}
 *  | {ok: true, service: unknown, value: unknown, basis: unknown, grade: unknown, status: unknown, label: unknown, as_of: string,
 *     quote_only?: unknown, limits?: unknown}} RuleAnswered */
/** A refusal answered without a catalogue row. @typedef {{ok: false, reason: string, detail: string}} PlainRefusal */
/**
 * Rows of this module's own tables (R13), read by SQL: `tables` names each table the statement reads (its keys), and
 * the store runs the statement with its bindings.
 * @carriestable keys
 * @param {{[table: string]: true}} tables
 * @param {SqlHandle} store
 * @param {string} query
 * @param {...unknown} bindings
 * @returns {unknown[]}
 */
function rowsOf(tables, store, query, ...bindings) { return [...store.exec(query, ...bindings)]; }
/** R30: an owner's refusal handed on unchanged, the same object, its `ok` read false by the caller just before.
 *  @param {OwnerAnswer} r @returns {AccountRefused} */
const refusedAs = (r) => /** @type {AccountRefused} its ok is false, checked by the caller */ (r);

export { ANSWERS_CHECKS, refusal } from "./checks.mjs";
export { ASK_SCOPE, askAdmits, draftAdmits, scrubRead } from "./scope.mjs";
export { ReadLog, textOf } from "./readlog.mjs";
export { checkAnswer, shapeRefusal, figuresIn, ANSWER_FIELDS, SENTENCE_KINDS, RULE_LABELS, ANSWER_LABEL, LEVELS,
         ABSENCE_TERMS } from "./check.mjs";
export { checkSentences, verdictIn, VERDICT_WORDS, CAUSE_MARKERS, BASIS_KINDS, LOOKED_STATES } from "./sentences.mjs";
export { BUILT_IN_SERVICES, RULE_SERVICE_NAMES } from "./rules.mjs";
export { CADENCES, STANDING_TICK_MAX, STANDING_ANSWERS_MAX, STANDING_LABEL, STANDING_AI_SETTING, STANDING_USE, STANDING_FIND_MAX,
         STANDING_FIND_KEYS_MAX, STANDING_FIND_CAPTURES_MAX, STANDING_FIND_LABEL, FIND_ORIGIN, nextDueDay, memberOf, ownerOf }
  from "./standing.mjs";
export { ANSWERS_SCHEMA, ANSWERS_TABLES } from "./schema.mjs";

/** J1 (2), K1505 (14): the copy's switch for the rule services (off until M-Q9's bar is met). */
export const RULE_SERVICES_SETTING = "answers_rule_services";
/** R13: the modes a tally is kept per. */
/** @type {readonly string[]} */
export const ASK_MODES = Object.freeze(["ask", "standing"]);
/** R30 (K2508): the kinds `askAccount` judges an account for: an ask, and a draft (store-door R10, plane R33). */
/** @type {readonly string[]} */
export const ASK_ACCOUNT_KINDS = Object.freeze(["ask", "draft"]);
/** R30: the uses a grant reads under (ai-accounts' `USE_KINDS`, its R14, that mint an ask's or a standing question's
 *  grant). */
/** @type {readonly string[]} */
export const GRANT_USES = Object.freeze(["ask", "draft", "standing"]);
/** R35 (K3089): the uses `ruleAnswer` and `op=rule` open a grant's read log with. */
/** @type {readonly string[]} */
export const RULE_USES = Object.freeze(["ask", "draft"]);
/** The most read logs held at once (each lives at most a grant's life). */
const LOGS_MAX = 512;

/** @param {unknown} v @returns {v is {[key: string]: unknown}} */
const plain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** A function handed in, called with no arguments. @param {unknown} v @returns {v is () => unknown} */
const isThunk = (v) => typeof v === "function";
/** An empty map of the kinds stated. @template K, V @returns {Map<K, V>} */
const emptyMap = () => new Map(/** @type {[K, V][]} */ ([]));
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {v is string} */
const filled = (v) => typeof v === "string" && v.trim() !== "";

export class Answers {
  /** @param {AnswersMade} made */
  constructor({ storage, record, membership, ...deps }) {
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    /** @type {AnswersDeps} */
    this.deps = deps;
    /** @type {Map<string, unknown>} */
    const resolved = emptyMap();
    /** @type {Map<string | null, ReadLog>} */
    const logs = emptyMap();
    /** @type {Map<string, RuleService>} */
    const services = emptyMap();
    /** @type {Map<string, unknown>} */
    this.resolved = resolved;
    /** @type {Map<string | null, ReadLog>} */
    this.logs = logs;
    /** @type {Map<string, RuleService>} */
    this.services = services;
    /** @type {{module: string, fn: Answerer} | null} */
    this.answerer = null;
    /** @type {{module: string, fn: StandingListener}[]} */
    this.setListeners = [];
    /** The modules a rule service reaches by name, as `dep` answers them. @type {RuleDeps} */
    this.depOf = /** @type {RuleDeps} what `deps` holds under each name, as AnswersDeps states it */ ((n) => this.dep(n));
    migrateAnswers(this.sql);
  }

  /** @param {string} q @param {...unknown} a @returns {unknown[]} */
  rows(q, ...a) { return rowsOf({ answers_tallies: true, standing_questions: true, standing_runs: true }, this.sql, q, ...a); }
  /** @param {string} q @param {...unknown} a @returns {unknown} */
  one(q, ...a) { const r = this.rows(q, ...a); return r.length ? r[0] : null; }

  /** A dependency named in `deps`: an object, or a function answering one, read once.
   *  @param {string} name @returns {unknown} */
  dep(name) {
    if (name === "query") return this.deps.query ?? { savedForm };
    if (name === "useCheck") return this.deps.useCheck ?? null;
    if (this.resolved.has(name)) return this.resolved.get(name);
    const d = /** @type {{[name: string]: unknown}} the deps by name */ (this.deps)[name];
    /** @type {unknown} */
    let v = null;
    try { v = isThunk(d) ? d() : d ?? null; } catch { v = null; }
    if (v) this.resolved.set(name, v);
    return v;
  }

  /* The modules `deps` names, each as AnswersDeps states it (what `dep` answers under that name). */
  /** @returns {RetrievalPort | null} */
  retrievalDep() { return /** @type {RetrievalPort | null} as AnswersDeps states it */ (this.dep("retrieval")); }
  /** @returns {QueryPort | null} */
  queryDep() { return /** @type {QueryPort | null} as AnswersDeps states it */ (this.dep("query")); }
  /** @returns {AccountsPort | AiAccounts | null} */
  accountsDep() { return /** @type {AccountsPort | AiAccounts | null} as AnswersDeps states it */ (this.dep("accounts")); }
  /** @returns {CredentialsPort | null} */
  credentialsDep() { return /** @type {CredentialsPort | null} as AnswersDeps states it */ (this.dep("credentials")); }
  /** @returns {DutiesPort | null} */
  dutiesDep() { return /** @type {DutiesPort | null} as AnswersDeps states it */ (this.dep("duties")); }
  /** @returns {UseCheck | null} */
  useCheckDep() { return /** @type {UseCheck | null} as AnswersDeps states it */ (this.dep("useCheck")); }

  /** @returns {string} */
  now() {
    const n = this.deps.now;
    const v = typeof n === "function" ? n() : n;
    return typeof v === "string" ? v : new Date().toISOString();
  }

  /** The active profiles' combined view (`record-core` R26), or null. @returns {View | null} */
  view() {
    const list = this.record.getSetting("jurisdiction_profiles");
    const comb = this.deps.combine || combineProfiles;
    const r = comb(isList(list) ? list : []);
    return r && r.ok ? r.view ?? null : null;
  }
  /** The governing time zone, as retrieval answers it (its R69: local-facts' governing value first, then the active
   *  profiles'), so a question is set, checked, counted and run on the day boundary its saved query compiles on (N584).
   *  Without retrieval's, `deps.zone`, else the active profiles' `time_zone` (`jurisdictions` R41); or null. */
  /** @returns {string | null} */
  zone() {
    const own = (/** @type {unknown} */ z) => (filled(z) ? z : null);
    const r = this.retrievalDep();
    if (r && typeof r.zone === "function") { try { return own(r.zone()); } catch { return null; } }
    if (typeof this.deps.zone === "function") { try { return own(this.deps.zone()); } catch { return null; } }
    const v = this.view();
    return v && v.time_zone ? own(v.time_zone.value) : null;
  }
  /** R15 (N584): the relations retrieval compiles a run with (its R72), so the saved-form check refuses no field a run
   *  reads; without retrieval's, `deps.relations`; or null. */
  /** @returns {unknown} */
  relations() {
    const r = this.retrievalDep();
    const fn = r && typeof r.relations === "function" ? () => r.relations?.() : this.deps.relations;
    try { return isThunk(fn) ? fn() ?? null : fn ?? null; } catch { return null; }
  }
  /** @param {string} day @param {string} zone @returns {string | null} */
  dayStart(day, zone) { try { const r = dayRange(day, day, zone); return r && "start" in r && r.start ? r.start : null; } catch { return null; } }

  /* ===================================================================== *
   * THE READ LOG (R1, R2; J1 (4))
   * ===================================================================== */

  /** @param {unknown} grant @returns {string | null} */
  #key(grant) { return filled(grant) ? sha256HexSync(grant) : null; }
  /** @param {number} nowMs @returns {void} */
  #sweepLogs(nowMs) {
    for (const [k, l] of this.logs) if (l.expires !== null && l.expires <= nowMs) this.logs.delete(k);
    while (this.logs.size > LOGS_MAX) { const first = this.logs.keys().next(); if (first.done) break; this.logs.delete(first.value); }
  }
  /** @param {ReadLog} log @returns {void} */
  holdLog(log) { log.expires = null; this.logs.set(this.#key(log.grant), log); }
  /** @param {unknown} grant @returns {void} */
  dropLog(grant) { const k = this.#key(grant); if (k) this.logs.delete(k); }

  /** The read log of a grant (an empty one when it has read nothing). @param {unknown} grant @returns {ReadLog} */
  readLog(grant) {
    this.#sweepLogs(Date.parse(this.now()));
    const k = this.#key(grant);
    return (k && this.logs.get(k)) || new ReadLog({ grant: /** @type {string | null} the grant as handed in */ (grant ?? null) });
  }

  /** @param {unknown} grant @param {unknown} viewer @param {unknown} [use] @returns {ReadLog | null} */
  #logFor(grant, viewer, use = "ask") {
    const k = this.#key(grant);
    if (!k || !filled(viewer)) return null;
    const nowMs = Date.parse(this.now());
    this.#sweepLogs(nowMs);
    let l = this.logs.get(k);
    if (!l) {
      l = new ReadLog({ grant: /** @type {string} keyed above */ (grant), viewer, at: this.now(),
                        use: typeof use === "string" && GRANT_USES.includes(use) ? use : "ask" });
      l.expires = nowMs + AI_GRANT_TTL_SECONDS * 1000;
      this.logs.set(k, l);
    }
    return l.viewer === viewer ? l : null;
  }

  /** R2, R30: whether an id names a held bundle the viewer may not see, or one of a project that keeps its material
   *  away from AI for `use` (`ai-accounts.projectsKeptAway`, its R22: the project's own bundle or one it holds). When
   *  the limits cannot be read (the read throws, answers no list, or ai-accounts cannot be reached), every project's
   *  bundle is dropped (fail closed). */
  /** @param {unknown} viewer @param {string} [use] @returns {(id: string) => boolean} */
  hidden(viewer, use = "ask") {
    const accounts = this.accountsDep();
    /** @type {unknown} */
    let away = null;
    try { away = accounts && typeof accounts.projectsKeptAway === "function" ? accounts.projectsKeptAway({ use }) : null; }
    catch { away = null; }
    const kept = isList(away) ? new Set(away) : null;
    return (/** @type {string} */ id) => {
      const info = typeof this.record.bundleInfo === "function" ? this.record.bundleInfo(id) : null;
      if (!info) return false;
      if (!this.membership.inSight(id, viewer)) return true;
      const project = info.type === "project" ? info.id : info.project;
      if (!project) return false;
      return kept === null || kept.has(project);
    };
  }

  /** R1, R2, R30: a read served under a grant: refused outside ASK_SCOPE; otherwise its answer scrubbed of ties, source
   *  links, hidden rows and the rows of projects kept away from AI for the grant's use (`ask` unless named: `draft`,
   *  or `standing` for R19's run, fixed when the grant's log opens), recorded in the grant's read log, and answered as
   *  recorded. Writes no row (R14). */
  /** @template T
   *  @param {{grant?: unknown, op?: unknown, args?: unknown, answer?: T | null, viewer?: unknown, use?: unknown}} [read]
   *  @returns {GrantOpRefused | T | NotFound | null} */
  logRead({ grant = null, op = null, args = null, answer = null, viewer = null, use = "ask" } = {}) {
    if (!askAdmits(op)) return { ok: false, reason: "GRANT_OP_REFUSED", code: "GRANT_OP_REFUSED", op: op ?? null,
                                 detail: "an ask reads only the asking scope's reads" };
    const log = this.#logFor(grant, viewer, use);
    if (!log) return { ok: false, reason: "GRANT_OP_REFUSED", code: "GRANT_OP_REFUSED", op,
                       detail: "a read under a grant names the grant and its member" };
    const clean = scrubRead(answer, this.hidden(viewer, log.use));
    log.add(/** @type {string} admitted above */ (op), args, clean, this.now());
    return clean;
  }

  /* ===================================================================== *
   * THE RULE SERVICES (R7–R12)
   * ===================================================================== */

  /** R12: a later module's rule service, once per name, at start. */
  /** @param {unknown} name @param {unknown} fn @returns {ListenerRefused | AnswersRefusal | {ok: true, service: string}} */
  registerRuleService(name, fn) {
    const bad = listenerRefusal(null, filled(name) ? name : "", fn);
    if (bad && bad.reason === "LISTENER_MALFORMED") return bad;
    /* a well-formed registration: a named module's function (membership's check above) */
    const named = /** @type {string} */ (name), service = /** @type {RuleService} */ (fn);
    if (named in BUILT_IN_SERVICES || this.services.has(named))
      return refusal("RULE_SERVICE_EXISTS", `a rule service named ${named} is already held; the first stays`, { service: named });
    this.services.set(named, service);
    return { ok: true, service: named };
  }

  /** J1 (2): the administrator's switch for the rule services. */
  /** @param {{on?: unknown, by?: unknown}} [act] @returns {NotAnAdmin | {ok: true, on: boolean}} */
  ruleServicesSwitch({ on = null, by = null } = {}) {
    const m = S.memberOf(by);
    if (!m || !this.membership.isAdministrator(m)) return notAnAdmin(by ?? null, "switching the rule services");
    this.record.setSetting(RULE_SERVICES_SETTING, on === true, by);
    return { ok: true, on: on === true };
  }

  /** R7 (K5131): whether the rule services are on, for any signed-in member (the control plane's class gate admits the
   *  caller), so a screen draws their control only while on. A read: writes nothing; the services stay off until the
   *  administrator's switch (K1505 (14)). */
  /** @returns {{ok: true, on: boolean}} */
  ruleServicesState() {
    return { ok: true, on: this.record.getSetting(RULE_SERVICES_SETTING) === true };
  }

  /** R7: one rule service's answer, as of `at` (now when absent), recorded in the read log of the grant it was asked
   *  under. Non-mutating; never throws. (R35; K3089) `use` (`ask` or `draft`; absent or any other: `ask`) opens the
   *  grant's read log with it when this is the grant's first read, so a draft grant first read by `op=rule` is scrubbed
   *  as a draft (R30); a log already open keeps the use it opened with. */
  /** @param {{service?: unknown, args?: RuleArgs | null, viewer?: unknown, at?: unknown, grant?: unknown, use?: unknown}} [asked]
   *  @returns {Promise<AnswersRefusal | RuleAnswered | HeldRule>} */
  async ruleAnswer({ service = null, args = null, viewer = null, at = null, grant = null, use = "ask" } = {}) {
    if (this.record.getSetting(RULE_SERVICES_SETTING) !== true)
      return refusal("RULE_SERVICES_OFF", localize("answers.index.the_rule_services_are_switched", "the rule services are switched off in your team's Civicsmith"));
    const fn = BUILT_IN_SERVICES[String(service)] || (typeof service === "string" ? this.services.get(service) : undefined);
    if (typeof fn !== "function" || !Object.hasOwn(BUILT_IN_SERVICES, String(service)) && !this.services.has(/** @type {string} */ (service)))
      return refusal("RULE_SERVICE_UNKNOWN", `no rule service is named ${service}`, { service: service ?? null });
    const asOf = filled(at) ? at : this.now();
    /** @type {RuleContext} */
    const ctx = { viewer: /** @type {string | null} the stamp as handed in */ (viewer), at: asOf, dep: this.depOf,
                  view: () => this.view() };
    /** @type {unknown} */
    let r;
    try { r = await fn(plain(args) ? args : {}, ctx); }
    catch (e) { r = notHeld("meaning", `the service failed: ${thrownText(e).slice(0, 200)}`); }
    /** @type {{[key: string]: unknown}} */
    const got = plain(r) ? r : notHeld("meaning", "the service gave no answer");
    /** @type {RuleAnswered} */
    const answer = got.not_held ? { ok: true, service, not_held: got.not_held }
      : { ok: true, service, value: got.value ?? null, basis: got.basis ?? null, grade: got.grade ?? null, status: got.status ?? null,
          label: got.label ?? null, as_of: asOf,
          ...(got.quote_only !== undefined ? { quote_only: got.quote_only } : {}), ...(got.limits ? { limits: got.limits } : {}) };
    const log = grant ? this.#logFor(grant, viewer, typeof use === "string" && RULE_USES.includes(use) ? use : "ask") : null;
    if (log) return log.addRule(scrubRead(answer, this.hidden(viewer, log.use)), asOf);
    return answer;
  }

  /* ===================================================================== *
   * AN ASK'S ACCOUNT (R30; D38, B3)
   * ===================================================================== */

  /** R30: the account that serves a member's ask (or, K2508, a draft: `kind` `draft`), `ai-accounts.accountFor` asked
   *  with that kind (`ask` when absent) and the ask's `project` (one the member has joined: ai-accounts R11 refuses any
   *  other, `PROJECT_ACT_NOT_A_PARTICIPANT`, or as absent), then judged by `ai-use.useCheck` for the account chosen, in place of the ceiling. Answers
   *  `{ok: true, account, owner}` (`owner` the paying account, as `ai-use` R1 spells it) or the refusal unchanged
   *  (`AI_KEPT_AWAY`, `PROJECT_AI_KEPT_AWAY`, `AI_USE_SWITCHED_OFF`, `NO_ACCOUNT`, `AI_LIMIT_REACHED`, ...). A limit that
   *  cannot be judged, or an account that cannot be read, refuses with no row (`LIMITS_UNREADABLE`,
   *  `ACCOUNT_UNREADABLE`: the deployment's fault, fail closed). Writes nothing; never throws. */
  /** @param {{member?: unknown, project?: unknown, at?: unknown, kind?: unknown}} [asked]
   *  @returns {Promise<AnswersRefusal | PlainRefusal | AccountRefused | {ok: true, account: OwnerAnswer, owner: string}>} */
  async askAccount({ member = null, project = null, at = null, kind = null } = {}) {
    /* (K2508) `kind`: `ask` when absent, or `draft` for a draft; any other is refused as ai-accounts R3 refuses an act
       not the member's own (`NOT_YOUR_ACCOUNT`, its row, ai-accounts R33), before any account is read */
    const use = kind === null || kind === undefined ? "ask" : kind;
    if (typeof use !== "string" || !ASK_ACCOUNT_KINDS.includes(use)) {
      const r = AI_ACCOUNT_CHECKS.NOT_YOUR_ACCOUNT;
      return { ok: false, reason: "NOT_YOUR_ACCOUNT", code: "NOT_YOUR_ACCOUNT", check: r.check, translation: r.translation,
               detail: `an ask's account is read for an ask or a draft only, not for '${String(use).slice(0, 40)}'. Nothing was used.` };
    }
    const accounts = this.accountsDep();
    const act = { kind: use, member, ...(project !== null && project !== undefined ? { project } : {}) };
    /** @type {OwnerAnswer | null} */
    let account = null;
    try { account = accounts && typeof accounts.accountFor === "function" ? await accounts.accountFor({ member, act }) : null; }
    catch { account = null; }
    if (!account || account.ok !== true)
      return account && account.ok === false ? refusedAs(account)
        : { ok: false, reason: "ACCOUNT_UNREADABLE", detail: "the account that would serve this ask could not be read; nothing was used" };
    const owner = S.ownerOf({ level: account.level, project: account.project }, member);
    const check = this.useCheckDep();
    /** @type {OwnerAnswer | null | undefined} */
    let limit;
    try { limit = typeof check === "function" ? await check({ owner, member: S.memberOf(member) ?? member, use,
                                                                at: filled(at) ? at : this.now() }) : undefined; }
    catch { limit = undefined; }
    if (limit === undefined) return { ok: false, reason: "LIMITS_UNREADABLE",
                                      detail: "the limits of the account that would pay for this ask could not be read; nothing was used" };
    if (limit && limit.ok === false) return refusedAs(limit);
    return { ok: true, account, owner };
  }

  /* ===================================================================== *
   * THE CHECK AND THE TALLIES (R4, R13, R14)
   * ===================================================================== */

  /** R4 over the grant's own read log, counted (R13). */
  /** @param {{answer?: unknown, grant?: unknown, viewer?: unknown, mode?: unknown}} [asked] @returns {Checked | Malformed} */
  check({ answer = null, grant = null, viewer = null, mode = "ask" } = {}) {
    const log = this.readLog(grant);
    const r = checkAnswer(answer, { readLog: log.viewer === viewer ? log : null, viewer });
    this.countAsk({ outcome: r.ok ? "answered" : "refused", codes: r.ok ? r.withheld.map((w) => w.code) : [r.code],
                    mode, at: this.now() });
    return r;
  }

  /** R13: adds to the counts per local day of the group's jurisdiction and per mode. Carries no member, viewer,
   *  question, address or answer text. */
  /** @param {{outcome?: unknown, codes?: unknown, mode?: unknown, at?: unknown}} [counted]
   *  @returns {PlainRefusal | {ok: true, day: string, mode: string}} */
  countAsk({ outcome = null, codes = [], mode = "ask", at = null } = {}) {
    if (outcome !== "answered" && outcome !== "refused" || typeof mode !== "string" || !ASK_MODES.includes(mode)) return { ok: false, reason: "BAD_TALLY",
      detail: `outcome is answered or refused; mode is one of ${ASK_MODES.join(", ")}` };
    const when = filled(at) ? at : this.now();
    const zone = this.zone();
    const d = localDay(when.replace(/\.\d+Z$/, "Z"), zone || "UTC");
    const day = typeof d === "string" ? d : when.slice(0, 10);
    const list = (isList(codes) ? codes : []).filter(filled).map((c) => c.slice(0, 64));
    const add = (/** @type {string} */ kind, /** @type {string} */ code) => this.sql.exec(`INSERT INTO answers_tallies (day, zone, mode, kind, code, n) VALUES (?,?,?,?,?,1)
      ON CONFLICT(day, mode, kind, code) DO UPDATE SET n = n + 1`, day, zone, mode, kind, code);
    this.record.transact(() => {
      if (outcome === "answered") { add("answered", ""); for (const c of list) add("withheld", c); }
      else for (const c of list.length ? list : ["UNNAMED"]) add("refused", c);
      return { ok: true };
    });
    return { ok: true, day, mode };
  }

  /** R13: the counts, to an administrator only. */
  /** @param {{viewer?: unknown, from?: unknown, to?: unknown}} [asked]
   *  @returns {NotAnAdmin | {ok: true, from: unknown, to: unknown, tallies: TallyRow[]}} */
  tallies({ viewer = null, from = null, to = null } = {}) {
    const m = S.memberOf(viewer);
    if (!m || !this.membership.isAdministrator(m)) return notAnAdmin(viewer ?? null, "reading the assistant's tallies");
    const lo = filled(from) ? from : "0000-00-00", hi = filled(to) ? to : "9999-99-99";
    const rows = /** @type {TallyRow[]} its own table */ (rowsOf({ answers_tallies: true }, this.sql, `SELECT day, zone, mode, kind, code, n FROM answers_tallies WHERE day >= ? AND day <= ?
                            ORDER BY day, mode, kind, code`, lo, hi));
    return { ok: true, from: from ?? null, to: to ?? null, tallies: rows };
  }

  /* ===================================================================== *
   * STANDING QUESTIONS (R15–R21)
   * ===================================================================== */

  /** R19 (J1 (5)): the administrator's switch for the AI half of standing questions (off by default). */
  /** @param {{on?: unknown, by?: unknown}} [act] @returns {NotAnAdmin | {ok: true, on: boolean}} */
  standingAiSwitch({ on = null, by = null } = {}) {
    const m = S.memberOf(by);
    if (!m || !this.membership.isAdministrator(m)) return notAnAdmin(by ?? null, "switching the standing questions' AI half");
    this.record.setSetting(S.STANDING_AI_SETTING, on === true, by);
    return { ok: true, on: on === true };
  }

  /** R19 (J1 (5)): the one module that calls the model for a standing question's new finds (K31's pattern). */
  /** @param {unknown} module @param {unknown} fn @returns {ListenerRefused | {ok: true, module: unknown}} */
  registerStandingAnswerer(module, fn) {
    const bad = listenerRefusal(this.answerer, module, fn);
    if (bad) return bad;
    /* a well-formed registration: a named module's function (membership's check above) */
    this.answerer = { module: /** @type {string} */ (module), fn: /** @type {Answerer} */ (fn) };
    return { ok: true, module };
  }

  /** R27 (N605; K1666): one listener per module, told `{question, due}` after a standing question is set or ended by
   *  its author, so `scheduler` re-arms R17's wake. Refused through `membership.listenerRefusal`. */
  /** @param {unknown} module @param {unknown} fn @returns {ListenerRefused | {ok: true, module: unknown}} */
  onStandingSet(module, fn) {
    const bad = listenerRefusal(this.setListeners, module, fn);
    if (bad) return bad;
    /* a well-formed registration: a named module's function (membership's check above) */
    this.setListeners.push({ module: /** @type {string} */ (module), fn: /** @type {StandingListener} */ (fn) });
    return { ok: true, module };
  }
  /** R27: each listener once, after the act's transaction: at once outside one, or just after the outermost commits
   *  when the act runs inside another module's (`following` R25), never when that rolls back (`record-core` R66). One
   *  that throws never undoes the act, nor stops the others. Writes nothing. */
  /** @param {string} question @param {string | null} due @returns {void} */
  tellStanding(question, due) {
    const tell = () => { for (const l of this.setListeners) { try { l.fn({ question, due }); } catch { /* the act stands (R27) */ } } };
    if (typeof this.record.afterCommit === "function") this.record.afterCommit(tell);
    else tell();
  }

  /** @param {S.StandingSetArgs} [a] */
  standingQuestionSet(a) { return S.standingQuestionSet(this, a); }
  /** @param {{id?: unknown, viewer?: unknown}} [a] */
  standingQuestionRead(a) { return S.standingQuestionRead(this, a); }
  /** @param {{viewer?: unknown}} [a] */
  standingQuestionsOf(a) { return S.standingQuestionsOf(this, a); }
  /** @param {{id?: unknown, author?: unknown}} [a] */
  standingQuestionEnd(a) { return S.standingQuestionEnd(this, a); }
  /** @param {{id?: unknown, ends?: unknown, author?: unknown}} [a] */
  standingQuestionEndSet(a) { return S.standingQuestionEndSet(this, a); }
  /** @param {string | null} [now] */
  standingDue(now) { return S.standingDue(this, now ?? this.now()); }
  /** @param {string | null} [now] */
  standingWake(now) { return S.standingWake(this, now ?? this.now()); }
  /** @param {unknown} [now] */
  standingTick(now) { return S.standingTick(this, now ?? this.now()); }
  /** @param {{member?: unknown, after?: unknown, limit?: unknown}} [a] */
  standingAnswersFor(a) { return S.standingAnswersFor(this, a); }
}

/* One instance per host (R23: the tables are declared once). */
/** @type {WeakMap<object, Answers>} */
const instances = new WeakMap();

/** The module's instance for a host: created on the first call with `deps`, its tables made and declared.
 *  @param {AnswersContext} host @param {AnswersDeps | null} [deps] @returns {Answers}
 *  @throws {Error} when its tables cannot be declared */
export function answersOf(host, deps) {
  /* the host's storage; a bare storage handed in is its own (the code reads both; the domain stated is the context) */
  const storage = /** @type {AnswersStorage} */ (host && host.storage ? host.storage : host);
  let a = instances.get(storage);
  if (!a) {
    const d = deps || {};
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    /** @type {UseCheck} */
    const useCheck = d.useCheck || ((x) => aiUseOf(host, { record, membership }).useCheck(x));
    /* T48-36: ai-accounts' one instance on this host, reached lazily (credentials' factory creates it first, with the
       seal secret, at the composition root) */
    const accounts = d.accounts || (() => aiAccountsOf(host, { record, membership }));
    a = new Answers({ ...d, storage: d.storage || storage, record, membership, useCheck, accounts });
    instances.set(storage, a);
    const declared = record.declareTable("answers", [...ANSWERS_TABLES]);
    if (!declared || declared.ok === false) throw new Error(`answers' tables could not be declared: ${JSON.stringify(declared)}`);
  }
  return a;
}

export { answersOps } from "./ops.mjs";
