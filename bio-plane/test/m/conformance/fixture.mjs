/* conformance over the modules it uses, each the real one (record-core, membership, promotion, content, inquiry,
   strength, reevaluation, publication, standards, contradiction), on a real SQLite database (node:sqlite) standing in for a Durable
   Object's storage. The modules those reach in turn are created by their own factories on the same host. What a later
   module fills (the producing group, `instance-setup`'s fact) and the readings content reads through extraction are
   stand-ins the test controls. The ceremonies that publish a case (`case-authoring`, `ratification`) are played through
   publication's R21 and R22, exactly as those modules call them. A contradiction candidate is formed by contradiction's
   own pairing and proposed through its door, a run gate standing in for `ai-runs`; `basis-versions`, which it reaches
   for a duty's reach and a question's conclusion, is a stand-in built from its stated interface. T33-70: the real
   `entities` (the actor's office entity, the participants) and `events` (the act is an event, with its dated facts and
   participants; a document's own date is a dated fact, which contradiction reads, K1610). The bridge (instance-setup
   R50) is the test's `offices` map, given as conformance's `officeEntityOf`. T35-61: `calculations` (R29's measures) is
   a stand-in built from its stated `read` (its R8–R10: asynchronous, the stored results and grade facts, a calculation
   withheld from a viewer answered exactly as an absent one), holding the test's `calcs`. T45-23: the real `case-check`
   (a case checked for publication and held unsigned, its state computed at each read), its preparation played by a
   stand-in for `case-authoring` built from its stated `publishPreflight` and `publishCase` (storing the preparation
   through publication's R21, as case-authoring does) and its lapse reads by a stand-in for `case-carriage` the test
   controls (`lapse`); the real `accepted-work`, its one registration filled by a stand-in for `case-import` built from
   its stated R16 functions (`finding`, `openFlags`, `withdrawals`, `moves`) over the test's `imports`, and
   `case-import`'s `importedCase` (its R4 as T46 built it: `group_fields`, its viewer rule) over the same. Every test drives `conformance` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { contentOf, canonicalExtent } from "../../../src/content/index.mjs";
import { inquiryOf, legCapped } from "../../../src/inquiry/index.mjs";
import { strengthOf } from "../../../src/strength/index.mjs";
import { reevaluationOf } from "../../../src/reevaluation/index.mjs";
import { publicationOf } from "../../../src/publication/index.mjs";
import { standardsOf } from "../../../src/standards/index.mjs";
import { contradictionOf, inquiryServices } from "../../../src/contradiction/index.mjs";
import { eventsOf } from "../../../src/events/index.mjs";
import { caseCheckOf } from "../../../src/case-check/index.mjs";
import { acceptedWorkOf } from "../../../src/accepted-work/index.mjs";
import { conformanceOf, conformanceOps } from "../../../src/conformance/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { noSelection } from "../retrieval/fixtures.mjs";
import { importedWorld } from "../case-import/fixtures.mjs";
import { concludeAct } from "../basis-versions/fixtures.mjs";
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Content } from "../../../src/content/index.mjs" */
/** @import { Inquiry } from "../../../src/inquiry/index.mjs" */
/** @import { Strength } from "../../../src/strength/index.mjs" */
/** @import { Standards } from "../../../src/standards/index.mjs" */
/** @import { Contradiction, RunGateAnswer } from "../../../src/contradiction/index.mjs" */
/** @import { Events } from "../../../src/events/index.mjs" */
/** @import { Entities, CreateEntityArgs } from "../../../src/entities/index.mjs" */
/** @import { AcceptedWorkService } from "../../../src/accepted-work/index.mjs" */
/** @import { Conformance } from "../../../src/conformance/index.mjs" */
/** @import { Reevaluation } from "../../../src/reevaluation/index.mjs" */
/** @import { CaseCheck } from "../../../src/case-check/index.mjs" */
/** @import { ProjectsDrawing } from "../../../src/basis-versions/index.mjs" */

/* ---- the fixture's kinds ---- */

/** A value as node:sqlite binds it. @typedef {null | number | bigint | string | Uint8Array} Bindable */
/** A row of the fixture's own database, column by column: none of its tables holds a blob.
 *  @typedef {{ readonly [column: string]: string | number | bigint | null }} Row */
/** The storage's cursor over the rows a statement read, as workerd's `sql.exec` answers one (iterable once).
 *  @typedef {{ next(): IteratorResult<Row, undefined>, [Symbol.iterator](): Cursor, toArray(): Row[], one(): Row }} Cursor */
/** The SQL handle: `exec` runs a statement over the bindings and answers a cursor. @typedef {{ exec(q: string, ...args: unknown[]): Cursor, readonly databaseSize?: number }} Sql */
/** A Durable Object storage stand-in over node:sqlite: its database, its SQL handle, and transactions nesting as savepoints;
 *  it holds no `storage` of its own (it is the storage, never a host).
 *  @typedef {{ db: DatabaseSync, sql: Sql, transactionSync<T>(fn: () => T): T, storage?: undefined }} Storage */
/** A step of a capture's chain, as extraction's readings hold it.
 *  @typedef {{ step: string, tier: number, container: string, cap: number | null, measured_by: string | null, calibration: string | null }} ChainStep */
/** A text unit, as extraction's index holds it. @typedef {{ extent: string | undefined, ref: string, text: string, truncated: boolean }} Unit */
/** A text unit as a test hands it to `read` (`ref` and `truncated` defaulted).
 *  @typedef {{ extent: string | undefined, ref?: string | undefined, text: string, truncated?: boolean | undefined }} GivenUnit */
/** A capture's reading as the test sets it. @typedef {{ chain?: ChainStep[], pageCount?: number, reading?: { page_boxes: null, date?: string } }} ReadingSet */
/** A capture's units as the test sets them. @typedef {{ units: Unit[], state: string }} UnitsSet */
/** What the test sets of extraction's readings, per capture (and per bundle, the captures read).
 *  @typedef {{ readings: { [captureSha: string]: ReadingSet }, units: { [captureSha: string]: UnitsSet },
 *    readFor: { [bundleId: string]: string[] } }} ReadingsHeld */
/** A capture as `cap` makes it: its path in the bundle, its text and that text's sha. @typedef {{ path: string, text: string, sha: string }} Cap */
/** A document with one read capture and one minted passage: its id, its capture, the passage's content id, and its dated
 *  fact when it was given a date. @typedef {{ doc: string, cap: Cap, content: string, dated?: string }} Evidence */
/** What basis-versions' `conclude` stand-in reads of its arguments.
 *  @typedef {{ target: string, conclusion: string, falsifier?: string, author: string }} ConcludeGiven */
/** What case-authoring's `publishCase` stand-in reads of its arguments.
 *  @typedef {{ caseId: string, edition?: number, targets?: string[], project: string, author?: string }} CaseGiven */
/** A capture's entry in a document's provenance.json.
 *  @typedef {{ file: string, locator: string, retrieved: string, authority: string, authority_state: string, authority_basis: string,
 *    capture: { method: string, grade: string, actor_class: string, sha256: string, encoding: string, bytes: number },
 *    origin: { kind: string } }} ProvDoc */
/** The act of the scene's determination: its event, its actor (an office's role and body, or an entity) and its evidence.
 *  @typedef {{ event: string, actor: { role: string, body: string }, evidence: string[] }} SceneAct */
/** A row of the scene's determination. @typedef {{ standard: string, requires: string, did: string, reading: string, content: string[] }} SceneRow */
/** A determination's input as the scene writes it: every field, with whatever a test's `over` replaces or adds.
 *  @typedef {{ project: string, author: string, viewer: string, act: SceneAct, findings: readonly unknown[],
 *    standards: { standard: string, outcome: string }[], rows: SceneRow[],
 *    questions?: unknown, supersedes?: unknown, reason?: unknown, proposal?: unknown, cause?: unknown, [field: string]: unknown }} SceneInput */
/** What a test lays over the scene's input. @typedef {{ [field: string]: unknown }} Over */
/** The scene: its world, the project, the act's evidence, the finding's pin, the standard, the input of a valid
 *  determination, the act's event and its signer.
 *  @typedef {{ w: World, proj: string, ev: Evidence, pin: string | null, std: string, input: (over?: Over) => SceneInput,
 *    act: string, signer: string }} Scene */
/** A date as events takes one written out: its value, precision and zone. @typedef {{ value: string, precision: string, zone: string }} DateGiven */
/** A participant of an event as `event` takes one. @typedef {{ entityId: string, role: string }} Participant */
/** A case document's role, as `caseDoc` writes it. @typedef {{ target: string, version_sha: string | null, edition?: number, role?: string }} CaseRole */
/** A case document's strength row, as `caseDoc` writes it. @typedef {{ target: string, axis: string, grade: string, state?: string }} CaseStrength */
/** A leg of an inquiry as `inquiryMd` writes it (inquiry's grammar).
 *  @typedef {{ target: string, role?: string, grade?: string, grade_axis?: string, grade_source?: string, content_id?: string }} Leg */
/** What `inquiryMd` takes: the question, the legs, the states, the disposition and lines added to the frontmatter.
 *  @typedef {{ question?: string, legs?: Leg[], state?: string, prior?: string, disposition?: string, extra?: string[] }} InquiryOpts */
/** A calculation the stand-in holds: its answer as read answers it, and the viewers it is withheld from.
 *  @typedef {{ answer: { [member: string]: unknown }, hiddenFrom?: string[] }} HeldCalc */
/** The stand-in's lapse reads, as the test sets them. @typedef {{ sources: { source: string }[], accepted: unknown, marks: unknown[], fail: boolean }} Lapse */
/** A finding the case-import stand-in holds under "ref|edition". @typedef {{ [member: string]: unknown }} HeldFinding */
/** A publisher move as the stand-in records it (accepted-work R8's shape).
 *  @typedef {{ move: string, import: string, group: string, case: string, kind: string, edition: number | string, seq: number, date: string,
 *    at: string, what_changed: string | null, reason: string | null, key_listed: boolean, taken_back: TakenBack }} Move */
/** What a move says of its taking back: none, the move taken back, or its seq and date. @typedef {string | { seq: number, date: string } | null} TakenBack */
/** An import's edition facts as the stand-in holds them under "import|edition". @typedef {{ group_fields?: { [member: string]: unknown } | null, [member: string]: unknown }} HeldEdition */
/** The imports the case-import stand-in holds, and how it fails.
 *  @typedef {{ findings: Map<string, HeldFinding>, moves: Move[], editions: Map<string, HeldEdition>, hiddenFrom: string[], fail: boolean,
 *    caseFail: boolean, caseReads: (string | null)[] }} Imports */
/** A world: the host, the real modules over it, the stand-ins the test controls, and the test's ways to record what a
 *  test needs. @typedef {ReturnType<typeof world>} World */

/* case-import's real answer for an import it does not hold (its R4), from its published fixture: a store with no import. */
const noImport = (await importedWorld({ imports: [] })).ci;

/** The SHA-256 of `s` (a text read as UTF-8, or bytes), lowercase hex. @param {string | Uint8Array} s @returns {string} */
export const sha = (s) => createHash("sha256").update(typeof s === "string" ? Buffer.from(s, "utf8") : s).digest("hex");
/** A value bound to a statement's `?`: a boolean as 1 or 0, undefined as null, any other as handed (SQLite judges it).
 *  @param {unknown} v @returns {unknown} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);
/** A value read as it is, its kind left unstated where stating it would be refused only until a provider states its own
 *  code, or until a test changes at run time (ARCH: a conversion leaves unstated what a provider cannot yet take). @param v */
export const unstated = (v) => v;

/* The plane's shape (K316, K313): workerd's `sql.exec` answers a cursor (iterable once, `toArray()`, `one()`), not an
   array, so `[0]` or `.length` of it is undefined; and it refuses a LIKE or GLOB pattern over 50 bytes ("LIKE or GLOB
   pattern too complex"), which node:sqlite does not. This storage answers as workerd does, so code that indexes a
   cursor or writes a long pattern fails here as it would in the Durable Object. */
export const WORKERD_PATTERN_CAP = 50;
/** A cursor over `rows`, as workerd's `sql.exec` answers one: iterable once, `toArray()` the rest, `one()` the only row.
 *  @param {Row[]} rows @returns {Cursor} */
export function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      const value = i < rows.length ? rows[i++] : undefined;
      return value !== undefined ? { done: false, value } : { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const [only] = rest;
      if (rest.length !== 1 || only === undefined) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return only;
    },
  };
  return c;
}

/** A Durable Object's storage over a fresh in-memory node:sqlite database, answering as workerd's does. @returns {Storage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {Sql} */
  const sql = {
    exec(q, ...args) {
      const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => m[1].replace(/''/g, "'"));
      if (literal.some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP)) throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      /* SQLite judges each binding itself, refusing one it cannot store; the fixture's own tables hold no blob */
      const bound = /** @type {Bindable[]} each binding as handed, for SQLite to judge */ (args.map(bind));
      return cursor(st.columns().length ? /** @type {Row[]} the fixture's own rows, which hold no blob */ (st.all(...bound).map((r) => ({ ...r }))) : (st.run(...bound), []));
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
export const MACHINE = "class:daemon";
/** The one run `ai-runs`' stand-in gate answers as running (contradiction R13). */
export const RUN = "RUN-2026-0001";
export const NOW = "2026-09-28T01:00:00Z";
/** An armored SSH signature, the `n`th. @param {number} [n] @returns {string} */
export const SIG = (n = 1) => `-----BEGIN SSH SIGNATURE-----\nsig${n}\n-----END SSH SIGNATURE-----`;
export const KEY = "AAAAC3NzaC1lZDI1NTE5AAAAIKEY";
/** A text layer's chain, unscoped. @type {ChainStep[]} */
export const LAYER = [{ step: "layer", tier: 1, container: "pdf", cap: null, measured_by: null, calibration: null }];
/** A text unit of one page, as extraction's index holds it. @param {number} page @param {string} text
 *  @param {boolean} [truncated] @returns {Unit} */
export const U = (page, text, truncated = false) =>
  ({ extent: canonicalExtent({ kind: "pdf-page", page }), ref: `page ${page + 1}`, text, truncated });

/* The column inquiry writes on record-core's `bundles` (its R40), which the store's additive list creates today. The
   basis count and the superseded-by index are in inquiry's own table since T18 (its R36), which its `migrate()` makes. */
const BUNDLE_COLUMNS = ["inquiry_subject_entity TEXT"];
/* The columns of extraction's tables that inquiry, content and connections join. */
const EXTRACTION_JOINED = [
  `CREATE TABLE readings (capture_sha TEXT PRIMARY KEY, bundle_id TEXT NOT NULL, content_type TEXT, reading TEXT,
     at TEXT, capture_format TEXT)`,
  `CREATE TABLE reading_refs (capture_sha TEXT NOT NULL, bundle_id TEXT NOT NULL, ref TEXT NOT NULL, ref_kind TEXT,
     ref_key TEXT, label TEXT, pos_kind TEXT, pos TEXT, pos_ref TEXT, occurrence TEXT NOT NULL DEFAULT '',
     seq INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (capture_sha, ref, occurrence))`,
  `CREATE TABLE reading_ref_terms (capture_sha TEXT NOT NULL, bundle_id TEXT NOT NULL, ref TEXT NOT NULL,
     src TEXT NOT NULL, term TEXT NOT NULL, PRIMARY KEY (capture_sha, ref, src, term))`,
  `CREATE TABLE reading_text_source (capture_sha TEXT PRIMARY KEY, bundle_id TEXT NOT NULL,
     transcribed INTEGER NOT NULL DEFAULT 0, terminal_step TEXT, engines TEXT, derivation_cap TEXT,
     steps INTEGER NOT NULL DEFAULT 0, chain TEXT, calibrations TEXT)`,
];

/** The readings extraction would provide: `readings[sha] = {chain, pageCount, …}`, `units[sha] = {units, state}`. */
function readings() {
  /* the reads' capture and bundle are left unstated: content, events and contradiction hand any value as a capture sha
     (`unknown`), and these index the test's maps by it, which only a run-time check could narrow */
  const provider = {
    readingOf: (s) => (r.readings[s] ? { reading: { page_boxes: null }, chain: null, pageCount: null,
      textContainer: null, captureFormat: null, ...r.readings[s] } : null),
    unitsOf: (s) => r.units[s] || { units: [], state: null },
    capturesReadFor: (b) => (r.readFor[b] || []).map((capture_sha) => ({ capture_sha, at: null })),
    onReading: () => ({ ok: true }),
  };
  /** @type {ReadingsHeld & { provider: typeof provider }} */
  const r = { readings: {}, units: {}, readFor: {}, provider };
  return r;
}

/** A world over a fresh storage: the real modules conformance uses, the stand-ins the test controls, conformance itself
 *  (`c`), and the test's ways to record what a test needs. `group` is the producing group the stand-in answers.
 *  @param {{ group?: string }} [opts] */
export function world({ group = "test-group" } = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  for (const c of BUNDLE_COLUMNS) st.db.exec(`ALTER TABLE bundles ADD COLUMN ${c}`);
  for (const t of EXTRACTION_JOINED) st.db.exec(t);
  const clock = { now: NOW };
  const now = () => clock.now;
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  /* membership keys its instance by the storage, so the host is written in place: the same storage, the same instance */
  const membership = membershipOf({ storage: st }, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now });
  promotion.registerFact("producingGroup", "instance-setup", () => group);
  const ex = readings();
  const content = contentOf(host, { record, membership, extraction: ex.provider, now });
  unstated(content.provenance).migrate();
  content.migrate();
  const k = inquiryOf(host, { record, membership, promotion, content, now,
                              retrieval: unstated({ selectionResolve: noSelection().selectionResolve }) });
  k.migrate();
  k.entities.migrate();
  k.connections.migrate();
  /* strength's factory does not reach inquiry itself (reported, CONFORMANCE #1): it is given the reads it walks. */
  const strength = strengthOf(host, { record, membership, now,
    inquiry: { basisFor: (id, o) => k.basisFor(id, o), earned: (e, t) => k.earned(e, t), legCapped,
               subjectEntityOf: (id) => k.subjectEntityOf(id) } });
  /* the registry and the world's events, the real modules on this host (layer 5); the view gives events its zone */
  const entities = k.entities;
  const view = { time_zone: { value: "UTC" } };
  const events = eventsOf(host, { record, membership, content, extraction: unstated(ex.provider), provenance: unstated(content.provenance),
                                  entities, readHooks: {}, view: () => view, now });
  events.migrate();
  /** @type {Reevaluation} */
  const reevaluation = reevaluationOf(host, { record, membership, promotion, inquiry: k, content, strength, now });
  reevaluation.basisVersions.migrate();
  /* publication's instance is left unstated: its methods state no kinds yet, so the arguments below would be refused */
  const publication = publicationOf(host, { record, membership, promotion, inquiry: k, now });
  const standards = standardsOf(host, { record, membership, promotion, content, now });
  standards.migrate();
  /* basis-versions as contradiction reads it (its R16–R19, R22, R37, R41): no project draws on an inquiry here, and its
     no-project conclude writes the question's conclusion through promotion, as that module does. */
  let n = 0;
  const bv = {
    projectsDrawingOn() {
      /** @type {ProjectsDrawing} */
      const out = []; out.bound = 32; out.truncated = false; return out;
    },
    conclusionOf: () => null,
    projectQuestions: () => ({ items: [], cursor: null }),
    /** @param {ConcludeGiven} args */
    conclude(args) {
      const head = unstated(record.head(args.target));
      const text = unstated(record.readFile(args.target, "bundle.md")).text
        .replace(/^current_state: .*$/m, "current_state: concluded")
        .replace(/^prior_state: .*$/m, `prior_state: ${head.currentState}`)
        .replace(/\n---\n/, `\nconclusion: "${args.conclusion}"\nfalsifier: "${args.falsifier || "a record showing otherwise"}"\n---\n`);
      const r = promotion.promote({ bundleId: args.target, base: head.bundleSha, snapKey: `conclude${++n}`,
        author: args.author, files: [{ path: "bundle.md", text }], meta: { object_type: "inquiry" } });
      /* basis-versions' answer to the concluded question, from its published fixture (K4990); the write above is this stand-in's */
      return r.ok ? concludeAct({ kind: "concluded", target: args.target }) : r;
    },
  };
  const contradiction = contradictionOf(host, { record, membership, promotion, basisVersions: unstated(bv), entities: unstated({}),
    extraction: unstated({ readingOf: (s) => ex.provider.readingOf(s) }), inquiry: inquiryServices(host), now });
  contradiction.migrate();
  /* ai-runs' gate, standing in: the one run `RUN` is running, and anyone may propose under it. */
  contradiction.registerRunGate("test", (id) => (id === RUN ? /** @type {RunGateAnswer} */ ({ found: true, running: true, refusal: null })
                                                            : /** @type {RunGateAnswer} */ ({ found: false, running: false, refusal: null })));
  /* the bridge, standing in for instance-setup R50: "role|body" → the office entity seeded for it */
  /** @type {Map<string, string>} */
  const offices = new Map();
  /* calculations' read (its R8–R10), standing in: `calcs[id] = {answer, hiddenFrom?}`, `answer` the stored calculation
     as read answers it; absent and withheld alike `{ok: true, found: false, calc_id}` */
  /** @type {Map<string | null, HeldCalc>} */
  const calcs = new Map();
  /* every call of the stand-in's read is counted (R30: a refused act reads no calculation) */
  const calcReads = { n: 0 };
  const calculations = {
    /** @param {{ calcId?: string | null, viewer?: string | null }} [args] */
    async read({ calcId = null, viewer = null } = {}) {
      calcReads.n++;
      const c = calcs.get(calcId);
      if (!c || !viewer || (c.hiddenFrom || []).includes(viewer)) return { ok: true, found: false, calc_id: calcId };
      return { ok: true, found: true, calc_id: calcId, ...structuredClone(c.answer) };
    },
  };
  /* case-carriage's three lapse reads (its R4, R5, R13), and from T46 the same three over the interval since the check
     (its R19–R21, which case-check R2 latches through), standing in: none lapsed unless the test says so */
  /** @type {Lapse} */
  const lapse = { sources: [], accepted: null, marks: [], fail: false };
  const sourcesLapsed = () => { if (lapse.fail) throw new Error("the sources read failed"); return lapse.sources; };
  const caseCarriage = {
    sourcesLapsed, acceptedWorkLapsed: () => lapse.accepted, marksLapsed: () => lapse.marks,
    sourcesLapsedSince: () => sourcesLapsed(), acceptedWorkLapsedSince: () => lapse.accepted,
    marksLapsedSince: () => lapse.marks,
  };
  /* case-authoring's pre-flight and preparation (its R34, R14), standing in: every case is ready; the preparation is a
     case document of the named case and edition, stored through publication's R21 */
  const caseAuthoring = {
    publishPreflight: () => ({ ready: true, first: null, blockers: [] }),
    /** @param {CaseGiven} a */
    publishCase: (a) => {
      const caseId = a.caseId, edition = a.edition ?? 1;
      const roles = (a.targets || []).map((t) => ({ target: t, version_sha: unstated(record.head(t)).bundleSha, edition, role: "load_bearing" }));
      const text = caseDoc(caseId, edition, { project: a.project, roles });
      const st = publication.storeCaseDocument({ case: caseId, edition, text, author: a.author ?? V("olive"), at: NOW });
      if (!st.ok) return st;
      return { ok: true, caseId, edition, project: a.project,
               findings: roles.map((r) => ({ target: r.target, bundleSha: r.version_sha, role: r.role })), caseDocument: text };
    },
    calculationsAtPublication: async () => null,
  };
  /** @type {CaseCheck} */
  /* publication and the case-authoring stand-in are left unstated: case-check states it hands `hasCaseStanding` a row,
     which publication's stated parameter does not take, and the stand-in reads the named fields of what it is handed */
  const caseCheck = caseCheckOf(host, { record, publication: unstated(publication), caseAuthoring: unstated(caseAuthoring),
                                        caseCarriage, now });
  /* case-import's R16 functions and R4 read, standing in, over `imports`: `findings` keyed "ref|edition" → {group,
     case, pair, acceptance}; `moves` the publisher moves as accepted-work R8 answers them; `editions` keyed
     "import|edition" → the importedCase edition's facts; `fail` makes every read throw (unreadable) */
  /** @type {Imports} */
  const imports = { findings: new Map(), moves: [], editions: new Map(), hiddenFrom: [], fail: false, caseFail: false,
                    caseReads: [] };
  const acceptedWork = acceptedWorkOf(host, { record, promotion });
  acceptedWork.registerAcceptedWork("case-import", {
    /** @param {{ ref: string, edition: number, viewer?: string | null }} args */
    finding: ({ ref, edition, viewer }) => {
      if (imports.fail) throw new Error("the import could not be read");
      if (viewer && imports.hiddenFrom.includes(viewer)) return null;
      const f = imports.findings.get(`${ref}|${edition}`);
      return f ? { ref, edition, ...structuredClone(f) } : null;
    },
    openFlags: () => ({ flags: [], complete: true }),
    withdrawals: () => ({ withdrawals: [], cursor: null }),
    /** @param {{ after?: string | null, limit?: number }} [args] */
    moves: ({ after = null, limit = 200 } = {}) => {
      if (imports.fail) throw new Error("the moves could not be read");
      const from = after ? imports.moves.findIndex((m) => m.move === after) + 1 : 0;
      const page = imports.moves.slice(from, from + limit);
      return { moves: structuredClone(page), cursor: from + limit < imports.moves.length ? page[page.length - 1].move : null };
    },
  });
  /* importedCase as case-import R4 states it (T46): a viewer who is not an active member (one never sent included) is
     answered as if no import exists; an edition answers `group_fields` (R34's keys and `read_at`) or `group_fields:
     null` with its note. `editions` "import|edition" → `{group_fields?, ...}` as the edition answers; `caseFail` makes
     the read throw; `caseReads` lists each read's viewer. */
  const caseImport = {
    /** @param {{ import: string, edition: number, viewer?: string | null }} args */
    importedCase: ({ import: imp, edition, viewer = null }) => {
      imports.caseReads.push(viewer);
      if (imports.caseFail) throw new Error("the import could not be read");
      const m = typeof viewer === "string" && viewer.startsWith("member:") ? viewer.slice(7) : null;
      const active = m && st.sql.exec(`SELECT status FROM members WHERE member_id=?`, m).toArray()[0]?.status === "active";
      const e = active ? imports.editions.get(`${imp}|${edition}`) : null;
      if (!e) return noImport.importedCase({ import: imp, edition, viewer });
      const gf = e.group_fields === undefined ? null : e.group_fields;
      return { ok: true, import: imp, edition: { edition, imported_at: NOW, imported_by: "olive", ...e, group_fields: gf,
                                                 ...(gf === null ? { group_fields_note: "not recorded at import" } : {}) } };
    },
  };
  /** @type {Conformance} */
  const c = conformanceOf(host, { record, membership, promotion, content, inquiry: k, strength, reevaluation,
                                  publication, standards, contradiction, events, entities, calculations: unstated(calculations), now,
                                  caseCheck, acceptedWork, caseImport: unstated(caseImport),
                                  officeEntityOf: (/** @type {{ role: string, body: string }} */ { role, body }) => offices.get(`${role}|${body}`) ?? null });
  const w = {
    st, host, record, membership, promotion, content, k, strength, reevaluation, publication, standards, contradiction, c,
    clock, ex, entities, events, offices, view, calcs, calcReads, caseCheck, acceptedWork, lapse, imports,
    /** The first row `q` reads, or null. @param {string} q @param {...unknown} a @returns {Row | null} */
    row: (q, ...a) => st.sql.exec(q, ...a).toArray()[0] ?? null,
    /** Every row `q` reads. @param {string} q @param {...unknown} a @returns {Row[]} */
    rows: (q, ...a) => st.sql.exec(q, ...a).toArray(),
    /** The rows table `t` holds. @param {string} t */
    count: (t) => st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n,
    /** Each table's rows as JSON text, by name (only `tables`, when given).
     *  @param {readonly unknown[] | null} [tables] @returns {{ [table: string]: string }} */
    snapshot(tables = null) {
      /** @type {{ [table: string]: string }} */
      const out = {};
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        if (!tables || tables.includes(name)) out[String(name)] = JSON.stringify(st.sql.exec(`SELECT * FROM "${name}"`).toArray());
      return out;
    },
    /** An op, as the plane's op map runs it: `query` the control plane's search params, `body` its JSON.
     *  @param {string} name @param {{ [param: string]: unknown }} [query] @param {unknown} [body] */
    op(name, query = {}, body = null) {
      const url = new URL(`http://do/${name}`);
      for (const [key, v] of Object.entries(query)) if (v != null) url.searchParams.set(key, String(v));
      /* the ops read only the URL's search params, written in place */
      return conformanceOps(c, { searchParams: url.searchParams }, body)[name]();
    },
    /** A member `id` of the instance. @param {string} id
     *  @param {{ role?: string, handle?: string, cover?: string, status?: string }} [opts] */
    member(id, { role = "member", handle = `h_${id}`, cover = `Cover ${id}`, status = "active" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, ?, '["contribute"]', 't', 't')`, id, cover, handle, role, status);
    },
    /** A project `title` owned by `owner`, made through promotion. Answers its id.
     *  @param {string} title @param {string} owner @param {{ visibility?: string | null }} [opts] @returns {string} */
    project(title, owner, { visibility = null } = {}) {
      const res = promotion.promote({ base: null, snapKey: `k${++n}`, author: V(owner), ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title) }], meta: { object_type: "project" },
        ...(visibility ? { visibility } : {}) });
      if (!res.ok) throw new Error(`fixture project refused: ${JSON.stringify(res).slice(0, 400)}`);
      return res.bundleId;
    },
    /** A participant `member` of `project`, invited by its owner and joined.
     *  @param {string} project @param {string} owner @param {string} member */
    join(project, owner, member) {
      const inv = membership.projectInvite({ projectId: project, handle: `h_${member}`, by: owner, viewer: V(owner) });
      if (inv && inv.ok === false) throw new Error(`fixture invite refused: ${JSON.stringify(inv)}`);
      const j = membership.projectJoin({ projectId: project, by: member, viewer: V(member) });
      if (j && j.ok === false) throw new Error(`fixture join refused: ${JSON.stringify(j)}`);
    },
    /** A capture `name` holding `text`. @param {string} name @param {string} [text] @returns {Cap} */
    cap: (name, text = `bytes of ${name}`) => ({ path: `snapshots/${name}.txt`, text, sha: sha(text) }),
    /** A document (information bundle) holding `captures` (default: one of its own), registered in that order.
     *  @param {string} id @param {Cap[] | null} [captures] @returns {Cap[]} */
    doc(id, captures = null) {
      const caps = captures || [w.cap(`${id}-0`, `the text of ${id}`)];
      const files = [{ path: "bundle.md", text: infoMd(id) }];
      for (const x of caps) files.push({ path: x.path, text: x.text });
      files.push({ path: "data/provenance.json", text: JSON.stringify({ documents: caps.map((x) => provDoc(x)) }, null, 2) });
      const res = promotion.promote({ bundleId: id, base: null, snapKey: `k${++n}`, author: V("alice"), files,
        meta: { object_type: "information" },
        register: caps.map((x) => ({ sha256: x.sha, path: x.path, encoding: "utf8", bytes: Buffer.byteLength(x.text) })) });
      if (!res.ok) throw new Error(`fixture doc refused: ${JSON.stringify(res).slice(0, 400)}`);
      return caps;
    },
    /** A capture read, with its text units.
     *  @param {string} capSha @param {GivenUnit[] | null} [units] @param {{ pageCount?: number, state?: string }} [opts] */
    read(capSha, units = null, { pageCount = 3, state = "whole" } = {}) {
      ex.readings[capSha] = { chain: LAYER, pageCount };
      if (units) ex.units[capSha] = { units: units.map((u, i) => ({ extent: u.extent, ref: u.ref ?? `u${i}`, text: u.text,
                                                                      truncated: !!u.truncated })), state };
    },
    /** A capture retrieved from `address` at `retrieved`. @param {string} capSha @param {string} address @param {string} retrieved */
    at(capSha, address, retrieved) {
      unstated(content.provenance).recordReceipt({ address: `https://${address}`, addressNorm: address, captureSha: capSha, retrieved });
    },
    /** A passage of a capture, minted as content. Answers its content id.
     *  @param {string} bundleId @param {string} capSha @param {{ kind: string, page: number }} [extent] @returns {string} */
    passage(bundleId, capSha, extent = { kind: "pdf-page", page: 1 }) {
      const m = content.mint({ bundleId, captureSha: capSha, extent, mintedBy: V("bo") });
      if (!m.ok) throw new Error(`fixture passage refused: ${JSON.stringify(m).slice(0, 300)}`);
      return m.content_id;
    },
    /** A document with one read capture and one minted passage of it: `{doc, cap, content}`. With `doctype` or
     *  `date`, its reader states them (extraction's `readings` row and its reading's top-level `date`).
     *  @param {string} id @param {string} [text] @param {{ doctype?: string | null, date?: string | null }} [opts] @returns {Evidence} */
    evidence(id, text = `the text of ${id}`, { doctype = null, date = null } = {}) {
      const cp = w.cap(`${id}-0`, text);
      w.doc(id, [cp]);
      w.read(cp.sha, [U(0, "page one"), U(1, text)]);
      if (doctype || date) {
        ex.readings[cp.sha].reading = { page_boxes: null, ...(date ? { date } : /** @type {{ date?: string }} */ ({})) };
        st.sql.exec(`INSERT OR REPLACE INTO readings (capture_sha, bundle_id, content_type, reading) VALUES (?,?,?,?)`,
                    cp.sha, id, doctype, JSON.stringify({ content_type: doctype, ...(date ? { date } : {}) }));
      }
      /** @type {Evidence} */
      const out = { doc: id, cap: cp, content: w.passage(id, cp.sha) };
      /* the reader's date is also the document's own as events holds it (a dated fact, its R1), which contradiction's
         own dates read (its K4; K1610) */
      if (date) out.dated = w.dated(out, date);
      return out;
    },
    /** A document's own date, `value`, as events holds it: a member's dated fact at the evidence's passage (its R1).
     *  Answers its id. @param {Evidence} ev @param {string | DateGiven} value @param {{ kind?: string }} [opts] @returns {string} */
    dated(ev, value, { kind = "issued" } = {}) {
      const r = events.recordDatedFact({ captureSha: ev.cap.sha, extent: { kind: "pdf-page", page: 1 }, kind, value,
                                         method: "a member's reading of the document", by: V("alice") });
      if (!r.ok) throw new Error(`fixture dated fact refused: ${JSON.stringify(r).slice(0, 300)}`);
      return r.dated_fact.dated_fact_id;
    },
    /** An entity of the registry (`office`, `person`, …), declared by a member. Answers its id.
     *  @param {string} kind @param {string} label @param {string} [sector] @returns {string} */
    entity(kind, label, sector = undefined) {
      const r = entities.createEntity({ kind, label, note: `The ${kind} ${label}, registered for the test.`,
                                        declaredBy: V("olive"),
                                        ...(sector ? /** @type {CreateEntityArgs} */ ({ sector }) : /** @type {CreateEntityArgs} */ ({})) });
      if (!r.ok) throw new Error(`fixture entity refused: ${JSON.stringify(r).slice(0, 300)}`);
      return unstated(r.entity_id);
    },
    /** An event the record attests: by `ev`'s dated fact at `date` (or its passage, undated, when `date` is null), with
     *  `participants` `[{entityId, role}]` stated by the same attestation. Answers its id.
     *  @param {Evidence} ev @param {{ kind?: string, date?: string | DateGiven | null, participants?: Participant[], by?: string }} [opts]
     *  @returns {string} */
    event(ev, { kind = "order", date = "2026-03-02", participants = [], by = V("olive") } = {}) {
      const attestation = date ? { datedFactId: w.dated(ev, date) }
                               : { captureSha: ev.cap.sha, extent: { kind: "pdf-page", page: 1 } };
      const r = events.createEvent({ kind, attestations: [attestation],
                                     participants: participants.map((p) => ({ ...p, attestation: 0 })), by });
      if (!r.ok) throw new Error(`fixture event refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.event_id;
    },
    /** A contradiction taken up as a question (contradiction R35): two passages, one a rule and one an act, legs of one
     *  inquiry that supports with the first and cuts against with the second (K1); the pair proposed `record` under the
     *  run (a duty), then taken up by `by` framed around side `a`. Answers `{inquiry, candidate, rule, act, sides}`,
     *  `sides` the candidate's own `a` and `b` as contradiction shows them.
     *  @param {{ by?: string, question?: string }} [opts] */
    contradicted({ by = V("olive"), question = "Did the closure follow the notice rule?" } = {}) {
      const tag = String(++n).padStart(4, "0");
      const rule = w.evidence(`INFO-2026-${tag}-rule`, "thirty days' public notice is required before a closure",
                              { doctype: "ordinance", date: "2020-01-01" });
      const act = w.evidence(`INFO-2026-${tag}-act`, "the playground was closed on 2 March with no notice",
                             { doctype: "minutes", date: "2026-03-02" });
      const holder = `INQ-2026-${tag}-tension`;
      w.inquiry(holder, { legs: [{ target: rule.doc, role: "supports", content_id: rule.content },
                                 { target: act.doc, role: "cuts_against", content_id: act.content }] });
      const pair = unstated(contradiction.pairs({ key: "K1", viewer: MACHINE })).pairs
        .find((p) => p.a.inquiry === holder && p.b.inquiry === holder);
      if (!pair) throw new Error(`fixture: no K1 pair formed over ${holder}`);
      const pr = contradiction.propose({ run: RUN, proposedBy: MACHINE, viewer: MACHINE, caller: MACHINE,
        proposals: [{ key: "K1", a: pair.a, b: pair.b, label: "record", reason: "the rule and the act disagree" }] });
      if (!pr.ok) throw new Error(`fixture propose refused: ${JSON.stringify(pr).slice(0, 400)}`);
      const candidate = pr.candidates[0].candidate;
      const up = contradiction.takeUp({ candidate, question, frame: "a", viewer: by, author: by });
      if (!up.ok) throw new Error(`fixture take-up refused: ${JSON.stringify(up).slice(0, 400)}`);
      /* the candidate's own sides, `a` and `b` as contradiction orders them (its R15) and shows them (its R25) */
      const shown = contradiction.candidatesFor({ on: { candidate }, viewer: MACHINE }).candidates[0];
      return { inquiry: up.inquiry, candidate, rule, act, sides: unstated({ a: shown.a, b: shown.b }) };
    },
    /** An inquiry through promotion (so inquiry's check and projection run); `legs` as inquiry's grammar.
     *  @param {string} id @param {InquiryOpts} [opts] */
    inquiry(id, opts = {}) {
      const res = w.promote(id, inquiryMd(id, opts));
      if (!res.ok) throw new Error(`fixture inquiry refused: ${JSON.stringify(res).slice(0, 600)}`);
      return res;
    },
    /** A bundle `id` of `type` promoted with `text` as its bundle.md, on its current head.
     *  @param {string} id @param {string} text @param {string} [type] */
    promote(id, text, type = "inquiry") {
      const head = record.head(id);
      return promotion.promote({ bundleId: id, base: head ? head.bundleSha : null, snapKey: `k${++n}`,
        author: V("alice"), files: [{ path: "bundle.md", text }], meta: { object_type: type } });
    },
    /** The bundle's current sha, or null. @param {string} id @returns {string | null} */
    head: (id) => record.head(id)?.bundleSha ?? null,
    /** The bundle's bundle.md text, or null. @param {string} id @returns {string | null} */
    text: (id) => { const f = record.readFile(id, "bundle.md"); return (f && "text" in f ? f.text : undefined) ?? null; },
    /** The bundle's frontmatter, or null. @param {string} id */
    fm: (id) => { const t = w.text(id); return t ? unstated(parseFrontmatter(t).data) : null; },
    /** A finding published in a ratified edition of `caseId` owned by `project`, its pin the finding's current sha, with
     *  its frozen pair `strength` (rows `{axis, grade}`), through publication's R21 and R22 as case-authoring and
     *  ratification call them. Answers the pin.
     *  @param {string} finding @param {string} project
     *  @param {{ caseId?: string, edition?: number, role?: string, strength?: { axis: string, grade: string }[] }} [opts]
     *  @returns {string | null} */
    publish(finding, project, { caseId = "CASE-2026-0001", edition = 1, role = "load_bearing",
                                strength = [{ axis: "capture", grade: "B" }, { axis: "connection", grade: "C" }] } = {}) {
      const pin = w.head(finding);
      const roles = [{ target: finding, version_sha: pin, edition, role }];
      const text = caseDoc(caseId, edition, { project, roles,
                                              strength: strength.map((s) => ({ target: finding, ...s })) });
      const prep = publication.storeCaseDocument({ case: caseId, edition, text, author: V("olive"), at: NOW });
      if (!prep.ok) throw new Error(`fixture prepare refused: ${JSON.stringify(prep)}`);
      const sc = record.transact(() => publication.commitCaseEdition({ case: caseId, edition, project,
        scope: "The question.", completeness: { statement: "It leaves out the minutes.", author: V("olive") },
        biasAcknowledgement: "none declared", bar: null,
        roster: [{ bundle_id: finding, version_sha: pin, role }], sigArmored: SIG(edition), attestorKey: KEY,
        attestorMember: "olive", gateVersion: "plane-gate/test", deliveredBy: V("olive"), at: NOW }));
      if (!sc.ok) throw new Error(`fixture case edition refused: ${JSON.stringify(sc)}`);
      const sf = record.transact(() => publication.commitEdition({ bundleId: finding, bundleSha: unstated(pin), edition: undefined,
        title: `Finding ${finding}`, completeness: null, strength: null, memberCarriesBlocks: false, group: "test-group",
        edges: [], shas: [{ sha256: unstated(pin), path: "bundle.md", kind: "bundle", bytes: 10 }], attestorKey: KEY,
        attestorMember: "olive", gateVersion: "plane-gate/test", sigArmored: SIG(90 + edition), deliveredBy: V("olive"),
        at: NOW }));
      if (!sf.ok) throw new Error(`fixture finding edition refused: ${JSON.stringify(sf)}`);
      const { items } = publication.publishedEditionsOf({ finding, project });
      if (!items || !items.some((i) => i.case === caseId && i.edition === edition))
        throw new Error(`fixture publish: ${finding} is not in ${caseId} edition ${edition}: ${JSON.stringify(items)}`);
      return pin;
    },
    /** A case of `project` naming `findings` (an id or a list), checked for publication and held unsigned (case-check
     *  R1), at `caseId` edition `edition`. Answers the check as case-check answers it.
     *  @param {string | string[]} findings @param {string} project @param {{ caseId?: string, edition?: number }} [opts] */
    hold(findings, project, { caseId = "CASE-2026-0101", edition = 1 } = {}) {
      const r = caseCheck.checkAndHold({ caseId, edition, project, targets: /** @type {string[]} */ ([]).concat(findings), author: V("olive"),
                                         viewer: V("olive") });
      if (!r.ok) throw new Error(`fixture hold refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r;
    },
    /** Another group's finding `finding` of import `imp` at `edition`, held by the stand-in and accepted by this group
     *  (unless `accepted: false`). Answers its ref.
     *  @param {string} imp @param {string} finding
     *  @param {{ edition?: number, group?: string, caseId?: string, accepted?: boolean, pair?: { [axis: string]: { state: string, grade?: string } } }} [opts]
     *  @returns {string} */
    accept(imp, finding, { edition = 1, group = "Hayward Parents", caseId = "CASE-2026-0900", accepted = true,
                           pair = { capture: { state: "graded", grade: "B" }, connection: { state: "graded", grade: "C" } } } = {}) {
      const ref = `imported:${imp}/${finding}`;
      imports.findings.set(`${ref}|${edition}`, { import: imp, group, case: caseId, edition, finding, pair,
        acceptance: accepted ? { by: "olive", at: "2026-09-20T00:00:00Z", reason: "checked", checked: [], gaps: [] } : null });
      return ref;
    },
    /** A publisher move recorded by the stand-in (accepted-work R8's shape).
     *  @param {string} imp
     *  @param {{ kind?: string, edition?: number | string, at?: string, date?: string, caseId?: string, taken_back?: TakenBack }} [opts]
     *  @returns {Move} */
    move(imp, { kind = "withdrawal", edition = 1, at = "2026-10-01T00:00:00Z", date = "2026-09-30", caseId = "CASE-2026-0900",
                taken_back = null } = {}) {
      const m = { move: `MOVE-${imports.moves.length + 1}`, import: imp, group: "Hayward Parents", case: caseId, kind, edition,
                  seq: imports.moves.length + 1, date, at, what_changed: kind === "edition" ? "revised" : null,
                  reason: kind === "withdrawal" ? "withdrawn" : null, key_listed: true, taken_back };
      imports.moves.push(m);
      return m;
    },
    /** A standard held by `standards`, declared by a member through its R1 with the declarer's `reason` (DEC-88), its
     *  text a passage of its own document. Answers its id.
     *  @param {string} cite
     *  @param {{ kind?: string, issuer?: string, period?: { from: string | null, to: string | null }, supersedes?: string,
     *    author?: string, text?: string | null, reason?: string }} [opts] */
    standard(cite, { kind = "ordinance", issuer = "Parks Department", period = { from: "2020-01-01", to: null },
                     supersedes = undefined, author = V("olive"), text = null,
                     reason = "The group holds the parks department to this rule." } = {}) {
      const t = text || w.evidence(`INFO-2026-${String(900 + ++n).padStart(4, "0")}-text`).content;
      const r = standards.standardDeclare({ cite, kind, issuer, text: [t], period, reason,
                                            ...(supersedes ? { supersedes } : {}), author, viewer: author });
      if (!r.ok) throw new Error(`fixture standard refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.id;
    },
  };
  return w;
}

/** A case document (`bio-case-document/6`, the one format publication commits, its R58): the facts publication reads
 *  from it, with `/6`'s `method:` block and its `materials:` and `material_attestations:` blocks (case-grammar R11,
 *  R12). No finding of these scenes rests on a material, so both blocks are empty, written as case-grammar's
 *  `materialsLines([])` and `materialAttestationLines([])` write them (`case-grammar` is not in conformance's uses,
 *  so its builders are not imported here). */
/** @param {string} caseId @param {number} edition
 *  @param {{ project?: string, roles?: CaseRole[], strength?: CaseStrength[] }} [opts] @returns {string} */
export function caseDoc(caseId, edition, { project, roles = [], strength = [] } = {}) {
  return ["---", "format: bio-case-document/6", `case_id: ${caseId}`, `case_edition: ${edition}`, `case_project: ${project}`,
    "case_roles:", ...roles.flatMap((r) => [`  - target: ${r.target}`, `    version_sha: ${r.version_sha}`,
      `    edition: ${r.edition ?? 1}`, `    role: ${r.role ?? "load_bearing"}`]),
    "case_findings:", ...roles.map((r) => `  - ${r.target}`),
    ...(strength.length ? ["case_strength:", ...strength.flatMap((s) => [`  - target: ${s.target}`, `    axis: ${s.axis}`,
      `    state: ${s.state ?? "graded"}`, `    grade: ${s.grade}`])] : ["case_strength: []"]),
    "completeness:", "  author: member:olive", `  at: "${NOW}"`, "completeness_excluded: []", "case_citations: []",
    "method:", '  grading: "grading/1"', '  checks: "1.0.0"',
    "materials: []", "material_attestations: []",
    "---", "", "## Scope", "", "The question.", "", "## What This Excludes", "", "Nothing else.", "",
    "## What Was Searched", "", "Everything.", ""].join("\n");
}

/** An inquiry's bundle.md (`inquiry@1`), its basis the `legs`. @param {string} id @param {InquiryOpts} [opts] @returns {string} */
export function inquiryMd(id, { question = `Is ${id} answered?`, legs = [], state = "open", prior = "null",
                               disposition = '""', extra = [] } = {}) {
  const references = [...new Set(legs.map((l) => l.target))].map((t) => ({ target: t, rel: "cites" }));
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "${question}"`,
    `current_state: ${state}`, `prior_state: ${prior}`, `created: "2026-09-27T00:00:00Z"`,
    `last_updated: "2026-09-27T00:00:00Z"`, "group: test-group",
    ...(references.length
      ? ["references:", ...references.flatMap((r) => [`  - target: ${r.target}`, `    rel: ${r.rel}`, "    status: confirmed"])]
      : ["references: []"]),
    "state_history: []", "surfaced_by: human", `disposition_reason: ${disposition}`,
    ...(legs.length ? ["basis:", ...legs.flatMap((l) => [`  - target: ${l.target}`, `    role: ${l.role || "supports"}`,
      ...(l.grade ? [`    grade: ${l.grade}`] : []), ...(l.grade_axis ? [`    grade_axis: ${l.grade_axis}`] : []),
      ...(l.grade_source ? [`    grade_source: ${l.grade_source}`] : []),
      ...(l.content_id ? [`    content_id: ${l.content_id}`] : [])])] : []),
    ...extra,
    "---", "", "## Question", "", question, "", word("conformance.rests"), "", "## Conclusion", "",
    word("conformance.falsify"), "", "## Session Log", "", "## Review Notes", ""].join("\n");
}

/** An information bundle's bundle.md. @param {string} id @returns {string} */
export function infoMd(id) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          "current_state: collected", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** A project's bundle.md. @param {string} title @returns {string} */
export function projMd(title) {
  return ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
          "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
          "references: []", "state_history: []", "---", "", "## Objective", "", "Find out.", ""].join("\n");
}

/** A capture's entry in a document's provenance.json. @param {Cap} x @returns {ProvDoc} */
export function provDoc(x) {
  return {
    file: x.path, locator: `https://example.org/${x.path}`, retrieved: "2026-09-27T00:00:00Z",
    authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
    capture: { method: "acquire", grade: "B", actor_class: "session", sha256: x.sha, encoding: "utf8",
               bytes: Buffer.byteLength(x.text) },
    origin: { kind: "named_request" },
  };
}

/** The scene's finding. */
export const F = "INQ-2026-0001-finding";
export const DOC = "INFO-2026-0001-doc";

/** A project `Parks` owned by olive, with pat joined, quinn a member outside it and ron an administrator; one document
 *  with a minted passage (the act's evidence), a finding resting on it published in the project's ratified case
 *  edition, and a standard in force (a period with both ends). */
/** @param {{ group?: string }} [opts] @returns {Scene} */
export function scene(opts = {}) {
  const w = world(opts);
  for (const m of ["olive", "pat", "quinn"]) w.member(m);
  w.member("ron", { role: "admin" });
  const proj = w.project("Parks", "olive");
  w.member("sam");
  w.join(proj, "olive", "pat");
  const ev = w.evidence(DOC);
  w.inquiry(F, { legs: [{ target: DOC }] });
  const pin = w.publish(F, proj);
  const std = w.standard("Parks Code 12.08.030", { period: { from: "2020-01-01", to: "2030-12-31" } });
  /* the act: the closure order, an event dated 2026-03-02 by the evidence, signed by a person (a participant) */
  const signer = w.entity("person", "Jane Roe");
  const act = w.event(ev, { participants: [{ entityId: signer, role: "signatory" }] });
  /** A valid determination of the scene's act (every field `over` replaces). */
  /** @param {Over} [over] @returns {SceneInput} */
  const input = (over = {}) => ({
    project: proj, author: V("olive"), viewer: V("olive"),
    act: { event: act, actor: { role: "Director of Parks", body: "Parks Department" }, evidence: [ev.content] },
    findings: [F], standards: [{ standard: std, outcome: "noncompliant" }],
    rows: [{ standard: std, requires: "thirty days' public notice before a closure", did: "closed with no notice",
             reading: "diverges", content: [ev.content] }],
    ...over });
  return { w, proj, ev, pin, std, input, act, signer };
}
