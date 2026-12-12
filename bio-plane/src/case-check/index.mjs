/* case-check — a case checked for publication and held unsigned (requirements: `build/requirements/case-check.md`;
 * BIO_Action_v0_2.md §3 Determination, §4 rule 2; Actions D23, D24). A project may run its case through every check
 * publication makes and keep it unsigned, with no limit: holding is the act itself (D23). This module records that check
 * (R1) and answers, at each read, whether it still stands (R2), so a determination may rest on findings checked for
 * publication and not yet published (D24; `conformance` R2, which reads R2 and R3). A held check is a state, never a
 * fault (R5).
 *
 * New in T45 (T45-22; N828; K2781 (1)): built fresh, no id moved, placed last in layer 8 after `review` so that
 * `case-authoring` stays under K617's bound.
 *
 * WHAT VOIDS A CHECK (R2; l8 doubt 3): any move of the stored preparation's `doc_sha` (a re-authored acknowledgement
 * list among them), a member whose current bundle is no longer the one pinned, and the commit's three lapse reads
 * (`case-carriage` R4, R5, R13, as `publication` R51, R57, R59 ask them at the commit), each asked over the interval
 * from the check's `checked_at` to the read (its R19–R21; T46, N907, K2833). Nothing is stored about a lapse: each read
 * computes it. A void check stays void when its cause is undone: for a replaced preparation (preparations only move
 * forward), a moved member (its commit count, record-core's `row_version`, never returns), and a lapse since the check
 * (case-carriage's histories answer it, as far as they hold one). The commit still re-reads all three at its own
 * instant. Any read that fails answers `undetermined`, never `held` (fail closed).
 *
 * REACHED as `caseCheckOf(host, deps)` (K61): one instance per host, created on the first call with `deps`, returned
 * to every later caller. At creation it creates its table and declares it to record-core's purge (R4).
 * `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record          `transact`, `mintOpaqueId` (a check's opaque id, `CHK`), `declarePurge`; the `bundles` read
 *                   contract (its R37), for `member_moved`.
 *   caseAuthoring   `publishPreflight` (its R34), `publishCase` (its R14, R18) and `calculationsAtPublication` (its
 *                   R56, which the op arm gathers first, as `op=publish` does).
 *   publication     `hasCaseStanding` (its R1), R2's fence.
 *   caseCarriage    `sourcesLapsedSince`, `acceptedWorkLapsedSince` and `marksLapsedSince` (its R21, R19, R20), each
 *                   asked from the check's `checked_at`.
 *   now             the clock for `checked_at`, an ISO string (default: record-core's instant).
 *
 * READ CONTRACTS it joins in its own SQL: publication's `cases`, `published_cases` and `case_documents` (its R40, R56);
 * record-core's `bundles` (its R37). `membership.viewerPredicate` answers whether a viewer is a stamp at all. */

import { recordOf, stampInstant } from "../record-core/index.mjs";
import { viewerPredicate } from "../membership/index.mjs";
import { publicationOf } from "../publication/index.mjs";
import { caseCarriageOf } from "../case-carriage/index.mjs";
import { caseAuthoringOf } from "../case-authoring/index.mjs";
import { parseFrontmatter, createSha256 } from "../record-grammar/index.mjs";
import { CASE_CHECK_CHECKS } from "./checks.mjs";
import { CASE_CHECK_TABLES, migrateCaseCheck } from "./schema.mjs";
import { localize } from "../setup-words/index.mjs";

export { CASE_CHECK_CHECKS } from "./checks.mjs";
export { CASE_CHECK_SCHEMA, CASE_CHECK_TABLES } from "./schema.mjs";

/** @import { RecordCore, RecordStorage, SqlHandle, SqlValue, Row } from "../record-core/index.mjs" */
/** @import { FrontMap } from "../record-grammar/frontmatter.mjs" */
/** @import { CarriageHost } from "../case-carriage/index.mjs" */
/** @import { PreflightArgs, PublishArgs, CalcFacts, AuthoringHost } from "../case-authoring/index.mjs" */
/** @import { PublicationHost } from "../publication/index.mjs" */
/** @import { CaseCheckCode } from "./checks.mjs" */

/* ---- the kinds this module takes and hands out ---- */

/** The Durable Object's storage, as this module and record-core read it. @typedef {RecordStorage & {readonly sql: SqlHandle}} CheckStorage */
/** The host a CaseCheck is made for, the Durable Object's `ctx`, stated as the host every provider this module makes on
 *  it accepts (record-core's, case-authoring's, publication's and case-carriage's factories).
 *  @typedef {AuthoringHost & PublicationHost & CarriageHost & {readonly storage: CheckStorage}} CheckHost */
/**
 * R1: `checkAndHold`'s arguments: `publishCase`'s inputs, which case-authoring reads (its R14, R34), with the stamps
 * the control plane adds, as case-authoring's pre-flight states them. `viewer` is the viewer stamp, or `{stamp, aiCred}`
 * where an agent credential is carried; `author` the author stamp.
 * @typedef {PreflightArgs} CheckArgs
 */
/** A pre-flight blocker of case-authoring's, read member by member. @typedef {{readonly [field: string]: unknown}} Blocker */
/** A refusal of case-authoring's (its R14, R18), passed unchanged, read member by member.
 *  @typedef {{readonly ok: false, readonly [field: string]: unknown}} PublishRefusal */
/** What case-authoring's pre-flight answers (its R34), read member by member, each unknown until checked.
 *  @typedef {{readonly ready?: unknown, readonly first?: unknown, readonly blockers?: unknown}} PreflightRead */
/** What case-authoring's `publishCase` answers (its R14, R18), read member by member, each unknown until checked.
 *  @typedef {{readonly ok?: unknown, readonly caseId?: unknown, readonly edition?: unknown, readonly project?: unknown,
 *    readonly roles?: unknown, readonly findings?: unknown, readonly caseDocument?: unknown}} PublishRead */
/** One finding R13 of case-authoring pinned, as its R14 answers it, read member by member.
 *  @typedef {{readonly target?: unknown, readonly bundleSha?: unknown, readonly role?: unknown}} FindingRead */
/** case-authoring R14, R34 and R56, as R1 asks them and case-authoring states them; a test passes its own.
 *  @typedef {{readonly publishPreflight: (args: CheckArgs, facts: CalcFacts | null) => unknown,
 *    readonly publishCase: (args: PublishArgs, facts: CalcFacts | null) => unknown,
 *    readonly calculationsAtPublication: (args: CheckArgs) => Promise<CalcFacts>}} CheckAuthoring */
/** publication R1, R2's fence, as publication states it: the subject is the stored case document's case and text, or a
 *  stand-in naming the project.
 *  @typedef {{readonly hasCaseStanding: (doc: StandingSubject, viewer: unknown) => unknown}} CheckPublication */
/** What R2's fence hands `hasCaseStanding`, as publication R1 takes it. @typedef {{readonly text: string, readonly case_id: string}} StandingSubject */
/** case-carriage R19–R21, as R2 asks them over the interval from the check's `checked_at`; a test passes its own.
 *  @typedef {{readonly sourcesLapsedSince: (text: unknown, since: string) => unknown,
 *    readonly acceptedWorkLapsedSince: (fm: FrontMap, signer: string, since: string) => unknown,
 *    readonly marksLapsedSince: (fm: FrontMap, since: string) => unknown}} CheckCarriage */
/**
 * What a CaseCheck is made of (K61; see the head of this file). `storage` and `record` are required; each provider
 * left out is made on `host` when first used.
 * @typedef {Object} CaseCheckParts
 * @property {CheckStorage} storage
 * @property {RecordCore} record
 * @property {CheckHost | null} [host]
 * @property {CheckAuthoring | null} [caseAuthoring]
 * @property {CheckPublication | null} [publication]
 * @property {CheckCarriage | null} [caseCarriage]
 * @property {(() => unknown) | null} [now] the clock for `checked_at`, an ISO string
 */
/**
 * `caseCheckOf`'s dependencies, read on the first call only; each provider defaults to its factory on the host.
 * @typedef {Object} CaseCheckDeps
 * @property {CheckStorage} [storage]
 * @property {RecordCore} [record]
 * @property {CheckAuthoring | null} [caseAuthoring]
 * @property {CheckPublication | null} [publication]
 * @property {CheckCarriage | null} [caseCarriage]
 * @property {(() => unknown) | null} [now]
 */

/** R2: a state a check reads. @typedef {"held" | "void" | "published" | "none" | "undetermined"} CheckState */
/** R2: a cause of `void`. @typedef {"document_replaced" | "member_moved" | "source_lapsed" | "accepted_work_lapsed" | "marks_lapsed"} VoidCause */
/** R1: a member a check pins. @typedef {{bundle_id: string, version_sha: string | null, role: string | null}} CheckMember */
/** R1: a check as answered: its identity, what it pins, when and by whom.
 *  @typedef {{check: string, case: string, edition: number, project: string | null, doc_sha: string, members: CheckMember[],
 *    checked_at: string, by: string}} CheckShown */
/** DEC-49: a refusal of this module's own. @typedef {{ok: false, reason: CaseCheckCode, code: CaseCheckCode, check: string, translation: string, detail: string}} CaseCheckRefusal */
/** R1: a pre-flight that is not ready: R34's first blocker's fields, then its answer. A blocker's fields are
 *  case-authoring's.
 *  @typedef {{readonly [field: string]: unknown, ok: false, ready: false, held: false, first: unknown, blockers: unknown[]}} NotReady */
/** R1: a preparation that could not be made or found, or an id that could not be minted.
 *  @typedef {{ok: false, reason: "PREPARATION_UNDETERMINED", detail?: string} | {ok: false, reason: "MINT_EXHAUSTED", prefix: string}} CheckFault */
/** R1: the check made, or the held check a repeat answers.
 *  @typedef {(CheckShown & {ok: true, held: true, caseDocument: unknown, existed?: undefined})
 *    | (CheckShown & {ok: true, held: true, existed: true, caseDocument?: undefined})} CheckMade */
/** R1: `checkAndHold`'s answer: a check made or answered again, the pre-flight not ready, or case-authoring's own
 *  refusal passed unchanged. @typedef {CheckMade | NotReady | PublishRefusal | CheckFault} CheckAndHoldAnswer */
/** R2: a member whose current version is not the one pinned. @typedef {{bundle_id: string, pinned: string | null, current: SqlValue | null}} Moved */
/** R2: `caseCheckOf`'s arguments. @typedef {{case?: unknown, edition?: unknown, check?: unknown, viewer?: unknown}} CaseCheckArgs */
/** R2: a void check, with every cause that holds. @typedef {CheckBase & {state: "void", why: VoidCause[], moved?: Moved[], key: string | null, keys: (string | null)[]}} VoidAnswer */
/** R2: what every state but `none` answers of the check. @typedef {{ok: true, check: string, case: string, edition: number, checked_at: string, by: string}} CheckBase */
/**
 * R2: one check's state, each with its UX key (R5).
 * @typedef {{ok: true, state: "none", case: string | null, edition: number | null, check: null, key: null}
 *   | VoidAnswer
 *   | (CheckBase & {state: "published", published_edition: number, key: null})
 *   | (CheckBase & {state: "undetermined", detail: string, key: string | null})
 *   | (CheckBase & {state: "held", key: string | null})
 *   | {ok: true, state: "undetermined", case: string | null, check: null, detail: string, key: string | null}} CheckStateAnswer
 */
/** R2: `caseCheckOf`'s answer: a state, or the absent case's answer behind the fence. @typedef {CheckStateAnswer | CaseCheckRefusal} CaseCheckAnswer */
/** R3: `heldFindingVersions`' arguments; it is viewer-free, so a `viewer` given is not read. @typedef {{finding?: unknown, version?: unknown, project?: unknown, viewer?: unknown}} HeldArgs */
/** R3: one held check naming the finding, in publication R37's shape.
 *  @typedef {{case: string, edition: number, project: string | null, version_sha: string | null, role: string | null, check: string, checked_at: string}} HeldItem */
/** R3's answer. @typedef {{ok: true, items: HeldItem[]} | CaseCheckRefusal} HeldAnswer */
/** The module's ops (K3). @typedef {{publishcheck: () => Promise<CheckAndHoldAnswer>, casecheck: () => CaseCheckAnswer}} CaseCheckOps */
/** An op's body, the module's own door, read member by member.
 *  @typedef {{readonly [field: string]: unknown, readonly viewer?: unknown, readonly author?: unknown, readonly target?: unknown, readonly targets?: unknown, readonly caseId?: unknown,
 *    readonly newCase?: unknown, readonly project?: unknown, readonly draft?: unknown, readonly case?: unknown,
 *    readonly edition?: unknown, readonly check?: unknown}} OpBody */

/** A row of this module's own table, as stored (R1, R4).
 *  @typedef {{seq: number, check_id: string, case_id: string, edition: number, project_id: string | null, doc_sha: string,
 *    members: string, member_rows: string, checked_at: string, by: string, inputs_sha: string}} CheckRow */
/** R2's state, computed over one check row.
 *  @typedef {{state: "published", published_edition: number} | {state: "void", why: VoidCause[], moved?: Moved[]}
 *    | {state: "held"} | {state: "undetermined", detail: string}} StateRead */

/** R1: the check's id prefix, minted opaque. */
export const CHECK_PREFIX = "CHK";
/** R2: the states, and the causes of `void` in the order they are answered. @type {readonly CheckState[]} */
export const CHECK_STATES = Object.freeze(["held", "void", "published", "none", "undetermined"]);
/** @type {readonly VoidCause[]} */
export const VOID_CAUSES = Object.freeze(["document_replaced", "member_moved", "source_lapsed", "accepted_work_lapsed",
                                          "marks_lapsed"]);
/** R5: the key each shown state carries; its words are the UX design stream's.
 *  @param {string} state @param {string | null} [why] the cause, for `void` @returns {string | null} */
export const stateKey = (state, why = null) => (state === "void" ? `case.check.void.${why}`
  : state === "held" || state === "undetermined" ? `case.check.${state}` : null);

/** @param {unknown} v @returns {string} */
const str = (v) => (typeof v === "string" ? v.trim() : "");
/** A list whose items are read one by one, each unknown until checked: this module's own kind. @typedef {unknown[]} Items */
/** @param {unknown} v @returns {v is Items} */
const isList = (v) => Array.isArray(v);
/** A value read member by member: an object as it is, anything else as having no members. @param {unknown} v @returns {PreflightRead} */
const preflightOf = (v) => (v !== null && typeof v === "object" ? v : {});
/** What a caught failure says: its message, else itself, as text. @param {unknown} e @returns {string} */
const said = (e) => String(e && (typeof e === "object" || typeof e === "function") && "message" in e && e.message || e);
const ROLLBACK = Symbol("case-check dry run");

/** @param {CaseCheckCode} code @param {string} detail @returns {CaseCheckRefusal} */
function refusal(code, detail) {
  const row = CASE_CHECK_CHECKS[code];
  return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail };
}

/** R2: NOT PERMITTED, AND NOT THERE, ARE ONE ANSWER, built from no argument so its bytes vary with nothing.
 *  @returns {CaseCheckRefusal} */
export function noSuchCase() {
  /* DEC-49 REGION is-case-check-case */
  return refusal("NO_SUCH_CASE", localize("case-check.index.no_case_by_that_name", "no case by that name answers this read: a case being prepared in a project the viewer has no standing in is answered exactly as one that does not exist."));
  /* END DEC-49 REGION is-case-check-case */
}

/* R1: what makes an act a repeat. Two acts are one when their own inputs are: every argument but the viewer stamp
   (the author stays, so another owner's act is a check of their own), as canonical JSON (keys sorted), digested. A
   held check answers only the act that made it: an edited statement over the same members is a new preparation. */
/** @param {unknown} v @returns {unknown} */
const sorted = (v) => {
  if (isList(v)) return v.map(sorted);
  if (!v || typeof v !== "object") return v;
  const o = /** @type {{readonly [k: string]: unknown}} the act's own inputs, handed in through R1 */ (v);
  return Object.fromEntries(Object.keys(o).sort().filter((k) => o[k] !== undefined)
    .map(/** @param {string} k @returns {[string, unknown]} */ (k) => [k, sorted(o[k])]));
};
/** @param {CheckArgs} act @returns {string} */
function inputsSha(act) {
  const { viewer: _viewer, ...own } = act;
  return createSha256().update(new TextEncoder().encode(JSON.stringify(sorted(own)))).hex();
}

/** The members a check pins, as stored: canonical JSON, in the order the case lists them.
 *  @param {{bundle_id: unknown, version_sha: unknown, role: unknown}[]} members @returns {string} */
const canonical = (members) => JSON.stringify(members.map((m) => ({ bundle_id: m.bundle_id, version_sha: m.version_sha,
                                                                    role: m.role })));
/** A row of this module's own table, decoded as stored. @param {Row | null} r @returns {CheckRow | null} */
const asCheck = (r) => /** @type {CheckRow | null} this module's own table (R2) */ (r);
/** The pins a check stored, decoded. @param {CheckRow} row @returns {CheckMember[]} */
const membersOf = (row) => /** @type {CheckMember[]} this module's own column (R2) */ (JSON.parse(row.members));

export class CaseCheck {
  /** @type {{host: CheckHost | null, caseAuthoring: CheckAuthoring | null, publication: CheckPublication | null, caseCarriage: CheckCarriage | null}} */
  #deps;
  #seeded = false;

  /** @param {CaseCheckParts} parts */
  constructor({ storage, record, host = null, caseAuthoring = null, publication = null, caseCarriage = null,
                now = null }) {
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    this.#deps = { host, caseAuthoring, publication, caseCarriage };
    /** @type {() => unknown} the clock for `checked_at` */
    this.now = typeof now === "function" ? now : () => stampInstant("second");
  }

  /* The modules reached lazily: each is created on the same host on first use, unless a test passed its own. */
  /** @returns {CheckAuthoring} */
  get caseAuthoring() { return this.#deps.caseAuthoring ||= caseAuthoringOf(this.#onHost()); }
  /** @returns {CheckPublication} */
  get publication() { return this.#deps.publication ||= publicationOf(this.#onHost()); }
  /** @returns {CheckCarriage} */
  get caseCarriage() { return this.#deps.caseCarriage ||= caseCarriageOf(this.#onHost()); }
  /** @returns {CheckHost} */
  #onHost() { return /** @type {CheckHost} its null left unstated: reached only when no module was given, and caseCheckOf always gives the host */ (this.#deps.host); }

  /** @returns {void} */
  migrate() { migrateCaseCheck(this.sql); }

  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  #one(q, ...a) { for (const r of this.sql.exec(q, ...a)) return r; return null; }
  /** @returns {string} */
  #when() { const w = this.now(); return typeof w === "string" && w ? w : stampInstant("second"); }

  /* ==========================================================================================================
   * R1: checkAndHold. The pre-flight (case-authoring R34) decides; a ready case is prepared (its R14) and its check
   * recorded, all inside one transaction, so a refusal anywhere writes nothing. `calculationFacts` is what the op arm
   * gathered (case-authoring R56), handed to both runs as `op=publish` hands it to its act.
   * ========================================================================================================== */
  /** @param {CheckArgs} [args] @param {CalcFacts | null} [calculationFacts] @returns {CheckAndHoldAnswer} */
  checkAndHold(args = {}, calculationFacts = null) {
    /** @type {CheckArgs} */
    const given = args && typeof args === "object" ? args : {};
    /* case-authoring R34 reads a carried agent credential beside the stamp; R14's act takes the stamp itself. */
    const gv = given.viewer;
    /** @type {PublishArgs} */
    const act = gv && typeof gv === "object" ? { ...given, viewer: "stamp" in gv ? gv.stamp ?? null : null }
      : { ...given, viewer: gv };
    return this.record.transact(/** @returns {CheckAndHoldAnswer} */ () => {
      const pre = preflightOf(this.caseAuthoring.publishPreflight(given, calculationFacts));
      if (pre.ready !== true) {
        const first = pre.first ?? null, blockers = isList(pre.blockers) ? pre.blockers : [];
        const lead = /** @type {Blocker} R34's blocker: case-authoring's kind */ (first || blockers[0] || { reason: "PREFLIGHT_UNDETERMINED",
                                               detail: localize("case-check.index.the_pre_flight_gave_no_answer", "the pre-flight gave no answer") });
        const { ok: _ok, ...shown } = lead;
        return { ...shown, ok: false, ready: false, held: false, first, blockers };
      }
      /* R1's repeat: the edition this act would prepare, learnt from a run rolled back (case-authoring R18), so a check
         still held, made by this same act (its inputs), is answered without a second preparation replacing the first. */
      /** @type {unknown} */
      let ran = null;
      try {
        this.record.transact(() => { ran = this.caseAuthoring.publishCase(act, calculationFacts); throw ROLLBACK; });
      } catch (e) { if (e !== ROLLBACK) throw e; }
      const dry = /** @type {PublishRead | null | undefined} R14's answer: case-authoring's kind */ (ran);
      if (!dry || dry.ok !== true)
        return dry && dry.ok === false ? /** @type {PublishRefusal} R14's refusal: case-authoring's kind */ (dry)
          : { ok: false, reason: "PREPARATION_UNDETERMINED" };
      const digest = inputsSha(act);
      const latest = this.#latest(dry.caseId, Number(dry.edition));
      if (latest && latest.inputs_sha === digest) {
        const st = this.#state(latest);
        if (st.state === "held") return { ok: true, held: true, existed: true, ...this.#shown(latest) };
      }
      const prepared = /** @type {PublishRead | null | undefined} R14's answer: case-authoring's kind */ (
        this.caseAuthoring.publishCase(act, calculationFacts));
      if (!prepared || prepared.ok !== true) return /** @type {PublishRefusal} R14's refusal: case-authoring's kind */ (prepared);
      const edition = Number(prepared.edition);
      const stored = this.#one(`SELECT doc_sha FROM case_documents WHERE case_id=? AND edition=?`, prepared.caseId, edition);
      if (!stored || !stored.doc_sha)
        return { ok: false, reason: "PREPARATION_UNDETERMINED",
                 detail: localize("case-check.index.the_preparation_was_not_found_where_publication_stores_it", "the preparation was not found where publication stores it, so no check was recorded") };
      const roles = /** @type {{readonly [target: string]: unknown}} R14's roles: case-authoring's kind */ (
        prepared.roles && typeof prepared.roles === "object" ? prepared.roles : {});
      const members = (isList(prepared.findings) ? prepared.findings : [])
        .map((x) => {
          const f = /** @type {FindingRead} R14's finding: case-authoring's kind */ (x);
          return { bundle_id: f.target, version_sha: f.bundleSha ?? null, role: f.role ?? roles[String(f.target)] ?? null };
        });
      /* R2's latch: each member's commit count at the check (record-core R37's `bundles.row_version`, one per commit,
         its R41). A finding's sha is the digest of its bundle.md, so a version reverted returns to the pinned sha; the
         count never does. */
      /** @type {{[bundle: string]: SqlValue | null}} */
      const rows = {};
      for (const m of members)
        rows[String(m.bundle_id)] = this.#one(`SELECT row_version FROM bundles WHERE bundle_id=?`, m.bundle_id)?.row_version ?? null;
      const when = this.#when();
      /** @param {string} id */
      const taken = (id) => !!this.#one(`SELECT 1 AS x FROM case_checks WHERE check_id=?`, id);
      const check = this.record.mintOpaqueId(CHECK_PREFIX, when.slice(0, 4), "", taken);
      if (!check) return { ok: false, reason: "MINT_EXHAUSTED", prefix: CHECK_PREFIX };
      const by = str(given.author);
      this.sql.exec(`INSERT INTO case_checks (check_id, case_id, edition, project_id, doc_sha, members, member_rows,
                     checked_at, by, inputs_sha) VALUES (?,?,?,?,?,?,?,?,?,?)`, check, prepared.caseId, edition,
                    prepared.project ?? null, stored.doc_sha, canonical(members), JSON.stringify(rows), when, by, digest);
      const row = asCheck(this.#one(`SELECT * FROM case_checks WHERE check_id=?`, check));
      if (!row) throw new TypeError(`Cannot read properties of null (reading 'check_id')`);
      return { ok: true, held: true, ...this.#shown(row), caseDocument: prepared.caseDocument ?? null };
    });
  }

  /** A check as answered: its identity, what it pins, when and by whom. @param {CheckRow} row @returns {CheckShown} */
  #shown(row) {
    return { check: row.check_id, case: row.case_id, edition: Number(row.edition), project: row.project_id ?? null,
             doc_sha: row.doc_sha, members: membersOf(row), checked_at: row.checked_at, by: row.by };
  }

  /** @param {unknown} caseId @param {number} edition @returns {CheckRow | null} */
  #latest(caseId, edition) {
    return asCheck(this.#one(`SELECT * FROM case_checks WHERE case_id=? AND edition=? ORDER BY seq DESC LIMIT 1`, caseId, edition));
  }

  /* ==========================================================================================================
   * R2's computation over one check row: `published`, else `void` with every cause that holds, else `held`. Any read
   * that throws or answers outside its shape is `undetermined`: a failed read never answers `held`.
   * ========================================================================================================== */
  /** @param {CheckRow} row @returns {StateRead} */
  #state(row) {
    try {
      const ed = Number(row.edition);
      if (this.#one(`SELECT 1 AS x FROM published_cases WHERE case_id=? AND edition=?`, row.case_id, ed))
        return { state: "published", published_edition: ed };
      /** @type {VoidCause[]} */
      const why = [];
      /** @type {{moved?: Moved[]}} */
      const extra = {};
      const doc = this.#one(`SELECT doc_sha, text FROM case_documents WHERE case_id=? AND edition=?`, row.case_id, ed);
      const replaced = !doc || doc.doc_sha !== row.doc_sha;
      if (replaced) why.push("document_replaced");
      /* A member moved at any moment since the check: its current sha is not the pinned one, or a commit has been made
         to it since (its commit count moved), or it is gone. */
      /** @type {Moved[]} */
      const moved = [];
      const counts = /** @type {{readonly [bundle: string]: SqlValue | null}} this module's own column (R2) */ (JSON.parse(row.member_rows));
      for (const m of membersOf(row)) {
        const b = this.#one(`SELECT bundle_sha, row_version FROM bundles WHERE bundle_id=?`, m.bundle_id);
        const current = b ? b.bundle_sha ?? null : null;
        if (!b || current !== m.version_sha || b.row_version !== counts[m.bundle_id])
          moved.push({ bundle_id: m.bundle_id, pinned: m.version_sha, current });
      }
      if (moved.length) { why.push("member_moved"); extra.moved = moved; }
      if (!replaced && doc) {
        /* The commit's three lapse reads, over the checked text itself, as publication R51, R57, R59 ask them, each
           over the interval since the check (case-carriage R19–R21), so a lapse undone before this read still voids. A
           provider without them is a failed read: undetermined, never held. */
        const C = this.caseCarriage, since = row.checked_at;
        const fm = parseFrontmatter(String(doc.text ?? "")).data;
        if (!fm || typeof fm !== "object") throw new Error("the checked preparation's front matter could not be read");
        const sources = C.sourcesLapsedSince(doc.text, since);
        if (!isList(sources)) throw new Error("case-carriage's sources read gave no list");
        if (sources.length) why.push("source_lapsed");
        const accepted = C.acceptedWorkLapsedSince(fm, row.by, since);
        if (accepted !== null && accepted !== undefined) {
          if (typeof accepted !== "object") throw new Error("case-carriage's accepted-work read gave no answer");
          why.push("accepted_work_lapsed");
        }
        const marks = C.marksLapsedSince(fm, since);
        if (!isList(marks)) throw new Error("case-carriage's marks read gave no list");
        if (marks.length) why.push("marks_lapsed");
      }
      return why.length ? { state: "void", why, ...extra } : { state: "held" };
    } catch (e) {
      return { state: "undetermined", detail: said(e).slice(0, 200) };
    }
  }

  /* R2's fence (publication R1's `hasCaseStanding`), over the stored document of the case edition, else over a
     stand-in naming the project a check recorded, else nothing: no standing is the absent case's answer. */
  /** @param {string} caseId @param {number | null} edition @param {CheckRow | null} row @param {unknown} viewer @returns {boolean} */
  #stands(caseId, edition, row, viewer) {
    const doc = edition != null
      ? this.#one(`SELECT case_id, edition, text FROM case_documents WHERE case_id=? AND edition=?`, caseId, edition)
      : null;
    const project = row ? row.project_id : null;
    const known = doc || row || this.#one(`SELECT 1 AS x FROM cases WHERE case_id=?`, caseId);
    if (!known) return false;
    /** @type {StandingSubject} */
    const subject = doc ? { case_id: String(doc.case_id), text: String(doc.text) }
      : { case_id: caseId, text: project ? `---\ncase_project: ${project}\n---\n` : "" };
    return this.publication.hasCaseStanding(subject, viewer) === true;
  }

  /** R2: one check's state, computed at the read. Writes nothing; never throws.
   *  @param {CaseCheckArgs} [args] @returns {CaseCheckAnswer} */
  caseCheckOf({ case: caseIn = null, edition = null, check = null, viewer = undefined } = {}) {
    const fenced = viewer !== undefined && viewer !== null;
    try {
      const caseId = str(caseIn);
      const named = str(check);
      /** @type {CheckRow | null} */
      let row = null;
      /** @type {number | null} */
      let ed = null;
      if (named) {
        row = asCheck(this.#one(`SELECT * FROM case_checks WHERE check_id=?`, named));
        if (row && caseId && row.case_id !== caseId) row = null;
        ed = row ? Number(row.edition) : edition != null && edition !== "" ? Number(edition) : null;
      } else if (edition !== null && edition !== undefined && edition !== "") {
        ed = Number(edition);
        row = Number.isInteger(ed) ? this.#latest(caseId, ed) : null;
      } else {
        const latest = this.#one(`SELECT MAX(edition) AS m FROM case_documents WHERE case_id=?`, caseId);
        ed = latest && latest.m != null ? Number(latest.m) : null;
        row = ed != null ? this.#latest(caseId, ed) : null;
      }
      const theCase = row ? row.case_id : caseId;
      if (fenced) {
        if (!theCase || !this.#stands(theCase, ed, row, viewer)) return noSuchCase();
      }
      if (!row) return { ok: true, state: "none", case: theCase || null, edition: ed, check: null, key: null };
      const st = this.#state(row);
      /** @type {CheckBase} */
      const base = { ok: true, check: row.check_id, case: row.case_id, edition: Number(row.edition),
                     checked_at: row.checked_at, by: row.by };
      if (st.state === "void")
        return { ...base, state: "void", why: st.why, ...(st.moved ? { moved: st.moved } : {}),
                 key: stateKey("void", st.why[0]), keys: st.why.map((w) => stateKey("void", w)) };
      if (st.state === "published") return { ...base, state: "published", published_edition: st.published_edition, key: null };
      if (st.state === "undetermined") return { ...base, state: "undetermined", detail: st.detail, key: stateKey("undetermined") };
      return { ...base, state: "held", key: stateKey("held") };
    } catch (e) {
      /* A read that fails before a check is found: undetermined, behind the fence like every answer. */
      if (fenced) return noSuchCase();
      return { ok: true, state: "undetermined", case: str(caseIn) || null, check: null,
               detail: said(e).slice(0, 200), key: stateKey("undetermined") };
    }
  }

  /** R3: every check reading `held` whose members include `finding`, in publication R37's shape with `check` and
   *  `checked_at` in place of the frozen pair. Viewer-free; writes nothing.
   *  @param {HeldArgs} [args] @returns {HeldAnswer} */
  heldFindingVersions({ finding = null, version = null, project = null } = {}) {
    const id = str(finding);
    if (!id) {
      /* DEC-49 REGION is-case-check-finding */
      return refusal("NO_ID", localize("case-check.index.a_findings_id_is_required", "a finding's id is required; nothing was read."));
      /* END DEC-49 REGION is-case-check-finding */
    }
    const v = str(version), p = str(project);
    /** @type {HeldItem[]} */
    const items = [];
    /* A narrowing by the id as the stored JSON spells it, LIKE's own characters escaped; the exact match follows. */
    for (const r of this.#rows(`SELECT * FROM case_checks WHERE members LIKE ? ESCAPE '!' ORDER BY seq`,
                               `%${JSON.stringify(id).slice(1, -1).replace(/[!%_]/g, "!$&")}%`)) {
      const row = asCheck(r);
      if (!row) continue;
      if (p && row.project_id !== p) continue;
      const member = membersOf(row).find((m) => m.bundle_id === id);
      if (!member || (v && member.version_sha !== v)) continue;
      const latest = this.#latest(row.case_id, Number(row.edition));
      if (!latest || latest.check_id !== row.check_id) continue;
      if (this.#state(row).state !== "held") continue;
      items.push({ case: row.case_id, edition: Number(row.edition), project: row.project_id ?? null,
                   version_sha: member.version_sha, role: member.role, check: row.check_id, checked_at: row.checked_at });
    }
    return { ok: true, items };
  }
}

/** @type {WeakMap<CheckHost, CaseCheck>} */
const instances = new WeakMap();

/** K61: the one instance per host, created on the first call with `deps`. It creates its table and declares it (R4).
 *  @param {CheckHost} host the Durable Object's state @param {CaseCheckDeps} [deps] read on the first call only
 *  @returns {CaseCheck} the same instance for every caller over one host
 *  @throws {Error} when record-core refuses the table's declaration */
export function caseCheckOf(host, deps) {
  let c = instances.get(host);
  if (!c) {
    /** @type {CaseCheckDeps} */
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    c = new CaseCheck({ storage, record, host, caseAuthoring: d.caseAuthoring ?? null, publication: d.publication ?? null,
                        caseCarriage: d.caseCarriage ?? null, now: d.now ?? null });
    c.migrate();
    const declared = record.declarePurge("case-check", [...CASE_CHECK_TABLES]);
    if (declared && declared.ok === false)
      throw new Error(`case-check: record-core refused its table declaration: ${declared.reason} (${declared.table})`);
    instances.set(host, c);
  }
  return c;
}

/** Which purge declaration names this module's table (record-core R21: each owner declares its own).
 *  @param {unknown} t a table's name, or an entry naming one @returns {boolean} */
export function caseCheckOwns(t) {
  const name = typeof t === "string" ? t
    : t && (typeof t === "object" || typeof t === "function") && "name" in t ? t.name : t && undefined;
  return CASE_CHECK_TABLES.some((x) => x.name === name);
}

/** The module's ops (K3), as entries of the plane's op map. `viewer` and `author` are the control plane's stamps, read
 *  from the query and spread after the body, so a caller's own copy is overwritten, never honoured.
 *  @param {CaseCheck} c @param {URL} url the request's address @param {unknown} body the request's body
 *  @returns {CaseCheckOps} */
export function caseCheckOps(c, url, body) {
  /** @param {string} k */
  const q = (k) => url.searchParams.get(k);
  const b = /** @type {OpBody} the op's own request (R2) */ (body && typeof body === "object" ? body : {});
  return {
    /* R1: op=publish's arguments and stamps, as case-authoring's `publishpreflight` arm reads them; the calculations a
       member's chain reaches gathered first (case-authoring R56). */
    publishcheck: async () => {
      const aiCred = q("aiCred");
      /** @type {CheckArgs} */
      const args = { ...b,
        target: q("target") || b.target,
        targets: b.targets || q("targets") || null,
        caseId: q("caseId") || b.caseId || null,
        newCase: (() => {
          const v = q("newCase") != null ? q("newCase") : b.newCase;
          return v === true || v === "true" || v === "1" || v === "yes";
        })(),
        project: q("project") || b.project || null,
        draft: q("draft") || b.draft || null,
        viewer: aiCred ? { stamp: q("viewer"), aiCred: (() => {
          try { const v = JSON.parse(aiCred); return v && typeof v === "object" ? v : {}; } catch { return {}; }
        })() } : q("viewer"),
        author: q("author") };
      return c.checkAndHold(args, await c.caseAuthoring.calculationsAtPublication(args));
    },
    /* R2: a read, fenced by the viewer stamp; a call with no stamp is fenced as no one (fail closed), never read as
       the plane. */
    casecheck: () => c.caseCheckOf({ case: q("case") || b.case || null, edition: q("edition") ?? b.edition ?? null,
                                     check: q("check") || b.check || null, viewer: q("viewer") ?? "" }),
  };
}
