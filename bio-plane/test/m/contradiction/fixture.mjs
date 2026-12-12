/* contradiction's test fixture: a Durable Object storage stand-in over node:sqlite (`sql.exec`, `transactionSync`
   nesting as savepoints) with the real modules contradiction uses — record-core (`bundles`, purge, `transact`),
   membership (the sight rule, participation, facts), promotion (the one write path, with this module's check
   registered), extraction (`readings` and `readingOf`), content (`content`), entities (`resolutions`,
   `reportResolutionDefect`) and inquiry (its tables, its grammar and projection, `contradictionLink`,
   `inquiryOfCandidate`, R46–R48). `basis-versions`' reads (`projectsDrawingOn`, `conclusionOf`, `projectQuestions`) and
   its no-project `conclude` are a stand-in the test controls, built from its stated interface (its R16–R19, R22, R37,
   R41): a question concluded through it is promoted through the real promotion, so inquiry's grammar judges the
   resolution. A run gate stands in for ai-runs' (R21). Every test drives `contradiction` at its interface. The
   version tables are basis-versions' own (its migrate), rows laid down by hand with the columns its read contract
   names (R38 there). T33-48: the real `events` (a capture's own dates, its `datedFactsFor`) and the real `money` (its
   facts, read contract R19, and `reconcile`); a document's own date and a money fact are laid down as rows of their
   owners' tables, which those modules then read and judge. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { inquiryOf } from "../../../src/inquiry/index.mjs";
import { migrateBasisVersions } from "../../../src/basis-versions/schema.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/frontmatter.mjs";
import { eventsOf } from "../../../src/events/index.mjs";
import { moneyOf } from "../../../src/money/index.mjs";
import { contradictionOf, inquiryServices } from "../../../src/contradiction/index.mjs";
import { noSelection } from "../retrieval/fixtures.mjs";
import { concludeAct } from "../basis-versions/fixtures.mjs";
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Extraction } from "../../../src/extraction/index.mjs" */
/** @import { Content } from "../../../src/content/index.mjs" */
/** @import { Entities } from "../../../src/entities/index.mjs" */
/** @import { Events } from "../../../src/events/index.mjs" */
/** @import { Money } from "../../../src/money/index.mjs" */
/** @import { Inquiry } from "../../../src/inquiry/index.mjs" */
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { Contradiction, RunGateAnswer } from "../../../src/contradiction/index.mjs" */

/* ---- the fixture's kinds ---- */

/** A value as node:sqlite binds it. @typedef {string | number | bigint | null | Uint8Array} Bindable */
/** A row of the fixture's own database, column by column: none of the tables a test reads holds a blob.
 *  @typedef {{ readonly [column: string]: string | number | bigint | null }} PlainRow */
/** A Durable Object storage stand-in over node:sqlite: its database, its SQL handle (every row of a statement, as a
 *  list), and transactions nesting as savepoints. It holds no `storage` of its own.
 *  @typedef {{ db: DatabaseSync, sql: { exec(q: string, ...args: unknown[]): PlainRow[] }, transactionSync<T>(fn: () => T): T,
 *    storage?: undefined }} FixtureStorage */
/** The Durable Object's state as the fixture hands it to every module's factory: its storage alone (no
 *  `blockConcurrencyWhile`, no `waitUntil`: a test's state, not an object's). @typedef {{ storage: FixtureStorage }} FixtureHost */
/** The promotion instance `promotionOf` answers. @typedef {ReturnType<typeof promotionOf>} Promotion */
/** What `world` is made with: `gate: false` registers no run gate; `now` the clock contradiction reads (absent, the
 *  world's `clock`); `strictConclude` makes the basis-versions stand-in's `conclude` refuse as basis-versions does.
 *  @typedef {{ gate?: boolean, now?: (() => string) | null, strictConclude?: boolean }} WorldOpts */
/** A run the stand-in gate answers for: its status (`running` or another), its principal, and whether the viewer is
 *  shown it. @typedef {{ status: string, principal: string, hidden?: boolean }} RunSpec */
/** One call of the stand-in gate, as it was asked. @typedef {{ run: string, viewer: unknown, caller: unknown }} GateCall */
/** A project's concluded stance on an inquiry (basis-versions R22's stand-in). @typedef {{ claim: string, version: string }} Stance */
/** A project drawing on an inquiry, as basis-versions R37's `projectsDrawingOn` lists it. @typedef {{ id: string, title: string, current: null }} DrawingProject */
/** The list `projectsDrawingOn` answers: at most `bound` projects, `truncated` when more draw on it.
 *  @typedef {DrawingProject[] & { bound?: number, truncated?: boolean }} DrawingList */
/** A project's concluded stance as basis-versions' `conclusionOf` answers it.
 *  @typedef {{ project: string, inquiry: string, relationship: "project", act: "concluded", state: "concluded", version: string, claim: string }} Conclusion */
/** A question a project draws on, and whether the project holds a concluded stance on it.
 *  @typedef {{ inquiry: string, legs: true, stance: "concluded" | "none" }} QuestionItem */
/** A page of a project's questions as basis-versions' `projectQuestions` answers it. @typedef {{ items: QuestionItem[], cursor: null }} QuestionsPage */
/** What basis-versions' `conclude` is asked (its R16, R51): the question, the conclusion or a named reading, or the
 *  member's own reading, the falsifier and who acts. @typedef {{ target: string, author?: string, conclusion?: string | null,
 *    version?: string | null, reading?: string | null, falsifier?: string | null, noFalsifier?: boolean, viewer?: unknown,
 *    identity?: unknown, project?: string | null }} ConcludeArgs */
/** basis-versions' answer to `conclude`, as its published fixture (`concludeAct`) makes it or a test sets it: `ok`, and
 *  on a refusal its code and words. @typedef {{ ok: boolean, reason?: string, code?: string, check?: string,
 *    translation?: string, detail?: string, target?: string, to?: string, relationship?: string, version?: string }} ConcludeAct */
/** The basis-versions stand-in: the reads contradiction makes of it, its no-project `conclude`, every call of it, a
 *  refusal a test sets for it, and the readings a test names accepted (`${inquiry}|${version}`).
 *  @typedef {{ concludeCalls: ConcludeArgs[], concludeRefusal: ConcludeAct | null, accepted: Set<string>,
 *    projectsDrawingOn(inq: string, viewer: unknown): DrawingList, conclusionOf(p: string, inq: string, viewer: unknown): Conclusion | null,
 *    projectQuestions(args: { project: string }): QuestionsPage, conclude(args: ConcludeArgs): ConcludeAct | PromoteAnswer }} BvStandIn */
/** A participant as `project` takes it: a member id, or the id with its state and ownership.
 *  @typedef {string | { id: string, state?: string, owner?: number }} ParticipantSpec */
/** A document's own date as `events` holds it: its precision and zone, its kind, whether it is an upper bound, and the
 *  extent it was read from (absent, page 1).
 *  @typedef {{ precision?: string, zone?: string, kind?: string, upperBound?: boolean,
 *    extent?: { readonly [part: string]: string | number } | null }} DatedOpts */
/** A reading of a capture as `reading` lays it down: its doctype, its date, whether `events` holds that date, and the
 *  date's precision and zone. @typedef {{ contentType?: string | null, date?: string | null, dated?: boolean, precision?: string,
 *    zone?: string }} ReadingOpts */
/** A money fact as `fact` lays it down, over the fixture's defaults (see `fact`).
 *  @typedef {{ from?: string, to?: string | null, kind?: string, phase?: string, stage?: string | null, basis?: string, amount?: string,
 *    precision?: string, low?: string | null, high?: string | null, currency?: string, period?: { from: string, to?: string | null },
 *    bundle?: string, content?: string | null, capture?: string | null, withdrawn?: boolean }} FactOpts */
/** A fresh record with the real modules over it, contradiction, the stand-ins a test controls and the test's ways to
 *  lay rows down.
 *  @typedef {{ st: FixtureStorage, host: FixtureHost, record: RecordCore, membership: Membership, promotion: Promotion,
 *    x: Extraction, entities: Entities, k: Inquiry, c: Contradiction, bv: BvStandIn, runs: Map<string, RunSpec>,
 *    gateCalls: GateCall[], clock: { now: string }, drawing: Map<string, string[]>, stances: Map<string, Stance>,
 *    events: Events, money: Money,
 *    rows(q: string, ...a: unknown[]): PlainRow[], one(q: string, ...a: unknown[]): PlainRow | null, count(t: string): number,
 *    text(id: string): string | null, fm(id: string): FrontMap | null,
 *    bundle(id: string, opts?: { type?: string, subject?: string | null }): string,
 *    inquiry(id: string, opts?: { subject?: string | null, project?: boolean }): string,
 *    project(id: string, members?: ParticipantSpec[], opts?: { visibility?: string | null }): string,
 *    participant(projectId: string, memberId: string, opts?: { state?: string, owner?: number }): void,
 *    content(contentId: string, capture: string, bundleId: string, opts?: { ref?: string, kind?: string, stale?: number, extent?: string | undefined }): string,
 *    leg(inquiry: string, ord: number, role: string, opts?: { content?: string | null, target?: string, note?: string | null }): void,
 *    version(inquiry: string, name: string, opts?: { state?: string, hidden?: number, claim?: string | null }): void,
 *    versionLeg(inquiry: string, name: string, ord: number, opts?: { content?: string | null, target?: string, type?: string }): void,
 *    reading(capture: string, bundleId: string, opts?: ReadingOpts): void,
 *    dated(capture: string, bundleId: string, value: string, opts?: DatedOpts): string,
 *    fact(id: string, opts?: FactOpts): string,
 *    resolution(capture: string, bundleId: string, entity: string, opts?: { established?: number, ref?: string }): void,
 *    draws(inquiry: string, ...projects: string[]): void,
 *    stance(project: string, inquiry: string, claim: string, version?: string): void }} World */
/** A provider's value past the kind this file can state, read as it is: its kind left unstated until the provider
 *  states what this file hands it (ARCH: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;

/** The SHA-256 of `s` as text, lowercase hex. @param {string | number} s @returns {string} */
export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
/** A value bound to a statement's `?`: a boolean as 1 or 0, undefined as null, any other as handed (SQLite judges it).
 *  @param {unknown} v @returns {Bindable} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Bindable} each other binding as handed, for SQLite to judge */ (v));

export const MACHINE = "class:admin";
export const MEMBER = "member:m1";
export const OUTSIDER = "member:outsider";
export const NOW = "2026-09-28T00:00:00Z";

/** @returns {FixtureStorage} a fresh in-memory storage, holding no table */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  return {
    db,
    sql: {
      /** @param {string} q @param {...unknown} args @returns {PlainRow[]} */
      exec(q, ...args) {
        const st = db.prepare(q);
        return st.columns().length ? /** @type {PlainRow[]} the fixture's own rows, which hold no blob */ (st.all(...args.map(bind)).map((r) => ({ ...r })))
          : (st.run(...args.map(bind)), []);
      } },
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}


/** A fresh record with the modules above and contradiction over it. `gate: false` registers no run gate.
 *  @param {WorldOpts} [opts] @returns {World} */
export function world({ gate = true, now = null, strictConclude = false } = {}) {
  const st = storage();
  /** @type {FixtureHost} */
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now: NOW };
  const tick = () => clock.now;
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: tick });
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  promotion.registerFact("caseMember", "publication", () => false);
  promotion.registerFact("publishedRegistry", "publication", () => null);
  /* provenance and connections are not contradiction's uses: inquiry, content and entities receive stand-ins answering
     that the record holds no capture history and no theme or severed edge, which none of these tests exercises. */
  /* provenance's `register` and connections' `refs`, as inquiry reads them (empty: no capture registered, no edge) */
  st.sql.exec(`CREATE TABLE IF NOT EXISTS register (bundle_id TEXT, capture_sha TEXT, authored INTEGER DEFAULT 0)`);
  st.sql.exec(`CREATE TABLE IF NOT EXISTS refs (bundle_id TEXT NOT NULL, target_id TEXT NOT NULL, kind TEXT NOT NULL DEFAULT '',
               PRIMARY KEY (bundle_id, target_id, kind))`);
  const prov = { capturesOf: () => [], originOf: () => null, versionChain: () => null, capturedLocators: () => [],
                 captureGrade: () => ({ determined: false, basis: "CAPTURE_ROUTE_UNRECORDED" }),
                 recordReceipt: () => ({ ok: true }) };
  const x = extractionOf(host, { record, membership, calibration: { onCalibration() { return { ok: true }; } } });
  x.migrate();
  const content = contentOf(host, { record, membership, provenance: unstated(prov), extraction: x, now: tick });
  content.migrate();
  const entities = entitiesOf(host, { record, membership, provenance: prov, now: tick });
  entities.migrate();
  const connections = { themeLegFindings: () => [], edgeSevered: () => false, portionGrades: () => ({}), portionAxes: () => ({}) };
  const k = inquiryOf(host, { record, membership, promotion, content, connections: unstated(connections), entities, provenance: unstated(prov),
                              retrieval: unstated({ selectionResolve: noSelection().selectionResolve }), now: tick });
  k.migrate();
  migrateBasisVersions(st.sql);
  for (const [id, cover] of [["m1", "Cover m1"], ["m2", "Cover m2"], ["m3", "Cover m3"], ["outsider", "Cover outsider"]])
    st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                 VALUES (?, ?, ?, 'member', 'active', '["contribute"]', 't', 't')`, id, cover, `h_${id}`);

  /* basis-versions' reads and its no-project conclude, as a stand-in built from its stated interface. */
  /** @type {[string, string[]][]} */
  const noDrawing = [];
  const drawing = new Map(noDrawing);      /* inquiry -> [project ids] */
  /** @type {[string, Stance][]} */
  const noStances = [];
  const stances = new Map(noStances);      /* `${project}|${inquiry}` -> {claim, version} */
  /** @type {BvStandIn} */
  const bv = {
    concludeCalls: [], concludeRefusal: null, accepted: new Set(),      /* `${inquiry}|${version}` named accepted */
    projectsDrawingOn(inq, viewer) {
      const all = (drawing.get(inq) || []).filter((p) => membership.inSight(p, viewer)).sort();
      /** @type {DrawingList} */
      const out = all.slice(0, 32).map((id) => ({ id, title: `title of ${id}`, current: null }));
      out.bound = 32; out.truncated = all.length > 32;
      return out;
    },
    conclusionOf(p, inq, viewer) {
      if (!membership.inSight(p, viewer)) return null;
      const s = stances.get(`${p}|${inq}`);
      return s ? { project: p, inquiry: inq, relationship: "project", act: "concluded", state: "concluded",
                   version: s.version, claim: s.claim } : null;
    },
    projectQuestions({ project }) {
      /** @type {QuestionItem[]} */
      const items = [...drawing.entries()].filter(([, ps]) => ps.includes(project)).map(([inq]) => inq).sort()
        .map((inquiry) => ({ inquiry, legs: true, stance: stances.has(`${project}|${inquiry}`) ? "concluded" : "none" }));
      return { items, cursor: null };
    },
    conclude(args) {
      bv.concludeCalls.push(args);
      if (bv.concludeRefusal) return bv.concludeRefusal;
      /* With `strictConclude`: R16's no-project arms in its order, and R51's one-act path (a `reading` takes the place of a
         named `version`, 12 to 500 characters), as basis-versions answers them. Off, it concludes whatever it is given
         (the stand-in other modules' tests were written against). Every answer is basis-versions' published one
         (`concludeAct`: concluded, no_conclusion, bad_reading, adopted, no_claim), the target this question's. */
      const concl = String(args.conclusion ?? "").trim(), vname = String(args.version ?? "").trim();
      const hasReading = args.reading !== undefined && args.reading !== null;
      const own = hasReading ? String(args.reading).trim() : "";
      if (strictConclude) {
        if (!concl && !hasReading) return concludeAct({ kind: "no_conclusion", target: args.target });
        if (hasReading && (own.length < 12 || own.length > 500 || vname))
          return concludeAct({ kind: "bad_reading", target: args.target });
        if (!hasReading && (!vname || !bv.accepted.has(`${args.target}|${vname}`)))
          return concludeAct({ kind: "no_claim", target: args.target });
      }
      const md = record.readFile(args.target, "bundle.md");
      const head = record.head(args.target);
      /* a held question's bundle.md is inline text, and its head is held: a test that concludes another fails here as before */
      if (!md || !("text" in md)) throw new TypeError(`Cannot read properties of ${md === null ? "null" : "undefined"} (reading 'replace')`);
      if (!head) throw new TypeError("Cannot read properties of null (reading 'currentState')");
      let text = md.text.replace(/^current_state: .*$/m, "current_state: concluded")
                        .replace(/^prior_state: .*$/m, `prior_state: ${head.currentState}`);
      text = text.replace(/\n---\n/, `\nconclusion: "${concl || own}"\nfalsifier: "${args.falsifier || "a record showing otherwise"}"\n---\n`);
      const r = promotion.promote({ bundleId: args.target, base: head.bundleSha, snapKey: `conclude${++n}`,
        author: args.author, files: [{ path: "bundle.md", text }], meta: { object_type: "inquiry" } });
      if (!r.ok) return r;
      return concludeAct({ kind: hasReading ? "concluded" : "adopted", target: args.target });
    },
  };
  let n = 0;
  /* events (a capture's own dates) and money (its facts and reconciliation), each the real module over this record. */
  /* reading-pipeline's registry with no `onRead` registers nothing, as events states it (its EventsOptions). */
  const events = eventsOf(host, { record, membership, extraction: x, content, entities, provenance: unstated(prov),
                                  readHooks: {}, now: tick });
  events.migrate();
  const money = moneyOf(host, { record, membership, entities: unstated(entities), provenance: prov, events: unstated(events), lines: null, now: tick });
  money.migrate();
  const c = contradictionOf(host, { record, extraction: x, membership, promotion, entities, basisVersions: unstated(bv), events, money, content,
                                    inquiry: inquiryServices(host), now: now || (() => clock.now) });
  c.migrate();
  /* The runs the stand-in gate answers for: {status, principal, hidden}. */
  /** @type {[string, RunSpec][]} */
  const noRuns = [];
  const runs = new Map(noRuns);
  /** @type {GateCall[]} */
  const gateCalls = [];
  if (gate) c.registerRunGate("test", (id, viewer, caller) => {
    gateCalls.push({ run: id, viewer, caller });
    const r = runs.get(id);
    if (!r || r.hidden) return { found: false, running: false, refusal: null };
    return { found: true, running: r.status === "running",
             refusal: caller === r.principal ? null
               : { ok: false, reason: "AI_RUN_NOT_PRINCIPAL", code: "AI_RUN_NOT_PRINCIPAL", check: "C-22.12",
                   translation: "not the run's principal", detail: "proposing is the principal's act" } };
  });
  /** A live file's inline text, or undefined for a file not held or held as a blob. @param {string} id @returns {string | undefined} */
  const mdText = (id) => { const f = record.readFile(id, "bundle.md"); return f && "text" in f ? f.text : undefined; };
  /* `content` is the method below (a later member of the same name replaces the instance), as it always was */
  /** @type {World} */
  const w = {
    st, host, record, membership, promotion, x, entities, k, c, bv, runs, gateCalls, clock, drawing, stances, events, money,
    rows: (q, ...a) => st.sql.exec(q, ...a), one: (q, ...a) => st.sql.exec(q, ...a)[0] || null,
    count: (t) => {
      const n = st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`)[0]?.n;
      if (typeof n !== "number") throw new TypeError(`COUNT(*) of ${t} answered no number`);
      return n;
    },
    text: (id) => mdText(id) ?? null,
    fm: (id) => { const t = mdText(id); return t ? parseFrontmatter(t).data : null; },
    bundle(id, { type = "information", subject = null } = {}) {
      st.sql.exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
                   VALUES (?, ?, 'g', ?, 'collected', '2026-01-01', '2026-01-01', 'x', 1)`, id, type, `title of ${id}`);
      /* The subject entity is inquiry's, in its `inquiry_bundle_facts` (its R40, N136); a bundle with no row has none. */
      if (subject !== null)
        st.sql.exec(`INSERT INTO inquiry_bundle_facts (bundle_id, inquiry_subject_entity) VALUES (?, ?)
                     ON CONFLICT(bundle_id) DO UPDATE SET inquiry_subject_entity = excluded.inquiry_subject_entity`, id, subject);
      return id;
    },
    /* An inquiry bundle; `project: true` makes it a project-typed bundle m1 takes part in, the one kind membership
       withholds from a non-participant (R43). */
    inquiry(id, { subject = null, project = false } = {}) {
      w.bundle(id, { type: project ? "project" : "inquiry", subject });
      if (project) w.participant(id, "m1", { owner: 1 });
      return id;
    },
    /* A project bundle with its participants (membership's roster), each `{id, state?, owner?}`. */
    project(id, members = [], { visibility = null } = {}) {
      w.bundle(id, { type: "project" });
      for (const m of members) w.participant(id, typeof m === "string" ? m : m.id, typeof m === "string" ? undefined : m);   /* undefined: the defaults, as {} gave them */
      if (visibility) {
        st.sql.exec(`INSERT INTO project_visibility (project_id, setting, reason, set_by, at) VALUES (?, ?, 'r', 'm1', '2026-01-01')`, id, visibility);
        st.sql.exec(`INSERT OR REPLACE INTO project_sight (project_id, setting) VALUES (?, ?)`, id, visibility);   /* membership's sight index */
      }
      return id;
    },
    participant(projectId, memberId, { state = "joined", owner = 0 } = {}) {
      st.sql.exec(`INSERT OR IGNORE INTO project_participants (project_id, member_id, state, owner, created, updated)
                   VALUES (?, ?, ?, ?, '2026-01-01', '2026-01-01')`, projectId, memberId, state, owner);
    },
    /* A content row over `capture` filed in `bundleId` (content R45's columns); `extent` the canonical extent it holds. */
    content(contentId, capture, bundleId, { ref = `ref of ${contentId}`, kind = "pdf-page", stale = 0, extent = "{}" } = {}) {
      w.bundle(bundleId);
      st.sql.exec(`INSERT INTO content (content_id, capture_sha, bundle_id, extent_kind, extent, ref, minted_by, at, stale)
                   VALUES (?, ?, ?, ?, ?, ?, 'plane', '2026-01-01', ?)`, contentId, capture, bundleId, kind, extent, ref, stale);
      return contentId;
    },
    leg(inquiry, ord, role, { content = null, target = "INFO-2026-0001", note = null } = {}) {
      st.sql.exec(`INSERT INTO inquiry_basis (bundle_id, ord, target_id, target_type, role, note, content_id)
                   VALUES (?, ?, ?, 'information', ?, ?, ?)`, inquiry, ord, target, role, note, content);
    },
    version(inquiry, name, { state = "accepted", hidden = 0, claim = "a claim" } = {}) {
      const ord = w.one(`SELECT COUNT(*) AS n FROM inquiry_basis_versions WHERE bundle_id=?`, inquiry)?.n;
      st.sql.exec(`INSERT INTO inquiry_basis_versions (bundle_id, name, ord, description, relationship, state, hidden, claim, composition)
                   VALUES (?, ?, ?, 'd', 'and', ?, ?, ?, 'c')`, inquiry, name, ord, state, hidden, claim);
    },
    versionLeg(inquiry, name, ord, { content = null, target = "INFO-2026-0001", type = "information" } = {}) {
      st.sql.exec(`INSERT INTO inquiry_basis_version_legs (bundle_id, name, ord, target_id, target_type, role, ground, content_id)
                   VALUES (?, ?, ?, ?, ?, 'supports', '', ?)`, inquiry, name, ord, target, type, content);
    },
    /* A reading of `capture` (extraction's table): `contentType` its doctype, `date` its top-level date. A stated date is
       also held by `events` as the document's own (a dated fact, its R1, R4: what its after-read hook holds), at day
       precision in UTC unless `precision` or `zone` say otherwise; `dated: false` leaves the reading's date unheld. */
    reading(capture, bundleId, { contentType = null, date = null, dated = true, precision = "day", zone = "UTC" } = {}) {
      w.bundle(bundleId);
      const reading = { content_type: contentType, found: true, ...(date == null ? {} : { date }) };
      st.sql.exec(`INSERT OR REPLACE INTO readings (capture_sha, bundle_id, content_type, reading) VALUES (?, ?, ?, ?)`,
                  capture, bundleId, contentType, JSON.stringify(reading));
      if (date != null && dated) w.dated(capture, bundleId, date, { precision, zone });
    },
    /* A document's own date as `events` holds it (its `dated_facts`, keyed by the capture in lower case as events reads
       it; the reader's method). */
    dated(capture, bundleId, value, { precision = "day", zone = "UTC", kind = "issued", upperBound = false, extent = null } = {}) {
      const id = `DF-${sha(`${capture}|${value}|${kind}|${extent ?? ""}`).slice(0, 16)}`;
      st.sql.exec(`INSERT OR IGNORE INTO dated_facts (dated_fact_id, capture_sha, bundle_id, extent, kind, value, precision, zone,
                     method, grade, upper_bound, by_actor, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'reader', 'B', ?, 'class:daemon', ?)`,
                  id, String(capture).toLowerCase(), bundleId, JSON.stringify(extent ?? { page: 1 }), kind, value, precision, zone, upperBound ? 1 : 0, NOW);
      return id;
    },
    /* A money fact as `money` holds it (its read contract, R19, and the columns its reads take): `from` and `to` the
       payer and payee entities, `period` {from, to} days in UTC, `amount` signed exact decimal text (or `low`/`high`
       for a range), the source a content row filed in `bundle`. */
    fact(id, { from = "E-PAYER", to = "E-PAYEE", kind = "payment", phase = "actual", stage = "paid", basis = "cash",
               amount = "100", precision = "exact", low = null, high = null, currency = "USD", period = { from: "2026-01-01", to: "2026-12-31" },
               bundle = "INFO-2026-0901", content = null, capture = null, withdrawn = false } = {}) {
      w.bundle(bundle);
      const cap = capture ?? sha(`cap ${id}`);
      if (content) w.content(content, cap, bundle);
      /** @param {string | null | undefined} d @param {boolean} end @returns {string | null} */
      const instant = (d, end) => (d == null ? null : end ? new Date(Date.parse(`${d}T00:00:00Z`) + 86400000).toISOString().replace(/\.\d{3}Z$/, "Z") : `${d}T00:00:00Z`);
      st.sql.exec(`INSERT INTO money_facts (fact_id, amount, amount_low, amount_high, sign, precision, as_read, currency, kind, phase,
                     stage, basis, period_from, period_to, period_precision, period_zone, period_start, period_end,
                     from_entity, to_entity, source_capture_sha, source_extent, source_content_id, method, grade_reading, by, at,
                     sight_bundle, withdrawn_at)
                   VALUES (?, ?, ?, ?, '+', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'day', 'UTC', ?, ?, ?, ?, ?, '{"page":1}', ?, 'typed', 'B', 'member:m1', ?, ?, ?)`,
                  id, precision === "range" ? null : amount, low, high, precision, precision === "range" ? `${low}–${high}` : amount, currency,
                  kind, phase, stage, basis, period.from, period.to ?? null, instant(period.from, false), instant(period.to, true),
                  from, to, cap, content, NOW, bundle, withdrawn ? NOW : null);
      if (withdrawn) st.sql.exec(`INSERT INTO money_withdrawals (fact_id, reason, by, at, sight_bundle) VALUES (?, 'r', 'member:m1', ?, ?)`, id, NOW, bundle);
      return id;
    },
    resolution(capture, bundleId, entity, { established = 1, ref = "ref:1" } = {}) {
      st.sql.exec(`INSERT INTO resolutions (capture_sha, bundle_id, ref, entity_id, grade, method, established)
                   VALUES (?, ?, ?, ?, ?, 'test', ?)`, capture, bundleId, ref, entity, established ? "A" : "C", established);
    },
    /* Projects drawing on an inquiry (basis-versions R37's stand-in), and a project's concluded stance (R22's). */
    draws(inquiry, ...projects) { drawing.set(inquiry, [...new Set([...(drawing.get(inquiry) || []), ...projects])]); },
    stance(project, inquiry, claim, version = "v1") { w.draws(inquiry, project); stances.set(`${project}|${inquiry}`, { claim, version }); },
  };
  return w;
}

/** A K4 world: entity E1, two cited passages of two captures resolving (established) to it, read as `a` and `b` (null:
 *  that capture is not read). @param {ReadingOpts | null} [a] @param {ReadingOpts | null} [b] @param {WorldOpts} [opts]
 *  @returns {World} */
export function k4World(a = {}, b = {}, opts = {}) {
  const w = world(opts);
  w.inquiry("INQ-2026-0001");
  w.content("ca", "capA", "INFO-2026-0001");
  w.content("cb", "capB", "INFO-2026-0002");
  w.leg("INQ-2026-0001", 0, "supports", { content: "ca" });
  w.leg("INQ-2026-0001", 1, "supports", { content: "cb" });
  w.resolution("capA", "INFO-2026-0001", "E1");
  w.resolution("capB", "INFO-2026-0002", "E1");
  if (a !== null) w.reading("capA", "INFO-2026-0001", a);
  if (b !== null) w.reading("capB", "INFO-2026-0002", b);
  return w;
}
