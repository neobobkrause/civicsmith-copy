/* consequences over the modules it uses, each the real one (record-core, membership, promotion, provenance, content,
   inquiry, strength, entities, money, calculations, people; entities built on the host directly, K1619), on a real
   SQLite database (node:sqlite) standing
   in for a Durable Object's storage, shaped as workerd's (K316: `sql.exec` answers a cursor; K313: a LIKE or GLOB
   pattern over 50 bytes is refused). Two stand-ins the test controls: `conformance`'s `determinationRead`, answering as
   conformance R9 states it (`outcomes`, `superseded_by`, `live`), gated on the project's sight, so a test states a
   determination's outcomes and supersession directly (filings' and escalation's suites drive the real conformance with
   this module); and the passage text of a content row (content R46 reads it from extraction's units, which this world
   does not index), unless `passages: false` leaves content's own read in place. Every test drives `consequences` at its
   interface. (T45) A third: case-inputs' `carryOutcome` (its R9; case-authoring's R71 before T47), which R22 calls,
   recording each call, so a test reads what was carried; its own suite proves the service, and carry.test.mjs drives
   R22 over the real case-inputs instance too (T47, N908). */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { inquiryOf, legCapped } from "../../../src/inquiry/index.mjs";
import { strengthOf } from "../../../src/strength/index.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { moneyOf } from "../../../src/money/index.mjs";
import { peopleOf } from "../../../src/people/index.mjs";
import { calculationsOf } from "../../../src/calculations/index.mjs";
import { basisVersionsOf } from "../../../src/basis-versions/index.mjs";
import { consequencesModule, Consequences } from "../../../src/consequences/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { noSelection } from "../retrieval/fixtures.mjs";
import { carryOutcome as caseInputsCarryOutcome } from "../case-inputs/fixtures.mjs";
import { rungOf as sourcesRungOf } from "../sources/fixtures.mjs";
/** @import { RecordCore, MintExhausted } from "../../../src/record-core/index.mjs" */
/** @import { Membership, NoSuchProjectRefusal } from "../../../src/membership/index.mjs" */
/** @import { ProvenanceService } from "../../../src/provenance/index.mjs" */
/** @import { Content } from "../../../src/content/index.mjs" */
/** @import { Inquiry } from "../../../src/inquiry/index.mjs" */
/** @import { Strength } from "../../../src/strength/index.mjs" */
/** @import { Entities } from "../../../src/entities/index.mjs" */
/** @import { Money } from "../../../src/money/index.mjs" */
/** @import { Calculations } from "../../../src/calculations/index.mjs" */
/** @import { BasisVersions } from "../../../src/basis-versions/index.mjs" */
/** @import { PromoteAccepted, PromoteIdempotent, Refusal as PromotionRefusal, StepRefusal } from "../../../src/promotion/index.mjs" */
/** @import { Given, GivenList, GivenRecord, Cite, Refusal, ModuleDeps, ConsequencesPromotion, ConformanceReads, CaseInputsReads } from "../../../src/consequences/index.mjs" */

/** A provider's value past the kind this file can state, read as it is: its kind left unstated until the provider
 *  states it (ARCH: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;

/* ---- the fixture's kinds ---- */

/** A value as node:sqlite binds it. @typedef {string | number | bigint | null | Uint8Array} Bindable */
/** A value a column of the fixture's own database holds: none of its tables holds a blob. @typedef {string | number | bigint | null} PlainValue */
/** A row of the fixture's own database, column by column. @typedef {{ readonly [column: string]: PlainValue }} Row */
/** The stand-in's cursor over the rows a statement read, as workerd's `sql.exec` answers one.
 *  @typedef {{ [Symbol.iterator](): Cursor, next(): IteratorResult<Row, undefined>, toArray(): Row[], one(): Row }} Cursor */
/** The stand-in's SQL handle: one statement, its bindings, and the cursor over its rows.
 *  @typedef {{ exec(q: string, ...args: unknown[]): Cursor }} StandInSql */
/** A Durable Object storage stand-in over node:sqlite: its database, its SQL handle, and transactions nesting as
 *  savepoints. @typedef {{ db: DatabaseSync, sql: StandInSql, transactionSync<T>(fn: () => T): T }} StandIn */
/** The host every module of the world is made on: a Durable Object's state, its storage the stand-in.
 *  @typedef {{ storage: StandIn }} Host */
/** One step of a capture's chain. @typedef {{ step: string, tier: number, container: string, cap: number | null,
 *    measured_by: string | null, calibration: string | null }} ChainStep */
/** A capture's reading as the world holds it (`doc`), laid over the defaults when `readingOf` answers it.
 *  @typedef {{ chain?: ChainStep[] | null, pageCount?: number | null, reading?: { page_boxes: null },
 *    textContainer?: string | null, captureFormat?: string | null }} ReadingHeld */
/** A capture's units as a test sets them. @typedef {{ units: GivenRecord[], state: string | null }} UnitsHeld */
/** extraction's reads as the world holds them: each capture's reading and units, keyed by its sha.
 *  @typedef {{ readings: { [captureSha: string]: ReadingHeld }, units: { [captureSha: string]: UnitsHeld } }} ExtractionStore */
/** One standard's outcome of a determination the world holds. @typedef {{ standard: string, outcome: string }} HeldOutcome */
/** The modules `c` is made with: the store's layer-2 modules, each module it reaches, and the stand-ins.
 *  @typedef {ModuleDeps & { record: RecordCore, membership: Membership, promotion: ConsequencesPromotion }} WorldDeps */
/** A determination the stand-in conformance holds (`determination`): its project and outcomes, and what a test lays
 *  on it: what supersedes it, the causes that void it (conformance R33), its act's day and the findings it rests on.
 *  @typedef {{ project: string, outcomes: HeldOutcome[], superseded_by?: string | null, void?: GivenList, when?: string,
 *    findings?: string[], readonly [member: string]: Given }} HeldDetermination */
/** What a test lays on a determination beside its outcomes. @typedef {{ superseded_by?: string | null, void?: GivenList,
 *    when?: string, findings?: string[], readonly [member: string]: Given }} DeterminationExtra */
/** A standing link of a cure a test states (conformance R37), answered as `link` by `curesOf`. @typedef {GivenRecord} CureHeld */
/** One call of the stand-in `carryOutcome` (case-inputs R9), as R22 makes it.
 *  @typedef {{ case: Given, kind: string, text: Given, cites: Cite[], on: Given, by: string | null }} CarryCall */
/** What a world is made with: whether passage texts are read here, the producing group, and the inquiries a test
 *  states superseded (inquiry R16's index), each to what supersedes it.
 *  @typedef {{ passages?: boolean, group?: string, superseded?: Map<string, string[]> | null }} WorldOpts */
/** A member's role. @typedef {{ role?: string }} MemberOpts */
/** A receipt's route and when it was retrieved. @typedef {{ via?: string, retrieved?: string }} ReceiptOpts */
/** The payer and payee the default facts name: entities' ids (`entity`). @typedef {{ from: string | undefined, to: string | undefined }} Parties */
/** A money fact's fields as `fact` takes them, laid over the defaults (one set undefined is left out).
 *  @typedef {{ amount?: string | number, [field: string]: Given }} FactArgs */
/** A calculation's question. @typedef {{ question?: string }} CalculationOpts */
/** An inquiry's state, its prior state, the target of its leg, and further front-matter lines.
 *  @typedef {{ state?: string, prior?: string, target?: string | undefined, extra?: string[] }} InquiryOpts */
/** An inquiry's prior state, the target of its leg, and further front-matter lines (`inquiryAt`).
 *  @typedef {{ prior?: string, target?: string | undefined, extra?: string[] }} InquiryAtOpts */
/** people as `peopleOf` makes it: people states no kind of its own yet (ARCH: a conversion leaves unstated what a
 *  provider cannot yet take). @typedef {ReturnType<typeof peopleOf>} PeopleMade */
/** Any refusal an act of this module answers: its own, promotion's, membership's for a project unseen, or record-core's
 *  id mint's. @typedef {Refusal | PromotionRefusal | StepRefusal | NoSuchProjectRefusal<string | null> | MintExhausted} AnyRefusal */
/** The world as `world()` makes it, before it records its projects P and Q. The host and its stand-in storage, the real modules over it, consequences (`c`), the clock, the
 *  stand-ins' holdings a test states (`ex`, `texts`, `determinations`, `cures`, `noCases`, and `carried`, what R22
 *  carried), the deps `c` was made with, and the test's ways to record what it needs.
 *  @typedef {{ st: StandIn, host: Host, record: RecordCore, membership: Membership, promotion: ConsequencesPromotion,
 *    prov: ProvenanceService, content: Content, inquiry: Inquiry, strength: Strength, c: Consequences,
 *    clock: { now: string }, ex: ExtractionStore, texts: Map<string, string>, determinations: Map<Given, HeldDetermination>,
 *    cures: Map<string, CureHeld>, carried: CarryCall[], noCases: Set<Given>, deps: WorldDeps, bv: BasisVersions,
 *    entities: Entities, money: Money, people: PeopleMade, calculations: Calculations,
 *    parties?: Parties,
 *    sighted(hidden: Set<unknown>): Consequences,
 *    rows(q: string, ...a: unknown[]): Row[],
 *    count(t: string): PlainValue | undefined,
 *    snapshot(): { [table: string]: string },
 *    member(id: string, opts?: MemberOpts): void,
 *    project(title: string, owner: string, cites?: string[]): string,
 *    doc(id: string, text?: string): string,
 *    receipt(capSha: string, address: string, opts?: ReceiptOpts): void,
 *    passage(bundleId: string, capSha: string, text: string, page?: number): string,
 *    figure(id: string, text: string, address?: string, via?: string): string,
 *    person(label: string, aliases?: string[]): string | undefined,
 *    entity(label: string, kind?: string): string | undefined,
 *    fact(fields?: FactArgs, id?: string): string,
 *    calculation(factIds: string[], opts?: CalculationOpts): Promise<string | null>,
 *    discoverable(project?: string, owner?: string): void,
 *    invite(id: string): void,
 *    determination(id: string, project: string, outcomes: { [standard: string]: string }, extra?: DeterminationExtra): string,
 *    inquiryAt(id: string, state?: string, opts?: InquiryAtOpts): PromoteAccepted | PromoteIdempotent }} WorldParts */
/** The world (`world()`), with its projects: P, alice's, which pat has joined, and Q, bob's.
 *  @typedef {WorldParts & { P: string, Q: string }} World */

/* sources' own answers (its published fixture): the real held rung and the real NO_SUCH_SOURCE refusal. */
const REAL_RUNG = await sourcesRungOf();
/* case-inputs' own answers to `carryOutcome`: the real NO_SUCH_CASE and BAD_CARRIED_OUTCOME refusals, and a real carried outcome. */
const REAL_CARRY = caseInputsCarryOutcome();

/** The SHA-256 of `s` as UTF-8 text, lowercase hex. @param {string} s @returns {string} */
export const sha = (s) => createHash("sha256").update(Buffer.from(s, "utf8")).digest("hex");
/** A value bound to a statement's `?`: a boolean as 1 or 0, undefined as null, any other as handed (SQLite judges it).
 *  @param {unknown} v @returns {Bindable} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Bindable} each other binding as handed, for SQLite to judge */ (v));

/* workerd's `sql.exec` answers a cursor, never an array: rows are read by iterating it (or its `toArray()`/`one()`),
   and `[0]` of it is undefined; and it refuses a LIKE or GLOB pattern over 50 bytes (K313), which node:sqlite does not. */
export const WORKERD_PATTERN_CAP = 50;
/** @param {Row[]} rows the rows a statement read, in order @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  return {
    [Symbol.iterator]() { return this; },
    next: () => (i < rows.length ? { value: /** @type {Row} the fixture's own row, below the count */ (rows[i++]), done: false } : { value: undefined, done: true }),
    toArray: () => { const r = rows.slice(i); i = rows.length; return r; },
    one: () => { if (rows.length - i !== 1) throw new Error("Expected exactly one result from SQL query"); return /** @type {Row} the fixture's own one row left */ (rows[i++]); },
  };
}

/** @returns {StandIn} */
function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {StandInSql} */
  const sql = {
    exec(q, ...args) {
      const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => /** @type {string} the pattern's one group, always matched */ (m[1]).replace(/''/g, "'"));
      const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
      if ([...literal, ...bound].some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP))
        throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      return cursor(st.columns().length ? /** @type {Row[]} the fixture's own rows, which hold no blob */ (st.all(...args.map(bind)).map((r) => ({ ...r }))) : (st.run(...args.map(bind)), []));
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

/** An act's answer that landed, for a test to read the members only its landed form has: fails the test with the
 *  answer when it is a refusal (the test's own assertion of `ok` stands before it), and hands back the landed form.
 *  @template {{ readonly ok: true }} S @param {S | AnyRefusal} r @returns {S} */
export function landed(r) {
  if (r.ok !== true) assert.fail(`expected the act to land: ${JSON.stringify(r)}`);
  return r;
}

/** An act's answer in hand rather than a promise of one (an act that reads a calculation answers a promise): fails the
 *  test when it is a promise, and hands back the answer. @template T @param {T | Promise<T>} v @returns {T} */
export function inHand(v) {
  if (v instanceof Promise) assert.fail("expected the act's answer in hand, not a promise of it");
  return v;
}

/** A value a test reads from the world's holdings (a `Map`'s `get`, a list's item), there: fails the test when it is
 *  absent, and hands it back. @template T @param {T | undefined} v @returns {T} */
export function present(v) {
  if (v === undefined) assert.fail("expected a value the world holds");
  return v;
}

/** An act's answer that was refused, for a test to read the members only a refusal has (`reason`, `code`, ...): fails
 *  the test with the answer when it landed, and hands back the refusal.
 *  @param {{ readonly ok: true } | AnyRefusal} r @returns {AnyRefusal} */
export function refused(r) {
  if (r.ok !== false) assert.fail(`expected the act to be refused: ${JSON.stringify(r)}`);
  return r;
}

/** A member's stamp. @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const MACHINE = "class:ai";
export const NOW = "2026-09-28T01:00:00Z";
const LAYER = [{ step: "layer", tier: 1, container: "pdf", cap: null, measured_by: null, calibration: null }];

const BUNDLE_COLUMNS = ["inquiry_basis_count INTEGER", "inquiry_subject_entity TEXT", "inquiry_superseded_by TEXT"];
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

/** The world: `alice` owns and has joined project P, and `pat` has joined it; `bob` is a member who has not; `carol`
 *  is an administrator neither invited nor joined. P is hidden (membership's default), so carol sees it only at
 *  `EXISTENCE`, never its contents (D54; membership R43, R44), until `discoverable()` sets it discoverable or
 *  `invite("carol")` invites her, either of which shows it to her whole. `passages: false` leaves the passage-text read
 *  out (R4's "a form not read"). */
/** @param {WorldOpts} [opts] @returns {World} */
export function world({ passages = true, group = "test-group", superseded = null } = {}) {
  const st = storage();
  /** @type {Host} */
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  for (const c of BUNDLE_COLUMNS) st.db.exec(`ALTER TABLE bundles ADD COLUMN ${c}`);
  /** @type {{ now: string }} */
  const clock = { now: NOW };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => clock.now });
  /* The facts promotion asks for, provided here as their modules provide them (instance-setup, publication). */
  promotion.registerFact("producingGroup", "instance-setup", () => group);
  promotion.registerFact("caseMember", "publication", () => false);
  promotion.registerFact("publishedRegistry", "publication", () => ({}));
  const prov = provenanceOf(host, { record, membership, promotion, now: () => clock.now });
  prov.migrate();
  for (const t of EXTRACTION_JOINED) st.db.exec(t);
  /** @type {ExtractionStore} */
  const ex = { readings: {}, units: {} };
  const extraction = {
    /** @param {string} s */
    readingOf: (s) => (ex.readings[s] ? { reading: { page_boxes: null }, chain: null, pageCount: null,
      textContainer: null, captureFormat: null, ...ex.readings[s] } : null),
    /** @param {unknown} s */
    unitsOf: (s) => ex.units[/** @type {string} a capture's sha, as content hands it */ (s)] || { units: [], state: null },
    capturesReadFor: () => [],
    onReading: () => ({ ok: true }),
  };
  const content = contentOf(host, { record, membership, provenance: prov, extraction, now: () => clock.now });
  content.migrate();
  /* The profile money reads periods and zones through (the fictional test profile). */
  record.setSetting("jurisdiction_profiles", ["test-port-ellery"], "admin");
  /* entities on this host, built directly (K1619); inquiry reaches the same instance. */
  const entities = entitiesOf(host, { record, membership, provenance: prov });
  entities.migrate();
  const inquiry = inquiryOf(host, { record, membership, promotion, content,
    retrieval: unstated({ selectionResolve: noSelection().selectionResolve }), provenance: prov,
    now: () => clock.now });
  inquiry.migrate();
  /* connections' tables (promotion writes its `refs`): connections is not this module's use, so the architecture check
     refuses importing it here; it is reached through inquiry's getter, as before K1619 (reported to BOB, T33 J2). */
  inquiry.connections.migrate();
  /* money, people and calculations, real. What they reach and this module never asks of them (events, lines and
     duties: a fact's `concerns`, a person's posts and duties) is answered as absent, a port answering null, so no
     module outside this one's uses is built here. */
  const none = () => null;
  /** @type {Calculations | null} */
  let calculations = null;
  const money = moneyOf(host, { record, membership, entities: unstated(entities), provenance: prov, events: none, lines: none, now: () => clock.now,
    calculations: { bindingOf: /** @param {string} k */ (k) => (calculations ? calculations.bindingOf(k) : null) } });
  money.migrate();
  /* people's source↔person link names a source `sources` holds (its R9); sources is not this module's use, so a
     stand-in holds every `SRC-` id. */
  const sources = { rungOf: /** @param {{ source: Given }} args */ ({ source }) => (/^SRC-/.test(String(source)) ? REAL_RUNG.held : REAL_RUNG.unheld) };
  /* Its stand-ins answer null and a partial sources, past the kinds people states: left unstated (ARCH). */
  const people = peopleOf(host, { record, membership, entities, provenance: prov, content, events: unstated(none), money,
                                  duties: unstated(none), lines: unstated(none), sources: unstated(sources) });
  if (typeof people.migrate === "function") people.migrate();
  calculations = calculationsOf(host, { record, membership, content, provenance: prov, money, entities, events: none,
    duties: none, people, now: () => clock.now, clock: () => Date.parse(clock.now) });
  const strength = strengthOf(host, { record, membership,
    inquiry: { basisFor: (id, o) => inquiry.basisFor(id, o), earned: (e, t) => inquiry.earned(e, t), legCapped,
               subjectEntityOf: (id) => inquiry.subjectEntityOf(id) },
    producingGroup: () => group, now: () => clock.now });

  /* conformance R9 in its real shape (K248), as far as this module reads it; R33's `void: {causes, says}` (its outcomes then read undetermined, the recorded one
     beside them), and the act's `when` and the findings R22 reads of a curing determination. R37's `curesOf` answers
     `{standards: [{standard, link, ended}]}` (K2850), `link` the standing link a test states in `cures` (keyed
     `determination|standard`), or null. */
  /** @type {Map<Given, HeldDetermination>} */
  const determinations = new Map();
  /** @type {Map<string, CureHeld>} */
  const cures = new Map();
  /** @type {ConformanceReads} */
  const conformance = {
    determinationRead: ({ id, viewer }) => {
      const d = determinations.get(id);
      if (!d || (viewer != null && membership.sight(d.project, viewer) !== "full"))
        return { ok: false, reason: "NO_SUCH_DETERMINATION", id };
      const outcomes = d.void ? d.outcomes.map((o) => ({ standard: o.standard, outcome: "undetermined", recorded_outcome: o.outcome }))
        : d.outcomes;
      return { ok: true, id, project: d.project, outcomes, superseded_by: d.superseded_by ?? null,
               act: { when: { value: d.when ?? "2026-03-01", precision: "day", zone: "America/Los_Angeles" } },
               findings: (d.findings ?? []).map((finding) => ({ finding })), live: !d.superseded_by,
               ...(d.void ? { void: { causes: d.void, says: "void" } } : {}) };
    },
    curesOf: ({ determination, standard, viewer }) => {
      const d = determinations.get(determination);
      if (!d || (viewer != null && membership.sight(d.project, viewer) !== "full"))
        return { ok: false, reason: "NO_SUCH_DETERMINATION", determination };
      const stds = standard ? [standard] : d.outcomes.map((o) => o.standard);
      return { ok: true, determination,
               standards: stds.map((st) => ({ standard: st, link: cures.get(`${determination}|${st}`) ?? null, ended: [] })) };
    },
  };
  /* case-inputs R9's `carryOutcome`, as R22 calls it: each call recorded in `carried`; a case named in `noCases`
     answers its NO_SUCH_CASE, and a text with a quote its BAD_CARRIED_OUTCOME (R9's text rule). */
  /** @type {CarryCall[]} */
  const carried = [];
  /** @type {Set<Given>} */
  const noCases = new Set(["CASE-2026-0099"]);
  /** @type {CaseInputsReads} */
  const caseInputs = {
    carryOutcome: (a) => {
      if (noCases.has(a.case)) return REAL_CARRY.noSuchCase;
      if (typeof a.text !== "string" || !a.text.trim() || /["\\\r\n]/.test(a.text))
        return REAL_CARRY.badCarriedOutcome;
      carried.push(a);
      return { ok: true, outcome: `OUT-2026-${String(carried.length).padStart(4, "0")}` };
    },
  };
  /** @type {Map<string, string>} */
  const texts = new Map();
  /* inquiry as this module reads it; a test may state which inquiries are superseded (inquiry R16's index). */
  const inq = new Proxy(inquiry, { get: /** @param {Inquiry} t @param {keyof Inquiry} p */ (t, p) => (p === "supersededBy" && superseded
    ? /** @param {string} id */ (id) => superseded.get(id) || [] : typeof t[p] === "function" ? t[p].bind(t) : t[p]) });
  /* basis-versions, real, on this host and over the same inquiry (R27: a project's conclusion of a question); it joins every
     promotion, so it is built with its tables. */
  const bv = basisVersionsOf(host, { record, membership, promotion, content, inquiry, now: () => clock.now });
  bv.migrate();
  /** @type {WorldDeps} */
  const deps = { record, membership, promotion, conformance, content, provenance: prov, inquiry: inq, strength, money,
    calculations, entities, people, caseInputs, basisVersions: bv,
    now: () => clock.now, ...(passages ? { passageText: /** @param {string} id */ (id) => texts.get(id) ?? null } : {}) };
  const c = consequencesModule(host, deps);

  let n = 0;
  /** @type {WorldParts} */
  const made = {
    st, host, record, membership, promotion, prov, content, inquiry, strength, c, clock, ex, texts, determinations,
    cures, carried, noCases, deps, bv,
    entities, money, people, calculations,
    /** R15: this module over the same record, with a sight rule that withholds the bundles in `hidden` from `pat`
     *  (and from no one else). membership's rule shows every bundle outside a project to a member (its R43), so a
     *  document or an inquiry is withheld from a reader of a part only through such a rule, as conformance's suite
     *  reaches its R9 (test/m/conformance/reads.test.mjs). */
    sighted(hidden) {
      const sight = new Proxy(membership, { get: /** @param {Membership} t @param {keyof Membership} p */ (t, p) => (p === "inSight"
        ? /** @param {unknown} id @param {unknown} viewer */ (id, viewer) => (viewer === V("pat") && hidden.has(id) ? false : t.inSight(id, viewer))
        : typeof t[p] === "function" ? t[p].bind(t) : t[p]) });
      return new Consequences({ ...deps, storage: st, host, membership: sight });
    },
    rows: (q, ...a) => [...st.sql.exec(q, ...a)],
    count: (t) => /** @type {Row} the fixture's own count row, always one */ ([...st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`)][0]).n,
    snapshot() {
      /** @type {{ [table: string]: string }} */
      const out = {};
      for (const { name } of /** @type {Iterable<{ readonly name: string }>} the fixture's own table names */ (st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`)))
        out[name] = JSON.stringify([...st.sql.exec(`SELECT * FROM "${name}"`)]);
      return out;
    },
    member(id, { role = "member" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, 'active', '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role);
    },
    project(title, owner, cites = []) {
      const res = promotion.promote({ base: null, snapKey: `k${++n}`, author: V(owner), ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title, cites) }], meta: { object_type: "project" } });
      if (!res.ok) throw new Error(`fixture project refused: ${JSON.stringify(res).slice(0, 400)}`);
      return res.bundleId;
    },
    /** An information bundle holding one capture of `text`; answers the capture's sha. */
    doc(id, text = `the text of ${id}`) {
      const cap = { path: `snapshots/${id}.txt`, text, sha: sha(text) };
      const files = [{ path: "bundle.md", text: infoMd(id) }, { path: cap.path, text },
        { path: "data/provenance.json", text: JSON.stringify({ documents: [provDoc(cap)] }, null, 2) }];
      const res = promotion.promote({ bundleId: id, base: null, snapKey: `k${++n}`, author: V("alice"), files,
        meta: { object_type: "information" },
        register: [{ sha256: cap.sha, path: cap.path, encoding: "utf8", bytes: Buffer.byteLength(text) }] });
      if (!res.ok) throw new Error(`fixture doc refused: ${JSON.stringify(res).slice(0, 400)}`);
      ex.readings[cap.sha] = { chain: LAYER, pageCount: 3 };
      return cap.sha;
    },
    /** A receipt of `capSha` from `address` (R2's route: `direct`, or `archive.org`). */
    receipt(capSha, address, { via = "direct", retrieved = "2026-09-27T00:00:00Z" } = {}) {
      prov.recordReceipt({ address: `https://${address}`, addressNorm: address, captureSha: capSha, retrieved, via });
    },
    /** A passage of a document's capture holding `text`, minted as content; answers its content id. */
    passage(bundleId, capSha, text, page = 1) {
      const m = content.mint({ bundleId, captureSha: capSha, extent: { kind: "pdf-page", page }, mintedBy: V("alice") });
      if (!m.ok) throw new Error(`fixture passage refused: ${JSON.stringify(m).slice(0, 300)}`);
      texts.set(m.content_id, text);
      return m.content_id;
    },
    /** A passage whose document was captured directly from `address` (grade B), holding `text`. */
    figure(id, text, address = `example.org/${id}`, via = "direct") {
      const s = w.doc(id, `${text} (${id})`);
      w.receipt(s, address, { via });
      return w.passage(id, s, text);
    },
    /** A registered person (entities R1): its entity id. */
    person(label, aliases = []) {
      const e = entities.createEntity({ kind: "person", label, aliases, note: "a person the test registers", declaredBy: V("alice") });
      if (!e.ok) throw new Error(`fixture person refused: ${JSON.stringify(e).slice(0, 300)}`);
      return e.entity_id;
    },
    /** A registered entity of another kind: its entity id. */
    entity(label, kind = "institution") {
      const e = entities.createEntity({ kind, label, note: "an entity the test registers", declaredBy: V("alice") });
      if (!e.ok) throw new Error(`fixture entity refused: ${JSON.stringify(e).slice(0, 300)}`);
      return e.entity_id;
    },
    /** A money fact recorded by alice through the real money module (its R1), its source a fresh document; `id`
     *  names the document (a project's sight then reaches it through `sighted`). Answers the fact id. */
    fact(fields = {}, id = `INFO-2026-${String(9000 + ++n)}-ledger`) {
      w.parties ||= { from: w.entity("The Treasury", "office"), to: w.entity("Harbour Supply") };
      const s = w.doc(id, `a ledger page ${n}`);
      w.receipt(s, `example.org/ledger/${n}`);
      const amount = String(fields.amount ?? "100");
      /** @type {{ [field: string]: Given }} */
      const f = { amount, as_read: `$${amount}`, currency: "USD", sign: "+", precision: "exact", kind: "payment",
        phase: "actual", stage: "paid", basis: "cash", period: { from: "2025-07-01", to: "2026-06-30", precision: "day" },
        from: { entity: w.parties.from }, to: { entity: w.parties.to },
        source: { capture_sha: s, extent: { kind: "document" } }, by: V("alice"), ...fields };
      for (const k of Object.keys(f)) if (f[k] === undefined) delete f[k];
      const r = money.recordFact(f);
      if (!r.ok) throw new Error(`fixture money fact refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.fact_id;
    },
    /** A calculation over money facts (calculations R4: a `sum` of their amounts, step `total`), created by alice. */
    async calculation(factIds, { question = "How much was paid?" } = {}) {
      const recipe = { method: "bio-calc/1", inputs: [{ name: "t", kind: "table" }],
                       steps: [{ op: "sum", from: "t", field: "amount", as: "total" }], output: "total" };
      const r = await calculations.create({ question, period: { from: "2025-07-01", to: "2026-06-30" }, kind: "total",
        inputs: [{ name: "t", money: factIds }], recipe, by: V("alice") });
      if (!r.ok) throw new Error(`fixture calculation refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.calc_id;
    },
    /** D54: a project its owner sets discoverable (membership R45), which an administrator outside it sees whole. */
    discoverable(project = w.P, owner = "alice") {
      const r = membership.projectVisibilitySet({ projectId: project, setting: "discoverable", reason: "open to members", by: owner });
      if (!r.ok) throw new Error(`fixture visibility refused: ${JSON.stringify(r).slice(0, 300)}`);
    },
    /** D54: a member invited to P by alice and not joined: an invited administrator sees a hidden project whole. */
    invite(id) {
      const r = membership.projectInvite({ projectId: w.P, handle: `h_${id}`, by: "alice" });
      if (!r.ok) throw new Error(`fixture invitation refused: ${JSON.stringify(r).slice(0, 300)}`);
    },
    determination(id, project, outcomes, extra = {}) {
      determinations.set(id, { project, outcomes: Object.entries(outcomes).map(([standard, outcome]) => ({ standard, outcome })),
                               ...extra });
      return id;
    },
    /** An inquiry in `state`, resting on one document leg. */
    inquiryAt(id, state = "open", { target, prior = "null", extra = [] } = {}) {
      const head = record.head(id);
      const res = promotion.promote({ bundleId: id, base: head ? head.bundleSha : null, snapKey: `k${++n}`,
        author: V("alice"), files: [{ path: "bundle.md", text: inquiryMd(id, { state, prior, target, extra }) }],
        meta: { object_type: "inquiry" } });
      if (!res.ok) throw new Error(`fixture inquiry refused: ${JSON.stringify(res).slice(0, 600)}`);
      return res;
    },
  };
  const w = /** @type {World} the projects P and Q are recorded below, before the world is handed out */ (made);
  w.member("alice");
  w.member("bob");
  w.member("carol", { role: "admin" });
  w.member("pat");
  w.P = w.project("Budget watch", "alice");
  w.Q = w.project("Other group", "bob");
  /* pat has joined P, so sees it whole (membership R44): only `sighted`'s rule withholds anything from pat. */
  membership.projectInvite({ projectId: w.P, handle: "h_pat", by: "alice" });
  membership.projectJoin({ projectId: w.P, by: "pat" });
  return w;
}

/** An inquiry's bundle.md: its front matter (state, prior state, its leg's target and further lines) and its sections.
 *  @param {string} id @param {InquiryOpts} [opts] @returns {string} */
export function inquiryMd(id, { state = "open", prior = "null", target, extra = [] } = {}) {
  const concluded = state === "concluded";
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "Does the cut follow from ${id}?"`,
    `current_state: ${state}`, `prior_state: ${prior}`, `created: "2026-09-27T00:00:00Z"`,
    `last_updated: "2026-09-27T00:00:00Z"`, "group: test-group",
    "references:", `  - target: ${target}`, "    rel: cites", "    status: confirmed",
    "state_history: []", "surfaced_by: human", 'disposition_reason: ""',
    "basis:", `  - target: ${target}`, "    role: supports",
    /* inquiry R11 enforces inquiry-grammar R1 at every write (K819): a concluded inquiry carries a conclusion, a
       falsifier and a basis leg. */
    ...(concluded ? ['conclusion: "The harm follows from the act."',
                     'falsifier: "a budget line restoring the fund would falsify this"'] : []),
    ...extra,
    "---", "", "## Question", "", `Does the cut follow from ${id}?`, "", word("conformance.rests"), "",
    "## Conclusion", "", concluded ? "The harm follows from the act." : "", "",
    word("conformance.falsify"), "", "## Session Log", "", "## Review Notes", ""].join("\n");
}

/** @param {string} id @returns {string} */
function infoMd(id) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          "current_state: collected", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** @param {string} title @param {string[]} [cites] @returns {string} */
function projMd(title, cites = []) {
  return ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
          "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
          ...(cites.length ? ["references:", ...cites.flatMap((t) => [`  - rel: cites`, `    target: ${t}`, `    status: confirmed`, `    note: ""`])]
                           : ["references: []"]), "state_history: []", "---", "", "## Objective", "", "Find out.", ""].join("\n");
}

/** @param {{ path: string, text: string, sha: string }} c @returns {GivenRecord} */
function provDoc(c) {
  return {
    file: c.path, locator: `https://example.org/${c.path}`, retrieved: "2026-09-27T00:00:00Z",
    authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
    capture: { method: "acquire", grade: "B", actor_class: "session", sha256: c.sha, encoding: "utf8",
               bytes: Buffer.byteLength(c.text) },
    origin: { kind: "named_request" },
  };
}
