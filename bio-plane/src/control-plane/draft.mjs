/* control-plane R57 (T35; N686, K1837, K1841, K2038; agent-worker R59, ai-runs R48, wizard-scripts R25): THE DOOR'S HALF OF
   THE ASSISTANT'S DRAFT. The Worker door forwards `groupdescriptiondraft` and `writinghelp` to the store as any op (the
   store's door resolves the assistant per act and answers `AI_KEPT_AWAY` and the ceilings, store-door R10; the owner
   answers its own refusals). When the owner answers past them all (`ASSISTANT_DRAFT_UNAVAILABLE`), the door asks the
   object's `draft` (plane's `draftOnObject`: the account, its switch, the grant only when suggestions are on and the field
   is not firsthand, agent-worker's `POST /draft`), counts the conversation's use to the member's day as a draft through
   the store's `askusage` (`ai-runs` R48), and checks the draft here with `wizard-scripts.checkDraft` against what the
   grant read (none when no grant was sent) before the member sees anything, answering it in its owner's shape. The grant
   itself is never answered. */
import { checkDraft } from "../wizard-scripts/index.mjs";
/* R99 (T49; K3366): the note a checked draft carries is read by key. */
import { word, localize } from "../setup-words/index.mjs";

/** The members of a value the door hands in (the store's answer, the request's body, the owner's answer, the plane's draft), each read only past its own
 *  check (R2 (1), (4)). @typedef {{readonly [key: string]: unknown}} Fields */
/** The door's stamps for a draft's ask: the member and her session, `firsthand` as the owner stated it, the pack the door holds, and the owner's answer.
 *  @typedef {{member?: string | null, session?: string | null, firsthand?: unknown, pack?: unknown, owner?: unknown}} DraftStamps */
/**
 * What the door asks the object for (`draftAsk`): the op (a status report's task), the member and session, and by op the pack, the plan and its items, a
 * translation's direction, language and words, or what the member told, the act and field helped and `firsthand`.
 * @typedef {Object} DraftAsk
 * @property {string} op
 * @property {string | null | undefined} [member]
 * @property {string | null | undefined} [session]
 * @property {unknown} [pack]
 * @property {string | null} [plan]
 * @property {readonly unknown[] | null} [items]
 * @property {unknown} [direction]
 * @property {unknown} [language]
 * @property {readonly unknown[] | null} [words]
 * @property {unknown} [told]
 * @property {unknown} [act]
 * @property {unknown} [field]
 * @property {boolean} [firsthand]
 */
/** A field of the group's description as drafted and checked: its text and label as `checkDraft` answers them. @typedef {{text: unknown, label: unknown}} DraftedField */
/** The group description's draft as answered: each field, the withheld sentences by field, the plane's `untested` where it carries it, and the note.
 *  @typedef {{ok: true, withheld: object[], focus?: DraftedField, purpose?: DraftedField, untested?: object, note?: string}} GroupDraft */

/** @param {unknown} v @returns {v is Fields} */
const isObj = (v) => !!v && typeof v === "object";
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);

/** The ops whose draft is asked of the object (`instance-setup` R65, `wizard-scripts` R27; T37, N669, K2201: `instance-setup`
 *  R67's `translationdraft`, the third).
 *  @type {readonly string[]} */
export const DRAFT_OPS = Object.freeze(["groupdescriptiondraft", "writinghelp", "translationdraft",
  /* (T46; N920; plan-work R14) the status report: the owner answers the items directly (K2953) */ "statusreportassist"]);
/** (T37; K2201) The draft that reads nothing and is checked by its owner, not here: no `told`, no grant, no `firsthand`,
 *  no `checkDraft`; its answer is handed to the owner's store-internal `translationdraftrecord` (`instance-setup` R67).
 *  @type {"translationdraft"} */
export const TRANSLATION_DRAFT = "translationdraft";
/** The store-internal route a translation draft's answer is handed to (`instance-setup` R67; no spec, op-declarations R6). @type {"translationdraftrecord"} */
export const TRANSLATION_RECORD = "translationdraftrecord";
/** (T46; N920) The op whose owner answers the items a status report is drafted from (`plan-work` R14), and the task the
 *  plane's draft door sends for it (`agent-worker` R76's fourth task, `plane` R40). Nothing is read through a grant and
 *  nothing is checked here; keeping a report is the member's own `statusreportsave`.
 *  @type {"statusreportassist"} */
export const STATUS_REPORT_ASSIST = "statusreportassist";
/** @type {"statusreportdraft"} */
export const STATUS_REPORT_TASK = "statusreportdraft";
/** (T46; N917; plane R41, agent-worker R76) The draft the door asks with no owner before it: `{text}` from the body. @type {"textcheck"} */
export const TEXT_CHECK = "textcheck";
/** (T48; N670; plane R50, agent-worker R86) The draft the door asks with no owner before it: `{subject, language?}` from the
 *  body, translated for the asking member as she may read the subject. Nothing is read through a grant, checked here or
 *  recorded; the plane's answer, labelled, is the door's.
 *  @type {"readtranslate"} */
export const READ_TRANSLATE = "readtranslate";
/** What the plane's draft answer carries for its own use and never for the member: the grant (never answered), the
 *  switch and the grant's read log, and the conversation's usage and call count (counted to her day by the door). */
/** @type {readonly string[]} */
const DRAFT_INTERNAL = Object.freeze(["ok", "grant", "suggestions", "read", "usage", "calls"]);
/* `instance-setup` R65's and `membership` R109's limits on the two fields of the group's description. */
const FIELD_MAX = Object.freeze({ focus: 1000, purpose: 4000 });
/** The two fields of the group's description, in the order they are checked. @type {readonly ("focus" | "purpose")[]} */
const GROUP_FIELDS = ["focus", "purpose"];

/** Whether a store answer is the owner's "past every refusal" (`ASSISTANT_DRAFT_UNAVAILABLE`, under the store's
 *  `result`), so the door asks for the draft.
 *  @param {string} op @param {unknown} body the store's answer, as the door read it @returns {boolean} */
export function draftDue(op, body) {
  const r = isObj(body) ? body.result : null;
  /* (T46; K2953) the status report's owner answers its items past its own refusals, `ok: true`; a plan the viewer may
     not see is its refusal (`NO_SUCH_PLAN`), answered as given and nothing drafted */
  if (op === STATUS_REPORT_ASSIST)
    return isObj(r) && r.ok === true && isList(r.items) && r.items.length > 0;
  return DRAFT_OPS.includes(op) && isObj(r) && r.ok === false
    && (r.reason === "ASSISTANT_DRAFT_UNAVAILABLE" || r.code === "ASSISTANT_DRAFT_UNAVAILABLE");
}

/** What the door asks the object for, from the request's own body and the door's stamps: `told` is the administrator's
 *  `answers` or what the member typed, `act` and `field` the field helped, `firsthand` as the owner stated it.
 *  @param {string} op @param {unknown} asked the request's own body @param {DraftStamps} stamps @returns {DraftAsk} */
export function draftAsk(op, asked, { member, session, firsthand, pack, owner = null }) {
  /** @type {Fields} */
  const b = isObj(asked) && !isList(asked) ? asked : {};
  /* (T37) a translation's task is the owner's answer past its refusals (`instance-setup` R67: its `direction`, `language`
     and `words`, R68's shape), never the caller's own list; nothing else of the request is sent */
  /* (T46; N920) the status report's task: the plan and the items the owner answered, never the caller's own list */
  if (op === STATUS_REPORT_ASSIST) {
    /** @type {Fields} */
    const o = isObj(owner) ? owner : {};
    return { op: STATUS_REPORT_TASK, member, session, plan: typeof o.plan === "string" ? o.plan : null,
             items: isList(o.items) ? o.items : null };
  }
  if (op === TRANSLATION_DRAFT) {
    /** @type {Fields} */
    const o = isObj(owner) ? owner : {};
    return { op, member, session, pack, direction: o.direction ?? b.direction ?? null, language: o.language ?? b.language ?? null,
             words: isList(o.words) ? o.words : null };
  }
  return { op, member, session, pack,
           told: op === "writinghelp" ? b.told ?? null : b.answers ?? null,
           act: op === "writinghelp" ? b.op ?? null : null, field: op === "writinghelp" ? b.field ?? null : null,
           firsthand: op === "writinghelp" && firsthand === true };
}

/** The draft the object answered, checked and shaped: `{status, body}`. `drafted` is plane's answer (agent-worker's,
 *  with `grant`, `suggestions` and `read`, the strings the grant's read log holds). A refusal or an ending is answered
 *  as given; `grant` is never answered.
 *  `drafted` and the answer stay unstated here: the module's tests read the answer's `body.detail` as a string unchecked (draft.test.mjs), which a stated
 *  answer (a string only on the over-limit refusal) would refuse.
 *  @param {DraftAsk} ask @param {number} status the plane's answer's status @param {string} askedBy the asking viewer, for the label */
export function checkedDraft(ask, drafted, status, askedBy) {
  if (!drafted || typeof drafted !== "object" || drafted.ok !== true) {
    const { grant: _g, ...given } = drafted && typeof drafted === "object" ? drafted : {};
    return { status: status >= 400 ? status : 502, body: { ok: false, ...given } };
  }
  /* (T46; N897 (2); plane R40, agent-worker R79) a draft admitted on the test-instance exception carries `untested`,
     passed to the member as the plane answered it; one admitted by the bar carries none */
  const untested = untestedOf(drafted);
  /* (T46; N917, N920) a text check and a status report read nothing and are checked by no `checkDraft`: the labelled
     draft is answered as the plane's draft door gave it */
  if (ask.op === READ_TRANSLATE)
    return { status: 200, body: { ok: true, ...Object.fromEntries(Object.entries(drafted).filter(([k]) => !DRAFT_INTERNAL.includes(k))) } };
  if (ask.op === TEXT_CHECK || ask.op === STATUS_REPORT_TASK)
    return { status: 200, body: { ok: true, ...(ask.op === STATUS_REPORT_TASK ? { plan: ask.plan } : {}),
                                  draft: drafted.draft ?? null, label: drafted.label ?? null, ...untested } };
  const told = isList(ask.told) ? ask.told.map((a) => (isObj(a) ? a.text : a)) : ask.told;
  const opts = { told, readLog: Array.isArray(drafted.read) ? drafted.read : [], firsthand: ask.firsthand === true,
                 suggestions: drafted.suggestions === true, askedBy };
  const draft = drafted.draft && typeof drafted.draft === "object" ? drafted.draft : {};
  /** @param {unknown} code the refusal's code, where `checkDraft` names one */
  const refused = (code) => ({ status: 409, body: { ok: false, reason: code ?? "WRITING_HELP_FACT_ADDED" } });
  if (ask.op === "writinghelp") {
    const k = checkDraft(typeof draft.text === "string" ? draft.text : "", opts);
    if (!k || k.ok !== true) return refused(k?.code);
    return { status: 200, body: { ok: true, text: k.text, label: k.label, withheld: k.withheld, ...untested,
                                  note: word("draft.machine.label") } };
  }
  /** @type {GroupDraft} */
  const out = { ok: true, withheld: [] };
  for (const f of GROUP_FIELDS) {
    const k = checkDraft(typeof draft[f] === "string" ? draft[f] : "", opts);
    if (!k || k.ok !== true) return refused(k?.code);
    if ([...k.text].length > FIELD_MAX[f])
      return { status: 409, body: { ok: false, reason: "ASSISTANT_DRAFT_UNAVAILABLE",
                                    detail: localize("control-plane.draft.draft_over_limit",
                                                     "the draft's {field} is over its limit, so nothing was drafted and the fields are as they were.", { field: f }) } };
    out[f] = { text: k.text, label: k.label };
    out.withheld.push(...(k.withheld || []).map((x) => ({ field: f, ...x })));
  }
  /* the plane's label, where its answer carries one (`untestedOf` answers `{untested}` or nothing) */
  if (untested.untested !== undefined) out.untested = untested.untested;
  out.note = word("draft.machine.label.group");
  return { status: 200, body: out };
}

/** (T46; N897 (2)) `{untested}` when the plane's draft answer carries the label (an object, as `run-rules`' `untestedLabel`
 *  answers it), else nothing: a draft admitted by the bar carries none, and nothing is invented here.
 *  @param {unknown} drafted the plane's draft answer @returns {{untested?: object}} */
export function untestedOf(drafted) {
  const u = isObj(drafted) ? drafted.untested : undefined;
  return isObj(u) && !isList(u) ? { untested: u } : {};
}
