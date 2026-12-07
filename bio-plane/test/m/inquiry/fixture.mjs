/* inquiry over the modules it uses, each the real one (record-core, membership, promotion, provenance, content,
   extraction, entities, connections), on a real SQLite database (node:sqlite) standing in for a Durable
   Object's storage. What later modules register with it (publication's facts `caseMember` and `publishedRegistry`,
   reevaluation's `onRaised`, strength's `onGrounded`) are stand-ins the test controls; retrieval's selections are the real ones (`select` makes them through `selectionCreate`). Every
   test drives `inquiry` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { connectionsOf } from "../../../src/connections/index.mjs";
import { retrievalOf, observationOf } from "../../../src/retrieval/index.mjs";
import { observationLogOf } from "../../../src/observation-log/index.mjs";
import { biasOf } from "../../../src/bias/index.mjs";
import { inquiryOf, inquiryFindings } from "../../../src/inquiry/index.mjs";
import { standardsOf } from "../../../src/standards/index.mjs";
import { captureOf } from "../../../src/capture/index.mjs";
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { Standards } from "../../../src/standards/index.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { ProvenanceService } from "../../../src/provenance/index.mjs" */
/** @import { Content } from "../../../src/content/index.mjs" */
/** @import { Extraction } from "../../../src/extraction/index.mjs" */
/** @import { Entities } from "../../../src/entities/index.mjs" */
/** @import { Connections, CaptureDep } from "../../../src/connections/index.mjs" */
/** @import { Retrieval, SearchAnswer, ScopeUnknown, RoutesCrossed, Registered, RegistrationRefused, MeaningAnswer, MeaningRefused, OutRow, ProjectionPage } from "../../../src/retrieval/index.mjs" */
/** @import { Row as RecordRow } from "../../../src/record-core/index.mjs" */
/** @import { ReopenArgs, ReopenAnswer } from "../../../src/promotion/index.mjs" */
/** @import { LegRefusal, NoSuchBundle } from "../../../src/leg-earning/index.mjs" */
/** @import { BiasService } from "../../../src/bias/index.mjs" */
/** @import { Capture } from "../../../src/capture/index.mjs" */
/** @import { Duties } from "../../../src/duties/index.mjs" */
/** @import { Calculations } from "../../../src/calculations/index.mjs" */
/** @import { InquiryCalculations } from "../../../src/inquiry/index.mjs" */
/** @import { Inquiry, InquiryPromotion, InquiryDeps, PersonWarning, MigrationReplay } from "../../../src/inquiry/index.mjs" */

/** One entry of a list an answer holds, read member by member. @typedef {{readonly [member: string]: unknown}} Entry */
/** A value node:sqlite binds. @typedef {null | number | bigint | string | Uint8Array} SqlBinding */
/** A value of the test's tables, none of which holds a blob. @typedef {null | number | bigint | string} ColumnValue */
/** A row the stand-in's SQL answers, column to value. @typedef {{readonly [column: string]: ColumnValue}} Row */
/**
 * The storage stand-in: the node:sqlite database, its SQL (answering an array of rows, a statement with no columns an
 * empty one; a test may wrap `exec` to watch the statements and put it back) and its transactions (savepoints, rolled
 * back when `fn` throws). It holds no `storage` of its own: it is the storage, not a state holding one.
 * @typedef {{db: DatabaseSync, sql: {exec: (q: string, ...args: unknown[]) => Row[]}, transactionSync: <T>(fn: () => T) => T,
 *            storage?: never}} Storage
 */
/**
 * The host stand-in: a Durable Object's state holding the storage stand-in, with none of the state's other facilities
 * (`blockConcurrencyWhile`, `waitUntil`).
 * @typedef {{storage: Storage, blockConcurrencyWhile?: never, waitUntil?: never}} Host
 */
/** A text-source chain a capture's reading carries (a list of steps), or null for a reading with none. @typedef {readonly unknown[] | string | null} TextChain */
/** A basis leg as `inquiryMd` writes it; every member but `target` absent is not written. @typedef {{target: string, role?: string | undefined, grade?: string | undefined, grade_axis?: string | undefined, grade_source?: string | undefined, ground?: string | undefined, author?: string | undefined, date?: string | undefined, note?: string | undefined, content_id?: string | undefined}} Leg */
/** A reference as `inquiryMd` writes it (`rel` absent is `cites`, `status` absent is `confirmed`). @typedef {{target: string, rel?: string | undefined, status?: string | undefined, reason?: string | undefined}} Ref */
/** A ground entry as `inquiryMd` writes it. @typedef {{ground: string, asserted_by: string, at: string}} GroundEntry */
/**
 * `inquiryMd`'s options: the question, legs, references (absent: a confirmed `cites` per leg target), state and prior
 * state, extra front-matter lines, grounds, subject entity, state-history lines (`"[]"` for none), disposition reason
 * (a YAML scalar as written) and session-log lines; `pkg`, read by `world().inquiry` only, joins the promotion's package.
 * @typedef {{question?: string, legs?: Leg[], refs?: Ref[] | null, state?: string, prior?: string, extra?: string[],
 *            grounds?: GroundEntry[] | null, subject?: string | null, history?: string | string[], disposition?: string,
 *            body?: string[], pkg?: {[member: string]: unknown}}} InquiryOpts
 */
/** A capture held as a file of an information bundle. @typedef {{path: string, text: string, sha: string}} Cap */
/** A project's citation as `projMd` writes it: a target id, or the target with its status. @typedef {string | {target: string, status?: string | undefined}} ProjectCite */
/**
 * One leg's referent as inquiry's projection reports it on the promotion's answer (R12, R29): the leg, its content row,
 * the extent's kind, whether the row was minted or carried, its standing and what was undetermined.
 * @typedef {{ord: number, target: string, content_id: string, extent_kind: string, minted: boolean, carried: boolean,
 *            stale?: boolean, undetermined?: unknown, [member: string]: unknown}} LegContent
 */
/** What inquiry hands `onRaised`'s listener for one member (R21, R25): the target, the cause, since when, the viewer. @typedef {{target: unknown, cause?: unknown, since?: unknown, viewer?: unknown, [member: string]: unknown}} RaisedCall */
/** One finding as inquiry's check reports it on a refusal: its check row and what it says (a grammar's `message`, a held leg's `detail`). @typedef {{check: string, code?: string, message?: string, detail?: string, repairs?: string[], [member: string]: unknown}} CheckFinding */
/**
 * A promotion's answer as these tests read it: promotion's own members, and those inquiry's registered check (a
 * refusal's `findings`, `current`, `revision`, a cycle's `path`, a list, where promotion's own refusal names one path) or projection (an acceptance's `content`, R39; its person `warning`, R59; a migration replay's `migration_replay`, R12) joins to it.
 * @typedef {{ok: boolean, reason?: string, code?: string, check?: string, translation?: string, detail?: string,
 *            bundleId?: string, current?: unknown, revision?: unknown, findings?: CheckFinding[], content?: LegContent[], path?: string | string[],
 *            warning?: PersonWarning & {proposed_by_machine?: true, choice: string}, migration_replay?: MigrationReplay,
 *            [member: string]: unknown}} Promoted
 */
/**
 * The world `world` builds: the storage stand-in and its host, each real module over it (`bias`, `standards` and `held`,
 * the capture module, null where not asked for), inquiry as `k`, the clock, the selections' names, what `onRaised`'s
 * stand-in listener was handed, publication's case members, the producing group, and the helpers below.
 * @typedef {Object} World
 * @property {Storage} st
 * @property {Host} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {InquiryPromotion & { reopen(args?: ReopenArgs): ReopenAnswer }} promotion promotion's instance, as inquiry asks it
 *   and as the tests reopen through it (promotion does not export its own kind)
 * @property {ProvenanceService} prov
 * @property {BiasService | null} bias
 * @property {Standards | null} standards
 * @property {Capture | null} held
 * @property {Extraction} extraction
 * @property {Content} content
 * @property {Entities} entities
 * @property {Connections} connections
 * @property {Retrieval} retrieval
 * @property {Inquiry} k
 * @property {{now: string}} clock
 * @property {Map<unknown, string>} selections
 * @property {RaisedCall[]} raisedCalls
 * @property {Set<unknown>} caseMembers
 * @property {{value: string}} groupRef
 * @property {(q: string, ...a: unknown[]) => Row | null} row the first row `q` answers, or null
 * @property {(q: string, ...a: unknown[]) => Row[]} rows every row `q` answers
 * @property {(t: string) => number} count the rows table `t` holds
 * @property {(id: string, texts?: string[], options?: {via?: string | false | null, chain?: TextChain | ((i: number) => TextChain | undefined)}) => string[]} doc
 *   an information bundle, one capture per text; answers the captures' digests
 * @property {(id: string, opts?: InquiryOpts) => Promoted} inquiry an inquiry, created through promotion
 * @property {(id: string, text: string, base?: string | null, extra?: {[member: string]: unknown} | undefined) => Promoted} promote
 *   a promotion of `text` as `id`'s bundle.md
 * @property {(id: string) => string | null} text `id`'s bundle.md as stored inline, or null
 * @property {(title: string, owner: string, cites?: ProjectCite[]) => string} project a project; answers its id
 * @property {(id: string, options?: {role?: string}) => void} member an active member
 * @property {(id: string, label?: string) => void} entity a body entity
 * @property {(capSha: string, bundleId: string, ref: string, entityId: string, grade: string) => void} resolve a resolution
 * @property {() => void} listen registers the stand-in `onRaised` listener
 * @property {(fields?: {[field: string]: unknown} | ((contentId: string) => {[field: string]: unknown}), by?: string) => string} standard
 *   a standard over a fresh document's passage; answers its id
 * @property {(name: string, members: string[], options?: {moved?: boolean}) => void} select a real selection named `name`
 * @property {(id: string) => FrontMap | null} fm `id`'s front matter, or null
 */

/** @param {string | Uint8Array} s @returns {string} */
export const sha = (s) => createHash("sha256").update(typeof s === "string" ? Buffer.from(s, "utf8") : s).digest("hex");
/* A value read where the code reads a member of it: absent (null or undefined), it throws the TypeError the read itself
   would throw; present, it is handed back narrowed. No runtime change. */
/** @template T @param {T | null | undefined} v @param {string} member the member the read names @returns {T} */
export const present = (v, member) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${member}')`);
  return v;
};
/* A leg-earning read (the basis, the resting-on and earned-basis reads inquiry hands on) the test reads as answered: a
   refusal (`ok` false) fails the test here, where every read of the answer's members would fail it anyway. */
/** @template {{ ok: true }} T @param {T | LegRefusal | NoSuchBundle | (NoSuchBundle & { detail: string })} r @returns {T} */
export const answered = (r) => { if (!r.ok) assert.fail(`refused: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** A list only read. @param {unknown} v @returns {v is readonly unknown[]} */
const isReadList = (v) => Array.isArray(v);
/** An entry of a list an answer holds, read member by member. @param {unknown} v @returns {v is Entry} */
const isEntry = (v) => typeof v === "object" && v !== null;
/* A list of entries an answer holds (an offender, a leg, a dependent, a finding), as the test reads it member by member:
   anything else fails here, where reading its entries' members would fail the test anyway. */
/** @param {unknown} v @returns {readonly Entry[]} */
export const entries = (v) => {
  if (!isReadList(v) || !v.every(isEntry)) assert.fail(`not a list of entries: ${JSON.stringify(v)?.slice(0, 300)}`);
  return v;
};
/* A value an answer carries, read as an object member by member: anything else fails here, where reading its members
   would fail the test anyway. */
/** @param {unknown} v @returns {Entry} */
export const members = (v) => { if (!isEntry(v)) assert.fail(`not an object: ${JSON.stringify(v)}`); return v; };
/* Retrieval's answers as the tests read them, each by the arm the test expects; another arm fails here, where reading
   the expected arm's members would fail the test anyway. */
/** A search's page or id list. @param {SearchAnswer | ScopeUnknown | RoutesCrossed} r @returns {SearchAnswer} */
export const searched = (r) => { if ("reason" in r) assert.fail(`refused: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** A registration refused. @param {Registered | RegistrationRefused} r @returns {RegistrationRefused} */
export const registrationRefused = (r) => { if (r.ok) assert.fail(`registered: ${JSON.stringify(r)}`); return r; };
/** A meaning-rows answer. @param {MeaningAnswer | MeaningRefused | ScopeUnknown | RoutesCrossed} r @returns {MeaningAnswer} */
export const meaningAnswered = (r) => { if (!r.ok) assert.fail(`refused: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/* The single-bundle projection (its row, decorated), or null where it is gated; a corpus page fails here. */
/** @param {RecordRow | OutRow | ProjectionPage | null} r @returns {RecordRow | OutRow | null} */
export const bundleAnswer = (r) => { if (r !== null && "bundles" in r) assert.fail("a page, not one bundle"); return r; };
/* A list field of a question's front matter (its `basis`, `references`, `state_history`, `division_apportionment`), as
   this module's documents write it: a list of maps, decoded as such. Absent front matter throws as the plain read
   would; an absent field answers undefined, as the plain read does. */
/** @param {FrontMap | null} fm @param {string} field @returns {FrontMap[]} */
export const listIn = (fm, field) => /** @type {FrontMap[]} */ (present(fm, field)[field]);
/* A binding as node:sqlite takes it; anything else is handed on for SQLite to judge. */
/** @param {unknown} v @returns {SqlBinding} */
const bind = (v) => /** @type {SqlBinding} */ (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);

/** @returns {Storage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {Row[]} */
    exec(q, ...args) {
      const st = db.prepare(q);
      return st.columns().length ? st.all(...args.map(bind)).map((r) => /** @type {Row} */ ({ ...r })) : (st.run(...args.map(bind)), []);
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

/** A member's id as the plane writes it. @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
/** @type {string} */
export const MACHINE = "class:daemon";
/** @type {string} */
export const NOW = "2026-09-28T01:00:00Z";

/* The column the store's additive list still creates on record-core's `bundles`, where this module wrote the subject
   entity until T19 (R40; since then it is written to this module's own table, and the column is inert). A store
   written before T18 also held the leg count and the superseded-by index there (`legacyColumns`, R36's move). */
const BUNDLE_COLUMNS = ["inquiry_subject_entity TEXT"];
/** @type {string[]} */
export const LEGACY_BUNDLE_COLUMNS = ["inquiry_basis_count INTEGER", "inquiry_superseded_by TEXT"];
/* The strength columns as they stood on `bundles` before strength moved them to `strength_cache` (its R23; legacy-store
   added them). No strength module is registered here, so the real retrieval's search reads them where they stand. */
const STRENGTH_COLUMNS = ["inquiry_capture_strength TEXT", "inquiry_capture_state TEXT", "inquiry_connection_strength TEXT",
                          "inquiry_connection_state TEXT"];

/**
 * `world`'s options, each optional (absent: the default `world` states).
 * @typedef {{caseMembers?: Set<unknown>, published?: unknown, group?: string, realRetrieval?: boolean, legacyColumns?: boolean,
 *            bias?: boolean, view?: (() => unknown) | null, standards?: boolean, duties?: Duties | null,
 *            calculations?: InquiryCalculations | null, capture?: boolean}} WorldOptions
 */
/** `calculations`: a stand-in for calculations' status read (R11, its R31). `capture`: the real capture module (R58).
 *  `realRetrieval`: the real retrieval module over the same storage (its selections, its projection's decorations,
 *  its search), instead of the stand-in whose selections the test controls. `legacyColumns`: `bundles` as a store
 *  written before T18 holds it (R36's move). `bias`: the real bias module over the same storage, migrated, with this
 *  module's findings registered with it as `plane` registers them (R53, `inquiryFindings`). `view`: the active
 *  jurisdiction view the dated waits read their time zone from (R55, R57), a function; absent, the record's own.
 *  `caseMembers` and `published` answer publication's facts; `group` the producing group; `standards` the real standards
 *  module (R11); `duties` is handed to inquiry as given. The answer is the world as built here.
 *  @param {WorldOptions} [options]
 *  @returns {World} */
export function world({ caseMembers = new Set(), published = null, group = "test-group", realRetrieval = false,
                        legacyColumns = false, bias: withBias = false, view = undefined, standards: withStandards = false,
                        duties = undefined, calculations = undefined, capture: withCapture = false } = {}) {
  const st = storage();
  /** @type {Host} */
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  for (const c of [...BUNDLE_COLUMNS, ...(legacyColumns ? LEGACY_BUNDLE_COLUMNS : []), ...STRENGTH_COLUMNS])
    st.db.exec(`ALTER TABLE bundles ADD COLUMN ${c}`);
  const clock = { now: NOW };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => clock.now });
  const groupRef = { value: group };
  promotion.registerFact("producingGroup", "instance-setup", () => groupRef.value);
  promotion.registerFact("caseMember", "publication", (id) => caseMembers.has(id));
  promotion.registerFact("publishedRegistry", "publication", () => published);
  const prov = provenanceOf(host, { record, membership, promotion, now: () => clock.now });
  prov.migrate();
  const extraction = extractionOf(host, { record, membership, calibration: { onCalibration() { return { ok: true }; } } });
  extraction.migrate();
  extraction.joinPromotion(promotion);   /* a document's reading (and its text chain) lands through the promotion, R20 */
  const content = contentOf(host, { record, membership, provenance: prov, extraction, now: () => clock.now });
  content.migrate();
  /* connections' link projection is not driven here, so the stand-in offers none of capture's reads */
  const capture = /** @type {CaptureDep} a stand-in that is never asked */ ({});
  const entities = entitiesOf(host, { record, membership, provenance: prov, now: () => clock.now });
  entities.migrate();
  const connections = connectionsOf(host, unstated({ record, membership, promotion, content, extraction, capture, entities }));
  connections.migrate();
  /* R20: the selection is retrieval's own, the real one (K4990); `select(name, members)` makes it through `selectionCreate` and
     the test keeps asking by `name`, which is mapped to the handle the real code minted */
  /** @type {Map<unknown, string>} */
  const selections = new Map([]);
  const log = observationLogOf(host, { record, membership, provenance: prov, extraction });
  log.migrate();
  const real = retrievalOf(host, { record, membership, promotion, extraction, observation: observationOf(log, st.sql), now: () => Date.parse(clock.now) });
  const retrieval = new Proxy(real, { get: (t, p) => (p === "selectionResolve"
    ? (/** @type {{ handle?: string | null, viewer?: string | null, owner?: string | null, weight?: string } | undefined} */ args) => t.selectionResolve({ ...args, handle: selections.get(args?.handle) ?? args?.handle })
    : typeof t[p] === "function" ? t[p].bind(t) : t[p]) });
  retrieval.migrate();
  const bias = withBias ? biasOf(host, { record, membership, promotion, entities: null }) : null;
  if (bias) bias.migrate();
  /* R11: the real standards module on the same host, over the test profile (its R1's cite recognition), with no events */
  /** @type {Standards | null} */
  let standards = null;
  if (withStandards) {
    record.setSetting("jurisdiction_profiles", ["test-port-ellery"], "admin");
    standards = standardsOf(host, { record, membership, promotion, content, events: () => null, now: () => clock.now });
  }
  /* R58: the real capture module on the same host (its R79, R81, R84), which a test drives through its own acts */
  const held = withCapture ? captureOf(host, { record, provenance: prov }) : null;
  if (held) held.migrate();
  /* each optional module is handed only where given (an absent one is no member at all), in the order written */
  /** @type {InquiryDeps} */
  const deps = { record, membership, promotion, content, connections, entities, retrieval, provenance: prov, now: () => clock.now };
  if (view !== undefined) deps.view = view;
  if (calculations !== undefined) deps.calculations = calculations;
  if (held) deps.capture = held;
  if (standards) deps.standards = standards;
  if (duties !== undefined) deps.duties = duties;
  const k = inquiryOf(host, deps);
  k.migrate();
  if (bias) bias.registerWorkProducts("finding", inquiryFindings(host, bias));
  /** @type {RaisedCall[]} */
  const raisedCalls = [];
  let n = 0;
  /** @type {World} */
  const w = {
    st, host, record, membership, promotion, prov, bias, standards, held, extraction, content, entities, connections, retrieval, k, clock, selections, raisedCalls,
    caseMembers, groupRef,
    /** The first row `q` answers, or null. @param {string} q @param {...unknown} a @returns {Row | null} */
    row: (q, ...a) => st.sql.exec(q, ...a)[0] ?? null,
    /** Every row `q` answers. @param {string} q @param {...unknown} a @returns {Row[]} */
    rows: (q, ...a) => st.sql.exec(q, ...a),
    /* COUNT(*) answers one row always: the stand-in's own statement, its one INTEGER column decoded as such. */
    /** The rows table `t` holds. @param {string} t @returns {number} */
    count: (t) => /** @type {{n: number}} */ (st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`)[0]).n,
    /** An information bundle registering one capture per text, fetched directly from an address. `chain`, when given
     *  (a text-source chain, null for a reading with none, or a function of the capture's index answering either or
     *  undefined for no reading), gives each capture a reading carrying it, which extraction projects through the
     *  promotion (its R19, R20). `via` (false for none) is the route of each capture's receipt. Answers the captures' digests.
     *  @param {string} id @param {string[]} [texts]
     *  @param {{via?: string | false | null, chain?: TextChain | ((i: number) => TextChain | undefined)}} [options] @returns {string[]} */
    doc(id, texts = ["the text of " + id], { via = "direct", chain = undefined } = {}) {
      const caps = texts.map((t, i) => ({ path: `snapshots/c${i}.txt`, text: t, sha: sha(t) }));
      const files = [{ path: "bundle.md", text: infoMd(id) }];
      for (const c of caps) files.push({ path: c.path, text: c.text });
      /** @param {number} i */
      const readingOf = (i) => {
        const ch = typeof chain === "function" ? chain(i) : chain;
        return ch === undefined ? null
          : { content_type: "meeting_calendar", reader_version: 1, found: false, at: "2026-09-27T00:00:00Z",
              entities: [], facts: {}, ...(ch === null ? {} : { text_source: ch }) };
      };
      files.push({ path: "data/provenance.json", text: JSON.stringify({ documents: caps.map((c, i) =>
        (readingOf(i) ? { ...provDoc(c), reading: readingOf(i) } : provDoc(c))) }, null, 2) });
      const r = promotion.promote({ bundleId: id, base: null, snapKey: `k${++n}`, author: "member:alice", files,
        meta: { object_type: "information" },
        register: caps.map((c) => ({ sha256: c.sha, path: c.path, encoding: "utf8", bytes: Buffer.byteLength(c.text) })) });
      if (!r.ok) throw new Error(`fixture doc refused: ${JSON.stringify(r).slice(0, 400)}`);
      if (via) for (const c of caps)
        prov.recordReceipt({ address: `https://example.org/${id}/${c.path}`, addressNorm: `example.org/${id}/${c.path}`,
                             captureSha: c.sha, retrieved: "2026-09-27T00:00:00Z", via });
      return caps.map((c) => c.sha);
    },
    /** An inquiry, created through promotion (so inquiry's check and projection run).
     *  @param {string} id @param {InquiryOpts} [opts] @returns {Promoted} */
    inquiry(id, opts = {}) {
      const r = w.promote(id, inquiryMd(id, opts), null, opts.pkg);
      if (!r.ok) throw new Error(`fixture inquiry refused: ${JSON.stringify(r).slice(0, 600)}`);
      return r;
    },
    /** A promotion of `text` as `id`'s bundle.md over its head (or a creation); `extra` joins the package.
     *  @param {string} id @param {string} text @param {string | null} [base] @param {{[member: string]: unknown} | undefined} [extra]
     *  @returns {Promoted} */
    promote(id, text, base = undefined, extra = {}) {
      const head = record.head(id);
      const b = base === undefined ? (head ? head.bundleSha : null) : base;
      return promotion.promote({ bundleId: id, base: b, snapKey: `k${++n}`, author: "member:alice",
        files: [{ path: "bundle.md", text }], meta: { object_type: "inquiry" }, ...(extra || {}) });
    },
    /** `id`'s bundle.md as stored inline, or null. @param {string} id @returns {string | null} */
    text: (id) => { const f = record.readFile(id, "bundle.md"); return (f && "text" in f ? f.text : undefined) ?? null; },
    /** A project titled `title`, owned by `owner`, citing `cites`; answers its id. @param {string} title @param {string} owner
     *  @param {ProjectCite[]} [cites] @returns {string} */
    project(title, owner, cites = []) {
      const r = promotion.promote({ base: null, snapKey: `k${++n}`, author: `member:${owner}`, ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title, cites) }], meta: { object_type: "project" } });
      if (!r.ok) throw new Error(`fixture project refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.bundleId;
    },
    /** An active member `id`. @param {string} id @param {{role?: string}} [options] */
    member(id, { role = "member" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, 'active', '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role);
    },
    /** A body entity. @param {string} id @param {string} [label] */
    entity(id, label = id) { st.sql.exec(`INSERT OR IGNORE INTO entities (entity_id, kind, label, at) VALUES (?, 'body', ?, ?)`, id, label, clock.now); },
    /** A resolution of `ref` in a capture to an entity at `grade`. @param {string} capSha @param {string} bundleId
     *  @param {string} ref @param {string} entityId @param {string} grade */
    resolve(capSha, bundleId, ref, entityId, grade) {
      st.sql.exec(`INSERT OR REPLACE INTO resolutions (capture_sha, bundle_id, ref, entity_id, grade, method, established, at)
                   VALUES (?, ?, ?, ?, ?, 'test', ?, ?)`, capSha, bundleId, ref, entityId, grade,
                  grade === "A" || grade === "B" ? 1 : 0, clock.now);
    },
    listen() {
      k.onRaised("reevaluation", (/** @type {RaisedCall} */ a) => { raisedCalls.push(a); return [{ bundle_id: "DEP", ord: 0, target: a.target }]; });
    },
    /** R11: a standard declared by `by` over a document-extent passage of a fresh document, with `fields` over these
     *  (or a function of the passage's content id answering them); answers the standard's id.
     *  @param {{[field: string]: unknown} | ((contentId: string) => {[field: string]: unknown})} [fields] @param {string} [by] */
    standard(fields = {}, by = "member:bob") {
      const id = `INFO-2026-${String(9000 + ++n)}-law`;
      const [cap] = w.doc(id, [`the text of the bylaw ${n}`]);
      /* `doc` answers one digest per text given: one here */
      const m = content.mint({ bundleId: id, captureSha: /** @type {string} */ (cap), extent: { kind: "document" }, mintedBy: by });
      if (!m.ok) throw new Error(`fixture mint refused: ${JSON.stringify(m).slice(0, 300)}`);
      const r = present(standards, "standardDeclare").standardDeclare({ cite: "PEBL § 12", kind: "ordinance", issuer: "Port Ellery Selectboard",
        reason: "The group holds the selectboard to its own bylaw.", text: [m.content_id],
        period: { from: "2020-01-01", to: "2030-12-31" }, author: by, viewer: by,
        ...(typeof fields === "function" ? fields(m.content_id) : fields) });
      if (!r.ok) throw new Error(`fixture standard refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.id;
    },
    /** A real selection named `name`: an enumeration of `members` (visible to the admin, owner "o"), or, for none, a query that
     *  matches nothing (an empty enumeration is not one retrieval makes). With `moved`, the first member is then revised, so the
     *  set has moved since it was selected (retrieval R20).
     *  @param {string} name @param {string[]} members @param {{moved?: boolean}} [options] */
    select(name, members, { moved = false } = {}) {
      let made = null;
      void retrieval.selectionCreate(members.length ? { owner: "o", viewer: "admin", ids: members }
                                                    : { owner: "o", viewer: "admin", q: "no-bundle-reads-this-words-7f3a" })
        .then((/** @type {unknown} */ r) => { made = r; });
      const row = st.sql.exec(`SELECT handle FROM selections WHERE owner='o' ORDER BY created DESC, rowid DESC LIMIT 1`)[0];
      const handle = present(row, "handle").handle;
      /* the handle retrieval minted, a text column: anything else fails here, where asking by it would not find it */
      if (typeof handle !== "string") throw new TypeError(`a selection's handle is not text: ${String(handle)}`);
      selections.set(name, handle);
      /* a moved selection is asked of one with members: the first is there */
      const first = /** @type {string} */ (members[0]);
      if (moved) w.promote(first, `${w.text(first)}\nAfter the selection, a note.\n`);
    },
    /** `id`'s front matter, or null. @param {string} id @returns {FrontMap | null} */
    fm: (id) => parseFm(w.text(id)),
  };
  return w;
}

import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** A provider's answer, or a value past its stated kind, read as it is: its kind left unstated until the provider takes what this file
 *  reads (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;
/** @param {string | null} t @returns {FrontMap | null} */
const parseFm = (t) => (t ? parseFrontmatter(t).data : null);

/** An inquiry document. `legs`: [{target, role?, grade?, grade_axis?, grade_source?, ground?, author?, date?, note?,
 *  content_id?}]; `refs` defaults to a confirmed `cites` entry per leg target.
 *  @param {string} id @param {InquiryOpts} [opts] @returns {string} */
export function inquiryMd(id, { question = `Is ${id} answered?`, legs = [], refs = null, state = "open",
                               prior = "null", extra = [], grounds = null, subject = null, history = "[]",
                               disposition = '""', body = [] } = {}) {
  /** @type {Ref[]} */
  const references = refs ?? [...new Set(legs.map((l) => l.target))].map((t) => ({ target: t, rel: "cites" }));
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "${question}"`,
    `current_state: ${state}`, `prior_state: ${prior}`, `created: "2026-09-27T00:00:00Z"`,
    `last_updated: "2026-09-27T00:00:00Z"`, "group: test-group",
    ...(references.length
      ? ["references:", ...references.flatMap((r) => [`  - target: ${r.target}`, `    rel: ${r.rel || "cites"}`,
          `    status: ${r.status || "confirmed"}`, ...(r.reason ? [`    reason: "${r.reason}"`] : [])])]
      : ["references: []"]),
    ...(history === "[]" ? ["state_history: []"] : ["state_history:", ...history]),
    "surfaced_by: human", `disposition_reason: ${disposition}`,
    ...(subject ? [`subject_entity: ${subject}`] : []),
    ...(legs.length ? ["basis:", ...legs.flatMap((l) => [`  - target: ${l.target}`, `    role: ${l.role || "supports"}`,
      ...(l.grade ? [`    grade: ${l.grade}`] : []), ...(l.grade_axis ? [`    grade_axis: ${l.grade_axis}`] : []),
      ...(l.grade_source ? [`    grade_source: ${l.grade_source}`] : []), ...(l.ground ? [`    ground: ${l.ground}`] : []),
      ...(l.author ? [`    author: ${l.author}`] : []), ...(l.date ? [`    date: ${l.date}`] : []),
      ...(l.content_id ? [`    content_id: ${l.content_id}`] : []), ...(l.note ? [`    note: "${l.note}"`] : [])])] : []),
    ...(grounds ? ["grounds:", ...grounds.flatMap((g) => [`  - ground: ${g.ground}`, `    asserted_by: ${g.asserted_by}`,
      `    at: "${g.at}"`])] : []),
    ...extra,
    "---", "", "## Question", "", question, "", word("conformance.rests"), "", "## Conclusion", "",
    word("conformance.falsify"), "", "## Session Log", "", ...body, "## Review Notes", ""].join("\n");
}

/** An information document's bundle.md. @param {string} id @returns {string} */
export function infoMd(id) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          "current_state: collected", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** A project's bundle.md citing `cites`. @param {string} title @param {ProjectCite[]} [cites] @returns {string} */
export function projMd(title, cites = []) {
  return ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
          "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
          ...(cites.length ? ["references:", ...cites.flatMap((c) => [`  - target: ${typeof c === "string" ? c : c.target || c}`, "    rel: cites",
            `    status: ${typeof c === "string" ? "confirmed" : c.status || "confirmed"}`])] : ["references: []"]),
          "state_history: []", "---", "", "## Objective", "", "Find out.", ""].join("\n");
}

/** A capture's provenance entry, acquired at grade B from the address its path names.
 *  @param {Cap} c @returns {{[member: string]: unknown}} */
export function provDoc(c) {
  return {
    file: c.path, locator: `https://example.org/${c.path}`, retrieved: "2026-09-27T00:00:00Z",
    authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
    capture: { method: "acquire", grade: "B", actor_class: "session", sha256: c.sha, encoding: "utf8",
               bytes: Buffer.byteLength(c.text) },
    origin: { kind: "named_request" },
  };
}
