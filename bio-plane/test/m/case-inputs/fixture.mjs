/* case-inputs over the modules it uses, each the real one (record-core, membership, publication publish-schedule, case-account), on a real SQLite database (node:sqlite) standing in for a Durable Object's
   storage. It builds `case-inputs` alone: `case-authoring` is later in the order and is never built here (the split
   map's §3, §7 risk 1). So the case documents a test needs are written as `case-authoring`'s `op=publish` and
   ratification's commit would leave them: an unsigned one stored through `publication.storeCaseDocument` (its R21),
   with the acknowledgement list and the statement's writer this module answers, and a signed one by writing
   `case_documents`, `cases` and `published_cases` directly (publication R40's tables). What a later module fills is a
   stand-in the test controls: the review provider (publication R23, which `review` registers) over its `case_drafts`
   table (review R26's read contract). Every test drives `case-inputs` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { publicationOf } from "../../../src/publication/index.mjs";
import { publishScheduleOf } from "../../../src/publish-schedule/index.mjs";
import { caseAccountOf } from "../../../src/case-account/index.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { publicReadOf } from "../../../src/public-read/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { fmSafe, outcomesLines, CASE_DOCUMENT_FORMAT } from "../../../src/case-grammar/index.mjs";
import { caseInputsOf, registerCaseInputsPublicReads, ackFrontmatterLines, ackBodyLines } from "../../../src/case-inputs/index.mjs";
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Publication } from "../../../src/publication/index.mjs" */
/** @import { PublishSchedule } from "../../../src/publish-schedule/index.mjs" */
/** @import { CaseAccount } from "../../../src/case-account/index.mjs" */
/** @import { Entities } from "../../../src/entities/index.mjs" */
/** @import { PublicRead } from "../../../src/public-read/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { CaseInputs, CaseInputsClock, CaseInputsFacts, CarriedOutcome, StatementWriter, StatementAcknowledgements, NamedDraft } from "../../../src/case-inputs/index.mjs" */

/** A value node:sqlite binds. @typedef {null | number | bigint | string | Uint8Array} Binding */
/** A row node:sqlite answers, column by column, copied: no table of this world has a BLOB column, so none holds bytes.
 *  @typedef {{[column: string]: null | number | bigint | string}} StoredRow */
/**
 * The test's SQL: `exec` runs one statement and answers every row it read (none for a statement that reads none).
 * @typedef {{readonly exec: (q: string, ...args: unknown[]) => StoredRow[]}} FixtureSql
 */
/**
 * The storage stand-in: the node:sqlite database (`db`), its SQL, and its transactions (savepoints, rolled back when
 * `fn` throws).
 * @typedef {{readonly db: DatabaseSync, readonly sql: FixtureSql, readonly transactionSync: <T>(fn: () => T) => T}} FixtureStorage
 */
/** The host every module of the world is built on (a Durable Object's `ctx`). @typedef {{readonly storage: FixtureStorage}} FixtureHost */
/** The world's clock: the instant to the second (`now`) and to the millisecond (`ms`). @typedef {{now: string, ms: string}} FixtureClock */
/** A review grant the stand-in review provider holds, by its secret's fingerprint.
 *  @typedef {{grant_id: string, draft_id: string, case_id: string | null, edition: number, recipient: string, revoked: boolean}} FixtureGrant */
/** A grant as a test hands it; absent `revoked` is false.
 *  @typedef {{grant_id: string, draft_id: string, case_id: string | null, edition: number, recipient: string, revoked?: boolean}} FixtureGrantArgs */
/** The stand-in review provider's identity of a draft: the case it names (null: a new case) and its next edition.
 *  @typedef {{caseId: string | null, edition: number}} DraftIdentity */
/** The dead answer of the stand-in review provider, in the shape `review` builds it.
 *  @typedef {Readonly<{ok: false, reason: "NO_REVIEW_COPY", code: "NO_REVIEW_COPY", check: string, translation: string, detail: string}>} DeadAnswer */
/** The link a preparation names to its draft. @typedef {{draft: string, by: string, at: string}} DraftLink */
/**
 * What `caseDocText` writes from: the case edition, its project, the statement, its author, the statement's writer, the
 * acknowledgement list, the draft link, case-grammar R29's `outcomes`, and whether the list's prose run is written.
 * @typedef {Object} CaseDocArgs
 * @property {string} caseId
 * @property {number} edition
 * @property {string} project
 * @property {string} statement
 * @property {string} author
 * @property {StatementWriter | null} [writer] absent: none
 * @property {StatementAcknowledgements} acks
 * @property {DraftLink | null} [link] absent: none
 * @property {CarriedOutcome[]} [outcomes] absent: none
 * @property {boolean} [withAckRuns] absent: true
 */
/** What `world` is given: whether the stand-in review provider is registered, the clock `case-inputs` is handed, and
 *  whether its public reads are registered. @typedef {{provider?: boolean, now?: CaseInputsClock | null, publicReads?: boolean}} WorldOptions */
/** A preparation's choices: the case (absent: the next fixture id), the edition, the statement, the draft named, the
 *  outcomes carried and whether the list's prose run is written.
 *  @typedef {{caseId?: string | null, edition?: number, statement?: string, draft?: string | null, outcomes?: CarriedOutcome[], withAckRuns?: boolean}} PrepareOptions */
/** A case edition prepared and stored unsigned.
 *  @typedef {{caseId: string, edition: number, writer: StatementWriter, acks: StatementAcknowledgements, doc_sha: string | null}} Prepared */
/** A draft's choices: the case it names, who made it and who wrote its statement (null: undetermined).
 *  @typedef {{caseId?: string | null, by?: string, statementBy?: string | null}} DraftOptions */
/**
 * The test world: the storage and host, each module built on it, the clock, the stand-in review provider's grants,
 * readers of the database, `case-inputs` itself (`ci`), the answer of its public reads' registration, and the acts that
 * set a test's scene.
 * @typedef {Object} World
 * @property {FixtureStorage} st
 * @property {FixtureHost} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {Publication} publication
 * @property {PublishSchedule} publishSchedule
 * @property {CaseAccount} account
 * @property {Entities} entities
 * @property {CaseInputsFacts} promotion what `case-inputs` asks of promotion (its R40 facts)
 * @property {PublicRead} publicRead
 * @property {FixtureClock} clock
 * @property {Map<string, FixtureGrant>} grants
 * @property {(q: string, ...a: unknown[]) => StoredRow | null} row the first row a statement reads, or null
 * @property {(q: string, ...a: unknown[]) => StoredRow[]} rows
 * @property {(t: string) => number} count a table's rows
 * @property {(text: unknown) => FrontMap} fm a document's front matter, `{}` where it has none
 * @property {() => {[table: string]: string}} snapshot every table's rows, as JSON text, by table
 * @property {CaseInputs} ci
 * @property {unknown} [publicReadsRegistration] absent: `publicReads` false
 * @property {(id: string, opts?: {role?: string}) => void} member
 * @property {(title: string, owner: string) => string} project answers the project's id
 * @property {(project: string, member: string, state?: string, owner?: number) => void} join
 * @property {(id: string, project: string, params: {readonly [arg: string]: unknown}, opts?: DraftOptions) => void} draft
 * @property {(secretSha: string, g: FixtureGrantArgs) => void} grant
 * @property {(project: string, author: string, opts?: PrepareOptions) => Prepared} prepare
 * @property {(c: {readonly caseId: string, readonly edition: number}, project: string, opts?: {at?: string}) => void} ratify
 * @property {(project: string, owner: string) => string} ratifiedCase answers the case's id
 * @property {(caseId: string, edition: number) => StoredRow | null} docOf the edition's `case_documents` row
 */

/** @param {unknown} v @returns {Binding} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Binding} */ (v));

/** @returns {FixtureStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {FixtureSql} */
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {StoredRow[]} */
    exec(q, ...args) {
      const st = db.prepare(q);
      return st.columns().length ? st.all(...args.map(bind)).map((r) => /** @type {StoredRow} */ ({ ...r })) : (st.run(...args.map(bind)), []);
    },
  };
  return {
    db, sql,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** A member's viewer stamp. @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
/** @type {string} */
export const MACHINE = "class:daemon";
/* R24: the team's slug, the fact `producingGroup` (promotion R40) as instance-setup registers it. */
/** @type {string} */
export const SLUG = "test-group";
/** @type {string} */
export const NOW = "2026-09-28T01:00:00Z";
/** @type {string} */
export const T0 = "2026-09-27T00:00:00Z";
/* The statement a well-formed preparation prints. */
/** @type {string} */
export const STATEMENT = "It does not cover the award's later amendments.";
/* R1 (DEC-88): every acknowledgement carries the acknowledger's words; a test proving the refusal passes its own. */
/** @type {string} */
export const WORDS = "I read what this case leaves out and agree it is stated.";

/* review's table (its R26 read contract) and the columns its draft act writes. */
const CASE_DRAFTS = `CREATE TABLE IF NOT EXISTS case_drafts (draft_id TEXT PRIMARY KEY, project_id TEXT NOT NULL,
  case_id TEXT, params TEXT NOT NULL, created_by TEXT NOT NULL, created_at TEXT NOT NULL, updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL, statement_by TEXT)`;

/** The dead answer of the stand-in review provider, C-87.1's code, in the shape `review` builds it (its `refusal`): the
 *  canned `translation` and the `detail` sentence, both strings. The stand-in holds placeholders for the two sentences
 *  and never copies them (K3810); fixtures.test.mjs checks their presence and type against the real answer's shape. */
/** @type {DeadAnswer} */
export const DEAD = Object.freeze({ ok: false, reason: "NO_REVIEW_COPY", code: "NO_REVIEW_COPY", check: "C-87.1",
  translation: "(the review copy's dead answer)", detail: "(the review copy's dead detail)" });

/* The review provider `review` fills (publication R23), over its own tables as the test holds them. `grants` maps a
   secret fingerprint to `{grant_id, draft_id, case_id, edition, recipient, revoked}`. */
/** @param {World} w */
function reviewProvider(w) {
  /** @param {StoredRow | null} d @returns {DraftIdentity} */
  const identity = (d) => {
    const named = d && d.case_id ? String(d.case_id) : null;
    if (!named) return { caseId: null, edition: 1 };
    const t = w.row(`SELECT MAX(edition) AS m FROM published_cases WHERE case_id=?`, named);
    return { caseId: named, edition: (t && t.m != null ? Number(t.m) : 0) + 1 };
  };
  /** @param {unknown} draftId @param {unknown} viewer @returns {StoredRow | null} */
  const draftForMember = (draftId, viewer) => {
    const d = w.row(`SELECT * FROM case_drafts WHERE draft_id=?`, String(draftId ?? "").trim());
    if (!d) return null;
    const who = String(viewer ?? "").startsWith("member:") ? String(viewer).slice(7) : null;
    return who && w.row(`SELECT 1 AS x FROM project_participants WHERE project_id=? AND member_id=?`, d.project_id, who)
      ? d : null;
  };
  /** @param {unknown} secretSha @returns {{grant: FixtureGrant, draft: StoredRow} | null} */
  const liveGrant = (secretSha) => {
    const g = w.grants.get(String(secretSha ?? ""));
    if (!g || g.revoked) return null;
    const d = w.row(`SELECT * FROM case_drafts WHERE draft_id=?`, g.draft_id);
    if (!d) return null;
    const now = identity(d);
    if ((now.caseId ?? null) !== (g.case_id ?? null) || now.edition !== Number(g.edition)) return null;
    return { grant: g, draft: d };
  };
  return {
    draftForMember, draftFor: draftForMember,
    draftIdentity: identity,
    caseIdentitySentence: (/** @type {string | null} */ caseId, /** @type {number} */ edition, /** @type {boolean} */ newCase) => (caseId ? `the next edition (${edition}) of ${caseId}`
      : newCase ? "NEWCASE-IDENTITY" : "DERIVEDCASE-IDENTITY"),
    statedEdition: (/** @type {DraftIdentity} */ ident, /** @type {boolean} */ newCase) => (ident.caseId || newCase ? ident.edition : null),
    liveGrant,
    grantAdmitsCaseEdition: (/** @type {unknown} */ s, /** @type {unknown} */ c, /** @type {unknown} */ e) => { const l = liveGrant(s); return !!(l && l.grant.case_id === c && Number(l.grant.edition) === Number(e)); },
    grantAdmits: (/** @type {unknown} */ s, /** @type {unknown} */ c, /** @type {unknown} */ e) => { const l = liveGrant(s); return !!(l && l.grant.case_id === c && Number(l.grant.edition) === Number(e)); },
    deadAnswer: () => ({ ...DEAD }),
  };
}

/** The case document's runs this module reads and re-authors, as `case-authoring`'s `caseDocumentText` writes them
 *  (`format`, `case_project`, the `completeness:` block with `author`, `statement_by` and the draft link above `statement_sha`,
 *  the list's two runs through this module's renderers, and `## What Was Searched` after the list's prose), the rest of
 *  a real document left out. `outcomes` is case-grammar R29's block;
 *  `withAckRuns` false leaves out the list's prose run, as a document authored before it was.
 *  @param {CaseDocArgs} args
 *  @returns {string} */
export function caseDocText({ caseId, edition, project, statement, author, writer = null, acks, link = null,
                              outcomes = [], withAckRuns = true }) {
  return ["---", `format: ${CASE_DOCUMENT_FORMAT}`, `case_id: ${caseId}`, `case_edition: ${edition}`, `case_project: ${project}`,
    ...outcomesLines(outcomes),
    "completeness:",
    `  statement: "${fmSafe(statement)}"`,
    `  author: ${author}`,
    ...(writer ? [`  statement_by: ${writer.by ?? "null"}`] : []),
    `  at: "${NOW}"`,
    ...(link ? [`  draft: ${link.draft}`, `  draft_named_by: ${link.by}`, `  draft_named_at: "${link.at}"`] : []),
    ...ackFrontmatterLines(acks),
    "completeness_excluded:",
    "---", "", "## What This Excludes", "", statement, "",
    ...(writer ? [`WRITER-LINE ${writer.stated}`, ""] : []),
    ...(withAckRuns ? ackBodyLines(acks, project) : []), "",
    "## What Was Searched", "", "Nothing was searched in this fixture.", ""].join("\n");
}

/** The test world, built afresh: every module `case-inputs` uses, the real one, on one new in-memory database.
 *  @param {WorldOptions} [opts] absent: the review provider and the public reads registered, the world's clock
 *  @returns {World} */
export function world({ provider = true, now = null, publicReads = true } = {}) {
  const st = storage();
  /** @type {FixtureHost} */
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now: NOW, ms: "2026-09-28T01:00:00.000Z" };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  /* publication (layer 8), the real one on this host: its tables (R40), its review provider (R23), its standing test (R1)
     and its splice (R21). */
  const publication = publicationOf(host, { record, membership, now: () => clock.now });
  /* publish-schedule (layer 8, after publication; N823): the waiting editions R4 reads (its R1, R7). */
  const publishSchedule = publishScheduleOf(host, { record, membership, publication, now: () => clock.now });
  /* case-account (layer 8, directly before this module): its R5's shape of an outcome's cites. */
  const account = caseAccountOf(host, { record, membership });
  st.db.exec(CASE_DRAFTS);
  /* R21, R24 (T51): the entities this team holds, the producing group's slug, and public-read, which the module registers
     `casedetailspublic` with. */
  const entities = entitiesOf(host, { record, membership });
  entities.migrate();
  const promotion = promotionOf(host, { record, membership });
  promotion.registerFact("producingGroup", "instance-setup", () => SLUG);
  const publicRead = publicReadOf(host);
  let n = 0, cases = 0;
  const w = /** @type {World} */ ({
    st, host, record, membership, publication, publishSchedule, account, entities, promotion: /** @type {CaseInputsFacts} */ (promotion), publicRead, clock, grants: new Map(),
    row: (/** @type {string} */ q, /** @type {unknown[]} */ ...a) => st.sql.exec(q, ...a)[0] ?? null,
    rows: (/** @type {string} */ q, /** @type {unknown[]} */ ...a) => st.sql.exec(q, ...a),
    count: (/** @type {string} */ t) => /** @type {{n: number}} */ (st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`)[0]).n,
    fm: (/** @type {unknown} */ text) => parseFrontmatter(String(text || "")).data || {},
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of /** @type {{name: string}[]} */ (st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`)))
        out[name] = JSON.stringify(st.sql.exec(`SELECT * FROM "${name}"`));
      return out;
    },
  });
  if (provider) publication.registerReviewProvider("review", reviewProvider(w));
  const clockOf = now || ((p) => (p === "millisecond" ? clock.ms : clock.now));
  w.ci = caseInputsOf(host, { record, membership, publication, publishSchedule, account, entities, promotion, now: clockOf });
  /* R24: registered where the plane registers the public reads (it is not a part of creating the instance) */
  if (publicReads) w.publicReadsRegistration = registerCaseInputsPublicReads(host, { publicRead });
  /* The tables record-core holds declared for modules this world does not build (provenance, content, inquiry and
     others), created empty with the key columns the purge reads (record-core R21), so a whole-store purge runs here as
     it runs over the whole plane. Nothing of this module's is among them. */
  const held = new Set(st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table'`).map((r) => r.name));
  for (const d of record.declaredTables())
    if (!held.has(d.name)) {
      const cols = [...new Set([...(d.keys || []), ...(d.clears || [])])];
      st.db.exec(`CREATE TABLE "${d.name}" (${["fixture_row INTEGER", ...cols.map((c) => `"${c}" TEXT`)].join(", ")})`);
      held.add(d.name);
    }
  Object.assign(w, {
    /** @param {string} id @param {{role?: string}} [opts] */
    member(id, { role = "member" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, 'active', '["contribute","publish"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role);
    },
    /** A project owned (and so joined) by `owner`: its row in record-core's `bundles` (its R37) and the owner's in
     *  membership's `project_participants`, as promotion's commit of a project leaves them, hidden (the default).
     *  @param {string} title @param {string} owner @returns {string} */
    project(title, owner) {
      const id = `PROJ-2026-${String(++n).padStart(4, "0")}-${title.toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
      st.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated,
                   bundle_sha) VALUES (?, 'project', 'test-group', ?, 'forming', ?, ?, ?)`, id, title, T0, T0, "0".repeat(64));
      w.join(id, owner, "joined", 1);
      return id;
    },
    /** @param {string} project @param {string} member @param {string} [state] @param {number} [owner] */
    join(project, member, state = "joined", owner = 0) {
      st.sql.exec(`INSERT OR REPLACE INTO project_participants (project_id, member_id, state, owner, invited_by, created, updated)
                   VALUES (?, ?, ?, ?, 'alice', 't', 't')`, project, member, state, owner);
    },
    /** A draft of `project` (review's table), its params the op=publish arguments.
     *  @param {string} id @param {string} project @param {{readonly [arg: string]: unknown}} params @param {DraftOptions} [opts] */
    draft(id, project, params, { caseId = null, by = "alice", statementBy = by } = {}) {
      st.sql.exec(`INSERT OR REPLACE INTO case_drafts (draft_id, project_id, case_id, params, created_by, created_at,
                   updated_by, updated_at, statement_by) VALUES (?,?,?,?,?,?,?,?,?)`,
                  id, project, caseId, JSON.stringify(params), by, T0, by, T0, statementBy);
    },
    /** @param {string} secretSha @param {FixtureGrantArgs} g */
    grant(secretSha, g) { w.grants.set(secretSha, { revoked: false, ...g }); },
    /** One case edition prepared and stored unsigned, as `case-authoring`'s op=publish leaves it: the statement's writer
     *  (R3) and the acknowledgement list (R2) read as it reads them, the named draft's link stated, and case-grammar
     *  R29's block of `outcomes` (each `{outcome, kind, text, cites, on, carried_by, carried_at}`). A new case takes the
     *  next fixture id. Answers `{caseId, edition, writer, acks, doc_sha}`.
     *  @param {string} project @param {string} author @param {PrepareOptions} [opts] @returns {Prepared} */
    prepare(project, author, { caseId = null, edition = 1, statement = STATEMENT, draft = null, outcomes = [],
                                withAckRuns = true } = {}) {
      const id = caseId || `CASE-2026-${String(++cases).padStart(4, "0")}`;
      const named = draft ? /** @type {NamedDraft | null} */ (w.row(`SELECT * FROM case_drafts WHERE draft_id=?`, draft)) : null;
      const writer = w.ci.statementWriter(project, id, edition, statement, author, named);
      const link = draft ? { draft, by: author, at: NOW } : null;
      const acks = w.ci.statementAcknowledgements(project, id, edition, statement, author, writer, null, link);
      const text = caseDocText({ caseId: id, edition, project, statement, author, writer, acks, link, outcomes, withAckRuns });
      const stored = publication.storeCaseDocument({ caseId: id, edition, text, author, at: NOW, draft });
      if (!stored.ok) throw new Error(`fixture prepare refused: ${JSON.stringify(stored).slice(0, 300)}`);
      return { caseId: id, edition, writer, acks, doc_sha: stored.doc_sha ?? null };
    },
    /** The edition signed, as ratification's commit leaves it (publication R40): the document's signature and instant,
     *  the case's `cases` row (written at its first ratification) and its `published_cases` row.
     *  @param {{readonly caseId: string, readonly edition: number}} c @param {string} project @param {{at?: string}} [opts] */
    ratify({ caseId, edition }, project, { at = "2026-09-28T02:00:00Z" } = {}) {
      st.sql.exec(`UPDATE case_documents SET sig_armored=?, attestor_key='key-1', attestor_member='alice', gate_version='1.37.0',
                   ratified_at=? WHERE case_id=? AND edition=?`, `sig-${caseId}-${edition}`, at, caseId, edition);
      st.sql.exec(`INSERT OR IGNORE INTO cases (case_id, project_id, opened) VALUES (?,?,?)`, caseId, project, at);
      st.sql.exec(`INSERT OR REPLACE INTO published_cases (case_id, edition, opened, ratified_at) VALUES (?,?,?,?)`,
                  caseId, edition, at, at);
    },
    /** A case of `project` with a ratified first edition, prepared by `owner`; answers its id.
     *  @param {string} project @param {string} owner @returns {string} */
    ratifiedCase(project, owner) {
      const c = w.prepare(project, owner);
      w.ratify(c, project);
      return c.caseId;
    },
    docOf: (/** @type {string} */ caseId, /** @type {number} */ edition) => w.row(`SELECT * FROM case_documents WHERE case_id=? AND edition=?`, caseId, edition),
  });
  return w;
}
