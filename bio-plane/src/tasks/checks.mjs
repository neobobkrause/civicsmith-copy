/* tasks' own refusal rows (requirements: `build/requirements/tasks.md`, R3, R4, R7), and the task grammar C-19.1 (R4).
 * DEC-49: every refusal this module answers carries its code, its row's check id and the member's translation, spread at
 * its site, so a surface shows the same sentence wherever the act is reached.
 *
 * Moved from `queue/checks.mjs` at the module's extraction (T16, N363; K6), each family under its own name (the DEC-49
 * guard and `ROW_CENSUS` read families by name) and each row with its check id and its words; only each row's `where`
 * names this module's file. `QUEUE_MACHINE_CHECKS` (C-32.10, C-32.11), `TASK_ACTOR_CHECKS` (C-76.1), and C-19.1
 * (`checkInboxGrammar`, the task grammar) with its refusal at the write, `QUEUE_INBOX_CHECKS` (C-19.2): this module
 * registers the one function with promotion (at the write, R4's `INBOX_REFUSED`) and with record-core's audit, and its
 * own drain runs it over every candidate task. */

import { isPublicHttpsLocator, ISO_TS_RE, BUNDLE_ID_RE, idPattern } from "../record-grammar/index.mjs";
import { word, localize } from '../setup-words/index.mjs';

/**
 * A refusal row of this module's families (DEC-49): its check id, the place in this module's code that raises it, and
 * the member's sentence.
 * @typedef {Readonly<{check: string, where: string, translation: string}>} CheckRow
 */
/**
 * The codes of this module's own C-138 family (R13–R15, R19, R20), each a member of `CHECK_REQUEST_CHECKS`.
 * @typedef {"MACHINE_CANNOT_CHECK" | "NO_SUCH_CHECK_TARGET" | "CHECK_NOT_AN_OWNER" | "CHECK_ADDRESS_ONE"
 *   | "CHECK_MEMBER_REFUSED" | "CHECK_NOTE_TOO_LONG" | "NO_SUCH_CHECK_REQUEST" | "CHECK_ALREADY_TAKEN" | "CHECK_NOT_YOURS"
 *   | "CHECK_VERDICT_UNKNOWN" | "CHECK_NO_REASON" | "CHECK_REASON_TOO_LONG" | "CHECK_ALREADY_RECORDED"
 *   | "CHECK_NOT_FORWARDED" | "CHECK_CLOSES_BY_RECORD" | "MACHINE_CANNOT_ASK_SIGN" | "SIGN_ALREADY_ASKED"
 *   | "MACHINE_CANNOT_DECIDE" | "TASK_NOT_AN_AUTHORITY_TASK"} CheckCode
 */
/**
 * C-138, one row for each code of `CheckCode`.
 * @typedef {Readonly<{MACHINE_CANNOT_CHECK: CheckRow, NO_SUCH_CHECK_TARGET: CheckRow, CHECK_NOT_AN_OWNER: CheckRow,
 *   CHECK_ADDRESS_ONE: CheckRow, CHECK_MEMBER_REFUSED: CheckRow, CHECK_NOTE_TOO_LONG: CheckRow,
 *   NO_SUCH_CHECK_REQUEST: CheckRow, CHECK_ALREADY_TAKEN: CheckRow, CHECK_NOT_YOURS: CheckRow,
 *   CHECK_VERDICT_UNKNOWN: CheckRow, CHECK_NO_REASON: CheckRow, CHECK_REASON_TOO_LONG: CheckRow,
 *   CHECK_ALREADY_RECORDED: CheckRow, CHECK_NOT_FORWARDED: CheckRow, CHECK_CLOSES_BY_RECORD: CheckRow,
 *   MACHINE_CANNOT_ASK_SIGN: CheckRow, SIGN_ALREADY_ASKED: CheckRow, MACHINE_CANNOT_DECIDE: CheckRow,
 *   TASK_NOT_AN_AUTHORITY_TASK: CheckRow}>} CheckRequestRows
 */
/**
 * What the task grammar reads (R4): the bundle's files by path, and, where it is asked (the audit, the drain), whether
 * a record id resolves in the store. The id is handed on as the file holds it.
 * @typedef {Object} InboxGrammarContext
 * @property {ReadonlyMap<string, string | Uint8Array>} files
 * @property {((id: unknown) => boolean) | undefined} [resolveTarget]
 */
/**
 * A C-19.1 finding, in the catalogue's shape.
 * @typedef {Object} InboxFinding
 * @property {string} check
 * @property {string} severity
 * @property {string} message
 * @property {true} [repairable]
 * @property {string[]} [repairs]
 */
/** `data/inbox.json` as read back, each member as the file holds it. @typedef {{readonly tasks?: unknown}} InboxFileDoc */
/**
 * One task of `data/inbox.json` as read back, each member as the file holds it.
 * @typedef {{readonly id?: unknown, readonly kind?: unknown, readonly subject?: unknown, readonly refers_to?: unknown,
 *   readonly locators?: unknown, readonly assignee?: unknown, readonly assignee_role?: unknown, readonly status?: unknown,
 *   readonly created?: unknown, readonly resolved_at?: unknown, readonly history?: unknown}} InboxFileTask
 */
/** A task's subject as read back. @typedef {{readonly text?: unknown, readonly description?: unknown}} InboxFileSubject */
/** One history entry as read back. @typedef {{readonly at?: unknown, readonly event?: unknown, readonly actor?: unknown}} InboxFileEvent */

/** @param {string} fn @param {string} region @returns {string} */
const at = (fn, region) => `src/tasks/index.mjs ${fn} > ${region}`;
/** A list of `data/inbox.json`, as read back, each item as the file holds it. @typedef {ReadonlyArray<unknown>} FileList */
/** A value of the file that is a list, as a list of what it holds. @param {unknown} v @returns {v is FileList} */
const isList = (v) => Array.isArray(v);

/* C-32.10, C-32.11 — the machine fence on the two task acts (REC-28 / D-151): a machine credential may surface a task
 * and route it at drain time, and may neither re-address nor close one. Checked by shape before the row is read. */
/** @type {Readonly<{MACHINE_CANNOT_FORWARD: CheckRow, MACHINE_CANNOT_RESOLVE: CheckRow}>} */
export const QUEUE_MACHINE_CHECKS = Object.freeze({
  MACHINE_CANNOT_FORWARD: Object.freeze({
    check: 'C-32.10',
    where: at("taskForward", "is-machine-forward"),
    translation: localize('tasks.checks.forwarding_hands_an_obligation_to', 'Forwarding hands an obligation to a named person, and deciding who is better placed to answer it is a judgement about people rather than about records. The credential that asked here is an automated one: it can surface the work and route it as it arrives, and cannot re-address it. Sign in to forward it.'),
  }),
  MACHINE_CANNOT_RESOLVE: Object.freeze({
    check: 'C-32.11',
    where: at("taskResolve", "is-machine-resolve"),
    translation: word('refusal.MACHINE_CANNOT_RESOLVE'),
  }),
});


/* D-126 / C-76 — THE TASK-ACTOR FENCE'S REFUSAL (REC-4): a member who is neither a task's assignee nor an administrator
 * may not resolve or forward it, unless it is `unassigned` (R3). A selection can meet it, so it carries its sentence.
 * The `detail` names who holds the task; the translation does not, because it is canned. Its code is its own,
 * `TASK_NOT_YOURS` (N382, K606), apart from intent's `NOT_YOURS` (C-111.15), so the control plane's door, which keys rows
 * by code, finds this row and not intent's. */
/** @type {Readonly<{TASK_NOT_YOURS: CheckRow}>} */
export const TASK_ACTOR_CHECKS = Object.freeze({
  TASK_NOT_YOURS: Object.freeze({
    check: 'C-76.1',
    where: at("#refuseNotYours", "is-task-actor-fence"),
    translation: word('refusal.TASK_NOT_YOURS'),
  }),
});

/* C-19.2 — the task grammar's refusal at the write (R4; N325): a promotion carrying a `data/inbox.json` whose C-19.1
 * grammar finds an error. New with C-19.1's move out of the catalogue (T14), beside monitoring's `GATHERING_REFUSED`
 * (its C-18.5 refusal), so the code has its translation (DEC-49). The `findings` beside it name each C-19.1 error. */
/** @type {Readonly<{INBOX_REFUSED: CheckRow}>} */
export const QUEUE_INBOX_CHECKS = Object.freeze({
  INBOX_REFUSED: Object.freeze({
    check: 'C-19.2',
    where: at("inboxCheck", "is-inbox-refused"),
    translation: word('refusal.INBOX_REFUSED'),
  }),
});

/* ---------------------------------------------------------------------------------------------------------------
 * C-19.1, the task grammar, moved from the catalogue (`checks/bio-checks.mjs`) with its comments (N325; R4).
 * --------------------------------------------------------------------------------------------------------------- */

/* The catalogue's finding shape (legacy-checks' private `f`), for the check that moved here. */
/** @param {string} check @param {string} severity @param {string} message @param {string[]} [repairs] @returns {InboxFinding} */
function f(check, severity, message, repairs) {
  /** @type {InboxFinding} */
  const out = { check, severity, message };
  if (repairs) { out.repairable = true; out.repairs = repairs; }
  return out;
}
/** @param {string | Uint8Array} v @returns {string} */
function asText(v) {
  if (typeof v === 'string') return v;
  return new TextDecoder().decode(v);
}

/* R12 (S0-11, B0.11; K1470): the task id's core is the one id table's (`idPattern('TASK')`, record-grammar R46, R47), never
   a pattern of this module's own; the slug after it keeps C-19.1's rule. The counter is four or more digits, so the
   10,000th task of a year is accepted and every id valid before T33 stays valid, with the same finding when it is not. */
const TASK_ID_CORE = idPattern('TASK');
/* record-grammar's one id table holds TASK, so this never throws; were its row ever gone, this module would fail to
   load, as it always has (`idPattern` answers null only for a prefix the table does not hold). */
if (!TASK_ID_CORE) throw new TypeError("record-grammar's id table holds no TASK row");
const TASK_ID_RE = new RegExp(`^${TASK_ID_CORE.source.slice(1, -1)}-[a-z0-9]+(-[a-z0-9]+)*$`);
/* R1 (T35; K1951, K1974): the one kind of capture's queue (its R15, R45) this module drains, and the one kind the grammar
   admits; capture's other kinds (`archive-unpack`) are not tasks. */
/** @type {"authority-undetermined"} */
export const TASK_EVENT_KIND = 'authority-undetermined';
/* Each list is compared with a value as the file holds it, so each is a list of values to compare with. */
/** @type {readonly unknown[]} */
const TASK_KIND_ENUM = [TASK_EVENT_KIND];
/** @type {readonly unknown[]} */
const TASK_ROLE_ENUM = ['project-manager', 'group-admin', 'member'];
/** @type {readonly unknown[]} */
const TASK_STATUS_ENUM = ['open', 'resolved', 'forwarded'];
/** @type {readonly unknown[]} */
const TASK_EVENT_ENUM = ['created', 'forwarded', 'resolved', 'folded', 'decided', 'resolved_undecided'];
const MEMBER_ID_RE = /^[a-z0-9][a-z0-9-]{1,40}$/;

/** C-19.1 (error): data/inbox.json task grammar (D-98, INBOX-GRAMMAR.md).
 *
 *  A SIBLING of C-18.5, not a new kind of thing. Bob's ruling puts an
 *  undetermined-authority capture in front of a member, and says the transport
 *  MIGHT ONE DAY BE EMAIL. That clause is the whole reason this is a grammar
 *  and not a table: an email renders in a client we do not control, where a
 *  plausible-looking instruction is exactly what phishing is. So the F5 split
 *  that governs the gathering queue governs this file unchanged: fields a
 *  member READS are length-bounded and newline-free so the exporter renders
 *  them as inert quoted data, and fields a MACHINE acts on are enum- or
 *  pattern-bounded so a malformed value is refused rather than obeyed.
 *
 *  Every bound below copies the C-18.5 pattern for the same kind of field
 *  rather than a similar one, and `refers_to` reuses BUNDLE_ID_RE, the C-1.2
 *  validator, rather than restating the canonical ID grammar. A second grammar
 *  pretending to be the same one is the mistake checkGatheringGrammar's own
 *  comment warns against.
 *
 *  Scoped by declared contract: enforced only where the file is present. One
 *  function at the three places it runs (R4): the promotion check, the audit
 *  check, and the drain's candidate task.
 *
 *  The file is this module's own (R4), read back and decoded here (R2); each value is tested as the file holds it, a
 *  pattern on its text (`String`, as `RegExp.test` reads it).
 *  @param {InboxGrammarContext} ctx
 *  @param {InboxFinding[]} findings each error found is appended
 *  @returns {void} */
export function checkInboxGrammar(ctx, findings) {
  const raw = ctx.files.get('data/inbox.json');
  if (!raw) return;
  /** @type {unknown} */
  let g;
  try { g = JSON.parse(asText(raw)); } catch { return; } // C-14.3 reports
  if (typeof g !== 'object' || g === null || Array.isArray(g)) {
    findings.push(f('C-19.1', 'error', 'data/inbox.json must be a JSON object'));
    return;
  }
  const doc = /** @type {InboxFileDoc} */ (g);
  const tasks = isList(doc.tasks) ? doc.tasks : null;
  if (doc.tasks !== undefined && !tasks) {
    findings.push(f('C-19.1', 'error', 'inbox.json tasks must be an array'));
    return;
  }
  /** @type {Set<unknown>} */
  const seen = new Set();
  const list = tasks || [];
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (typeof item !== 'object' || item === null) { findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}] is not an object`)); continue; }
    const tk = /** @type {InboxFileTask} */ (item);

    if (!TASK_ID_RE.test(String(tk.id || ''))) findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].id '${tk.id}' does not match the TASK grammar`));
    else if (seen.has(tk.id)) findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}] repeats id '${tk.id}'`));
    else seen.add(tk.id);

    if (!TASK_KIND_ENUM.includes(tk.kind)) findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].kind '${tk.kind}' must be one of: ${TASK_KIND_ENUM.join(', ')}`));

    /* The two fields a member actually reads. Bounded exactly as C-18.5 bounds
       target.text and target.description, character for character. */
    const sub = tk.subject;
    if (!sub || typeof sub !== 'object') findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}] missing subject block`));
    else {
      const s = /** @type {InboxFileSubject} */ (sub);
      if (typeof s.text !== 'string' || s.text.length === 0 || s.text.length > 200 || /[\r\n]/.test(s.text)) {
        findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].subject.text must be a nonempty single-line string under 200 chars`));
      }
      if (s.description !== undefined && (typeof s.description !== 'string' || s.description.length > 2000)) {
        findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].subject.description must be a string under 2000 chars`));
      }
    }

    /* The task points AT a bundle, so this is the canonical ID grammar and not
       a locator. A substrate path here would be the C-6.1 mistake. */
    if (!BUNDLE_ID_RE.test(String(tk.refers_to || ''))) {
      findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].refers_to '${String(tk.refers_to).slice(0, 40)}' is not a canonical record ID`));
    } else if (ctx.resolveTarget && !ctx.resolveTarget(tk.refers_to)) {
      findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].refers_to '${tk.refers_to}' does not resolve in the store`,
        ['re-point the task at the successor record', 'resolve the task with a reason if its subject is gone']));
    }

    if (tk.locators !== undefined) {
      if (!isList(tk.locators)) findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].locators must be an array`));
      else for (let L = 0; L < tk.locators.length; L++) {
        if (!isPublicHttpsLocator(tk.locators[L])) findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].locators[${L}] '${String(tk.locators[L]).slice(0, 40)}' is not an https public-host locator`));
      }
    }

    if (tk.assignee !== 'unassigned' && !MEMBER_ID_RE.test(String(tk.assignee || ''))) {
      findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].assignee '${tk.assignee}' must be a member_id or the literal 'unassigned'`));
    }
    if (!TASK_ROLE_ENUM.includes(tk.assignee_role)) findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].assignee_role '${tk.assignee_role}' must be one of: ${TASK_ROLE_ENUM.join(', ')}`));
    if (!TASK_STATUS_ENUM.includes(tk.status)) findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].status '${tk.status}' must be one of: ${TASK_STATUS_ENUM.join(', ')}`));

    if (!ISO_TS_RE.test(String(tk.created || ''))) findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].created must be an ISO 8601 UTC instant`));
    if (tk.resolved_at !== undefined && tk.resolved_at !== null && !ISO_TS_RE.test(String(tk.resolved_at))) {
      findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].resolved_at must be an ISO 8601 UTC instant`));
    }
    /* A resolved task without the instant it resolved at is a status nobody can
       audit, which is the same class of defect as a clock entry silently past
       due (C-11.1). */
    if (tk.status === 'resolved' && !ISO_TS_RE.test(String(tk.resolved_at || ''))) {
      findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}] is resolved but carries no resolved_at instant`));
    }

    /* Append-only, and shaped exactly like a member_expertise row: what
       happened, who did it, when. Who a task was taken FROM is as much a fact
       as who holds it now, so a forward ADDS here and never rewrites. */
    const hist = tk.history;
    if (!isList(hist) || hist.length === 0) {
      findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].history must be a nonempty append-only array`));
    } else {
      /* the last instant read, as the file holds it; two instants are compared as text, as `<` compares them */
      /** @type {unknown} */
      let prev = '';
      for (let h = 0; h < hist.length; h++) {
        const entry = hist[h];
        if (typeof entry !== 'object' || entry === null) { findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].history[${h}] is not an object`)); continue; }
        const e = /** @type {InboxFileEvent} */ (entry);
        if (!ISO_TS_RE.test(String(e.at || ''))) findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].history[${h}].at must be an ISO 8601 UTC instant`));
        else { if (prev && String(e.at) < String(prev)) findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].history[${h}] is out of chronological order`)); prev = e.at; }
        if (!TASK_EVENT_ENUM.includes(e.event)) findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].history[${h}].event '${e.event}' must be one of: ${TASK_EVENT_ENUM.join(', ')}`));
        /* The actor is a name a member reads beside an event, so it is bounded
           like one rather than left free. */
        if (typeof e.actor !== 'string' || e.actor.length === 0 || e.actor.length > 64 || /[\r\n]/.test(e.actor)) {
          findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].history[${h}].actor must be a nonempty single-line string under 64 chars`));
        }
      }
      /* a first entry that is no object has no `event` */
      const first = hist[0];
      if (first && (typeof first !== 'object' || /** @type {InboxFileEvent} */ (first).event !== 'created')) {
        findings.push(f('C-19.1', 'error', `inbox.json tasks[${i}].history does not begin with its creation`));
      }
    }
  }
}

/* ---------------------------------------------------------------------------------------------------------------
 * C-138 — "Ask for a check" (T34, N557; DEC-135, Bob's; R3, R13–R17). This module's own family (R17): each refusal the
 * five check acts answer, and the two R3 adds to the task acts, with its code, its row and the member's sentence (DEC-49).
 * `EXPERTISE_NO_LABEL` is membership's row (its R21, R106), answered as membership gives it, so it has none here.
 * (T47; DEC-207 (8)) R19's "Ask an owner to sign" adds its two refusals of its own here, C-138.16 and C-138.17.
 * `NO_SUCH_CASE_EDITION` has no row: it is publication's answer under that code too, and a row keyed by it would put
 * this act's sentence on publication's answers wherever a door finds rows by code (N382's hazard).
 * --------------------------------------------------------------------------------------------------------------- */
/** @param {number} n @param {string} fn @param {string} region @param {string} translation @returns {CheckRow} */
const checkRow = (n, fn, region, translation) => Object.freeze({ check: `C-138.${n}`, where: at(fn, region), translation });

/** @type {CheckRequestRows} */
export const CHECK_REQUEST_CHECKS = Object.freeze({
  MACHINE_CANNOT_CHECK: checkRow(1, "#refuseMachineCheck", "is-machine-check",
    word('refusal.MACHINE_CANNOT_CHECK')),
  NO_SUCH_CHECK_TARGET: checkRow(2, "checkRequest", "is-check-target",
    word('refusal.NO_SUCH_CHECK_TARGET')),
  CHECK_NOT_AN_OWNER: checkRow(3, "checkRequest", "is-check-owner",
    word('refusal.CHECK_NOT_AN_OWNER')),
  CHECK_ADDRESS_ONE: checkRow(4, "checkRequest", "is-check-address",
    word('refusal.CHECK_ADDRESS_ONE')),
  CHECK_MEMBER_REFUSED: checkRow(5, "checkRequest", "is-check-member",
    word('refusal.CHECK_MEMBER_REFUSED')),
  CHECK_NOTE_TOO_LONG: checkRow(6, "checkRequest", "is-check-note",
    word('refusal.CHECK_NOTE_TOO_LONG')),
  NO_SUCH_CHECK_REQUEST: checkRow(7, "#requestFor", "is-check-request",
    word('refusal.NO_SUCH_CHECK_REQUEST')),
  CHECK_ALREADY_TAKEN: checkRow(8, "checkTake", "is-check-taken",
    word('refusal.CHECK_ALREADY_TAKEN')),
  CHECK_NOT_YOURS: checkRow(9, "checkRecord", "is-check-taker",
    word('refusal.CHECK_NOT_YOURS')),
  CHECK_VERDICT_UNKNOWN: checkRow(10, "checkRecord", "is-check-verdict",
    word('refusal.CHECK_VERDICT_UNKNOWN')),
  CHECK_NO_REASON: checkRow(11, "checkRecord", "is-check-reason",
    word('refusal.CHECK_NO_REASON')),
  CHECK_REASON_TOO_LONG: checkRow(12, "checkRecord", "is-check-reason-length",
    word('refusal.CHECK_REASON_TOO_LONG')),
  CHECK_ALREADY_RECORDED: checkRow(13, "checkRecord", "is-check-recorded",
    word('refusal.CHECK_ALREADY_RECORDED')),
  CHECK_NOT_FORWARDED: checkRow(14, "taskForward", "is-check-not-forwarded",
    word('refusal.CHECK_NOT_FORWARDED')),
  CHECK_CLOSES_BY_RECORD: checkRow(15, "taskResolve", "is-check-closes-by-record",
    word('refusal.CHECK_CLOSES_BY_RECORD')),
  MACHINE_CANNOT_ASK_SIGN: checkRow(16, "signRequest", "is-machine-sign",
    word('refusal.MACHINE_CANNOT_ASK_SIGN')),
  SIGN_ALREADY_ASKED: checkRow(17, "signRequest", "is-sign-asked",
    word('refusal.SIGN_ALREADY_ASKED')),
  /* (T51; K4169, UC-046; R20) Deciding an authority task adds two refusals of its own. The others it answers are R3's
     (`NO_ACTOR`, `NO_SUCH_TASK`, `TASK_NOT_YOURS`) and provenance's `declareAuthority`, carried with their own rows. */
  MACHINE_CANNOT_DECIDE: checkRow(18, "taskDecide", "is-machine-decide",
    localize('tasks.checks.machine_cannot_decide', 'Deciding who issued a document says what the record stands on, and that is a named member\'s judgement. The credential that asked here is an automated one: it can surface the question and prepare what is needed to answer it, and cannot answer it. Sign in as a member to decide.')),
  TASK_NOT_AN_AUTHORITY_TASK: checkRow(19, "taskDecide", "is-authority-task",
    localize('tasks.checks.task_not_an_authority_task', 'That task is not a question about who issued a document, so it has no decision to record. Open the task and use the action it offers. Nothing was changed.')),
});
