/* member-roster — who the members are and what each may do: the founder, administrators and their votes, invitations and
 * enrolment, the two doors, handles, capabilities, expertise, the hosting-access record, the group's settings and
 * description, the Home mark, the viewer's spelling, the one list of module order, and the refusals and listener slots
 * every later module registers through. It reads no bundle and no project.
 *
 * Requirements: build/requirements/member-roster.md (R1–R75). A new module, split by copy from `membership` at T51
 * (T51-145; K624, K657, K1043, K3268, K3946; the split map is build/extraction/membership-split-T51.md). The code and the
 * comments are `membership`'s, moved as they stood: a requirement id a comment cites without a module's name is the id
 * `membership` held (the requirements file maps each old id to its new one, "was membership R<old>"). Until
 * `membership`'s CR-4 swaps it in, nothing composes this module: its refusal rows are not exported from here and not
 * registered with the row census (one code, one site: R68), and its tables are not declared with record-core (R55, R66).
 *
 * SHAPE (K61). `membersOf(ctx)` answers the one instance for a Durable Object's storage, over `ctx.storage.sql` and
 * nothing else (R74); it reaches no record-core, reads no `bundles` table and no project table, and `memberList` is given
 * the projects of a member by its caller (R71). The tables, the exempt list and the declared rows it owns are exported
 * from `schema.mjs`, for the composition that declares them.
 */
import { MACHINE_CLASS_PREFIX, MACHINE_STAMP_PREFIXES, sha256HexSync } from "../record-grammar/index.mjs";
import { MEMBER_SCHEMA, MEMBER_ADDITIVE_COLUMNS } from "./schema.mjs";
export { MEMBER_SCHEMA, MEMBER_ADDITIVE_COLUMNS, MEMBER_EXEMPT_TABLES, MEMBER_DECLARED_TABLES } from "./schema.mjs";
import { MEMBER_ROSTER_ROWS } from "./checks.mjs";
/** @import { CustodialChecksRows, MembershipChecksRows, MemberIdChecksRows } from "./checks.mjs" */
const { MEMBERSHIP_CHECKS, MEMBER_ID_CHECKS, CUSTODIAL_CHECKS } = MEMBER_ROSTER_ROWS;
import { keyed, rowKey, SENTENCE_KEYS } from "./words.mjs";
import { MODULE_IDS } from "./order.mjs";
import { word, localize } from "../setup-words/index.mjs";

/**
 * @typedef {Object} RefusalFields the fields every refusal this module answers carries
 * @property {false} ok
 * @property {string} reason the refusal's code
 * @property {string} [code] the same code, where the refusal carries its row (DEC-49)
 * @property {string} [check] its row's check id, such as `C-96.1`
 * @property {string} [translation] its row's member-facing words (R70)
 * @property {string} [detail] one fixed sentence saying why
 */
/**
 * @typedef {RefusalFields & Object<string, unknown>} Refusal an answer that refuses; the fields a refusal names beside its own
 *   (`have`, `awaiting`, `memberId`, `dailyCap` and the like) are the caller's to read by its code
 * @bound a refusal writes nothing, unless its code says what was recorded (CONSENSUS_REQUIRED records the endorsement, VOTES_SHORT the vote)
 */
/**
 * @typedef {Object} NotAnAdminFields the one answer to a caller who is not an administrator where the act is one (R28)
 * @property {false} ok
 * @property {"NOT_AN_ADMIN"} reason
 * @property {"NOT_AN_ADMIN"} code
 * @property {string} check C-96.1
 * @property {string} translation the row's words
 * @property {unknown} by the stamped caller as given, null when none
 * @property {string} detail one fixed sentence naming the act; nothing was changed
 * @property {string} [remedy] the caller's one fixed sentence of what to do next or instead, when it gave one
 * @property {string} [message] the translation, a space, then the remedy; present exactly when `remedy` is
 * @bound `extra`'s fields sit beside these and never replace one of them
 */
/** @typedef {NotAnAdminFields & Object<string, unknown>} NotAnAdmin */
/**
 * @typedef {Object} NoSuchMemberFields the one answer to an id no member answers to (R49)
 * @property {false} ok
 * @property {"NO_SUCH_MEMBER"} reason
 * @property {"NO_SUCH_MEMBER"} code
 * @property {string} check C-96.47
 * @property {string} translation the row's words
 * @property {string | null} member the id as asked, as a string, null when none
 * @property {string} detail one fixed sentence; nothing was changed
 * @bound member: at most 200 characters; `extra`'s fields sit beside these and never replace one of them
 */
/** @typedef {NoSuchMemberFields & Object<string, unknown>} NoSuchMember */
/**
 * @typedef {Object} ListenerRefusedFields a registration refused (R26)
 * @property {false} ok
 * @property {"LISTENER_MALFORMED" | "LISTENER_DECLARED"} reason
 * @property {"LISTENER_MALFORMED" | "LISTENER_DECLARED"} code
 * @property {string} detail one sentence saying why
 * @property {string | null} [module] LISTENER_DECLARED only: the module already holding the slot, null when it named none
 * @property {string} check C-102.11 or C-102.12
 * @property {string} translation the row's words
 * @bound `extra`'s fields (the caller's own, such as the `event` or `kind` its slot is keyed by) sit beside these and never replace one of them
 */
/** @typedef {ListenerRefusedFields & Object<string, unknown>} ListenerRefused */
/**
 * @typedef {Object} RegisteredFields a listener or slot registered
 * @property {true} ok
 * @property {unknown} module the module named
 */
/** @typedef {RegisteredFields & Object<string, unknown>} Registered a record; a field it does not name reads as absent */

/* R70: every key this module reads, each held by `setup-words` (`hasWord`): its rows' (`refusal.<CODE>`, or the key
   `words.mjs` names) and the sentences it answers beside them. */
/** @type {readonly string[]} every key this module reads, each once (R70) */
export const WORD_KEYS = Object.freeze([...new Set([
  ...[MEMBERSHIP_CHECKS, MEMBER_ID_CHECKS, CUSTODIAL_CHECKS].flatMap((table) => Object.keys(table).map(rowKey)),
  ...SENTENCE_KEYS])]);

/* The founder's internal member id (R29's list, R23): exported for a caller that must name her (N1067). */
/** @type {"admin"} the founder's internal member id, the handle of no one (R57) */
export const ROOT_ADMIN = "admin";

/* R73 (T51; K624; split map §3 seam 3). THE SPELLING OF A VIEWER, as pure functions with no table read: nothing is
   trimmed or case-folded. The pattern is the one `membership`'s `viewerPredicate` holds (R43): a machine credential
   (`MACHINE_CLASS_PREFIX` and exactly admin, member, probe, daemon or ai), `member:<id>` (1 to 128 of letters, digits,
   `.`, `_`, `:`, `-`) and the founder's bare `admin`. */
const CLS = MACHINE_CLASS_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const VIEWER = new RegExp(`^(${CLS}(admin|member|probe|daemon|ai)|member:([A-Za-z0-9._:-]{1,128})|admin)$`);
const CARRIED = /^(member:[A-Za-z0-9._:-]{1,128}|admin)@([\s\S]+)$/;

/**
 * R73: the viewer without the project it carries: who is asking, as distinct from what the project reaches. Nothing is
 * trimmed or case-folded; writes nothing and never throws.
 * @template T
 * @param {T} viewer the stamped viewer
 * @returns {string | T} the part before the `@` of `member:<id>@<project>` or `admin@<project>` (a string); any other
 *   `viewer` as given
 */
export function baseViewer(viewer) {
  const m = typeof viewer === "string" ? CARRIED.exec(viewer) : null;
  /* the first group always takes part in a match, so `m?.[1]` is a string exactly when `m` is not null */
  return m?.[1] ?? viewer;
}

/**
 * R73: the project a viewer carries (`member:<id>@<project>`, `admin@<project>`), or null. Writes nothing and never throws.
 * @param {unknown} viewer the stamped viewer
 * @returns {string | null} the text after the first `@`, or null for any other spelling
 * @bound result: one or more characters when not null; `<id>` is 1 to 128 of letters, digits, `.`, `_`, `:` and `-`
 */
export function carriedProject(viewer) {
  const m = typeof viewer === "string" ? CARRIED.exec(viewer) : null;
  /* the second group always takes part in a match, so `m?.[2]` is a string exactly when `m` is not null */
  return m?.[2] ?? null;
}

/**
 * R73: the member id a viewer spelling names: `identity` is read when it is a non-empty string, else `viewer`; the id in
 * `member:<id>` (with or without a carried project), so `member:admin` answers `admin`; null for the founder's bare
 * spelling, for a machine credential and for any other spelling. Nothing is trimmed or case-folded; never throws.
 * @param {unknown} viewer the stamped viewer
 * @param {unknown} [identity] a stamped identity, read in place of `viewer` when it is a non-empty string
 * @returns {string | null}
 * @bound result: 1 to 128 of letters, digits, `.`, `_`, `:` and `-` when not null
 */
export function viewerMember(viewer, identity = null) {
  const asked = typeof identity === "string" && identity !== "" ? identity : viewer;
  if (typeof asked !== "string") return null;
  const m = VIEWER.exec(baseViewer(asked));
  return m ? m[3] || null : null;
}

/* Whether the spelling is one this module recognises at all (what `membership`'s gate calls anything but DENY). */
/**
 * R73: whether `v` is a viewer spelling this module recognises.
 * @param {unknown} v the stamped viewer
 * @returns {boolean}
 */
const viewerKnown = (v) => typeof v === "string" && VIEWER.test(baseViewer(v));


/** @typedef {Object<string, unknown>} Fields a value read field by field, each field as unknown until the code checks it */

/**
 * Whether `v` is an object that is not a list: a record whose fields are read one by one, each as unknown.
 * @param {unknown} v
 * @returns {v is Fields}
 */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Whether `v` is a list (`Array.isArray`), whose entries are read one by one, each as unknown.
 * @param {unknown} v
 * @returns {v is unknown[]}
 */
const isList = (v) => Array.isArray(v);

/**
 * Whether `v` is neither null nor undefined: a value whose fields can be read, as JavaScript reads them (a primitive's
 * from its prototype), each as unknown.
 * @param {unknown} v
 * @returns {v is Fields}
 */
const readable = (v) => v !== null && v !== undefined;

/**
 * The object `Object.fromEntries` makes of these entries: each set, in order, as a field of its own, so a name such as
 * `__proto__` is a field like any other.
 * @param {[string, unknown][]} entries
 * @returns {Object<string, unknown>}
 */
function fieldsOf(entries) {
  /** @type {Object<string, unknown>} */
  const fields = {};
  for (const [k, v] of entries) Object.defineProperty(fields, k, { value: v, writable: true, enumerable: true, configurable: true });
  return fields;
}


/* R84 (N324, K275, K403; N327, DEC-83). THE ONE ANSWER TO ONE CONDITION: the stamped caller `by` is not an administrator
   (R64) where the act is an administrator's. Every act refusing that condition answers through here (R6, R7, R9, R10,
   R11, R12, R20, R22 and R75, `project-roster` R5; T34's R98–R100, R102, R103, R107 and R109; credentials' R6, R7 and R13; monitoring's R30, intent's R9, bias's R11), so
   `NOT_AN_ADMIN` is minted at one site and its one row is this module's (C-96.1). Who is admitted stays each act's own
   rule; this only answers the refusal. `act` is the caller's fixed phrase for its act, never a request's words; the
   detail is one fixed sentence around it. `extra` adds a caller's own fields beside these and never replaces one of them. An act with a
   next step or an alternative passes it as `extra.remedy`, one fixed sentence: the answer keeps it as `remedy`, and its
   member-facing `message` is the row's translation, a space, then the remedy (DEC-83: the standard sentence first, then
   what to do next or instead). `message` is this function's own, never a caller's; with no remedy there is none.
   Writes nothing and never throws. */
const NOT_AN_ADMIN_FIXED = new Set(["ok", "reason", "code", "check", "translation", "by", "detail", "message"]);
/**
 * R28: the one NOT_AN_ADMIN refusal. Writes nothing and never throws.
 * @param {unknown} by the stamped caller
 * @param {unknown} act the caller's fixed phrase for its act; anything but a non-empty string reads as "this act"
 * @param {unknown} [extra] the caller's own fields; a `remedy` that is a non-empty string becomes `remedy` and `message`
 * @returns {NotAnAdmin}
 * @bound act: trimmed and kept to 120 characters; remedy: trimmed and kept to 400 characters
 */
export function notAnAdmin(by, act, extra = null) {
  /** @type {[string, unknown][]} */
  let own = [];
  try {
    if (isObj(extra))
      own = Object.entries(extra).filter(([k]) => !NOT_AN_ADMIN_FIXED.has(k));
  } catch { own = []; }
  /* A remedy is a sentence: anything else a caller passes under the name adds nothing. */
  const given = own.find(([k]) => k === "remedy");
  const remedy = given && typeof given[1] === "string" && given[1].trim() ? given[1].trim().slice(0, 400) : null;
  own = own.filter(([k]) => k !== "remedy");
  const what = typeof act === "string" && act.trim() ? act.trim().slice(0, 120) : "this act";
  /* DEC-49 REGION is-custodial-admin */
  const row = MEMBERSHIP_CHECKS.NOT_AN_ADMIN;
  return { ok: false, reason: "NOT_AN_ADMIN", code: "NOT_AN_ADMIN", check: row.check, translation: row.translation,
           by: by ?? null, ...fieldsOf(own),
           ...(remedy ? { remedy, message: `${row.translation} ${remedy}` } : {}),
           detail: localize("membership.index.what_is_an_administrators_act", "{what} is an administrator's act (Membership Architecture v2 §4.9), and your team's Civicsmith takes who is asking from the signed-in session rather than from the caller. This caller is not one of the active administrators. Nothing was changed.", { what: String(what) }) };
  /* END DEC-49 REGION is-custodial-admin */
}


/* N793 (K231; T38-4). THE ONE ANSWER TO ONE CONDITION: no member answers to the id (or name) a caller was given. This
   module owns `members`, so `NO_SUCH_MEMBER` is minted here alone and its one row is this module's (C-96.47; K2279); every act
   of any module refusing that condition answers through here (this module's eight; credentials, tasks,
   instance-setup and control-plane in their own jobs; `setup-page` retired at T48). `member` is the id as asked (null when none); the detail is one
   fixed sentence, the same for every caller. `extra` adds a caller's own fields beside these and never replaces one of
   them. Writes nothing and never throws. */
const NO_SUCH_MEMBER_DETAIL = localize("membership.index.no_member_of_your_team", "no member of your team answers to that id here. Nothing was changed.");
const NO_SUCH_MEMBER_FIXED = new Set(["ok", "reason", "code", "check", "translation", "member", "detail"]);
/**
 * R49: the one NO_SUCH_MEMBER refusal. Writes nothing and never throws.
 * @param {unknown} memberId the id asked
 * @param {unknown} [extra] the caller's own fields
 * @returns {NoSuchMember}
 */
export function noSuchMember(memberId, extra = null) {
  /** @type {[string, unknown][]} */
  let own = [];
  try {
    if (isObj(extra))
      own = Object.entries(extra).filter(([k]) => !NO_SUCH_MEMBER_FIXED.has(k));
  } catch { own = []; }
  /** @type {string | null} */
  let member = null;
  try { member = memberId === null || memberId === undefined ? null : String(memberId).slice(0, 200); } catch { member = null; }
  /* DEC-49 REGION is-no-such-member */
  const row = MEMBERSHIP_CHECKS.NO_SUCH_MEMBER;
  return { ok: false, reason: "NO_SUCH_MEMBER", code: "NO_SUCH_MEMBER", check: row.check,
           translation: row.translation, member, ...fieldsOf(own), detail: NO_SUCH_MEMBER_DETAIL };
  /* END DEC-49 REGION is-no-such-member */
}



/* R83, R146 (K289; N1115, N1171; K657, K3268): the modules' total order, `build/modules.json`'s ids in the file's order
   (which is its layer order, K270). Product code cannot read `build/` at run time, so the list is made from the file at
   build: `order.mjs` is written by `order-build.mjs` (its `--check` finds it stale), never by hand, so a module added,
   moved or dropped in the file changes the list with no edit here. `moduleOrderFrom(modules)` answers the frozen list for a
   parsed copy of the file (a test hands it a changed one), and `MODULE_ORDER`, the one list every module orders its
   listeners by (this module's R79; promotion, provenance and the later modules import it), is its answer for the file
   itself. A module the file lists before its job has built it is in the list in its place all the same; which are not yet
   built is the file's to say (those without `paths`), never this module's. */
/**
 * R61: the frozen list of module ids a parsed copy of the module file names, in its order, each once.
 * @param {unknown} modules the parsed file: a list of `{id}`, or an object whose `modules` is one; anything else reads as none
 * @returns {readonly string[]}
 * @bound an entry that is not an object with a non-empty string `id` is skipped; a repeated id is kept at its first place
 */
export function moduleOrderFrom(modules) {
  const list = isList(modules) ? modules : isObj(modules) && isList(modules.modules) ? modules.modules : [];
  /** @type {string[]} */
  const ids = [];
  for (const m of list) if (isObj(m) && typeof m.id === "string" && m.id && !ids.includes(m.id)) ids.push(m.id);
  return Object.freeze(ids);
}
/** @type {readonly string[]} the modules' total order, the one list every module orders its listeners by (R25, R61) */
export const MODULE_ORDER = moduleOrderFrom(MODULE_IDS.map((id) => ({ id })));

const LISTENER_REFUSAL_FIELDS = new Set(["ok", "reason", "code", "detail", "module", "check", "translation"]);

/** R81 (N202, K231, K285; moved from promotion's R49, membership being the earliest module that registers listeners,
 *  K275): the one site that mints LISTENER_MALFORMED and LISTENER_DECLARED. Every registration of a listener asks it
 *  before recording the registration: this module's (R79), promotion's (through its R49) and every later module's.
 *  `held` is what the caller already holds for the slot: a list of `{module}`, or, for a slot that takes one
 *  registration whoever makes it, that one registration or null. Answers the refusal, with `extra` (the caller's own
 *  fields) beside its own and never replacing them, and its row's `check` and `translation` (this module's C-102.11
 *  and C-102.12, N128); else null. Writes nothing and never throws. (Promotion's built text, moved as it was, K285.) */
/**
 * @param {unknown} held the registrations the caller already holds for the slot: a list of `{module}`, or that one registration
 *   (an object with `module`) or null for a slot that takes one
 * @param {unknown} module the registering module's name
 * @param {unknown} fn the listener
 * @param {unknown} [extra] the caller's own fields, set beside the refusal's
 * @returns {ListenerRefused | null} null when the registration may be recorded
 */
export function listenerRefusal(held, module, fn, extra) {
  /**
   * The refusal for `code`, its row's fields and `fields` beside the caller's own.
   * @param {"LISTENER_MALFORMED" | "LISTENER_DECLARED"} code
   * @param {string} detail
   * @param {{module?: string | null}} fields
   * @returns {ListenerRefused}
   */
  const refuse = (code, detail, fields) => {
    const row = MEMBERSHIP_CHECKS[code];
    /* The refusal's own fields, its row's `check` and `translation` among them, are never the caller's. */
    /** @type {Object<string, unknown>} */
    let own = {};
    try {
      if (isObj(extra)) own = fieldsOf(Object.entries(extra).filter(([k]) => !LISTENER_REFUSAL_FIELDS.has(k)));
    } catch { own = {}; }
    return { ...own, ok: false, reason: code, code, detail, ...fields, check: row.check, translation: row.translation };
  };
  /* DEC-49 REGION is-listener-registration */
  /* Each code is written once (one site per code, K275), and every branch below answers through these two. */
  /** @param {string} detail @returns {ListenerRefused} */
  const malformed = (detail) => refuse("LISTENER_MALFORMED", detail, {});
  /** @param {string} detail @param {string | null} holder @returns {ListenerRefused} */
  const declared = (detail, holder) => refuse("LISTENER_DECLARED", detail, { module: holder });
  try {
    if (typeof module !== "string" || !module || typeof fn !== "function")
      return malformed(localize("member-roster.index.a_listener_names_the_module", "a listener names the module that registers it and its function"));
    if (isList(held)) {
      if (held.some((h) => isObj(h) && h.module === module))
        return declared(localize("member-roster.index.module_has_already_registered_its_listener", "{module} has already registered its listener", { module: String(module) }), module);
      return null;
    }
    if (isObj(held)) {
      const holder = typeof held.module === "string" ? held.module : null;
      return declared(holder
        ? localize("member-roster.index.this_listener_is_already_registered_by", "this listener is already registered by {holder}, and it takes one registration", { holder: String(holder) })
        : localize("member-roster.index.this_listener_is_already_registered", "this listener is already registered, and it takes one registration"), holder);
    }
    return null;
  } catch (e) {
    return malformed(localize("member-roster.index.the_registration_could_not_be_read", "the registration could not be read: {reason}", { reason: String(String(e && readable(e) && e.message ? e.message : e).slice(0, 200)) }));
  }
  /* END DEC-49 REGION is-listener-registration */
}


/**
 * @typedef {Object} Sql the store's SQL door, `ctx.storage.sql` (R74)
 * @property {(query: string, ...bindings: unknown[]) => Iterable<unknown, undefined, undefined>} exec runs one statement, answering its rows, each as the store holds it
 */
/**
 * @typedef {Object} Row a row of this module's store as a statement answers it: each column as the schema stores it
 *   (`schema.mjs`), and each name a statement gives a computed column (`n`, `x`, `h`, `by`, `invite_pending`). A
 *   statement answers only the columns it names, and the code reads only those.
 * @property {string} member_id
 * @property {string} cover
 * @property {string | null} handle
 * @property {string} role
 * @property {string} status
 * @property {string | null} invite_hash
 * @property {string | null} capabilities members: a JSON list, null when never set; join_doors: a JSON list
 * @property {string} created
 * @property {string} updated
 * @property {string | null} status_by
 * @property {string | null} status_at
 * @property {string | null} invited_by
 * @property {number} pairing_published
 * @property {string | null} invite_expires
 * @property {number | null} invite_days
 * @property {string | null} invite_withdrawn
 * @property {string | null} door members: the door that made the member; join_doors: `website` or `join link`
 * @property {string | null} approved_by
 * @property {number} seq
 * @property {string} label
 * @property {string} event
 * @property {string} actor
 * @property {string | null} reason
 * @property {string} kind
 * @property {string} target
 * @property {string} voter
 * @property {string} holders
 * @property {string | null} note
 * @property {string} recorded_by
 * @property {string} at
 * @property {string} door_id
 * @property {string | null} secret_hash
 * @property {number} daily_cap
 * @property {number} expires_days
 * @property {string} set_by
 * @property {string} kinds
 * @property {string | null} other_kind
 * @property {string | null} focus
 * @property {string | null} purpose
 * @property {string} visibility
 * @property {string} from_handle
 * @property {string} to_handle
 * @property {string} key
 * @property {number} win
 * @property {number} count
 * @property {number} id
 * @property {string} choice
 * @property {string} name PRAGMA table_info's column name
 * @property {number} n a count
 * @property {number} x a constant 1, read for presence
 * @property {string} h a handle
 * @property {string} by
 * @property {number} invite_pending
 */
/**
 * @typedef {Object} ReservedIdFindingFields the audit's finding for the reserved id (split map seam 1)
 * @property {"admin"} reservedId
 * @property {boolean} held whether a members row holds the id `admin`
 * @property {string | null} role that row's role, null when none is held
 * @property {string | null} status that row's status, null when none is held
 * @property {string} check C-55.1
 * @property {string} says the finding's words
 */
/** @typedef {ReservedIdFindingFields} ReservedIdFinding exactly these fields */
/**
 * @typedef {Object} MemberFactsFields a member's standing as later modules read it (R24, R76)
 * @property {string | null} cover null for the founder
 * @property {string | null} handle null when none is held
 * @property {string} role `admin` or `member`
 * @property {string} status `proposed`, `invited`, `active` or `revoked`
 */
/** @typedef {MemberFactsFields} MemberFacts exactly these fields */
/**
 * @typedef {Object} SessionRightsFields what a session may do, resolved at the call (R30)
 * @property {string[]} capabilities words of R1's vocabulary
 * @property {boolean} administer
 * @property {string | null} member the member id, `admin` for the founder, null when the role names none
 * @property {string | null} handle the held handle, null when none
 * @property {boolean} rootOfTrust true for the founder alone
 * @bound a missing or inactive member, or an unrecognised role, holds no capability and neither `administer` nor `rootOfTrust`
 */
/** @typedef {SessionRightsFields} SessionRights exactly these fields */
/**
 * @typedef {Object} AdminMath R2's arithmetic for a number of administrators
 * @property {number} administrators n
 * @property {number} votesNeeded floor(n/2)+1
 * @property {number} eligibleVoters max(0, n-1)
 * @property {boolean} possible votesNeeded <= eligibleVoters
 */
/**
 * @typedef {Object} HostingRecord one answer to who holds hosting access (R8)
 * @property {string} holders
 * @property {string | null} note
 * @property {unknown} recorded_by the stamped caller as given (`hostingAccessSet`); as stored, a string (`hostingAccess`)
 * @property {string} at
 * @bound holders: trimmed, 1 to 500 characters; note: at most 280 characters, an empty one null
 */
/**
 * @typedef {Object} HostingAccessFields the hosting-access record, bounded (R8, R47)
 * @property {true} ok
 * @property {boolean} recorded whether any record exists
 * @property {HostingRecord | null} current the latest record, read on its own
 * @property {HostingRecord[]} history the first `limit` records in the order recorded
 * @property {number} limit
 * @property {boolean} truncated true exactly when a record past the first `limit` was read
 * @bound limit: 1 to 200, the caller's to lower and never to raise; absent or not a number is 200
 */
/** @typedef {HostingAccessFields} HostingAccess exactly these fields */
/**
 * @typedef {Object} PairingsFields the pairings a viewer may see (R15, R47)
 * @property {true} ok
 * @property {{handle: string | null, cover: string, published: boolean}[]} pairings by handle
 * @property {number} limit
 * @property {boolean} truncated
 * @bound limit: 1 to 200, as `HostingAccess`'s; only members holding a handle are listed
 */
/** @typedef {PairingsFields} Pairings exactly these fields */
/**
 * @typedef {Object} ExpertiseEvent one entry of a label's history (R19)
 * @property {string} event `declared`, `confirmed` or `withdrawn`
 * @property {string} actor who made it
 * @property {string} at when
 * @property {string} [reason] the withdrawal's reason, on a withdrawal made with one (R79)
 */
/**
 * @typedef {Object} ExpertiseEntry one label's current state and its history (R20)
 * @property {string} label
 * @property {string} state the latest event
 * @property {boolean} confirmed
 * @property {string} by who made the latest entry
 * @property {string} at when
 * @property {ExpertiseEvent[]} history every entry for the label, in the order made
 */
/**
 * @typedef {Object} ExpertiseListFields a member's expertise (R20); it gates nothing
 * @property {true} ok
 * @property {unknown} memberId as asked
 * @property {ExpertiseEntry[]} expertise one per label, by label
 * @property {"nothing"} gates
 */
/** @typedef {ExpertiseListFields} ExpertiseList exactly these fields */
/**
 * @typedef {Object} ExpertiseHolderFields (R72)
 * @property {string} memberId
 * @property {string | null} handle null when none is held
 * @property {string} state `declared` or `confirmed`
 */
/** @typedef {ExpertiseHolderFields} ExpertiseHolder one holder, exactly these fields */
/**
 * @typedef {Object} RosterRowFields one row of `memberList` (R14, R41, R62, R71, R83, R147), its keys in this order
 * @property {string} member_id `admin` on the founder's row
 * @property {string} [cover] an administrator's roster only, and never on the founder's row
 * @property {string | null} handle null while none is held
 * @property {true} [founder] the founder's row alone, after `handle`
 * @property {string} role `admin` or `member`; `admin` on the founder's row
 * @property {string} status `proposed`, `invited`, `active` or `revoked`; `active` on the founder's row
 * @property {string} status_by who set the status, or `not recorded` (always on the founder's row)
 * @property {string} invited_by who invited, or `not recorded` (always on the founder's row)
 * @property {unknown[]} capabilities the stored list as decoded, `[]` when none or unreadable; R1's whole vocabulary on the founder's row
 * @property {boolean} pairing_published false on the founder's row
 * @property {string | null} created null on the founder's row
 * @property {string | null} updated null on the founder's row
 * @property {number} invite_pending 1 while an invitation is unspent, else 0; 0 on the founder's row
 * @property {ExpertiseEntry[]} expertise as `expertiseList` answers it; `[]` on the founder's row
 * @property {unknown[]} [projects] an administrator's roster only, as `projectsOf` answers, `[]` when it answers no list
 * @property {string} [door] an administrator's roster only, never the founder's: `administrator`, `website` or `join link`
 * @property {string | null} [approvedBy] an administrator's roster only, never the founder's
 * @property {string | null} [expires] an administrator's roster only, never the founder's; null for a proposed member
 * @property {"live" | "spent" | "expired" | "withdrawn" | null} [invitation] an administrator's roster only, never the founder's; null for a proposed member
 * @property {{have: string[], awaiting: string[]}} [endorsements] an administrator's roster only, on a proposed administrator's row alone
 */
/** @typedef {RosterRowFields} RosterRow one row of `memberList`: exactly these fields, none other */
/**
 * @typedef {Object} HandleProblem one way a typed handle does not fit R9's pattern (R50)
 * @property {"length" | "start" | "characters"} problem
 * @property {number} [min] `length`: 2
 * @property {number} [max] `length`: 41
 * @property {string[]} [characters] `characters`: each character outside lower-case letters, digits and hyphens, once
 * @bound characters: at most 20
 */
/**
 * @typedef {Object} HandleCheckedFields whether a handle could be taken now (R50)
 * @property {true} ok
 * @property {string} handle the trimmed handle, at most 80 characters
 * @property {"free" | "taken" | "not_allowed"} state
 * @property {HandleProblem[]} problems empty unless `not_allowed`
 * @property {string | null} suggestion `taken` only: the smallest free `<handle>-<n>`, null when none fits 41 characters
 * @property {{key: string, en: string}} words the key and its English, placeholders left for the screen
 */
/** @typedef {HandleCheckedFields & Object<string, unknown>} HandleChecked a record; a field it does not name reads as absent */
/**
 * @typedef {Object} DoorRecord one record of a door's history (R54)
 * @property {string} id the door's id, the one its invitations' actor names
 * @property {string} event `create`, `set`, `revoke` (the key) or `enable`, `set`, `replace`, `off` (the link)
 * @property {string[]} capabilities
 * @property {number} dailyCap
 * @property {number} expiresInDays
 * @property {string} by
 * @property {string} at
 */
/**
 * @typedef {Object} DoorViewFields one door's settings and history, never its secret (R54)
 * @property {boolean} live
 * @property {{id: string, capabilities: string[], dailyCap: number, expiresInDays: number, since: string, by: string} | null} current the live door's, else null
 * @property {DoorRecord[]} history the first `limit` records, in the order recorded
 * @property {number} limit
 * @property {boolean} truncated
 * @bound limit: 1 to 200, the caller's to lower and never to raise
 */
/** @typedef {DoorViewFields} DoorView one door, exactly these fields */
/**
 * @typedef {Object} RemovalOpenFields one administrator removal under way (R75)
 * @property {string} target
 * @property {{voter: string, at: string}[]} voters in the order cast
 * @property {string[]} awaiting in R29's order
 * @property {number} have
 * @property {number} need
 */
/** @typedef {RemovalOpenFields} RemovalOpen one removal, exactly these fields */
/**
 * @typedef {Object} EndorsementOwedFields (R77)
 * @property {string} memberId
 * @property {string | null} handle null: a proposed member has none yet
 * @property {string} proposed_by or `not recorded`
 * @property {string} proposed_at
 * @property {string[]} have sorted
 * @property {string[]} awaiting sorted
 */
/** @typedef {EndorsementOwedFields} EndorsementOwed one proposed member, exactly these fields */
/**
 * @typedef {Object} ExpertiseAwaitingFields (R78)
 * @property {string} memberId
 * @property {string | null} handle null when none is held
 * @property {string} label
 * @property {string} declared_at
 */
/** @typedef {ExpertiseAwaitingFields} ExpertiseAwaiting one declaration, exactly these fields */
/**
 * @typedef {Object} GroupDescriptionFields the group's self-description, as recorded (R44)
 * @property {string[]} kinds
 * @property {string | null} otherKind
 * @property {string | null} focus
 * @property {string | null} purpose
 * @property {string} visibility `members` or `public`
 * @property {string} by
 * @property {string} at
 * @bound otherKind: at most 120 characters; focus: at most 1,000; purpose: at most 4,000; each trimmed, empty reads as null
 */
/** @typedef {GroupDescriptionFields} GroupDescription one record, exactly these fields */

export class Members {
  /**
   * One store's members (R74). `membersOf(ctx)` makes the one instance per storage.
   * @param {Object} [deps]
   * @param {Sql | null} [deps.sql] the store's SQL door; required in use, a store without one (null or absent) answers nothing
   * @param {unknown} [deps.now] a clock, a function answering milliseconds; anything else is no clock (R82)
   */
  constructor({ sql, now = null } = {}) {
    /** @type {Sql} */
    this.sql = /** @type {Sql} */ (sql);
    /** @type {(() => unknown) | null} R82: the clock handed in, else the store's environment, else the wall clock */
    this.now = Members.#isClock(now) ? now : null;
    /** @type {Object<string, unknown> | null} R82: the store's environment, set by `membersOps` (`#nowMs`); its `BIO_NOW_MS` is the clock's second source */
    this.env = null;
  }

  /**
   * R82: whether a value handed in as the clock is one: a function, the constructor's one check.
   * @param {unknown} v
   * @returns {v is () => unknown}
   */
  static #isClock(v) { return typeof v === "function"; }

  /* The store is this module's own channel (R2): a row read back is decoded here, once, as the kind `Row` states; each
     statement reads only the columns it names, and the code reads only those. */
  /**
   * @param {string} q one statement
   * @param {...unknown} a its bindings
   * @returns {Row[]}
   */
  #rows(q, ...a) { return /** @type {Row[]} */ ([...this.sql.exec(q, ...a)]); }
  /**
   * @param {string} q one statement
   * @param {...unknown} a its bindings
   * @returns {Row | null}
   */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r[0] ?? null; }

  /* R82 (T51 fix round 10; STORE-REQUEST #5 J14; K5132's rule, `credentials`' `#nowMs`): the instance clock. A clock handed
     in (`now`, a function of milliseconds) answers first; else the store's environment (`env.BIO_NOW_MS`, handed in by
     `membersOps`); else the wall clock. Every instant this module records, and every judgement of one, reads it. */
  #nowMs() {
    if (this.now) {
      const handed = Number(this.now());
      if (Number.isFinite(handed) && handed >= 0) return handed;
    }
    const raw = this.env ? this.env.BIO_NOW_MS : undefined;
    if (raw !== undefined && raw !== null && raw !== "") {
      const v = Number(raw);
      if (Number.isFinite(v) && v >= 0) return v;
    }
    return Date.now();
  }

  /* The instant, as an ISO string, of the instance clock (or of `ms`). */
  #instant(ms = this.#nowMs()) { return new Date(ms).toISOString(); }

  /* This module's tables, at every boot (R21, R66, R74), idempotent: `members.name` renamed to `cover` (2026-07-24);
     every table and index created if absent; the additive columns an older store lacks added; the vestigial
     `members.expertise` column dropped (K57: `member_expertise` is the record, R17–R20). It declares nothing to
     record-core and reads no bundle: the composition declares `schema.mjs`'s tables, and reindexes project sight. */
  /**
   * R21, R66, R74: this module's tables, created or brought up to date; idempotent. A failed statement throws into the caller.
   * @returns {void}
   */
  migrate() {
    /** @param {string} t a table of this module's @returns {string[]} its columns' names */
    const cols = (t) => this.#rows(`PRAGMA table_info(${t})`).map((r) => r.name);
    const memberCols = cols("members");
    if (memberCols.includes("name") && !memberCols.includes("cover"))
      this.sql.exec(`ALTER TABLE members RENAME COLUMN name TO cover`);
    for (const [table, column, decl] of MEMBER_ADDITIVE_COLUMNS) {
      const have = cols(table);
      if (have.length && !have.includes(column)) this.sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`);
    }   // before the CREATE INDEX statements, which name added columns (REC-143's lesson)
    const bare = MEMBER_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    for (const st of bare.split(";")) { const t = st.trim(); if (t) this.sql.exec(t); }
    if (cols("members").includes("expertise")) this.sql.exec(`ALTER TABLE members DROP COLUMN expertise`);
  }


  /* REC-132 / D-422 / C-55: A MEMBER HOLDING THE RESERVED ID IS REPORTED BY THE AUDIT, NEVER RENAMED (moved from the
     legacy store's `auditPass`, T19, through record-core's R68 seam). `memberAdd` refuses the id `admin` (R9), but an
     instance that enrolled one before the reservation still holds it, and every name-keyed check reads it as the
     founder. Renaming it would rewrite who the record says acted, so the audit SAYS it and an administrator decides.
     Always answered under the key `membership`, so "none held" and "this build does not look" never read alike; a
     stated finding, never a conformance error. It names only the reserved id, which is public, and that row's role
     and status. Registered once with record-core by `membership` (split map §3 seam 1), which asks this
     module for the finding; a host whose record-core does not offer the seam registers nothing. */
  /** @returns {ReservedIdFinding} */
  reservedIdFinding() {
    const id = Members.ROOT_ADMIN;
    const m = this.#one(`SELECT role, status FROM members WHERE member_id = ?`, id);
    return {
      reservedId: id, held: !!m, role: m ? m.role : null, status: m ? m.status : null,
      check: MEMBER_ID_CHECKS.MEMBER_ID_RESERVED.check,
      says: m
        ? word("membership.says.member_enrolled_under", { id, role: m.role, status: m.status })
        : word("membership.says.member_holds_reserved", { id }),
    };
  }


  /* ===== R79 (N123, K159, K285) — THE REVOCATION NOTICE (K31's pattern) =====
   *
   * A later module that holds something a member's standing grants (capture-sources' `member` credentials, its R63)
   * registers once at start, and is told the moment a member is revoked, inside the revoking act: R8's carried
   * removal and R20's revocation. The notice is `{memberId, by, at}`, the act's own actor and time. It is called after
   * the act's writes, in the caller's transaction, once per listener in the modules' total order (`MODULE_ORDER`; an
   * unknown module last, in the order it registered). A listener's answer is not read, and one that throws changes
   * neither the revocation, its answer, nor another listener's notice: the listener's module still meets the revoked
   * status at its own next read (capture-sources R63), so a failure here is never a credential kept. A write that
   * leaves a revoked member revoked notifies nobody. Registration's refusals are R81's. */
  /** @type {{module: unknown, fn: (notice: {memberId: unknown, by: unknown, at: string}) => unknown, seq: number}[]} */
  #revokedListeners = [];   // {module, fn, seq}

  /**
   * R25: a later module registers, once, the listener told of each revocation, `fn({memberId, by, at})`.
   * @param {unknown} module the registering module's name
   * @param {unknown} fn the listener
   * @returns {Registered | ListenerRefused}
   */
  onRevoked(module, fn) {
    const refused = listenerRefusal(this.#revokedListeners, module, fn);
    if (refused) return refused;
    /* `listenerRefusal` refused anything but a function, so `fn` is one here. */
    this.#revokedListeners.push({ module, fn: /** @type {(notice: {memberId: unknown, by: unknown, at: string}) => unknown} */ (fn),
                                  seq: this.#revokedListeners.length });
    /** @type {readonly unknown[]} */
    const order = MODULE_ORDER;
    /** @param {unknown} m a registered module's name @returns {number} its place in the order, an unknown one last */
    const rank = (m) => { const i = order.indexOf(m); return i === -1 ? Infinity : i; };
    this.#revokedListeners.sort((a, b) => (rank(a.module) - rank(b.module)) || (a.seq - b.seq));
    return { ok: true, module };
  }

  /**
   * R25: tells each registered listener of one revocation, in the modules' order; a listener's answer or throw changes nothing.
   * @param {unknown} memberId the revoked member
   * @param {unknown} by the act's actor
   * @param {string} at the act's instant
   * @returns {void}
   */
  #announceRevoked(memberId, by, at) {
    for (const l of this.#revokedListeners) {
      try {
        const r = l.fn({ memberId, by: by ?? null, at });
        if (r && readable(r) && typeof r.then === "function") r.then(null, () => {});
      } catch { /* a listener's failure never changes the revocation or another listener's notice */ }
    }
  }

  /* ===== Services later modules read (K57, R64–R73), and the canon rules N18 built (R10, R11, R18, R19) ===== */

  /* R64: the founder (`admin`, once the instance is claimed) and every active member with role `admin`. */
  /**
   * R23: the founder once claimed, and every active member with role `admin`. Writes nothing.
   * @param {unknown} memberId
   * @returns {boolean}
   */
  isAdministrator(memberId) {
    if (memberId === Members.ROOT_ADMIN) return this.#claimed();
    if (typeof memberId !== "string" || memberId === "") return false;
    const m = this.#one(`SELECT role, status FROM members WHERE member_id=?`, memberId);
    return !!m && m.role === "admin" && m.status === "active";
  }

  /* ===== R94 (K637) — WHETHER THE INSTANCE IS CLAIMED, A FACT `credentials` STATES (its R17) =====
   *
   * The founder is an administrator, and first in R86's list, exactly when the instance is claimed: the founder's
   * credential is held. That credential is `credentials`', so membership never reads it; one later module registers,
   * once at start, the function that answers it, and R64 and R86 ask that function. Anything but `true`, a throw, or
   * no registration at all reads as not claimed (fail closed: the founder is then no administrator here). The slot
   * takes one registration whoever makes it, so its refusals are R81's, naming the holder. */
  /** @type {{module: unknown, fn: () => unknown} | null} */
  #claimedSource = null;   // {module, fn}

  /**
   * R31: one later module registers, once, `fn()`, answering whether the instance is claimed.
   * @param {unknown} module the registering module's name
   * @param {unknown} fn answers true when claimed; anything else, or a throw, reads as not claimed
   * @returns {Registered | ListenerRefused}
   */
  registerClaimed(module, fn) {
    const refused = listenerRefusal(this.#claimedSource, module, fn);
    if (refused) return refused;
    /* `listenerRefusal` refused anything but a function, so `fn` is one here. */
    this.#claimedSource = { module, fn: /** @type {() => unknown} */ (fn) };
    return { ok: true, module };
  }

  /* ===== R95 (K774) — THE PASSWORD AN ENROLMENT SETS, A WRITE `credentials` MAKES (its R20) =====
   *
   * Enrolment (R16) is one act: the member chooses a handle and a password, becomes active and spends the invitation.
   * The password is `credentials`', so membership never stores one; one module registers, once, the setter `enroll`
   * calls inside its act, `fn({role, password})`. Its refusals are R81's: a setter that is not a function is
   * LISTENER_MALFORMED, a second registration LISTENER_DECLARED naming the holder (`module`, when the registrant names
   * itself). */
  /** @type {{module: unknown, fn: (args: {role: string, password: unknown}) => unknown} | null} */
  #passwordSetter = null;   // {module, fn}

  /**
   * R32: one module registers, once, the setter `enroll` calls, `fn({role, password})`.
   * @param {unknown} fn the setter; an answer with `ok: false`, or a throw, is a password not recorded
   * @param {unknown} [module] the registrant's name; anything but a non-empty string reads as `credentials`
   * @returns {Registered | ListenerRefused}
   */
  registerPasswordSetter(fn, module = "credentials") {
    const refused = listenerRefusal(this.#passwordSetter, typeof module === "string" && module ? module : "credentials", fn);
    if (refused) return refused;
    /* `listenerRefusal` refused anything but a function, so `fn` is one here. */
    this.#passwordSetter = { module, fn: /** @type {(args: {role: string, password: unknown}) => unknown} */ (fn) };
    return { ok: true, module };
  }

  /* The enrolment's password write: the registered setter, answering true when it wrote; with none registered,
     nothing can be written, and the enrolment is refused before membership writes anything. */
  /**
   * R32: the enrolment's password write, through the registered setter.
   * @param {string} role the enrolling member's role, `member:<id>`
   * @param {unknown} password as the member gave it
   * @returns {Promise<boolean>} true when the setter wrote it
   */
  async #setEnrolmentPassword(role, password) {
    const setter = this.#passwordSetter;
    if (!setter) return false;
    try {
      const r = await setter.fn({ role, password });
      return !(r && typeof r === "object" && readable(r) && r.ok === false);
    } catch { return false; }
  }

  /**
   * R31: whether the instance is claimed, by the registered source; none, a throw or anything but `true` is not.
   * @returns {boolean}
   */
  #claimed() {
    const source = this.#claimedSource;
    if (!source) return false;
    try { return source.fn() === true; } catch { return false; }
  }

  /* R68: a member's cover, handle, role and status, or null; never a credential, key or expertise. */
  /**
   * R24, R76: a member's cover, handle, role and status, or null; the founder once claimed. Never a credential, key or expertise.
   * @param {unknown} memberId
   * @returns {MemberFacts | null}
   */
  memberFacts(memberId) {
    const m = this.#one(`SELECT cover, handle, role, status FROM members WHERE member_id=?`, memberId);
    if (m) return { cover: m.cover, handle: m.handle ?? null, role: m.role, status: m.status };
    return this.#founderMember(memberId);
  }

  /* R76 (T51; C80): the founder has no members row, so once the instance is claimed (R94) she is answered as the member her
     roster row (R147) says she is: no cover, the handle she holds or null, an administrator, active. Null for any other id
     and while the instance is not claimed; a members row holding the id `admin` is read as it is and never replaced. */
  /**
   * R76: the founder's facts once the instance is claimed; null for any other id.
   * @param {unknown} memberId
   * @returns {MemberFacts | null}
   */
  #founderMember(memberId) {
    if (memberId !== Members.ROOT_ADMIN || !this.#claimed()) return null;
    return { cover: null, handle: this.founderHandle(), role: "admin", status: "active" };
  }

  /** R152 (T50; N1124, K3624): the instant `memberId`'s status last changed, an ISO string, or null when none is recorded
   *  (a status set before this was recorded is never back-filled) and for an id naming no member. Every status-changing
   *  write sets it and no other write moves it. Writes nothing; never throws.
   *  @param {unknown} memberId
   *  @returns {string | null} the ISO instant, or null */
  memberStatusSince(memberId) {
    try {
      if (typeof memberId !== "string" || !memberId) return null;
      return this.#one(`SELECT status_at FROM members WHERE member_id=?`, memberId)?.status_at ?? null;
    } catch { return null; }
  }

  /* R10 (section 4.5; DEC-134 (4)): an administrator — never the founder, whose standing is the hosting account's
     (4.6) — resigns, becoming an ordinary member, unless they are the last administrator R86 lists (the founder counted
     once the instance is claimed). The refusal at two (`RESIGN_AT_TWO`, C-96.10) is retired: one administrator is
     enough (DEC-134 (1)), and only the group left with none is refused (`LAST_ADMIN`, C-96.22). */
  /**
   * R7: an active administrator becomes an ordinary member.
   * @param {Object} [args]
   * @param {unknown} [args.by] the stamped caller
   * @returns {Refusal | NotAnAdmin | ({ok: true, memberId: unknown, role: "member", administrators: number, detail: string} & Object<string, unknown>)}
   */
  adminResign({ by = null } = {}) {
    if (by === Members.ROOT_ADMIN)
      return { ok: false, reason: "ROOT_OF_TRUST",
               detail: localize("membership.index.the_founding_administrator_holds_admin", "the founding administrator holds ADMIN_TOKEN and does not resign inside the application; the remedy is at the hosting account (section 4.6). Nothing was written.") };
    const m = typeof by === "string" && by ? this.#one(`SELECT role, status FROM members WHERE member_id=?`, by) : null;
    if (!m || m.role !== "admin" || m.status !== "active") return notAnAdmin(by, localize("member-roster.index.resigning_administrator_status", "resigning administrator status"));   /* R84 */
    const admins = this.activeAdmins();
    /* DEC-49 REGION is-admin-resign-last */
    if (admins.length <= 1)
      return Members.#rowRefusal("LAST_ADMIN",
        localize("membership.index.the_team_would_be_left", "the team would be left with no administrator, so its last one does not step down (DEC-134 (4)). Add another administrator first. Nothing was written."), { administrators: admins.length });
    /* END DEC-49 REGION is-admin-resign-last */
    const now = this.#instant();
    this.sql.exec(`UPDATE members SET role='member', status_by=?, updated=? WHERE member_id=?`, by, now, by);
    return { ok: true, memberId: by, role: "member", administrators: admins.length - 1,
             detail: localize("membership.index.resigned_an_ordinary_member_now", "resigned: an ordinary member now, holding the capabilities an administrator last set for them.") };
  }

  /* R11 (section 4.8; DEC-134 (3)): the group's answer to who holds hosting access. It is asked at setup
     (the setup screen's act, `screens-entry` R6, and the group's settings, `screens-settings` R18; the setup page's
     `setup-page` R15 is retired, K1851), never on adding an administrator, so `memberAdd` asks nothing about it. The group's answer, recorded by an administrator; append-only, the latest record is the answer. */
  /**
   * R8: an administrator records who holds hosting access; appended, the latest record is the answer.
   * @param {Object} [args]
   * @param {unknown} [args.holders] who holds it, as the team says it
   * @param {unknown} [args.note]
   * @param {unknown} [args.by] the stamped caller
   * @returns {NotAnAdmin | Refusal | ({ok: true} & HostingRecord & Object<string, unknown>)}
   */
  hostingAccessSet({ holders = null, note = null, by = null } = {}) {
    if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.recording_who_holds_hosting_access", "recording who holds hosting access (4.8)"));   /* R84 */
    /** @param {keyof CustodialChecksRows} code @param {string} detail @param {Object<string, unknown>} [extra] @returns {Refusal} */
    const refusal = (code, detail, extra) => Members.#custodialRefusal(code, detail, extra);   /* C-96.11 */
    /* DEC-49 REGION is-hosting-access-holders — N195: the whole refusal, the holders' reading with it. */
    const h = String(holders ?? "").trim().slice(0, 500);
    if (!h)
      return refusal("NO_HOLDERS",
        localize("membership.index.name_who_holds_hosting_access", "name who holds hosting access: the record keeps the team's answer as it was given, and an empty answer records nobody. Nothing was written."));
    /* END DEC-49 REGION is-hosting-access-holders */
    const at = this.#instant();
    const n = note === null || note === undefined || String(note).trim() === "" ? null : String(note).slice(0, 280);
    this.sql.exec(`INSERT INTO hosting_access (holders, note, recorded_by, at) VALUES (?,?,?,?)`, h, n, by, at);
    return { ok: true, holders: h, note: n, recorded_by: by, at };
  }

  /* N70: BOUNDED, AND THE BOUND IS PUBLISHED (R48's shape): the history grows with every answer the group records, so
     `limit` is the cap applied (the caller may lower it, never raise it), `truncated` is measured by reading one row
     past it, and the page is the first `limit` records in the order they were recorded. `current`, the latest
     record, is read on its own, so a cut history never changes what the answer is. */
  /**
   * R8, R47: the hosting-access record, bounded. Writes nothing.
   * @param {Object} [args]
   * @param {unknown} [args.limit] the caller's lower cap
   * @returns {HostingAccess}
   */
  hostingAccess({ limit = null } = {}) {
    const cap = Math.max(1, Math.min(Number(limit) || Members.HOSTING_ACCESS_LIMIT, Members.HOSTING_ACCESS_LIMIT));
    const found = this.#rows(`SELECT holders, note, recorded_by, at FROM hosting_access ORDER BY seq LIMIT ?`, cap + 1);
    const truncated = found.length > cap;
    const current = this.#one(`SELECT holders, note, recorded_by, at FROM hosting_access ORDER BY seq DESC LIMIT 1`);
    return { ok: true, recorded: current !== null, current, history: truncated ? found.slice(0, cap) : found,
             limit: cap, truncated };
  }

  /* N70: the history's page size, a chosen ceiling (the directory's reasoning, now `project-roster`'s): generous enough that a
     group reading who holds its hosting access rarely meets it, published whenever it cuts. */
  /** @type {number} R47's cap on the history, 200 */
  static HOSTING_ACCESS_LIMIT = 200;

  /* R19 (section 3, "Pairing"): whether a member's cover-and-handle pairing is published is a per-member decision
     the member or an administrator may make. The roster's cover stays an administrator's view (R17); the published
     pairings are read with `memberPairings`. */
  /**
   * R15: whether a member's cover-and-handle pairing is published, the member's own decision or an administrator's.
   * @param {Object} [args]
   * @param {unknown} [args.memberId]
   * @param {unknown} [args.published] true, 1, "1" or "true" publishes; anything else does not
   * @param {unknown} [args.by] the stamped caller
   * @returns {NoSuchMember | Refusal | ({ok: true, memberId: unknown, published: boolean, by: unknown} & Object<string, unknown>)}
   */
  memberPairingSet({ memberId, published, by = null } = {}) {
    const m = this.#one(`SELECT member_id FROM members WHERE member_id=?`, memberId);
    if (!m) return noSuchMember(memberId);   /* R121 (N793): C-96.47 minted at its one site */
    /** @param {keyof CustodialChecksRows} code @param {string} detail @param {Object<string, unknown>} [extra] @returns {Refusal} */
    const refusal = (code, detail, extra) => Members.#custodialRefusal(code, detail, extra);   /* C-96.12 */
    /* DEC-49 REGION is-pairing-yours */
    if (by !== memberId && !this.isAdministrator(by))
      return refusal("PAIRING_NOT_YOURS",
        localize("membership.index.whether_a_pairing_is_published", "whether a pairing is published is the member's own decision or an administrator's (section 3). Nothing was written."), { by });
    /* END DEC-49 REGION is-pairing-yours */
    const want = published === true || published === 1 || published === "1" || published === "true";
    this.sql.exec(`UPDATE members SET pairing_published=?, updated=? WHERE member_id=?`,
      want ? 1 : 0, this.#instant(), memberId);
    return { ok: true, memberId, published: want, by };
  }

  /* R19 (N85, K124): what each viewer may see of the pairings. A published pairing reaches every caller; one its
     member has not published reaches only that member and the administrators. `viewer` is the control plane's viewer
     stamp and `administer` its administer stamp (memberList's, D-157): an administrator is one the stamp says
     administers, the founder's viewer once the instance is claimed, or a viewer naming an active administrator.
     Fails closed: with neither stamp a caller is shown the published pairings alone. */
  /* N70: bounded as `hostingAccess` is: the first `limit` pairings by handle (200 at most, the caller's to lower),
     `truncated` measured by reading one row past the cap. */
  /**
   * R15, R47: the pairings a viewer may see. Writes nothing.
   * @param {Object} [args]
   * @param {unknown} [args.viewer] the stamped viewer
   * @param {unknown} [args.administer] the administer stamp, true or "1"
   * @param {unknown} [args.limit] the caller's lower cap
   * @returns {Pairings}
   */
  memberPairings({ viewer = null, administer = null, limit = null } = {}) {
    const self = viewerMember(viewer);
    const admin = administer === true || administer === "1"
      || (baseViewer(viewer) === Members.ROOT_ADMIN && this.isAdministrator(Members.ROOT_ADMIN))
      || (self !== null && this.isAdministrator(self));
    const cap = Math.max(1, Math.min(Number(limit) || Members.MEMBER_PAIRINGS_LIMIT, Members.MEMBER_PAIRINGS_LIMIT));
    const found = this.#rows(
      `SELECT handle, cover, pairing_published FROM members
        WHERE handle IS NOT NULL AND (pairing_published=1 OR ? OR member_id=?) ORDER BY handle LIMIT ?`,
      admin ? 1 : 0, self, cap + 1).map((r) => ({ handle: r.handle, cover: r.cover, published: r.pairing_published === 1 }));
    const truncated = found.length > cap;
    return { ok: true, pairings: truncated ? found.slice(0, cap) : found, limit: cap, truncated };
  }

  /** @type {number} R47's cap on the pairings, 200 */
  static MEMBER_PAIRINGS_LIMIT = 200;

  /** An invitation code's SHA-256, as lower-case hex. @param {string} v @returns {Promise<string>} */
  static async #sha256(v) {
    const b = await crypto.subtle.digest("SHA-256", Members.#enc.encode(v));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  }

  static #enc = new TextEncoder();

  /** `n` random bytes, as lower-case hex. @param {number} [n] @returns {string} */
  static #rand(n = 32) {
    return [...crypto.getRandomValues(new Uint8Array(n))]
      .map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  /* What a session may DO. Membership Architecture v2 section 5.
   *
   * Resolved HERE, at the point the session is read, rather than cached on the
   * session row: a capability change has to take effect on the next request and
   * not on the next login, or an administrator revoking `publish` from someone
   * mid-incident would be revoking it in eight hours' time.
   *
   * THE FOUNDER HOLDS EVERYTHING, and that is 4.6 rather than convenience. The
   * holders of ADMIN_TOKEN are the root of trust and every rule in the
   * membership model sits beneath them. 4.6 also forbids any interface implying
   * otherwise, so reporting them as capability-bounded would be a lie in the
   * one place it matters.
   *
   * AN IN-APP ADMINISTRATOR HOLDS EVERY WORKING CAPABILITY. v2 section 5,
   * confirmed 2026-07-26. Not read from their row, and deliberately: `memberCaps`
   * refuses to touch an administrator's row at all, to protect 4.4, so if the row
   * were consulted an administrator's powers would be frozen forever at whatever
   * their invitation happened to set, and an administrator invited with the
   * default `["contribute"]` could never publish and could never be granted
   * permission to. A field nobody can edit is not a variable. Reading it as not
   * consulted is the only reading with no trap in it.
   *
   * FAIL CLOSED everywhere else. An unrecognised role, a member row that is
   * gone, or a member whose status is not active resolves to NO capabilities
   * rather than to the member default. Revocation already deletes sessions; this
   * is what covers the race between the delete and an in-flight request.
   *
   * R92 (K637): a named service, `credentials`' `session` reads it for every session (its R5). It writes nothing and
   * never throws: a read it cannot make holds no rights.
   */
  /**
   * @param {unknown} role the session's role: `admin` or `member:<id>`
   * @returns {SessionRights}
   */
  sessionRights(role) {
    /** @type {SessionRights} */
    const none = { capabilities: [], administer: false, member: null, handle: null, rootOfTrust: false };
    try { return this.#rightsOf(role, none); } catch { return none; }
  }

  /**
   * R30: the rights a role resolves to; `none` for anything that holds none.
   * @param {unknown} role
   * @param {SessionRights} none the answer holding nothing
   * @returns {SessionRights}
   */
  #rightsOf(role, none) {
    if (role === Members.ROOT_ADMIN)
      return { capabilities: [...Members.CAPABILITIES], administer: true,
               member: Members.ROOT_ADMIN, handle: this.founderHandle(), rootOfTrust: true };   /* R92, R144 */
    if (typeof role !== "string" || !role.startsWith("member:")) return none;
    const id = role.slice(7);
    const m = this.#one(
      `SELECT member_id, handle, role, status, capabilities FROM members WHERE member_id=?`, id);
    if (!m || m.status !== "active") return { ...none, member: id };
    const admin = m.role === "admin";
    return {
      capabilities: admin ? [...Members.CAPABILITIES] : this.#capsOf(m),
      administer: admin, member: id, handle: m.handle ?? null, rootOfTrust: false,
    };
  }

  /* R119 (N783): the member whose handle is exactly `handle`, `{member_id, handle, status}`, or null. R32, R36 and
     `project-roster` R3–R5 and R12 resolve a handle through it. Writes nothing and never throws. */
  /**
   * @param {unknown} handle compared exactly
   * @returns {{member_id: string, handle: string | null, status: string} | null}
   */
  memberByHandle(handle) {
    if (typeof handle !== "string" || handle === "") return null;
    try {
      const r = this.#one(`SELECT member_id, handle, status FROM members WHERE handle=?`, handle);
      return r ? { member_id: r.member_id, handle: r.handle, status: r.status } : null;
    } catch { return null; }
  }

  /* ---- section 1.3: declared expertise, confirmed licenses ----
   *
   * TWO CLAIMS BY TWO PEOPLE, kept apart for the same reason the intake doctrine
   * keeps who ISSUED a document separate from how faithfully it was CAPTURED.
   * The member says what they hold. An administrator says whether the group has
   * satisfied itself that they hold it. Neither stands in for the other.
   *
   * WRITE AUTHORITY IS SPLIT BY COLUMN. A member writes `label` and never the
   * confirmation events; an administrator writes the confirmation events and can
   * never introduce a label the member did not declare. That is what keeps
   * confirmation a confirmation rather than an assignment.
   *
   * AND IT GATES NOTHING. An unconfirmed entry costs its holder no capability,
   * no visibility and no access. It appears in no session, is consulted by no
   * op, and must never enter the enforcement path. Section 5 in v2: it informs
   * humans; it gates nothing, confirmed or not. */
  /** R17: a label as recorded: trimmed, whitespace collapsed, at most 120 characters. @param {unknown} label @returns {string} */
  static #normLabel(label) {
    return String(label ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  }

  /** R20: a label's latest event for a member, or null when none is recorded.
   *  @param {unknown} memberId @param {string} label @returns {string | null} */
  #expertiseState(memberId, label) {
    const r = this.#one(
      `SELECT event, actor, created FROM member_expertise WHERE member_id=? AND label=?
       ORDER BY seq DESC LIMIT 1`, memberId, label);
    return r ? r.event : null;
  }

  /* R17, R72: EXPERTISE_NO_LABEL is minted here alone; the declaration and the holders' read answer through it, each with
     its own detail. */
  /** @param {string} detail @returns {Refusal} builds EXPERTISE_NO_LABEL */
  static #noLabel(detail) {
    /* DEC-49 REGION is-expertise-labelled */
    const row = MEMBERSHIP_CHECKS.EXPERTISE_NO_LABEL;
    return { ok: false, reason: "EXPERTISE_NO_LABEL", code: "EXPERTISE_NO_LABEL", check: row.check,
             translation: row.translation, detail };
    /* END DEC-49 REGION is-expertise-labelled */
  }

  /* R76: the member an expertise act is about: a members row, else the founder once the instance is claimed. */
  /** @param {unknown} memberId @returns {{member_id: string, status: string} | null} */
  #expertiseSubject(memberId) {
    const m = this.#one(`SELECT member_id, status FROM members WHERE member_id=?`, memberId);
    return m || (this.#founderMember(memberId) ? { member_id: Members.ROOT_ADMIN, status: "active" } : null);
  }

  /**
   * R17, R76: the member's own statement about themselves, appended.
   * @param {Object} [args]
   * @param {unknown} [args.memberId] the declaring member (the control plane stamps it), the founder once claimed
   * @param {unknown} [args.label]
   * @returns {NoSuchMember | Refusal | ({ok: true, memberId: unknown, label: string, state: "declared", confirmed: false, detail: string} & Object<string, unknown>)}
   * @bound label: trimmed, whitespace collapsed, at most 120 characters; empty is EXPERTISE_NO_LABEL
   */
  expertiseDeclare({ memberId, label } = {}) {
    const m = this.#expertiseSubject(memberId);
    if (!m) return noSuchMember(memberId);   /* R121 (N793): C-96.47 minted at its one site */
    if (m.status !== "active") return { ok: false, reason: "NOT_ACTIVE" };
    const lab = Members.#normLabel(label);
    /* N285 (K275, K343): R21's refusal is its own condition, an expertise declared without a readable name, so it has
       its own code and its own row (C-96.13), no longer the `NO_LABEL` progressions and entities mint for theirs. */
    if (!lab) return Members.#noLabel("a declaration needs a label, such as 'CPA'");
    const cur = this.#expertiseState(memberId, lab);
    if (cur === "declared" || cur === "confirmed")
      return { ok: false, reason: "ALREADY_DECLARED", label: lab, state: cur };
    this.sql.exec(
      `INSERT INTO member_expertise (member_id,label,event,actor,created) VALUES (?,?,'declared',?,?)`,
      memberId, lab, memberId, this.#instant());
    return { ok: true, memberId, label: lab, state: "declared", confirmed: false,
             detail: localize("member-roster.index.declared_and_unconfirmed_which_costs_nothing", "declared and unconfirmed, which costs nothing: an unconfirmed entry carries the same capabilities, visibility and access as a confirmed one") };
  }

  /**
   * R18, R76, R79: an administrator vouching, INCLUDING for another administrator (4.9); with `withdraw`, taking a
   * confirmation back without a reason, as before R79.
   * @param {Object} [args]
   * @param {unknown} [args.memberId]
   * @param {unknown} [args.label]
   * @param {unknown} [args.by] the stamped caller
   * @param {unknown} [args.withdraw] truthy withdraws
   * @returns {NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, label: string, state: "confirmed" | "withdrawn", confirmed: boolean, by: unknown} & Object<string, unknown>)}
   * @bound label: normalised as R17's
   */
  expertiseConfirm({ memberId, label, by, withdraw = false } = {}) {
    /* R84 (N327, DEC-83). */
    if (!this.isAdministrator(by))
      return notAnAdmin(by, localize("member-roster.index.confirming_or_withdrawing_a_members_declared", "confirming or withdrawing a member's declared expertise"),
        { remedy: word("membership.remedy.active_administrator_group_confirm") });   /* R151 */
    const m = this.#expertiseSubject(memberId);
    if (!m) return noSuchMember(memberId);   /* R121 (N793): C-96.47 minted at its one site */
    const lab = Members.#normLabel(label);
    const cur = this.#expertiseState(memberId, lab);
    /* An administrator cannot introduce a label. Confirming something never
       declared would make this an assignment rather than a confirmation, and the
       whole point of 1.3 is that the two statements have two different authors. */
    /* R79 (DEC-376): a withdrawal took the declaration back with the confirmation, so a withdrawn label is confirmed only
       after the member declares it again. */
    if (cur === null || (cur === "withdrawn" && !withdraw))
      return { ok: false, reason: "NOT_DECLARED", label: lab,
               detail: localize("member-roster.index.this_member_has_not_declared", "this member has not declared that. An administrator confirms what a member claims and never introduces the claim, or it would be an assignment rather than a confirmation.") };
    if (!withdraw && cur === "confirmed") return { ok: false, reason: "ALREADY_CONFIRMED", label: lab };
    if (withdraw && cur !== "confirmed") return { ok: false, reason: "NOT_CONFIRMED", label: lab, state: cur };
    /* Supersede, never overwrite: the earlier confirmation stays readable. */
    this.sql.exec(
      `INSERT INTO member_expertise (member_id,label,event,actor,created) VALUES (?,?,?,?,?)`,
      memberId, lab, withdraw ? "withdrawn" : "confirmed", by, this.#instant());
    return { ok: true, memberId, label: lab, state: withdraw ? "withdrawn" : "confirmed",
             confirmed: !withdraw, by };
  }

  /** R79 (T51; DEC-386, DEC-376; `op=expertisewithdraw`): an administrator withdraws a confirmed expertise with a reason.
   *  The one `withdrawn` entry takes back the confirmation and the declaration together (the label then reads neither
   *  declared nor confirmed), and the earlier entries stay in its history (R19). */
  /**
   * @param {Object} [args]
   * @param {unknown} [args.memberId]
   * @param {unknown} [args.label]
   * @param {unknown} [args.reason] trimmed; empty is NO_REASON
   * @param {unknown} [args.by] the stamped caller
   * @returns {NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, label: string, state: "withdrawn", confirmed: false, by: unknown, reason: string} & Object<string, unknown>)}
   * @bound label: normalised as R17's
   */
  expertiseWithdraw({ memberId, label, reason, by } = {}) {
    if (!this.isAdministrator(by))
      return notAnAdmin(by, localize("member-roster.index.withdrawing_a_members_confirmed_expertise", "withdrawing a member's confirmed expertise"));   /* R28 */
    if (!this.#expertiseSubject(memberId)) return noSuchMember(memberId);   /* R49 */
    const why = String(reason ?? "").trim();
    if (!why)
      return { ok: false, reason: "NO_REASON",
               detail: localize("member-roster.index.a_withdrawal_is_recorded_with_a", "a withdrawal is recorded with a reason") };
    const lab = Members.#normLabel(label);
    const cur = this.#expertiseState(memberId, lab);
    if (cur === null)
      return { ok: false, reason: "NOT_DECLARED", label: lab,
               detail: localize("member-roster.index.this_member_has_not_declared", "this member has not declared that. An administrator confirms what a member claims and never introduces the claim, or it would be an assignment rather than a confirmation.") };
    if (cur !== "confirmed") return { ok: false, reason: "NOT_CONFIRMED", label: lab, state: cur };
    this.sql.exec(
      `INSERT INTO member_expertise (member_id,label,event,actor,created,reason) VALUES (?,?,'withdrawn',?,?,?)`,
      memberId, lab, by, this.#instant(), why);
    return { ok: true, memberId, label: lab, state: "withdrawn", confirmed: false, by, reason: why };
  }

  /**
   * R20: the roster view: current state per label, with the history behind it. Writes nothing.
   * @param {Object} [args]
   * @param {unknown} [args.memberId]
   * @returns {ExpertiseList}
   */
  expertiseList({ memberId } = {}) {
    const rows = this.#rows(
      `SELECT seq, label, event, actor, created, reason FROM member_expertise WHERE member_id=? ORDER BY seq`,
      memberId);
    /** @type {Map<string, Row>} each label's latest entry; `null` is no entries, as no argument is */
    const cur = new Map(null);
    for (const r of rows) cur.set(r.label, r);
    return { ok: true, memberId,
      expertise: [...cur.values()].map((r) => ({
        label: r.label, state: r.event, confirmed: r.event === "confirmed",
        by: r.actor, at: r.created,
        /* Both are surfaced so an interface can show WHICH of the two claims it
           is looking at, which is the entire function of the distinction. */
        history: rows.filter((h) => h.label === r.label)
          .map(/** @param {Row} h @returns {ExpertiseEvent} */ (h) => {
            if (h.reason) return { event: h.event, actor: h.actor, at: h.created, reason: h.reason };   /* R79 */
            return { event: h.event, actor: h.actor, at: h.created };
          }),
      })).sort((a, b) => a.label.localeCompare(b.label)),
      gates: "nothing" };
  }

  /* ---- the membership model's member half, Architecture sections 3 to 6 ----
   *
   * The arithmetic of section 4.7 lives in ONE place, `adminArithmetic`, and
   * every rule below reads it rather than restating it. The table in the
   * architecture document is the specification and R5's test (`test/m/membership/`)
   * asserts it row by row, because this is the part of the design that is cheap
   * to get subtly wrong and expensive to discover wrong.
   */
  /** @type {string[]} R1's vocabulary, exactly `contribute`, `publish`, `create_projects`; never `administer` */
  static CAPABILITIES = ["contribute", "publish", "create_projects"];

  /** Removal takes a MAJORITY OF ALL ADMINISTRATORS, counting the target in the
   *  denominator but not letting them vote, and ties do not eject.
   *
   *  That one sentence is what makes removal impossible at two without needing a
   *  special case, demands unanimity while the group is small enough for
   *  unanimity to be reasonable, and loosens as the group grows. A lone captured
   *  administrator can never eject anyone at any size. It fails only to a
   *  colluding majority, and nothing survives a colluding majority.
   *  @param {number} n the number of administrators
   *  @returns {AdminMath} */
  static adminMath(n) {
    const votesNeeded = Math.floor(n / 2) + 1;
    const eligibleVoters = Math.max(0, n - 1);
    return { administrators: n, votesNeeded, eligibleVoters, possible: votesNeeded <= eligibleVoters };
  }

  /** The table, computed rather than transcribed, so the code and the document
   *  cannot drift. Exposed as an op because a UI must be able to tell a group
   *  what it would take BEFORE they start a removal. R2.
   *  @returns {({ok: true, table: AdminMath[], live: AdminMath} & Object<string, unknown>)} the table for n = 1 to 9, and the live count's row */
  adminArithmetic() {
    /** @type {AdminMath[]} */
    const table = [];
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) table.push(Members.adminMath(n));
    return { ok: true, table, live: Members.adminMath(this.activeAdmins().length) };
  }

  /* Who counts as an administrator.
   *
   * The FOUNDING administrator has no members row. They claimed the instance by
   * spending ADMIN_TOKEN, which is what 4.1 describes: the solo participant is
   * the administrator, and the whole membership apparatus stays invisible until
   * a second person exists. Counting only member rows made a claimed instance
   * with one invited administrator look like a group of one, so the second
   * invitation was issued unilaterally when it should have needed consensus.
   * Found by the existing members suite failing, not by the new one.
   *
   * The founder is named `admin`, the credentials role they hold, and they
   * cannot be removed by vote: per 4.6 the holders of ADMIN_TOKEN are the root
   * of trust and every rule in the membership model sits beneath them.
   * Membership does not and cannot constrain them, and an interface that
   * implied otherwise would be lying. */
  /** @type {"admin"} */
  static ROOT_ADMIN = ROOT_ADMIN;

  /* R86 (N329): the administrators in a stated order: the founder first once the instance is claimed, then every active
     member with role `admin` in the order their member rows were created, ties broken by member id (`tasks` R1's
     "earliest active administrator" is the first after the founder). Writes nothing and never throws. */
  /** @returns {string[]} the founder first once claimed, then active administrators by creation, ties by id */
  activeAdmins() {
    const rows = this.#rows(`SELECT member_id FROM members WHERE role='admin' AND status='active'
                              ORDER BY created, member_id`)
      .map((r) => r.member_id);
    return this.#claimed() ? [Members.ROOT_ADMIN, ...rows] : rows;   /* R94 */
  }

  /* REC-159 — THE ROSTER ANSWERS §4.9's CUSTODIAL ACTS, and it is asked BEFORE anything is looked up,
   * so a caller with no standing learns nothing about the member or key it named. `by` is the control
   * plane's STAMP (op-declarations' `CUSTODIAL_ACTIONS`, applied by control-plane), relayed from the query and
   * never from a body.
   * THREE SHAPES AND THREE ANSWERS, each true of the caller:
   *   - a member's id — a signed-in session: admitted only if they are an ACTIVE administrator, else
   *     NOT_AN_ADMIN, by name, answered through `notAnAdmin` (R84), as at `memberCaps`;
   *   - `class:<cls>` — the operator's bearer, which BOB #22 RULED keeps these acts; the plane's
   *     `machineClasses` decides which classes reach here, and the record names the credential;
   *   - absent — a route with no plane in front of it. Nothing is attributed, and the row records
   *     `not recorded`, which is what it is.
   * ANSWERS NULL when the act may proceed. */
  /**
   * @param {unknown} by the control plane's stamp, absent when no plane stands in front
   * @param {string} act the caller's fixed phrase for its act
   * @returns {NotAnAdmin | null} null when the act may proceed
   */
  #custodialBar(by, act) {
    if (by === null || by === undefined || by === "") return null;
    if (String(by).startsWith(MACHINE_CLASS_PREFIX)) return null;
    /** @type {readonly unknown[]} */
    const admins = this.activeAdmins();
    if (admins.includes(by)) return null;
    return notAnAdmin(by, act);   /* R84 (N324): C-96.1 minted at its one site */
  }

  /* D-134 / DEC-49 — THE CUSTODIAL ACTS' REFUSALS, BUILT FROM C-96's ROWS. `reason` AND `code` carry the
   * same literal, `#leadRefusal`'s precedent: every existing caller reads `reason`, the guard and the
   * surfaces read `code`. The code is a STRING LITERAL at each call site, never a variable. */
  /**
   * @param {keyof CustodialChecksRows} code one of C-96's codes, a literal at each call site
   * @param {string} detail one fixed sentence
   * @param {Object<string, unknown>} [extra] the caller's own fields, after the row's and before `detail`
   * @returns {Refusal}
   */
  static #custodialRefusal(code, detail, extra) {
    const row = CUSTODIAL_CHECKS[code];
    return { ok: false, reason: code, code, check: row.check, translation: row.translation,
             ...(extra || {}), detail };
  }

  /* REC-159: the stored actor, or the stated absence of one. */
  /** @param {unknown} v the stored actor @returns {string} `v` when a non-empty string, else `not recorded` */
  static #statusBy(v) { return typeof v === "string" && v !== "" ? v : "not recorded"; }

  /** A row's `capabilities` (`members` or `join_doors`), this module's own column (R2), decoded: the stored list, `[]` when none or unreadable.
   *  @param {{capabilities: string | null}} row @returns {string[]} */
  #capsOf(row) {
    try {
      const v = /** @type {null | boolean | number | string | unknown[] | Object<string, unknown>} a JSON value */ (
        JSON.parse(row.capabilities || "[]"));
      /* The module writes this column only as a list of R1's words (memberCaps, memberAdd, the doors), so its own
         data is decoded as that list. */
      return isList(v) ? /** @type {string[]} */ (v) : [];
    }
    catch { return []; }
  }

  /** Set a member's capabilities. NOT a route to administrator status: that is
   *  granted and removed only by the section 4 process, and 4.4 says no
   *  administrator may strip another, so this refuses to touch either side of
   *  that line. */
  /*  D-136 ADDS `by`, AND IT IS READ RATHER THAN RECORDED. Section 4.9 makes
   *  setting capabilities a custodial act of an ADMINISTRATOR, and the control
   *  plane now stamps `by` from the session (op-declarations' `GOVERNANCE_ACTIONS`, applied by control-plane).
   *  A stamp nothing consults is a mechanism believed on the strength of its
   *  EXISTENCE rather than its behaviour, so the check sits here beside
   *  `adminEndorse`'s and `adminRemove`'s, which asked the same question of the
   *  same roster before this item and were whole except for who supplied the
   *  answer. A bearer credential stamps `class:<cls>`, which is in no roster,
   *  so it is refused here even if the control plane's fence in front of it were
   *  removed (R9's test in `test/m/membership/not-an-admin-visibility.test.mjs`
   *  asks it with a bearer's stamp and no fence in front).
   *
   *  IT IS ASKED BEFORE `NO_SUCH_MEMBER`, deliberately: who may ask is settled
   *  before the record answers whether a member exists, so a caller with no
   *  standing cannot use this op to enumerate the roster. */
  /**
   * R6: replaces a member's capabilities exactly.
   * @param {Object} [args]
   * @param {unknown} [args.memberId]
   * @param {unknown} [args.capabilities] a list of R1's words
   * @param {unknown} [args.by] the stamped caller
   * @returns {NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, capabilities: unknown[], by: unknown} & Object<string, unknown>)}
   */
  memberCaps({ memberId, capabilities, by } = {}) {
    /** @type {readonly unknown[]} */ const admins = this.activeAdmins();
    if (!by || !admins.includes(by)) return notAnAdmin(by, localize("member-roster.index.setting_a_members_capabilities", "setting a member's capabilities"));   /* R84 */
    const m = this.#one(`SELECT member_id, role FROM members WHERE member_id=?`, memberId);
    if (!m) return noSuchMember(memberId);   /* R121 (N793): C-96.47 minted at its one site */
    /** @type {unknown[] | null} */ const want = isList(capabilities) ? capabilities : null;
    if (!want) return { ok: false, reason: "BAD_CAPABILITY", detail: localize("member-roster.index.capabilities_is_an_array", "capabilities is an array") };
    if (want.includes("administer") || m.role === "admin")
      return { ok: false, reason: "NOT_A_CAPABILITY_GRANT",
               detail: localize("membership.index.administrator_status_is_granted_and", "administrator status is granted and removed only by the section 4 process, never by editing a field. 4.4: no administrator may strip another.") };
    /** @type {readonly unknown[]} */ const vocabulary = Members.CAPABILITIES;
    const bad = want.filter((c) => !vocabulary.includes(c));
    if (bad.length) return { ok: false, reason: "BAD_CAPABILITY", got: bad, known: Members.CAPABILITIES };
    this.sql.exec(`UPDATE members SET capabilities=?, updated=? WHERE member_id=?`,
      JSON.stringify(want), this.#instant(), memberId);
    /* `by` travels back in the answer for `adminRemove`'s reason — an act the
       record attributes to a person should say whom it attributed it to, at the
       moment it is performed, so a caller can see the server's answer rather
       than its own. */
    return { ok: true, memberId, capabilities: want, by };
  }

  /** Endorse a proposed administrator. Addition above the second requires the
   *  CONSENSUS of every existing administrator, and that is the load-bearing
   *  half of 4.7: without it a captured administrator recruits confederates and
   *  manufactures the majority that ejects the honest ones. */
  /**
   * R3: an administrator's endorsement of a proposed administrator; the last one issues the invitation, returned once.
   * @param {Object} [args]
   * @param {unknown} [args.memberId]
   * @param {unknown} [args.by] the stamped caller
   * @returns {Promise<NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, invite: string, expires: string, endorsedBy: string[]} & Object<string, unknown>)>}
   *   CONSENSUS_REQUIRED, with `have` and `awaiting`, records the endorsement
   */
  async adminEndorse({ memberId, by } = {}) {
    /* R6 (T38, K2276): the caller's standing first, so no one who may not act learns whether a member exists. */
    const admins = this.activeAdmins();
    /** @type {readonly unknown[]} the same list, asked of a stamp of any kind */ const asked = admins;
    if (!by || !asked.includes(by)) return notAnAdmin(by, localize("member-roster.index.endorsing_a_proposed_administrator", "endorsing a proposed administrator"));   /* R84 */
    const m = this.#one(`SELECT member_id, status, role, invite_days FROM members WHERE member_id=?`, memberId);
    if (!m) return noSuchMember(memberId);   /* R121 (N793): C-96.47 minted at its one site */
    /* N335: C-96.14, this module's row (K275). */
    /* DEC-49 REGION is-endorse-proposed */
    if (m.status !== "proposed") {
      const row = MEMBERSHIP_CHECKS.NOT_PROPOSED;
      return { ok: false, reason: "NOT_PROPOSED", code: "NOT_PROPOSED", check: row.check, translation: row.translation,
               status: m.status,
               detail: localize("membership.index.only_a_member_whose_status", "only a member whose status is 'proposed' is endorsed as an administrator (4.7), and this member's is not. Nothing was written.") };
    }
    /* END DEC-49 REGION is-endorse-proposed */
    const now = this.#instant();
    this.sql.exec(`INSERT OR REPLACE INTO admin_votes (kind,target,voter,reason,created) VALUES ('add',?,?,?,?)`,
      memberId, by, null, now);
    const have = this.#rows(`SELECT voter FROM admin_votes WHERE kind='add' AND target=?`, memberId)
      .map((r) => r.voter).filter((v) => admins.includes(v));
    const awaiting = admins.filter((a) => !have.includes(a));
    if (awaiting.length)
      return { ok: false, reason: "CONSENSUS_REQUIRED", memberId, have: have.sort(), awaiting: awaiting.sort(),
               detail: localize("member-roster.index.every_existing_administrator_must_endorse", "every existing administrator must endorse an addition beyond the second") };
    /* Consensus reached: the invitation is issued now, and the plaintext code
       appears exactly once, here, as it does for any other invitation. */
    const invite = Members.#rand(16);
    const hash = await Members.#sha256(invite);
    /* R97: the invitation expires as R13's does, after the days chosen at `memberAdd` (kept on the proposal), or 7. */
    const days = typeof m.invite_days === "number" && Number.isInteger(m.invite_days) ? m.invite_days : Members.INVITE_DAYS_DEFAULT;
    const expires = Members.#expiresAt(now, days);
    /* D-610 (BOB #35, 2026-09-25): the transition is the act of the administrator whose vote COMPLETED
       the consensus, so `status_by` names `by` — not the proposer the row carried from `memberAdd`. */
    this.sql.exec(`UPDATE members SET status='invited', invite_hash=?, invite_expires=?, status_by=?, status_at=?, updated=? WHERE member_id=?`,
      hash, expires, by, now, now, memberId);
    return { ok: true, memberId, invite, expires, endorsedBy: have.sort() };
  }

  /**
   * R4, R5: vote to remove an administrator. Section 4.7. A carried removal revokes the target and tells R25's listeners.
   * @param {Object} [args]
   * @param {unknown} [args.memberId] the target
   * @param {unknown} [args.by] the stamped caller
   * @param {unknown} [args.reason] trimmed; empty is NO_REASON
   * @returns {NotAnAdmin | NoSuchMember | Refusal | (AdminMath & ({ok: true, memberId: unknown, removed: true, deciders: unknown[], reasons: unknown[], alsoDo: string} & Object<string, unknown>))}
   *   VOTES_SHORT, with `have`, `need` and `deciders`, records the vote
   */
  adminRemove({ memberId, by, reason } = {}) {
    /* R7 (T38, K2276): the caller's standing first, before any fact about the target, so no one who may not act
       learns whether a member exists, is an administrator, or is the founder. */
    const admins = this.activeAdmins();
    /** @type {readonly unknown[]} the same list, asked of a stamp of any kind */ const asked = admins;
    if (!by || !asked.includes(by)) return notAnAdmin(by, localize("member-roster.index.voting_to_remove_an_administrator", "voting to remove an administrator"));   /* R84 */
    /* The founding administrator is the root of trust (4.6) and is not
       removable by the membership model, because the membership model runs on
       an instance they control. Saying so plainly is an obligation of 4.6: no
       interface may describe the administrator model as though it bounds this
       power, because it does not. The escape hatch in the other direction is
       replacing ADMIN_TOKEN in the hosting dashboard, which returns the
       instance to unclaimed. */
    if (memberId === Members.ROOT_ADMIN)
      return { ok: false, reason: "ROOT_OF_TRUST",
               detail: localize("membership.index.the_founding_administrator_holds_admin_2", "the founding administrator holds ADMIN_TOKEN and cannot be removed from inside the application. Whoever can set ADMIN_TOKEN can take the team over, and there is no arrangement in which nobody holds that power, because your team's Civicsmith runs in somebody's hosting account. The remedy is at the hosting account, not here (section 4.6).") };
    const m = this.#one(`SELECT member_id, role, status FROM members WHERE member_id=?`, memberId);
    if (!m) return noSuchMember(memberId);   /* R121 (N793): C-96.47 minted at its one site */
    /* D-134: the TARGET is not an administrator — a different fact from the CALLER not being one, which is
       what NOT_AN_ADMIN says at every other site, so it carries its own code and its own canned sentence. */
    /** @type {(code: keyof CustodialChecksRows, detail: string, extra?: Object<string, unknown>) => Refusal} */
    const refusal = (code, detail, extra) => Members.#custodialRefusal(code, detail, extra);
    /* DEC-49 REGION is-remove-target-admin */
    if (m.role !== "admin")
      return refusal("TARGET_NOT_AN_ADMIN",
        "this member is not an administrator, so there is no administrator to remove; an ordinary member "
      + "is deactivated with op=memberset", { memberId });
    /* END DEC-49 REGION is-remove-target-admin */
    if (memberId === by) return { ok: false, reason: "TARGET_CANNOT_VOTE",
      detail: localize("member-roster.index.the_target_is_counted_in_the", "the target is counted in the denominator but does not vote") };
    const why = String(reason ?? "").trim();
    if (!why) return { ok: false, reason: "NO_REASON", detail: localize("member-roster.index.removals_are_recorded_with_a_reason", "removals are recorded with a reason") };

    const math = Members.adminMath(admins.length);
    if (!math.possible)
      return { ok: false, reason: "IMPOSSIBLE_AT_TWO", ...math,
               detail: localize("membership.index.removal_takes_votesneeded_of_administrators", "removal takes {votesNeeded} of {administrators} administrators and only {eligibleVoters} may vote, so it cannot be carried. That is the rule working, not a defect: a lone administrator must never be able to eject the other.", { votesNeeded: String(math.votesNeeded), administrators: String(math.administrators), eligibleVoters: String(math.eligibleVoters) }) };

    if (this.#one(`SELECT voter FROM admin_votes WHERE kind='remove' AND target=? AND voter=?`, memberId, by))
      return { ok: false, reason: "ALREADY_VOTED", by };
    const now = this.#instant();
    this.sql.exec(`INSERT INTO admin_votes (kind,target,voter,reason,created) VALUES ('remove',?,?,?,?)`,
      memberId, by, why, now);

    const votes = this.#rows(`SELECT voter, reason FROM admin_votes WHERE kind='remove' AND target=?`, memberId)
      .filter((v) => admins.includes(v.voter) && v.voter !== memberId);
    if (votes.length < math.votesNeeded)
      return { ok: false, reason: "VOTES_SHORT", memberId, have: votes.length, need: math.votesNeeded,
               ...math, deciders: votes.map((v) => v.voter).sort() };

    /* Carried. Revocation is immediate and takes sessions and signing keys with it, exactly as an ordinary
       revocation does: R79's listeners are told in this act, and `credentials`' (its R16) ends the sessions and
       revokes the keys, naming the same actor. */
    /* D-610 (BOB #35, 2026-09-25): the removal is recorded under the administrator whose vote CARRIED it. */
    this.sql.exec(`UPDATE members SET status='revoked', status_by=?, status_at=?, updated=? WHERE member_id=?`, by, now, now, memberId);
    if (m.status !== "revoked") this.#announceRevoked(memberId, by, now);   /* N123, R8 */
    return { ok: true, memberId, removed: true, ...math,
             deciders: votes.map((v) => v.voter).sort(), reasons: votes.map((v) => v.reason).filter(Boolean),
             alsoDo: word("membership.also_do") };   /* R151 */
  }

  /**
   * R9 to R11, R33: an administrator adds a member, `invited` with an invitation returned once; an administrator while
   * two or more exist is `proposed` (CONSENSUS_REQUIRED, recording the proposer's endorsement).
   * @param {{memberId?: unknown, cover?: unknown, role?: unknown, capabilities?: unknown, expertise?: unknown, expiresInDays?: unknown, by?: unknown} & Object<string, unknown>} [args]
   *   `memberId`; `cover`; `role`, `admin` or else an ordinary member; `capabilities`, a list whose words outside R1's
   *   vocabulary are dropped, absent `["contribute"]`; `expertise`, refused whenever given (EXPERTISE_IS_NOT_ASSIGNED);
   *   `expiresInDays`; `by`, the stamped caller. Any other field (a `name`) is not read: the cover is `cover` alone
   * @returns {Promise<NotAnAdmin | Refusal | ({ok: true, memberId: unknown, invite: string, expires: string, role: "admin" | "member", capabilities: unknown[], invited_by: string} & Object<string, unknown>)>}
   * @bound memberId: 2 to 41 of a-z, 0-9 and -, starting with a letter or digit, never `admin`
   * @bound expiresInDays: a whole number from 1 to 30, absent is 7
   */
  async memberAdd({ memberId, cover, role = "member", capabilities = null,
                    expertise = null, expiresInDays = undefined, by = null } = {}) {
    /* REC-159: the roster first — before the id is judged or looked up. */
    const barAdd = this.#custodialBar(by, localize("member-roster.index.adding_a_member", "adding a member"));
    if (barAdd) return barAdd;
    /* K57: the field is a cover, and `name` is no longer read as an alias of it (two words for one thing is how
       drift starts; a legal name is the exposure the cover exists to prevent). */
    const label = typeof cover === "string" && cover.trim() ? cover : null;
    /* D-134: C-55's row answers as it always did; every other refusal here is C-96's (DEC-49). */
    /* MEMBER_ID_RESERVED is MEMBER_ID_CHECKS' one code; every code a call here names is a literal of one table. */
    /** @type {(code: keyof CustodialChecksRows | keyof MemberIdChecksRows, detail: string, extra?: Object<string, unknown>) => Refusal} */
    const refusal = (code, detail, extra) => {
      if (code !== "MEMBER_ID_RESERVED") return Members.#custodialRefusal(code, detail, extra);
      const row = MEMBER_ID_CHECKS[code];
      return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail, memberId };
    };
    /* DEC-49 REGION is-member-add-id */
    if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(memberId || ""))
      return refusal("BAD_MEMBER_ID", localize("member-roster.index.lowercase_letters_digits_and_dashes", "lowercase letters, digits and dashes, 2 to 41 characters"));
    /* END DEC-49 REGION is-member-add-id */
    /* REC-132 / D-422 / C-55.1: the founder's name is not an id anybody else may hold.
       The pattern above admits it and nothing else reserved it, so a member enrolled as
       `admin` would have been read as the founder by every name-keyed check
       (`isAdministrator`, `activeAdmins`). Refused BEFORE the EXISTS test and before
       anything is written, whoever asks and whatever role is asked for. */
    /* DEC-49 REGION is-member-id-reserved */
    if (memberId === Members.ROOT_ADMIN)
      return refusal("MEMBER_ID_RESERVED",
        localize("membership.index.root_admin_names_the_founding", "'{ROOT_ADMIN}' names the founding administrator of your team's Civicsmith; no member may be enrolled under it", { ROOT_ADMIN: String(Members.ROOT_ADMIN) }));
    /* END DEC-49 REGION is-member-id-reserved */
    /* DEC-49 REGION is-member-add-shape */
    if (!label || typeof label !== "string")
      return refusal("NO_COVER",
        localize("member-roster.index.a_cover_is_the_label_you", "a cover is the label you use to tell participants apart; it need not be, and often should not be, a legal name"));
    if (this.#one(`SELECT member_id FROM members WHERE member_id=?`, memberId))
      return refusal("EXISTS", localize("membership.index.a_member_row_already_holds", "a member row already holds the id '{memberId}'; nothing was written", { memberId: String(memberId) }), { memberId });
    /* END DEC-49 REGION is-member-add-shape */

    /* D-51. v1.4 let an administrator ASSIGN expertise when creating the
       invitation, and v2 1.3 forbids exactly that: a member declares what they
       hold and an administrator confirms it, and an administrator who could
       introduce the label would be making an assignment wearing a
       confirmation's name. Refused rather than ignored, because silently
       dropping a caller's argument is how the two copies drifted apart in the
       first place. */
    if (expertise !== null && expertise !== undefined)
      return { ok: false, reason: "EXPERTISE_IS_NOT_ASSIGNED",
               detail: "expertise is declared by the member and then confirmed by an administrator "
                     + "(section 1.3). It is not set when the invitation is created, because an "
                     + "administrator who could introduce the label would be assigning it rather than "
                     + "confirming it. Use op=expertisedeclare and op=expertiseconfirm." };
    /* R97 (DEC-133 (2)): how long the invitation lasts, judged last (R12's order). */
    const days = Members.#expiryRefusal(expiresInDays);
    if (typeof days !== "number") return days;

    const wantAdmin = role === "admin";
    const admins = this.activeAdmins();
    /* DEC-134 (1), (7): one administrator is enough, and an ordinary member may be invited from the start. The old
       floor (`ADMINS_FIRST`, C-96.5: no ordinary member until two administrators exist) is retired; a second
       administrator is a recommendation setup makes once (`instance-setup`), never a gate here. */

    /** @type {readonly unknown[]} */ const vocabulary = Members.CAPABILITIES;
    /** @type {unknown[]} */
    const caps = isList(capabilities) ? capabilities.filter((/** @type {unknown} */ c) => vocabulary.includes(c))
                                             : ["contribute"];
    const now = this.#instant();

    /* 4.7 addition. The first administrator may add a second unilaterally,
       because a group of one has nobody to consult. Every subsequent addition
       needs the consensus of all existing administrators: without that, a
       captured administrator recruits confederates and manufactures the majority
       that ejects the honest ones. */
    /* D-134 (BOB #35): the stamped actor is the INVITER, on every path. */
    const inviter = by || null;
    if (wantAdmin && admins.length >= 2) {
      this.sql.exec(
        `INSERT INTO members (member_id,cover,handle,role,status,invite_hash,capabilities,created,updated,status_by,invited_by,
                              invite_days,door)
         VALUES (?,?,NULL,'admin','proposed',NULL,?,?,?,?,?,?,'administrator')`,
        memberId, label, JSON.stringify(caps), now, now, by || null, inviter, days);
      /* REC-156: `by` is the control plane's STAMP, relayed from the query by the
         dispatch and never taken from the caller's body — so this row is the
         PROPOSER'S own endorsement. The founder's session is stamped `admin`; a
         bearer is stamped `class:<cls>`, which no roster holds, so it records none. */
      /** @type {readonly unknown[]} the same list, asked of a stamp of any kind */ const asked = admins;
      if (by && asked.includes(by))
        this.sql.exec(`INSERT OR REPLACE INTO admin_votes (kind,target,voter,reason,created) VALUES ('add',?,?,NULL,?)`,
          memberId, by, now);
      const have = this.#rows(`SELECT voter FROM admin_votes WHERE kind='add' AND target=?`, memberId)
        .map((r) => r.voter).filter((v) => admins.includes(v));
      /* DEC-49 REGION is-admin-consensus */
      return refusal("CONSENSUS_REQUIRED",
        localize("membership.index.adding_an_administrator_beyond_the", "adding an administrator beyond the second requires the consensus of every existing administrator. No invitation is issued until they have all endorsed it."),
        { memberId, proposed: true, have: have.sort(), awaiting: admins.filter((a) => !have.includes(a)).sort() });
      /* END DEC-49 REGION is-admin-consensus */
    }

    const invite = Members.#rand(16);
    const hash = await Members.#sha256(invite);
    const expires = Members.#expiresAt(now, days);
    this.sql.exec(
      `INSERT INTO members (member_id,cover,handle,role,status,invite_hash,capabilities,created,updated,status_by,invited_by,
                            invite_expires,door)
       VALUES (?,?,NULL,?,?,?,?,?,?,?,?,?,'administrator')`,
      memberId, label, wantAdmin ? "admin" : "member", "invited", hash,
      JSON.stringify(caps), now, now, by || null, inviter, expires);
    /* The plaintext invite appears exactly once, here, for handing to the
       person. It is never readable again. R11 (DEC-134 (3)): no hosting-access question rides on it. */
    return { ok: true, memberId, invite, expires, role: wantAdmin ? "admin" : "member", capabilities: caps,
             invited_by: Members.#statusBy(inviter) };
  }

  /* An invitation is a BURNER: the token in the URL is the whole credential, and
   * after use the URL resolves to nothing and carries no record of what it
   * formerly addressed (Membership Architecture section 6).
   *
   * The previous scheme put `<memberId>:<code>` in the link, so anyone who saw a
   * leaked or archived one learned who had been invited. The token is now opaque
   * and the member id is never in it, never returned by this lookup, and never
   * needed to enrol.
   *
   * A SPENT token and a token that never existed return byte-identical answers.
   * That is the security property and not tidiness: a response distinguishing
   * them would confirm to whoever found the archived link that it had once
   * addressed somebody real, which is exactly what the burner is for. */
  /** @type {Refusal} builds NO_SUCH_INVITATION, the one answer for an invitation that is not live */
  static #INVITE_MISS = { ok: false, reason: "NO_SUCH_INVITATION",
    detail: localize("membership.index.this_invitation_is_not_live", "this invitation is not live. An invitation is spent the moment it is used, and a spent one cannot be told apart from one that never existed, nor from one that expired or was withdrawn.") };

  /** The live invitation `invite` spends: its member row, or null when it is not live (spent, expired, withdrawn, unknown).
   *  @param {unknown} invite the burner token as given @returns {Promise<Row | null>} */
  async #invited(invite) {
    if (typeof invite !== "string" || !/^[0-9a-f]{16,64}$/.test(invite)) return null;
    const hash = await Members.#sha256(invite);
    /* Looked up BY HASH, so the store never holds a usable invitation and a
       leaked database is not a set of live credentials. */
    const m = this.#one(
      `SELECT member_id, cover, role, status, capabilities, invite_expires
       FROM members WHERE invite_hash=? AND status='invited'`, hash);
    /* R97: an expired invitation answers as a spent one, byte for byte, and nothing revives it (no act moves an
       expiry). One made before invitations expired (NULL) stays as it was made. */
    return m && !Members.#expired(m.invite_expires, this.#nowMs()) ? m : null;
  }

  /** R12: what a burner URL resolves to. Unauthenticated by necessity: the invitee
   *  holds no credential yet, which is what the invitation is for. Never the member id.
   *  @param {Object} [args]
   *  @param {unknown} [args.invite] the invitation
   *  @returns {Promise<Refusal | ({ok: true, cover: unknown, role: unknown, capabilities: unknown[], expertise: ExpertiseEntry[]} & Object<string, unknown>)>}
   *    a spent, expired, withdrawn and unknown invitation answer the identical NO_SUCH_INVITATION */
  async inviteLook({ invite } = {}) {
    const m = await this.#invited(invite);
    if (!m) return { ...Members.#INVITE_MISS };
    /* The cover and capabilities are shown because the invitee is entitled to
       see what they are being asked to join as. The member id is NOT: it is the
       administrator's handle on them inside the roster, and the record will show
       the handle they are about to choose instead. */
    /* K57 (R15): `expertise` is the member's own record as R24 answers it (`member_expertise`), which for an
       invitee is empty: expertise is declared by an active member and never assigned by an invitation. */
    return { ok: true, cover: m.cover, role: m.role, capabilities: this.#capsOf(m),
             expertise: this.expertiseList({ memberId: m.member_id }).expertise };
  }

  /**
   * R13, R32, R43: an invitee becomes an active member with the handle chosen, spending the invitation.
   * @param {{invite?: unknown, handle?: unknown, password?: unknown} & Object<string, unknown>} [args] `invite`; `handle`, trimmed; `password`,
   *   set through the registered setter and never stored here; any other field (a cover, a role, capabilities) is not read
   * @returns {Promise<Refusal | ({ok: true, memberId: unknown, handle: string, courtStatement?: string} & Object<string, unknown>)>}
   *   `courtStatement` only while the court notice is `tell`
   * @bound handle: R9's pattern; never `admin`, the founder's, or any handle a member holds or held
   * @bound password: at least 12 characters
   */
  async enroll({ invite, handle, password } = {}) {
    /* No member id. The token identifies the invitation, and requiring the id as
       well meant the link had to carry it, which is what leaked the invitee. */
    const m = await this.#invited(invite);
    if (!m) return { ...Members.#INVITE_MISS };
    /* The handle is the member's OWN name and the one the record shows, so it is
       chosen here and not by the administrator who issued the invitation. Unique
       across the instance, because a roster in which two people can answer to one
       name defeats the purpose of having one. */
    const h = String(handle ?? "").trim();
    const refused = this.#handleRefusal(h, m.member_id);
    if (refused) return refused;
    if (typeof password !== "string" || password.length < 12)
      return { ok: false, reason: "PASSWORD_TOO_SHORT", minimum: 12 };
    /* R95 (K774): the password is set by the registered setter, inside this act and before anything here is
       written, so a setter that did not write leaves the invitation live and the member as they were. */
    if (!(await this.#setEnrolmentPassword(`member:${m.member_id}`, password))) return Members.#enrolNotRecorded();
    /* Cover, capabilities and role are the administrator's and are NOT read from
       this call. An invitee who posts their own is ignored rather than refused,
       because the fields are not theirs to send and naming them in an error
       would teach a caller to try. Section 6: already attached, not editable.
       The invite hash is cleared, so the burner URL resolves to nothing
       afterwards and a leaked or archived link is inert. */
    /* D-610 (BOB #35, 2026-09-25): enrolment is the MEMBER'S own act, so `status_by` names them and no
       longer carries the inviter's stamp onto a status the inviter did not set. */
    this.sql.exec(`UPDATE members SET status='active', handle=?, invite_hash=NULL, status_by=?, status_at=?, updated=? WHERE member_id=?`,
      h, m.member_id, this.#instant(), this.#instant(), m.member_id);
    /* R108 (DEC-136 (1)): while the group chose to tell its members, the joining statement, given here once (an
       enrolment succeeds once per member); otherwise the key is absent. */
    return { ok: true, memberId: m.member_id, handle: h,
             ...(this.courtNotice().choice === "tell" ? { courtStatement: Members.COURT_STATEMENT } : {}) };
  }

  /* R16, R144: the one judgment of a chosen handle, `h` already trimmed, for an enrolment and for the founder's set:
     `NO_HANDLE`, `BAD_HANDLE` (R12's pattern), then `HANDLE_TAKEN` (R16 (T40, T46; DEC-184 (1), DEC-186 (2), DEC-196): taken
     when another member holds it now, whatever their status (a member who has left keeps theirs), or held it before, the
     founder's included, R144; `admin` always, R141). `self` is the member who may keep it, none for the founder. Null when
     the handle is free. */
  /** @param {string} h @param {unknown} self @returns {Refusal | null} builds NO_HANDLE, BAD_HANDLE or HANDLE_TAKEN */
  #handleRefusal(h, self) {
    if (!h) return { ok: false, reason: "NO_HANDLE",
      detail: localize("membership.index.choose_a_handle_it_is", "choose a handle. It is what the record shows: the author of a promotion, the attestor of a ratification, the participant list of a project. It is yours, not the label the administrator used to invite you.") };
    if (!Members.HANDLE_PATTERN.test(h))
      return { ok: false, reason: "BAD_HANDLE", detail: localize("member-roster.index.lowercase_letters_digits_and_dashes", "lowercase letters, digits and dashes, 2 to 41 characters") };
    if (this.#heldByAnother(h, self)) return { ok: false, reason: "HANDLE_TAKEN", handle: h };
    return null;
  }

  /* R95: the enrolment whose password could not be set. Nothing was written, the invitation is still live, and the
     answer says so; its row is this module's C-96.18. */
  /** @returns {Refusal} builds ENROL_NOT_RECORDED */
  static #enrolNotRecorded() {
    /* DEC-49 REGION is-enrol-password-set */
    const row = MEMBERSHIP_CHECKS.ENROL_NOT_RECORDED;
    return { ok: false, reason: "ENROL_NOT_RECORDED", code: "ENROL_NOT_RECORDED", check: row.check,
             translation: row.translation,
             detail: localize("membership.index.the_password_could_not_be", "the password could not be recorded, so the enrolment did not happen: the member is not active and the invitation is still live. Nothing was written.") };
    /* END DEC-49 REGION is-enrol-password-set */
  }

  /** R71: a member's projects as the caller's `projectsOf` answers them; `[]` without a function, for an answer that is
   *  not a list, and when it throws.
   *  @param {unknown} projectsOf the caller's `(memberId, viewer) => list` @param {string} memberId @param {unknown} viewer
   *  @returns {unknown[]} */
  static #projects(projectsOf, memberId, viewer) {
    if (typeof projectsOf !== "function") return [];
    try { /** @type {unknown} */ const got = projectsOf(memberId, viewer); return isList(got) ? got : []; } catch { return []; }
  }

  /* R71 (T51; K624; split map §3 seam 4): the projects of a member are given by the caller, never read here.
     `projectsOf(memberId, viewer)` answers the list `membership` R18's rule gives that member for that viewer; it is called
     only for an administrator's roster (`administer`), for each row and for the founder's, in that order. Without a
     function, when it answers anything but a list, or when it throws, a row's `projects` is `[]`. */
  /**
   * R14, R62, R71: the roster; `cover` and an administrator's fields only when `administer` is the control plane's stamp.
   * Writes nothing.
   * @param {Object} [args]
   * @param {unknown} [args.administer] the administer stamp, true or "1"; anything else is a member's roster
   * @param {unknown} [args.viewer] handed to `projectsOf`
   * @param {unknown} [args.projectsOf] `(memberId, viewer) => list`, called for an administrator's roster only
   * @returns {{members: RosterRow[]}} the founder's row first once claimed, then the rows by member id
   */
  memberList({ administer, viewer = null, projectsOf = null } = {}) {
    /* THE COVER↔HANDLE PROJECTION (Membership Architecture v1 §3 and v2 §3,
       identical and unambiguous: "Pairing. Only administrators see cover and
       handle together"), and it is a PROJECTION rather than a refusal, because
       the same section says "Members and the public see handles". A member
       legitimately needs this roster — the participant list of a project, the
       author of a promotion, the attestor of a ratification — so the answer is
       the handle roster with the pairing withheld, never a closed door.
       D-157, MEASURED 2026-08-02: before this, an ordinary member's session and
       the shared MEMBER_TOKEN each received `handle` AND `cover` for every
       member, byte-identical to the administrator's view, while three comments
       in this source said the op was admin-only.

       THE STAKE, said here because this is the line that keeps it. schema.mjs
       on `members.cover`: the cover-and-handle split exists precisely so that a
       roster seized or subpoenaed does not deanonymise the group. A handle is
       already public — the record shows it. A cover is the administrator's
       private label for a person. Either one alone is inert; TOGETHER they are
       the map from the public record back to the people in it, and withholding
       that map from everyone who is not an administrator is the whole mechanism.
       This is the rare defect whose blast radius is OUTSIDE the project: the
       people in the roster are the ones it costs.

       `cover` is therefore NOT SELECTED for a caller who does not administer.
       The key is ABSENT from the row, not null and not blank — a key that is
       present and empty still confirms to whoever is asking that a pairing
       exists to be compelled.

       FAIL CLOSED. `administer` is stamped by the CONTROL PLANE from the
       credential that authenticated (control-plane, beside the D-15 viewer stamp)
       and is never taken from the request, the same impostor rule `viewer`,
       `author`, `by` and `owner` follow. Anything that is not the affirmative
       stamp — absent, blank, a caller's invention, a direct-DO route that
       forgot it — yields the handle roster, so a bypass of the stamp loses the
       pairing rather than leaking it. */
    const pairs = administer === true || administer === "1";
    const rows = this.#rows(
      `SELECT member_id, ${pairs ? "cover, " : ""}handle, role, status, status_by, invited_by, capabilities, pairing_published, created, updated,
              CASE WHEN invite_hash IS NULL THEN 0 ELSE 1 END AS invite_pending,
              door, approved_by, invite_expires, invite_withdrawn
       FROM members ORDER BY member_id`).map(/** @returns {RosterRow} */ ({ door, approved_by, invite_expires, invite_withdrawn, ...r }) => {
         /* Each row is written out key by key, in the statement's column order and then the keys added after them, so
            it holds exactly the keys the statement answers (`cover` only on an administrator's roster). */
         const { member_id, handle, role, status, created, updated, invite_pending } = r;
         const status_by = Members.#statusBy(r.status_by);     /* REC-159: who set the status, or `not recorded` */
         const invited_by = Members.#statusBy(r.invited_by);   /* D-134 (BOB #35): who invited them, or `not recorded` */
         const capabilities = this.#capsOf(r);
         const pairing_published = r.pairing_published === 1;  /* R19 */
         /* D-51: served from `member_expertise`, not from the dead column on
            this row. Two places answering the same question, one of them never
            updated, is the shape that produces a roster nobody can trust. */
         const expertise = this.expertiseList({ memberId: r.member_id }).expertise;
         /* R17 (T46; DEC-197): no `formerly` key: a handle is chosen at joining and never changed. */
         if (!pairs) return { member_id, handle, role, status, status_by, invited_by, capabilities, pairing_published,
                              created, updated, invite_pending, expertise };
         const cover = r.cover;
         const projects = Members.#projects(projectsOf, r.member_id, viewer);   /* R18, R71: an administrator's roster */
         /* R105: how each came in and their invitation, for an administrator's roster only. */
         const came = door ?? "administrator", approvedBy = approved_by ?? null;
         const expires = r.status === "proposed" ? null : invite_expires ?? null;
         const invitation = Members.#invitationState(r, invite_expires, invite_withdrawn, this.#nowMs());
         /* R83 (T52): a proposed administrator's endorsements, as R3 answers them; no other row has the key. */
         if (r.status === "proposed" && r.role === "admin")
           return { member_id, cover, handle, role, status, status_by, invited_by, capabilities, pairing_published, created,
                    updated, invite_pending, expertise, projects, door: came, approvedBy, expires, invitation,
                    endorsements: this.#endorsements(r.member_id) };
         return { member_id, cover, handle, role, status, status_by, invited_by, capabilities, pairing_published, created,
                  updated, invite_pending, expertise, projects, door: came, approvedBy, expires, invitation };
       });
    /* R147 (T50; N1119, K3369; amends R17, R86): once the instance is claimed (R94) the founder is listed, first, as R86
       orders her. She has no members row, so the row is built here: her id `admin` is `member_id` only, her `handle` the
       one she holds (R144) or null, `founder: true` on her row alone; never a cover, a door or an invitation. */
    /** @type {RosterRow[]} */
    const founder = [];
    if (this.#claimed()) {
      /** @type {RosterRow} */
      const own = {
        member_id: Members.ROOT_ADMIN, handle: this.founderHandle(), founder: true, role: "admin", status: "active",
        status_by: Members.#statusBy(null), invited_by: Members.#statusBy(null), capabilities: [...Members.CAPABILITIES],
        pairing_published: false, created: null, updated: null, invite_pending: 0, expertise: [] };
      founder.push(pairs ? { ...own, projects: Members.#projects(projectsOf, Members.ROOT_ADMIN, viewer) } : own);
    }
    return { members: [...founder, ...rows] };
  }

  /* ===== T40 (T40-M; N797, N799; DEC-184, DEC-186, Bob's "S18: B"; K1881, K2394) — A MEMBER'S HANDLE, CHECKED AS IT
   * IS TYPED; T46 (T46-4; N934; DEC-196, DEC-197; K2903) — AND NEVER CHANGED =====
   *
   * A handle is unique in the group and never reused (R16): every member's handle stays taken whatever the member's
   * status, a member who has left included, and so does every handle `handle_history` holds, the earlier handles of the
   * changes made before R124 was retired (append-only and never deleted, R57). The check (R123) says only free, taken or
   * not allowed, never who holds a handle or that it was someone's earlier one, and counts every call against a window
   * per invitation or member (K1881's protective limit). A handle is chosen at joining and never changed (DEC-197):
   * `handleChange` (R129) refuses every call `HANDLE_FIXED`, reading and writing nothing. R125's guard slot stands, so
   * reopening a change is one requirement, but no act here calls it. */

  /** @type {RegExp} R9's pattern: 2 to 41 of a-z, 0-9 and -, starting with a letter or digit */
  static HANDLE_PATTERN = /^[a-z0-9][a-z0-9-]{1,40}$/;

  /* R123 (K1881): 60 checks in any 10 minutes, per invitation or per member, by a two-bucket sliding window
     (`credentials` R38's form; `capture` R31's). */
  /** @type {Readonly<{perKey: number, windowMs: number}>} R50: 60 checks in any 10 minutes */
  static HANDLE_CHECK_WINDOW = Object.freeze({ perKey: 60, windowMs: 10 * 60_000 });

  /** @type {string} the window's words, R50's `stated` */
  static HANDLE_CHECK_STATED = word("membership.handle_check_stated",
    { per_key: Members.HANDLE_CHECK_WINDOW.perKey, minutes: Members.HANDLE_CHECK_WINDOW.windowMs / 60_000 });

  /* Whether another member than `self` holds `handle` now, whatever their status, or held it before (R16); and R141
     (T47; K3076; credentials R67): `admin` is the founder's, so it is always taken, for enrolment and every check. */
  /** @param {string} handle trimmed @param {unknown} self the member who may keep it, null for none
   *  @returns {boolean} */
  #heldByAnother(handle, self) {
    if (handle === Members.ROOT_ADMIN || handle === this.founderHandle()) return true;   /* R141, R144 */
    return !!this.#one(`SELECT 1 AS x FROM members WHERE handle=? AND member_id<>?
                        UNION ALL SELECT 1 AS x FROM handle_history WHERE from_handle=? AND member_id<>? LIMIT 1`,
      handle, self ?? "", handle, self ?? "");
  }

  /* R123: what in a typed handle does not fit R12's pattern: `length` (2 to 41), `start` (a letter or digit) and
     `characters`, naming each character outside lower-case letters, digits and hyphens, once, in the order typed. */
  /** @param {string} h @returns {HandleProblem[]} */
  static #handleProblems(h) {
    /** @type {HandleProblem[]} builds R50's problems */
    const problems = [];
    if (h.length < 2 || h.length > 41) problems.push({ problem: "length", min: 2, max: 41 });
    if (h.length && !/^[a-z0-9]/.test(h)) problems.push({ problem: "start" });
    const odd = [...new Set([...h].filter((c) => !/[a-z0-9-]/.test(c)))].slice(0, 20);
    if (odd.length) problems.push({ problem: "characters", characters: odd });
    return problems;
  }

  /* R123: the smallest `<handle>-2`, `-3`, … that R12's pattern admits and no member but `self` holds or held; null when
     none fits 41 characters. The handles so far taken under that stem are read once. */
  /** @param {string} h a handle R12's pattern admits @param {unknown} self the member who may keep it, null for none
   *  @returns {string | null} */
  #suggestion(h, self) {
    const stem = `${h}-`;
    const founder = this.founderHandle();   /* R144: the founder's handle is taken to everyone */
    const taken = new Set(this.#rows(
      `SELECT handle AS h FROM members WHERE substr(handle, 1, ?) = ? AND member_id<>?
       UNION SELECT from_handle AS h FROM handle_history WHERE substr(from_handle, 1, ?) = ? AND member_id<>?`,
      stem.length, stem, self ?? "", stem.length, stem, self ?? "").map((r) => r.h));
    if (founder) taken.add(founder);
    for (let n = 2; ; n++) {
      const cand = `${stem}${n}`;
      if (cand.length > 41) return null;
      if (!taken.has(cand)) return cand;
    }
  }

  /* R123's window for one key at `now`: `prev × (1 − elapsed/W) + cur`. */
  /**
   * @typedef {Object} HandleWindow R123's two-bucket window for one key
   * @property {number} prev the previous bucket's count
   * @property {number} cur the current bucket's count
   * @property {number} win the current bucket's number
   * @property {number} f how far into the current bucket `now` is, 0 to 1
   */
  /** @param {string} key `invite:<hash>` or `member:<id>` @param {number} now milliseconds @returns {HandleWindow} */
  #handleCheckEstimate(key, now) {
    const W = Members.HANDLE_CHECK_WINDOW.windowMs;
    const win = Math.floor(now / W);
    /** @param {number} w a bucket's number @returns {number} its count, 0 when none */
    const at = (w) => Number(this.#one(`SELECT count FROM handle_check_window WHERE key=? AND win=?`, key, w)?.count ?? 0);
    return { prev: at(win - 1), cur: at(win), win, f: (now - win * W) / W };
  }

  /* Whole seconds until the estimate falls below the bound, no further check counted. */
  /** @param {HandleWindow} est the window as `#handleCheckEstimate` read it @returns {number} whole seconds, at least 1 */
  static #handleCheckRetry({ prev, cur, f }) {
    const W = Members.HANDLE_CHECK_WINDOW.windowMs, N = Members.HANDLE_CHECK_WINDOW.perKey;
    /** @type {number} */
    let ms;
    if (cur < N && prev > 0 && 1 - (N - cur) / prev < 1) ms = Math.max(0, (1 - (N - cur) / prev - f) * W);
    else ms = (1 - f) * W + Math.max(0, 1 - N / Math.max(cur, 1)) * W;
    return Math.max(1, Math.ceil(ms / 1000) + 1);
  }

  /* R123 (DEC-188 (7)): the paused answer's fields: `stated`, `retryAfter` in whole seconds, and `minutes`, the whole
     minutes until then, rounded up, which the translation's `{minutes}` names. */
  /** @param {number} retryAfter whole seconds @returns {{stated: string, retryAfter: number, minutes: number}} */
  static #pausedFor(retryAfter) {
    return { stated: Members.HANDLE_CHECK_STATED, retryAfter, minutes: Math.ceil(retryAfter / 60) };
  }

  /** R123 (DEC-184 (2), (3), DEC-186 (3); K1881; `op=handlecheck`): whether `handle` could be taken in this group now,
   *  as a person types it, asked with a live invitation or by an active member (`viewer`, a member checking a handle;
   *  T46: no handle is changed, R129). Free, taken (with a
   *  suggestion) or not allowed (naming what does not fit), never who holds it. Writes only its count; never throws.
   *  @param {Object} [args]
   *  @param {unknown} [args.invite] a live invitation
   *  @param {unknown} [args.handle] trimmed
   *  @param {unknown} [args.viewer] the stamped viewer, an active member's
   *  @returns {Promise<HandleChecked | Refusal>} NO_SUCH_INVITATION when asked by neither; HANDLE_CHECK_PAUSED with
   *    `stated`, `retryAfter` (whole seconds) and `minutes`
   *  @bound 60 checks in any 10 minutes per invitation, or per member */
  async handleCheck({ invite = null, handle = null, viewer = null } = {}) {
    try {
      /* Who asks: a live invitation (R15's reading), else an active member's own viewer; else R15's answer. */
      /** @type {string | null} */
      let key = null;
      /** @type {string | null} */
      let self = null;
      const m = invite !== null && invite !== undefined ? await this.#invited(invite) : null;
      if (m && typeof invite === "string") { key = `invite:${await Members.#sha256(invite)}`; self = m.member_id; }   /* #invited reads only a string */
      else {
        const who = viewerMember(viewer);
        const row = who && who !== Members.ROOT_ADMIN
          ? this.#one(`SELECT member_id, status FROM members WHERE member_id=?`, who) : null;
        /* R142 (1) (T47; K3078): a member's own current and earlier handles are taken to them too (handles are fixed for
           good, DEC-197), so the viewer arm excludes no one: `self` stays null. */
        if (row && row.status === "active") key = `member:${row.member_id}`;
      }
      if (!key) return { ...Members.#INVITE_MISS };
      const now = this.#nowMs();
      const est = this.#handleCheckEstimate(key, now);
      /* DEC-49 REGION is-handle-check-window */
      if (est.prev * (1 - est.f) + est.cur >= Members.HANDLE_CHECK_WINDOW.perKey)
        return Members.#rowRefusal("HANDLE_CHECK_PAUSED",
          localize("membership.index.too_many_handles_were_checked", "too many handles were checked for this invitation or member in the last few minutes, so this one was not read. Nothing was changed."),
          Members.#pausedFor(Members.#handleCheckRetry(est)));
      /* END DEC-49 REGION is-handle-check-window */
      this.sql.exec(`INSERT INTO handle_check_window (key, win, count) VALUES (?,?,1)
                     ON CONFLICT(key, win) DO UPDATE SET count=count+1`, key, est.win);
      this.sql.exec(`DELETE FROM handle_check_window WHERE win < ?`, est.win - 1);
      const h = String(handle ?? "").trim();
      const shown = h.slice(0, 80);
      /** @param {string} k a key @param {string[]} [names] its placeholders @returns {{key: string, en: string}} */
      const words = (k, names = []) => ({ key: k, en: keyed(k, names) });   /* R123, R151: placeholders left for the screen */
      if (!Members.HANDLE_PATTERN.test(h))
        return { ok: true, handle: shown, state: "not_allowed", problems: Members.#handleProblems(h), suggestion: null,
                 words: words("handle.characters") };
      if (this.#heldByAnother(h, self))
        return { ok: true, handle: shown, state: "taken", problems: [], suggestion: this.#suggestion(h, self),
                 words: words("handle.taken", ["handle", "group", "suggestion"]) };
      return { ok: true, handle: shown, state: "free", problems: [], suggestion: null, words: words("handle.free", ["handle", "group"]) };
    } catch { return { ...Members.#INVITE_MISS }; }
  }

  /* R125 (DEC-186 (1); K2376 (4); R116's form): the one guard a change of handle would ask whether a member's work is in
     a published case. One later module (`publication`, its R76) registers once at start; the slot takes one
     registration whoever makes it, so its refusals are R81's, naming the holder. T46 (DEC-197): while no handle is
     changed (R129), no act of this module calls it; the slot stands so that reopening a change is one requirement. */
  /** @type {{module: unknown, fn: unknown} | null} the one registration, as R81 admitted it */
  #handleGuard = null;   // {module, fn}

  /**
   * R51: one later module registers, once, the guard a change of handle would ask; no act calls it while handles are fixed.
   * @param {unknown} module the registering module's name
   * @param {unknown} fn the guard
   * @returns {Registered | ListenerRefused}
   */
  registerHandleGuard(module, fn) {
    const refused = listenerRefusal(this.#handleGuard, module, fn);
    if (refused) return refused;
    this.#handleGuard = { module, fn };
    return { ok: true, module };
  }

  /** R129 (T46; DEC-197, DEC-196; N934, K2903; `op=handlechange`): a handle is chosen when a member joins and is never
   *  changed, by the member or anyone. The op stays declared and routed, and every call is refused HANDLE_FIXED before
   *  anything is read: whoever asks and whatever `handle` names, one answer, and nothing is written (no handle, no
   *  handle-history row). Its arguments are taken and not read, so reopening a change is one requirement.
   *  @type {(args?: unknown) => Refusal} always HANDLE_FIXED */
  handleChange() {
    return Members.#handleFixed(localize("member-roster.index.a_handle_is_chosen_when_a", "a handle is chosen when a member joins and is never changed, by the member or anyone (DEC-197). Nothing was written."));
  }

  /* R129, R144: HANDLE_FIXED is minted here alone; `handleChange` and a second `founderHandleSet` answer through it. */
  /** @param {string} detail one fixed sentence @returns {Refusal} HANDLE_FIXED */
  static #handleFixed(detail) {
    /* DEC-49 REGION is-handle-fixed */
    return Members.#rowRefusal("HANDLE_FIXED", detail);
    /* END DEC-49 REGION is-handle-fixed */
  }

  /* ===== T49 (T49-1; N1072; Bob's K3265) — THE FOUNDER'S OWN HANDLE (R144) =====
   *
   * The founder has no members row, so the handle she signs in and is known by is held in a table of its own, one row at
   * most. It is chosen once and never changed (a second set is HANDLE_FIXED, R129's row). Her member id stays `admin` in
   * every viewer, stamp and participation row (R43, R44, R64, R86, R94); the id is a reserved name, the handle of no one
   * (R141). */


  /** R144: the founder's held handle, or null while none is held. Writes nothing; never throws.
   *  @returns {string | null} */
  founderHandle() {
    try { return this.#one(`SELECT handle FROM founder_handle WHERE id=1`)?.handle ?? null; } catch { return null; }
  }

  /** R144 (`op=founderhandleset`; called in-plane by `credentials`' claim inside its act): records the handle the founder
   *  signs in and is known by. Refusals in order, each writing nothing: a `by` that is not the founder (`admin` or
   *  `member:admin`) is FOUNDER_HANDLE_NOT_FOUNDER (a machine credential included); a handle already held is
   *  HANDLE_FIXED; then R16's NO_HANDLE, BAD_HANDLE and HANDLE_TAKEN. Answers `{ok: true, handle}`.
   *  @param {unknown} [args] `{handle, by}`; anything but an object reads as neither
   *  @returns {Refusal | ({ok: true, handle: string} & Object<string, unknown>)}
   *  @bound handle: trimmed; R9's pattern; never `admin` or any handle a member holds or held */
  founderHandleSet(args = {}) {
    const { handle = null, by = null } = isObj(args) ? args : {};
    /* DEC-49 REGION is-founder-handle-founder */
    if (by !== Members.ROOT_ADMIN && by !== `member:${Members.ROOT_ADMIN}`)
      return Members.#rowRefusal("FOUNDER_HANDLE_NOT_FOUNDER",
        localize("membership.index.the_founders_handle_is_chosen", "the founder's handle is chosen by the founder, under the founder's own session, and the caller is not the founder. Nothing was written."), { by: Members.#echo(by ?? null) });
    /* END DEC-49 REGION is-founder-handle-founder */
    if (this.founderHandle() !== null)
      return Members.#handleFixed(localize("membership.index.the_founders_handle_is_chosen_2", "the founder's handle is chosen once and never changed (DEC-197), and one is held. Nothing was written."));
    const h = String(handle ?? "").trim();
    const refused = this.#handleRefusal(h, null);
    if (refused) return refused;
    /* a write that fails throws into the caller's transaction (the claim's act), which then writes nothing */
    this.sql.exec(`INSERT INTO founder_handle (id, handle, at) VALUES (1,?,?)`, h, this.#instant());
    return { ok: true, handle: h };
  }

  /**
   * R16: an administrator sets a member `active` or `revoked`; a revocation tells R25's listeners; reactivating a revoked
   * administrator restores an ordinary member.
   * @param {Object} [args]
   * @param {unknown} [args.memberId]
   * @param {unknown} [args.status] `active` or `revoked`
   * @param {unknown} [args.by] the stamped caller
   * @returns {NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, status: unknown, by: string, demoted?: true, detail?: string} & Object<string, unknown>)}
   */
  memberSet({ memberId, status, by = null } = {}) {
    /* REC-159: the roster first, before any lookup; `by` is the plane's stamp. */
    const barSet = this.#custodialBar(by, localize("member-roster.index.setting_a_members_status", "setting a member's status"));
    if (barSet) return barSet;
    /** @type {readonly unknown[]} R16's two statuses, held so that any value may be asked of them */
    const statuses = ["active", "revoked"];
    if (!statuses.includes(status)) return { ok: false, reason: "BAD_STATUS" };
    const m = this.#one(`SELECT status, role FROM members WHERE member_id=?`, memberId);
    if (!m) return noSuchMember(memberId);   /* R121 (N793): C-96.47 minted at its one site */
    /* 4.4: administrator status cannot be taken away by another administrator.
       Revoking an administrator IS taking it away, so it goes through the
       section 4.7 vote or it does not happen. This is what stops an instance
       being captured by whoever acts first in a dispute. */
    /** @param {keyof CustodialChecksRows} code @param {string} detail @param {Object<string, unknown>} [extra] @returns {Refusal} */
    const refusal = (code, detail, extra) => Members.#custodialRefusal(code, detail, extra);   /* D-134 / C-96 */
    /* DEC-49 REGION is-admin-requires-vote */
    if (m.role === "admin" && status === "revoked")
      return refusal("ADMIN_REQUIRES_VOTE",
        localize("member-roster.index.an_administrator_is_removed_by", "an administrator is removed by a majority of all administrators, counting the target in the denominator but not letting them vote (section 4.7). No administrator may strip another unilaterally."));
    /* END DEC-49 REGION is-admin-requires-vote */
    /* 4.9: reactivating a former administrator must NOT restore their
       administrator status.
     *
     * A 4.7 removal sets status='revoked' and leaves role='admin' on the row,
     * because the vote ejects them from the office and does not erase the
     * person. Before this rule, any administrator could call memberset(active)
     * and put an ejected administrator straight back with the office intact,
     * undoing a group decision with one call. That defeats 4.7's
     * consensus-on-addition, which exists precisely so administrators cannot be
     * manufactured unilaterally.
     *
     * So they come back as an ordinary MEMBER. Reactivating the person is a
     * single administrator's call; restoring the office goes through the 4.7
     * addition process like any other appointment. */
    const demoted = status === "active" && m.role === "admin" && m.status !== "active";
    const now = this.#instant();
    const actor = by || null;   /* REC-159: `status_by`, NULL (read `not recorded`) when nothing was stamped */
    /* R152: the instant is moved only by a write that changes the status */
    const at = m.status !== status ? now : null;
    if (demoted)
      this.sql.exec(`UPDATE members SET status=?, role='member', status_by=?, status_at=COALESCE(?, status_at), updated=? WHERE member_id=?`,
        status, actor, at, now, memberId);
    else
      this.sql.exec(`UPDATE members SET status=?, status_by=?, status_at=COALESCE(?, status_at), updated=? WHERE member_id=?`,
        status, actor, at, now, memberId);
    /* Revocation is immediate: R79's listeners are told in this act, and `credentials`' (its R16) ends the
       member's live sessions and revokes their keys, naming this act's actor (REC-159). */
    if (status === "revoked" && m.status !== "revoked") this.#announceRevoked(memberId, actor, now);   /* N123, R20 */
    return { ok: true, memberId, status, by: Members.#statusBy(actor), ...(demoted ? { demoted: true,
      detail: localize("membership.index.reactivated_as_an_ordinary_member", "reactivated as an ordinary member. Administrator status is not restored by reactivation: the team voted them out under 4.7, and putting them back is an appointment, which needs the consensus of all existing administrators like any other.") } : {}) };
  }

  /* ===== T34 (T34-10; DEC-132 to DEC-136, Bob's; K1745) — INVITATIONS THAT EXPIRE, THE GROUP'S TWO DOORS, ADDRESSING
   * A CHECK, AND THE GROUP'S OWN SETTINGS =====
   *
   * Every new refusal is a row of this module's (C-96.22–.38) answered through `#rowRefusal`, its code a literal at
   * the one region its row's `where` names; the administrator's refusal is R84's. A secret this module hands out (an
   * invitation, a website key, a join link) is returned once and held only as its hash (R111). No service here sends a
   * message (R105): an invitation reaches its person only through the answer to its caller. */

  /** @type {number} R33: the days an invitation lasts when none is chosen, 7 */
  static INVITE_DAYS_DEFAULT = 7;

  /** @type {number} R33: the most days an administrator may choose, 30 */
  static INVITE_DAYS_MAX = 30;

  /* A refusal carrying its row from MEMBERSHIP_CHECKS: `reason` and `code` the same literal, `#custodialRefusal`'s
     shape. The caller's fields sit beside the row's and never replace them. */
  /** @param {keyof MembershipChecksRows} code a code of MEMBERSHIP_CHECKS @param {string} detail one fixed sentence
   *  @param {object} [extra] the caller's own fields @returns {Refusal} */
  static #rowRefusal(code, detail, extra) {
    const row = MEMBERSHIP_CHECKS[code];
    return { ...(extra || {}), ok: false, reason: code, code, check: row.check, translation: row.translation, detail };
  }

  /* R97: the days an invitation lasts: 7 when not given, else a whole number from 1 to 30; anything else BAD_EXPIRY.
     Answers the number, or the refusal. One judgment for R12, R99, R100, R102 and R103. */
  /** @param {unknown} v the days asked @returns {number | Refusal} the days, or BAD_EXPIRY */
  static #expiryRefusal(v) {
    if (v === undefined || v === null) return Members.INVITE_DAYS_DEFAULT;
    /* `typeof` first only states what `Number.isInteger` already requires */
    if (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= Members.INVITE_DAYS_MAX) return v;
    /* DEC-49 REGION is-invitation-expiry */
    return Members.#rowRefusal("BAD_EXPIRY",
      localize("membership.index.an_invitation_lasts_a_whole", "an invitation lasts a whole number of days from 1 to {INVITE_DAYS_MAX} (seven when none is chosen), and the number given is not one. Nothing was written.", { INVITE_DAYS_MAX: String(Members.INVITE_DAYS_MAX) }), { expiresInDays: Members.#echo(v) });
    /* END DEC-49 REGION is-invitation-expiry */
  }

  /* R99: the daily number of invitations a door may make, a whole number of at least 1, which the administrator sets;
     `required` when nothing stands for it yet (a creation or an enabling). Answers the number, or the refusal. */
  /** @param {unknown} v the cap asked @param {boolean} required nothing stands for it yet
   *  @returns {number | null | Refusal} the cap, null when not given and not required, or BAD_DAILY_CAP */
  static #dailyCapRefusal(v, required) {
    if (!required && (v === undefined || v === null)) return null;
    /* `typeof` first only states what `Number.isInteger` already requires */
    if (typeof v === "number" && Number.isInteger(v) && v >= 1) return v;
    /* DEC-49 REGION is-door-daily-cap */
    return Members.#rowRefusal("BAD_DAILY_CAP",
      localize("membership.index.a_door_makes_at_most", "a door makes at most a daily number of invitations the administrator sets: a whole number, at least 1, with no default. Nothing was written."), { dailyCap: Members.#echo(v) });
    /* END DEC-49 REGION is-door-daily-cap */
  }

  /* R99 "BAD_CAPABILITY as R9": the door's capabilities, `["contribute"]` when not given; a non-array or a word outside
     the vocabulary (`administer` among them) is R9's refusal, naming the words and the vocabulary. Answers the list
     (each word once, in the order given), or the refusal. */
  /** @param {unknown} v the capabilities asked @param {boolean} required nothing stands for them yet
   *  @returns {unknown[] | null | Refusal} the list, null when not given and not required, or BAD_CAPABILITY */
  static #doorCapabilities(v, required) {
    /** @type {unknown[]} R99's default */
    const fallback = ["contribute"];
    if (v === undefined || v === null) return required ? fallback : null;
    if (!isList(v)) return { ok: false, reason: "BAD_CAPABILITY", detail: localize("member-roster.index.capabilities_is_an_array", "capabilities is an array") };
    /** @type {readonly unknown[]} the list asked, each word as given */
    const asked = v;
    /** @type {readonly unknown[]} R1's vocabulary, held so that any word may be asked of it */
    const known = Members.CAPABILITIES;
    const bad = asked.filter((c) => !known.includes(c));
    if (bad.length) return { ok: false, reason: "BAD_CAPABILITY", got: bad.map(Members.#echo), known: Members.CAPABILITIES };
    return [...new Set(asked)];
  }

  /* A caller's value echoed back in a refusal: never more than it can carry safely. */
  /** @param {unknown} v @returns {string | number | boolean | null} a string or other value of at most 40 characters */
  static #echo(v) {
    try { return typeof v === "string" ? v.slice(0, 40) : typeof v === "number" || typeof v === "boolean" || v === null ? v : String(v).slice(0, 40); }
    catch { return null; }
  }

  /** @param {string} nowIso an instant @param {number} days @returns {string} the instant `days` later */
  static #expiresAt(nowIso, days) { return new Date(Date.parse(nowIso) + days * 86_400_000).toISOString(); }

  /** @param {unknown} expires an instant, or none @param {number} nowMs @returns {boolean} */
  static #expired(expires, nowMs) { return typeof expires === "string" && Date.parse(expires) <= nowMs; }   /* R82 */

  /* R105: an invitation's state on an administrator's roster. A proposed administrator has none yet. */
  /** @param {{status: string, invite_pending: number, handle: string | null}} r the member's row
   *  @param {string | null} expires @param {string | null} withdrawn @param {number} nowMs
   *  @returns {"live" | "expired" | "withdrawn" | "spent" | null} */
  static #invitationState(r, expires, withdrawn, nowMs) {   /* R82: judged at `nowMs` */
    if (r.status === "proposed") return null;
    if (withdrawn) return "withdrawn";
    if (r.status === "invited") return r.invite_pending ? (Members.#expired(expires, nowMs) ? "expired" : "live") : "expired";
    if (r.status === "revoked" && !r.handle) return "withdrawn";   /* revoked (R20) before it was used */
    return "spent";
  }

  /* ---- R98 (DEC-133 (3)): withdrawing an unused invitation ---- */

  /**
   * R34: an administrator withdraws an unused invitation, live or expired; the member becomes `revoked`, told as R16 tells.
   * @param {Object} [args]
   * @param {unknown} [args.memberId]
   * @param {unknown} [args.by] the stamped caller
   * @returns {NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, status: "revoked", invitation: "withdrawn", by: unknown, at: string} & Object<string, unknown>)}
   */
  inviteWithdraw({ memberId, by = null } = {}) {
    if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.withdrawing_an_invitation", "withdrawing an invitation"));   /* R84 */
    const m = this.#one(`SELECT status, invite_hash FROM members WHERE member_id=?`, memberId);
    if (!m) return noSuchMember(memberId);   /* R121 (N793): C-96.47 minted at its one site */
    /* DEC-49 REGION is-invitation-unused */
    if (m.status !== "invited" || !m.invite_hash)
      return Members.#rowRefusal("NO_UNUSED_INVITATION",
        localize("membership.index.only_an_invitation_that_has", "only an invitation that has not been used, live or expired, is withdrawn, and this member holds none: they have joined, theirs was withdrawn, or none was made yet. Nothing was written."), { memberId, status: m.status });
    /* END DEC-49 REGION is-invitation-unused */
    const now = this.#instant();
    /* Dead at once (the hash goes, so R15 answers NO_SUCH_INVITATION), and the member is revoked, told as R20 tells. */
    this.sql.exec(`UPDATE members SET status='revoked', invite_hash=NULL, invite_withdrawn=?, status_by=?, status_at=?, updated=?
                    WHERE member_id=?`, now, by, now, now, memberId);
    this.#announceRevoked(memberId, by, now);
    return { ok: true, memberId, status: "revoked", invitation: "withdrawn", by, at: now };
  }

  /* ---- R99-R105 (DEC-133): the group's two doors ---- */

  /** @type {string} R35's warning, `membership.door_warning`'s words */
  static DOOR_WARNING = word("membership.door_warning");

  /**
   * @typedef {"website" | "link"} DoorKind one of the group's two doors, as this module names it
   * @typedef {Object} DoorSpec how one door is written in `join_doors` and named in its invitations
   * @property {string} door the `door` column's value, `website` or `join link`
   * @property {string} start the event that opens it
   * @property {string} stop the event after which it is not live
   * @property {string} actor the prefix of the actor its invitations name, before `:<door id>`
   * @typedef {Object} DoorTerms a door's settings as `join_doors` records them
   * @property {unknown[]} capabilities
   * @property {number} dailyCap
   * @property {number} expiresInDays
   * @typedef {Object} LiveDoorFields the live door, as its latest record holds it
   * @property {string} id its door id
   * @property {string | null} hash its secret's hash
   * @property {undefined} [ok] never present: a live door is told from a refusal by this
   * @typedef {LiveDoorFields & DoorTerms} LiveDoor
   * @typedef {{ok: true} & DoorTerms} DoorSettings a door's settings as R99 judged them
   */
  /** @type {{website: DoorSpec, link: DoorSpec}} each door by its name */
  static #DOOR = {
    website: { door: "website", start: "create", stop: "revoke", actor: "website" },
    link: { door: "join link", start: "enable", stop: "off", actor: "join-link" },
  };

  /* A door's latest row, and whether it is live (its latest row neither a revocation nor a switching off). */
  /** @param {DoorKind} kind @returns {LiveDoor | null} */
  #doorNow(kind) {
    const d = Members.#DOOR[kind];
    const r = this.#one(`SELECT door_id, event, secret_hash, capabilities, daily_cap, expires_days FROM join_doors
                          WHERE door=? ORDER BY seq DESC LIMIT 1`, d.door);
    if (!r || r.event === d.stop) return null;
    return { id: r.door_id, hash: r.secret_hash, capabilities: this.#capsOf(r), dailyCap: r.daily_cap,
             expiresInDays: r.expires_days };
  }

  /** Appends one record to a door's history.
   *  @param {DoorKind} kind @param {string} id the door id @param {string} event @param {string | null} hash
   *  @param {DoorTerms} s its settings @param {unknown} by the stamped caller @param {string} at an instant */
  #doorAppend(kind, id, event, hash, s, by, at) {
    this.sql.exec(`INSERT INTO join_doors (door, door_id, event, secret_hash, capabilities, daily_cap, expires_days, set_by, at)
                   VALUES (?,?,?,?,?,?,?,?,?)`, Members.#DOOR[kind].door, id, event, hash,
      JSON.stringify(s.capabilities), s.dailyCap, s.expiresInDays, by, at);
  }

  /* A door's settings, each judged as R99 judges it: `required` at a creation or an enabling (capabilities default,
     the cap required, the days default), else each left as `held` has it when not given. Answers the settings, or the
     first refusal in R99's order. */
  /** @param {{capabilities: unknown, dailyCap: unknown, expiresInDays: unknown}} asked as the caller gave them
   *  @param {LiveDoor | null} held the live door's, null at a creation or an enabling
   *  @returns {DoorSettings | Refusal} */
  static #doorSettings({ capabilities, dailyCap, expiresInDays }, held) {
    const required = !held;
    const caps = Members.#doorCapabilities(capabilities, required);
    if (caps && !Array.isArray(caps)) return caps;
    const cap = Members.#dailyCapRefusal(dailyCap, required);
    if (cap && typeof cap !== "number") return cap;
    /** @type {number | Refusal} */
    let days = held ? held.expiresInDays : Members.INVITE_DAYS_DEFAULT;
    if (expiresInDays !== undefined && expiresInDays !== null || required) {
      days = Members.#expiryRefusal(expiresInDays);
      if (typeof days !== "number") return days;
    }
    return { ok: true, capabilities: caps ?? held.capabilities, dailyCap: cap ?? held.dailyCap, expiresInDays: days };
  }

  /** @returns {string} a fresh secret, 64 lower-case hex characters */
  static #secret() { return Members.#rand(32); }

  /** @returns {string} a fresh door id, 16 lower-case hex characters */
  static #doorIdOf() { return Members.#rand(8); }

  /* R100's refusal when no key is live, and R103's when no link is: each minted in its one region. */
  /** @param {string} act the caller's fixed phrase @returns {LiveDoor | Refusal} the live key, or NO_WEBSITE_KEY */
  #liveWebsiteKey(act) {
    const now = this.#doorNow("website");
    if (now) return now;
    /* DEC-49 REGION is-website-key-live */
    return Members.#rowRefusal("NO_WEBSITE_KEY",
      localize("membership.index.act_acts_on_the_teams", "{act} acts on the team's live website key, and there is none. Nothing was written.", { act: String(act) }));
    /* END DEC-49 REGION is-website-key-live */
  }

  /** @param {string} act the caller's fixed phrase @returns {LiveDoor | Refusal} the live link, or JOIN_LINK_OFF */
  #liveJoinLink(act) {
    const now = this.#doorNow("link");
    if (now) return now;
    /* DEC-49 REGION is-join-link-live */
    return Members.#rowRefusal("JOIN_LINK_OFF",
      localize("membership.index.act_acts_on_the_teams_2", "{act} acts on the team's join link, and it is off. Nothing was written.", { act: String(act) }));
    /* END DEC-49 REGION is-join-link-live */
  }

  /** R35: an administrator creates the website key, at most one live. The key is answered once and never again; only its
   *  hash is kept.
   *  @param {Object} [args]
   *  @param {unknown} [args.capabilities] a list of R1's words; absent is `["contribute"]`
   *  @param {unknown} [args.dailyCap] required
   *  @param {unknown} [args.expiresInDays] absent is 7
   *  @param {unknown} [args.by] the stamped caller
   *  @returns {NotAnAdmin | Refusal | ({ok: true, keyId: string, key: string, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, warning: string} & Object<string, unknown>)}
   *  @bound dailyCap: a whole number, at least 1; expiresInDays: a whole number from 1 to 30
   *  @bound key: 64 lower-case hex characters */
  websiteKeyCreate({ capabilities, dailyCap, expiresInDays, by = null } = {}) {
    if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.creating_the_teams_website_key", "creating the team's website key"));   /* R84 */
    /* DEC-49 REGION is-website-key-one */
    if (this.#doorNow("website"))
      return Members.#rowRefusal("WEBSITE_KEY_EXISTS",
        localize("membership.index.the_team_holds_one_live", "the team holds one live website key at a time (DEC-133). Nothing was created."));
    /* END DEC-49 REGION is-website-key-one */
    const s = Members.#doorSettings({ capabilities, dailyCap, expiresInDays }, null);
    if (!s.ok) return s;
    const key = Members.#secret(), keyId = Members.#doorIdOf(), at = this.#instant();
    this.#doorAppend("website", keyId, "create", sha256HexSync(key), s, by, at);
    return { ok: true, keyId, key, capabilities: s.capabilities, dailyCap: s.dailyCap, expiresInDays: s.expiresInDays,
             warning: Members.DOOR_WARNING };
  }

  /** R36: the live key's scope, cap or invitation days changed, each as R35 judges it, each kept when not given.
   *  @param {Object} [args]
   *  @param {unknown} [args.capabilities]
   *  @param {unknown} [args.dailyCap]
   *  @param {unknown} [args.expiresInDays]
   *  @param {unknown} [args.by] the stamped caller
   *  @returns {NotAnAdmin | Refusal | ({ok: true, keyId: unknown, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, by: unknown, at: string} & Object<string, unknown>)} */
  websiteKeySet({ capabilities, dailyCap, expiresInDays, by = null } = {}) {
    if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.changing_the_teams_website_key", "changing the team's website key"));   /* R84 */
    const live = this.#liveWebsiteKey(localize("member-roster.index.changing_the_website_key", "changing the website key"));
    if (live.ok === false) return live;
    const s = Members.#doorSettings({ capabilities, dailyCap, expiresInDays }, live);
    if (!s.ok) return s;
    const at = this.#instant();
    this.#doorAppend("website", live.id, "set", live.hash, s, by, at);
    return { ok: true, keyId: live.id, capabilities: s.capabilities, dailyCap: s.dailyCap, expiresInDays: s.expiresInDays,
             by, at };
  }

  /** R36: the live key is dead at once; the invitations it made stay as they are (R34 withdraws them).
   *  @param {Object} [args]
   *  @param {unknown} [args.by] the stamped caller
   *  @returns {NotAnAdmin | Refusal | ({ok: true, keyId: unknown, revoked: true, by: unknown, at: string} & Object<string, unknown>)} */
  websiteKeyRevoke({ by = null } = {}) {
    if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.switching_off_the_teams_website_key", "switching off the team's website key"));   /* R84 */
    const live = this.#liveWebsiteKey(localize("member-roster.index.switching_off_the_website_key", "switching off the website key"));
    if (live.ok === false) return live;
    const at = this.#instant();
    this.#doorAppend("website", live.id, "revoke", null, live, by, at);
    return { ok: true, keyId: live.id, revoked: true, by, at };
  }

  /* The live door whose secret this is, or null: a secret that is not 64 lowercase hex characters names none, and is
     never hashed against the log. */
  /** @param {DoorKind} kind @param {unknown} secret as the caller gave it @returns {LiveDoor | null} */
  #doorFor(kind, secret) {
    if (typeof secret !== "string" || !/^[0-9a-f]{64}$/.test(secret)) return null;
    const live = this.#doorNow(kind);
    return live && live.hash === sha256HexSync(secret) ? live : null;
  }

  /* The cover a door's caller gives: a non-empty string, or null. */
  /** @param {unknown} cover @returns {string | null} */
  static #doorCover(cover) { return typeof cover === "string" && cover.trim() ? cover : null; }

  /* How many invitations this door's actor made in the 24 hours before now. */
  /** @param {string} actor `website:<id>` or `join-link:<id>` @returns {number} */
  #doorToday(actor) {
    const since = this.#instant(this.#nowMs() - 86_400_000);
    return this.#one(`SELECT COUNT(*) AS n FROM members WHERE invited_by=? AND created>?`, actor, since).n;
  }

  /* R101, R104, R105: an ordinary member made through a door: role `member`, `invited` (never proposed), under a fresh
     member id R12's pattern admits and nothing in the request derives, `invited_by` and `status_by` the door's actor,
     the door's capabilities, an invitation that expires after the door's days. Answers `{invite, expires}` once. */
  /** @param {DoorKind} kind @param {LiveDoor} live @param {string} cover @param {string | null} approvedBy
   *  @returns {Promise<({ok: true, invite: string, expires: string} & Object<string, unknown>)>} */
  async #doorMember(kind, live, cover, approvedBy) {
    const d = Members.#DOOR[kind];
    const actor = `${d.actor}:${live.id}`;
    /** @type {string} */
    let memberId;
    do memberId = `m-${Members.#rand(10)}`;
    while (this.#one(`SELECT member_id FROM members WHERE member_id=?`, memberId));
    const invite = Members.#rand(16);
    const now = this.#instant();
    const expires = Members.#expiresAt(now, live.expiresInDays);
    this.sql.exec(
      `INSERT INTO members (member_id,cover,handle,role,status,invite_hash,capabilities,created,updated,status_by,invited_by,
                            invite_expires,door,approved_by)
       VALUES (?,?,NULL,'member','invited',?,?,?,?,?,?,?,?,?)`,
      memberId, cover, await Members.#sha256(invite), JSON.stringify(live.capabilities), now, now, actor, actor,
      expires, d.door, approvedBy);
    return { ok: true, invite, expires };
  }

  /** R37: the website's call: one invitation for one cover name, with the approver's name as the website reports it.
   *  Never the member id.
   *  @param {Object} [args]
   *  @param {unknown} [args.key] the website key
   *  @param {unknown} [args.cover]
   *  @param {unknown} [args.approvedBy] trimmed, at most 120 characters, empty is null
   *  @returns {Promise<Refusal | ({ok: true, invite: string, expires: string} & Object<string, unknown>)>}
   *    a key never made, revoked or malformed answers the identical WEBSITE_KEY_UNKNOWN
   *  @bound at most the key's `dailyCap` invitations in the 24 hours before the call */
  async websiteInvite({ key, cover, approvedBy = null } = {}) {
    const live = this.#doorFor("website", key);
    /* DEC-49 REGION is-website-key-known */
    if (!live)
      return Members.#rowRefusal("WEBSITE_KEY_UNKNOWN",
        localize("membership.index.this_key_opens_no_door", "this key opens no door of this team: it was never made, was switched off, or is not a key, and the answer is the same for each. Nothing was written."));
    /* END DEC-49 REGION is-website-key-known */
    const label = Members.#doorCover(cover);
    if (!label) return Members.#custodialRefusal("NO_COVER",
      localize("membership.index.the_website_names_the_person", "the website names the person by the cover the team will know them by. Nothing was written."));
    /* DEC-49 REGION is-website-daily-cap */
    if (this.#doorToday(`website:${live.id}`) >= live.dailyCap)
      return Members.#rowRefusal("WEBSITE_DAILY_CAP",
        localize("membership.index.the_website_key_has_made", "the website key has made its daily number of invitations in the last 24 hours. Nothing was written."),
        { dailyCap: live.dailyCap });
    /* END DEC-49 REGION is-website-daily-cap */
    const a = approvedBy === null || approvedBy === undefined ? "" : String(approvedBy).trim().slice(0, 120);
    return this.#doorMember("website", live, label, a || null);
  }

  /** R38: an administrator switches the join link on, at most one live. The link is answered once and never again; only
   *  its hash is kept.
   *  @param {Object} [args]
   *  @param {unknown} [args.capabilities] absent is `["contribute"]`
   *  @param {unknown} [args.dailyCap] required
   *  @param {unknown} [args.expiresInDays] absent is 7
   *  @param {unknown} [args.by] the stamped caller
   *  @returns {NotAnAdmin | Refusal | ({ok: true, linkId: string, link: string, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, warning: string} & Object<string, unknown>)}
   *  @bound dailyCap: a whole number, at least 1; expiresInDays: a whole number from 1 to 30
   *  @bound link: 64 lower-case hex characters */
  joinLinkEnable({ capabilities, dailyCap, expiresInDays, by = null } = {}) {
    if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.switching_on_the_teams_join_link", "switching on the team's join link"));   /* R84 */
    /* DEC-49 REGION is-join-link-one */
    if (this.#doorNow("link"))
      return Members.#rowRefusal("JOIN_LINK_ON",
        localize("membership.index.the_team_holds_one_live_2", "the team holds one live join link at a time (DEC-133 (6)). Nothing was changed."));
    /* END DEC-49 REGION is-join-link-one */
    const s = Members.#doorSettings({ capabilities, dailyCap, expiresInDays }, null);
    if (!s.ok) return s;
    const link = Members.#secret(), linkId = Members.#doorIdOf(), at = this.#instant();
    this.#doorAppend("link", linkId, "enable", sha256HexSync(link), s, by, at);
    return { ok: true, linkId, link, capabilities: s.capabilities, dailyCap: s.dailyCap, expiresInDays: s.expiresInDays,
             warning: Members.DOOR_WARNING };
  }

  /** R39: the live link's settings changed, as R36 changes the key's.
   *  @param {Object} [args]
   *  @param {unknown} [args.capabilities]
   *  @param {unknown} [args.dailyCap]
   *  @param {unknown} [args.expiresInDays]
   *  @param {unknown} [args.by] the stamped caller
   *  @returns {NotAnAdmin | Refusal | ({ok: true, linkId: unknown, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, by: unknown, at: string} & Object<string, unknown>)} */
  joinLinkSet({ capabilities, dailyCap, expiresInDays, by = null } = {}) {
    if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.changing_the_teams_join_link", "changing the team's join link"));   /* R84 */
    const live = this.#liveJoinLink(localize("member-roster.index.changing_the_join_link", "changing the join link"));
    if (live.ok === false) return live;
    const s = Members.#doorSettings({ capabilities, dailyCap, expiresInDays }, live);
    if (!s.ok) return s;
    const at = this.#instant();
    this.#doorAppend("link", live.id, "set", live.hash, s, by, at);
    return { ok: true, linkId: live.id, capabilities: s.capabilities, dailyCap: s.dailyCap, expiresInDays: s.expiresInDays,
             by, at };
  }

  /** R39: a new link, answered once, its settings kept; the old one is dead at once.
   *  @param {Object} [args]
   *  @param {unknown} [args.by] the stamped caller
   *  @returns {NotAnAdmin | Refusal | ({ok: true, linkId: string, link: string, replaced: unknown, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, by: unknown, at: string} & Object<string, unknown>)} */
  joinLinkReplace({ by = null } = {}) {
    if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.replacing_the_teams_join_link", "replacing the team's join link"));   /* R84 */
    const live = this.#liveJoinLink(localize("member-roster.index.replacing_the_join_link", "replacing the join link"));
    if (live.ok === false) return live;
    const link = Members.#secret(), linkId = Members.#doorIdOf(), at = this.#instant();
    this.#doorAppend("link", linkId, "replace", sha256HexSync(link), live, by, at);
    return { ok: true, linkId, link, replaced: live.id, capabilities: live.capabilities, dailyCap: live.dailyCap,
             expiresInDays: live.expiresInDays, by, at };
  }

  /** R39: the live link is dead at once.
   *  @param {Object} [args]
   *  @param {unknown} [args.by] the stamped caller
   *  @returns {NotAnAdmin | Refusal | ({ok: true, linkId: unknown, off: true, by: unknown, at: string} & Object<string, unknown>)} */
  joinLinkOff({ by = null } = {}) {
    if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.switching_off_the_teams_join_link", "switching off the team's join link"));   /* R84 */
    const live = this.#liveJoinLink(localize("member-roster.index.switching_off_the_join_link", "switching off the join link"));
    if (live.ok === false) return live;
    const at = this.#instant();
    this.#doorAppend("link", live.id, "off", null, live, by, at);
    return { ok: true, linkId: live.id, off: true, by, at };
  }

  /** R40: the join page's call: one invitation for the cover the person chose; enrolment is R13's. Never the member id.
   *  @param {{link?: unknown, cover?: unknown} & Object<string, unknown>} [args] the join link and the cover; any other field (a role) is not read
   *  @returns {Promise<Refusal | ({ok: true, invite: string, expires: string} & Object<string, unknown>)>}
   *    a link never made, replaced, switched off or malformed answers the identical NO_SUCH_JOIN_LINK
   *  @bound at most the link's `dailyCap` invitations in the 24 hours before the call */
  async joinLinkInvite({ link, cover } = {}) {
    const live = this.#doorFor("link", link);
    /* DEC-49 REGION is-join-link-known */
    if (!live)
      return Members.#rowRefusal("NO_SUCH_JOIN_LINK",
        localize("membership.index.this_link_opens_no_door", "this link opens no door of this team: it was never made, was replaced or switched off, or is not a link, and the answer is the same for each. Nothing was written."));
    /* END DEC-49 REGION is-join-link-known */
    const label = Members.#doorCover(cover);
    if (!label) return Members.#custodialRefusal("NO_COVER",
      localize("member-roster.index.choose_the_name_the_team_will", "choose the name the team will know you by: it need not be, and often should not be, a legal name. Nothing was written."));
    /* DEC-49 REGION is-join-link-daily-cap */
    if (this.#doorToday(`join-link:${live.id}`) >= live.dailyCap)
      return Members.#rowRefusal("JOIN_LINK_DAILY_CAP",
        localize("membership.index.the_join_link_has_let", "the join link has let in its daily number of people in the last 24 hours. Nothing was written."),
        { dailyCap: live.dailyCap });
    /* END DEC-49 REGION is-join-link-daily-cap */
    return this.#doorMember("link", live, label, null);
  }

  /* ---- R130 (T46; N654, K1752): the doors' settings and history, for an administrator ---- */

  /* R130's bound: R113's rule, at most 200 records, lowered never raised. */
  /** @type {number} R54's cap on each door's history, 200 */
  static JOIN_DOORS_LIMIT = 200;

  /** R130 (`op=joindoors`): the settings and history of the group's two doors, to an administrator (R64), never their
   *  secrets. Each door answers `{live, current, history, limit, truncated}`: `current` the live door's settings, its
   *  id the one its invitations' actor names (R105), `since` and `by` its latest record's; `history` every record R100
   *  and R103 appended for it, in the order recorded, the first `limit` of them, `truncated` read one row past. No
   *  column holding a secret's hash is selected, and no invitation a door made is read. Writes nothing, never throws.
   *  @param {unknown} [args] `{by, limit}`; anything but an object reads as neither
   *  @returns {NotAnAdmin | {ok: true, websiteKey: DoorView, joinLink: DoorView}} */
  joinDoors(args = {}) {
    const { by = null, limit = null } = isObj(args) ? args : {};
    try {
      if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.reading_the_teams_website_key_and", "reading the team's website key and join link"));   /* R84 */
      const cap = Math.max(1, Math.min(Number(limit) || Members.JOIN_DOORS_LIMIT, Members.JOIN_DOORS_LIMIT));
      /** @param {Row} r one `join_doors` row @returns {DoorRecord} */
      const record = (r) => ({ id: r.door_id, event: r.event, capabilities: this.#capsOf(r), dailyCap: r.daily_cap,
                               expiresInDays: r.expires_days, by: r.set_by, at: r.at });
      /** @param {"website" | "link"} kind @returns {DoorView} */
      const door = (kind) => {
        const d = Members.#DOOR[kind];
        const found = this.#rows(`SELECT door_id, event, capabilities, daily_cap, expires_days, set_by, at FROM join_doors
                                   WHERE door=? ORDER BY seq LIMIT ?`, d.door, cap + 1).map(record);
        const last = this.#one(`SELECT door_id, event, capabilities, daily_cap, expires_days, set_by, at FROM join_doors
                                 WHERE door=? ORDER BY seq DESC LIMIT 1`, d.door);
        const live = !!last && last.event !== d.stop;
        const truncated = found.length > cap;
        return { live, current: live ? { id: last.door_id, capabilities: this.#capsOf(last), dailyCap: last.daily_cap,
                                         expiresInDays: last.expires_days, since: last.at, by: last.set_by } : null,
                 history: truncated ? found.slice(0, cap) : found, limit: cap, truncated };
      };
      return { ok: true, websiteKey: door("website"), joinLink: door("link") };
    } catch {
      /* a read that could not be made answers no door, as `courtNotice` answers no choice */
      /** @type {DoorView} */
      const none = { live: false, current: null, history: [], limit: Members.JOIN_DOORS_LIMIT, truncated: false };
      return { ok: true, websiteKey: { ...none }, joinLink: { ...none } };
    }
  }

  /* ---- R75 (T51; K624, K3946; was membership R153; N1248, K3861, DEC-332 A72): the removals under way, read ---- */

  /** `adminRemovalsOpen({by})` answers an administrator `{ok: true, removals}`: one entry for each administrator who is the
   *  target of at least one recorded `remove` vote and is not yet revoked, `{target, voters, awaiting, have, need}`.
   *  `voters` are the administrators who have voted on that target (the target never counted), in the order cast,
   *  `{voter, at}`; `awaiting` the administrators who may vote on it and have not, in R29's order; `have` the votes as
   *  R4 counts them; `need` `adminMath(administrators).votesNeeded`. No reason is answered. A caller who is not an
   *  administrator, a machine credential included, is refused NOT_AN_ADMIN (R28). Writes nothing; never throws.
   *  @param {unknown} [args] `{by}`; anything but an object reads as no caller
   *  @returns {NotAnAdmin | {ok: true, removals: RemovalOpen[]}} */
  adminRemovalsOpen(args = {}) {
    const { by = null } = isObj(args) ? args : {};
    try {
      if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.reading_the_administrator_removals_under_way", "reading the administrator removals under way"));   /* R28 */
      const admins = this.activeAdmins();
      const need = Members.adminMath(admins.length).votesNeeded;
      const targets = this.#rows(
        `SELECT v.target AS target FROM admin_votes v JOIN members m ON m.member_id = v.target
          WHERE v.kind='remove' AND m.role='admin' AND m.status<>'revoked'
          GROUP BY v.target ORDER BY MIN(v.created), v.target`).map((r) => r.target);
      const removals = targets.map((target) => {
        const voters = this.#rows(
          `SELECT voter, created FROM admin_votes WHERE kind='remove' AND target=? ORDER BY created, rowid`, target)
          .filter((v) => admins.includes(v.voter) && v.voter !== target)
          .map((v) => ({ voter: v.voter, at: v.created }));
        const voted = voters.map((v) => v.voter);
        return { target, voters, awaiting: admins.filter((a) => a !== target && !voted.includes(a)),
                 have: voters.length, need };
      });
      return { ok: true, removals };
    } catch { return { ok: true, removals: [] }; }
  }

  /* ---- R72 (T51; K624; split map §3 seam 5): who currently holds an expertise ---- */

  /** Every active member whose latest entry for `label` is declared or confirmed (a withdrawn one is neither, R19), each
   *  `{memberId, handle, state}`, in member-id order; `[]` for a label nobody holds and when a read fails. `label` is
   *  normalised as R17 does; an empty one is refused `EXPERTISE_NO_LABEL`. It reads this module's tables only, asks no
   *  sight, grants none (R20), writes nothing and never throws. (`membership`'s `checkAddressees` asks it and applies its
   *  R80 to each holder.)
   *  @param {unknown} label normalised as R17's; absent or null reads as empty
   *  @returns {ExpertiseHolder[] | Refusal} EXPERTISE_NO_LABEL for an empty label */
  expertiseHolders(label) {
    try {
      const lab = Members.#normLabel(label);
      if (!lab) return Members.#noLabel("a check request is addressed by a label, such as 'CPA'");
      /* each member's latest entry for the label (R19's log), the member active */
      const holders = this.#rows(
        `SELECT x.member_id, m.handle, x.event FROM member_expertise x JOIN members m ON m.member_id = x.member_id
          WHERE x.label=? AND m.status='active'
            AND x.seq = (SELECT MAX(y.seq) FROM member_expertise y WHERE y.member_id = x.member_id AND y.label = x.label)
          ORDER BY x.member_id`, lab)
        .filter((r) => r.event === "declared" || r.event === "confirmed")
        .map(/** @param {Row} r @returns {ExpertiseHolder} */ (r) => ({ memberId: r.member_id, handle: r.handle ?? null, state: r.event }));
      /* R76: the founder, once the instance is claimed, holds an expertise as a member does; she has no members row to join */
      const hasRow = !!this.#one(`SELECT 1 AS x FROM members WHERE member_id=?`, Members.ROOT_ADMIN);
      const founder = this.#founderMember(Members.ROOT_ADMIN) && !hasRow
        ? this.#one(`SELECT event FROM member_expertise WHERE member_id=? AND label=? ORDER BY seq DESC LIMIT 1`, Members.ROOT_ADMIN, lab) : null;
      if (founder && (founder.event === "declared" || founder.event === "confirmed")) {
        holders.push({ memberId: Members.ROOT_ADMIN, handle: this.founderHandle(), state: founder.event });
        holders.sort((a, b) => (a.memberId < b.memberId ? -1 : a.memberId > b.memberId ? 1 : 0));
      }
      return holders;
    } catch { return []; }
  }

  /* ---- R77, R78 (T51; K4169; UC-046): the decisions the record owes an administrator, read ---- */

  /* The published bound of both reads: the first 50 rows, `truncated` (not enumerable, so an empty answer is the plain
     `[]`) true exactly when a row past the 50th was found. */
  /** @type {number} R77, R78: the most rows either read answers, 50 */
  static OWED_LIMIT = 50;

  /** R77, R78: the first `OWED_LIMIT` of `found`, its `truncated` set as the published bound says.
   *  @template T
   *  @param {T[]} found the rows read, at most one past the bound
   *  @returns {T[] & {readonly truncated?: boolean}} */
  static #bounded(found) {
    /** @type {T[] & {readonly truncated?: boolean}} */
    const rows = found.slice(0, Members.OWED_LIMIT);
    Object.defineProperty(rows, "truncated", { value: found.length > Members.OWED_LIMIT, enumerable: false });
    return rows;
  }

  /** R83: `{have, awaiting}` of a proposed administrator, the active administrators (sorted) who have and have not endorsed.
   *  @param {string} memberId the proposed administrator
   *  @returns {{have: string[], awaiting: string[]}} */
  #endorsements(memberId) {
    const admins = this.activeAdmins();
    const have = this.#rows(`SELECT voter FROM admin_votes WHERE kind='add' AND target=?`, memberId)
      .map((v) => v.voter).filter((v) => admins.includes(v)).sort();
    return { have, awaiting: admins.filter((a) => !have.includes(a)).sort() };
  }

  /** R77: each `proposed` member `by` may endorse and has not (an active administrator's list, R23), oldest proposal
   *  first, `[{memberId, handle, proposed_by, proposed_at, have, awaiting}]`; `[]` for any other caller and when a read
   *  fails. Writes nothing; never throws.
   *  @param {unknown} [args] `{by}`; anything but an object reads as no caller
   *  @returns {EndorsementOwed[] & {readonly truncated?: boolean}}
   *  @bound at most 50 rows; the list's own `truncated`, not enumerable, is true exactly when a row past the 50th was read */
  endorsementsOwed(args = {}) {
    const { by = null } = isObj(args) ? args : {};
    try {
      const admins = this.activeAdmins();
      if (typeof by !== "string" || !by || !admins.includes(by)) return [];
      /** @type {EndorsementOwed[]} */
      const found = [];
      for (const r of this.#rows(`SELECT member_id, handle, invited_by, created FROM members WHERE status='proposed'
                                   ORDER BY created, member_id`)) {
        const have = this.#rows(`SELECT voter FROM admin_votes WHERE kind='add' AND target=?`, r.member_id)
          .map((v) => v.voter).filter((v) => admins.includes(v)).sort();
        if (have.includes(by) || r.invited_by === by) continue;
        found.push({ memberId: r.member_id, handle: r.handle ?? null, proposed_by: Members.#statusBy(r.invited_by),
                     proposed_at: r.created, have, awaiting: admins.filter((a) => !have.includes(a)).sort() });
        if (found.length > Members.OWED_LIMIT) break;
      }
      return Members.#bounded(found);
    } catch { return Members.#bounded([]); }
  }

  /** R78: each (active member, label) whose latest entry is `declared`, to an active administrator `by`, oldest
   *  declaration first, `[{memberId, handle, label, declared_at}]`; `[]` for any other caller and when a read fails.
   *  Writes nothing; never throws.
   *  @param {unknown} [args] `{by}`; anything but an object reads as no caller
   *  @returns {ExpertiseAwaiting[] & {readonly truncated?: boolean}}
   *  @bound at most 50 rows; the list's own `truncated`, not enumerable, is true exactly when a row past the 50th was read */
  expertiseAwaitingConfirmation(args = {}) {
    const { by = null } = isObj(args) ? args : {};
    try {
      if (typeof by !== "string" || !by || !this.activeAdmins().includes(by)) return [];
      const latest = `x.event='declared' AND x.seq = (SELECT MAX(y.seq) FROM member_expertise y WHERE y.member_id = x.member_id AND y.label = x.label)`;
      const found = this.#rows(
        `SELECT x.member_id, m.handle, x.label, x.created, x.seq FROM member_expertise x JOIN members m ON m.member_id = x.member_id
          WHERE m.status='active' AND ${latest} ORDER BY x.created, x.member_id, x.label LIMIT ?`, Members.OWED_LIMIT + 1);
      /* R76: the founder, once the instance is claimed, has no members row to join */
      if (this.#founderMember(Members.ROOT_ADMIN) && !this.#one(`SELECT 1 AS x FROM members WHERE member_id=?`, Members.ROOT_ADMIN))
        found.push(...this.#rows(
          `SELECT x.member_id, NULL AS handle, x.label, x.created, x.seq FROM member_expertise x
            WHERE x.member_id=? AND ${latest} ORDER BY x.created, x.label LIMIT ?`, Members.ROOT_ADMIN, Members.OWED_LIMIT + 1)
          .map((r) => ({ ...r, handle: this.founderHandle() })));
      /** @param {Row} r @returns {[string, string, string]} */
      const key = (r) => [r.created, r.member_id, r.label];
      /** @type {[0, 1, 2]} the key's places, in order */
      const places = [0, 1, 2];
      found.sort((a, b) => { const x = key(a), y = key(b); for (const i of places) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; });
      return Members.#bounded(found.map(/** @param {Row} r @returns {ExpertiseAwaiting} */ (r) => ({ memberId: r.member_id, handle: r.handle ?? null, label: r.label, declared_at: r.created })));
    } catch { return Members.#bounded([]); }
  }


  /* ---- R107, R108 (DEC-136 (1)): whether members are told what a court can reach ---- */

  /** @type {string} R43's statement, `court.statement`'s words */
  static COURT_STATEMENT = word("court.statement");

  /** R42: an administrator's choice, `tell` or `dont`, the same act at setup and in the settings; appended.
   *  @param {Object} [args]
   *  @param {unknown} [args.choice] `tell` or `dont`
   *  @param {unknown} [args.by] the stamped caller
   *  @returns {NotAnAdmin | Refusal | {ok: true, choice: "tell" | "dont", by: unknown, at: string}} */
  courtNoticeSet({ choice, by = null } = {}) {
    if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.choosing_whether_members_are_told", "choosing whether members are told what a court can reach"));   /* R84 */
    /* DEC-49 REGION is-court-notice-choice */
    if (choice !== "tell" && choice !== "dont")
      return Members.#rowRefusal("COURT_NOTICE_UNKNOWN_CHOICE",
        localize("membership.index.the_choice_is_tell_or", "the choice is `tell` or `dont`, and nothing else. Nothing was written."), { choice: Members.#echo(choice ?? null) });
    /* END DEC-49 REGION is-court-notice-choice */
    const at = this.#instant();
    this.sql.exec(`INSERT INTO court_notice (choice, set_by, at) VALUES (?,?,?)`, choice, by, at);
    return { ok: true, choice, by, at };
  }

  /** R42: the setting and its history; `choice` null until an administrator has chosen, and null reads as not telling.
   *  Writes nothing; never throws.
   *  @returns {{choice: string | null, history: {choice: string, by: string, at: string}[]}} the history in the order recorded */
  courtNotice() {
    try {
      const history = this.#rows(`SELECT choice, set_by AS by, at FROM court_notice ORDER BY seq`);
      const last = history[history.length - 1];
      return { choice: last ? last.choice : null, history };
    } catch { return { choice: null, history: [] }; }
  }

  /* ---- R143 (T48; N1036; DEC-218, K3146, K3189): when a member last looked at Home ---- */

  /* R143, R148: the member whose Home mark `by` names, or null. Only an active member (`ann` or `member:ann`) or the founder
     (`admin`, once the instance is claimed, R94) has a mark; an absent `by`, a machine credential, an operator token and a
     member not active have none. */
  /** @param {unknown} by the stamped caller @returns {string | null} the mark's holder */
  #markHolder(by) {
    const raw = typeof by === "string" ? by.trim() : "";
    if (!raw || MACHINE_STAMP_PREFIXES.some((p) => raw.toLowerCase().startsWith(p))) return null;
    const id = raw.startsWith("member:") ? raw.slice(7) : raw;
    if (!id) return null;
    if (id === Members.ROOT_ADMIN) return this.#claimed() ? id : null;
    return this.#one(`SELECT status FROM members WHERE member_id=?`, id)?.status === "active" ? id : null;
  }

  /** R143: `{since}`, the instant `by`'s previous look was recorded (null when none was), recording this call's instant as
   *  the new mark in the same act. A `by` without a mark records nothing and answers `{since: null}` (#markHolder).
   *  Answers only the caller's own mark; never throws.
   *  @param {unknown} [args] `{by}`, the stamped caller; anything but an object reads as none
   *  @returns {{since: string | null}} the previous instant, or null */
  lookedSince(args = {}) {
    try {
      const id = this.#markHolder(isObj(args) ? args.by : null);
      if (id === null) return { since: null };
      const prev = this.#one(`SELECT at FROM home_looks WHERE member_id=?`, id);
      const now = this.#instant();
      this.sql.exec(`INSERT INTO home_looks (member_id, at) VALUES (?,?) ON CONFLICT(member_id) DO UPDATE SET at=excluded.at`,
        id, now);
      return { since: prev ? prev.at : null };
    } catch { return { since: null }; }
  }

  /** R148 (`op=lookedat`, a read; N1092, DEC-238): `{since}`, the instant of `by`'s last recorded look at Home, the one
   *  R143's next `lookedSince` would answer, or null when none was recorded. It records nothing and moves no mark. Who has
   *  a mark is R143's rule (#markHolder); any other `by` is answered `{since: null}`. Never throws.
   *  @param {unknown} [args] `{by}`, the stamped caller; anything but an object reads as none
   *  @returns {{since: string | null}} the last instant, or null */
  lookedAt(args = {}) {
    try {
      const id = this.#markHolder(isObj(args) ? args.by : null);
      if (id === null) return { since: null };
      const prev = this.#one(`SELECT at FROM home_looks WHERE member_id=?`, id);
      return { since: prev ? prev.at : null };
    } catch { return { since: null }; }
  }

  /* ---- R109, R110 (DEC-132): the group's optional self-description ---- */

  /** @type {readonly string[]} R44's kinds of group */
  static GROUP_KINDS = Object.freeze(["professional", "issue", "community", "catch-all", "other"]);

  /* A text field: trimmed, empty reads as null. */
  /** @param {unknown} v the caller's value @returns {string | null} */
  static #text(v) {
    if (v === undefined || v === null) return null;
    const t = String(v).trim();
    return t ? t : null;
  }

  /** R44: an administrator records the description; each call appends a whole record and overwrites none.
   *  @param {Object} [args]
   *  @param {unknown} [args.kinds] a list of `GROUP_KINDS`, empty allowed
   *  @param {unknown} [args.otherKind] read only when `other` is chosen
   *  @param {unknown} [args.focus]
   *  @param {unknown} [args.purpose]
   *  @param {unknown} [args.visibility] `members` or `public`; absent is `members`
   *  @param {unknown} [args.by] the stamped caller
   *  @returns {NotAnAdmin | Refusal | {ok: true, kinds: string[], otherKind: string | null, focus: string | null, purpose: string | null, visibility: "members" | "public", by: unknown, at: string}}
   *  @bound otherKind: at most 120 characters; focus: at most 1,000; purpose: at most 4,000; each trimmed */
  groupDescriptionSet({ kinds, otherKind = null, focus = null, purpose = null, visibility = null, by = null } = {}) {
    if (!this.isAdministrator(by)) return notAnAdmin(by, localize("member-roster.index.describing_the_team", "describing the team"));   /* R84 */
    /** @param {keyof MembershipChecksRows} code @param {string} detail @param {{field: string, max: number}} [extra] @returns {Refusal} */
    const refuse = (code, detail, extra) => Members.#rowRefusal(code, localize("membership.index.detail_nothing_was_written", "{detail} Nothing was written.", { detail: String(detail) }), extra);
    /* DEC-49 REGION is-group-description */
    if (!isList(kinds) || kinds.some((/** @type {unknown} */ k) => !Members.GROUP_KINDS.includes(k)))
      return refuse("GROUP_KIND_UNKNOWN", localize("membership.index.the_kinds_are_a_list", "the kinds are a list drawn from {GROUP_KINDS}, and may be empty.", { GROUP_KINDS: String(Members.GROUP_KINDS.join(", ")) }));
    const listed = /** @type {string[]} each one of `GROUP_KINDS`, as the check above found */ (kinds);
    const ks = [...new Set(listed)];
    const other = ks.includes("other") ? Members.#text(otherKind) : null;
    if (ks.includes("other") && !other)
      return refuse("GROUP_KIND_OTHER_EMPTY", localize("membership.index.other_was_chosen_and_the", "`other` was chosen, and the kind it describes was left empty."));
    const f = Members.#text(focus), p = Members.#text(purpose);
    /** @type {[string, string | null, number][]} */
    const bounds = [["otherKind", other, 120], ["focus", f, 1000], ["purpose", p, 4000]];
    for (const [name, v, max] of bounds)
      if (v !== null && v.length > max)
        return refuse("GROUP_DESCRIPTION_TOO_LONG", localize("membership.index.name_is_at_most_max", "{name} is at most {max} characters.", { name: String(name), max: String(max) }), { field: name, max });
    const vis = visibility === undefined || visibility === null ? "members" : visibility;
    if (vis !== "members" && vis !== "public")
      return refuse("GROUP_VISIBILITY_UNKNOWN", localize("membership.index.the_description_is_seen_by", "the description is seen by `members` or by the `public` too."));
    /* END DEC-49 REGION is-group-description */
    const at = this.#instant();
    this.sql.exec(`INSERT INTO group_description (kinds, other_kind, focus, purpose, visibility, set_by, at)
                   VALUES (?,?,?,?,?,?,?)`, JSON.stringify(ks), other, f, p, vis, by, at);
    return { ok: true, kinds: ks, otherKind: other, focus: f, purpose: p, visibility: vis, by, at };
  }

  /* Who reads the description and its history: an active member, the founder once claimed, a machine credential. */
  /** @param {unknown} viewer the stamped viewer @returns {boolean} */
  #insider(viewer) {
    viewer = baseViewer(viewer);
    if (!viewerKnown(viewer)) return false;
    const who = viewerMember(viewer);
    if (who === null) return viewer !== Members.ROOT_ADMIN || this.isAdministrator(Members.ROOT_ADMIN);
    if (who === Members.ROOT_ADMIN) return this.isAdministrator(Members.ROOT_ADMIN);
    const m = this.#one(`SELECT status FROM members WHERE member_id=?`, who);
    return !!m && m.status === "active";
  }

  /** R110: the description and its history to an insider; to anyone else, the public, only the four texts, and only
   *  while the latest visibility is `public`. Writes nothing, never throws.
   *  @param {Object} [args]
   *  @param {unknown} [args.viewer] the stamped viewer
   *  @returns {{description: GroupDescription | {kinds: string[], otherKind: string | null, focus: string | null, purpose: string | null} | null, history?: GroupDescription[]}}
   *    `history` to an active member, the founder once claimed or a machine credential; one with no kind, focus or
   *    purpose reads as none */
  groupDescription({ viewer = null } = {}) {
    try {
      const history = this.#rows(`SELECT kinds, other_kind, focus, purpose, visibility, set_by, at
                                    FROM group_description ORDER BY seq`).map((r) => ({
        /* the module's own column (R2), written as `groupDescriptionSet`'s list of kinds */
        kinds: /** @type {string[]} */ (JSON.parse(r.kinds)), otherKind: r.other_kind, focus: r.focus, purpose: r.purpose,
        visibility: r.visibility, by: r.set_by, at: r.at }));
      const last = history.length ? history[history.length - 1] : null;
      /* one with no kind, focus or purpose reads as none */
      const description = last && (last.kinds.length || last.focus || last.purpose) ? last : null;
      if (this.#insider(viewer)) return { description, history };
      if (!description || description.visibility !== "public") return { description: null };
      const { kinds, otherKind, focus, purpose } = description;
      return { description: { kinds, otherKind, focus, purpose } };
    } catch { return { description: null }; }
  }

}


/* R1, R2: the vocabulary and the arithmetic, as the class states them, for a caller that reads them without an instance. */
/** @type {string[]} R1's vocabulary */
export const CAPABILITIES = Members.CAPABILITIES;
/** R2. @param {number} n @returns {AdminMath} */
export const adminMath = (n) => Members.adminMath(n);

/* K61: the one Members of a Durable Object's storage, made on first use over its `sql` (R74). */
/**
 * @typedef {Object} MemberStorage a Durable Object's storage, as `membersOf` reads it (R74)
 * @property {Sql} sql its SQL door
 * @property {undefined} [storage] a storage holds no storage of its own
 */
/**
 * @typedef {Object} MemberState a Durable Object's state, as `membersOf` reads it (R74)
 * @property {MemberStorage} storage its storage
 */
/** @type {WeakMap<MemberStorage, Members>} */
const OF = new WeakMap();
/**
 * R74: the one Members of a storage, made on first use.
 * @param {MemberState | MemberStorage} ctx a Durable Object's state, whose `storage.sql` is read, or the storage itself
 * @returns {Members}
 */
export function membersOf(ctx) {
  const storage = ctx && ctx.storage ? ctx.storage : ctx;
  let m = OF.get(storage);
  if (!m) { m = new Members({ sql: storage.sql }); OF.set(storage, m); }
  return m;
}

/**
 * @typedef {Object} MembersOps the member ops (R74), each answering what the method it calls answers
 * @property {() => Promise<NotAnAdmin | Refusal | ({ok: true, memberId: unknown, invite: string, expires: string, role: "admin" | "member", capabilities: unknown[], invited_by: string} & Object<string, unknown>)>} memberadd `memberAdd`
 * @property {() => Promise<Refusal | ({ok: true, memberId: unknown, handle: string, courtStatement?: string} & Object<string, unknown>)>} enroll `enroll`
 * @property {() => Promise<HandleChecked | Refusal>} handlecheck `handleCheck`
 * @property {() => Refusal} handlechange `handleChange`
 * @property {() => Refusal | ({ok: true, handle: string} & Object<string, unknown>)} founderhandleset `founderHandleSet`
 * @property {() => Promise<Refusal | ({ok: true, cover: unknown, role: unknown, capabilities: unknown[], expertise: ExpertiseEntry[]} & Object<string, unknown>)>} invitelook `inviteLook`
 * @property {() => {members: RosterRow[]}} memberlist `memberList`
 * @property {() => NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, status: unknown, by: string, demoted?: true, detail?: string} & Object<string, unknown>)} memberset `memberSet`
 * @property {() => NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, capabilities: unknown[], by: unknown} & Object<string, unknown>)} membercaps `memberCaps`
 * @property {() => Promise<NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, invite: string, expires: string, endorsedBy: string[]} & Object<string, unknown>)>} adminendorse `adminEndorse`
 * @property {() => NotAnAdmin | NoSuchMember | Refusal | (AdminMath & ({ok: true, memberId: unknown, removed: true, deciders: unknown[], reasons: unknown[], alsoDo: string} & Object<string, unknown>))} adminremove `adminRemove`
 * @property {() => ({ok: true, table: AdminMath[], live: AdminMath} & Object<string, unknown>)} adminarith `adminArithmetic`
 * @property {() => NotAnAdmin | {ok: true, removals: RemovalOpen[]}} adminremovalsopen `adminRemovalsOpen`
 * @property {() => NoSuchMember | Refusal | ({ok: true, memberId: unknown, label: string, state: "declared", confirmed: false, detail: string} & Object<string, unknown>)} expertisedeclare `expertiseDeclare`
 * @property {() => NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, label: string, state: "confirmed" | "withdrawn", confirmed: boolean, by: unknown} & Object<string, unknown>)} expertiseconfirm `expertiseConfirm`
 * @property {() => NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, label: string, state: "withdrawn", confirmed: false, by: unknown, reason: string} & Object<string, unknown>)} expertisewithdraw `expertiseWithdraw`
 * @property {() => ExpertiseList} expertiselist `expertiseList`
 * @property {() => Refusal | NotAnAdmin | ({ok: true, memberId: unknown, role: "member", administrators: number, detail: string} & Object<string, unknown>)} adminresign `adminResign`
 * @property {() => NotAnAdmin | Refusal | ({ok: true} & HostingRecord & Object<string, unknown>)} hostingaccessset `hostingAccessSet`
 * @property {() => HostingAccess} hostingaccess `hostingAccess`
 * @property {() => NoSuchMember | Refusal | ({ok: true, memberId: unknown, published: boolean, by: unknown} & Object<string, unknown>)} memberpairingset `memberPairingSet`
 * @property {() => Pairings} memberpairings `memberPairings`
 * @property {() => NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, status: "revoked", invitation: "withdrawn", by: unknown, at: string} & Object<string, unknown>)} invitewithdraw `inviteWithdraw`
 * @property {() => NotAnAdmin | Refusal | ({ok: true, keyId: string, key: string, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, warning: string} & Object<string, unknown>)} websitekeycreate `websiteKeyCreate`
 * @property {() => NotAnAdmin | Refusal | ({ok: true, keyId: unknown, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, by: unknown, at: string} & Object<string, unknown>)} websitekeyset `websiteKeySet`
 * @property {() => NotAnAdmin | Refusal | ({ok: true, keyId: unknown, revoked: true, by: unknown, at: string} & Object<string, unknown>)} websitekeyrevoke `websiteKeyRevoke`
 * @property {() => Promise<Refusal | ({ok: true, invite: string, expires: string} & Object<string, unknown>)>} websiteinvite `websiteInvite`
 * @property {() => NotAnAdmin | Refusal | ({ok: true, linkId: string, link: string, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, warning: string} & Object<string, unknown>)} joinlinkenable `joinLinkEnable`
 * @property {() => NotAnAdmin | Refusal | ({ok: true, linkId: unknown, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, by: unknown, at: string} & Object<string, unknown>)} joinlinkset `joinLinkSet`
 * @property {() => NotAnAdmin | Refusal | ({ok: true, linkId: string, link: string, replaced: unknown, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, by: unknown, at: string} & Object<string, unknown>)} joinlinkreplace `joinLinkReplace`
 * @property {() => NotAnAdmin | Refusal | ({ok: true, linkId: unknown, off: true, by: unknown, at: string} & Object<string, unknown>)} joinlinkoff `joinLinkOff`
 * @property {() => Promise<Refusal | ({ok: true, invite: string, expires: string} & Object<string, unknown>)>} joinlinkinvite `joinLinkInvite`
 * @property {() => NotAnAdmin | {ok: true, websiteKey: DoorView, joinLink: DoorView}} joindoors `joinDoors`
 * @property {() => NotAnAdmin | Refusal | {ok: true, choice: "tell" | "dont", by: unknown, at: string}} courtnoticeset `courtNoticeSet`
 * @property {() => {choice: string | null, history: {choice: string, by: string, at: string}[]}} courtnotice `courtNotice`
 * @property {() => NotAnAdmin | Refusal | {ok: true, kinds: string[], otherKind: string | null, focus: string | null, purpose: string | null, visibility: "members" | "public", by: unknown, at: string}} groupdescriptionset `groupDescriptionSet`
 * @property {() => {description: GroupDescription | {kinds: string[], otherKind: string | null, focus: string | null, purpose: string | null} | null, history?: GroupDescription[]}} groupdescription `groupDescription`
 * @property {() => {since: string | null}} lookedsince `lookedSince`
 * @property {() => {since: string | null}} lookedat `lookedAt`
 */
/**
 * @typedef {Object} MembersShape what `membersOps` reads of the instance it is handed (R74): the store's environment, which
 *   it writes, and each member method its ops call, as `Members` states them. `Members` offers it, and so does any class that
 *   offers the same members, as `membership`'s `Membership` does by its delegates.
 * @property {Object<string, unknown> | null} env the store's environment, the clock's second source (R82); `membersOps` sets it
 * @property {(args?: {memberId?: unknown, cover?: unknown, role?: unknown, capabilities?: unknown, expertise?: unknown, expiresInDays?: unknown, by?: unknown} & Object<string, unknown>) => Promise<NotAnAdmin | Refusal | ({ok: true, memberId: unknown, invite: string, expires: string, role: "admin" | "member", capabilities: unknown[], invited_by: string} & Object<string, unknown>)>} memberAdd as `Members` answers it
 * @property {(args?: {invite?: unknown, handle?: unknown, password?: unknown} & Object<string, unknown>) => Promise<Refusal | ({ok: true, memberId: unknown, handle: string, courtStatement?: string} & Object<string, unknown>)>} enroll as `Members` answers it
 * @property {(args?: {invite?: unknown, handle?: unknown, viewer?: unknown}) => Promise<HandleChecked | Refusal>} handleCheck as `Members` answers it
 * @property {(args?: unknown) => Refusal} handleChange as `Members` answers it
 * @property {(args?: unknown) => Refusal | ({ok: true, handle: string} & Object<string, unknown>)} founderHandleSet as `Members` answers it
 * @property {(args?: {invite?: unknown}) => Promise<Refusal | ({ok: true, cover: unknown, role: unknown, capabilities: unknown[], expertise: ExpertiseEntry[]} & Object<string, unknown>)>} inviteLook as `Members` answers it
 * @property {(args?: {administer?: unknown, viewer?: unknown}) => {members: RosterRow[]}} memberList as `Members` answers it
 * @property {(args?: {memberId?: unknown, status?: unknown, by?: unknown}) => NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, status: unknown, by: string, demoted?: true, detail?: string} & Object<string, unknown>)} memberSet as `Members` answers it
 * @property {(args?: {memberId?: unknown, capabilities?: unknown, by?: unknown}) => NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, capabilities: unknown[], by: unknown} & Object<string, unknown>)} memberCaps as `Members` answers it
 * @property {(args?: {memberId?: unknown, by?: unknown}) => Promise<NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, invite: string, expires: string, endorsedBy: string[]} & Object<string, unknown>)>} adminEndorse as `Members` answers it
 * @property {(args?: {memberId?: unknown, by?: unknown, reason?: unknown}) => NotAnAdmin | NoSuchMember | Refusal | (AdminMath & ({ok: true, memberId: unknown, removed: true, deciders: unknown[], reasons: unknown[], alsoDo: string} & Object<string, unknown>))} adminRemove as `Members` answers it
 * @property {() => ({ok: true, table: AdminMath[], live: AdminMath} & Object<string, unknown>)} adminArithmetic as `Members` answers it
 * @property {(args?: unknown) => NotAnAdmin | {ok: true, removals: RemovalOpen[]}} adminRemovalsOpen as `Members` answers it
 * @property {(args?: {memberId?: unknown, label?: unknown}) => NoSuchMember | Refusal | ({ok: true, memberId: unknown, label: string, state: "declared", confirmed: false, detail: string} & Object<string, unknown>)} expertiseDeclare as `Members` answers it
 * @property {(args?: {memberId?: unknown, label?: unknown, by?: unknown, withdraw?: unknown}) => NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, label: string, state: "confirmed" | "withdrawn", confirmed: boolean, by: unknown} & Object<string, unknown>)} expertiseConfirm as `Members` answers it
 * @property {(args?: {memberId?: unknown, label?: unknown, reason?: unknown, by?: unknown}) => NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, label: string, state: "withdrawn", confirmed: false, by: unknown, reason: string} & Object<string, unknown>)} expertiseWithdraw as `Members` answers it
 * @property {(args?: {memberId?: unknown}) => ExpertiseList} expertiseList as `Members` answers it
 * @property {(args?: {by?: unknown}) => Refusal | NotAnAdmin | ({ok: true, memberId: unknown, role: "member", administrators: number, detail: string} & Object<string, unknown>)} adminResign as `Members` answers it
 * @property {(args?: {holders?: unknown, note?: unknown, by?: unknown}) => NotAnAdmin | Refusal | ({ok: true} & HostingRecord & Object<string, unknown>)} hostingAccessSet as `Members` answers it
 * @property {(args?: {limit?: unknown}) => HostingAccess} hostingAccess as `Members` answers it
 * @property {(args?: {memberId?: unknown, published?: unknown, by?: unknown}) => NoSuchMember | Refusal | ({ok: true, memberId: unknown, published: boolean, by: unknown} & Object<string, unknown>)} memberPairingSet as `Members` answers it
 * @property {(args?: {viewer?: unknown, administer?: unknown, limit?: unknown}) => Pairings} memberPairings as `Members` answers it
 * @property {(args?: {memberId?: unknown, by?: unknown}) => NotAnAdmin | NoSuchMember | Refusal | ({ok: true, memberId: unknown, status: "revoked", invitation: "withdrawn", by: unknown, at: string} & Object<string, unknown>)} inviteWithdraw as `Members` answers it
 * @property {(args?: {capabilities?: unknown, dailyCap?: unknown, expiresInDays?: unknown, by?: unknown}) => NotAnAdmin | Refusal | ({ok: true, keyId: string, key: string, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, warning: string} & Object<string, unknown>)} websiteKeyCreate as `Members` answers it
 * @property {(args?: {capabilities?: unknown, dailyCap?: unknown, expiresInDays?: unknown, by?: unknown}) => NotAnAdmin | Refusal | ({ok: true, keyId: unknown, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, by: unknown, at: string} & Object<string, unknown>)} websiteKeySet as `Members` answers it
 * @property {(args?: {by?: unknown}) => NotAnAdmin | Refusal | ({ok: true, keyId: unknown, revoked: true, by: unknown, at: string} & Object<string, unknown>)} websiteKeyRevoke as `Members` answers it
 * @property {(args?: {key?: unknown, cover?: unknown, approvedBy?: unknown}) => Promise<Refusal | ({ok: true, invite: string, expires: string} & Object<string, unknown>)>} websiteInvite as `Members` answers it
 * @property {(args?: {capabilities?: unknown, dailyCap?: unknown, expiresInDays?: unknown, by?: unknown}) => NotAnAdmin | Refusal | ({ok: true, linkId: string, link: string, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, warning: string} & Object<string, unknown>)} joinLinkEnable as `Members` answers it
 * @property {(args?: {capabilities?: unknown, dailyCap?: unknown, expiresInDays?: unknown, by?: unknown}) => NotAnAdmin | Refusal | ({ok: true, linkId: unknown, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, by: unknown, at: string} & Object<string, unknown>)} joinLinkSet as `Members` answers it
 * @property {(args?: {by?: unknown}) => NotAnAdmin | Refusal | ({ok: true, linkId: string, link: string, replaced: unknown, capabilities: unknown[], dailyCap: unknown, expiresInDays: unknown, by: unknown, at: string} & Object<string, unknown>)} joinLinkReplace as `Members` answers it
 * @property {(args?: {by?: unknown}) => NotAnAdmin | Refusal | ({ok: true, linkId: unknown, off: true, by: unknown, at: string} & Object<string, unknown>)} joinLinkOff as `Members` answers it
 * @property {(args?: {link?: unknown, cover?: unknown} & Object<string, unknown>) => Promise<Refusal | ({ok: true, invite: string, expires: string} & Object<string, unknown>)>} joinLinkInvite as `Members` answers it
 * @property {(args?: unknown) => NotAnAdmin | {ok: true, websiteKey: DoorView, joinLink: DoorView}} joinDoors as `Members` answers it
 * @property {(args?: {choice?: unknown, by?: unknown}) => NotAnAdmin | Refusal | {ok: true, choice: "tell" | "dont", by: unknown, at: string}} courtNoticeSet as `Members` answers it
 * @property {() => {choice: string | null, history: {choice: string, by: string, at: string}[]}} courtNotice as `Members` answers it
 * @property {(args?: {kinds?: unknown, otherKind?: unknown, focus?: unknown, purpose?: unknown, visibility?: unknown, by?: unknown}) => NotAnAdmin | Refusal | {ok: true, kinds: string[], otherKind: string | null, focus: string | null, purpose: string | null, visibility: "members" | "public", by: unknown, at: string}} groupDescriptionSet as `Members` answers it
 * @property {(args?: {viewer?: unknown}) => {description: GroupDescription | {kinds: string[], otherKind: string | null, focus: string | null, purpose: string | null} | null, history?: GroupDescription[]}} groupDescription as `Members` answers it
 * @property {(args?: unknown) => {since: string | null}} lookedSince as `Members` answers it
 * @property {(args?: unknown) => {since: string | null}} lookedAt as `Members` answers it
 */
/* The ops this module answers, as entries of the plane's op map (`membership` spreads them in, R74). `url` is the request
   URL, whose query carries the control plane's stamps (`by`, `viewer`, `administer`); `body` the parsed body; `env` the
   host's environment. Each stamp is read from the query AFTER the body is spread, so a caller's own copy never wins
   (D-136). `memberlist` is given no `projectsOf` here (R71): `membership`'s own `memberlist` replaces it with its own. */
/**
 * R74: the member ops, each a function answering the service's own answer, keyed by the op's door name.
 * @param {MembersShape} m the instance whose member methods the ops call: a `Members`, or any that offers the same
 * @param {URL} url the request URL; its query carries the stamps `by`, `viewer`, `administer`, and `limit`, `memberId`
 * @param {unknown} body the parsed body
 * @param {unknown} env the host's environment; an object is kept as `m.env`, the clock's second source (R82)
 * @returns {MembersOps} each op's door name mapped to a function answering what its method answers
 */
export function membersOps(m, url, body, env) {
  /* R82: the store's environment is the instance clock's source (`BIO_NOW_MS`), so every op this map answers reads it */
  if (env && typeof env === "object" && readable(env)) m.env = env;
  /* The body, read field by field; null when there is none. Spreading it adds what spreading `body || {}` adds (a
     spread of null, undefined or a falsy primitive adds nothing), and `given || {}` is `body || {}`. */
  const given = readable(body) ? body : null;
  return {
        /* REC-156 — `memberadd`'s `by` COMES FROM THE QUERY TOO: spread the body, THEN set `by`; `memberAdd` writes the
           proposer's `admin_votes` ('add') row from it, and a voter a caller can name is not a voter. A call with no
           stamp gets `null`, which `memberAdd` reads as NO endorsement — never the body's. */
        memberadd: () => m.memberAdd({ ...given, by: url.searchParams.get("by") }),
        enroll: () => m.enroll(given || {}),
        /* T40 (R50; R53 since T46): the invitation and the handle from the body, never the address; `viewer` the control
           plane's stamp from the query. */
        handlecheck: () => m.handleCheck({ invite: given?.invite ?? null, handle: given?.handle ?? null,
                                           viewer: url.searchParams.get("viewer") }),
        /* R53 (T46; DEC-197): declared and routed, and refusing every call; nothing it is sent is read. */
        handlechange: () => m.handleChange({ handle: given?.handle ?? null, by: url.searchParams.get("by") }),
        /* R59 (T49; N1072): the founder's own handle, from the body; `by` the control plane's stamp from the query, so a
           body's copy never names the founder. */
        founderhandleset: () => m.founderHandleSet({ handle: given?.handle ?? null, by: url.searchParams.get("by") }),
        invitelook: () => m.inviteLook(given || {}),
        /* R14: `administer` and `viewer` are the control plane's stamps. */
        memberlist: () => m.memberList({ administer: url.searchParams.get("administer"),
                                         viewer: url.searchParams.get("viewer") }),
        memberset: () => m.memberSet({ ...given, by: url.searchParams.get("by") }),
        /* D-136 — `by` COMES FROM THE QUERY, AND THE OVERRIDE IS LAST SO A BODY CANNOT WIN: spread-then-override, so no
           field added to a payload can reintroduce the caller's own answer. A direct call with no stamp gets `null` and
           is refused by name (the fail-closed direction: the store never guesses a voter). */
        membercaps: () => m.memberCaps({ ...given, by: url.searchParams.get("by") }),
        adminendorse: () => m.adminEndorse({ ...given, by: url.searchParams.get("by") }),
        adminremove: () => m.adminRemove({ ...given, by: url.searchParams.get("by") }),
        adminarith: () => m.adminArithmetic(),
        /* R75 (N1248): the removals under way; `by` the stamp. Its op is declared by `op-declarations`, routed by `plane`. */
        adminremovalsopen: () => m.adminRemovalsOpen({ by: url.searchParams.get("by") }),
        expertisedeclare: () => m.expertiseDeclare(given || {}),
        expertiseconfirm: () => m.expertiseConfirm(given || {}),
        /* R79 (DEC-386): the withdrawal of a confirmed expertise, its own act; `by` the stamp from the query, read after the
           body so a body's copy never wins. */
        expertisewithdraw: () => m.expertiseWithdraw({ ...given, by: url.searchParams.get("by") }),
        expertiselist: () => m.expertiseList({ memberId: url.searchParams.get("memberId") }),
        adminresign: () => m.adminResign({ by: url.searchParams.get("by") }),
        hostingaccessset: () => m.hostingAccessSet({ ...given, by: url.searchParams.get("by") }),
        hostingaccess: () => m.hostingAccess({ limit: url.searchParams.get("limit") }),   /* N70 */
        memberpairingset: () => m.memberPairingSet({ ...given, by: url.searchParams.get("by") }),
        /* N85 (K124): the viewer and administer stamps decide what each caller sees; absent, the published alone. */
        memberpairings: () => m.memberPairings({ viewer: url.searchParams.get("viewer"),
          administer: url.searchParams.get("administer"), limit: url.searchParams.get("limit") }),   /* N70 */
        /* T34 (DEC-132 to DEC-136): the stamps (`by`, `viewer`) from the query, read after the body so a body's copy never
           wins; the secrets (a key, a link) and the texts from the body, never the URL. */
        invitewithdraw: () => m.inviteWithdraw({ ...given, by: url.searchParams.get("by") }),
        websitekeycreate: () => m.websiteKeyCreate({ ...given, by: url.searchParams.get("by") }),
        websitekeyset: () => m.websiteKeySet({ ...given, by: url.searchParams.get("by") }),
        websitekeyrevoke: () => m.websiteKeyRevoke({ by: url.searchParams.get("by") }),
        websiteinvite: () => m.websiteInvite({ key: given?.key, cover: given?.cover, approvedBy: given?.approvedBy }),
        joinlinkenable: () => m.joinLinkEnable({ ...given, by: url.searchParams.get("by") }),
        joinlinkset: () => m.joinLinkSet({ ...given, by: url.searchParams.get("by") }),
        joinlinkreplace: () => m.joinLinkReplace({ by: url.searchParams.get("by") }),
        joinlinkoff: () => m.joinLinkOff({ by: url.searchParams.get("by") }),
        joinlinkinvite: () => m.joinLinkInvite({ link: given?.link, cover: given?.cover }),
        /* R54 (T46; N654): `by` the control plane's stamp; `limit` the caller's, lowered never raised. */
        joindoors: () => m.joinDoors({ by: url.searchParams.get("by"), limit: url.searchParams.get("limit") }),
        courtnoticeset: () => m.courtNoticeSet({ ...given, by: url.searchParams.get("by") }),
        courtnotice: () => m.courtNotice(),
        groupdescriptionset: () => m.groupDescriptionSet({ ...given, by: url.searchParams.get("by") }),
        groupdescription: () => m.groupDescription({ viewer: url.searchParams.get("viewer") }),
        /* R58 (T48; N1036; K3211): the member's own Home mark, read and recorded in one act. `by` is the control plane's
           stamp, and nothing the body says is read, so no caller names whose mark it moves. */
        lookedsince: () => m.lookedSince({ by: url.searchParams.get("by") }),
        /* R63 (T50; N1092): the same mark read without moving it; `by` the stamp, as `lookedsince`'s. */
        lookedat: () => m.lookedAt({ by: url.searchParams.get("by") }),
  };
}

/* R80, R81 (T51; K4168, K4202; op-declarations R80, R81; op-grades R49, R50): the ops this module serves that a screen sends,
   and `expertisewithdraw`, which this tranche adds, each declared beside the ops map. `classes`, `machineClasses`, `mutating`,
   `weight` and `description` are copied from the op's rows in `op-declarations` and `op-grades` (`expertisewithdraw`'s from the
   design, DEC-386: reasoned, its words `act.owed_expertisewithdraw.does`); `fields` is read from the op's arm. Four readings:
   `expertisedeclare`'s `memberId` is stamped into the body by the control plane (the declaring member), so a caller sends the
   label alone; `expertiseconfirm` accepts `withdraw` (R79 keeps it); `handlecheck`'s invitee must send her `invite` (a
   member's own check rides her session's `viewer` stamp, and no screen sends one); `memberadd` refuses an `expertise`
   (R9), so it does not accept one. */
/**
 * @typedef {Object} DeclaredOp one op's declaration (R80, R81; test-support R15)
 * @property {string[] | null} classes the credential classes it admits; null for an op a person without a session sends
 * @property {string[]} [machineClasses] the machine classes it admits
 * @property {boolean} mutating
 * @property {string} weight
 * @property {string} description
 * @property {string} [refusal] the code it refuses a missing reason with
 * @property {string[]} [stamps]
 * @property {null} [needs]
 * @property {{accepts: string[], requires: string[]}} fields every field the arm reads, and each it refuses without
 */
/** @type {Readonly<Object<string, DeclaredOp>>} */
export const DECLARED_OPS = Object.freeze({
  adminendorse: { classes: ["admin", "member", "probe"], mutating: true, weight: "credential", description: localize("member-roster.declared.adminendorse", "section 4.7 governance — the subject is a proposed administrator, not a bundle"),
    fields: { accepts: ["memberId"], requires: ["memberId"] } },
  adminremove: { classes: ["admin", "member", "probe"], mutating: true, weight: "reasoned", description: localize("member-roster.declared.adminremove", "section 4.7 governance — the subject is an administrator's standing, not a bundle"), refusal: "NO_REASON",
    fields: { accepts: ["memberId", "reason"], requires: ["memberId", "reason"] } },
  courtnoticeset: { classes: ["admin", "member", "probe"], machineClasses: ["admin", "probe"], mutating: true, weight: "substrate", description: localize("member-roster.declared.courtnoticeset", "the group's setting: whether members are told what a court can reach; an administrator's, not an act on an object"),
    fields: { accepts: ["choice"], requires: ["choice"] } },
  enroll: { classes: null, mutating: true, weight: "credential", description: localize("member-roster.declared.enroll", "an invitee becoming a member"),
    fields: { accepts: ["invite", "handle", "password"], requires: ["invite", "handle", "password"] } },
  expertiseconfirm: { classes: ["admin", "member", "probe"], mutating: true, weight: "credential", description: localize("member-roster.declared.expertiseconfirm", "administrator act on a declaration, class-gated"),
    fields: { accepts: ["memberId", "label", "withdraw"], requires: ["memberId", "label"] } },
  expertisedeclare: { classes: ["admin", "member", "probe"], mutating: true, weight: "credential", description: localize("member-roster.declared.expertisedeclare", "a member's own declaration, not a corpus act"),
    fields: { accepts: ["label"], requires: ["label"] } },
  expertisewithdraw: { classes: ["admin", "member", "probe"], mutating: true, weight: "reasoned", description: "act.owed_expertisewithdraw.does", refusal: "NO_REASON", stamps: ["viewer", "by"], needs: null,
    fields: { accepts: ["memberId", "label", "reason"], requires: ["memberId", "label", "reason"] } },
  founderhandleset: { classes: ["admin"], machineClasses: [], mutating: true, weight: "caller-owned", description: localize("member-roster.declared.founderhandleset", "member-directed: the founder's own handle, the one she signs in and is known by, chosen once and never changed (`HANDLE_FIXED`); writes no record and moves no bundle"),
    fields: { accepts: ["handle"], requires: ["handle"] } },
  groupdescriptionset: { classes: ["admin", "member", "probe"], machineClasses: ["admin", "probe"], mutating: true, weight: "substrate", description: localize("member-roster.declared.groupdescriptionset", "the group's description of itself — the subject is the group's identity, not a bundle; an administrator's"),
    fields: { accepts: ["kinds", "otherKind", "focus", "purpose", "visibility"], requires: ["kinds"] } },
  handlecheck: { classes: null, mutating: false, weight: "read", description: localize("member-roster.declared.handlecheck", "read: whether a handle is free, taken or not allowed, never who holds it"),
    fields: { accepts: ["invite", "handle"], requires: ["invite"] } },
  hostingaccessset: { classes: ["admin", "member", "probe"], machineClasses: ["admin", "probe"], mutating: true, weight: "credential", description: localize("member-roster.declared.hostingaccessset", "operator record of who holds hosting access — the subject is the instance's operators, not a bundle"),
    fields: { accepts: ["holders", "note"], requires: ["holders"] } },
  invitelook: { classes: null, mutating: false, weight: "read", description: localize("member-roster.declared.invitelook", "read: what a live invitation offers the invitee (the cover, the role, the capabilities and the declared expertise), never the member's id"),
    fields: { accepts: ["invite"], requires: ["invite"] } },
  invitewithdraw: { classes: ["admin", "member", "probe"], machineClasses: ["admin", "probe"], mutating: true, weight: "credential", description: localize("member-roster.declared.invitewithdraw", "roster governance: an administrator's withdrawal of an invitation; the subject is who may join, not a bundle"),
    fields: { accepts: ["memberId"], requires: ["memberId"] } },
  joinlinkenable: { classes: ["admin", "member", "probe"], machineClasses: ["admin", "probe"], mutating: true, weight: "credential", description: localize("member-roster.declared.joinlinkenable", "roster governance: the join link, an administrator's; the subject is who may join, not a bundle"),
    fields: { accepts: ["capabilities", "dailyCap", "expiresInDays"], requires: ["dailyCap"] } },
  joinlinkinvite: { classes: null, mutating: true, weight: "credential", description: localize("member-roster.declared.joinlinkinvite", "a person holding the join link asks to be invited under a cover name (membership R104)"),
    fields: { accepts: ["link", "cover"], requires: ["link", "cover"] } },
  memberadd: { classes: ["admin", "member", "probe"], machineClasses: ["admin", "probe"], mutating: true, weight: "credential", description: localize("member-roster.declared.memberadd", "roster governance (4.9), every administrator's — bounded by the roster against a stamped `by` (REC-159)"),
    fields: { accepts: ["memberId", "cover", "role", "capabilities", "expiresInDays"], requires: ["memberId", "cover"] } },
  membercaps: { classes: ["admin", "member", "probe"], mutating: true, weight: "credential", description: localize("member-roster.declared.membercaps", "roster governance — the subject is a member's capabilities, not a bundle (4.9)"),
    fields: { accepts: ["memberId", "capabilities"], requires: ["memberId", "capabilities"] } },
  memberpairingset: { classes: ["admin", "member", "probe"], machineClasses: ["admin", "probe"], mutating: true, weight: "credential", description: localize("member-roster.declared.memberpairingset", "a member's published cover-and-handle pairing — the subject is how a member is shown, not a bundle"),
    fields: { accepts: ["memberId", "published"], requires: ["memberId"] } },
  memberset: { classes: ["admin", "member", "probe"], machineClasses: ["admin", "probe"], mutating: true, weight: "credential", description: localize("member-roster.declared.memberset", "roster governance (4.9), every administrator's — bounded by the roster against a stamped `by` (REC-159)"),
    fields: { accepts: ["memberId", "status"], requires: ["memberId", "status"] } },
  websitekeycreate: { classes: ["admin", "member", "probe"], machineClasses: ["admin", "probe"], mutating: true, weight: "credential", description: localize("member-roster.declared.websitekeycreate", "roster governance: the website's key, an administrator's; the subject is who may join, not a bundle"),
    fields: { accepts: ["capabilities", "dailyCap", "expiresInDays"], requires: ["dailyCap"] } },
});
