/* action-replies — what a reply to the group's action did, and what it set off (requirements:
 * `build/requirements/action-replies.md`; `BIO_Action_v0_2.md` §4 rules 1, 8, 16, §6 `arose_from`; Actions D13, D20).
 *
 * New at T45 (K2781 (1)), built fresh after `action-clocks`: a member lays out a reply to a request for comment claim by
 * claim, with any proposed layout stored apart (R1); a member links a matter or project to the response it arose from,
 * read both ways (R2); and at signing each open request for comment on a case is answered once as a line of fact
 * through `case-inputs`' seam (its R8; R3). A member does every act; nothing here rates a reply or counts a chain (R4).
 * T46: a proposal is labelled through `record-grammar`'s `bearing` subject (R5); `aroseFromLink`'s refusals and sight as
 * R6 states them; six rows read their words by key (R7, `./checks.mjs`); each open-request row answers `replied` (R8).
 * T47: the source registers with `case-inputs` (its R8), split from `case-authoring` (N908; R3); `BEARING_REFUSED` answers
 * DEC-199's sentence with its `{item}` filled (R9).
 * T48: a member records that a reply asks not to be quoted, or withdraws it (R10); `bearingsOf` answers it per entry and
 * each open-request row answers `quotable` (R11); a machine records none (R4).
 *
 * REACHED as `actionRepliesOf(host, deps)` (K61): one instance per host, created on the first call. At creation it
 * creates its tables and declares them to record-core's purge (R4), and registers its open-requests source once with
 * `case-inputs.registerOpenRequests` (its R8; R3) where case-inputs is given or the composition root starts it with its
 * environment; a source already held (`PROVIDER_DECLARED`) stands.
 * `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record, membership   layer 2: `transact`, `declarePurge`; `sight`, `inSight`.
 *   actions              `actionRead` (its R29), `actionsFor` (its R30): the action, its kind, legs, ledger, clock and
 *                        state, the viewer's sight of it answered as `actions` answers it.
 *   caseInputs           `registerOpenRequests` (its R8); `null` registers none.
 *   now                  the instance clock, milliseconds (default: `env.BIO_NOW_MS`, else the wall clock).
 *   env                  the instance bindings.
 *
 * Its own tables only: `action_reply_bearings`, `action_bearing_proposals`, `action_arose_from`, `action_reply_quoting`
 * (`./schema.mjs`). */

import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf, noSuchProject } from "../membership/index.mjs";
import { actionsOf, noSuchAction } from "../actions/index.mjs";
import { caseInputsOf } from "../case-inputs/index.mjs";
import { bearingFindings, BEARINGS, counterpartyName } from "../action-grammar/index.mjs";
import { isMachineIdentity, proposalLabel, BUNDLE_ID_RE, idPattern } from "../record-grammar/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { ACTION_REPLY_CHECKS } from "./checks.mjs";
import { ACTION_REPLIES_TABLES, migrateActionReplies } from "./schema.mjs";
/** @import { Actions, ActionsHost } from '../actions/index.mjs' */
/** @import { CaseInputs, CaseInputsHost, SourceQuery } from '../case-inputs/index.mjs' */
/** @import { Membership, NoSuchProjectRefusal } from '../membership/index.mjs' */
/** @import { RecordCore, SqlHandle, SqlValue, Row } from '../record-core/index.mjs' */
/** @import { ProposalLabel } from '../record-grammar/labels.mjs' */
/** @import { Finding } from '../record-grammar/frontmatter.mjs' */
/** @import { ReplyCheckRow } from './checks.mjs' */

/** A Durable Object's storage, as this module reads it: its SQL handle. @typedef {{sql: SqlHandle}} ReplyStorage */
/** The host this module is reached on: a Durable Object's state, as the providers it reaches there take it (`actions`'
 *  `ActionsHost`, `case-inputs`' `CaseInputsHost`). @typedef {ActionsHost & CaseInputsHost} ReplyHost */
/** The instance bindings this module reads: the instance clock, milliseconds, where the environment sets one.
 *  @typedef {{readonly BIO_NOW_MS?: string | number}} ReplyEnv */
/** What `actionRepliesOf` is handed beside the host, each reached through its factory on the same host unless given.
 *  `caseInputs: null` registers no open-requests source.
 *  @typedef {{readonly storage?: ReplyStorage, readonly record?: RecordCore, readonly membership?: Membership,
 *    readonly actions?: Actions | null, readonly caseInputs?: CaseInputs | null, readonly now?: (() => number) | null,
 *    readonly env?: ReplyEnv | null}} ReplyDeps */
/** What `new ActionReplies` is handed: the storage and the layer-2 services, with the rest of `ReplyDeps`.
 *  @typedef {{readonly storage: ReplyStorage, readonly record: RecordCore, readonly membership: Membership,
 *    readonly actions?: Actions | null, readonly host?: ReplyHost | null, readonly now?: (() => number) | null,
 *    readonly env?: ReplyEnv | null, readonly caseInputs?: CaseInputs | null}} ReplyParts */

/** One claim of a layout, as laid out and as stored: the leg's target, its bearing (one of `BEARINGS`) and a note.
 *  @typedef {{readonly claim: string, readonly bearing: string, readonly note?: string}} Claim */
/** The fields a refusal of this module names beside its code and sentence; a catalogue-backed one carries its `code`,
 *  `check` and `translation` (`withRow`).
 *  @typedef {{code?: string, check?: string, translation?: string, target?: string, ord?: OrdArg, kind?: string | null,
 *    item?: number | null, findings?: BearingFinding[], arising?: Arising}} RefusalFields */
/** A refusal this module answers: its code, the sentence why, and the fields it names.
 *  @typedef {{ok: false, reason: string, detail?: string | null} & RefusalFields} ReplyRefusal */
/** One finding a refused layout carries, from `action-grammar`'s `bearingFindings`.
 *  @typedef {{readonly check: string, readonly detail: string, readonly code?: string, readonly repairs?: readonly string[]}} BearingFinding */
/** What arose from a response: a project, or a plan's matter. @typedef {{project: string} | {plan: string, matter: string}} Arising */
/** An entry's position as a caller names it: a number, or its digits. @typedef {number | string | null} OrdArg */
/** A proposal's label block: `record-grammar`'s own, from `proposalLabel` with its `bearing` subject.
 *  @typedef {ProposalLabel<string | null>} BearingLabel */
/** One layout of an entry, as read. @typedef {{layout: number, claims: Claim[], by: string, at: string}} Layout */
/** One proposal of an entry, as read: its label, when, and its claims. @typedef {BearingLabel & {at: string, claims: Claim[]}} Proposal */
/** An entry's proposals, at most `BEARING_PROPOSALS_READ_MAX`, and whether the bound bit.
 *  @typedef {{items: Proposal[], limit: number, truncated: boolean}} Proposals */
/** An entry's latest quoting record (R10). @typedef {{quotable: boolean, words: string | null, by: string, at: string}} Quoting */
/** One received entry's layouts, proposals and quoting (R1, R10).
 *  @typedef {{ord: number, at: string | null, latest: Layout | null, earlier: Layout[], proposals: Proposals, quotable: boolean,
 *    quoting: Quoting | null}} BearingEntry */
/** One link of what arose from a response, as `aroseFrom` reads it. @typedef {{ord: number, arising: Arising, by: string, at: string}} AroseItem */
/** One response a project or matter arose from, as `arisenFrom` reads it. @typedef {{action: string, ord: number, by: string, at: string}} ArisenItem */
/** R3, R8, R11: one open request's line of fact, in `case-inputs` R8's shape.
 *  @typedef {{whom: string, asked_at: string, window_closes: string | null, answers: {answered: number, claims: number} | null,
 *    replied: boolean, quotable: boolean}} OpenRequestRow */
/** What `actionReplyBearing` is handed; `author` and `viewer` are the control plane's stamps.
 *  @typedef {{target?: string | null | undefined, ord?: OrdArg | undefined, claims?: unknown, author?: unknown,
 *    viewer?: string | null | undefined}} BearingArgs */
/** What `actionBearingPropose` is handed; `proposer` is the control plane's stamp.
 *  @typedef {{target?: string | null | undefined, ord?: OrdArg | undefined, claims?: unknown, proposer?: unknown,
 *    viewer?: string | null | undefined}} ProposeArgs */
/** What `actionReplyQuoting` is handed.
 *  @typedef {{target?: string | null | undefined, ord?: OrdArg | undefined, quotable?: unknown, words?: unknown, author?: unknown,
 *    viewer?: string | null | undefined}} QuotingArgs */
/** What `aroseFromLink` is handed. @typedef {{target?: string | null | undefined, ord?: OrdArg | undefined, arising?: unknown,
 *    author?: unknown, viewer?: string | null | undefined}} LinkArgs */
/** What `bearingsOf` and `aroseFrom` are handed. @typedef {{target?: string | null | undefined, ord?: OrdArg | undefined,
 *    viewer?: string | null | undefined}} ReadArgs */
/** What `openRequestsOn` is handed (`case-inputs` R8): the case, its members (ids, or rows naming `bundle_id`), the viewer.
 *  `viewer` is handed on to `actions` as given (its R29, R30).
 *  @typedef {{case?: unknown, members?: unknown, viewer?: unknown}} OpenArgs */
/** A layout recorded (R1). @typedef {{ok: true, target: string, ord: number, claims: Claim[], by: string, at: string,
 *    layout: number | null, weight: "single", says: string}} Laid */
/** A proposal stored (R1, R5). @typedef {{ok: true, target: string, ord: number, weight: "single", proposal: Proposal,
 *    layout: Layout | null, evidence: false, says: string}} Proposed */
/** A quoting record (R10). @typedef {{ok: true, target: string, ord: number, quotable: boolean, words: string | null, by: string,
 *    at: string, weight: "single", says: string}} QuotingRecorded */
/** The layouts of an action's received entries (R1, R10). @typedef {{ok: true, target: string, kind: string | null,
 *    entries: BearingEntry[]}} Bearings */
/** A link recorded (R2). @typedef {{ok: true, target: string, ord: number, arising: Arising, by: string, at: string,
 *    weight: "single"}} Linked */
/** What arose from an action's responses (R2). @typedef {{ok: true, target: string, ord: number | null, items: AroseItem[]}} Arose */
/** The responses a project or matter arose from (R2). @typedef {{ok: true, arising: Arising, items: ArisenItem[]}} Arisen */
/** No project the caller sees at `FULL` answers (membership R78). @typedef {NoSuchProjectRefusal<string>} NoProject */
/** The ops this module answers, as entries of the plane's one route map.
 *  @typedef {{actionreplybearing: () => Laid | ReplyRefusal, actionbearingpropose: () => Proposed | ReplyRefusal,
 *    actionreplyquoting: () => QuotingRecorded | ReplyRefusal, arosefrom: () => Linked | ReplyRefusal | NoProject}} ReplyOps */

export { ACTION_REPLY_CHECKS } from "./checks.mjs";
export { ACTION_REPLIES_SCHEMA, ACTION_REPLIES_TABLES } from "./schema.mjs";

/** R1: the most standing proposals one entry's read lists (`actions` R28's bound). */
export const BEARING_PROPOSALS_READ_MAX = 12;
/** R2: the longest matter a `{plan, matter}` link names. */
export const MATTER_MAX = 200;
/** R3: the request states in which a request for comment is no longer open. */
export const CLOSED_STATES = Object.freeze(["resolved", "abandoned"]);
/** R3: the bearing that answers nothing. */
const NOT_ADDRESSED = "not_addressed";
/** R3: the actions one `actionsFor` page lists (its R30's bound). */
const PAGE = 200;
/* R10: the longest of a reply's own words that say it may not be quoted. */
export const QUOTING_WORDS_MAX = 500;

/* The refusals' `detail` sentences, read through `localize` (setup-words R13; the words are not yet rows of words.json). */
const ONE_ACTION_DETAIL = localize("action-replies.index.one_action_at_a_time", "one action at a time: pass target=<action id>");
const NO_AUTHOR_DETAIL = localize("action-replies.index.no_author",
  "this call carries nobody. The plane stamps the proposer from the credential that asked, and a proposal nobody can be named for is one the record could say nothing about.");
const ARISING_FORM_DETAIL = localize("action-replies.index.arising_form", "arising is {project} or {plan, matter}", { project: "{project}" });
const ENTRY_NOT_REPLY_DETAIL = localize("action-replies.index.entry_not_reply", "the entry named is not a reply received on this request");

/** This module's rows by code, for `withRow`. @type {Map<string, ReplyCheckRow>} */
const ROWS = new Map(Object.entries(ACTION_REPLY_CHECKS));

/** The catalogue-backed refusals: each carries its code, check and translation; any other refusal is answered as it is.
 *  @param {ReplyRefusal} r
 *  @returns {ReplyRefusal} */
export function withRow(r) {
  const row = ROWS.get(r.reason);
  if (!row) return r;
  return { ...r, code: r.code ?? r.reason, check: r.check ?? row.check, translation: r.translation ?? row.translation };
}
/** @param {string} code @param {string | null} detail @param {RefusalFields} [extra]
 *  @returns {ReplyRefusal} */
const refuse = (code, detail, extra) => withRow({ ok: false, reason: code, detail, ...(extra || {}) });

/* R9 (T47; N992; DEC-199): the item `BEARING_REFUSED`'s sentence names, from the first finding `action-grammar.bearingFindings`
   pushes (its R24): the list itself when the count is outside 1 to 50 (the finding names no `claims[i]`), else the
   claim's position in `claims`, counted from 1, with the claim when the entry names one. */
const CLAIM_SHOWN_MAX = 60;
/** @param {unknown} claims the layout as handed in @param {number | null} index @returns {string} */
function bearingItem(claims, index) {
  if (index === null) return word("action-replies.list_claims");
  /** @type {unknown} */
  const c = Array.isArray(claims) ? claims[index] : undefined;
  const claim = isMembers(c) && typeof c.claim === "string" ? c.claim.trim() : "";
  return claim ? word("action-replies.claim", { index: index + 1, claim: claim.slice(0, CLAIM_SHOWN_MAX) })
    : word("action-replies.claim_2", { index: index + 1 });
}

/** An object handed in, read member by member (R2: a caller's argument, guarded here). @typedef {{readonly [name: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/** An entry's position: a non-negative integer, given as a number or its digits; null otherwise.
 *  @param {unknown} v @returns {number | null} */
function ordOf(v) {
  if (typeof v === "number" && Number.isInteger(v) && v >= 0) return v;
  if (typeof v === "string" && /^\d{1,6}$/.test(v.trim())) return Number(v.trim());
  return null;
}
/** @param {unknown} v @returns {string | null} */
const dayOf = (v) => {
  const s = typeof v === "string" ? v.slice(0, 10) : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? s : null;
};
/** @param {string} s @returns {unknown} */
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
/** A stored layout's claims, as this module wrote them (R2: its own table). @param {unknown} v @returns {v is Claim[]} */
const isClaims = (v) => Array.isArray(v) && v.every((c) => isMembers(c) && typeof c.claim === "string" && typeof c.bearing === "string"
  && (c.note === undefined || typeof c.note === "string"));
/** A layout as handed in, once `bearingFindings` has passed it: each claim a leg's target with a bearing, any note.
 *  @param {unknown} v @returns {v is Array<{claim: string, bearing: string, note?: unknown}>} */
const isLaidClaims = (v) => Array.isArray(v) && v.every((c) => isMembers(c) && typeof c.claim === "string" && typeof c.bearing === "string");
/** A stored layout's claims, or none. @param {SqlValue | undefined} json @returns {Claim[]} */
const claimsOf = (json) => { const v = parse(String(json)); return isClaims(v) ? v : []; };
/** A text column this module wrote. @param {SqlValue | undefined} v @returns {string} */
const textOf = (v) => String(v);
/** A text column that may be null. @param {SqlValue | undefined} v @returns {string | null} */
const textOrNull = (v) => (typeof v === "string" ? v : null);
/** An integer column this module wrote. @param {SqlValue | undefined} v @returns {number} */
const numOf = (v) => Number(v);
/* R2: a project's id, and a plan's (`PLN-`, with or without a slug, as `actions` R46 reads it). */
/** One link of `action_arose_from`, as this module wrote it (R2). @typedef {{ord: number, project: string | null,
 *    plan: string | null, matter: string | null, by: string, at: string}} AroseRow */
/** @param {Row} r @returns {AroseRow} */
const aroseRow = (r) => ({ ord: numOf(r.ord), project: textOrNull(r.project), plan: textOrNull(r.plan), matter: textOrNull(r.matter),
                           by: textOf(r.linked_by), at: textOf(r.linked_at) });

/** @param {unknown} x @returns {x is string} */
const isProjectId = (x) => typeof x === "string" && BUNDLE_ID_RE.test(x) && x.startsWith("PROJ-");
const PLN_CORE = idPattern("PLN");
if (!PLN_CORE) throw new TypeError("action-replies: record-grammar holds no PLN id pattern");
const PLAN_ID_RE = new RegExp(`^${PLN_CORE.source.slice(1, -1)}(-[a-z0-9]+)*$`);
/** @param {unknown} x @returns {x is string} */
const isMatter = (x) => typeof x === "string" && x.trim().length > 0 && x.length <= MATTER_MAX && !/["\\\r\n]/.test(x);

/* R5 (T46; N912; record-grammar R60): the label of a proposed layout is `record-grammar`'s, its `bearing` subject: the
   state from its one rule and the subject's sentence for it, never sentences of this module's own. */
/** @param {string | null} who the proposer @returns {BearingLabel} */
export function bearingProposalLabel(who) {
  return proposalLabel(who, "bearing");
}

export class ActionReplies {
  /** @type {{host: ReplyHost | null, actions: Actions | null}} */
  #deps;

  /** @param {ReplyParts} parts */
  constructor({ storage, record, membership, actions = null, host = null, now = null, env = null }) {
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    this.#deps = { host, actions };
    /** @type {ReplyEnv} */
    this.env = env && typeof env === "object" ? env : {};
    /** @type {(() => number) | null} */
    this.now = typeof now === "function" ? now : null;
  }

  /** `actions`, given or reached on the host.
   *  @returns {Actions} @throws {TypeError} when it was not given and the instance was made with no host */
  get actions() {
    if (this.#deps.actions) return this.#deps.actions;
    const host = this.#deps.host;
    if (!host) throw new TypeError("action-replies: no actions given and no host to reach them on");
    return this.#deps.actions = actionsOf(host);
  }

  /** Creates the tables; idempotent. @returns {void} */
  migrate() { migrateActionReplies(this.sql); }

  /** @param {string} q @param {...SqlValue} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...SqlValue} a @returns {Row | null} */
  #one(q, ...a) { for (const r of this.sql.exec(q, ...a)) return r; return null; }

  /** @returns {number} */
  #nowMs() {
    if (this.now) { const n = Number(this.now()); if (Number.isFinite(n) && n >= 0) return n; }
    const v = Number(this.env && this.env.BIO_NOW_MS);
    if (Number.isFinite(v) && v >= 0) return v;
    return Date.now();
  }
  /** @returns {string} */
  #at() { return stampInstant("second", this.#nowMs()); }

  /* The action as `actions` answers it to `viewer` (its R29, R106): an absent, invisible or non-action id alike is
     `NO_SUCH_ACTION` (`actions` R43, `action-records` R18), the same bytes for the three (R4). */
  /** @param {string} target @param {string | null} viewer */
  #action(target, viewer) {
    let a = null;
    try { a = this.actions.actionRead({ id: String(target), viewer }); } catch { a = null; }
    if (!a || a.ok === false) return noSuchAction(target);
    return a;
  }
  /* The ledger entry at `ord`, or null. */
  /** @param {OrdArg} ord */
  static #entry(a, ord) {
    const n = ordOf(ord);
    if (n === null) return null;
    return (Array.isArray(a.correspondence) ? a.correspondence : []).find((e) => e && e.ord === n) || null;
  }
  /* R1: the targets of the action's `advances` and `rests_on` legs. */
  /** @returns {string[]} */
  static #legTargets(a) {
    return (Array.isArray(a.legs) ? a.legs : [])
      .filter((l) => l && (l.kind === "advances" || l.kind === "rests_on") && typeof l.target === "string")
      .map((l) => l.target);
  }

  /* R1: the action and the received entry a layout or a proposal is on, or the refusal. */
  /** @param {string} target @param {OrdArg} ord @param {string | null} viewer @param {boolean} [quoting] */
  #bearingTarget(target, ord, viewer, quoting = false) {
    const a = this.#action(target, viewer);
    if ("reason" in a) return a;
    const e = ActionReplies.#entry(a, ord);
    if (quoting) return this.#quotingTarget(a, e, target, ord);
    /* DEC-49 REGION is-bearing-rfc */
    if (a.kind !== "request_for_comment" || !e || e.direction !== "received")
      return refuse("BEARING_NOT_RFC", a.kind !== "request_for_comment"
        ? localize("action-replies.index.not_rfc_laid_out", "this action is not a request for comment; only a reply to one is laid out claim by claim")
        : ENTRY_NOT_REPLY_DETAIL, { target, ord: ord ?? null, kind: typeof a.kind === "string" ? a.kind : null });
    /* END DEC-49 REGION is-bearing-rfc */
    return { ok: true, a, ord: e.ord };
  }
  /* R10: the received entry of a request for comment a quoting record is on, or the refusal. */
  /** @param {string} target @param {OrdArg} ord */
  #quotingTarget(a, e, target, ord) {
    /* DEC-49 REGION is-quoting-rfc */
    if (a.kind !== "request_for_comment" || !e || e.direction !== "received")
      return refuse("QUOTING_NOT_RFC", a.kind !== "request_for_comment"
        ? localize("action-replies.index.not_rfc_quoting", "this action is not a request for comment; only a reply to one can ask not to be quoted")
        : ENTRY_NOT_REPLY_DETAIL, { target, ord: ord ?? null, kind: typeof a.kind === "string" ? a.kind : null });
    /* END DEC-49 REGION is-quoting-rfc */
    return { ok: true, a, ord: e.ord };
  }
  /* R10: `quotable` a boolean; `words` (the reply's own, one line, no quote or backslash) given with `false`. Null for
     `words` when withdrawn. */
  /** @param {unknown} quotable @param {unknown} words @param {string} target
   *  @returns {ReplyRefusal | {ok: true, quotable: boolean, words: string | null}} */
  #quotingShape(quotable, words, target) {
    const given = words !== undefined && words !== null;
    const w = typeof words === "string" ? words.trim() : null;
    /* DEC-49 REGION is-quoting-shape */
    const wordsOk = w !== null && w.length >= 1 && w.length <= QUOTING_WORDS_MAX && !/["\\\r\n\u2028\u2029]/.test(w);
    if (typeof quotable !== "boolean" || (quotable === false && !wordsOk) || (given && !wordsOk))
      return refuse("QUOTING_REFUSED", localize("action-replies.index.quoting_shape", "quotable is true or false, and with false the reply's own words that say so"), { target });
    /* END DEC-49 REGION is-quoting-shape */
    return { ok: true, quotable, words: quotable ? null : w };
  }

  /* R1 (action-grammar R24): the layout's shape, its claims among the legs; the claims as stored, or the refusal. */
  /** @param {unknown} claims @param {string} target @returns {ReplyRefusal | {ok: true, claims: Claim[]}} */
  #bearingShape(claims, a, target) {
    /** @type {Finding[]} */
    const findings = [];
    bearingFindings(claims, ActionReplies.#legTargets(a), findings);   /* pure; never throws (action-grammar R24) */
    const errs = findings.filter((f) => f && String(f.severity) !== "warning");
    /* DEC-49 REGION is-bearing-shape */
    const first = errs[0];
    if (first) {
      /* the item the grammar names (`claims[i]` in its message), or null for the list as a whole; a finding of
         `bearingFindings` carries its sentence as `message` and names no `item` of its own (action-grammar R24) */
      const named = /claims\[(\d+)\]/.exec(first.message);
      const item = named ? Number(named[1]) : null;
      return refuse("BEARING_REFUSED", first.message, { target, item,
        /* R9: DEC-199's sentence, read by key, its `{item}` filled; never answered unfilled */
        translation: word("refusal.BEARING_REFUSED", { item: bearingItem(claims, Number.isInteger(item) ? item : null) }),
        findings: errs.map((f) => ({ check: f.check, detail: f.message, ...(f.code ? { code: f.code } : {}),
                                     ...(f.repairs ? { repairs: f.repairs } : {}) })) });
    }
    /* END DEC-49 REGION is-bearing-shape */
    if (!isLaidClaims(claims)) throw new TypeError("action-replies: a layout bearingFindings passed is not a list of claims");
    return { ok: true, claims: claims.map((c) => ({ claim: c.claim, bearing: c.bearing,
                                                     ...(typeof c.note === "string" && c.note ? { note: c.note } : {}) })) };
  }

  /* ================================================================ R1: the reply laid out claim by claim */

  /** R1: a member lays out the reply received at `ord` on a request for comment, claim by claim. Appended. */
  /** @param {BearingArgs} [args] @returns {Laid | ReplyRefusal} */
  actionReplyBearing({ target, ord = null, claims = null, author = null, viewer = null } = {}) {
    const who = typeof author === "string" ? author.trim() : "";
    /* DEC-49 REGION is-machine-bearing */
    if (!who || isMachineIdentity(who))
      return refuse("MACHINE_CANNOT_RECORD_BEARING", localize("action-replies.index.machine_bearing", "a reply is laid out by a member; a machine may propose a layout"));
    /* END DEC-49 REGION is-machine-bearing */
    if (!target) return { ok: false, reason: "NO_TARGET", detail: ONE_ACTION_DETAIL };
    const t = this.#bearingTarget(target, ord, viewer);
    if ("reason" in t) return t;
    const s = this.#bearingShape(claims, t.a, target);
    if (s.ok === false) return s;
    const at = this.#at();
    /** @type {number | null} */
    let seq = null;
    /* `transact` answers what the work returned, or rethrows its throw after the rollback (record-core R32) */
    this.record.transact(/** @returns {{ok: true}} */ () => {
      this.sql.exec(`INSERT INTO action_reply_bearings (bundle_id, ord, claims_json, laid_by, laid_at) VALUES (?, ?, ?, ?, ?)`,
        target, t.ord, JSON.stringify(s.claims), who, at);
      const m = this.#one(`SELECT MAX(seq) AS s FROM action_reply_bearings WHERE bundle_id=? AND ord=?`, target, t.ord);
      seq = m ? numOf(m.s) : null;
      return { ok: true };
    });
    return { ok: true, target, ord: t.ord, claims: s.claims, by: who, at, layout: seq, weight: "single",
             says: word("action-replies.says.reply_laid_claim") };
  }

  /** R1: a proposed layout, stored apart; any credential may propose, a proposer's restatement replacing its own. */
  /** @param {ProposeArgs} [args] @returns {Proposed | ReplyRefusal} */
  actionBearingPropose({ target, ord = null, claims = null, proposer = null, viewer = null } = {}) {
    const who = typeof proposer === "string" ? proposer.trim() : "";
    if (!who)
      return { ok: false, reason: "NO_AUTHOR", detail: NO_AUTHOR_DETAIL };
    if (!target) return { ok: false, reason: "NO_TARGET", detail: ONE_ACTION_DETAIL };
    const t = this.#bearingTarget(target, ord, viewer);
    if ("reason" in t) return t;
    const s = this.#bearingShape(claims, t.a, target);
    if (s.ok === false) return s;
    const at = this.#at();
    /* REPLACE THIS PROPOSER'S OWN ROW AND NOBODY ELSE'S. */
    /* `transact` answers what the work returned, or rethrows its throw after the rollback (record-core R32) */
    this.record.transact(/** @returns {{ok: true}} */ () => {
      this.sql.exec(`DELETE FROM action_bearing_proposals WHERE bundle_id=? AND ord=? AND proposed_by=?`, target, t.ord, who);
      this.sql.exec(`INSERT INTO action_bearing_proposals (bundle_id, ord, proposed_by, claims_json, proposed_at) VALUES (?, ?, ?, ?, ?)`,
        target, t.ord, who, JSON.stringify(s.claims), at);
      return { ok: true };
    });
    const latest = this.#layouts(target, t.ord)[0] || null;
    return { ok: true, target, ord: t.ord, weight: "single",
             proposal: { ...bearingProposalLabel(who), at, claims: s.claims },
             layout: latest, evidence: false,
             says: word("action-replies.says.proposed_layout_reply", { value: latest
               ? word("action-replies.says.layout_member_stated") : word("action-replies.says.member_laid_reply") }) };
  }

  /** R10: a member records that the reply at `ord` says it may not be quoted (`quotable: false`, with its own `words`), or
   *  withdraws that record (`quotable: true`). Appended, never edited; the latest per entry stands. A declaration. */
  /** @param {QuotingArgs} [args] @returns {QuotingRecorded | ReplyRefusal} */
  actionReplyQuoting({ target, ord = null, quotable = null, words = null, author = null, viewer = null } = {}) {
    const who = typeof author === "string" ? author.trim() : "";
    /* DEC-49 REGION is-machine-quoting */
    if (!who || isMachineIdentity(who))
      return refuse("MACHINE_CANNOT_RECORD_QUOTING", localize("action-replies.index.machine_quoting", "what a reply says about being quoted is recorded by a member"));
    /* END DEC-49 REGION is-machine-quoting */
    if (!target) return { ok: false, reason: "NO_TARGET", detail: ONE_ACTION_DETAIL };
    const t = this.#bearingTarget(target, ord, viewer, true);
    if ("reason" in t) return t;
    const s = this.#quotingShape(quotable, words, target);
    if (s.ok === false) return s;
    const at = this.#at();
    /* `transact` answers what the work returned, or rethrows its throw after the rollback (record-core R32) */
    this.record.transact(/** @returns {{ok: true}} */ () => {
      this.sql.exec(`INSERT INTO action_reply_quoting (bundle_id, ord, quotable, words, recorded_by, recorded_at) VALUES (?, ?, ?, ?, ?, ?)`,
        target, t.ord, s.quotable ? 1 : 0, s.words, who, at);
      return { ok: true };
    });
    return { ok: true, target, ord: t.ord, quotable: s.quotable, words: s.words, by: who, at, weight: "single",
             says: word(s.quotable ? "action-replies.says.record_reply_asks" : "action-replies.says.reply_recorded_asking") };
  }
  /* R10: an entry's latest quoting record, or null when none is held. */
  /** @param {string} id @param {number} ord @returns {Quoting | null} */
  #quoting(id, ord) {
    const r = this.#one(`SELECT quotable, words, recorded_by, recorded_at FROM action_reply_quoting WHERE bundle_id=? AND ord=?
      ORDER BY seq DESC LIMIT 1`, id, ord);
    return r ? { quotable: r.quotable === 1, words: textOrNull(r.words), by: textOf(r.recorded_by), at: textOf(r.recorded_at) } : null;
  }

  /* R1: an entry's layouts, newest first. */
  /** @param {string} id @param {number} ord @returns {Layout[]} */
  #layouts(id, ord) {
    return this.#rows(`SELECT seq, claims_json, laid_by, laid_at FROM action_reply_bearings WHERE bundle_id=? AND ord=?
      ORDER BY seq DESC`, id, ord).map((r) => ({ layout: numOf(r.seq), claims: claimsOf(r.claims_json), by: textOf(r.laid_by),
                                                 at: textOf(r.laid_at) }));
  }
  /** @param {string} id @param {number} ord @returns {Proposals} */
  #proposals(id, ord) {
    const rows = this.#rows(`SELECT proposed_by, claims_json, proposed_at FROM action_bearing_proposals WHERE bundle_id=? AND ord=?
      ORDER BY proposed_at DESC, proposed_by LIMIT ?`, id, ord, BEARING_PROPOSALS_READ_MAX + 1);
    return { items: rows.slice(0, BEARING_PROPOSALS_READ_MAX)
               .map((r) => ({ ...bearingProposalLabel(textOf(r.proposed_by)), at: textOf(r.proposed_at), claims: claimsOf(r.claims_json) })),
             limit: BEARING_PROPOSALS_READ_MAX, truncated: rows.length > BEARING_PROPOSALS_READ_MAX };
  }

  /** R1: the layouts of the action's received entries (or of the one at `ord`): the latest per entry with the earlier
   *  ones, and the proposals apart. Writes nothing. */
  /** @param {ReadArgs} [args] @returns {Bearings | ReplyRefusal} */
  bearingsOf({ target, ord = null, viewer = null } = {}) {
    if (!target) return { ok: false, reason: "NO_TARGET", detail: ONE_ACTION_DETAIL };
    const a = this.#action(target, viewer);
    if ("reason" in a) return a;
    const want = ord === null || ord === undefined || ord === "" ? null : ordOf(ord);
    const entries = (Array.isArray(a.correspondence) ? a.correspondence : [])
      .filter((e) => e && e.direction === "received" && (want === null || e.ord === want))
      .map((e) => {
        const all = this.#layouts(target, e.ord);
        const q = this.#quoting(target, e.ord);   /* R10: `true` with nothing recorded */
        return { ord: e.ord, at: e.at ?? null, latest: all[0] || null, earlier: all.slice(1), proposals: this.#proposals(target, e.ord),
                 quotable: q ? q.quotable : true, quoting: q };
      });
    return { ok: true, target, kind: typeof a.kind === "string" ? a.kind : null, entries };
  }

  /* ================================================================ R2: arose_from */

  /* R2: `arising` in one of its two forms, or null. */
  /** @param {unknown} v @returns {Arising | null} */
  static #arising(v) {
    if (!isMembers(v)) return null;
    const keys = Object.keys(v).filter((k) => v[k] !== undefined && v[k] !== null);
    if (keys.length === 1 && keys[0] === "project" && isProjectId(v.project)) return { project: v.project };
    if (keys.length === 2 && keys.includes("plan") && keys.includes("matter") && typeof v.plan === "string"
        && PLAN_ID_RE.test(v.plan) && isMatter(v.matter)) return { plan: v.plan, matter: v.matter };
    return null;
  }
  /** @param {string} project @param {unknown} viewer @returns {boolean} */
  #seesProject(project, viewer) {
    try { return this.membership.sight(project, viewer) === "full"; } catch { return false; }
  }
  /** @param {string} id @param {unknown} viewer @returns {boolean} */
  #seesBundle(id, viewer) {
    try { return this.membership.inSight(id, viewer); } catch { return false; }
  }
  /* R2: whether `viewer` may see what a link names, whole. */
  /** @param {AroseRow} r @param {unknown} viewer @returns {boolean} */
  #seesArising(r, viewer) {
    return r.project ? this.#seesProject(r.project, viewer) : this.#seesBundle(String(r.plan), viewer);
  }
  /** @param {AroseRow} r @returns {Arising} */
  static #arisingOf(r) { return r.project ? { project: r.project } : { plan: String(r.plan), matter: String(r.matter) }; }

  /** R2: a member records that a matter or project arose from the response at `ord`. Appended, never edited. */
  /** @param {LinkArgs} [args] @returns {Linked | ReplyRefusal | NoProject} */
  aroseFromLink({ target, ord = null, arising = null, author = null, viewer = null } = {}) {
    const who = typeof author === "string" ? author.trim() : "";
    /* DEC-49 REGION is-machine-link */
    if (!who || isMachineIdentity(who))
      return refuse("MACHINE_CANNOT_LINK", localize("action-replies.index.machine_link", "what arose from a response is linked by a member"));
    /* END DEC-49 REGION is-machine-link */
    if (!target) return { ok: false, reason: "NO_TARGET", detail: ONE_ACTION_DETAIL };
    const a = this.#action(target, viewer);
    if ("reason" in a) return a;
    const e = ActionReplies.#entry(a, ord);
    /* DEC-49 REGION is-arose-response */
    if (!e || e.direction !== "received")
      return refuse("AROSE_FROM_NOT_A_RESPONSE", localize("action-replies.index.arose_not_reply", "the entry named is not a reply received"), { target, ord: ord ?? null });
    /* END DEC-49 REGION is-arose-response */
    const ar = ActionReplies.#arising(arising);
    /* DEC-49 REGION is-arising-shape */
    if (!ar) return refuse("AROSE_FROM_REFUSED", ARISING_FORM_DETAIL, { target });
    /* END DEC-49 REGION is-arising-shape */
    if ("project" in ar && !this.#seesProject(ar.project, who)) return noSuchProject(ar.project, { target });
    const held = "project" in ar
      ? this.#one(`SELECT seq FROM action_arose_from WHERE bundle_id=? AND ord=? AND project=?`, target, e.ord, ar.project)
      : this.#one(`SELECT seq FROM action_arose_from WHERE bundle_id=? AND ord=? AND plan=? AND matter=?`, target, e.ord, ar.plan, ar.matter);
    /* DEC-49 REGION is-arose-linked */
    if (held) return refuse("AROSE_FROM_LINKED", localize("action-replies.index.arose_linked", "this link is already recorded"), { target, ord: e.ord, arising: ar });
    /* END DEC-49 REGION is-arose-linked */
    const at = this.#at();
    /* `transact` answers what the work returned, or rethrows its throw after the rollback (record-core R32) */
    this.record.transact(/** @returns {{ok: true}} */ () => {
      this.sql.exec(`INSERT INTO action_arose_from (bundle_id, ord, project, plan, matter, linked_by, linked_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        target, e.ord, "project" in ar ? ar.project : null, "plan" in ar ? ar.plan : null, "matter" in ar ? ar.matter : null, who, at);
      return { ok: true };
    });
    return { ok: true, target, ord: e.ord, arising: ar, by: who, at, weight: "single" };
  }

  /** R2: what arose from the response at `ord` (every response of the action without one), each link the viewer may
   *  see whole; the rest withheld whole. Writes nothing. */
  /** @param {ReadArgs} [args] @returns {Arose | ReplyRefusal} */
  aroseFrom({ target, ord = null, viewer = null } = {}) {
    if (!target) return { ok: false, reason: "NO_TARGET", detail: ONE_ACTION_DETAIL };
    const a = this.#action(target, viewer);
    if ("reason" in a) return a;
    const want = ord === null || ord === undefined || ord === "" ? null : ordOf(ord);
    const rows = this.#rows(`SELECT ord, project, plan, matter, linked_by, linked_at FROM action_arose_from WHERE bundle_id=?
      ORDER BY seq`, target).map(aroseRow).filter((r) => want === null || r.ord === want);
    return { ok: true, target, ord: want,
             items: rows.filter((r) => this.#seesArising(r, viewer))
               .map((r) => ({ ord: r.ord, arising: ActionReplies.#arisingOf(r), by: r.by, at: r.at })) };
  }

  /** R2: the responses a project, or a plan's matter, arose from, each on an action the viewer may see. Writes nothing. */
  /** @param {unknown} [arising] `{project}` or `{plan, matter}`, with or without its `viewer` @param {string | null} [viewerArg]
   *  @returns {Arisen | ReplyRefusal | NoProject} */
  arisenFrom(arising = null, viewerArg = null) {
    const viewer = viewerArg ?? (arising && typeof arising === "object" && "viewer" in arising ? arising.viewer ?? null : null);
    const bare = isMembers(arising)
      ? Object.fromEntries(Object.entries(arising).filter(([k]) => k !== "viewer")) : arising;
    const ar = ActionReplies.#arising(bare);
    if (!ar) return refuse("AROSE_FROM_REFUSED", ARISING_FORM_DETAIL);
    if ("project" in ar && !this.#seesProject(ar.project, viewer)) return noSuchProject(ar.project);
    if ("plan" in ar && !this.#seesBundle(ar.plan, viewer)) return { ok: false, reason: "NO_SUCH_BUNDLE", target: ar.plan };
    const rows = "project" in ar
      ? this.#rows(`SELECT bundle_id, ord, linked_by, linked_at FROM action_arose_from WHERE project=? ORDER BY seq`, ar.project)
      : this.#rows(`SELECT bundle_id, ord, linked_by, linked_at FROM action_arose_from WHERE plan=? AND matter=? ORDER BY seq`,
          ar.plan, ar.matter);
    return { ok: true, arising: ar,
             items: rows.map((r) => ({ action: textOf(r.bundle_id), ord: numOf(r.ord), by: textOf(r.linked_by), at: textOf(r.linked_at) }))
               .filter((r) => this.#seesBundle(r.action, viewer)) };
  }

  /* ================================================================ R3: the open requests at signing */

  /** R3: each request for comment the viewer may see, not resolved or abandoned, whose `advances` or `rests_on` legs
   *  name a bundle among `members`, as `case-inputs` R8's rows. Writes nothing; throws when it cannot read. */
  /** @param {OpenArgs} [args] @returns {OpenRequestRow[]} @throws {Error} when the requests cannot be read */
  openRequestsOn({ case: caseId = null, members = [], viewer = null } = {}) {
    void caseId;
    /** @type {unknown[]} */
    const list = Array.isArray(members) ? members : [];
    /** @type {Set<string>} */
    const ids = new Set();
    for (const m of list) {
      const id = typeof m === "string" ? m : m && typeof m === "object" && "bundle_id" in m ? m.bundle_id : null;
      if (typeof id === "string" && id) ids.add(id);
    }
    if (!ids.size) return [];
    /** @type {OpenRequestRow[]} */
    const out = [];
    let after = null;
    for (;;) {
      const page = this.actions.actionsFor({ kind: "request_for_comment", after, limit: PAGE, viewer });
      if (!page || page.ok === false || !Array.isArray(page.items))
        throw new Error(`action-replies: the requests for comment could not be read${page && page.reason ? ` (${page.reason})` : ""}`);
      for (const it of page.items) {
        if (CLOSED_STATES.includes(it.state)) continue;
        const a = this.actions.actionRead({ id: it.id, viewer });
        if (!a || "reason" in a) {
          if (a && a.reason === "NO_SUCH_ACTION") continue;
          throw new Error(`action-replies: the request ${it.id} could not be read`);
        }
        if (CLOSED_STATES.includes(a.current_state)) continue;
        if (!ActionReplies.#legTargets(a).some((t) => ids.has(t))) continue;
        const row = this.#openRow(a);
        if (row) out.push(row);
      }
      if (!page.truncated || !page.cursor) break;
      after = page.cursor;
    }
    return out;
  }

  /* R3: one open request's line of fact, or null when it was never sent (J1 (b)). */
  /** @returns {OpenRequestRow | null} */
  #openRow(a) {
    const ledger = (Array.isArray(a.correspondence) ? a.correspondence : []).filter((e) => e && typeof e === "object");
    const sent = ledger.filter((e) => e.direction === "sent").sort((p, q) => p.ord - q.ord)[0];
    const asked = sent ? dayOf(sent.at) : null;
    if (!asked) return null;
    const cp = a.counterparty && typeof a.counterparty === "object" ? a.counterparty : {};
    const whom = counterpartyName(cp)
      || (cp.state === "audience" && typeof cp.description === "string" && cp.description.trim() ? cp.description.trim() : null)
      || word("action-replies.addressee_named");
    /* J1 (a): DEC-13's window, the action's dated clock entry. */
    const win = (Array.isArray(a.clock) ? a.clock : []).find((c) => c && typeof c === "object" && c.status !== "waived" && dayOf(c.date));
    const received = ledger.filter((e) => e.direction === "received").map((e) => e.ord);
    /** @type {{answered: number, claims: number} | null} */
    let answers = null;
    if (received.length) {
      const marks = received.map(() => "?").join(",");
      const r = this.#one(`SELECT claims_json FROM action_reply_bearings WHERE bundle_id=? AND ord IN (${marks})
        ORDER BY seq DESC LIMIT 1`, a.id, ...received);
      const claims = r ? claimsOf(r.claims_json) : [];
      if (claims.length)
        answers = { answered: claims.filter((c) => c.bearing !== NOT_ADDRESSED).length, claims: claims.length };
    }
    /* R11 (T48): `false` when the latest record on any received reply says it may not be quoted. */
    const quotable = !received.some((o) => { const q = this.#quoting(a.id, o); return q && q.quotable === false; });
    /* R8 (K2964): whether a reply is recorded at all, so `answers: null` is never read as no reply when one is held. */
    return { whom, asked_at: asked, window_closes: win ? dayOf(win.date) : null, answers, replied: received.length > 0, quotable };
  }
}

/* The acts answer their catalogue-backed refusals with code, check and translation: each such refusal is made by
   `refuse`, which carries its row (`withRow`); every other refusal an act answers is another module's or carries no row. */

/** R1: the bearings a layout uses (`action-grammar`'s `BEARINGS`, its R2), one binding. */
export { BEARINGS };

/** @type {WeakMap<ReplyHost, ActionReplies>} */
const instances = new WeakMap();

/** K61: the one instance per host; at creation it declares its tables (R4) and registers its open-requests source with
 *  `case-inputs` (its R8; R3). */
/** @param {ReplyHost} host @param {ReplyDeps} [deps] read on the first call for that host only @returns {ActionReplies}
 *  @throws {Error} when record-core refuses the tables' declaration */
export function actionRepliesOf(host, deps) {
  let r = instances.get(host);
  if (!r) {
    /** @type {ReplyDeps} */
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    r = new ActionReplies({ ...d, host, storage, record, membership });
    instances.set(host, r);
    r.migrate();
    const declared = record.declarePurge("action-replies", [...ACTION_REPLIES_TABLES]);
    if (declared && declared.ok === false)
      throw new Error(`action-replies: record-core refused its table declaration: ${declared.reason} (${declared.table})`);
    /* R3 (case-inputs R8; N908): once per host, reached as `actions` reaches intent (the composition root's environment,
       or given); `case-inputs`' one instance on the host is the one `case-authoring`'s sign step asks. A source already
       held (`PROVIDER_DECLARED`) stands. */
    let ci = null;
    if (d.caseInputs !== null && (d.caseInputs || d.env)) {
      try { ci = d.caseInputs || caseInputsOf(host); } catch { ci = null; }
    }
    const inst = r;
    if (ci && typeof ci.registerOpenRequests === "function")
      ci.registerOpenRequests("action-replies", { openRequestsOn: (/** @type {SourceQuery} */ query) => inst.openRequestsOn(query) });
  }
  return r;
}

/** Which purge declaration names one of this module's tables (record-core R21): a table's name, or `{name}`.
 *  @param {unknown} t @returns {boolean} */
export function actionRepliesOwns(t) {
  const name = typeof t === "string" ? t : t && typeof t === "object" && "name" in t ? t.name : undefined;
  return typeof name === "string" && ACTION_REPLIES_TABLES.includes(name);
}

/** The module's ops (K3), as entries of the plane's one route map. `viewer`, `author` and `proposer` are the control
 *  plane's stamps, read from the query, so a caller's own copy never wins. */
/** @param {ActionReplies} r @param {URL} url @param {unknown} body the request's body, guarded here (its own door)
 *  @returns {ReplyOps} */
export function actionRepliesOps(r, url, body) {
  /** @param {string} k */
  const q = (k) => url.searchParams.get(k);
  /** @type {Members} */
  const b = isMembers(body) ? body : {};
  /* the body's `target` as an id's text and its `ord` as a position's, as the acts read them (`String(target)`, `ordOf`) */
  const target = () => q("target") || (b.target ? String(b.target) : null);
  const ord = () => q("ord") ?? (typeof b.ord === "number" || typeof b.ord === "string" ? b.ord : null);
  return {
    actionreplybearing: () => r.actionReplyBearing({ target: target(), ord: ord(),
                                                     claims: b.claims ?? null, viewer: q("viewer"), author: q("author") }),
    actionbearingpropose: () => r.actionBearingPropose({ target: target(), ord: ord(),
                                                         claims: b.claims ?? null, viewer: q("viewer"), proposer: q("proposer") }),
    /* R10: `quotable` is a boolean in the body, or `true`/`false` in the query; anything else is refused by the act */
    actionreplyquoting: () => r.actionReplyQuoting({ target: target(), ord: ord(),
      quotable: b.quotable !== undefined ? b.quotable : q("quotable") === "true" ? true : q("quotable") === "false" ? false : q("quotable"),
      words: b.words ?? q("words"), viewer: q("viewer"), author: q("author") }),
    arosefrom: () => r.aroseFromLink({ target: target(), ord: ord(),
      arising: b.arising ?? (q("project") ? { project: q("project") }
        : q("plan") || q("matter") ? { plan: q("plan"), matter: q("matter") } : null),
      viewer: q("viewer"), author: q("author") }),
  };
}
